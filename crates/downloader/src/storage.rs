use std::ffi::{OsStr, OsString};
use std::fs::File;
#[cfg(test)]
use std::fs::OpenOptions;
#[cfg(target_os = "linux")]
use std::os::fd::{AsFd, AsRawFd};
#[cfg(test)]
use std::os::unix::fs::OpenOptionsExt;
use std::os::unix::fs::{MetadataExt, PermissionsExt};
use std::path::{Component, Path, PathBuf};
#[cfg(target_os = "linux")]
use std::process::Stdio;
#[cfg(target_os = "linux")]
use std::time::Duration;

#[cfg(not(target_os = "linux"))]
use nix::fcntl::openat;
use nix::fcntl::{Flock, FlockArg, OFlag};
use nix::sys::stat::Mode;
use nix::sys::stat::mkdirat;
#[cfg(target_os = "linux")]
use tokio::process::Command;

#[cfg(target_os = "linux")]
use nix::fcntl::{OpenHow, RenameFlags, ResolveFlag, openat2, renameat2};

use crate::db::Task;
use crate::error::{DownloadError, ErrorCode};
use cyberos_storage::{MountPolicy, RelativePath, SecureRoot, StorageError, StoragePoolId};

#[derive(Debug)]
pub struct StorageTarget {
    pool: SecureRoot,
    directory: File,
    directory_path: PathBuf,
    target_name: OsString,
    partial_name: OsString,
}

#[derive(Debug)]
pub struct TorrentStorageTarget {
    pool: SecureRoot,
    directory: File,
    directory_path: PathBuf,
    target_name: OsString,
    partial_name: OsString,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct FileIdentity {
    pub device: u64,
    pub inode: u64,
    pub size: u64,
}

impl StorageTarget {
    pub fn resolve(
        task: &Task,
        data_root: &Path,
        require_mount: bool,
    ) -> Result<Self, DownloadError> {
        validate_relative_path(Path::new(&task.target_directory))?;
        validate_relative_path(Path::new(&task.target_path))?;
        validate_relative_path(Path::new(&task.partial_path))?;
        let target_path = Path::new(&task.target_path);
        let partial_path = Path::new(&task.partial_path);
        if normalized_parent(target_path) != normalized_parent(partial_path)
            || normalized_parent(target_path)
                != normalize_relative(Path::new(&task.target_directory))
        {
            return Err(DownloadError::new(
                ErrorCode::Storage,
                "download partial file must share the target directory",
                false,
            ));
        }
        let target_name = target_path.file_name().ok_or_else(|| {
            DownloadError::new(
                ErrorCode::Storage,
                "download target has no file name",
                false,
            )
        })?;
        let partial_name = partial_path.file_name().ok_or_else(|| {
            DownloadError::new(
                ErrorCode::Storage,
                "download partial has no file name",
                false,
            )
        })?;
        let directory_relative = normalize_relative(Path::new(&task.target_directory));
        if target_name != OsStr::new(&task.target_file_name) {
            return Err(DownloadError::new(
                ErrorCode::Storage,
                "download target file name does not match its target path",
                false,
            ));
        }
        let (pool, directory, directory_path) = open_storage_directory(
            data_root,
            &task.storage_pool_id,
            &directory_relative,
            require_mount,
        )?;
        Ok(Self {
            pool,
            directory,
            directory_path,
            target_name: target_name.to_owned(),
            partial_name: partial_name.to_owned(),
        })
    }

    pub fn open_partial(&self, truncate: bool) -> Result<File, DownloadError> {
        let mut flags = OFlag::O_RDWR | OFlag::O_CREAT | OFlag::O_CLOEXEC | OFlag::O_NOFOLLOW;
        if truncate {
            flags |= OFlag::O_TRUNC;
        }
        open_file_beneath(
            &self.directory,
            &self.partial_name,
            flags,
            Mode::from_bits_truncate(0o600),
        )
    }

    pub fn open_partial_readonly(&self) -> Result<File, DownloadError> {
        open_file_beneath(
            &self.directory,
            &self.partial_name,
            OFlag::O_RDONLY | OFlag::O_CLOEXEC | OFlag::O_NOFOLLOW,
            Mode::empty(),
        )
    }

    pub fn lock_partial(&self) -> Result<Flock<File>, DownloadError> {
        let file = self.open_partial(false)?;
        Flock::lock(file, FlockArg::LockExclusiveNonblock).map_err(|(_, error)| {
            if error == nix::errno::Errno::EWOULDBLOCK {
                DownloadError::new(
                    ErrorCode::Storage,
                    "download partial file is already owned by another worker",
                    true,
                )
            } else {
                DownloadError::storage(error)
            }
        })
    }

    pub fn try_lock_existing_partial(&self) -> Result<Option<Flock<File>>, DownloadError> {
        if self.partial_identity()?.is_none() {
            return Ok(None);
        }
        let file = match self.open_partial_readonly() {
            Ok(file) => file,
            Err(_error) if self.partial_identity()?.is_none() => return Ok(None),
            Err(error) => return Err(error),
        };
        match Flock::lock(file, FlockArg::LockExclusiveNonblock) {
            Ok(lock) => Ok(Some(lock)),
            Err((_, error)) if error == nix::errno::Errno::EWOULDBLOCK => Ok(None),
            Err((_, error)) => Err(DownloadError::storage(error)),
        }
    }

    pub fn partial_identity(&self) -> Result<Option<FileIdentity>, DownloadError> {
        self.identity(&self.partial_name)
    }

    pub fn target_identity(&self) -> Result<Option<FileIdentity>, DownloadError> {
        self.identity(&self.target_name)
    }

    fn identity(&self, name: &OsStr) -> Result<Option<FileIdentity>, DownloadError> {
        match open_file_beneath(
            &self.directory,
            name,
            OFlag::O_RDONLY | OFlag::O_CLOEXEC | OFlag::O_NOFOLLOW,
            Mode::empty(),
        ) {
            Ok(file) => {
                let metadata = file.metadata().map_err(DownloadError::storage)?;
                if !metadata.is_file() {
                    return Err(DownloadError::new(
                        ErrorCode::Storage,
                        "download path is not a regular file",
                        false,
                    ));
                }
                Ok(Some(identity(&metadata)))
            }
            Err(error) if error.message.contains("No such file") => Ok(None),
            Err(error) => Err(error),
        }
    }

    pub fn available_bytes(&self) -> Result<u64, DownloadError> {
        self.pool.available_bytes().map_err(map_storage_error)
    }

    pub async fn prepare_publish(
        &self,
        file: &File,
        expected: FileIdentity,
    ) -> Result<(), DownloadError> {
        let metadata = file.metadata().map_err(DownloadError::storage)?;
        if identity(&metadata) != expected || !metadata.is_file() {
            return Err(DownloadError::new(
                ErrorCode::Storage,
                "download partial file changed before publication",
                false,
            ));
        }
        self.apply_default_acl(file).await?;
        file.set_permissions(std::fs::Permissions::from_mode(0o660))
            .map_err(DownloadError::storage)?;
        file.sync_all().map_err(DownloadError::storage)?;
        let current = file.metadata().map_err(DownloadError::storage)?;
        if identity(&current) != expected {
            return Err(DownloadError::new(
                ErrorCode::Storage,
                "download partial file changed while preparing publication",
                false,
            ));
        }
        Ok(())
    }

    pub fn publish(&self) -> Result<(), DownloadError> {
        if self.target_identity()?.is_some() {
            return Err(DownloadError::new(
                ErrorCode::TargetConflict,
                "download target already exists",
                false,
            ));
        }
        rename_no_replace(&self.directory, &self.partial_name, &self.target_name)?;
        self.sync_directory()
    }

    pub fn sync_directory(&self) -> Result<(), DownloadError> {
        self.directory.sync_all().map_err(DownloadError::storage)
    }

    pub fn remove_partial(&self) -> Result<(), DownloadError> {
        unlink_beneath(&self.directory, &self.directory_path, &self.partial_name)
    }

    async fn apply_default_acl(&self, _file: &File) -> Result<(), DownloadError> {
        #[cfg(target_os = "linux")]
        {
            let directory_path = format!(
                "/proc/{}/fd/{}",
                std::process::id(),
                self.directory.as_fd().as_raw_fd()
            );
            let output = tokio::time::timeout(
                Duration::from_secs(10),
                Command::new("getfacl")
                    .args(["-c", "-d", "--", &directory_path])
                    .stdout(Stdio::piped())
                    .stderr(Stdio::null())
                    .kill_on_drop(true)
                    .output(),
            )
            .await
            .map_err(|_| DownloadError::new(ErrorCode::Timeout, "getfacl timed out", false))?
            .map_err(DownloadError::storage)?;
            if !output.status.success() {
                return Err(DownloadError::new(
                    ErrorCode::Permission,
                    "getfacl failed",
                    false,
                ));
            }
            let entries = String::from_utf8_lossy(&output.stdout)
                .lines()
                .filter(|line| {
                    let fields: Vec<_> = line.split(':').collect();
                    fields.len() == 3
                        && matches!(fields[0], "user" | "group")
                        && !fields[1].is_empty()
                        && fields[2].len() == 3
                })
                .collect::<Vec<_>>()
                .join(",");
            if !entries.is_empty() {
                let file_path = format!("/proc/{}/fd/{}", std::process::id(), _file.as_raw_fd());
                let status = tokio::time::timeout(
                    Duration::from_secs(10),
                    Command::new("setfacl")
                        .args(["-m", &entries, "--", &file_path])
                        .kill_on_drop(true)
                        .status(),
                )
                .await
                .map_err(|_| DownloadError::new(ErrorCode::Timeout, "setfacl timed out", false))?
                .map_err(DownloadError::storage)?;
                if !status.success() {
                    return Err(DownloadError::new(
                        ErrorCode::Permission,
                        "setfacl failed",
                        false,
                    ));
                }
            }
        }
        Ok(())
    }
}

impl TorrentStorageTarget {
    pub fn resolve(
        task: &Task,
        data_root: &Path,
        require_mount: bool,
    ) -> Result<Self, DownloadError> {
        validate_relative_path(Path::new(&task.target_directory))?;
        validate_relative_path(Path::new(&task.target_path))?;
        validate_relative_path(Path::new(&task.partial_path))?;
        let target_path = Path::new(&task.target_path);
        let partial_path = Path::new(&task.partial_path);
        if normalized_parent(target_path) != normalized_parent(partial_path)
            || normalized_parent(target_path)
                != normalize_relative(Path::new(&task.target_directory))
        {
            return Err(DownloadError::new(
                ErrorCode::Storage,
                "torrent staging directory must share the target directory",
                false,
            ));
        }
        let target_name = target_path.file_name().ok_or_else(|| {
            DownloadError::new(ErrorCode::Storage, "torrent target has no name", false)
        })?;
        let partial_name = partial_path.file_name().ok_or_else(|| {
            DownloadError::new(
                ErrorCode::Storage,
                "torrent staging directory has no name",
                false,
            )
        })?;
        if target_name != OsStr::new(&task.target_file_name) {
            return Err(DownloadError::new(
                ErrorCode::Storage,
                "torrent target name does not match its target path",
                false,
            ));
        }
        let directory_relative = normalize_relative(Path::new(&task.target_directory));
        let (pool, directory, directory_path) = open_storage_directory(
            data_root,
            &task.storage_pool_id,
            &directory_relative,
            require_mount,
        )?;
        Ok(Self {
            pool,
            directory,
            directory_path,
            target_name: target_name.to_owned(),
            partial_name: partial_name.to_owned(),
        })
    }

    pub fn prepare_partial(&self) -> Result<PathBuf, DownloadError> {
        if path_exists(&self.directory_path.join(&self.target_name))? {
            return Err(DownloadError::new(
                ErrorCode::TargetConflict,
                "torrent target already exists",
                false,
            ));
        }
        let partial_path = self.directory_path.join(&self.partial_name);
        match std::fs::symlink_metadata(&partial_path) {
            Ok(metadata) if metadata.is_dir() && !metadata.file_type().is_symlink() => {
                return Ok(partial_path);
            }
            Ok(_) => {
                return Err(DownloadError::new(
                    ErrorCode::Storage,
                    "torrent staging path is not a real directory",
                    false,
                ));
            }
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
            Err(error) => return Err(DownloadError::storage(error)),
        }
        mkdirat(
            &self.directory,
            Path::new(&self.partial_name),
            Mode::from_bits_truncate(0o700),
        )
        .map_err(DownloadError::storage)?;
        self.directory.sync_all().map_err(DownloadError::storage)?;
        Ok(partial_path)
    }

    pub fn available_bytes(&self) -> Result<u64, DownloadError> {
        self.pool.available_bytes().map_err(map_storage_error)
    }

    pub fn final_path(&self) -> PathBuf {
        self.directory_path.join(&self.target_name)
    }

    pub fn recover_published_path(&self) -> Result<Option<PathBuf>, DownloadError> {
        let target = self.final_path();
        let metadata = match std::fs::symlink_metadata(&target) {
            Ok(metadata) => metadata,
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(None),
            Err(error) => return Err(DownloadError::storage(error)),
        };
        if !metadata.is_dir() || metadata.file_type().is_symlink() {
            return Err(DownloadError::new(
                ErrorCode::Storage,
                "published torrent path is not a real directory",
                false,
            ));
        }
        if path_exists(&self.directory_path.join(&self.partial_name))? {
            return Err(DownloadError::new(
                ErrorCode::Storage,
                "torrent staging and published directories both exist",
                false,
            ));
        }
        Ok(Some(target))
    }

    pub fn publish(&self) -> Result<(), DownloadError> {
        let partial_path = self.directory_path.join(&self.partial_name);
        let partial = std::fs::symlink_metadata(&partial_path).map_err(DownloadError::storage)?;
        if !partial.is_dir() || partial.file_type().is_symlink() {
            return Err(DownloadError::new(
                ErrorCode::Storage,
                "torrent staging path changed before publication",
                false,
            ));
        }
        normalize_torrent_tree(&partial_path)?;
        if path_exists(&self.directory_path.join(&self.target_name))? {
            return Err(DownloadError::new(
                ErrorCode::TargetConflict,
                "torrent target already exists",
                false,
            ));
        }
        rename_directory_no_replace(
            &self.directory,
            &self.directory_path,
            &self.partial_name,
            &self.target_name,
        )?;
        self.directory.sync_all().map_err(DownloadError::storage)
    }

    pub fn remove_partial(&self) -> Result<(), DownloadError> {
        let partial = self.directory_path.join(&self.partial_name);
        match std::fs::symlink_metadata(&partial) {
            Ok(metadata) if metadata.is_dir() && !metadata.file_type().is_symlink() => {
                std::fs::remove_dir_all(partial).map_err(DownloadError::storage)?;
                self.directory.sync_all().map_err(DownloadError::storage)
            }
            Ok(_) => Err(DownloadError::new(
                ErrorCode::Storage,
                "torrent staging path is not a real directory",
                false,
            )),
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
            Err(error) => Err(DownloadError::storage(error)),
        }
    }
}

fn normalize_torrent_tree(directory: &Path) -> Result<(), DownloadError> {
    for entry in std::fs::read_dir(directory).map_err(DownloadError::storage)? {
        let entry = entry.map_err(DownloadError::storage)?;
        let path = entry.path();
        let metadata = std::fs::symlink_metadata(&path).map_err(DownloadError::storage)?;
        let file_type = metadata.file_type();
        if file_type.is_symlink() {
            return Err(DownloadError::new(
                ErrorCode::Storage,
                "torrent staging directory contains a symbolic link",
                false,
            ));
        }
        if file_type.is_dir() {
            normalize_torrent_tree(&path)?;
            std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o770))
                .map_err(DownloadError::storage)?;
            continue;
        }
        if file_type.is_file() {
            std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o660))
                .map_err(DownloadError::storage)?;
            continue;
        }
        return Err(DownloadError::new(
            ErrorCode::Storage,
            "torrent staging directory contains a special file",
            false,
        ));
    }
    std::fs::set_permissions(directory, std::fs::Permissions::from_mode(0o770))
        .map_err(DownloadError::storage)
}

fn path_exists(path: &Path) -> Result<bool, DownloadError> {
    match std::fs::symlink_metadata(path) {
        Ok(_) => Ok(true),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(false),
        Err(error) => Err(DownloadError::storage(error)),
    }
}

fn open_storage_directory(
    data_root: &Path,
    storage_pool_id: &str,
    relative: &Path,
    require_mount: bool,
) -> Result<(SecureRoot, File, PathBuf), DownloadError> {
    let pool_id = StoragePoolId::try_from(storage_pool_id).map_err(map_storage_error)?;
    let pool = SecureRoot::open(
        data_root,
        &pool_id,
        if require_mount {
            MountPolicy::Required
        } else {
            MountPolicy::Optional
        },
    )
    .map_err(map_storage_error)?;
    let relative_path = if relative == Path::new(".") {
        RelativePath::root()
    } else {
        RelativePath::try_from(relative).map_err(map_storage_error)?
    };
    let directory = pool
        .open_directory(&relative_path)
        .map_err(map_storage_error)?;
    let directory_path = pool.path().join(relative);
    Ok((pool, directory, directory_path))
}

fn map_storage_error(error: StorageError) -> DownloadError {
    let message = error.to_string();
    match error {
        StorageError::InvalidPoolId(_)
        | StorageError::InvalidRelativePath(_)
        | StorageError::NotDirectory
        | StorageError::NotRegularFile => DownloadError::new(ErrorCode::Storage, message, false),
        StorageError::MountRequired
        | StorageError::UnsupportedMount
        | StorageError::MountChanged => DownloadError::new(ErrorCode::Storage, message, true),
        StorageError::Nix(error) => DownloadError::storage(error),
        StorageError::Io(error) => DownloadError::storage(error),
    }
}

#[cfg(target_os = "linux")]
fn rename_directory_no_replace(
    directory: &File,
    _directory_path: &Path,
    source: &OsStr,
    target: &OsStr,
) -> Result<(), DownloadError> {
    rename_no_replace(directory, source, target)
}

#[cfg(not(target_os = "linux"))]
fn rename_directory_no_replace(
    _directory: &File,
    directory_path: &Path,
    source: &OsStr,
    target: &OsStr,
) -> Result<(), DownloadError> {
    let target_path = directory_path.join(target);
    if path_exists(&target_path)? {
        return Err(DownloadError::new(
            ErrorCode::TargetConflict,
            "torrent target already exists",
            false,
        ));
    }
    std::fs::rename(directory_path.join(source), target_path).map_err(DownloadError::storage)
}

fn validate_relative_path(path: &Path) -> Result<(), DownloadError> {
    if path.is_absolute()
        || path
            .components()
            .any(|component| !matches!(component, Component::Normal(_) | Component::CurDir))
    {
        return Err(DownloadError::new(
            ErrorCode::Storage,
            "download path must remain beneath its storage pool",
            false,
        ));
    }
    Ok(())
}

fn normalized_parent(path: &Path) -> PathBuf {
    normalize_relative(path.parent().unwrap_or_else(|| Path::new(".")))
}

fn normalize_relative(path: &Path) -> PathBuf {
    let normalized: PathBuf = path
        .components()
        .filter_map(|component| match component {
            Component::Normal(value) => Some(value),
            Component::CurDir => None,
            _ => None,
        })
        .collect();
    if normalized.as_os_str().is_empty() {
        PathBuf::from(".")
    } else {
        normalized
    }
}

#[cfg(target_os = "linux")]
fn open_file_beneath(
    directory: &File,
    name: &OsStr,
    flags: OFlag,
    mode: Mode,
) -> Result<File, DownloadError> {
    let how = OpenHow::new()
        .flags(flags | OFlag::O_NONBLOCK)
        .mode(mode)
        .resolve(
            ResolveFlag::RESOLVE_BENEATH
                | ResolveFlag::RESOLVE_NO_SYMLINKS
                | ResolveFlag::RESOLVE_NO_MAGICLINKS
                | ResolveFlag::RESOLVE_NO_XDEV,
        );
    let file = openat2(directory, Path::new(name), how)
        .map(File::from)
        .map_err(DownloadError::storage)?;
    require_regular_file(file)
}

#[cfg(not(target_os = "linux"))]
fn open_file_beneath(
    directory: &File,
    name: &OsStr,
    flags: OFlag,
    mode: Mode,
) -> Result<File, DownloadError> {
    let file = openat(directory, Path::new(name), flags | OFlag::O_NONBLOCK, mode)
        .map(File::from)
        .map_err(DownloadError::storage)?;
    require_regular_file(file)
}

fn require_regular_file(file: File) -> Result<File, DownloadError> {
    if !file.metadata().map_err(DownloadError::storage)?.is_file() {
        return Err(DownloadError::new(
            ErrorCode::Storage,
            "download path is not a regular file",
            false,
        ));
    }
    Ok(file)
}

#[cfg(target_os = "linux")]
fn rename_no_replace(
    directory: &File,
    source: &OsStr,
    target: &OsStr,
) -> Result<(), DownloadError> {
    renameat2(
        directory,
        Path::new(source),
        directory,
        Path::new(target),
        RenameFlags::RENAME_NOREPLACE,
    )
    .map_err(|error| {
        if error == nix::errno::Errno::EEXIST {
            DownloadError::new(
                ErrorCode::TargetConflict,
                "download target already exists",
                false,
            )
        } else {
            DownloadError::storage(error)
        }
    })
}

#[cfg(not(target_os = "linux"))]
fn rename_no_replace(
    directory: &File,
    source: &OsStr,
    target: &OsStr,
) -> Result<(), DownloadError> {
    use std::os::fd::AsRawFd;
    let base = PathBuf::from(format!("/dev/fd/{}", directory.as_raw_fd()));
    if base.join(target).exists() {
        return Err(DownloadError::new(
            ErrorCode::TargetConflict,
            "download target already exists",
            false,
        ));
    }
    std::fs::rename(base.join(source), base.join(target)).map_err(DownloadError::storage)
}

#[cfg(target_os = "linux")]
fn unlink_beneath(directory: &File, _fallback: &Path, name: &OsStr) -> Result<(), DownloadError> {
    use nix::unistd::{UnlinkatFlags, unlinkat};
    match unlinkat(directory, Path::new(name), UnlinkatFlags::NoRemoveDir) {
        Ok(()) | Err(nix::errno::Errno::ENOENT) => Ok(()),
        Err(error) => Err(DownloadError::storage(error)),
    }
}

#[cfg(not(target_os = "linux"))]
fn unlink_beneath(_directory: &File, fallback: &Path, name: &OsStr) -> Result<(), DownloadError> {
    match std::fs::remove_file(fallback.join(name)) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(DownloadError::storage(error)),
    }
}

fn identity(metadata: &std::fs::Metadata) -> FileIdentity {
    FileIdentity {
        device: metadata.dev(),
        inode: metadata.ino(),
        size: metadata.len(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_fifo_without_waiting_for_a_writer() {
        let directory = tempfile::tempdir().unwrap();
        let pool_path = directory.path().join("pool");
        std::fs::create_dir(&pool_path).unwrap();
        let pool = SecureRoot::open(
            directory.path(),
            &StoragePoolId::try_from("pool").unwrap(),
            MountPolicy::Optional,
        )
        .unwrap();
        let target = StorageTarget {
            pool,
            directory: File::open(&pool_path).unwrap(),
            directory_path: pool_path.clone(),
            target_name: "source.fifo".into(),
            partial_name: "source.fifo".into(),
        };
        let path = pool_path.join("source.fifo");
        nix::unistd::mkfifo(
            &path,
            nix::sys::stat::Mode::S_IRUSR | nix::sys::stat::Mode::S_IWUSR,
        )
        .unwrap();

        let (send, receive) = std::sync::mpsc::channel();
        let worker = std::thread::spawn(move || {
            send.send(
                target.partial_identity().is_err()
                    && target.open_partial_readonly().is_err()
                    && target.open_partial(false).is_err(),
            )
            .unwrap();
        });
        let result = receive.recv_timeout(std::time::Duration::from_secs(1));
        // Unblock an unsafe open before failing so the regression cannot hang the suite.
        let writer = result.is_err().then(|| {
            OpenOptions::new()
                .read(true)
                .write(true)
                .custom_flags(nix::libc::O_NONBLOCK)
                .open(&path)
                .unwrap()
        });
        worker.join().unwrap();
        drop(writer);
        assert!(result.is_ok(), "FIFO open waited for a writer");
        assert!(result.unwrap(), "FIFO was accepted as a regular file");
    }

    #[test]
    fn rejects_parent_and_absolute_paths() {
        assert!(validate_relative_path(Path::new("downloads/file.bin")).is_ok());
        assert!(validate_relative_path(Path::new("../file.bin")).is_err());
        assert!(validate_relative_path(Path::new("/tmp/file.bin")).is_err());
    }

    #[test]
    fn torrent_directory_publish_stays_in_pool_and_never_overwrites() {
        let root = tempfile::tempdir().unwrap();
        let pool = root.path().join("pool-1");
        std::fs::create_dir(&pool).unwrap();
        std::fs::create_dir(pool.join("Downloads")).unwrap();
        let task = torrent_task();
        let target = TorrentStorageTarget::resolve(&task, root.path(), false).unwrap();
        let staging = target.prepare_partial().unwrap();
        std::fs::write(staging.join("file.bin"), b"new").unwrap();
        target.publish().unwrap();
        assert_eq!(
            std::fs::metadata(pool.join("Downloads/release"))
                .unwrap()
                .permissions()
                .mode()
                & 0o777,
            0o770
        );
        assert_eq!(
            std::fs::metadata(pool.join("Downloads/release/file.bin"))
                .unwrap()
                .permissions()
                .mode()
                & 0o777,
            0o660
        );
        assert_eq!(
            target.recover_published_path().unwrap(),
            Some(
                std::fs::canonicalize(&pool)
                    .unwrap()
                    .join("Downloads/release")
            )
        );
        assert_eq!(
            std::fs::read(pool.join("Downloads/release/file.bin")).unwrap(),
            b"new"
        );

        let target = TorrentStorageTarget::resolve(&task, root.path(), false).unwrap();
        assert!(target.prepare_partial().is_err());
        assert_eq!(
            std::fs::read(pool.join("Downloads/release/file.bin")).unwrap(),
            b"new"
        );
    }

    #[test]
    fn torrent_publish_rejects_symlinks_inside_the_staging_directory() {
        let root = tempfile::tempdir().unwrap();
        let pool = root.path().join("pool-1");
        std::fs::create_dir(&pool).unwrap();
        std::fs::create_dir(pool.join("Downloads")).unwrap();
        let outside = root.path().join("outside.bin");
        std::fs::write(&outside, b"outside").unwrap();
        let target = TorrentStorageTarget::resolve(&torrent_task(), root.path(), false).unwrap();
        let staging = target.prepare_partial().unwrap();
        std::os::unix::fs::symlink(&outside, staging.join("linked.bin")).unwrap();

        let error = target.publish().unwrap_err();

        assert_eq!(error.code, ErrorCode::Storage);
        assert!(error.to_string().contains("symbolic link"));
        assert!(!pool.join("Downloads/release").exists());
        assert_eq!(std::fs::read(outside).unwrap(), b"outside");
    }

    fn torrent_task() -> Task {
        Task {
            id: "torrent".to_owned(),
            url: "magnet:?xt=urn:btih:0123456789012345678901234567890123456789".to_owned(),
            storage_pool_id: "pool-1".to_owned(),
            target_directory: "Downloads".to_owned(),
            target_file_name: "release".to_owned(),
            target_path: "Downloads/release".to_owned(),
            partial_path: "Downloads/.release.cyberos-part".to_owned(),
            status: "running".to_owned(),
            received_bytes: 0,
            total_bytes: Some(3),
            speed_bytes_per_second: 0,
            etag: None,
            last_modified: None,
            worker_id: Some("worker".to_owned()),
            lease_expires_at: None,
            phase: None,
            download_mode: Some("torrent".to_owned()),
            expected_sha256: None,
            actual_sha256: None,
            retry_count: 0,
            next_retry_at: None,
            control_requested: None,
            segment_count: 0,
            source_kind: "magnet".to_owned(),
            torrent_info_hash: Some("0123456789012345678901234567890123456789".to_owned()),
            torrent_name: Some("release".to_owned()),
            torrent_metainfo: Some(b"torrent".to_vec()),
            selected_file_count: 1,
            selected_file_indices: vec![0],
            uploaded_bytes: 0,
            upload_speed_bytes_per_second: 0,
            peer_count: 0,
            seed_ratio_limit: 1.0,
            seed_time_limit_seconds: 7_200,
            content_completed_at: None,
            seed_started_at: None,
            engine_torrent_id: None,
        }
    }
}
