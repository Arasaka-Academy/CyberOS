use std::process::ExitCode;

use cyberos_photos::Photos;
use cyberos_photos::config::Config;
use cyberos_photos::error::PhotosError;

#[tokio::main]
async fn main() -> ExitCode {
    if let Err(error) = cyberos_runtime::init_tracing("info") {
        eprintln!("could not initialize tracing: {error}");
        return std::process::ExitCode::FAILURE;
    }
    match run().await {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            tracing::error!(code = error.code.as_str(), message = %error.message, "Photos stopped");
            ExitCode::FAILURE
        }
    }
}

async fn run() -> Result<(), PhotosError> {
    let worker = Photos::new(Config::load()?)?;
    let shutdown = worker.shutdown_token();
    let _shutdown_handler = cyberos_runtime::install_shutdown(shutdown);
    worker.run().await
}
