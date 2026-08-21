mod repository;

use repository::{AuditReport, Repository, WorkspaceBootstrap};
use serde_json::Value;
use std::sync::Mutex;
use tauri::{Manager, State};

struct AppState {
    repository: Mutex<Repository>,
}

#[tauri::command]
fn bootstrap_workspace(state: State<'_, AppState>) -> Result<WorkspaceBootstrap, String> {
    let repository = state.repository.lock().map_err(|_| "The local workspace lock was poisoned.".to_string())?;
    repository.bootstrap().map_err(|error| error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn update_instance_value(
    state: State<'_, AppState>,
    instance_id: String,
    field_key: String,
    value: Value,
) -> Result<WorkspaceBootstrap, String> {
    let mut repository = state.repository.lock().map_err(|_| "The local workspace lock was poisoned.".to_string())?;
    repository
        .update_instance_value(&instance_id, &field_key, value)
        .map_err(|error| error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn update_instance_notes(
    state: State<'_, AppState>,
    instance_id: String,
    notes: String,
) -> Result<WorkspaceBootstrap, String> {
    let mut repository = state.repository.lock().map_err(|_| "The local workspace lock was poisoned.".to_string())?;
    repository
        .update_instance_notes(&instance_id, &notes)
        .map_err(|error| error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn set_instance_completion(
    state: State<'_, AppState>,
    instance_id: String,
    completed: bool,
) -> Result<WorkspaceBootstrap, String> {
    let mut repository = state.repository.lock().map_err(|_| "The local workspace lock was poisoned.".to_string())?;
    repository
        .set_instance_completion(&instance_id, completed)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn run_integrity_audit(state: State<'_, AppState>) -> Result<AuditReport, String> {
    let repository = state.repository.lock().map_err(|_| "The local workspace lock was poisoned.".to_string())?;
    repository.integrity_audit().map_err(|error| error.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let app_data_directory = app.path().app_data_dir()?;
            std::fs::create_dir_all(&app_data_directory)?;
            let database_path = app_data_directory.join("metadata-knowledge-system.sqlite3");
            let repository = Repository::open(database_path)?;
            app.manage(AppState {
                repository: Mutex::new(repository),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            bootstrap_workspace,
            update_instance_value,
            update_instance_notes,
            set_instance_completion,
            run_integrity_audit
        ])
        .run(tauri::generate_context!())
        .expect("error while running the Metadata Knowledge System application");
}
