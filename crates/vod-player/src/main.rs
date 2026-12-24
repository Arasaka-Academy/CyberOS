use std::process::ExitCode;

use cyberos_vod_player::config::VodPlayerConfig;
use cyberos_vod_player::error::{ErrorCode, VodError};
use cyberos_vod_player::server::VodPlayerServer;

#[tokio::main]
async fn main() -> ExitCode {
    if let Err(error) = cyberos_runtime::init_tracing("info") {
        eprintln!("could not initialize tracing: {error}");
        return std::process::ExitCode::FAILURE;
    }
    match run().await {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            tracing::error!(code = ?error.code, message = %error.message, "VOD player stopped");
            ExitCode::FAILURE
        }
    }
}

async fn run() -> Result<(), VodError> {
    if std::env::args_os().nth(1).is_some() {
        return Err(VodError::new(
            ErrorCode::InvalidCommand,
            "usage: cyberos-vod-player",
            400,
        ));
    }
    let config = VodPlayerConfig::load()?;
    if !config.enabled {
        tracing::info!("VOD player is disabled");
        return Ok(());
    }
    VodPlayerServer::new(config).await?.run().await
}
