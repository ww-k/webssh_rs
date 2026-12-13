use serde::{Deserialize, Serialize};

#[derive(Deserialize, Debug, utoipa::IntoParams)]
pub struct QueryTargetId {
    pub target_id: i32,
}

#[derive(Deserialize, Debug, utoipa::ToSchema)]
pub(crate) struct Osc7InjectionOverrideBody {
    pub enabled: bool,
}

#[derive(Serialize, Debug, utoipa::ToSchema)]
pub(crate) struct Osc7InjectionOverrideResponse {
    /// Per-target override. `None` inherits the global setting.
    pub enabled: Option<bool>,
}

#[derive(Deserialize, Debug)]
pub(crate) struct TerminalQueryParams {
    pub(crate) target_id: i32,
}

#[derive(Deserialize, Debug)]
#[allow(dead_code)]
pub(crate) struct Resize {
    pub(crate) col: u32,
    pub(crate) row: u32,
}
