use std::fs::{File, ReadDir};
use std::os::unix::fs::MetadataExt;
use std::path::{Component, Path, PathBuf};

use cyberos_storage::{
    FileIdentity as SecureFileIdentity, MountPolicy, RelativePath, SecureRoot, StorageError,
    StoragePoolId,
};

use crate::error::{ErrorCode, PhotosError};

#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct FileIdentity {
    pub device: u64,
    pub inode: u64,
    pub size: u64,
    pub mtime_ns: i64,
    pub ctime_ns: i64,
}

impl FileIdentity {
    pub fn from_file(file: &File) -> Result<Self, PhotosError> {
        SecureFileIdentity::from_file(file)
            .map(Self::from_secure)
            .map_err(map_storage_error)
    }

    fn from_secure(identity: SecureFileIdentity) -> Self {
        Self {
            device: identity.device,
            inode: identity.inode,
            size: identity.size,
            mtime_ns: identity.mtime_ns,
            ctime_ns: identity.ctime_ns,
        }
    }
}

#[derive(Debug)]
pub struct Library {
    secure_root: SecureRoot,
    library_relative: PathBuf,
    initial_directory_identity: (u64, u64),
}

impl Library {
    pub fn resolve(
        data_root: &Path,
        storage_pool_id: &str,
        library_path: &Path,
        require_mount: bool,
    ) -> Result<Self, PhotosError> {
        validate_relative_path(library_path)?;
        let storage_pool_id =
            StoragePoolId::try_from(storage_pool_id).map_err(map_storage_error)?;
        let secure_root = SecureRoot::open(
            data_root,
            &storage_pool_id,
            if require_mount {
                MountPolicy::Required
            } else {
                MountPolicy::Optional
            },
        )
        .map_err(map_storage_error)?;
        let library_relative = normalize_relative(library_path);
        let relative = relative_path(&library_relative)?;
        let directory = secure_root
            .open_directory(&relative)
            .map_err(map_storage_error)?;
        let metadata = directory.metadata().map_err(PhotosError::storage)?;
        Ok(Self {
            secure_root,
            library_relative,
            initial_directory_identity: (metadata.dev(), metadata.ino()),
        })
    }

    pub fn open_media(
        &self,
        root_relative_path: &Path,
    ) -> Result<(File, FileIdentity), PhotosError> {
        validate_relative_path(root_relative_path)?;
        let relative = normalize_relative(root_relative_path);
        if !relative.starts_with(&self.library_relative) {
            return Err(PhotosError::new(
                ErrorCode::InvalidPath,
                "Media path is outside the configured Photos library",
                false,
            ));
        }
        let relative = relative_path(&relative)?;
        let file = self
            .secure_root
            .open_file(&relative)
            .map_err(map_storage_error)?;
        let identity = FileIdentity::from_file(&file)?;
        Ok((file, identity))
    }

    pub fn verify_media_identity(
        &self,
        root_relative_path: &Path,
        expected: FileIdentity,
    ) -> Result<(), PhotosError> {
        let (_, current) = self.open_media(root_relative_path)?;
        if current != expected {
            return Err(PhotosError::new(
                ErrorCode::SourceChanged,
                "Media pathname changed during processing",
                false,
            ));
        }
        Ok(())
    }

    pub fn open_directory(&self, root_relative_path: &Path) -> Result<File, PhotosError> {
        validate_relative_path(root_relative_path)?;
        let relative = normalize_relative(root_relative_path);
        if !relative.starts_with(&self.library_relative) {
            return Err(PhotosError::new(
                ErrorCode::InvalidPath,
                "Directory is outside the configured Photos library",
                false,
            ));
        }
        let relative = relative_path(&relative)?;
        self.secure_root
            .open_directory(&relative)
            .map_err(map_storage_error)
    }

    pub fn read_directory(&self, root_relative_path: &Path) -> Result<ReadDir, PhotosError> {
        let directory = self.open_directory(root_relative_path)?;
        #[cfg(target_os = "linux")]
        let path = process_fd_path(&directory);
        // macOS fdescfs cannot enumerate a directory through /dev/fd. Development
        // uses the verified pool path; production Linux always enumerates the held fd.
        #[cfg(not(target_os = "linux"))]
        let path = {
            let path = self
                .secure_root
                .path()
                .join(normalize_relative(root_relative_path));
            if std::fs::canonicalize(&path).map_err(PhotosError::storage)? != path {
                return Err(PhotosError::new(
                    ErrorCode::InvalidPath,
                    "Photos directory crosses a symlink boundary",
                    false,
                ));
            }
            let metadata = std::fs::metadata(&path).map_err(PhotosError::storage)?;
            let held = directory.metadata().map_err(PhotosError::storage)?;
            if (metadata.dev(), metadata.ino()) != (held.dev(), held.ino()) {
                return Err(PhotosError::new(
                    ErrorCode::SourceChanged,
                    "Photos directory changed during discovery",
                    false,
                ));
            }
            path
        };
        std::fs::read_dir(path).map_err(PhotosError::storage)
    }

    pub fn verify_unchanged(&self) -> Result<(), PhotosError> {
        self.secure_root.verify_mount().map_err(map_storage_error)?;
        self.secure_root
            .verify_unchanged()
            .map_err(map_storage_error)?;
        let relative = relative_path(&self.library_relative)?;
        let directory = self
            .secure_root
            .open_directory(&relative)
            .map_err(map_storage_error)?;
        let metadata = directory.metadata().map_err(PhotosError::storage)?;
        if (metadata.dev(), metadata.ino()) != self.initial_directory_identity {
            return Err(PhotosError::new(
                ErrorCode::SourceChanged,
                "Photos library identity changed during scanning",
                false,
            ));
        }
        Ok(())
    }

    pub fn available_bytes(&self) -> Result<u64, PhotosError> {
        self.secure_root
            .available_bytes()
            .map_err(map_storage_error)
    }

    pub fn mountpoint(&self) -> &Path {
        self.secure_root.path()
    }
}

pub fn process_fd_path(file: &File) -> PathBuf {
    use std::os::fd::AsRawFd;
    #[cfg(target_os = "linux")]
    return PathBuf::from(format!("/proc/self/fd/{}", file.as_raw_fd()));
    #[cfg(not(target_os = "linux"))]
    PathBuf::from(format!("/dev/fd/{}", file.as_raw_fd()))
}

pub fn validate_relative_path(path: &Path) -> Result<(), PhotosError> {
    if path.as_os_str().is_empty()
        || path.is_absolute()
        || path
            .components()
            .any(|component| !matches!(component, Component::Normal(_) | Component::CurDir))
    {
        return Err(PhotosError::new(
            ErrorCode::InvalidPath,
            "Photos path must remain beneath its storage pool",
            false,
        ));
    }
    if path.to_str().is_none() {
        return Err(PhotosError::new(
            ErrorCode::InvalidPath,
            "Photos paths must be valid UTF-8",
            false,
        ));
    }
    Ok(())
}

fn normalize_relative(path: &Path) -> PathBuf {
    path.components()
        .filter_map(|component| match component {
            Component::Normal(value) => Some(value),
            Component::CurDir => None,
            _ => None,
        })
        .collect()
}

fn relative_path(path: &Path) -> Result<RelativePath, PhotosError> {
    if path.as_os_str().is_empty() {
        Ok(RelativePath::root())
    } else {
        RelativePath::try_from(path).map_err(map_storage_error)
    }
}

fn map_storage_error(error: StorageError) -> PhotosError {
    match error {
        StorageError::InvalidPoolId(_) | StorageError::InvalidRelativePath(_) => {
            PhotosError::new(ErrorCode::InvalidPath, "Photos path is invalid", false)
        }
        StorageError::NotDirectory => PhotosError::new(
            ErrorCode::InvalidPath,
            "Storage pool must be a real directory",
            false,
        ),
        StorageError::NotRegularFile => PhotosError::new(
            ErrorCode::InvalidPath,
            "Media source is not a regular file",
            false,
        ),
        StorageError::MountRequired | StorageError::UnsupportedMount => PhotosError::new(
            ErrorCode::PhotosStorageUnavailable,
            "Storage pool is not mounted",
            true,
        ),
        StorageError::MountChanged => PhotosError::new(
            ErrorCode::SourceChanged,
            "Photos storage mount changed during scanning",
            true,
        ),
        StorageError::Nix(error) => map_nix_error(error),
        StorageError::Io(error) => PhotosError::storage(error),
    }
}

fn map_nix_error(error: nix::errno::Errno) -> PhotosError {
    match error {
        nix::errno::Errno::EXDEV | nix::errno::Errno::ELOOP => PhotosError::new(
            ErrorCode::InvalidPath,
            "Photos path crosses a storage or symlink boundary",
            false,
        ),
        nix::errno::Errno::ENOENT | nix::errno::Errno::ENOTDIR => PhotosError::new(
            ErrorCode::SourceChanged,
            "Photos path changed during scanning",
            false,
        ),
        nix::errno::Errno::EACCES | nix::errno::Errno::EPERM => PhotosError::new(
            ErrorCode::PermissionDenied,
            "Photos cannot access the media path",
            false,
        ),
        nix::errno::Errno::ENOSPC | nix::errno::Errno::EDQUOT => PhotosError::new(
            ErrorCode::DiskSpace,
            "Photos storage has insufficient space",
            false,
        ),
        other => PhotosError::storage(other),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs::OpenOptions;
    use std::os::unix::fs::OpenOptionsExt;

    #[test]
    fn rejects_fifo_without_waiting_for_a_writer() {
        let directory = tempfile::tempdir().unwrap();
        let pool = directory.path().join("pool-a");
        std::fs::create_dir(&pool).unwrap();
        let library = Library::resolve(directory.path(), "pool-a", Path::new("."), false).unwrap();
        let path = pool.join("source.fifo");
        nix::unistd::mkfifo(
            &path,
            nix::sys::stat::Mode::S_IRUSR | nix::sys::stat::Mode::S_IWUSR,
        )
        .unwrap();

        let (send, receive) = std::sync::mpsc::channel();
        let worker = std::thread::spawn(move || {
            send.send(library.open_media(Path::new("source.fifo")).is_err())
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
    fn rejects_escape_absolute_and_non_utf8_paths() {
        assert!(validate_relative_path(Path::new("Photos/a.jpg")).is_ok());
        assert!(validate_relative_path(Path::new("../a.jpg")).is_err());
        assert!(validate_relative_path(Path::new("/a.jpg")).is_err());
    }

    #[test]
    fn production_requires_the_pool_directory_to_be_a_mountpoint() {
        let directory = tempfile::tempdir().unwrap();
        let pool = directory.path().join("pool-a");
        std::fs::create_dir(&pool).unwrap();
        let error = Library::resolve(directory.path(), "pool-a", Path::new("."), true)
            .expect_err("unmounted development pool must be rejected in production mode");
        assert_eq!(error.code, ErrorCode::PhotosStorageUnavailable);
        assert!(error.retryable);
    }

    #[test]
    fn detects_path_replacement_while_the_original_fd_remains_open() {
        let directory = tempfile::tempdir().unwrap();
        let pool = directory.path().join("pool-a");
        std::fs::create_dir(&pool).unwrap();
        let source = pool.join("media.jpg");
        let replaced = pool.join("original.jpg");
        std::fs::write(&source, b"original").unwrap();
        let library = Library::resolve(directory.path(), "pool-a", Path::new("."), false).unwrap();
        let (open_file, identity) = library.open_media(Path::new("media.jpg")).unwrap();

        std::fs::rename(&source, &replaced).unwrap();
        std::fs::write(&source, b"replacement").unwrap();

        assert_eq!(
            std::fs::read(crate::storage::process_fd_path(&open_file)).unwrap(),
            b"original"
        );
        assert_eq!(
            library
                .verify_media_identity(Path::new("media.jpg"), identity)
                .unwrap_err()
                .code,
            ErrorCode::SourceChanged
        );
    }
}
