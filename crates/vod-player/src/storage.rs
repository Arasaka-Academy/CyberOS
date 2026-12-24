use std::fs::File;
use std::os::unix::fs::MetadataExt;
use std::path::{Component, Path};

use cyberos_storage::{MountPolicy, RelativePath, SecureRoot, StorageError, StoragePoolId};

use crate::config::VodPlayerConfig;
use crate::error::{ErrorCode, VodError};

#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileIdentity {
    pub device: u64,
    pub inode: u64,
    pub size: u64,
    pub modified_seconds: i64,
    pub modified_nanoseconds: i64,
    pub changed_seconds: i64,
    pub changed_nanoseconds: i64,
}

pub struct OpenedMedia {
    pub file: File,
    pub identity: FileIdentity,
    pub file_name: String,
}

impl OpenedMedia {
    pub fn try_clone(&self) -> Result<Self, VodError> {
        Ok(Self {
            file: self.file.try_clone()?,
            identity: self.identity,
            file_name: self.file_name.clone(),
        })
    }
}

pub fn open_media(
    config: &VodPlayerConfig,
    storage_pool_id: &str,
    relative_path: &str,
) -> Result<OpenedMedia, VodError> {
    open_local_media(config, storage_pool_id, relative_path, false)
}

pub fn open_audio(
    config: &VodPlayerConfig,
    storage_pool_id: &str,
    relative_path: &str,
) -> Result<OpenedMedia, VodError> {
    open_local_media(config, storage_pool_id, relative_path, true)
}

fn open_local_media(
    config: &VodPlayerConfig,
    storage_pool_id: &str,
    relative_path: &str,
    audio: bool,
) -> Result<OpenedMedia, VodError> {
    validate_relative_path(relative_path)?;
    validate_media_extension(relative_path, audio)?;
    let storage_pool_id = StoragePoolId::try_from(storage_pool_id).map_err(map_storage_error)?;
    let secure_root = SecureRoot::open(
        &config.data_root,
        &storage_pool_id,
        if config.production {
            MountPolicy::Required
        } else {
            MountPolicy::Optional
        },
    )
    .map_err(map_storage_error)?;
    let requested = Path::new(relative_path);
    let relative = RelativePath::try_from(requested).map_err(map_storage_error)?;
    let file = secure_root
        .open_file_allowing_relative_symlinks(&relative)
        .map_err(map_media_storage_error)?;
    let metadata = file.metadata()?;
    Ok(OpenedMedia {
        file,
        identity: identity(&metadata),
        file_name: requested
            .file_name()
            .and_then(|name| name.to_str())
            .unwrap_or("video")
            .to_owned(),
    })
}

pub fn identity_matches(file: &File, expected: FileIdentity) -> Result<bool, VodError> {
    let metadata = file.metadata()?;
    Ok(metadata.is_file() && identity(&metadata) == expected)
}

fn validate_relative_path(value: &str) -> Result<(), VodError> {
    let path = Path::new(value);
    if value.is_empty()
        || value.contains('\0')
        || path.is_absolute()
        || path
            .components()
            .any(|part| !matches!(part, Component::Normal(_)))
    {
        return Err(VodError::invalid_path(
            "Media path must remain inside the storage pool",
        ));
    }
    Ok(())
}

fn validate_media_extension(value: &str, audio: bool) -> Result<(), VodError> {
    let extension = Path::new(value)
        .extension()
        .and_then(|extension| extension.to_str())
        .map(str::to_ascii_lowercase);
    if extension.as_deref().is_some_and(|extension| {
        if audio {
            matches!(
                extension,
                "mp3"
                    | "flac"
                    | "m4a"
                    | "aac"
                    | "ogg"
                    | "oga"
                    | "opus"
                    | "wav"
                    | "wave"
                    | "aif"
                    | "aiff"
            )
        } else {
            matches!(
                extension,
                "mp4"
                    | "mkv"
                    | "webm"
                    | "mov"
                    | "avi"
                    | "m4v"
                    | "ts"
                    | "mts"
                    | "m2ts"
                    | "mpeg"
                    | "mpg"
            )
        }
    }) {
        Ok(())
    } else {
        Err(VodError::new(
            ErrorCode::UnsupportedMedia,
            "Selected file is not a supported media format",
            415,
        ))
    }
}

fn map_storage_error(error: StorageError) -> VodError {
    match error {
        StorageError::InvalidPoolId(_) => VodError::invalid_path("Invalid storage pool id"),
        StorageError::InvalidRelativePath(_) => {
            VodError::invalid_path("Media path must remain inside the storage pool")
        }
        StorageError::NotDirectory => {
            VodError::invalid_path("Storage pool must be a real directory")
        }
        StorageError::NotRegularFile => {
            VodError::invalid_path("Selected media is not a regular file")
        }
        StorageError::MountRequired => {
            VodError::unavailable(ErrorCode::StorageUnavailable, "Storage pool is not mounted")
        }
        StorageError::MountChanged => VodError::unavailable(
            ErrorCode::StorageUnavailable,
            "Storage pool mount changed while opening media",
        ),
        StorageError::UnsupportedMount => VodError::unavailable(
            ErrorCode::StorageUnavailable,
            "Production storage mount verification requires Linux",
        ),
        StorageError::Io(error) => VodError::from(error),
        StorageError::Nix(error) => VodError::from(error),
    }
}

fn map_media_storage_error(error: StorageError) -> VodError {
    match error {
        StorageError::Nix(error) => match error {
            nix::errno::Errno::EXDEV | nix::errno::Errno::ELOOP => {
                VodError::invalid_path("Media path escapes the selected storage pool")
            }
            nix::errno::Errno::ENOENT | nix::errno::Errno::ENOTDIR => {
                VodError::invalid_path("Media file does not exist")
            }
            other => VodError::from(other),
        },
        StorageError::Io(error)
            if matches!(
                error.kind(),
                std::io::ErrorKind::NotFound | std::io::ErrorKind::NotADirectory
            ) =>
        {
            VodError::invalid_path("Media file does not exist")
        }
        other => map_storage_error(other),
    }
}

fn identity(metadata: &std::fs::Metadata) -> FileIdentity {
    FileIdentity {
        device: metadata.dev(),
        inode: metadata.ino(),
        size: metadata.len(),
        modified_seconds: metadata.mtime(),
        modified_nanoseconds: metadata.mtime_nsec(),
        changed_seconds: metadata.ctime(),
        changed_nanoseconds: metadata.ctime_nsec(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fifo_open_does_not_block_before_media_type_check() {
        let directory = tempfile::tempdir().unwrap();
        let pool = directory.path().join("pool-a");
        std::fs::create_dir(&pool).unwrap();
        let path = pool.join("movie.mp4");
        nix::unistd::mkfifo(
            &path,
            nix::sys::stat::Mode::S_IRUSR | nix::sys::stat::Mode::S_IWUSR,
        )
        .unwrap();
        let (send, receive) = std::sync::mpsc::channel();
        let data_root = directory.path().to_owned();
        let worker = std::thread::spawn(move || {
            let pool_id = StoragePoolId::try_from("pool-a").unwrap();
            let root = SecureRoot::open(&data_root, &pool_id, MountPolicy::Optional).unwrap();
            let path = RelativePath::try_from(Path::new("movie.mp4")).unwrap();
            send.send(matches!(
                root.open_file_allowing_relative_symlinks(&path),
                Err(StorageError::NotRegularFile)
            ))
            .unwrap();
        });
        let result = receive.recv_timeout(std::time::Duration::from_secs(1));
        worker.join().unwrap();
        assert!(result.expect("special file blocked the player"));
    }

    #[test]
    fn validates_media_paths_and_extensions() {
        assert!(validate_relative_path("movies/a.mkv").is_ok());
        assert!(validate_relative_path("../a.mkv").is_err());
        assert!(validate_relative_path("/tmp/a.mkv").is_err());
        assert!(validate_media_extension("movies/a.MP4", false).is_ok());
        assert_eq!(
            validate_media_extension("movies/a.txt", false)
                .unwrap_err()
                .code,
            ErrorCode::UnsupportedMedia
        );
    }

    #[test]
    fn production_requires_the_pool_directory_to_be_a_mountpoint() {
        let directory = tempfile::tempdir().unwrap();
        let pool = directory.path().join("pool-a");
        std::fs::create_dir(&pool).unwrap();
        let pool_id = StoragePoolId::try_from("pool-a").unwrap();
        let error = SecureRoot::open(directory.path(), &pool_id, MountPolicy::Required)
            .expect_err("temporary directory must not be a dedicated storage mount");
        assert!(matches!(
            error,
            StorageError::MountRequired | StorageError::UnsupportedMount
        ));
    }

    #[test]
    fn accepts_only_single_component_storage_pool_ids() {
        assert!(StoragePoolId::try_from("media").is_ok());
        assert!(StoragePoolId::try_from("../media").is_err());
        assert!(StoragePoolId::try_from("nested/media").is_err());
    }

    #[test]
    fn opens_relative_symlinks_without_escaping_the_root() {
        let directory = tempfile::tempdir().unwrap();
        let pool = directory.path().join("pool-a");
        std::fs::create_dir(&pool).unwrap();
        std::fs::write(pool.join("movie.mp4"), b"video").unwrap();
        std::os::unix::fs::symlink("movie.mp4", pool.join("link.mp4")).unwrap();
        let pool_id = StoragePoolId::try_from("pool-a").unwrap();
        let root = SecureRoot::open(directory.path(), &pool_id, MountPolicy::Optional).unwrap();
        let link = RelativePath::try_from(Path::new("link.mp4")).unwrap();
        let file = root.open_file_allowing_relative_symlinks(&link).unwrap();
        assert_eq!(file.metadata().unwrap().len(), 5);
        std::os::unix::fs::symlink("/etc/passwd", pool.join("escape.mp4")).unwrap();
        let escape = RelativePath::try_from(Path::new("escape.mp4")).unwrap();
        assert!(root.open_file_allowing_relative_symlinks(&escape).is_err());
    }
}
