// The local music library: folders on disk, scanned into SQLite.

pub mod artwork;
pub mod commands;
pub mod db;
pub mod scan;

use std::path::PathBuf;
use std::sync::atomic::AtomicBool;
use std::sync::Mutex;

use rusqlite::Connection;
use tauri::{AppHandle, Manager};

/// Any error, reported to the UI as its message.
pub struct Error(pub String);

impl<E: std::fmt::Display> From<E> for Error {
    fn from(e: E) -> Self {
        Error(e.to_string())
    }
}

impl std::fmt::Debug for Error {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.0)
    }
}

impl serde::Serialize for Error {
    fn serialize<S: serde::Serializer>(&self, s: S) -> std::result::Result<S::Ok, S::Error> {
        s.serialize_str(&self.0)
    }
}

pub type Result<T> = std::result::Result<T, Error>;

pub struct Library {
    pub conn: Mutex<Connection>,
    pub db_path: PathBuf,
    pub covers_dir: PathBuf,
    pub scanning: AtomicBool,
}

pub fn init(app: &AppHandle) -> Result<Library> {
    let dir = app.path().app_data_dir()?;
    let covers_dir = dir.join("covers");
    std::fs::create_dir_all(&covers_dir)?;
    let db_path = dir.join("library.db");
    let conn = db::open(&db_path)?;

    // Audio and artwork are served to the web view through the asset protocol,
    // limited to the folders the listener added and the artwork cache.
    let scope = app.asset_protocol_scope();
    scope.allow_directory(&covers_dir, false)?;
    for folder in db::folders(&conn)? {
        let _ = scope.allow_directory(&folder.path, true);
    }

    Ok(Library { conn: Mutex::new(conn), db_path, covers_dir, scanning: AtomicBool::new(false) })
}
