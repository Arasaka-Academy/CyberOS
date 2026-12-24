use std::fs::File;
#[cfg(target_os = "linux")]
use std::os::fd::AsRawFd;
use std::path::Path;
#[cfg(target_os = "linux")]
use std::path::PathBuf;
use std::time::Duration;

use cyberos_storage::{
    FileIdentity as SharedFileIdentity, MountPolicy, RelativePath, SecureRoot, StorageError,
};
use serde::Deserialize;

use crate::error::{ErrorCode, IndexerError};

pub type FileIdentity = SharedFileIdentity;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MountIdentity {
    pub source: Option<String>,
    pub uuid: Option<String>,
    pub fstype: Option<String>,
}

#[derive(Debug, Deserialize)]
struct FindmntOutput {
    #[serde(default)]
    filesystems: Vec<FindmntFilesystem>,
}

#[derive(Debug, Deserialize)]
struct FindmntFilesystem {
    source: Option<String>,
    uuid: Option<String>,
    fstype: Option<String>,
    target: Option<String>,
}

pub async fn probe_mount_identity(
    storage_pool_path: &Path,
    mount_policy: &str,
    expected_source: Option<&str>,
    expected_uuid: Option<&str>,
    expected_fstype: Option<&str>,
) -> Result<Option<MountIdentity>, IndexerError> {
    if mount_policy != "required" {
        return Ok(None);
    }
    let mut command = tokio::process::Command::new("findmnt");
    command
        .args(["--json", "--target"])
        .arg(storage_pool_path)
        .args(["--output", "SOURCE,UUID,FSTYPE,TARGET"])
        .kill_on_drop(true);
    let output = tokio::time::timeout(Duration::from_secs(10), command.output())
        .await
        .map_err(|_| {
            IndexerError::new(
                ErrorCode::CommandTimeout,
                "findmnt exceeded the mount probe timeout",
                true,
            )
        })?
        .map_err(|_| IndexerError::new(ErrorCode::ToolUnavailable, "findmnt unavailable", true))?;
    if !output.status.success() {
        return Err(IndexerError::new(
            ErrorCode::StorageUnavailable,
            "findmnt could not resolve NAS mount identity",
            true,
        ));
    }
    let stdout = String::from_utf8(output.stdout).map_err(|_| {
        IndexerError::new(
            ErrorCode::StorageUnavailable,
            "findmnt returned invalid UTF-8",
            true,
        )
    })?;
    let row = parse_findmnt(&stdout).ok_or_else(|| {
        IndexerError::new(
            ErrorCode::StorageUnavailable,
            "unable to parse mount identity",
            true,
        )
    })?;
    let target = row.target.as_deref().ok_or_else(|| {
        IndexerError::new(
            ErrorCode::StorageUnavailable,
            "mount target is missing",
            true,
        )
    })?;
    let root = std::fs::canonicalize(storage_pool_path).map_err(IndexerError::storage)?;
    let target = std::fs::canonicalize(target).map_err(IndexerError::storage)?;
    let dedicated = root == target;
    let matches = dedicated
        && expected_source.is_none_or(|value| row.source.as_deref() == Some(value))
        && expected_uuid.is_none_or(|value| row.uuid.as_deref() == Some(value))
        && expected_fstype.is_none_or(|value| row.fstype.as_deref() == Some(value));
    if !matches {
        return Err(IndexerError::new(
            ErrorCode::SourceChanged,
            if dedicated {
                "mount identity mismatch"
            } else {
                "storage pool is not a dedicated mountpoint"
            },
            true,
        ));
    }
    Ok(Some(MountIdentity {
        source: row.source,
        uuid: row.uuid,
        fstype: row.fstype,
    }))
}

fn parse_findmnt(output: &str) -> Option<FindmntFilesystem> {
    if let Ok(mut parsed) = serde_json::from_str::<FindmntOutput>(output)
        && !parsed.filesystems.is_empty()
    {
        return Some(parsed.filesystems.remove(0));
    }
    let line = output
        .lines()
        .map(str::trim)
        .find(|line| !line.is_empty())?;
    if line.starts_with("SOURCE") {
        return None;
    }
    let mut parts = line.split_whitespace();
    Some(FindmntFilesystem {
        source: parts.next().map(str::to_owned),
        uuid: parts.next().map(str::to_owned),
        fstype: parts.next().map(str::to_owned),
        target: parts.next().map(str::to_owned),
    })
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum EntryKind {
    File,
    Directory,
    Symlink,
    Other,
}

#[derive(Debug, Clone)]
pub struct DirectoryEntry {
    pub name: String,
    pub kind: EntryKind,
}

#[derive(Debug)]
pub struct StoragePoolStorage {
    root: SecureRoot,
    identity: FileIdentity,
}

impl StoragePoolStorage {
    pub fn open(path: &Path) -> Result<Self, IndexerError> {
        let root = SecureRoot::open_path(path, MountPolicy::Optional).map_err(map_storage_error)?;
        let identity = root.root_identity();
        Ok(Self { root, identity })
    }

    pub fn path(&self) -> &Path {
        self.root.path()
    }

    pub fn initial_identity(&self) -> FileIdentity {
        self.identity
    }

    pub fn verify_unchanged(&self) -> Result<(), IndexerError> {
        self.root.verify_unchanged().map_err(map_storage_error)
    }

    pub fn open_file(&self, relative: &Path) -> Result<File, IndexerError> {
        let relative = RelativePath::try_from(relative).map_err(map_storage_error)?;
        self.root.open_file(&relative).map_err(map_storage_error)
    }

    pub fn open_directory(&self, relative: &Path) -> Result<File, IndexerError> {
        let relative = RelativePath::try_from(relative).map_err(map_storage_error)?;
        self.root
            .open_directory(&relative)
            .map_err(map_storage_error)
    }

    pub fn list_directory(&self, relative: &Path) -> Result<Vec<DirectoryEntry>, IndexerError> {
        let _directory = self.open_directory(relative)?;
        #[cfg(target_os = "linux")]
        let descriptor_path = PathBuf::from(format!("/proc/self/fd/{}", _directory.as_raw_fd()));
        #[cfg(not(target_os = "linux"))]
        let descriptor_path = self.path().join(relative);
        let mut entries = Vec::new();
        for entry in std::fs::read_dir(descriptor_path).map_err(IndexerError::storage)? {
            let entry = entry.map_err(IndexerError::storage)?;
            let name = entry
                .file_name()
                .into_string()
                .map_err(|_| IndexerError::invalid_path("Indexer paths must be valid UTF-8"))?;
            let file_type = entry.file_type().map_err(IndexerError::storage)?;
            let kind = if file_type.is_symlink() {
                EntryKind::Symlink
            } else if file_type.is_dir() {
                EntryKind::Directory
            } else if file_type.is_file() {
                EntryKind::File
            } else {
                EntryKind::Other
            };
            entries.push(DirectoryEntry { name, kind });
        }
        entries.sort_by(|left, right| left.name.cmp(&right.name));
        Ok(entries)
    }

    pub fn identity_for(&self, relative: &Path) -> Result<FileIdentity, IndexerError> {
        let file = self.open_file(relative)?;
        Self::file_identity(&file)
    }

    pub fn file_identity(file: &File) -> Result<FileIdentity, IndexerError> {
        SharedFileIdentity::from_file(file).map_err(map_storage_error)
    }
}

fn map_storage_error(error: StorageError) -> IndexerError {
    match error {
        StorageError::InvalidPoolId(_)
        | StorageError::InvalidRelativePath(_)
        | StorageError::NotRegularFile => IndexerError::invalid_path(error.to_string()),
        StorageError::MountChanged => {
            IndexerError::new(ErrorCode::SourceChanged, error.to_string(), true)
        }
        other => IndexerError::storage(other),
    }
}

pub fn validate_relative_path(path: &Path) -> Result<(), IndexerError> {
    RelativePath::try_from(path)
        .map(|_| ())
        .map_err(map_storage_error)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs::OpenOptions;
    use std::os::unix::fs::OpenOptionsExt;

    #[test]
    fn rejects_fifo_without_waiting_for_a_writer() {
        let directory = tempfile::tempdir().unwrap();
        let storage = StoragePoolStorage::open(directory.path()).unwrap();
        let path = directory.path().join("source.fifo");
        nix::unistd::mkfifo(
            &path,
            nix::sys::stat::Mode::S_IRUSR | nix::sys::stat::Mode::S_IWUSR,
        )
        .unwrap();

        let (send, receive) = std::sync::mpsc::channel();
        let worker = std::thread::spawn(move || {
            send.send(storage.open_file(Path::new("source.fifo")).is_err())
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
    fn refuses_traversal_and_symlinks() {
        use std::os::unix::fs::symlink;

        let directory = tempfile::tempdir().unwrap();
        let root = directory.path().join("root");
        std::fs::create_dir(&root).unwrap();
        std::fs::write(root.join("ok.txt"), "ok").unwrap();
        std::fs::write(directory.path().join("outside.txt"), "secret").unwrap();
        symlink(directory.path().join("outside.txt"), root.join("link.txt")).unwrap();
        let storage = StoragePoolStorage::open(&root).unwrap();

        let opened = storage.open_file(Path::new("ok.txt"));
        assert!(opened.is_ok(), "{opened:?}");
        assert!(storage.open_file(Path::new("../outside.txt")).is_err());
        assert!(storage.open_file(Path::new("link.txt")).is_err());
    }

    #[test]
    fn parses_findmnt_json_identity() {
        let row = parse_findmnt(r#"{"filesystems":[{"source":"/dev/sda1","uuid":"abc","fstype":"ext4","target":"/cyberos/data/pool-1"}]}"#).unwrap();
        assert_eq!(row.source.as_deref(), Some("/dev/sda1"));
        assert_eq!(row.uuid.as_deref(), Some("abc"));
        assert_eq!(row.fstype.as_deref(), Some("ext4"));
        assert_eq!(row.target.as_deref(), Some("/cyberos/data/pool-1"));
    }
}
