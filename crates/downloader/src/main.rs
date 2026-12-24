use std::process::ExitCode;

use cyberos_downloader::Downloader;
use cyberos_downloader::config::Config;

#[tokio::main]
async fn main() -> ExitCode {
    if let Err(error) = cyberos_runtime::init_tracing("info") {
        eprintln!("could not initialize tracing: {error}");
        return std::process::ExitCode::FAILURE;
    }

    match run().await {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            tracing::error!(code = error.code.as_str(), message = %error.message, "downloader stopped");
            ExitCode::FAILURE
        }
    }
}

async fn run() -> Result<(), cyberos_downloader::error::DownloadError> {
    let config = Config::load()?;
    let downloader = Downloader::new(&config)?;
    let shutdown = downloader.shutdown_token();
    let _shutdown_handler = cyberos_runtime::install_shutdown(shutdown);
    downloader.run().await
}
