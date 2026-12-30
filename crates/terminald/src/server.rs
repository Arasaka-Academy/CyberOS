use std::collections::HashSet;
use std::os::unix::fs::{FileTypeExt, PermissionsExt};
use std::os::unix::process::ExitStatusExt;
use std::path::Path;
use std::sync::Arc;
use std::time::Duration;

use bytes::BytesMut;
use cyberos_ipc::{decode_frame, encode_frame};
use nix::unistd::{Gid, Uid, chown};
use serde::Serialize;
use tokio::fs;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{UnixListener, UnixStream};
use tokio::sync::{Mutex, watch};
use tokio::task::JoinSet;
use tokio::time::{interval, timeout};
use uuid::Uuid;

use crate::config::TerminalConfig;
use crate::error::{ErrorCode, TerminalError};
use crate::protocol::{
    ClientFrame, CloseResult, Command, DestroyResult, EventEnvelope, ExitPayload, MAX_FRAME_BYTES,
    MAX_OUTPUT_BYTES, OpenResult, Request, ResponseEnvelope, UNKNOWN_REQUEST_ID,
};
use crate::pty;
use crate::tmux::TmuxManager;

const MAX_CONNECTIONS: usize = 64;
const WRITE_TIMEOUT: Duration = Duration::from_secs(5);
const INPUT_TIMEOUT: Duration = Duration::from_secs(5);
const REAPER_INTERVAL: Duration = Duration::from_secs(60);

pub struct TerminalServer {
    config: TerminalConfig,
    state: Arc<ServerState>,
}

struct ServerState {
    tmux: TmuxManager,
    attachments: Mutex<HashSet<String>>,
}

impl TerminalServer {
    pub fn new(config: TerminalConfig) -> Self {
        let tmux = TmuxManager::new(
            config.tmux_socket_path.clone(),
            config.account.clone(),
            config.max_sessions,
        );
        Self {
            config,
            state: Arc::new(ServerState {
                tmux,
                attachments: Mutex::new(HashSet::new()),
            }),
        }
    }

    pub async fn run(self) -> Result<(), TerminalError> {
        self.run_with_reaper_interval(REAPER_INTERVAL).await
    }

    async fn run_with_reaper_interval(
        self,
        reaper_interval: Duration,
    ) -> Result<(), TerminalError> {
        self.state.tmux.ensure_available().await?;
        if let Some(parent) = self.config.tmux_socket_path.parent() {
            fs::create_dir_all(parent).await?;
            fs::set_permissions(parent, std::fs::Permissions::from_mode(0o700)).await?;
        }
        let listener = bind_socket(
            &self.config.socket_path,
            self.config.account.uid,
            self.config.account.gid,
        )
        .await?;
        tracing::info!(socket = %self.config.socket_path.display(), "terminal listening");

        let (shutdown_tx, shutdown_rx) = watch::channel(false);
        let mut connections = JoinSet::new();
        let mut reaping = JoinSet::new();
        let mut reaper = interval(reaper_interval);
        reaper.tick().await;

        loop {
            tokio::select! {
                result = listener.accept() => {
                    let (mut stream, _) = result?;
                    if connections.len() >= MAX_CONNECTIONS {
                        let response = ResponseEnvelope::failure(
                            UNKNOWN_REQUEST_ID.to_owned(),
                            TerminalError::unavailable("Terminal connection limit reached"),
                        );
                        let _ = write_json(&mut stream, &response).await;
                        continue;
                    }
                    let state = Arc::clone(&self.state);
                    let config = self.config.clone();
                    let shutdown = shutdown_rx.clone();
                    connections.spawn(async move {
                        if let Err(error) = handle_connection(stream, state, config, shutdown).await {
                            tracing::warn!(code = ?error.code, message = %error.message, "terminal connection failed");
                        }
                    });
                }
                result = connections.join_next(), if !connections.is_empty() => {
                    if let Some(Err(error)) = result {
                        tracing::warn!(message = %error, "terminal connection task failed");
                    }
                }
                _ = reaper.tick(), if reaping.is_empty() => {
                    let tmux = self.state.tmux.clone();
                    let idle_timeout_ms = self.config.idle_timeout_ms;
                    reaping.spawn(async move {
                        match tmux.reap_expired(idle_timeout_ms).await {
                            Ok(reaped) => {
                                for session in reaped {
                                    tracing::info!(session, "reaped idle terminal session");
                                }
                            }
                            Err(error) => {
                                tracing::warn!(code = ?error.code, message = %error.message, "unable to reap terminal sessions");
                            }
                        }
                    });
                }
                result = reaping.join_next(), if !reaping.is_empty() => {
                    if let Some(Err(error)) = result {
                        tracing::warn!(message = %error, "terminal reaper task failed");
                    }
                }
                result = shutdown_signal() => {
                    result?;
                    break;
                }
            }
        }

        let _ = shutdown_tx.send(true);
        reaping.shutdown().await;
        drop(listener);
        while let Some(result) = connections.join_next().await {
            if let Err(error) = result {
                tracing::warn!(message = %error, "terminal task failed during shutdown");
            }
        }
        remove_socket(&self.config.socket_path).await?;
        Ok(())
    }
}

async fn bind_socket(path: &Path, uid: u32, gid: u32) -> Result<UnixListener, TerminalError> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).await?;
    }
    match fs::symlink_metadata(path).await {
        Ok(metadata) if metadata.file_type().is_socket() => match UnixStream::connect(path).await {
            Ok(_) => {
                return Err(TerminalError::conflict(
                    "Terminal socket is already owned by a running daemon",
                ));
            }
            Err(error) if error.kind() == std::io::ErrorKind::ConnectionRefused => {
                fs::remove_file(path).await?;
            }
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
            Err(error) => {
                return Err(TerminalError::unavailable(format!(
                    "Unable to verify the existing Terminal socket: {error}"
                )));
            }
        },
        Ok(_) => {
            return Err(TerminalError::validation(
                "Terminal socket path is occupied by a non-socket",
            ));
        }
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
        Err(error) => return Err(error.into()),
    }
    let listener = UnixListener::bind(path)?;
    fs::set_permissions(path, std::fs::Permissions::from_mode(0o660)).await?;
    chown(path, Some(Uid::from_raw(uid)), Some(Gid::from_raw(gid)))?;
    Ok(listener)
}

async fn remove_socket(path: &Path) -> Result<(), TerminalError> {
    match fs::symlink_metadata(path).await {
        Ok(metadata) if metadata.file_type().is_socket() => fs::remove_file(path).await?,
        Ok(_) => {}
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
        Err(error) => return Err(error.into()),
    }
    Ok(())
}

async fn handle_connection(
    mut stream: UnixStream,
    state: Arc<ServerState>,
    config: TerminalConfig,
    shutdown: watch::Receiver<bool>,
) -> Result<(), TerminalError> {
    let credentials = stream.peer_cred()?;
    if credentials.uid() != config.account.uid {
        write_json(
            &mut stream,
            &ResponseEnvelope::failure(
                UNKNOWN_REQUEST_ID.to_owned(),
                TerminalError::new(403, ErrorCode::Forbidden, "Terminal caller is not allowed"),
            ),
        )
        .await?;
        return Ok(());
    }

    let mut frames = FrameReader::default();
    let frame = timeout(
        Duration::from_millis(config.connect_timeout_ms),
        frames.read_next(&mut stream),
    )
    .await
    .map_err(|_| TerminalError::timeout("Timed out waiting for Terminal request"))??
    .ok_or_else(|| TerminalError::protocol("Terminal connection closed before request"))?;
    let request = match ClientFrame::parse(&frame).and_then(ClientFrame::into_request) {
        Ok(request) => request,
        Err(error) => {
            write_json(
                &mut stream,
                &ResponseEnvelope::failure(UNKNOWN_REQUEST_ID.to_owned(), error),
            )
            .await?;
            return Ok(());
        }
    };

    match request {
        Request::Destroy { id, payload } => {
            if payload.user != config.account.name {
                write_json(
                    &mut stream,
                    &ResponseEnvelope::failure(
                        id,
                        TerminalError::new(
                            403,
                            ErrorCode::Forbidden,
                            "Terminal user is not allowed",
                        ),
                    ),
                )
                .await?;
                return Ok(());
            }
            let response = match state.tmux.destroy(&payload.session_name).await {
                Ok(()) => ResponseEnvelope::success(
                    id,
                    DestroyResult {
                        session_name: payload.session_name,
                    },
                ),
                Err(error) => ResponseEnvelope::failure(id, error),
            };
            write_json(&mut stream, &response).await?;
            Ok(())
        }
        Request::Open { id, payload } => {
            if payload.user != config.account.name {
                write_json(
                    &mut stream,
                    &ResponseEnvelope::failure(
                        id,
                        TerminalError::new(
                            403,
                            ErrorCode::Forbidden,
                            "Terminal user is not allowed",
                        ),
                    ),
                )
                .await?;
                return Ok(());
            }
            let session_name = payload
                .session_name
                .unwrap_or_else(|| format!("cyberos-{}", Uuid::new_v4().simple()));
            {
                let mut attachments = state.attachments.lock().await;
                if !attachments.insert(session_name.clone()) {
                    write_json(
                        &mut stream,
                        &ResponseEnvelope::failure(
                            id,
                            TerminalError::conflict("Terminal session is already attached"),
                        ),
                    )
                    .await?;
                    return Ok(());
                }
            }
            let result = run_open_session(
                &mut stream,
                &mut frames,
                &state,
                &config,
                shutdown,
                id,
                session_name.clone(),
                payload.persistent,
                payload.cols,
                payload.rows,
            )
            .await;
            state.attachments.lock().await.remove(&session_name);
            result
        }
        Request::Close { id, .. } => {
            write_json(
                &mut stream,
                &ResponseEnvelope::failure(
                    id,
                    TerminalError::protocol("Terminal session is not open"),
                ),
            )
            .await
        }
    }
}

#[allow(clippy::too_many_arguments)]
async fn run_open_session(
    stream: &mut UnixStream,
    frames: &mut FrameReader,
    state: &ServerState,
    config: &TerminalConfig,
    mut shutdown: watch::Receiver<bool>,
    request_id: String,
    session_name: String,
    persistent: bool,
    cols: u16,
    rows: u16,
) -> Result<(), TerminalError> {
    if let Err(error) = state.tmux.ensure_session(&session_name, persistent).await {
        write_json(stream, &ResponseEnvelope::failure(request_id, error)).await?;
        return Ok(());
    }
    let command = state.tmux.attach_command(&session_name);
    let mut process = match pty::spawn(command, cols, rows) {
        Ok(process) => process,
        Err(error) => {
            // `ensure_session` may have created a managed tmux session before
            // PTY allocation failed. Mark it detached so the reaper can clean
            // it up instead of leaving an immortal unattached session.
            if let Err(cleanup_error) = state.tmux.mark_detached(&session_name).await {
                tracing::warn!(
                    session = %session_name,
                    message = %cleanup_error.message,
                    "unable to mark terminal session detached after PTY failure"
                );
            }
            write_json(stream, &ResponseEnvelope::failure(request_id, error)).await?;
            return Ok(());
        }
    };
    let mut lifecycle = SessionLifecycle::default();
    let result = async {
        state.tmux.mark_attached(&session_name).await?;
        let stream_id = Uuid::new_v4().to_string();
        write_json(
            stream,
            &ResponseEnvelope::success(
                request_id,
                OpenResult {
                    stream_id: stream_id.clone(),
                    user: config.account.name.clone(),
                    cwd: config.account.home.to_string_lossy().into_owned(),
                    shell: config.account.shell.to_string_lossy().into_owned(),
                },
            ),
        )
        .await?;

        let mut output = vec![0_u8; MAX_OUTPUT_BYTES];
        loop {
            tokio::select! {
                frame = frames.read_next(stream) => {
                    let Some(frame) = frame? else {
                        break;
                    };
                    match handle_session_frame(
                        &frame,
                        &stream_id,
                        &session_name,
                        &state.tmux,
                        &process.master,
                    )
                    .await
                    {
                        Ok(SessionFrameResult::Continue) => {}
                        Ok(SessionFrameResult::Close { id, destroy }) => {
                            if destroy {
                                state.tmux.destroy(&session_name).await?;
                                lifecycle.destroyed = true;
                            } else {
                                state.tmux.mark_detached(&session_name).await?;
                                lifecycle.detached = true;
                            }
                            write_json(
                                stream,
                                &ResponseEnvelope::success(id, CloseResult { closed: true }),
                            )
                            .await?;
                            break;
                        }
                        Err(error) => {
                            write_json(stream, &EventEnvelope::error(stream_id.clone(), error)).await?;
                            break;
                        }
                    }
                }
                read = pty::read_chunk(&process.master, &mut output) => {
                    match read {
                        Ok(0) => {
                            let status = process.child.wait().await?;
                            lifecycle.child_exited = true;
                            send_exit(stream, &state.tmux, &session_name, &stream_id, status).await?;
                            break;
                        }
                        Ok(count) => {
                            write_json(stream, &EventEnvelope::output(stream_id.clone(), &output[..count])).await?;
                        }
                        Err(error) if error.raw_os_error() == Some(nix::libc::EIO) => {
                            let status = process.child.wait().await?;
                            lifecycle.child_exited = true;
                            send_exit(stream, &state.tmux, &session_name, &stream_id, status).await?;
                            break;
                        }
                        Err(error) => {
                            write_json(
                                stream,
                                &EventEnvelope::error(
                                    stream_id.clone(),
                                    TerminalError::unavailable(format!("Terminal PTY read failed: {error}")),
                                ),
                            ).await?;
                            break;
                        }
                    }
                }
                status = process.child.wait() => {
                    let status = status?;
                    lifecycle.child_exited = true;
                    send_exit(stream, &state.tmux, &session_name, &stream_id, status).await?;
                    break;
                }
                result = shutdown.changed() => {
                    if result.is_err() || *shutdown.borrow() {
                        break;
                    }
                }
            }
        }
        Ok(())
    }
    .await;

    if lifecycle.should_terminate_child() {
        pty::terminate(&mut process.child).await;
    }
    if lifecycle.should_mark_detached()
        && let Err(error) = state.tmux.mark_detached(&session_name).await
    {
        tracing::warn!(session = session_name, message = %error.message, "unable to mark terminal session detached");
    }
    result
}

#[derive(Default)]
struct SessionLifecycle {
    child_exited: bool,
    destroyed: bool,
    detached: bool,
}

impl SessionLifecycle {
    fn should_terminate_child(&self) -> bool {
        !self.child_exited
    }

    fn should_mark_detached(&self) -> bool {
        !self.destroyed && !self.detached
    }
}

enum SessionFrameResult {
    Continue,
    Close { id: String, destroy: bool },
}

async fn handle_session_frame(
    frame: &[u8],
    expected_stream_id: &str,
    session_name: &str,
    tmux: &TmuxManager,
    master: &tokio::io::unix::AsyncFd<std::os::fd::OwnedFd>,
) -> Result<SessionFrameResult, TerminalError> {
    let parsed = ClientFrame::parse(frame)?;
    match parsed {
        ClientFrame::Command { .. } => match parsed.into_command()? {
            Command::Input { stream_id, data } => {
                require_stream(&stream_id, expected_stream_id)?;
                timeout(INPUT_TIMEOUT, pty::write_all(master, &data))
                    .await
                    .map_err(|_| TerminalError::timeout("Terminal input timed out"))??;
                Ok(SessionFrameResult::Continue)
            }
            Command::Resize {
                stream_id,
                cols,
                rows,
            } => {
                require_stream(&stream_id, expected_stream_id)?;
                pty::resize(master, cols, rows)?;
                tmux.resize(session_name, cols, rows).await?;
                Ok(SessionFrameResult::Continue)
            }
        },
        ClientFrame::Request { .. } => match parsed.into_request()? {
            Request::Close { id, payload } => {
                require_stream(&payload.stream_id, expected_stream_id)?;
                Ok(SessionFrameResult::Close {
                    id,
                    destroy: payload.destroy,
                })
            }
            _ => Err(TerminalError::protocol(
                "Unexpected Terminal request for an open session",
            )),
        },
    }
}

fn require_stream(actual: &str, expected: &str) -> Result<(), TerminalError> {
    if actual != expected {
        return Err(TerminalError::protocol("Terminal stream id does not match"));
    }
    Ok(())
}

async fn send_exit(
    stream: &mut UnixStream,
    tmux: &TmuxManager,
    session_name: &str,
    stream_id: &str,
    status: std::process::ExitStatus,
) -> Result<(), TerminalError> {
    let recoverable = tmux.has_session(session_name).await.unwrap_or(false);
    let signal = status.signal();
    let exit_code = status.code().unwrap_or_else(|| 128 + signal.unwrap_or(0));
    write_json(
        stream,
        &EventEnvelope::exit(
            stream_id.to_owned(),
            ExitPayload {
                exit_code,
                signal,
                recoverable,
            },
        ),
    )
    .await
}

#[derive(Default)]
struct FrameReader {
    buffer: BytesMut,
}

impl FrameReader {
    async fn read_next(
        &mut self,
        stream: &mut UnixStream,
    ) -> Result<Option<Vec<u8>>, TerminalError> {
        loop {
            match decode_frame(&mut self.buffer, MAX_FRAME_BYTES) {
                Ok(Some(frame)) => return Ok(Some(frame)),
                Ok(None) => {}
                Err(error) if error.to_string().contains("exceeds configured limit") => {
                    return Err(TerminalError::new(
                        413,
                        ErrorCode::OutputTooLarge,
                        "Terminal frame is too large",
                    ));
                }
                Err(error) => {
                    return Err(TerminalError::protocol(format!(
                        "Invalid Terminal JSONL frame: {error}"
                    )));
                }
            }
            let mut chunk = [0_u8; 8192];
            let count = stream.read(&mut chunk).await?;
            if count == 0 {
                if self.buffer.is_empty() {
                    return Ok(None);
                }
                return Err(TerminalError::protocol(
                    "Terminal JSONL frame ended before newline",
                ));
            }
            self.buffer.extend_from_slice(&chunk[..count]);
        }
    }
}

async fn write_json<T: Serialize>(stream: &mut UnixStream, value: &T) -> Result<(), TerminalError> {
    let payload = encode_frame(value, MAX_FRAME_BYTES).map_err(|error| {
        if error.to_string().contains("exceeds configured limit") {
            TerminalError::new(
                500,
                ErrorCode::Internal,
                "Encoded Terminal frame is too large",
            )
        } else {
            TerminalError::new(500, ErrorCode::Internal, "Could not encode Terminal frame")
        }
    })?;
    timeout(WRITE_TIMEOUT, stream.write_all(&payload))
        .await
        .map_err(|_| TerminalError::timeout("Terminal socket write timed out"))??;
    Ok(())
}

async fn shutdown_signal() -> Result<(), TerminalError> {
    #[cfg(unix)]
    {
        let mut terminate =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())?;
        tokio::select! {
            _ = tokio::signal::ctrl_c() => {}
            _ = terminate.recv() => {}
        }
        Ok(())
    }
    #[cfg(not(unix))]
    {
        tokio::signal::ctrl_c().await?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::Account;
    use tempfile::tempdir;

    #[tokio::test]
    #[ignore = "requires tmux and bash; CI runs the reaper integration test explicitly"]
    async fn stalled_reaper_does_not_block_new_requests() {
        let directory = tempdir().unwrap();
        let config = TerminalConfig {
            socket_path: directory.path().join("terminal.sock"),
            tmux_socket_path: directory.path().join("tmux.sock"),
            account: Account {
                name: "test".to_owned(),
                uid: Uid::effective().as_raw(),
                gid: Gid::effective().as_raw(),
                home: directory.path().to_path_buf(),
                shell: "/bin/sh".into(),
            },
            idle_timeout_ms: 1000,
            connect_timeout_ms: 1000,
            max_sessions: 2,
        };
        // Accept the real tmux client without replying, like an unresponsive server.
        let tmux_listener = UnixListener::bind(&config.tmux_socket_path).unwrap();
        let socket = config.socket_path.clone();
        let terminal = TerminalServer::new(config);
        terminal
            .state
            .tmux
            .ensure_available()
            .await
            .expect("tmux and bash are required for the reaper integration test");
        let server = tokio::spawn(terminal.run_with_reaper_interval(Duration::from_millis(20)));
        let result = async {
            let (_stalled_client, _) = timeout(Duration::from_secs(2), tmux_listener.accept())
                .await
                .expect("reaper should connect to tmux")
                .unwrap();
            let mut stream = UnixStream::connect(&socket).await.unwrap();
            stream.write_all(b"{}\n").await.unwrap();
            timeout(
                Duration::from_millis(500),
                FrameReader::default().read_next(&mut stream),
            )
            .await
        }
        .await;
        server.abort();
        let _ = server.await;
        assert!(result.is_ok(), "new request was blocked by the reaper");
        let response: serde_json::Value =
            serde_json::from_slice(&result.unwrap().unwrap().unwrap()).unwrap();
        assert_eq!(response["ok"], false);
    }

    #[tokio::test]
    async fn refuses_to_replace_an_active_socket() {
        let directory = tempdir().unwrap();
        let path = directory.path().join("terminald.sock");
        let listener = UnixListener::bind(&path).unwrap();

        let result = bind_socket(&path, Uid::effective().as_raw(), Gid::effective().as_raw()).await;
        let error = result.expect_err("active socket should be rejected");
        assert_eq!(error.code, ErrorCode::Conflict);
        assert!(UnixStream::connect(&path).await.is_ok());

        drop(listener);
    }

    #[tokio::test]
    async fn replaces_a_stale_socket() {
        let directory = tempdir().unwrap();
        let path = directory.path().join("terminald.sock");
        let listener = UnixListener::bind(&path).unwrap();
        drop(listener);

        let replacement = bind_socket(&path, Uid::effective().as_raw(), Gid::effective().as_raw())
            .await
            .unwrap();
        assert!(UnixStream::connect(&path).await.is_ok());

        drop(replacement);
    }

    #[test]
    fn session_cleanup_runs_exactly_when_needed() {
        let active = SessionLifecycle::default();
        assert!(active.should_terminate_child());
        assert!(active.should_mark_detached());

        let exited = SessionLifecycle {
            child_exited: true,
            ..SessionLifecycle::default()
        };
        assert!(!exited.should_terminate_child());
        assert!(exited.should_mark_detached());

        let detached = SessionLifecycle {
            detached: true,
            ..SessionLifecycle::default()
        };
        assert!(!detached.should_mark_detached());

        let destroyed = SessionLifecycle {
            destroyed: true,
            ..SessionLifecycle::default()
        };
        assert!(!destroyed.should_mark_detached());
    }

    #[tokio::test]
    async fn reads_partial_and_multiple_jsonl_frames() {
        let (mut client, mut server) = UnixStream::pair().unwrap();
        let writer = tokio::spawn(async move {
            client.write_all(b"{\"one\":").await.unwrap();
            client.write_all(b"1}\n{\"two\":2}\n").await.unwrap();
        });
        let mut reader = FrameReader::default();
        assert_eq!(
            reader.read_next(&mut server).await.unwrap().unwrap(),
            b"{\"one\":1}"
        );
        assert_eq!(
            reader.read_next(&mut server).await.unwrap().unwrap(),
            b"{\"two\":2}"
        );
        writer.await.unwrap();
    }

    #[tokio::test]
    async fn rejects_an_unterminated_frame() {
        let (mut client, mut server) = UnixStream::pair().unwrap();
        client.write_all(b"{\"one\":1}").await.unwrap();
        client.shutdown().await.unwrap();
        let mut reader = FrameReader::default();
        assert!(reader.read_next(&mut server).await.is_err());
    }
}
