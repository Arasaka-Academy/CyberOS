use std::process::ExitCode;

use cyberos_terminald::config::TerminalConfig;
use cyberos_terminald::error::{ErrorCode, TerminalError};
use cyberos_terminald::server::TerminalServer;

#[tokio::main]
async fn main() -> ExitCode {
    if let Err(error) = cyberos_runtime::init_tracing("info") {
        eprintln!("could not initialize tracing: {error}");
        return std::process::ExitCode::FAILURE;
    }

    match run().await {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            tracing::error!(code = ?error.code, message = %error.message, "terminal stopped");
            ExitCode::FAILURE
        }
    }
}

async fn run() -> Result<(), TerminalError> {
    if std::env::args_os().nth(1).is_some() {
        return Err(TerminalError::new(
            400,
            ErrorCode::Validation,
            "usage: cyberos-terminald",
        ));
    }
    TerminalServer::new(TerminalConfig::load()?).run().await
}
