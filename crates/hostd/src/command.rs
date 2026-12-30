use std::process::Stdio;
use std::time::Duration;

use async_trait::async_trait;
use nix::sys::signal::{Signal, killpg};
use nix::unistd::Pid;
use tokio::io::{AsyncRead, AsyncReadExt, AsyncWriteExt};
use tokio::process::Command;
use tokio::time::timeout;

use crate::error::{ErrorCode, HostdError};

pub const DEFAULT_COMMAND_TIMEOUT: Duration = Duration::from_secs(30);
pub const DEFAULT_OUTPUT_LIMIT: usize = 1024 * 1024;

struct ProcessGroupGuard {
    process_group: Option<Pid>,
}

impl ProcessGroupGuard {
    fn new(process_group: Option<Pid>) -> Self {
        Self { process_group }
    }

    fn kill(&mut self, signal: Signal) {
        if let Some(process_group) = self.process_group {
            let _ = killpg(process_group, signal);
        }
    }

    fn disarm(&mut self) {
        self.process_group = None;
    }
}

impl Drop for ProcessGroupGuard {
    fn drop(&mut self) {
        self.kill(Signal::SIGKILL);
    }
}

#[derive(Debug, Clone)]
pub struct CommandOutput {
    pub stdout: String,
    pub stderr: String,
    pub success: bool,
}

#[async_trait]
pub trait CommandRunner: Send + Sync {
    async fn run(
        &self,
        command: &str,
        args: &[String],
        input: Option<&[u8]>,
        command_timeout: Duration,
        output_limit: usize,
    ) -> Result<CommandOutput, HostdError>;
}

#[derive(Debug, Default)]
pub struct SystemCommandRunner;

#[async_trait]
impl CommandRunner for SystemCommandRunner {
    async fn run(
        &self,
        command: &str,
        args: &[String],
        input: Option<&[u8]>,
        command_timeout: Duration,
        output_limit: usize,
    ) -> Result<CommandOutput, HostdError> {
        let mut process_command = Command::new(command);
        process_command
            .args(args)
            .stdin(if input.is_some() {
                Stdio::piped()
            } else {
                Stdio::null()
            })
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .kill_on_drop(true);
        // SAFETY: setpgid is async-signal-safe and runs before the command
        // execs, isolating descendants for timeout cleanup.
        unsafe {
            process_command.pre_exec(|| {
                if nix::libc::setpgid(0, 0) != 0 {
                    return Err(std::io::Error::last_os_error());
                }
                Ok(())
            });
        }
        let mut child = process_command
            .spawn()
            .map_err(|_| HostdError::unavailable(format!("{command} is unavailable")))?;
        let process_group = child.id().map(|id| Pid::from_raw(id as i32));
        let mut process_group_guard = ProcessGroupGuard::new(process_group);

        let stdin = child.stdin.take();
        let stdout = child
            .stdout
            .take()
            .ok_or_else(|| HostdError::operation_failed("Could not capture command stdout"))?;
        let stderr = child
            .stderr
            .take()
            .ok_or_else(|| HostdError::operation_failed("Could not capture command stderr"))?;
        let input = input.map(ToOwned::to_owned);
        let mut input_task = tokio::spawn(async move {
            if let Some(mut stdin) = stdin {
                if let Some(input) = input {
                    stdin.write_all(&input).await?;
                }
                stdin.shutdown().await?;
            }
            Ok::<(), HostdError>(())
        });
        let mut stdout_task = tokio::spawn(read_bounded(stdout, output_limit, command.to_owned()));
        let mut stderr_task = tokio::spawn(read_bounded(stderr, output_limit, command.to_owned()));
        let execution = async {
            let mut child_wait = std::pin::pin!(child.wait());
            let mut status = None;
            let mut stdout = None;
            let mut stderr = None;
            let mut input_done = false;
            let mut stdout_done = false;
            let mut stderr_done = false;
            let mut failure = None;
            while status.is_none() || stdout.is_none() || stderr.is_none() || !input_done {
                tokio::select! {
                    result = &mut child_wait, if status.is_none() => {
                        match result {
                            Ok(value) => {
                                status = Some(value);
                                // Descendants may inherit the output pipes. Kill the group as
                                // soon as the command itself exits so readers can complete.
                                process_group_guard.kill(Signal::SIGKILL);
                            }
                            Err(error) => {
                                failure.get_or_insert_with(|| HostdError::operation_failed(error.to_string()));
                                process_group_guard.kill(Signal::SIGKILL);
                                break;
                            }
                        }
                    }
                    result = &mut input_task, if !input_done => {
                        input_done = true;
                        match result {
                            Ok(Ok(())) => {}
                            Ok(Err(error)) => {
                                failure.get_or_insert(error);
                                process_group_guard.kill(Signal::SIGKILL);
                                break;
                            }
                            Err(error) => {
                                failure.get_or_insert_with(|| HostdError::operation_failed(error.to_string()));
                                process_group_guard.kill(Signal::SIGKILL);
                                break;
                            }
                        }
                    }
                    result = &mut stdout_task, if !stdout_done => {
                        stdout_done = true;
                        match result {
                            Ok(Ok(value)) => stdout = Some(value),
                            Ok(Err(error)) => {
                                failure.get_or_insert(error);
                                process_group_guard.kill(Signal::SIGKILL);
                                break;
                            }
                            Err(error) => {
                                failure.get_or_insert_with(|| HostdError::operation_failed(error.to_string()));
                                process_group_guard.kill(Signal::SIGKILL);
                                break;
                            }
                        }
                    }
                    result = &mut stderr_task, if !stderr_done => {
                        stderr_done = true;
                        match result {
                            Ok(Ok(value)) => stderr = Some(value),
                            Ok(Err(error)) => {
                                failure.get_or_insert(error);
                                process_group_guard.kill(Signal::SIGKILL);
                                break;
                            }
                            Err(error) => {
                                failure.get_or_insert_with(|| HostdError::operation_failed(error.to_string()));
                                process_group_guard.kill(Signal::SIGKILL);
                                break;
                            }
                        }
                    }
                }
            }
            if let Some(error) = failure {
                return Err(error);
            }
            Ok::<_, HostdError>((
                status.ok_or_else(|| HostdError::operation_failed("Command status unavailable"))?,
                stdout.ok_or_else(|| HostdError::operation_failed("Command stdout unavailable"))?,
                stderr.ok_or_else(|| HostdError::operation_failed("Command stderr unavailable"))?,
            ))
        };
        let (status, stdout, stderr) = match timeout(command_timeout, execution).await {
            Ok(Ok(result)) => result,
            Ok(Err(error)) => {
                process_group_guard.kill(Signal::SIGKILL);
                input_task.abort();
                stdout_task.abort();
                stderr_task.abort();
                let _ = child.wait().await;
                process_group_guard.disarm();
                return Err(error);
            }
            Err(_) => {
                process_group_guard.kill(Signal::SIGTERM);
                if timeout(Duration::from_secs(2), child.wait()).await.is_err() {
                    process_group_guard.kill(Signal::SIGKILL);
                    let _ = child.wait().await;
                }
                input_task.abort();
                stdout_task.abort();
                stderr_task.abort();
                process_group_guard.kill(Signal::SIGKILL);
                process_group_guard.disarm();
                return Err(HostdError::new(
                    504,
                    ErrorCode::Timeout,
                    format!("{command} timed out"),
                ));
            }
        };
        // A command can exit while a descendant remains in its process group.
        // Reap the command, then terminate the group before returning.
        process_group_guard.kill(Signal::SIGKILL);
        process_group_guard.disarm();
        Ok(CommandOutput {
            stdout: String::from_utf8_lossy(&stdout).into_owned(),
            stderr: String::from_utf8_lossy(&stderr).into_owned(),
            success: status.success(),
        })
    }
}

async fn read_bounded<R: AsyncRead + Unpin>(
    mut reader: R,
    limit: usize,
    command: String,
) -> Result<Vec<u8>, HostdError> {
    let mut output = Vec::with_capacity(limit.min(8192));
    let mut chunk = [0_u8; 8192];
    loop {
        let read = reader.read(&mut chunk).await?;
        if read == 0 {
            return Ok(output);
        }
        if output.len().saturating_add(read) > limit {
            return Err(HostdError::new(
                502,
                ErrorCode::OutputTooLarge,
                format!("{command} output exceeded the limit"),
            ));
        }
        output.extend_from_slice(&chunk[..read]);
    }
}

pub async fn run_checked(
    runner: &dyn CommandRunner,
    command: &str,
    args: &[impl AsRef<str> + Sync],
    input: Option<&[u8]>,
) -> Result<String, HostdError> {
    let args = args
        .iter()
        .map(|arg| arg.as_ref().to_owned())
        .collect::<Vec<_>>();
    let output = runner
        .run(
            command,
            &args,
            input,
            DEFAULT_COMMAND_TIMEOUT,
            DEFAULT_OUTPUT_LIMIT,
        )
        .await?;
    if output.success {
        return Ok(output.stdout);
    }
    let message = if output.stderr.trim().is_empty() {
        output.stdout.trim()
    } else {
        output.stderr.trim()
    };
    Err(HostdError::operation_failed(if message.is_empty() {
        format!("{command} failed")
    } else {
        message.to_owned()
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn enforces_output_limits_while_reading() {
        let error = SystemCommandRunner
            .run(
                "sh",
                &["-c".to_owned(), "printf 123456".to_owned()],
                None,
                Duration::from_secs(1),
                5,
            )
            .await
            .unwrap_err();

        assert_eq!(error.code, ErrorCode::OutputTooLarge);
    }

    #[tokio::test]
    async fn output_limit_failure_terminates_a_running_command() {
        let error = SystemCommandRunner
            .run(
                "sh",
                &["-c".to_owned(), "printf 123456; sleep 30".to_owned()],
                None,
                Duration::from_secs(2),
                5,
            )
            .await
            .unwrap_err();

        assert_eq!(error.code, ErrorCode::OutputTooLarge);
    }

    #[tokio::test]
    async fn exits_when_a_descendant_keeps_output_pipes_open() {
        let output = tokio::time::timeout(
            Duration::from_secs(1),
            SystemCommandRunner.run(
                "sh",
                &["-c".to_owned(), "sleep 30 & exit 0".to_owned()],
                None,
                Duration::from_secs(1),
                DEFAULT_OUTPUT_LIMIT,
            ),
        )
        .await
        .expect("descendant output pipe must not block command completion")
        .expect("command should succeed");

        assert!(output.success);
    }

    #[tokio::test]
    async fn terminates_commands_that_exceed_the_timeout() {
        let error = SystemCommandRunner
            .run(
                "sh",
                &["-c".to_owned(), "sleep 1".to_owned()],
                None,
                Duration::from_millis(10),
                DEFAULT_OUTPUT_LIMIT,
            )
            .await
            .unwrap_err();

        assert_eq!(error.code, ErrorCode::Timeout);
    }

    #[tokio::test]
    async fn includes_stdin_writes_in_the_command_timeout() {
        let input = vec![b'x'; 1024 * 1024];
        let error = SystemCommandRunner
            .run(
                "sh",
                &["-c".to_owned(), "sleep 1".to_owned()],
                Some(&input),
                Duration::from_millis(10),
                DEFAULT_OUTPUT_LIMIT,
            )
            .await
            .unwrap_err();

        assert_eq!(error.code, ErrorCode::Timeout);
    }

    #[cfg(unix)]
    #[tokio::test]
    async fn timed_out_commands_kill_descendant_processes() {
        use std::fs;
        use std::time::Instant;

        let directory = tempfile::tempdir().unwrap();
        let child_pid_path = directory.path().join("child.pid");
        let error = SystemCommandRunner
            .run(
                "sh",
                &[
                    "-c".to_owned(),
                    "sleep 30 & echo $! > \"$1\"; wait".to_owned(),
                    "sh".to_owned(),
                    child_pid_path.to_string_lossy().into_owned(),
                ],
                None,
                Duration::from_millis(100),
                DEFAULT_OUTPUT_LIMIT,
            )
            .await
            .unwrap_err();
        assert_eq!(error.code, ErrorCode::Timeout);

        let deadline = Instant::now() + Duration::from_secs(1);
        let child_pid = loop {
            if let Ok(value) = fs::read_to_string(&child_pid_path)
                && let Ok(pid) = value.trim().parse::<i32>()
            {
                break pid;
            }
            assert!(Instant::now() < deadline, "command did not write child pid");
            tokio::task::yield_now().await;
        };
        assert!(
            nix::sys::signal::kill(nix::unistd::Pid::from_raw(child_pid), None).is_err(),
            "command descendant survived timeout"
        );
    }
}
