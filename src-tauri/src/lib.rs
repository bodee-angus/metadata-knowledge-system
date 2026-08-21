mod repository;

use repository::{AuditReport, ImpactPreview, Operation, OperationResult, Repository, WorkspaceState};
use std::sync::Mutex;
use tauri::{Manager, State};

struct AppState {
    repository: Mutex<Repository>,
}

fn lock_error() -> String {
    "The local workspace lock was poisoned.".to_string()
}

#[tauri::command]
fn get_workspace_state(state: State<'_, AppState>) -> Result<WorkspaceState, String> {
    let repository = state.repository.lock().map_err(|_| lock_error())?;
    repository.get_workspace_state().map_err(|error| error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn preview_operation(state: State<'_, AppState>, operation: Operation) -> Result<ImpactPreview, String> {
    let repository = state.repository.lock().map_err(|_| lock_error())?;
    repository.preview_operation(&operation).map_err(|error| error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn commit_operation(
    state: State<'_, AppState>,
    operation: Operation,
    expected_revision: i64,
) -> Result<OperationResult, String> {
    let mut repository = state.repository.lock().map_err(|_| lock_error())?;
    repository
        .commit_operation(operation, expected_revision)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn run_integrity_audit(state: State<'_, AppState>) -> Result<AuditReport, String> {
    let repository = state.repository.lock().map_err(|_| lock_error())?;
    repository.integrity_audit().map_err(|error| error.to_string())
}

#[tauri::command]
fn export_workspace_json(state: State<'_, AppState>) -> Result<String, String> {
    let repository = state.repository.lock().map_err(|_| lock_error())?;
    repository.export_workspace_json().map_err(|error| error.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let app_data_directory = app.path().app_data_dir()?;
            std::fs::create_dir_all(&app_data_directory)?;
            // Version 3 deliberately starts with a new, blank workspace. The Alpha
            // database is left untouched and recoverable, but is never surfaced.
            let database_path = app_data_directory.join("metadata-knowledge-system-v3.sqlite3");
            let repository = Repository::open(database_path)?;
            app.manage(AppState {
                repository: Mutex::new(repository),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_workspace_state,
            preview_operation,
            commit_operation,
            run_integrity_audit,
            export_workspace_json,
        ])
        .run(tauri::generate_context!())
        .expect("error while running the Metadata Knowledge System application");
}
