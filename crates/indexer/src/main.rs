use std::process::ExitCode;

use clap::{Parser, error::ErrorKind};
use cyberos_indexer::config::Config;
use cyberos_indexer::error::{ErrorCode, IndexerError};
use cyberos_indexer::{Indexer, OnceOptions};

#[tokio::main]
async fn main() -> ExitCode {
    if let Err(error) = cyberos_runtime::init_tracing("info") {
        eprintln!("could not initialize tracing: {error}");
        return std::process::ExitCode::FAILURE;
    }
    match run().await {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            tracing::error!(code = error.code.as_str(), message = %error.message, "Indexer stopped");
            ExitCode::FAILURE
        }
    }
}

async fn run() -> Result<(), IndexerError> {
    let mode = parse_arguments(std::env::args().skip(1))?;
    let RunMode::Run(once) = mode else {
        return Ok(());
    };
    let indexer = Indexer::new(Config::load()?)?;
    let shutdown = indexer.shutdown_token();
    let _shutdown_handler = cyberos_runtime::install_shutdown(shutdown);
    indexer.run(once).await
}

#[derive(Debug, PartialEq, Eq)]
enum RunMode {
    Help,
    Run(Option<OnceOptions>),
}

#[derive(Debug, Parser)]
#[command(name = "cyberos-indexer", disable_version_flag = true)]
struct Cli {
    /// Run one bounded indexing pass and exit.
    #[arg(long)]
    once: bool,
    /// Include descendants of the selected path during a one-shot run.
    #[arg(long, requires = "once")]
    recursive: bool,
    /// Restrict a one-shot run to one storage pool.
    #[arg(long, value_name = "STORAGE_POOL_ID", requires = "once")]
    storage_pool: Option<String>,
    /// Restrict a one-shot run to a relative path.
    #[arg(long, requires = "once")]
    path: Option<String>,
}

fn parse_arguments(arguments: impl IntoIterator<Item = String>) -> Result<RunMode, IndexerError> {
    let arguments = std::iter::once("cyberos-indexer".to_owned()).chain(arguments);
    let cli = match Cli::try_parse_from(arguments) {
        Ok(cli) => cli,
        Err(error) if error.kind() == ErrorKind::DisplayHelp => {
            print!("{error}");
            return Ok(RunMode::Help);
        }
        Err(error) => return Err(invalid_argument(error.to_string())),
    };
    let options = OnceOptions {
        storage_pool_id: cli.storage_pool,
        path: cli.path,
        recursive: cli.recursive,
    };
    Ok(RunMode::Run(cli.once.then_some(options)))
}

fn invalid_argument(message: impl Into<String>) -> IndexerError {
    IndexerError::new(ErrorCode::InvalidPath, message, false)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn help_exits_without_starting_the_daemon() {
        assert_eq!(
            parse_arguments(["--help".to_owned()]).unwrap(),
            RunMode::Help
        );
    }

    #[test]
    fn once_arguments_are_parsed_together() {
        let mode = parse_arguments([
            "--once".to_owned(),
            "--storage-pool".to_owned(),
            "local".to_owned(),
            "--path".to_owned(),
            "docs".to_owned(),
            "--recursive".to_owned(),
        ])
        .unwrap();
        assert_eq!(
            mode,
            RunMode::Run(Some(OnceOptions {
                storage_pool_id: Some("local".to_owned()),
                path: Some("docs".to_owned()),
                recursive: true,
            }))
        );
    }
}
