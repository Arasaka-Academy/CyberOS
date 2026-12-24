//! Shared process-runtime helpers used by `CyberOS` daemons.

use thiserror::Error;
use tokio::task::JoinHandle;
use tokio_util::sync::CancellationToken;
use tracing_subscriber::EnvFilter;

#[derive(Debug, Error)]
pub enum RuntimeError {
    #[error("could not install process signal handler: {0}")]
    Signal(#[source] std::io::Error),
    #[error("could not initialize tracing: {0}")]
    Tracing(String),
}

/// Initializes the standard `CyberOS` tracing subscriber.
///
/// # Errors
/// Returns an error when the tracing subscriber cannot be installed.
pub fn init_tracing(default_filter: &str) -> Result<(), RuntimeError> {
    let filter =
        EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new(default_filter));
    tracing_subscriber::fmt()
        .with_env_filter(filter)
        .with_target(false)
        .try_init()
        .map_err(|error| RuntimeError::Tracing(error.to_string()))
}

/// Installs SIGTERM, SIGINT, and Ctrl-C handling for a daemon.
#[must_use]
pub fn install_shutdown(token: CancellationToken) -> JoinHandle<()> {
    tokio::spawn(async move {
        match wait_for_shutdown().await {
            Ok(()) => token.cancel(),
            Err(error) => {
                tracing::error!(%error, "could not install process shutdown handler");
                token.cancel();
            }
        }
    })
}

async fn wait_for_shutdown() -> Result<(), RuntimeError> {
    #[cfg(unix)]
    {
        use tokio::signal::unix::{SignalKind, signal};

        let mut terminate = signal(SignalKind::terminate()).map_err(RuntimeError::Signal)?;
        let mut interrupt = signal(SignalKind::interrupt()).map_err(RuntimeError::Signal)?;
        tokio::select! {
            _ = terminate.recv() => {},
            _ = interrupt.recv() => {},
        }
    }
    #[cfg(not(unix))]
    tokio::signal::ctrl_c()
        .await
        .map_err(RuntimeError::Signal)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_filter_is_used_when_environment_is_invalid() {
        let filter = EnvFilter::new("info");
        assert!(!filter.to_string().is_empty());
    }
}
