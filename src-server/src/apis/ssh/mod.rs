pub mod dto;
pub mod handlers;
mod service;

use std::sync::Arc;

use axum::{
    Router,
    routing::{get, post},
};

use crate::{AppBaseState, ssh_connection_pool::SshConnectionPool};

pub(crate) use handlers::{
    exec_handler, terminal_osc7_injection_get, terminal_osc7_injection_set,
};
pub use service::exec;

pub(crate) fn router_builder(
    connection_pool: Arc<SshConnectionPool>,
    app_base_state: Arc<AppBaseState>,
) -> Router {
    // Every branch gets its state at build time so the merged router is
    // stateless, which is what `lib.rs` nests.
    let osc7_route = Router::new()
        .route(
            "/osc7_injection",
            get(terminal_osc7_injection_get).post(terminal_osc7_injection_set),
        )
        .with_state(app_base_state.clone());
    let exec_route = Router::new()
        .route("/exec", post(exec_handler))
        .with_state(connection_pool.clone());

    Router::new()
        .nest(
            "/terminal",
            Router::new()
                .merge(osc7_route)
                .merge(handlers::terminal_router_builder(
                    connection_pool,
                    app_base_state,
                )),
        )
        .merge(exec_route)
        .fallback(|| async { "not supported" })
}
