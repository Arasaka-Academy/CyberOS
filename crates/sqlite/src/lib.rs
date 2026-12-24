//! Shared `SQLite` connection policy and checked integer conversions.
//!
//! Business crates own their schemas and queries. This crate centralizes
//! connection setup and conversions between `SQLite` integers and domain values.

use std::path::Path;
use std::time::Duration;

use rusqlite::{Connection, OpenFlags, Transaction, TransactionBehavior};
use thiserror::Error;

/// Default timeout used while waiting for another `SQLite` writer.
pub const DEFAULT_BUSY_TIMEOUT: Duration = Duration::from_secs(30);

/// Access mode used when opening a database connection.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum AccessMode {
    /// Open an existing database for reads and writes, creating it if needed.
    ReadWriteCreate,
    /// Open an existing database for reads and writes without creating it.
    ReadWrite,
    /// Open an existing database read-only.
    ReadOnly,
}

impl AccessMode {
    fn flags(self) -> OpenFlags {
        match self {
            Self::ReadWriteCreate => {
                OpenFlags::SQLITE_OPEN_READ_WRITE | OpenFlags::SQLITE_OPEN_CREATE
            }
            Self::ReadWrite => OpenFlags::SQLITE_OPEN_READ_WRITE,
            Self::ReadOnly => OpenFlags::SQLITE_OPEN_READ_ONLY,
        }
    }

    const fn can_change_journal_mode(self) -> bool {
        !matches!(self, Self::ReadOnly)
    }
}

/// Options for a shared `SQLite` connection.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct ConnectionOptions {
    /// Connection access mode.
    pub access: AccessMode,
    /// Busy timeout used by `SQLite` while waiting for a lock.
    pub busy_timeout: Duration,
    /// Whether a writable connection should enable WAL mode.
    pub wal: bool,
    /// Whether to disable `SQLite`'s connection mutex.
    ///
    /// This is only appropriate when a connection is confined to one thread.
    pub no_mutex: bool,
}

impl Default for ConnectionOptions {
    fn default() -> Self {
        Self {
            access: AccessMode::ReadWriteCreate,
            busy_timeout: DEFAULT_BUSY_TIMEOUT,
            wal: true,
            no_mutex: false,
        }
    }
}

impl ConnectionOptions {
    /// Options for a read-only connection.
    #[must_use]
    pub const fn read_only() -> Self {
        Self {
            access: AccessMode::ReadOnly,
            busy_timeout: DEFAULT_BUSY_TIMEOUT,
            wal: false,
            no_mutex: true,
        }
    }

    /// Options for an existing writable database.
    #[must_use]
    pub const fn existing() -> Self {
        Self {
            access: AccessMode::ReadWrite,
            busy_timeout: DEFAULT_BUSY_TIMEOUT,
            wal: true,
            no_mutex: false,
        }
    }
}

/// Open a database with the standard `CyberOS` writable policy.
///
/// # Errors
/// Returns the underlying `SQLite` open or configuration error.
pub fn open(path: &Path) -> rusqlite::Result<Connection> {
    open_with_options(path, ConnectionOptions::default())
}

/// Open a database with an explicit access and journal policy.
///
/// # Errors
/// Returns the underlying `SQLite` open or configuration error.
pub fn open_with_options(path: &Path, options: ConnectionOptions) -> rusqlite::Result<Connection> {
    let mut flags = options.access.flags();
    if options.no_mutex {
        flags |= OpenFlags::SQLITE_OPEN_NO_MUTEX;
    }
    let connection = Connection::open_with_flags(path, flags)?;
    configure(&connection, options)?;
    Ok(connection)
}

/// Open an in-memory database with foreign keys and a busy timeout enabled.
///
/// # Errors
/// Returns the underlying `SQLite` configuration error.
pub fn open_in_memory() -> rusqlite::Result<Connection> {
    let connection = Connection::open_in_memory()?;
    configure(
        &connection,
        ConnectionOptions {
            access: AccessMode::ReadWrite,
            busy_timeout: DEFAULT_BUSY_TIMEOUT,
            wal: false,
            no_mutex: false,
        },
    )?;
    Ok(connection)
}

/// Apply the standard connection pragmas to an existing connection.
///
/// # Errors
/// Returns the underlying `SQLite` pragma error.
pub fn configure(connection: &Connection, options: ConnectionOptions) -> rusqlite::Result<()> {
    connection.busy_timeout(options.busy_timeout)?;
    connection.pragma_update(None, "foreign_keys", "ON")?;
    if options.wal && options.access.can_change_journal_mode() {
        connection.pragma_update(None, "journal_mode", "WAL")?;
    }
    Ok(())
}

/// Start an immediate transaction to avoid WAL read-to-write upgrades bypassing
/// `SQLite`'s busy timeout.
///
/// # Errors
/// Returns the underlying `SQLite` transaction error.
pub fn immediate_transaction(connection: &mut Connection) -> rusqlite::Result<Transaction<'_>> {
    connection.transaction_with_behavior(TransactionBehavior::Immediate)
}

/// Errors returned by checked conversions between `SQLite` integers and domain values.
#[derive(Debug, Error, Eq, PartialEq)]
pub enum IntegerError {
    /// A signed value was negative where an unsigned value was required.
    #[error("negative SQLite integer {value} cannot be converted to {target}")]
    Negative { value: i64, target: &'static str },
    /// A value cannot be represented by the requested integer type.
    #[error("integer value is outside the range of {target}")]
    OutOfRange { target: &'static str },
}

/// Convert a `SQLite` `INTEGER` value to `u64` without wrapping.
///
/// # Errors
/// Returns an error for a negative value.
pub fn i64_to_u64(value: i64) -> Result<u64, IntegerError> {
    u64::try_from(value).map_err(|_| IntegerError::Negative {
        value,
        target: "u64",
    })
}

/// Convert an unsigned domain value to `SQLite`'s signed `INTEGER` representation.
///
/// # Errors
/// Returns an error when the value exceeds the signed range.
pub fn u64_to_i64(value: u64) -> Result<i64, IntegerError> {
    i64::try_from(value).map_err(|_| IntegerError::OutOfRange { target: "i64" })
}

/// Convert a `SQLite` `INTEGER` value to `u32` without wrapping.
///
/// # Errors
/// Returns an error when the value is negative or exceeds `u32`.
pub fn i64_to_u32(value: i64) -> Result<u32, IntegerError> {
    u32::try_from(value).map_err(|_| {
        if value < 0 {
            IntegerError::Negative {
                value,
                target: "u32",
            }
        } else {
            IntegerError::OutOfRange { target: "u32" }
        }
    })
}

/// Convert a `SQLite` integer read from a row and preserve the column context.
///
/// # Errors
/// Returns a conversion error carrying the source column index.
pub fn i64_to_u64_sql(value: i64, column: usize) -> rusqlite::Result<u64> {
    i64_to_u64(value).map_err(|error| {
        rusqlite::Error::FromSqlConversionFailure(
            column,
            rusqlite::types::Type::Integer,
            Box::new(error),
        )
    })
}

/// Convert a `SQLite` integer read from a row to `u32` with column context.
///
/// # Errors
/// Returns a conversion error carrying the source column index.
pub fn i64_to_u32_sql(value: i64, column: usize) -> rusqlite::Result<u32> {
    i64_to_u32(value).map_err(|error| {
        rusqlite::Error::FromSqlConversionFailure(
            column,
            rusqlite::types::Type::Integer,
            Box::new(error),
        )
    })
}

/// Convert a process identifier to the signed representation required by nix.
///
/// # Errors
/// Returns an error when the process identifier exceeds `i32`.
pub fn u32_to_i32(value: u32) -> Result<i32, IntegerError> {
    i32::try_from(value).map_err(|_| IntegerError::OutOfRange { target: "i32" })
}

/// Convert an unsigned duration count to a signed representation safely.
///
/// # Errors
/// Returns an error when the value exceeds `i128`.
pub fn u128_to_i128(value: u128) -> Result<i128, IntegerError> {
    i128::try_from(value).map_err(|_| IntegerError::OutOfRange { target: "i128" })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn writable_connection_uses_shared_pragmas() {
        let directory = tempfile::tempdir().expect("temporary directory");
        let path = directory.path().join("database.sqlite");
        let connection = open(&path).expect("database opens");
        assert_eq!(
            connection
                .query_row("PRAGMA foreign_keys", [], |row| row.get::<_, i64>(0))
                .unwrap(),
            1
        );
        assert_eq!(
            connection
                .query_row("PRAGMA journal_mode", [], |row| row.get::<_, String>(0))
                .unwrap()
                .to_ascii_lowercase(),
            "wal"
        );
        assert!(path.exists());
    }

    #[test]
    fn read_only_does_not_try_to_change_journal_mode() {
        let directory = tempfile::tempdir().expect("temporary directory");
        let path = directory.path().join("database.sqlite");
        let writable = open(&path).expect("database opens");
        writable
            .execute("CREATE TABLE values_table (value INTEGER)", [])
            .expect("schema creates");
        drop(writable);
        let read_only =
            open_with_options(&path, ConnectionOptions::read_only()).expect("read-only opens");
        assert_eq!(
            read_only
                .query_row("PRAGMA foreign_keys", [], |row| row.get::<_, i64>(0))
                .unwrap(),
            1
        );
        assert_eq!(
            read_only
                .query_row("SELECT COUNT(*) FROM values_table", [], |row| row
                    .get::<_, i64>(0))
                .unwrap(),
            0
        );
    }

    #[test]
    fn in_memory_connection_is_configured_without_wal() {
        let connection = open_in_memory().expect("memory database opens");
        assert_eq!(
            connection
                .query_row("PRAGMA foreign_keys", [], |row| row.get::<_, i64>(0))
                .unwrap(),
            1
        );
        assert_eq!(
            connection
                .query_row("PRAGMA journal_mode", [], |row| row.get::<_, String>(0))
                .unwrap()
                .to_ascii_lowercase(),
            "memory"
        );
    }

    #[test]
    fn immediate_transaction_commits() {
        let mut connection = open_in_memory().expect("memory database opens");
        connection
            .execute("CREATE TABLE values_table (value INTEGER)", [])
            .expect("schema creates");
        {
            let transaction = immediate_transaction(&mut connection).expect("transaction starts");
            transaction
                .execute("INSERT INTO values_table VALUES (7)", [])
                .expect("insert succeeds");
            transaction.commit().expect("transaction commits");
        }
        assert_eq!(
            connection
                .query_row("SELECT value FROM values_table", [], |row| row
                    .get::<_, i64>(0))
                .unwrap(),
            7
        );
    }

    #[test]
    fn checked_integer_conversions_reject_invalid_ranges() {
        assert_eq!(i64_to_u64(7).unwrap(), 7);
        assert_eq!(i64_to_u32(7).unwrap(), 7);
        assert_eq!(u64_to_i64(7).unwrap(), 7);
        assert!(matches!(i64_to_u64(-1), Err(IntegerError::Negative { .. })));
        assert!(matches!(
            i64_to_u32(i64::MAX),
            Err(IntegerError::OutOfRange { .. })
        ));
        assert!(matches!(
            u64_to_i64(u64::MAX),
            Err(IntegerError::OutOfRange { .. })
        ));
        assert!(matches!(
            u32_to_i32(u32::MAX),
            Err(IntegerError::OutOfRange { .. })
        ));
    }

    #[test]
    fn opening_existing_does_not_create_a_missing_file() {
        let directory = tempfile::tempdir().expect("temporary directory");
        let path = directory.path().join("missing.sqlite");
        assert!(open_with_options(&path, ConnectionOptions::existing()).is_err());
        assert!(!path.exists());
    }
}
