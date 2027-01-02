use std::{
    collections::HashMap,
    path::{Path, PathBuf},
    sync::{
        Arc,
        atomic::{AtomicBool, Ordering},
    },
    time::{SystemTime, UNIX_EPOCH},
};

use nanoid::nanoid;
use sea_orm::{
    ActiveModelTrait, ActiveValue::Set, ColumnTrait, DatabaseConnection, EntityTrait,
    PaginatorTrait, QueryFilter, QueryOrder, QuerySelect, sea_query::Condition,
};
use tokio::{
    fs,
    sync::{Mutex, Notify},
    task::JoinHandle,
};

use crate::{
    AppBaseState,
    apis::{
        ApiErr,
        sftp::{get_file_name, parse_file_uri},
    },
    consts::services_err_code::{
        ERR_CODE_DB_ERR, ERR_CODE_SSH_ERR, ERR_CODE_TRANSFER_ERR,
        ERR_CODE_TRANSFER_INVALID_REQUEST, ERR_CODE_TRANSFER_NOT_FOUND,
    },
    entities::transfer_task::{
        ActiveModel, Column, Entity as TransferTaskEntity, Model as TransferTaskModel,
        TransferTaskKind, TransferTaskStatus, TransferTaskType,
    },
    map_db_err, map_ssh_err,
    sftp_client::SftpFileType,
    ssh_connection_pool::{ChannelMode, SshConnectionPool},
};

use super::{
    dto::{CreateDownloadTaskPayload, CreateUploadTaskPayload},
    ranges::{
        TransferRange, initial_ranges, ranges_from_json, ranges_size, ranges_to_json,
        subtract_range,
    },
};

#[derive(Clone)]
pub struct TransferService {
    pub(super) db: DatabaseConnection,
    pub(super) connection_pool: Arc<SshConnectionPool>,
    running_tasks: Arc<Mutex<HashMap<String, RunningTask>>>,
    client_upload_locks: Arc<Mutex<HashMap<String, Arc<Mutex<()>>>>>,
    pub(super) scheduler_notify: Arc<Notify>,
    scheduler_started: Arc<AtomicBool>,
    max_concurrent_tasks: usize,
    pub(super) transfer_chunk_size: usize,
}

struct RunningTask {
    abort: Arc<AtomicBool>,
    handle: Option<JoinHandle<()>>,
}

#[derive(Debug, PartialEq, Eq)]
enum AbortKind {
    Pause,
    Cancel,
}

impl TransferService {
    pub(crate) fn new(
        app_state: Arc<AppBaseState>,
        connection_pool: Arc<SshConnectionPool>,
    ) -> Self {
        let service = Self {
            db: app_state.db.clone(),
            connection_pool,
            running_tasks: Arc::new(Mutex::new(HashMap::new())),
            client_upload_locks: Arc::new(Mutex::new(HashMap::new())),
            scheduler_notify: Arc::new(Notify::new()),
            scheduler_started: Arc::new(AtomicBool::new(false)),
            max_concurrent_tasks: app_state.config.transfer_task_concurrency,
            transfer_chunk_size: app_state.config.transfer_chunk_size,
        };
        service
    }

    pub async fn init_pending_tasks(&self) -> Result<(), ApiErr> {
        let now = now_ms();
        let tasks = map_db_err!(
            TransferTaskEntity::find()
                .filter(Column::Status.eq(TransferTaskStatus::Run))
                .all(&self.db)
                .await
        )?;

        for task in tasks {
            let mut active: ActiveModel = task.into();
            active.status = Set(TransferTaskStatus::Pause);
            active.updated_at = Set(now);
            active.fail_reason = Set(Some("server restarted".to_string()));
            map_db_err!(active.update(&self.db).await)?;
        }

        self.start_scheduler();
        Ok(())
    }

    pub async fn create_upload(
        &self,
        payload: CreateUploadTaskPayload,
    ) -> Result<TransferTaskModel, ApiErr> {
        let local_metadata = fs::metadata(&payload.local_path)
            .await
            .map_err(map_transfer_io_err)?;
        if !local_metadata.is_file() {
            return Err(ApiErr {
                code: ERR_CODE_TRANSFER_INVALID_REQUEST,
                message: "local_path is not a file".to_string(),
            });
        }

        let target_id = parse_file_uri(&payload.target_uri)?.target_id;
        let total = local_metadata.len() as i64;
        let now = now_ms();
        let name = Path::new(&payload.local_path)
            .file_name()
            .map(|name| name.to_string_lossy().to_string())
            .unwrap_or_else(|| payload.local_path.clone());
        let ranges = initial_ranges(total);

        let task = ActiveModel {
            id: Set(nanoid!()),
            r#type: Set(TransferTaskType::Upload),
            kind: Set(TransferTaskKind::File),
            status: Set(TransferTaskStatus::Wait),
            local_path: Set(Some(payload.local_path)),
            target_uri: Set(Some(payload.target_uri)),
            target_id: Set(Some(target_id)),
            name: Set(name),
            loaded: Set(0),
            total: Set(total),
            percent: Set(0.0),
            speed: Set(0),
            estimated_time: Set(None),
            ranges: Set(ranges_to_json(&ranges)?),
            fail_reason: Set(None),
            created_at: Set(now),
            updated_at: Set(now),
            ended_at: Set(None),
            batch_id: Set(None),
            parent_id: Set(None),
            relative_path: Set(None),
            conflict_policy: Set(None),
            all: Set(false),
        };
        let task = map_db_err!(task.insert(&self.db).await)?;
        self.queue_task(task.id.clone()).await?;
        self.get_task_model(&task.id).await
    }

    pub async fn create_client_upload(
        &self,
        payload: super::dto::CreateClientUploadPayload,
    ) -> Result<TransferTaskModel, ApiErr> {
        if payload.size < 0 {
            return Err(ApiErr {
                code: ERR_CODE_TRANSFER_INVALID_REQUEST,
                message: "size must be non-negative".to_string(),
            });
        }
        if payload.name.trim().is_empty() {
            return Err(ApiErr {
                code: ERR_CODE_TRANSFER_INVALID_REQUEST,
                message: "name must not be empty".to_string(),
            });
        }

        let target_id = parse_file_uri(&payload.target_uri)?.target_id;
        let now = now_ms();
        let task = ActiveModel {
            id: Set(nanoid!()),
            r#type: Set(TransferTaskType::Upload),
            kind: Set(TransferTaskKind::File),
            // Client uploads are driven by the browser and must not enter the
            // server-side scheduler.
            status: Set(TransferTaskStatus::Run),
            local_path: Set(None),
            target_uri: Set(Some(payload.target_uri)),
            target_id: Set(Some(target_id)),
            name: Set(payload.name),
            loaded: Set(0),
            total: Set(payload.size),
            percent: Set(if payload.size == 0 { 100.0 } else { 0.0 }),
            speed: Set(0),
            estimated_time: Set(None),
            ranges: Set(ranges_to_json(&initial_ranges(payload.size))?),
            fail_reason: Set(None),
            created_at: Set(now),
            updated_at: Set(now),
            ended_at: Set(None),
            batch_id: Set(None),
            parent_id: Set(None),
            relative_path: Set(None),
            conflict_policy: Set(None),
            all: Set(false),
        };
        let task = map_db_err!(task.insert(&self.db).await)?;
        self.get_task_model(&task.id).await
    }

    pub async fn create_download(
        &self,
        payload: CreateDownloadTaskPayload,
    ) -> Result<TransferTaskModel, ApiErr> {
        let parsed_uri = parse_file_uri(&payload.source_uri)?;
        let target_id = parsed_uri.target_id;
        let source_path = parsed_uri.path.to_string();
        let name = get_file_name(parsed_uri.path);
        if name.is_empty() {
            return Err(ApiErr {
                code: ERR_CODE_TRANSFER_INVALID_REQUEST,
                message: "source_uri path can not end with /".to_string(),
            });
        }

        let local_path = match (payload.local_path, payload.local_dir) {
            (Some(local_path), _) => local_path,
            (None, Some(local_dir)) => PathBuf::from(local_dir)
                .join(&name)
                .to_string_lossy()
                .to_string(),
            (None, None) => {
                return Err(ApiErr {
                    code: ERR_CODE_TRANSFER_INVALID_REQUEST,
                    message: "local_path or local_dir is required".to_string(),
                });
            }
        };

        if let Some(parent) = Path::new(&local_path).parent() {
            if !parent.as_os_str().is_empty() {
                fs::create_dir_all(parent)
                    .await
                    .map_err(map_transfer_io_err)?;
            }
        }

        let sftp = map_ssh_err!(
            self.connection_pool
                .sftp(target_id, ChannelMode::Shared)
                .await
        )?;
        let attr = map_ssh_err!(sftp.metadata(source_path.as_str()).await)?;
        if attr.file_type() == SftpFileType::Dir {
            return Err(ApiErr {
                code: ERR_CODE_TRANSFER_INVALID_REQUEST,
                message: "source_uri is a directory".to_string(),
            });
        }

        let total = attr.size.unwrap_or(0) as i64;
        let now = now_ms();
        let ranges = initial_ranges(total);

        let task = ActiveModel {
            id: Set(nanoid!()),
            r#type: Set(TransferTaskType::Download),
            kind: Set(TransferTaskKind::File),
            status: Set(TransferTaskStatus::Wait),
            local_path: Set(Some(local_path)),
            target_uri: Set(Some(payload.source_uri)),
            target_id: Set(Some(target_id)),
            name: Set(name),
            loaded: Set(0),
            total: Set(total),
            percent: Set(0.0),
            speed: Set(0),
            estimated_time: Set(None),
            ranges: Set(ranges_to_json(&ranges)?),
            fail_reason: Set(None),
            created_at: Set(now),
            updated_at: Set(now),
            ended_at: Set(None),
            batch_id: Set(None),
            parent_id: Set(None),
            relative_path: Set(None),
            conflict_policy: Set(None),
            all: Set(false),
        };
        let task = map_db_err!(task.insert(&self.db).await)?;
        self.queue_task(task.id.clone()).await?;
        self.get_task_model(&task.id).await
    }

    pub async fn get_task_model(&self, id: &str) -> Result<TransferTaskModel, ApiErr> {
        map_db_err!(
            TransferTaskEntity::find_by_id(id.to_string())
                .one(&self.db)
                .await
        )?
        .ok_or(ApiErr {
            code: ERR_CODE_TRANSFER_NOT_FOUND,
            message: "transfer task not found".to_string(),
        })
    }

    pub async fn list_tasks(
        &self,
        batch_id: Option<&str>,
    ) -> Result<Vec<TransferTaskModel>, ApiErr> {
        let mut query = TransferTaskEntity::find();
        if let Some(batch_id) = batch_id {
            query = query.filter(Column::BatchId.eq(batch_id));
        }
        map_db_err!(
            query
                .order_by_desc(Column::CreatedAt)
                .order_by_desc(Column::Id)
                .all(&self.db)
                .await
        )
    }

    pub async fn count_unfinished_tasks(&self, created_after: Option<i64>) -> Result<u64, ApiErr> {
        let mut condition = Condition::all().add(Column::Status.is_in([
            TransferTaskStatus::Wait,
            TransferTaskStatus::Run,
            TransferTaskStatus::Pause,
            TransferTaskStatus::Fail,
        ]));
        if let Some(created_after) = created_after {
            condition = condition.add(Column::CreatedAt.gt(created_after));
        }

        map_db_err!(
            TransferTaskEntity::find()
                .filter(condition)
                .count(&self.db)
                .await
        )
    }

    pub async fn delete_task(&self, id: &str) -> Result<(), ApiErr> {
        self.abort_task(id).await;
        let result = map_db_err!(
            TransferTaskEntity::delete_by_id(id.to_string())
                .exec(&self.db)
                .await
        )?;
        if result.rows_affected == 0 {
            return Err(ApiErr {
                code: ERR_CODE_TRANSFER_NOT_FOUND,
                message: "transfer task not found".to_string(),
            });
        }
        Ok(())
    }

    pub async fn pause_task(&self, id: &str) -> Result<TransferTaskModel, ApiErr> {
        self.change_running_task_status(id, AbortKind::Pause).await
    }

    pub async fn cancel_task(&self, id: &str) -> Result<TransferTaskModel, ApiErr> {
        self.change_running_task_status(id, AbortKind::Cancel).await
    }

    pub async fn resume_task(&self, id: &str) -> Result<TransferTaskModel, ApiErr> {
        let task = self.get_task_model(id).await?;
        match task.status {
            TransferTaskStatus::Pause | TransferTaskStatus::Fail | TransferTaskStatus::Cancel => {
                if task.local_path.is_none() {
                    let mut active: ActiveModel = task.into();
                    active.status = Set(TransferTaskStatus::Run);
                    active.fail_reason = Set(None);
                    active.ended_at = Set(None);
                    active.updated_at = Set(now_ms());
                    map_db_err!(active.update(&self.db).await)?;
                } else {
                    self.queue_task(id.to_string()).await?;
                }
                self.get_task_model(id).await
            }
            _ => Err(ApiErr {
                code: ERR_CODE_TRANSFER_INVALID_REQUEST,
                message: "only PAUSE, FAIL or CANCEL task can resume".to_string(),
            }),
        }
    }

    async fn change_running_task_status(
        &self,
        id: &str,
        kind: AbortKind,
    ) -> Result<TransferTaskModel, ApiErr> {
        let task = self.get_task_model(id).await?;
        if matches!(
            task.status,
            TransferTaskStatus::Success | TransferTaskStatus::Cancel
        ) {
            return Err(ApiErr {
                code: ERR_CODE_TRANSFER_INVALID_REQUEST,
                message: "finished task can not change status".to_string(),
            });
        }

        self.abort_task(id).await;

        let now = now_ms();
        let mut active: ActiveModel = task.into();
        active.status = Set(match kind {
            AbortKind::Pause => TransferTaskStatus::Pause,
            AbortKind::Cancel => TransferTaskStatus::Cancel,
        });
        active.speed = Set(0);
        active.estimated_time = Set(None);
        active.updated_at = Set(now);
        if kind == AbortKind::Cancel {
            active.ended_at = Set(Some(now));
        }
        map_db_err!(active.update(&self.db).await)?;
        self.scheduler_notify.notify_one();
        self.get_task_model(id).await
    }

    pub(super) async fn queue_task(&self, id: String) -> Result<(), ApiErr> {
        {
            let running_tasks = self.running_tasks.lock().await;
            if running_tasks.contains_key(&id) {
                return Ok(());
            }
        }

        let task = self.get_task_model(&id).await?;
        if matches!(
            task.status,
            TransferTaskStatus::Run | TransferTaskStatus::Success
        ) {
            return Err(ApiErr {
                code: ERR_CODE_TRANSFER_INVALID_REQUEST,
                message: "task can not start".to_string(),
            });
        }

        let mut active: ActiveModel = task.into();
        active.status = Set(TransferTaskStatus::Wait);
        active.fail_reason = Set(None);
        active.ended_at = Set(None);
        active.updated_at = Set(now_ms());
        map_db_err!(active.update(&self.db).await)?;

        self.start_scheduler();
        self.scheduler_notify.notify_one();
        Ok(())
    }

    fn start_scheduler(&self) {
        if self
            .scheduler_started
            .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
            .is_err()
        {
            return;
        }

        let scheduler_service = self.clone();
        tokio::spawn(async move {
            scheduler_service.run_scheduler().await;
        });
    }

    async fn run_scheduler(&self) {
        loop {
            self.dispatch_pending_tasks().await;
            self.scheduler_notify.notified().await;
        }
    }

    async fn dispatch_pending_tasks(&self) {
        loop {
            let running_count = self.running_tasks.lock().await.len();
            if running_count >= self.max_concurrent_tasks {
                return;
            }

            let capacity = self.max_concurrent_tasks - running_count;
            let tasks = TransferTaskEntity::find()
                .filter(Column::Status.eq(TransferTaskStatus::Wait))
                .order_by_asc(Column::CreatedAt)
                .limit(self.max_concurrent_tasks as u64)
                .all(&self.db)
                .await;
            let tasks = match tasks {
                Ok(tasks) => tasks,
                Err(err) => {
                    tracing::warn!("transfer scheduler query failed: {err}");
                    return;
                }
            };
            if tasks.is_empty() {
                return;
            }

            let mut started = 0;
            for task in tasks {
                if started >= capacity {
                    break;
                }
                if self.try_start_task(task.id).await {
                    started += 1;
                }
            }

            if started == 0 {
                return;
            }
        }
    }

    async fn try_start_task(&self, id: String) -> bool {
        {
            let running_tasks = self.running_tasks.lock().await;
            if running_tasks.contains_key(&id) {
                return false;
            }
        }

        let task = match self.get_task_model(&id).await {
            Ok(task) => task,
            Err(err) => {
                tracing::warn!("transfer scheduler get task failed: {}", err.message);
                return false;
            }
        };
        if task.status != TransferTaskStatus::Wait {
            return false;
        }
        if let Err(err) = self.set_status(&id, TransferTaskStatus::Run).await {
            tracing::warn!("transfer scheduler set task run failed: {}", err.message);
            return false;
        }

        let abort = Arc::new(AtomicBool::new(false));
        let handle_service = self.clone();
        let handle_abort = abort.clone();
        let handle_id = id.clone();
        self.running_tasks.lock().await.insert(
            id.clone(),
            RunningTask {
                abort: abort.clone(),
                handle: None,
            },
        );

        let handle = tokio::spawn(async move {
            handle_service.run_task(handle_id, handle_abort).await;
        });
        if let Some(task) = self.running_tasks.lock().await.get_mut(&id) {
            task.handle = Some(handle);
        } else {
            abort.store(true, Ordering::Release);
            handle.abort();
        }

        true
    }

    pub(super) async fn abort_task(&self, id: &str) {
        if let Some(task) = self.running_tasks.lock().await.remove(id) {
            task.abort.store(true, Ordering::Release);
            if let Some(handle) = task.handle {
                handle.abort();
            }
            self.scheduler_notify.notify_one();
        }
    }

    async fn run_task(&self, id: String, abort: Arc<AtomicBool>) {
        if let Ok(task) = self.get_task_model(&id).await {
            tracing::info!(
                task_id = %id,
                task_type = ?task.r#type,
                target_id = ?task.target_id,
                name = %task.name,
                local_path = ?task.local_path,
                target_uri = ?task.target_uri,
                total = task.total,
                "transfer task started"
            );
        } else {
            tracing::info!(task_id = %id, "transfer task started");
        }

        let result = self.run_task_inner(&id, abort.clone()).await;

        self.running_tasks.lock().await.remove(&id);
        self.scheduler_notify.notify_one();

        if let Err(err) = result {
            tracing::error!(task_id = %id, error = %err.message, "transfer task failed");
            let task = TransferTaskEntity::find_by_id(id.clone())
                .one(&self.db)
                .await;
            if let Ok(Some(task)) = task {
                if matches!(
                    task.status,
                    TransferTaskStatus::Pause | TransferTaskStatus::Cancel
                ) {
                    return;
                }
                let now = now_ms();
                let mut active: ActiveModel = task.into();
                active.status = Set(TransferTaskStatus::Fail);
                active.fail_reason = Set(Some(err.message));
                active.speed = Set(0);
                active.estimated_time = Set(None);
                active.updated_at = Set(now);
                active.ended_at = Set(Some(now));
                if let Err(update_err) = active.update(&self.db).await {
                    tracing::error!(
                        task_id = %id,
                        error = %update_err,
                        "failed to persist transfer task failure"
                    );
                }
            }
        } else if let Ok(task) = self.get_task_model(&id).await {
            tracing::info!(
                task_id = %id,
                status = ?task.status,
                loaded = task.loaded,
                total = task.total,
                "transfer task stopped"
            );
        }
    }

    async fn run_task_inner(&self, id: &str, abort: Arc<AtomicBool>) -> Result<(), ApiErr> {
        let task = self.get_task_model(id).await?;
        if task.status != TransferTaskStatus::Run {
            return Ok(());
        }

        match task.kind {
            crate::entities::transfer_task::TransferTaskKind::Directory => {
                self.run_directory(id).await?
            }
            crate::entities::transfer_task::TransferTaskKind::File => match task.r#type {
                TransferTaskType::Upload => self.run_upload(id, abort).await?,
                TransferTaskType::Download => self.run_download(id, abort).await?,
            },
        }

        let task = self.get_task_model(id).await?;
        if task.kind == crate::entities::transfer_task::TransferTaskKind::Directory {
            return Ok(());
        }
        let ranges = ranges_from_json(&task.ranges)?;
        if ranges.is_empty() {
            self.finish_success(task, ranges).await?;
        }

        Ok(())
    }

    async fn set_status(&self, id: &str, status: TransferTaskStatus) -> Result<(), ApiErr> {
        let task = self.get_task_model(id).await?;
        let mut active: ActiveModel = task.into();
        active.status = Set(status);
        active.updated_at = Set(now_ms());
        map_db_err!(active.update(&self.db).await)?;
        Ok(())
    }

    pub(super) async fn mark_range_done(
        &self,
        id: &str,
        done_range: TransferRange,
    ) -> Result<(), ApiErr> {
        let task = self.get_task_model(id).await?;
        if !matches!(
            task.status,
            TransferTaskStatus::Run | TransferTaskStatus::Wait
        ) {
            return Ok(());
        }

        let old_ranges = ranges_from_json(&task.ranges)?;
        let ranges = subtract_range(old_ranges, done_range);
        let loaded = task.total - ranges_size(&ranges);
        let now = now_ms();
        let is_client_upload = task.local_path.is_none();
        let elapsed_ms = if is_client_upload {
            // Browser chunks finish concurrently, so measuring each chunk
            // against the previous database write produces large spikes.
            (now - task.created_at).max(1)
        } else {
            (now - task.updated_at).max(1)
        };
        let speed = if is_client_upload {
            loaded * 1000 / elapsed_ms
        } else if task.speed > 0 && elapsed_ms < 200 {
            task.speed
        } else {
            ((loaded - task.loaded).max(0) * 1000) / elapsed_ms
        };
        let remaining = (task.total - loaded).max(0);
        let estimated_time = if speed > 0 {
            Some(remaining / speed)
        } else {
            None
        };
        let percent = if task.total > 0 {
            loaded as f64 * 100.0 / task.total as f64
        } else {
            100.0
        };
        tracing::debug!(
            task_id = %id,
            loaded,
            total = task.total,
            percent,
            speed,
            "transfer task progress"
        );

        let mut active: ActiveModel = task.into();
        active.ranges = Set(ranges_to_json(&ranges)?);
        active.loaded = Set(loaded);
        active.percent = Set(percent);
        active.speed = Set(speed);
        active.estimated_time = Set(estimated_time);
        active.updated_at = Set(now);
        if ranges.is_empty() {
            active.status = Set(TransferTaskStatus::Success);
            active.percent = Set(100.0);
            active.speed = Set(0);
            active.estimated_time = Set(Some(0));
            active.ended_at = Set(Some(now));
        }
        map_db_err!(active.update(&self.db).await)?;

        Ok(())
    }

    pub(super) async fn mark_client_range_done(
        &self,
        id: &str,
        done_range: TransferRange,
    ) -> Result<(), ApiErr> {
        let lock = {
            let mut locks = self.client_upload_locks.lock().await;
            locks
                .entry(id.to_string())
                .or_insert_with(|| Arc::new(Mutex::new(())))
                .clone()
        };
        let _guard = lock.lock().await;
        self.mark_range_done(id, done_range).await
    }

    pub async fn complete_client_upload(&self, id: &str) -> Result<TransferTaskModel, ApiErr> {
        let task = self.get_task_model(id).await?;
        if task.local_path.is_some() || task.r#type != TransferTaskType::Upload {
            return Err(ApiErr {
                code: ERR_CODE_TRANSFER_INVALID_REQUEST,
                message: "task is not a client upload".to_string(),
            });
        }
        let ranges = ranges_from_json(&task.ranges)?;
        if !ranges.is_empty() {
            return Err(ApiErr {
                code: ERR_CODE_TRANSFER_INVALID_REQUEST,
                message: "client upload is not complete".to_string(),
            });
        }
        if task.status != TransferTaskStatus::Success {
            self.finish_success(task, ranges).await?;
        }
        self.get_task_model(id).await
    }

    async fn finish_success(
        &self,
        task: TransferTaskModel,
        ranges: Vec<TransferRange>,
    ) -> Result<(), ApiErr> {
        let now = now_ms();
        let mut active: ActiveModel = task.into();
        active.status = Set(TransferTaskStatus::Success);
        active.loaded = Set(active.total.clone().unwrap());
        active.percent = Set(100.0);
        active.speed = Set(0);
        active.estimated_time = Set(Some(0));
        active.ranges = Set(ranges_to_json(&ranges)?);
        active.updated_at = Set(now);
        active.ended_at = Set(Some(now));
        map_db_err!(active.update(&self.db).await)?;
        Ok(())
    }
}

pub fn map_transfer_io_err(err: std::io::Error) -> ApiErr {
    ApiErr {
        code: ERR_CODE_TRANSFER_ERR,
        message: err.to_string(),
    }
}

pub(super) fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis() as i64)
        .unwrap_or_default()
}
