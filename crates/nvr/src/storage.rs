use std::fs::File;
#[cfg(target_os = "linux")]
use std::os::fd::AsRawFd;
use std::os::unix::fs::MetadataExt;
use std::path::{Component, Path, PathBuf};

use cyberos_storage::{MountPolicy, RelativePath, SecureRoot, StorageError, StoragePoolId};
use nix::fcntl::{OFlag, openat};
use nix::sys::stat::{Mode, mkdirat};

use crate::error::{Error, Result};

pub fn validate_pool(id: &str) -> Result<()> {
    if id.is_empty()
        || id.len() > 128
        || !id
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || c == b'-' || c == b'_')
    {
        return Err(Error::invalid("Invalid storage pool"));
    }
    Ok(())
}

pub fn validate_relative(value: &str) -> Result<()> {
    if value.is_empty()
        || value.len() > 2048
        || value.contains(['\\', '\0', '\n', '\r'])
        || Path::new(value)
            .components()
            .any(|component| !matches!(component, Component::Normal(_)))
    {
        return Err(Error::invalid(
            "A relative path within the storage pool is required",
        ));
    }
    Ok(())
}

pub struct Storage {
    pool: SecureRoot,
    directory: File,
    relative: PathBuf,
    path: PathBuf,
    directory_identity: (u64, u64),
}

fn identity(file: &File) -> Result<(u64, u64)> {
    let metadata = file.metadata()?;
    Ok((metadata.dev(), metadata.ino()))
}

fn map_storage_error(error: StorageError) -> Error {
    match error {
        StorageError::InvalidPoolId(_) | StorageError::InvalidRelativePath(_) => {
            Error::invalid("Invalid NVR storage path")
        }
        StorageError::NotDirectory => Error::unavailable("Storage pool is not a directory"),
        StorageError::MountRequired | StorageError::UnsupportedMount => {
            Error::unavailable("Selected storage pool is not mounted")
        }
        StorageError::MountChanged => Error::unavailable("Storage mount changed"),
        StorageError::NotRegularFile => Error::unavailable("NVR path is not a regular file"),
        StorageError::Io(_) | StorageError::Nix(_) => Error::unavailable("NVR storage unavailable"),
    }
}

impl Storage {
    pub fn open(root: &Path, pool: &str, relative: &str, require_mount: bool) -> Result<Self> {
        Self::open_mode(root, pool, relative, require_mount, true)
    }

    pub fn open_existing(
        root: &Path,
        pool: &str,
        relative: &str,
        require_mount: bool,
    ) -> Result<Self> {
        Self::open_mode(root, pool, relative, require_mount, false)
    }

    fn open_mode(
        root: &Path,
        pool: &str,
        relative: &str,
        require_mount: bool,
        create: bool,
    ) -> Result<Self> {
        validate_pool(pool)?;
        validate_relative(relative)?;
        let pool_id = StoragePoolId::try_from(pool).map_err(map_storage_error)?;
        let secure_root = SecureRoot::open(
            root,
            &pool_id,
            if require_mount {
                MountPolicy::Required
            } else {
                MountPolicy::Optional
            },
        )
        .map_err(map_storage_error)?;
        let relative = RelativePath::try_from(Path::new(relative)).map_err(map_storage_error)?;
        let directory = if create {
            open_or_create_directory(&secure_root, &relative)?
        } else {
            secure_root
                .open_directory(&relative)
                .map_err(map_storage_error)?
        };
        let path = secure_root.path().join(relative.as_path());
        let directory_identity = identity(&directory)?;
        let storage = Self {
            pool: secure_root,
            directory,
            relative: relative.as_path().to_owned(),
            path,
            directory_identity,
        };
        storage.verify()?;
        Ok(storage)
    }

    pub fn verify(&self) -> Result<()> {
        self.pool.verify_mount().map_err(map_storage_error)?;
        self.pool.verify_unchanged().map_err(map_storage_error)?;
        let relative =
            RelativePath::try_from(self.relative.as_path()).map_err(map_storage_error)?;
        let directory = self
            .pool
            .open_directory(&relative)
            .map_err(map_storage_error)?;
        if identity(&directory)? != self.directory_identity {
            return Err(Error::unavailable("Storage mount or NVR directory changed"));
        }
        Ok(())
    }

    pub fn path(&self) -> &Path {
        &self.path
    }

    pub fn identity(&self) -> (u64, u64) {
        self.directory_identity
    }

    pub fn working_directory(&self) -> PathBuf {
        #[cfg(target_os = "linux")]
        {
            PathBuf::from(format!("/proc/self/fd/{}", self.directory.as_raw_fd()))
        }
        #[cfg(not(target_os = "linux"))]
        {
            self.path.clone()
        }
    }

    fn file_if_present(&self, name: &str, flags: OFlag) -> Result<Option<File>> {
        self.verify()?;
        validate_relative(name)?;
        if Path::new(name).components().count() != 1 {
            return Err(Error::invalid("Invalid segment filename"));
        }
        let fd = match openat(
            &self.directory,
            name,
            flags | OFlag::O_NOFOLLOW | OFlag::O_CLOEXEC | OFlag::O_NONBLOCK,
            Mode::from_bits_truncate(0o600),
        ) {
            Ok(fd) => fd,
            Err(nix::errno::Errno::ENOENT) => {
                self.verify()?;
                return Ok(None);
            }
            Err(_) => return Err(Error::unavailable("NVR segment unavailable")),
        };
        let file = File::from(fd);
        if !file.metadata()?.is_file() {
            return Err(Error::unavailable("NVR segment is not a regular file"));
        }
        Ok(Some(file))
    }

    fn file(&self, name: &str, flags: OFlag) -> Result<File> {
        self.file_if_present(name, flags)?
            .ok_or_else(|| Error::unavailable("NVR segment unavailable"))
    }

    pub fn create(&self, name: &str) -> Result<File> {
        self.file(name, OFlag::O_WRONLY | OFlag::O_CREAT | OFlag::O_EXCL)
    }

    pub fn open_file(&self, name: &str) -> Result<File> {
        self.file(name, OFlag::O_RDONLY)
    }

    pub fn remove(&self, name: &str) -> Result<()> {
        let _file = self.open_file(name)?;
        nix::unistd::unlinkat(
            &self.directory,
            name,
            nix::unistd::UnlinkatFlags::NoRemoveDir,
        )
        .map_err(|_| Error::unavailable("Cannot remove NVR segment"))?;
        Ok(())
    }

    pub fn remove_if_present(&self, name: &str) -> Result<bool> {
        let Some(_file) = self.file_if_present(name, OFlag::O_RDONLY)? else {
            return Ok(false);
        };
        match nix::unistd::unlinkat(
            &self.directory,
            name,
            nix::unistd::UnlinkatFlags::NoRemoveDir,
        ) {
            Ok(()) => Ok(true),
            Err(nix::errno::Errno::ENOENT) => {
                self.verify()?;
                Ok(false)
            }
            Err(_) => Err(Error::unavailable("Cannot remove NVR segment")),
        }
    }

    pub fn segment_if_present(&self, segment: &crate::db::Segment) -> Result<Option<File>> {
        let Some(file) = self.file_if_present(&segment.filename, OFlag::O_RDONLY)? else {
            return Ok(None);
        };
        if Some(identity(&file)?) != segment.file_identity
            || file.metadata()?.len() != segment.public.size_bytes
        {
            return Err(Error::unavailable("Recording changed outside NVR"));
        }
        Ok(Some(file))
    }

    pub fn segment(&self, segment: &crate::db::Segment) -> Result<File> {
        let file = self.open_file(&segment.filename)?;
        if Some(identity(&file)?) != segment.file_identity
            || file.metadata()?.len() != segment.public.size_bytes
        {
            return Err(Error::unavailable("Recording changed outside NVR"));
        }
        Ok(file)
    }

    pub fn available_bytes(&self) -> Result<u64> {
        self.verify()?;
        self.pool.available_bytes().map_err(map_storage_error)
    }
}

fn open_or_create_directory(pool: &SecureRoot, relative: &RelativePath) -> Result<File> {
    let mut directory = pool.try_clone_root().map_err(map_storage_error)?;
    for component in relative.as_path().components() {
        let name = component.as_os_str();
        match mkdirat(&directory, name, Mode::from_bits_truncate(0o700)) {
            Ok(()) | Err(nix::errno::Errno::EEXIST) => {}
            Err(_) => return Err(Error::unavailable("Cannot create NVR storage directory")),
        }
        let fd = openat(
            &directory,
            name,
            OFlag::O_RDONLY | OFlag::O_DIRECTORY | OFlag::O_NOFOLLOW | OFlag::O_CLOEXEC,
            Mode::empty(),
        )
        .map_err(|_| Error::unavailable("NVR directory contains an unsafe path"))?;
        directory = File::from(fd);
    }
    Ok(directory)
}
