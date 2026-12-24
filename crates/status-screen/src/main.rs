use std::process::ExitCode;

use cyberos_status_screen::{StatusScreenClient, run_service};

#[tokio::main]
async fn main() -> ExitCode {
    let _ = rustls::crypto::ring::default_provider().install_default();
    if let Err(error) = cyberos_runtime::init_tracing("info") {
        eprintln!("could not initialize tracing: {error}");
        return std::process::ExitCode::FAILURE;
    }
    let url = std::env::var("CYBEROS_STATUS_SCREEN_API_URL")
        .unwrap_or_else(|_| "http://127.0.0.1:3010".to_owned());
    let result = match StatusScreenClient::new(url) {
        Ok(client) => run_service(client).await.map_err(|error| error.to_string()),
        Err(error) => Err(error.to_string()),
    };
    match result {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            tracing::error!(%error, "status screen stopped");
            ExitCode::FAILURE
        }
    }
}
