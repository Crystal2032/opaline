// Commands the web UI calls through `invoke`. Database work runs off the main
// thread so the window stays responsive.

use std::sync::atomic::Ordering;

use tauri::{AppHandle, Emitter, Manager, State, WebviewWindow};

use super::db::{self, Folder, PlaylistRow, SearchHits, Snapshot, UserData};
use super::{scan, Library, Result};

#[tauri::command(async)]
pub fn library_folders(lib: State<'_, Library>) -> Result<Vec<Folder>> {
    db::folders(&lib.conn.lock().unwrap())
}

/// Opens the Windows folder picker and adds whatever the listener chose.
#[tauri::command]
pub async fn library_pick_folders(app: AppHandle, window: WebviewWindow, lib: State<'_, Library>) -> Result<Vec<Folder>> {
    let picked = rfd::AsyncFileDialog::new().set_title("Add music folders").set_parent(&window).pick_folders().await;
    let paths: Vec<String> = picked.unwrap_or_default().iter().map(|h| h.path().to_string_lossy().into_owned()).collect();
    add_paths(&app, &lib, &paths)
}

#[tauri::command(async)]
pub fn library_add_folders(app: AppHandle, lib: State<'_, Library>, paths: Vec<String>) -> Result<Vec<Folder>> {
    add_paths(&app, &lib, &paths)
}

fn add_paths(app: &AppHandle, lib: &Library, paths: &[String]) -> Result<Vec<Folder>> {
    let conn = lib.conn.lock().unwrap();
    for path in paths {
        // Store paths the way Windows shows them.
        let path = path.replace('/', std::path::MAIN_SEPARATOR_STR);
        let path = path.trim_end_matches(std::path::MAIN_SEPARATOR);
        if std::path::Path::new(path).is_dir() {
            db::add_folder(&conn, path)?;
            app.asset_protocol_scope().allow_directory(path, true)?;
        }
    }
    db::folders(&conn)
}

#[tauri::command(async)]
pub fn library_remove_folder(lib: State<'_, Library>, id: i64) -> Result<Vec<Folder>> {
    let conn = lib.conn.lock().unwrap();
    db::remove_folder(&conn, id)?;
    db::folders(&conn)
}

/// Starts a background scan. Progress arrives as `library://scan` events.
/// Returns false if a scan is already running.
#[tauri::command]
pub fn library_scan(app: AppHandle, lib: State<'_, Library>) -> bool {
    if lib.scanning.swap(true, Ordering::SeqCst) {
        return false;
    }
    let db_path = lib.db_path.clone();
    let covers_dir = lib.covers_dir.clone();
    std::thread::spawn(move || {
        let result = scan::scan(&app, &db_path, &covers_dir);
        app.state::<Library>().scanning.store(false, Ordering::SeqCst);
        let last = result.unwrap_or_else(|e| scan::Progress { phase: "failed", error: Some(e.0), ..Default::default() });
        let _ = app.emit(scan::EVENT, &last);
    });
    true
}

#[tauri::command(async)]
pub fn library_snapshot(lib: State<'_, Library>) -> Result<Snapshot> {
    db::snapshot(&lib.conn.lock().unwrap(), &lib.covers_dir)
}

#[tauri::command(async)]
pub fn library_search(lib: State<'_, Library>, query: String) -> Result<SearchHits> {
    db::search(&lib.conn.lock().unwrap(), &query, 60)
}

#[tauri::command(async)]
pub fn user_data(lib: State<'_, Library>) -> Result<UserData> {
    db::user_data(&lib.conn.lock().unwrap())
}

#[tauri::command(async)]
pub fn favorite_set(lib: State<'_, Library>, id: String, kind: String, on: bool) -> Result<()> {
    db::set_favorite(&lib.conn.lock().unwrap(), &id, &kind, on)
}

#[tauri::command(async)]
pub fn playlist_create(lib: State<'_, Library>, name: String, description: String, items: Vec<String>) -> Result<PlaylistRow> {
    db::create_playlist(&lib.conn.lock().unwrap(), &name, &description, &items)
}

#[tauri::command(async)]
pub fn playlist_update(lib: State<'_, Library>, id: i64, name: String, description: String) -> Result<()> {
    db::update_playlist(&lib.conn.lock().unwrap(), id, &name, &description)
}

#[tauri::command(async)]
pub fn playlist_delete(lib: State<'_, Library>, id: i64) -> Result<()> {
    db::delete_playlist(&lib.conn.lock().unwrap(), id)
}

#[tauri::command(async)]
pub fn playlist_set_items(lib: State<'_, Library>, id: i64, items: Vec<String>) -> Result<()> {
    db::set_playlist_items(&lib.conn.lock().unwrap(), id, &items)
}

#[tauri::command(async)]
pub fn history_add(
    lib: State<'_, Library>,
    track_id: String,
    context_type: Option<String>,
    context_id: Option<String>,
    context_name: Option<String>,
) -> Result<()> {
    db::add_history(&lib.conn.lock().unwrap(), &track_id, context_type.as_deref(), context_id.as_deref(), context_name.as_deref())
}

#[tauri::command(async)]
pub fn kv_set(lib: State<'_, Library>, key: String, value: String) -> Result<()> {
    db::set_kv(&lib.conn.lock().unwrap(), &key, &value)
}

/// The Windows account name, for the greeting.
#[tauri::command]
pub fn system_user_name() -> String {
    std::env::var("USERNAME").unwrap_or_default()
}
