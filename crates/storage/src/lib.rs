//! Shared, descriptor-based storage safety primitives.
//!
//! The service crates keep their own domain error codes and persistence rules.
//! This crate owns the common invariants around storage-pool identifiers,
//! relative paths, mount identity, and opening paths beneath an already opened
//! pool directory.

use std::fmt;
use std::fs::{File, OpenOptions};
use std::io;
use std::os::unix::fs::{MetadataExt, OpenOptionsExt};
use std::path::{Component, Path, PathBuf};

use nix::fcntl::OFlag;
#[cfg(not(target_os = "linux"))]
use nix::fcntl::openat;
#[cfg(target_os = "linux")]
use nix::fcntl::{OpenHow, ResolveFlag, openat2};
use nix::sys::stat::Mode;
use nix::sys::statvfs::fstatvfs;
use thiserror::Error;

/// Whether a selected storage pool must be a dedicated mount point.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MountPolicy {
    /// Reject a pool that is not a dedicated mount point.
    Required,
    /// Allow a normal directory, which is useful for development and tests.
    Optional,
}

/// A validated, single-component storage-pool identifier.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct StoragePoolId(String);

impl StoragePoolId {
    /// Validates and constructs a pool identifier.
    ///
    /// # Errors
    /// Returns an error when the value is not a single safe path component.
    pub fn try_new(value: impl Into<String>) -> Result<Self, StorageError> {
        let value = value.into();
        let path = Path::new(&value);
        if value.is_empty()
            || path.is_absolute()
            || path.components().count() != 1
            || !matches!(path.components().next(), Some(Component::Normal(_)))
        {
            return Err(StorageError::InvalidPoolId(value));
        }
        Ok(Self(value))
    }

    /// Returns the identifier as text.
    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl TryFrom<String> for StoragePoolId {
    type Error = StorageError;

    fn try_from(value: String) -> Result<Self, Self::Error> {
        Self::try_new(value)
    }
}

impl TryFrom<&str> for StoragePoolId {
    type Error = StorageError;

    fn try_from(value: &str) -> Result<Self, Self::Error> {
        Self::try_new(value)
    }
}

impl AsRef<str> for StoragePoolId {
    fn as_ref(&self) -> &str {
        self.as_str()
    }
}

impl fmt::Display for StoragePoolId {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str(self.as_str())
    }
}

/// A normalized path that is safe to resolve beneath a storage pool.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct RelativePath(PathBuf);

impl RelativePath {
    /// Validates and normalizes a path. `.` components are discarded.
    ///
    /// # Errors
    /// Returns an error for absolute paths, traversal components, or an empty path.
    pub fn try_new(path: impl AsRef<Path>) -> Result<Self, StorageError> {
        let path = path.as_ref();
        if path.is_absolute() {
            return Err(StorageError::InvalidRelativePath(path.to_owned()));
        }
        let mut normalized = PathBuf::new();
        for component in path.components() {
            match component {
                Component::Normal(value) => normalized.push(value),
                Component::CurDir => {}
                Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                    return Err(StorageError::InvalidRelativePath(path.to_owned()));
                }
            }
        }
        if normalized.as_os_str().is_empty() && path.as_os_str() != "." {
            return Err(StorageError::InvalidRelativePath(path.to_owned()));
        }
        Ok(Self(normalized))
    }

    /// Returns a path representing the opened storage-pool root.
    #[must_use]
    pub const fn root() -> Self {
        Self(PathBuf::new())
    }

    /// Returns whether this path represents the storage-pool root.
    #[must_use]
    pub fn is_root(&self) -> bool {
        self.0.as_os_str().is_empty()
    }

    /// Returns the normalized path.
    #[must_use]
    pub fn as_path(&self) -> &Path {
        &self.0
    }
}

impl TryFrom<PathBuf> for RelativePath {
    type Error = StorageError;

    fn try_from(value: PathBuf) -> Result<Self, Self::Error> {
        Self::try_new(value)
    }
}

impl TryFrom<&Path> for RelativePath {
    type Error = StorageError;

    fn try_from(value: &Path) -> Result<Self, Self::Error> {
        Self::try_new(value)
    }
}

impl AsRef<Path> for RelativePath {
    fn as_ref(&self) -> &Path {
        self.as_path()
    }
}

/// Stable identity information captured from an opened file descriptor.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct FileIdentity {
    /// Device number containing the file.
    pub device: u64,
    /// Inode number of the file.
    pub inode: u64,
    /// File size in bytes.
    pub size: u64,
    /// Modification time in nanoseconds.
    pub mtime_ns: i64,
    /// Change time in nanoseconds.
    pub ctime_ns: i64,
}

impl FileIdentity {
    /// Captures identity from an opened regular file.
    ///
    /// # Errors
    /// Returns an error when metadata cannot be read or the file is not regular.
    pub fn from_file(file: &File) -> Result<Self, StorageError> {
        let metadata = file.metadata()?;
        if !metadata.is_file() {
            return Err(StorageError::NotRegularFile);
        }
        Ok(Self::from_metadata(&metadata))
    }

    /// Captures identity from metadata.
    #[must_use]
    pub fn from_metadata(metadata: &std::fs::Metadata) -> Self {
        Self {
            device: metadata.dev(),
            inode: metadata.ino(),
            size: metadata.len(),
            mtime_ns: metadata
                .mtime()
                .saturating_mul(1_000_000_000)
                .saturating_add(metadata.mtime_nsec()),
            ctime_ns: metadata
                .ctime()
                .saturating_mul(1_000_000_000)
                .saturating_add(metadata.ctime_nsec()),
        }
    }
}

/// Errors returned by the shared storage safety layer.
#[derive(Debug, Error)]
pub enum StorageError {
    /// The storage-pool identifier was empty or contained path syntax.
    #[error("invalid storage pool id: {0}")]
    InvalidPoolId(String),
    /// The path was absolute, empty, or attempted traversal.
    #[error("invalid relative storage path: {0}")]
    InvalidRelativePath(PathBuf),
    /// The selected pool is not a regular directory.
    #[error("storage pool is not a regular directory")]
    NotDirectory,
    /// A regular file was required but another file type was opened.
    #[error("storage path is not a regular file")]
    NotRegularFile,
    /// A required dedicated mount point was not present.
    #[error("storage pool is not a dedicated mount point")]
    MountRequired,
    /// The mount identity changed after the pool was opened.
    #[error("storage pool mount identity changed")]
    MountChanged,
    /// Mount verification is unavailable on the current platform.
    #[error("required mount verification is unavailable on this platform")]
    UnsupportedMount,
    /// The operating system refused a secure descriptor operation.
    #[error("storage system call failed: {0}")]
    Nix(#[from] nix::Error),
    /// An operating-system file operation failed.
    #[error("storage I/O failed: {0}")]
    Io(#[from] io::Error),
}

/// An opened storage pool whose descendants can be resolved by descriptor.
#[derive(Debug)]
pub struct SecureRoot {
    root: File,
    pool_path: PathBuf,
    mount_id: Option<u64>,
    identity: FileIdentity,
}

impl SecureRoot {
    /// Opens a direct child pool beneath `data_root` and verifies its mount policy.
    ///
    /// # Errors
    /// Returns an error when the pool is missing, unsafe, or violates the mount policy.
    pub fn open(
        data_root: impl AsRef<Path>,
        pool: &StoragePoolId,
        policy: MountPolicy,
    ) -> Result<Self, StorageError> {
        let data_root = std::fs::canonicalize(data_root)?;
        let pool_path = data_root.join(pool.as_str());
        Self::open_path(pool_path, policy)
    }

    /// Opens an already-resolved pool directory and verifies its mount policy.
    ///
    /// # Errors
    /// Returns an error when the pool is missing, unsafe, or violates the mount policy.
    pub fn open_path(path: impl AsRef<Path>, policy: MountPolicy) -> Result<Self, StorageError> {
        let pool_path = path.as_ref();
        let metadata = std::fs::symlink_metadata(pool_path)?;
        if metadata.file_type().is_symlink() || !metadata.is_dir() {
            return Err(StorageError::NotDirectory);
        }
        let canonical_pool = std::fs::canonicalize(pool_path)?;

        let root = OpenOptions::new()
            .read(true)
            .custom_flags(nix::libc::O_DIRECTORY | nix::libc::O_NOFOLLOW | nix::libc::O_CLOEXEC)
            .open(&canonical_pool)?;
        let identity = FileIdentity::from_metadata(&root.metadata()?);
        #[cfg(target_os = "linux")]
        let mount_id = mount_id_for_fd(&root)?;
        #[cfg(not(target_os = "linux"))]
        let mount_id = mount_id_for_fd(&root);
        if policy == MountPolicy::Required && !is_dedicated_mount(&canonical_pool, mount_id)? {
            return Err(StorageError::MountRequired);
        }
        Ok(Self {
            root,
            pool_path: canonical_pool,
            mount_id,
            identity,
        })
    }

    /// Returns the visible pool path captured at open time.
    #[must_use]
    pub fn path(&self) -> &Path {
        &self.pool_path
    }

    /// Clones the held pool descriptor for operations that need to enumerate it.
    ///
    /// # Errors
    /// Returns an error when the descriptor cannot be cloned.
    pub fn try_clone_root(&self) -> Result<File, StorageError> {
        Ok(self.root.try_clone()?)
    }

    /// Returns the identity captured for the pool directory at open time.
    #[must_use]
    pub const fn root_identity(&self) -> FileIdentity {
        self.identity
    }

    /// Returns the mount identifier captured at open time, when available.
    #[must_use]
    pub const fn mount_id(&self) -> Option<u64> {
        self.mount_id
    }

    /// Re-checks that the opened descriptor still refers to the original mount.
    ///
    /// # Errors
    /// Returns an error when the mount identity changed or cannot be inspected.
    pub fn verify_mount(&self) -> Result<(), StorageError> {
        #[cfg(target_os = "linux")]
        let current = mount_id_for_fd(&self.root)?;
        #[cfg(not(target_os = "linux"))]
        let current = mount_id_for_fd(&self.root);
        if current != self.mount_id {
            return Err(StorageError::MountChanged);
        }
        Ok(())
    }

    /// Verifies that the visible pool directory has not been replaced.
    ///
    /// # Errors
    /// Returns an error when the visible pool is missing, replaced, or no
    /// longer a real directory.
    pub fn verify_unchanged(&self) -> Result<(), StorageError> {
        let metadata = std::fs::symlink_metadata(&self.pool_path)?;
        let current_identity = FileIdentity::from_metadata(&metadata);
        if metadata.file_type().is_symlink()
            || !metadata.is_dir()
            || current_identity.device != self.identity.device
            || current_identity.inode != self.identity.inode
        {
            return Err(StorageError::MountChanged);
        }
        Ok(())
    }

    /// Opens a regular file without following links or leaving the pool.
    ///
    /// # Errors
    /// Returns an error when the path is unavailable, unsafe, or not a regular
    /// file.
    pub fn open_file(&self, path: &RelativePath) -> Result<File, StorageError> {
        let file = open_beneath(&self.root, path.as_path(), false)?;
        if !file.metadata()?.is_file() {
            return Err(StorageError::NotRegularFile);
        }
        Ok(file)
    }

    /// Opens a regular file beneath this pool while allowing relative symlinks
    /// that resolve back inside the pool.
    ///
    /// Absolute links, magic links, mount crossings, and links that resolve
    /// outside the pool remain rejected. This is intended for media libraries
    /// that deliberately expose pool-local aliases while keeping the same
    /// descriptor-based boundary as [`Self::open_file`].
    ///
    /// # Errors
    /// Returns an error when the path is unavailable, escapes the pool, or is
    /// not a regular file.
    pub fn open_file_allowing_relative_symlinks(
        &self,
        path: &RelativePath,
    ) -> Result<File, StorageError> {
        #[cfg(target_os = "linux")]
        let file = open_beneath_allowing_relative_symlinks(&self.root, path.as_path())?;
        #[cfg(not(target_os = "linux"))]
        let file = open_beneath_allowing_relative_symlinks(&self.pool_path, path.as_path())?;
        if !file.metadata()?.is_file() {
            return Err(StorageError::NotRegularFile);
        }
        Ok(file)
    }

    /// Opens a directory without following links or leaving the pool.
    ///
    /// # Errors
    /// Returns an error when the path is unavailable, unsafe, or not a
    /// directory.
    pub fn open_directory(&self, path: &RelativePath) -> Result<File, StorageError> {
        open_beneath(&self.root, path.as_path(), true)
    }

    /// Returns the identity of a file opened beneath this pool.
    ///
    /// # Errors
    /// Returns an error when the path cannot be opened or is not a regular
    /// file.
    pub fn identity(&self, path: &RelativePath) -> Result<FileIdentity, StorageError> {
        let file = self.open_file(path)?;
        FileIdentity::from_file(&file)
    }

    /// Returns the currently available bytes in the selected storage pool.
    ///
    /// # Errors
    /// Returns an error when filesystem capacity cannot be read.
    pub fn available_bytes(&self) -> Result<u64, StorageError> {
        let stats = fstatvfs(&self.root)?;
        let blocks = u64::from(stats.blocks_available());
        Ok(blocks.saturating_mul(stats.fragment_size()))
    }
}

#[cfg(target_os = "linux")]
fn open_beneath(root: &File, path: &Path, directory: bool) -> Result<File, StorageError> {
    let path = if path.as_os_str().is_empty() {
        Path::new(".")
    } else {
        path
    };
    let mut flags = OFlag::O_RDONLY | OFlag::O_CLOEXEC | OFlag::O_NOFOLLOW | OFlag::O_NONBLOCK;
    if directory {
        flags |= OFlag::O_DIRECTORY;
    }
    let how = OpenHow::new().flags(flags).mode(Mode::empty()).resolve(
        ResolveFlag::RESOLVE_BENEATH
            | ResolveFlag::RESOLVE_NO_SYMLINKS
            | ResolveFlag::RESOLVE_NO_MAGICLINKS
            | ResolveFlag::RESOLVE_NO_XDEV,
    );
    openat2(root, path, how)
        .map(File::from)
        .map_err(StorageError::Nix)
}

#[cfg(target_os = "linux")]
fn open_beneath_allowing_relative_symlinks(root: &File, path: &Path) -> Result<File, StorageError> {
    let path = if path.as_os_str().is_empty() {
        Path::new(".")
    } else {
        path
    };
    let how = OpenHow::new()
        .flags(OFlag::O_RDONLY | OFlag::O_CLOEXEC | OFlag::O_NONBLOCK)
        .mode(Mode::empty())
        .resolve(
            ResolveFlag::RESOLVE_BENEATH
                | ResolveFlag::RESOLVE_NO_MAGICLINKS
                | ResolveFlag::RESOLVE_NO_XDEV,
        );
    openat2(root, path, how)
        .map(File::from)
        .map_err(StorageError::Nix)
}

#[cfg(not(target_os = "linux"))]
fn open_beneath(root: &File, path: &Path, directory: bool) -> Result<File, StorageError> {
    let path = if path.as_os_str().is_empty() {
        Path::new(".")
    } else {
        path
    };
    let mut flags = OFlag::O_RDONLY | OFlag::O_CLOEXEC | OFlag::O_NOFOLLOW | OFlag::O_NONBLOCK;
    if directory {
        flags |= OFlag::O_DIRECTORY;
    }
    openat(root, path, flags, Mode::empty())
        .map(File::from)
        .map_err(StorageError::Nix)
}

#[cfg(not(target_os = "linux"))]
fn open_beneath_allowing_relative_symlinks(
    pool_path: &Path,
    path: &Path,
) -> Result<File, StorageError> {
    let path = if path.as_os_str().is_empty() {
        Path::new(".")
    } else {
        path
    };
    let resolved = std::fs::canonicalize(pool_path.join(path))?;
    if !resolved.starts_with(pool_path) {
        return Err(StorageError::InvalidRelativePath(path.to_owned()));
    }
    let mut options = OpenOptions::new();
    options
        .read(true)
        .custom_flags(nix::libc::O_CLOEXEC | nix::libc::O_NONBLOCK | nix::libc::O_NOFOLLOW);
    Ok(options.open(resolved)?)
}

#[cfg(target_os = "linux")]
fn mount_id_for_fd(file: &File) -> Result<Option<u64>, StorageError> {
    use std::os::fd::AsRawFd;

    let contents = std::fs::read_to_string(format!("/proc/self/fdinfo/{}", file.as_raw_fd()))?;
    Ok(contents.lines().find_map(|line| {
        line.strip_prefix("mnt_id:")
            .and_then(|value| value.trim().parse().ok())
    }))
}

#[cfg(not(target_os = "linux"))]
fn mount_id_for_fd(_file: &File) -> Option<u64> {
    None
}

#[cfg(target_os = "linux")]
fn is_dedicated_mount(path: &Path, mount_id: Option<u64>) -> Result<bool, StorageError> {
    let Some(mount_id) = mount_id else {
        return Ok(false);
    };
    let requested = std::fs::canonicalize(path)?;
    let mountinfo = std::fs::read_to_string("/proc/self/mountinfo")?;
    Ok(mountinfo.lines().any(|line| {
        let Some((left, _right)) = line.split_once(" - ") else {
            return false;
        };
        let fields: Vec<_> = left.split_whitespace().collect();
        if fields.len() < 5 || fields[0].parse::<u64>().ok() != Some(mount_id) {
            return false;
        }
        std::fs::canonicalize(unescape_mount_field(fields[4])).ok() == Some(requested.clone())
    }))
}

#[cfg(not(target_os = "linux"))]
fn is_dedicated_mount(_path: &Path, _mount_id: Option<u64>) -> Result<bool, StorageError> {
    Err(StorageError::UnsupportedMount)
}

#[cfg(target_os = "linux")]
fn unescape_mount_field(value: &str) -> String {
    value
        .replace("\\040", " ")
        .replace("\\011", "\t")
        .replace("\\012", "\n")
        .replace("\\134", "\\")
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Read;

    #[test]
    fn validates_pool_ids_and_relative_paths() {
        assert!(StoragePoolId::try_from("pool-a").is_ok());
        for value in ["", ".", "..", "/pool", "pool/a"] {
            assert!(StoragePoolId::try_from(value).is_err(), "{value}");
        }

        let path = RelativePath::try_from(Path::new("./Music/./song.flac")).unwrap();
        assert_eq!(path.as_path(), Path::new("Music/song.flac"));
        for value in ["", "../secret", "/absolute"] {
            assert!(RelativePath::try_from(Path::new(value)).is_err(), "{value}");
        }
        assert!(RelativePath::try_from(Path::new(".")).unwrap().is_root());
    }

    #[test]
    fn opens_files_beneath_a_pool_without_following_symlinks() {
        let temp = tempfile::tempdir().unwrap();
        let pool = temp.path().join("pool-a");
        std::fs::create_dir(&pool).unwrap();
        std::fs::create_dir(pool.join("media")).unwrap();
        std::fs::write(pool.join("media/song.txt"), b"hello").unwrap();
        #[cfg(unix)]
        std::os::unix::fs::symlink(temp.path().join("outside"), pool.join("escape")).unwrap();

        let id = StoragePoolId::try_from("pool-a").unwrap();
        let root = SecureRoot::open(temp.path(), &id, MountPolicy::Optional).unwrap();
        assert!(root.open_directory(&RelativePath::root()).is_ok());
        let path = RelativePath::try_from(Path::new("media/song.txt")).unwrap();
        let mut file = root.open_file(&path).unwrap();
        let mut contents = String::new();
        file.read_to_string(&mut contents).unwrap();
        assert_eq!(contents, "hello");
        assert_eq!(root.identity(&path).unwrap().size, 5);

        let escape = RelativePath::try_from(Path::new("escape")).unwrap();
        assert!(root.open_file(&escape).is_err());
    }

    #[test]
    fn explicitly_allows_pool_local_relative_symlinks() {
        let temp = tempfile::tempdir().unwrap();
        let pool = temp.path().join("pool-a");
        std::fs::create_dir(&pool).unwrap();
        std::fs::write(pool.join("movie.mp4"), b"video").unwrap();
        #[cfg(unix)]
        std::os::unix::fs::symlink("movie.mp4", pool.join("alias.mp4")).unwrap();

        let id = StoragePoolId::try_from("pool-a").unwrap();
        let root = SecureRoot::open(temp.path(), &id, MountPolicy::Optional).unwrap();
        let alias = RelativePath::try_from(Path::new("alias.mp4")).unwrap();
        assert_eq!(
            root.open_file_allowing_relative_symlinks(&alias)
                .unwrap()
                .metadata()
                .unwrap()
                .len(),
            5
        );
    }
}
