use std::collections::HashMap;

use sea_orm::{
    ActiveValue::Set, ColumnTrait, ConnectionTrait, DatabaseConnection, DbErr, EntityTrait,
    QueryFilter, QueryOrder, TransactionTrait, sea_query::OnConflict,
};

use crate::entities::preference;

/// Per-target overrides live next to the settings but are never part of the
/// settings payload, so `replace` must leave them alone.
const OSC7_INJECTION_KEY_PREFIX: &str = "ssh_terminal.osc7_injection.";

fn osc7_injection_key(target_id: i32) -> String {
    format!("{OSC7_INJECTION_KEY_PREFIX}{target_id}")
}

/// Per-target OSC 7 injection override. `None` means "inherit the global
/// setting".
pub async fn osc7_injection_override<C>(db: &C, target_id: i32) -> Result<Option<bool>, DbErr>
where
    C: ConnectionTrait,
{
    Ok(
        preference::Entity::find_by_id(osc7_injection_key(target_id))
            .one(db)
            .await?
            .and_then(|model| model.value.parse().ok()),
    )
}

pub async fn set_osc7_injection_override(
    db: &DatabaseConnection,
    target_id: i32,
    enabled: bool,
) -> Result<(), DbErr> {
    let model = preference::ActiveModel {
        key: Set(osc7_injection_key(target_id)),
        value: Set(enabled.to_string()),
    };
    preference::Entity::insert(model)
        .on_conflict(
            OnConflict::column(preference::Column::Key)
                .update_columns([preference::Column::Value])
                .to_owned(),
        )
        .exec_without_returning(db)
        .await?;
    Ok(())
}

pub async fn list(db: &DatabaseConnection) -> Result<Vec<preference::Model>, DbErr> {
    preference::Entity::find()
        .order_by_asc(preference::Column::Key)
        .all(db)
        .await
}

pub async fn replace(
    db: &DatabaseConnection,
    values: HashMap<String, String>,
) -> Result<(), DbErr> {
    let transaction = db.begin().await?;
    preference::Entity::delete_many()
        .filter(preference::Column::Key.not_like("favorite_directory.initialized.%"))
        .filter(preference::Column::Key.not_like("ssh_terminal.osc7_injection.%"))
        .exec(&transaction)
        .await?;
    if !values.is_empty() {
        preference::Entity::insert_many(values.into_iter().map(|(key, value)| {
            preference::ActiveModel {
                key: Set(key),
                value: Set(value),
            }
        }))
        .exec_without_returning(&transaction)
        .await?;
    }
    transaction.commit().await
}

pub fn map(values: Vec<preference::Model>) -> HashMap<String, String> {
    values
        .into_iter()
        .map(|model| (model.key, model.value))
        .collect()
}

#[cfg(test)]
mod tests {
    use std::collections::HashMap;
    use std::path::PathBuf;

    use sea_orm::{ConnectOptions, Database};
    use sea_orm_migration::MigratorTrait;

    use crate::migrations::Migrator;

    use super::*;

    async fn file_test_db() -> (DatabaseConnection, PathBuf) {
        let database_path =
            std::env::temp_dir().join(format!("webssh-rs-preference-{}.sqlite", nanoid::nanoid!()));
        let mut options = ConnectOptions::new(format!(
            "sqlite:{}?mode=rwc",
            database_path.to_string_lossy()
        ));
        options.max_connections(4);
        let db = Database::connect(options).await.unwrap();
        Migrator::up(&db, None).await.unwrap();
        (db, database_path)
    }

    async fn close_file_test_db(db: DatabaseConnection, database_path: PathBuf) {
        db.close().await.unwrap();
        tokio::fs::remove_file(database_path).await.unwrap();
    }

    #[tokio::test]
    async fn osc7_override_is_none_until_set_and_upserts() {
        let (db, database_path) = file_test_db().await;

        assert_eq!(osc7_injection_override(&db, 1).await.unwrap(), None);

        set_osc7_injection_override(&db, 1, true).await.unwrap();
        assert_eq!(osc7_injection_override(&db, 1).await.unwrap(), Some(true));

        set_osc7_injection_override(&db, 1, false).await.unwrap();
        assert_eq!(osc7_injection_override(&db, 1).await.unwrap(), Some(false));
        assert_eq!(osc7_injection_override(&db, 2).await.unwrap(), None);

        close_file_test_db(db, database_path).await;
    }

    #[tokio::test]
    async fn replacing_settings_keeps_per_target_overrides() {
        let (db, database_path) = file_test_db().await;

        set_osc7_injection_override(&db, 7, true).await.unwrap();
        replace(
            &db,
            HashMap::from([("settings.theme_mode".to_string(), "dark".to_string())]),
        )
        .await
        .unwrap();

        let values = map(list(&db).await.unwrap());
        assert_eq!(values.get("settings.theme_mode").unwrap(), "dark");
        assert_eq!(osc7_injection_override(&db, 7).await.unwrap(), Some(true));

        close_file_test_db(db, database_path).await;
    }
}
