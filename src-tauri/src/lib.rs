mod attachment_storage;
mod repository;
mod workspace_manager;

use repository::{AuditReport, ImpactPreview, Operation, OperationResult, WorkspaceState};
use std::sync::Mutex;
use tauri::{Manager, State};
use workspace_manager::{
    choose_attachment_files, WorkspaceCatalog, WorkspaceDeletePreview, WorkspaceLifecycleResult,
    WorkspaceManager,
};

struct AppState {
    manager: Mutex<WorkspaceManager>,
}

fn lock_error() -> String {
    "The local workspace lock was poisoned.".to_string()
}

#[tauri::command]
fn get_workspace_state(state: State<'_, AppState>) -> Result<WorkspaceState, String> {
    let manager = state.manager.lock().map_err(|_| lock_error())?;
    manager.get_workspace_state().map_err(|error| error.to_string())
}

#[tauri::command]
fn list_workspaces(state: State<'_, AppState>) -> Result<WorkspaceCatalog, String> {
    let manager = state.manager.lock().map_err(|_| lock_error())?;
    manager.list_workspaces().map_err(|error| error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn create_workspace(
    state: State<'_, AppState>,
    name: String,
) -> Result<WorkspaceLifecycleResult, String> {
    let mut manager = state.manager.lock().map_err(|_| lock_error())?;
    manager.create_workspace(&name).map_err(|error| error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn open_workspace(
    state: State<'_, AppState>,
    workspace_id: String,
) -> Result<WorkspaceLifecycleResult, String> {
    let mut manager = state.manager.lock().map_err(|_| lock_error())?;
    manager
        .open_workspace(&workspace_id)
        .map_err(|error| error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn rename_workspace(
    state: State<'_, AppState>,
    workspace_id: String,
    name: String,
    expected_revision: i64,
) -> Result<WorkspaceLifecycleResult, String> {
    let mut manager = state.manager.lock().map_err(|_| lock_error())?;
    manager
        .rename_workspace(&workspace_id, &name, expected_revision)
        .map_err(|error| error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn preview_delete_workspace(
    state: State<'_, AppState>,
    workspace_id: String,
) -> Result<WorkspaceDeletePreview, String> {
    let manager = state.manager.lock().map_err(|_| lock_error())?;
    manager
        .preview_delete_workspace(&workspace_id)
        .map_err(|error| error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn delete_workspace(
    state: State<'_, AppState>,
    workspace_id: String,
    expected_revision: i64,
    confirmation_workspace_id: String,
) -> Result<WorkspaceLifecycleResult, String> {
    let mut manager = state.manager.lock().map_err(|_| lock_error())?;
    manager
        .delete_workspace(
            &workspace_id,
            expected_revision,
            &confirmation_workspace_id,
        )
        .map_err(|error| error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn preview_operation(state: State<'_, AppState>, operation: Operation) -> Result<ImpactPreview, String> {
    let manager = state.manager.lock().map_err(|_| lock_error())?;
    manager.preview_operation(&operation).map_err(|error| error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn commit_operation(
    state: State<'_, AppState>,
    operation: Operation,
    expected_revision: i64,
) -> Result<OperationResult, String> {
    let mut manager = state.manager.lock().map_err(|_| lock_error())?;
    manager
        .commit_operation(operation, expected_revision)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn run_integrity_audit(state: State<'_, AppState>) -> Result<AuditReport, String> {
    let manager = state.manager.lock().map_err(|_| lock_error())?;
    manager.integrity_audit().map_err(|error| error.to_string())
}

#[tauri::command]
fn export_workspace_json(state: State<'_, AppState>) -> Result<String, String> {
    let manager = state.manager.lock().map_err(|_| lock_error())?;
    manager.export_workspace_json().map_err(|error| error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn import_attachments(
    state: State<'_, AppState>,
    instance_id: String,
    expected_revision: i64,
) -> Result<WorkspaceState, String> {
    // Selection occurs before taking the repository mutex so cancelling or
    // leaving the Windows picker open never blocks other read-only commands.
    let paths = choose_attachment_files().map_err(|error| error.to_string())?;
    let mut manager = state.manager.lock().map_err(|_| lock_error())?;
    if paths.is_empty() {
        return manager.get_workspace_state().map_err(|error| error.to_string());
    }
    manager
        .import_attachments_from_paths(&instance_id, paths, expected_revision)
        .map_err(|error| error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn reorder_attachments(
    state: State<'_, AppState>,
    instance_id: String,
    attachment_ids: Vec<String>,
    status: String,
    expected_revision: i64,
) -> Result<WorkspaceState, String> {
    let mut manager = state.manager.lock().map_err(|_| lock_error())?;
    manager
        .reorder_attachments(&instance_id, attachment_ids, &status, expected_revision)
        .map_err(|error| error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn archive_attachment(
    state: State<'_, AppState>,
    attachment_id: String,
    expected_revision: i64,
) -> Result<WorkspaceState, String> {
    let mut manager = state.manager.lock().map_err(|_| lock_error())?;
    manager
        .archive_attachment(&attachment_id, expected_revision)
        .map_err(|error| error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn restore_attachment(
    state: State<'_, AppState>,
    attachment_id: String,
    expected_revision: i64,
) -> Result<WorkspaceState, String> {
    let mut manager = state.manager.lock().map_err(|_| lock_error())?;
    manager
        .restore_attachment(&attachment_id, expected_revision)
        .map_err(|error| error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn permanently_delete_attachment(
    state: State<'_, AppState>,
    attachment_id: String,
    expected_revision: i64,
) -> Result<WorkspaceState, String> {
    let mut manager = state.manager.lock().map_err(|_| lock_error())?;
    manager
        .permanently_delete_attachment(&attachment_id, expected_revision)
        .map_err(|error| error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn attachment_file_path(
    state: State<'_, AppState>,
    attachment_id: String,
) -> Result<String, String> {
    let manager = state.manager.lock().map_err(|_| lock_error())?;
    manager
        .attachment_file_path(&attachment_id)
        .map(|path| path.to_string_lossy().into_owned())
        .map_err(|error| error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn open_attachment(state: State<'_, AppState>, attachment_id: String) -> Result<(), String> {
    let manager = state.manager.lock().map_err(|_| lock_error())?;
    manager
        .open_attachment(&attachment_id)
        .map_err(|error| error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn reveal_attachment(state: State<'_, AppState>, attachment_id: String) -> Result<(), String> {
    let manager = state.manager.lock().map_err(|_| lock_error())?;
    manager
        .reveal_attachment(&attachment_id)
        .map_err(|error| error.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let app_data_directory = app.path().app_data_dir()?;
            std::fs::create_dir_all(&app_data_directory)?;
            // WorkspaceManager preserves metadata-knowledge-system-v3.sqlite3
            // as the rollback source while cataloging its verified copy.
            let manager = WorkspaceManager::open(app_data_directory)?;
            app.manage(AppState {
                manager: Mutex::new(manager),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_workspace_state,
            list_workspaces,
            create_workspace,
            open_workspace,
            rename_workspace,
            preview_delete_workspace,
            delete_workspace,
            preview_operation,
            commit_operation,
            run_integrity_audit,
            export_workspace_json,
            import_attachments,
            reorder_attachments,
            archive_attachment,
            restore_attachment,
            permanently_delete_attachment,
            attachment_file_path,
            open_attachment,
            reveal_attachment,
        ])
        .run(tauri::generate_context!())
        .expect("error while running the Metadata Knowledge System application");
}
