use std::{env, sync::Arc};

use anyhow::Result;
use axum::{
    Json, Router,
    extract::{Query, State},
};
use russh::{ChannelMsg, Pty};
use socketioxide::{
    SocketIo,
    extract::{Data, SocketRef},
};
use tokio::sync::RwLock;
use tracing::{debug, error, info};

use crate::{
    AppBaseState,
    apis::{
        ApiErr, InternalErrorResponse, ValidJson,
        preferences::service as preferences_service,
        ssh::{
            dto::{
                Osc7InjectionOverrideBody, Osc7InjectionOverrideResponse, QueryTargetId, Resize,
                TerminalQueryParams,
            },
            service::exec,
        },
    },
    consts::services_err_code::*,
    map_db_err, map_ssh_err,
    repositories::preference as preference_repository,
    ssh_connection_pool::{ChannelMode, SshChannelGuard, SshConnectionPool},
};

#[utoipa::path(
    post,
    path = "/api/ssh/exec",
    tag = "ssh",
    summary = "执行 SSH 命令",
    description = "在指定的 SSH 目标上执行命令并返回输出结果",
    operation_id = "ssh_exec",
    params(
        QueryTargetId
    ),
    request_body(
        content = String,
        description = "要执行的命令",
        example = "ls -la"
    ),
    responses(
        (status = 200, description = "成功执行命令", body = String),
        (status = 500, response = InternalErrorResponse)
    )
)]
pub(crate) async fn exec_handler(
    State(connection_pool): State<Arc<SshConnectionPool>>,
    Query(payload): Query<QueryTargetId>,
    body: String,
) -> Result<String, ApiErr> {
    info!("@ssh_exec {:?}", body);

    let channel = map_ssh_err!(
        connection_pool
            .channel(payload.target_id, ChannelMode::Shared)
            .await
    )?;
    let result = exec(channel, body.as_str()).await?;

    info!("@ssh_exec {:?} done", body);
    Ok(result)
}

/// Per-target OSC 7 injection override. `enabled: null` means the target
/// inherits the global setting.
#[utoipa::path(
    get,
    path = "/api/ssh/terminal/osc7_injection",
    tag = "ssh",
    summary = "获取目标主机的 OSC 7 自动注入覆盖配置",
    operation_id = "ssh_terminal_osc7_injection_get",
    params(QueryTargetId),
    responses((status = 200, body = Osc7InjectionOverrideResponse), (status = 500, response = InternalErrorResponse))
)]
pub(crate) async fn terminal_osc7_injection_get(
    State(state): State<Arc<AppBaseState>>,
    Query(payload): Query<QueryTargetId>,
) -> Result<Json<Osc7InjectionOverrideResponse>, ApiErr> {
    let enabled = map_db_err!(
        preference_repository::osc7_injection_override(&state.db, payload.target_id).await
    )?;
    Ok(Json(Osc7InjectionOverrideResponse { enabled }))
}

#[utoipa::path(
    post,
    path = "/api/ssh/terminal/osc7_injection",
    tag = "ssh",
    summary = "设置目标主机的 OSC 7 自动注入覆盖配置",
    operation_id = "ssh_terminal_osc7_injection_set",
    params(QueryTargetId),
    request_body = Osc7InjectionOverrideBody,
    responses((status = 200, body = Osc7InjectionOverrideResponse), (status = 500, response = InternalErrorResponse))
)]
pub(crate) async fn terminal_osc7_injection_set(
    State(state): State<Arc<AppBaseState>>,
    Query(payload): Query<QueryTargetId>,
    ValidJson(body): ValidJson<Osc7InjectionOverrideBody>,
) -> Result<Json<Osc7InjectionOverrideResponse>, ApiErr> {
    map_db_err!(
        preference_repository::set_osc7_injection_override(
            &state.db,
            payload.target_id,
            body.enabled,
        )
        .await
    )?;
    Ok(Json(Osc7InjectionOverrideResponse {
        enabled: Some(body.enabled),
    }))
}

/// Resolve whether OSC 7 shell integration is injected for this terminal: the
/// per-target override wins, otherwise the global setting applies. Any storage
/// failure falls back to "off", which is the safe default for a feature that
/// types into the user's shell.
async fn resolve_osc7_injection(
    db: &sea_orm::DatabaseConnection,
    target_id: i32,
    sid: &str,
) -> bool {
    match preference_repository::osc7_injection_override(db, target_id).await {
        Ok(Some(enabled)) => return enabled,
        Ok(None) => {}
        Err(err) => {
            info!("sid={} osc7 override lookup failed: {}", sid, err);
            return false;
        }
    }
    match preferences_service::get(db).await {
        Ok(preferences) => preferences
            .map(|preferences| preferences.settings.ssh_terminal_osc7_injection_enabled)
            .unwrap_or(false),
        Err(_) => {
            info!(
                "sid={} failed to load preferences, OSC 7 injection disabled",
                sid
            );
            false
        }
    }
}

pub(crate) fn terminal_router_builder(
    connection_pool: Arc<SshConnectionPool>,
    app_base_state: Arc<AppBaseState>,
) -> Router {
    let (svc, io) = SocketIo::builder().build_svc();
    io.ns("/", async move |socket: SocketRef| {
        let sid = socket.id;
        let result = SshTerminalSession::start(
            socket.clone(),
            connection_pool.clone(),
            app_base_state.clone(),
        )
        .await;

        if let Err(err) = result {
            error!("sid={} start fail. {:?}", sid, err);
            let _ = socket.disconnect();
            return;
        }
    });
    Router::new().fallback_service(svc)
}

struct SshTerminalSession {
    socket: SocketRef,
}

impl SshTerminalSession {
    async fn start(
        socket: SocketRef,
        connection_pool: Arc<SshConnectionPool>,
        app_base_state: Arc<AppBaseState>,
    ) -> Result<Self> {
        let query = socket.req_parts().uri.query().unwrap_or_default();
        let result: Result<TerminalQueryParams, serde_qs::Error> = serde_qs::from_str(query);
        if let Err(err) = result {
            anyhow::bail!("Failed to parse query parameters: {:?}", err);
        }
        let params = result.unwrap();
        let context = connection_pool.context(params.target_id).await;
        if let Err(err) = context {
            anyhow::bail!("Failed to get channel: {:?}", err);
        }
        let context = context.unwrap();
        let target_system = context.target().system.clone();
        let result = context.channel(ChannelMode::Shared).await;
        if let Err(err) = result {
            anyhow::bail!("Failed to get channel: {:?}", err);
        }
        let sid = socket.id;
        let channel = result.unwrap();

        info!(
            "sid={} target {} SshChannel {}",
            sid,
            params.target_id,
            channel.id()
        );

        let term_session = SshTerminalSession { socket };
        let inject_osc7 =
            resolve_osc7_injection(&app_base_state.db, params.target_id, &sid.to_string()).await;
        let result = term_session
            .open_session_channel_request_pty_shell(channel, target_system.as_deref(), inject_osc7)
            .await;
        if let Err(err) = result {
            anyhow::bail!(
                "Failed to open_session_channel_request_pty_shell: {:?}",
                err
            );
        }
        info!("sid={} open_session_channel_request_pty_shell", sid);

        let channel = result.unwrap();
        term_session
            .open_socket_channel_tunnel(channel, target_system, inject_osc7)
            .await;
        info!("sid={} tunnel closed", sid);

        anyhow::Ok(term_session)
    }

    async fn open_socket_channel_tunnel(
        &self,
        channel_guard: SshChannelGuard,
        target_system: Option<String>,
        inject_osc7: bool,
    ) {
        let socket = self.socket.clone();
        let sid = socket.id;
        // The injected snippet is typed into the shell with echo off, so the
        // first prompt is drawn before the shell repaints it. Force one repaint
        // as soon as the first OSC 7 report arrives.
        let mut prompt_redraw_pending = inject_osc7;
        let server_ready = serde_json::json!({ "system": target_system });
        let (mut read_half, write_half, channel_lease) = channel_guard.split().unwrap();
        let write_half_arc = Arc::new(write_half);
        let terminal_size = Arc::new(RwLock::new(Resize { col: 80, row: 25 }));

        socket.on_disconnect({
            let channel_write_half = write_half_arc.clone();
            async move |reason: socketioxide::socket::DisconnectReason| {
                info!("sid={} socket disconnect: {:?}", sid, reason);
                let _ = channel_write_half.close().await;
            }
        });

        socket.on("resize", {
            let channel_write_half = write_half_arc.clone();
            let terminal_size = terminal_size.clone();
            async move |Data::<Resize>(data)| {
                debug!("sid={} socket resize: {:?}", sid, &data);
                let col = data.col;
                let row = data.row;
                *terminal_size.write().await = Resize { col, row };
                let _ = channel_write_half.window_change(col, row, 0, 0).await;
            }
        });

        socket.on("input", {
            let channel_write_half = write_half_arc.clone();
            async move |Data::<String>(data)| {
                let _ = channel_write_half.data(data.as_bytes()).await;
            }
        });

        loop {
            let Some(msg) = read_half.wait().await else {
                debug!("sid={} None ChannelMsg", sid);
                break;
            };
            match msg {
                ChannelMsg::Success => {
                    let _ = {
                        let _ = socket.emit("server_ready", &server_ready);
                        info!("sid={} socket channel tunnel opened", sid);
                    };
                }
                ChannelMsg::Data { ref data } => {
                    let str = String::from_utf8_lossy(data);
                    let _ = socket.emit("output", &str);
                    if prompt_redraw_pending && str.contains("\u{1b}]7;file://webssh") {
                        prompt_redraw_pending = false;
                        let size = {
                            let size = terminal_size.read().await;
                            (size.col, size.row)
                        };
                        let redraw_rows = size.1.saturating_add(1);
                        let _ = write_half_arc
                            .window_change(size.0, redraw_rows, 0, 0)
                            .await;
                        let _ = write_half_arc.window_change(size.0, size.1, 0, 0).await;
                    }
                }
                ChannelMsg::ExitStatus { exit_status } => {
                    debug!("sid={} Exitcode: {}", sid, exit_status);
                    break;
                }
                ChannelMsg::Close => {
                    debug!("sid={} ChannelMsg::Close", sid);
                    break;
                }
                _ => {}
            }
        }

        let cleanup = tokio::spawn(async move {
            let _ = write_half_arc.close().await;
            drop(channel_lease);
        });
        let _ = cleanup.await;
        // The SSH channel can close independently of the browser socket, for
        // example when its parent connection is closed from the connection
        // manager. Notify the client so it can offer a reconnect action.
        let _ = socket.disconnect();
    }

    async fn open_session_channel_request_pty_shell(
        &self,
        channel: SshChannelGuard,
        target_system: Option<&str>,
        inject_osc7: bool,
    ) -> Result<SshChannelGuard> {
        // Opt-in shell integration. The snippet is written straight into the
        // fresh shell with echo disabled so it does not show up on screen, and
        // removes itself from bash history. It only understands bash, which is
        // why it is disabled by default and the client offers a manual
        // ~/.bashrc setup instead.
        const PROMPT_COMMAND_APPEND: &str = r#"if [ -n "$BASH_VERSION" ]; then __webssh_prompt_command() { printf '\033]7;file://webssh%s\007' "$PWD"; }; case ";${PROMPT_COMMAND-};" in *";"*__webssh_prompt_command";"*) ;; *) case "${PROMPT_COMMAND-}" in *';') PROMPT_COMMAND="$PROMPT_COMMAND __webssh_prompt_command" ;; '') PROMPT_COMMAND=__webssh_prompt_command ;; *) PROMPT_COMMAND="$PROMPT_COMMAND; __webssh_prompt_command" ;; esac ;; esac; history -d "$((HISTCMD - 1))" 2>/dev/null; fi; stty echo
"#;
        const NO_TERMINAL_MODES: &[(Pty, u32)] = &[];
        const NO_ECHO_TERMINAL_MODES: &[(Pty, u32)] = &[(Pty::ECHO, 0)];
        let inject_osc7 = inject_osc7 && target_system != Some("windows");
        let terminal_modes = if inject_osc7 {
            NO_ECHO_TERMINAL_MODES
        } else {
            NO_TERMINAL_MODES
        };

        channel
            .request_pty(false, "xterm-256color", 80, 25, 0, 0, terminal_modes)
            .await?;
        channel
            .set_env(
                false,
                "LANG",
                env::var("LANG").unwrap_or("zh_CN.UTF-8".to_string()),
            )
            .await?;
        channel.request_shell(true).await?;
        if inject_osc7 {
            channel.data(PROMPT_COMMAND_APPEND.as_bytes()).await?;
        }

        anyhow::Ok(channel)
    }
}
