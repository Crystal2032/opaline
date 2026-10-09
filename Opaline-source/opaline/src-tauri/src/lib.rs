mod library;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            // The window is declared frameless and transparent in tauri.conf.json;
            // the web UI draws the title bar, corners, border and shadow.
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_shadow(false);
            }
            let library = library::init(app.handle()).map_err(|e| e.0)?;
            app.manage(library);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            library::commands::library_folders,
            library::commands::library_pick_folders,
            library::commands::library_add_folders,
            library::commands::library_remove_folder,
            library::commands::library_scan,
            library::commands::library_snapshot,
            library::commands::library_search,
            library::commands::user_data,
            library::commands::favorite_set,
            library::commands::playlist_create,
            library::commands::playlist_update,
            library::commands::playlist_delete,
            library::commands::playlist_set_items,
            library::commands::history_add,
            library::commands::kv_set,
            library::commands::system_user_name,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Opaline");
}
