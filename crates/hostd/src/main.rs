use std::process::ExitCode;

use cyberos_hostd::config::HostdConfig;
use cyberos_hostd::error::{ErrorCode, HostdError};
use cyberos_hostd::server::HostdServer;

#[tokio::main]
async fn main() -> ExitCode {
    if let Err(error) = cyberos_runtime::init_tracing("info") {
        eprintln!("could not initialize tracing: {error}");
        return std::process::ExitCode::FAILURE;
    }

    let result = run().await;
    match result {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            tracing::error!(code = ?error.code, message = %error.message, "hostd stopped");
            ExitCode::FAILURE
        }
    }
}

async fn run() -> Result<(), HostdError> {
    if std::env::args_os().nth(1).is_some() {
        return Err(HostdError::new(
            400,
            ErrorCode::Validation,
            "usage: cyberos-hostd",
        ));
    }
    let config = HostdConfig::load()?;
    HostdServer::new(config).run().await
}
