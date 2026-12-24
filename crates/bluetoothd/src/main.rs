use std::process::ExitCode;

use cyberos_bluetoothd::BluetoothTransferService;
use cyberos_bluetoothd::config::Config;

#[tokio::main]
async fn main() -> ExitCode {
    if let Err(error) = cyberos_runtime::init_tracing("info") {
        eprintln!("could not initialize tracing: {error}");
        return std::process::ExitCode::FAILURE;
    }
    let result = async {
        let config = Config::load()?;
        BluetoothTransferService::new(&config).await?.run().await
    }
    .await;
    match result {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            tracing::error!(message = %error, "Bluetooth transfer service stopped");
            ExitCode::FAILURE
        }
    }
}
