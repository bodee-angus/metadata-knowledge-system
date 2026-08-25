mod attachment_storage;
mod calculations;
mod example_workspace;
mod repository;
mod workspace_manager;

use repository::{AuditReport, ImpactPreview, Operation, OperationResult, WorkspaceState};
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{Manager, State, WebviewWindow};
use tauri_plugin_dialog::DialogExt;
use workspace_manager::{
    WorkspaceCatalog, WorkspaceDeletePreview, WorkspaceLifecycleResult, WorkspaceManager,
};

struct AppState {
    manager: Mutex<WorkspaceManager>,
}

fn lock_error() -> String {
    "The local workspace lock was poisoned.".to_string()
}

fn pick_managed_files(window: &WebviewWindow) -> Result<Vec<PathBuf>, String> {
    window
        .dialog()
        .file()
        .blocking_pick_files()
        .unwrap_or_default()
        .into_iter()
        .map(|path| {
            path.into_path().map_err(|error| {
                format!("The selected native file path is unavailable: {error}")
            })
        })
        .collect()
}

fn pick_workspace_files_directory(window: &WebviewWindow) -> Result<Option<PathBuf>, String> {
    window
        .dialog()
        .file()
        .blocking_pick_folder()
        .map(|path| {
            path.into_path().map_err(|error| {
                format!("The selected native folder path is unavailable: {error}")
            })
        })
        .transpose()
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
async fn create_workspace(
    window: WebviewWindow,
    state: State<'_, AppState>,
    name: String,
) -> Result<Option<WorkspaceLifecycleResult>, String> {
    {
        let manager = state.manager.lock().map_err(|_| lock_error())?;
        manager
            .validate_new_workspace_name(&name)
            .map_err(|error| error.to_string())?;
    }
    let Some(path) = pick_workspace_files_directory(&window)? else {
        return Ok(None);
    };
    let mut manager = state.manager.lock().map_err(|_| lock_error())?;
    let result = manager
        .create_workspace_with_files_root(&name, path)
        .map_err(|error| error.to_string())?;
    Ok(Some(result))
}

#[tauri::command(rename_all = "camelCase")]
async fn choose_workspace_files_directory(
    window: WebviewWindow,
    state: State<'_, AppState>,
    expected_workspace_id: String,
) -> Result<Option<WorkspaceLifecycleResult>, String> {
    {
        let manager = state.manager.lock().map_err(|_| lock_error())?;
        manager
            .validate_active_workspace_id(&expected_workspace_id)
            .map_err(|error| error.to_string())?;
    }
    let Some(path) = pick_workspace_files_directory(&window)? else {
        return Ok(None);
    };
    let mut manager = state.manager.lock().map_err(|_| lock_error())?;
    let result = manager
        .configure_workspace_files_directory(&expected_workspace_id, path)
        .map_err(|error| error.to_string())?;
    Ok(Some(result))
}

#[tauri::command]
async fn open_workspace_vault(
    window: WebviewWindow,
    state: State<'_, AppState>,
) -> Result<Option<WorkspaceLifecycleResult>, String> {
    let Some(path) = pick_workspace_files_directory(&window)? else {
        return Ok(None);
    };
    let mut manager = state.manager.lock().map_err(|_| lock_error())?;
    manager
        .open_workspace_vault(path)
        .map(Some)
        .map_err(|error| error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn refresh_workspace_vault(
    state: State<'_, AppState>,
    expected_workspace_id: String,
) -> Result<WorkspaceLifecycleResult, String> {
    let mut manager = state.manager.lock().map_err(|_| lock_error())?;
    manager
        .refresh_workspace_vault(&expected_workspace_id)
        .map_err(|error| error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn disconnect_workspace_vault(
    state: State<'_, AppState>,
    expected_workspace_id: String,
    expected_revision: i64,
) -> Result<WorkspaceLifecycleResult, String> {
    let mut manager = state.manager.lock().map_err(|_| lock_error())?;
    manager
        .disconnect_workspace_vault(&expected_workspace_id, expected_revision)
        .map_err(|error| error.to_string())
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
async fn import_attachments(
    window: WebviewWindow,
    state: State<'_, AppState>,
    instance_id: String,
    expected_revision: i64,
) -> Result<WorkspaceState, String> {
    // Capture and validate the active workspace before showing the picker,
    // then release the mutex so an open Windows dialog never blocks commands.
    // The same context is validated again after the dialog closes.
    let expected_workspace_id = {
        let manager = state.manager.lock().map_err(|_| lock_error())?;
        let workspace_id = manager
            .get_workspace_state()
            .map_err(|error| error.to_string())?
            .workspace
            .id;
        manager
            .get_workspace_state_for_context(&workspace_id, expected_revision)
            .map_err(|error| error.to_string())?;
        manager
            .require_configured_files_directory(&workspace_id)
            .map_err(|error| error.to_string())?;
        workspace_id
    };
    let paths = pick_managed_files(&window)?;
    let mut manager = state.manager.lock().map_err(|_| lock_error())?;
    if paths.is_empty() {
        return manager
            .get_workspace_state_for_context(&expected_workspace_id, expected_revision)
            .map_err(|error| error.to_string());
    }
    manager
        .get_workspace_state_for_context(&expected_workspace_id, expected_revision)
        .map_err(|error| error.to_string())?;
    manager
        .import_attachments_from_paths(&instance_id, paths, expected_revision)
        .map_err(|error| error.to_string())
}


#[tauri::command(rename_all = "camelCase")]
async fn import_inbox_files(
    window:WebviewWindow,
    state:State<'_,AppState>,
    expected_workspace_id:String,
    expected_revision:i64,
)->Result<WorkspaceState,String>{
    {
        let manager=state.manager.lock().map_err(|_|lock_error())?;
        manager.get_workspace_state_for_context(
            &expected_workspace_id,expected_revision
        ).map_err(|error|error.to_string())?;
        manager.require_configured_files_directory(&expected_workspace_id)
            .map_err(|error|error.to_string())?;
    }
    let paths=pick_managed_files(&window)?;
    let mut manager=state.manager.lock().map_err(|_|lock_error())?;
    if paths.is_empty(){
        return manager.get_workspace_state_for_context(
            &expected_workspace_id,expected_revision
        ).map_err(|error|error.to_string());
    }
    manager.import_inbox_files_from_paths(
        paths,&expected_workspace_id,expected_revision
    ).map_err(|error|error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn attach_inbox_file(
    state:State<'_,AppState>,file_id:String,instance_id:String,
    expected_workspace_id:String,expected_revision:i64,
)->Result<WorkspaceState,String>{
    let mut manager=state.manager.lock().map_err(|_|lock_error())?;
    manager.attach_inbox_file(
        &file_id,&instance_id,&expected_workspace_id,expected_revision
    ).map_err(|error|error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn attach_inbox_files(
    state:State<'_,AppState>,file_ids:Vec<String>,instance_id:String,
    expected_workspace_id:String,expected_revision:i64,
)->Result<WorkspaceState,String>{
    let mut manager=state.manager.lock().map_err(|_|lock_error())?;
    manager.attach_inbox_files(
        file_ids,&instance_id,&expected_workspace_id,expected_revision
    ).map_err(|error|error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn archive_inbox_file(
    state:State<'_,AppState>,file_id:String,expected_workspace_id:String,expected_revision:i64,
)->Result<WorkspaceState,String>{
    let mut manager=state.manager.lock().map_err(|_|lock_error())?;
    manager.archive_inbox_file(
        &file_id,&expected_workspace_id,expected_revision
    ).map_err(|error|error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn restore_inbox_file(
    state:State<'_,AppState>,file_id:String,expected_workspace_id:String,expected_revision:i64,
)->Result<WorkspaceState,String>{
    let mut manager=state.manager.lock().map_err(|_|lock_error())?;
    manager.restore_inbox_file(
        &file_id,&expected_workspace_id,expected_revision
    ).map_err(|error|error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn permanently_delete_inbox_file(
    state:State<'_,AppState>,file_id:String,expected_workspace_id:String,expected_revision:i64,
)->Result<WorkspaceState,String>{
    let mut manager=state.manager.lock().map_err(|_|lock_error())?;
    manager.permanently_delete_inbox_file(
        &file_id,&expected_workspace_id,expected_revision
    ).map_err(|error|error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn inbox_file_path(
    window:WebviewWindow,state:State<'_,AppState>,file_id:String,expected_workspace_id:String,
)->Result<String,String>{
    let manager=state.manager.lock().map_err(|_|lock_error())?;
    let path=manager.inbox_file_path(&file_id,&expected_workspace_id)
        .map_err(|error|error.to_string())?;
    window.app_handle().asset_protocol_scope().allow_file(&path)
        .map_err(|error|format!("Could not allow preview access to the managed file: {error}"))?;
    Ok(path.to_string_lossy().into_owned())
}

#[tauri::command(rename_all = "camelCase")]
fn open_inbox_file(
    state:State<'_,AppState>,file_id:String,expected_workspace_id:String,
)->Result<(),String>{
    let manager=state.manager.lock().map_err(|_|lock_error())?;
    manager.open_inbox_file(&file_id,&expected_workspace_id)
        .map_err(|error|error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn reveal_inbox_file(
    state:State<'_,AppState>,file_id:String,expected_workspace_id:String,
)->Result<(),String>{
    let manager=state.manager.lock().map_err(|_|lock_error())?;
    manager.reveal_inbox_file(&file_id,&expected_workspace_id)
        .map_err(|error|error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn workspace_files_path(
    state:State<'_,AppState>,expected_workspace_id:String,
)->Result<String,String>{
    let manager=state.manager.lock().map_err(|_|lock_error())?;
    manager.workspace_files_path(&expected_workspace_id)
        .map(|path|path.to_string_lossy().into_owned())
        .map_err(|error|error.to_string())
}

#[tauri::command(rename_all = "camelCase")]
fn open_workspace_files(
    state:State<'_,AppState>,expected_workspace_id:String,
)->Result<(),String>{
    let manager=state.manager.lock().map_err(|_|lock_error())?;
    manager.open_workspace_files(&expected_workspace_id)
        .map_err(|error|error.to_string())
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
    window: WebviewWindow,
    state: State<'_, AppState>,
    attachment_id: String,
) -> Result<String, String> {
    let manager = state.manager.lock().map_err(|_| lock_error())?;
    let path=manager
        .attachment_file_path(&attachment_id)
        .map_err(|error| error.to_string())?;
    window.app_handle().asset_protocol_scope().allow_file(&path)
        .map_err(|error|format!("Could not allow preview access to the managed file: {error}"))?;
    Ok(path.to_string_lossy().into_owned())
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
        .plugin(tauri_plugin_dialog::init())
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
            choose_workspace_files_directory,
            open_workspace_vault,
            refresh_workspace_vault,
            disconnect_workspace_vault,
            open_workspace,
            rename_workspace,
            preview_delete_workspace,
            delete_workspace,
            preview_operation,
            commit_operation,
            run_integrity_audit,
            export_workspace_json,
            import_attachments,
            import_inbox_files,
            attach_inbox_file,
            attach_inbox_files,
            archive_inbox_file,
            restore_inbox_file,
            permanently_delete_inbox_file,
            inbox_file_path,
            open_inbox_file,
            reveal_inbox_file,
            workspace_files_path,
            open_workspace_files,
            reorder_attachments,
            archive_attachment,
            restore_attachment,
            permanently_delete_attachment,
            attachment_file_path,
            open_attachment,
            reveal_attachment,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Clade");
}
