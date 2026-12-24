use std::process::ExitCode;

use cyberos_monitor::{MonitorConfig, MonitorService};
#[tokio::main]
async fn main() -> ExitCode {
    if let Err(error) = cyberos_runtime::init_tracing("info") {
        eprintln!("could not initialize tracing: {error}");
        return ExitCode::FAILURE;
    }
    match run().await {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            tracing::error!(error = %error, "monitor stopped");
            ExitCode::FAILURE
        }
    }
}

async fn run() -> Result<(), cyberos_monitor::error::MonitorError> {
    let service = MonitorService::new(MonitorConfig::load()?);
    let _shutdown_handler = cyberos_runtime::install_shutdown(service.shutdown_token());
    service.run().await
}
