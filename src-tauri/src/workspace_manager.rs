use crate::attachment_storage::{
    attachment_deletion_staging_path, attachment_directory_for, AttachmentStorage,
};
use crate::repository::{
    AttachmentInsert, AuditCheck, AuditReport, ImpactPreview, Operation,
    OperationResult, Repository, RepositoryError, WorkspaceState, WorkspaceSummary,
};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashSet};
use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{SystemTime, UNIX_EPOCH};
use thiserror::Error;

const CATALOG_VERSION: i64 = 2;
const CATALOG_FILE: &str = "workspace-catalog.json";
const LEGACY_V3_DATABASE: &str = "metadata-knowledge-system-v3.sqlite3";
const WORKSPACES_DIRECTORY: &str = "workspaces";

#[derive(Debug, Error)]
pub enum WorkspaceManagerError {
    #[error("Workspace repository error: {0}")]
    Repository(#[from] RepositoryError),
    #[error("Workspace storage error: {0}")]
    Io(#[from] std::io::Error),
    #[error("Workspace catalog is invalid: {0}")]
    Json(#[from] serde_json::Error),
    #[error("{0}")]
    Governance(String),
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceDescriptor {
    pub id: String,
    pub name: String,
    pub active: bool,
    pub revision: i64,
    pub summary: WorkspaceSummary,
    pub created_at: String,
    pub updated_at: String,
    pub files_directory: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceCatalog {
    pub active_workspace_id: String,
    pub workspaces: Vec<WorkspaceDescriptor>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceLifecycleResult {
    pub catalog: WorkspaceCatalog,
    pub state: WorkspaceState,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceDeleteCounts {
    pub templates: i64,
    pub fields: i64,
    pub instances: i64,
    pub audit_entries: i64,
    pub attachments: i64,
    pub attachment_bytes: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceDeletePreview {
    pub allowed: bool,
    pub destructive: bool,
    pub workspace: WorkspaceDescriptor,
    pub counts: WorkspaceDeleteCounts,
    pub blockers: Vec<String>,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct StoredCatalog {
    version: i64,
    active_workspace_id: String,
    workspace_ids: Vec<String>,
    #[serde(default)]
    workspace_file_roots: BTreeMap<String, PathBuf>,
}

pub struct WorkspaceManager {
    workspaces_directory: PathBuf,
    catalog_path: PathBuf,
    catalog: StoredCatalog,
    repository: Repository,
    attachment_storage: AttachmentStorage,
    #[cfg(test)]
    fail_next_delete_cleanup: bool,
    #[cfg(test)]
    fail_next_files_root_catalog_persist: bool,
}

impl WorkspaceManager {
    pub fn open(app_data_directory: PathBuf) -> Result<Self, WorkspaceManagerError> {
        fs::create_dir_all(&app_data_directory)?;
        let workspaces_directory = app_data_directory.join(WORKSPACES_DIRECTORY);
        reject_symlink_if_present(&workspaces_directory, "Managed workspaces directory")?;
        fs::create_dir_all(&workspaces_directory)?;
        let canonical_app_data = fs::canonicalize(&app_data_directory)?;
        let canonical_workspaces = fs::canonicalize(&workspaces_directory)?;
        if !canonical_workspaces.starts_with(&canonical_app_data) {
            return Err(WorkspaceManagerError::Governance(
                "Managed workspaces directory resolves outside application data."
                    .to_string(),
            ));
        }
        let catalog_path = app_data_directory.join(CATALOG_FILE);

        recover_catalog_backup(&catalog_path)?;
        let mut catalog = if catalog_path.exists() {
            let mut catalog: StoredCatalog = serde_json::from_slice(&fs::read(&catalog_path)?)?;
            if catalog.version == 1 {
                catalog.version = CATALOG_VERSION;
                catalog.workspace_file_roots.clear();
                validate_catalog(&catalog)?;
                persist_catalog(&catalog_path, &catalog)?;
            } else {
                validate_catalog(&catalog)?;
            }
            catalog
        } else {
            // With no catalog, preservation wins: an interrupted staged
            // deletion cannot be proven committed, so restore it before
            // discovering workspace databases.
            restore_unindexed_staging(&workspaces_directory)?;
            let mut workspace_ids = recover_workspace_ids(&workspaces_directory)?;
            let legacy_path = app_data_directory.join(LEGACY_V3_DATABASE);
            reject_symlink_if_present(&legacy_path, "Legacy v3 workspace database")?;
            let legacy_workspace_id = if legacy_path.exists() {
                // The root v3 family is a rollback artifact. It is copied as
                // bytes and is never opened, migrated, checkpointed, or
                // otherwise written by the multi-workspace application.
                let legacy_id =
                    copy_legacy_workspace(&legacy_path, &workspaces_directory)?;
                if !workspace_ids.iter().any(|workspace_id| workspace_id == &legacy_id) {
                    workspace_ids.push(legacy_id.clone());
                }
                Some(legacy_id)
            } else {
                None
            };
            if workspace_ids.is_empty() {
                let (_, workspace_id) =
                    create_blank_database(&workspaces_directory, "Untitled Workspace")?;
                workspace_ids.push(workspace_id);
            }
            // On the first multi-workspace launch, the v3 workspace the user
            // was already working in remains active. Recovered additional
            // workspace files are kept as separate, selectable entries.
            let active_workspace_id =
                legacy_workspace_id.unwrap_or_else(|| workspace_ids[0].clone());
            let catalog = StoredCatalog {
                version: CATALOG_VERSION,
                active_workspace_id,
                workspace_ids,
                workspace_file_roots: BTreeMap::new(),
            };
            persist_catalog(&catalog_path, &catalog)?;
            catalog
        };

        validate_catalog_file_root_boundaries(&workspaces_directory, &catalog)?;
        reconcile_deletion_staging(&workspaces_directory, &catalog)?;
        recover_missing_legacy_catalog_entry(
            &app_data_directory,
            &workspaces_directory,
            &catalog,
        )?;
        if recover_unindexed_catalog_entries(&workspaces_directory, &mut catalog)? {
            persist_catalog(&catalog_path, &catalog)?;
        }
        validate_catalog_databases(&workspaces_directory, &catalog)?;
        let active_path = database_path_for(&workspaces_directory, &catalog.active_workspace_id)?;
        let repository = Repository::open(active_path)?;
        let mut attachment_storage = AttachmentStorage::with_configured_roots(
            workspaces_directory.clone(),
            catalog.workspace_file_roots.clone().into_iter().collect(),
        );
        for workspace_id in &catalog.workspace_ids {
            if !catalog.workspace_file_roots.contains_key(workspace_id) {
                attachment_storage.ensure_workspace(workspace_id).map_err(WorkspaceManagerError::Governance)?;
            }
        }
        let active_state = repository.get_workspace_state()?;
        attachment_storage
            .set_workspace_layout(&catalog.active_workspace_id, &active_state)
            .map_err(WorkspaceManagerError::Governance)?;
        // External/cloud roots may be temporarily offline. Metadata remains
        // available; file commands report the unavailable configured folder.
        let _ = attachment_storage.reconcile(
            &catalog.active_workspace_id,
            &repository.list_attachments()?,
            &repository.list_inbox_files()?,
        );
        Ok(Self {
            workspaces_directory,
            catalog_path,
            catalog,
            repository,
            attachment_storage,
            #[cfg(test)]
            fail_next_delete_cleanup: false,
            #[cfg(test)]
            fail_next_files_root_catalog_persist: false,
        })
    }

    pub fn get_workspace_state(&self) -> Result<WorkspaceState, WorkspaceManagerError> {
        Ok(self.repository.get_workspace_state()?)
    }

    pub fn get_workspace_state_for_context(
        &self,workspace_id:&str,expected_revision:i64
    )->Result<WorkspaceState,WorkspaceManagerError>{
        self.repository.validate_workspace_context(workspace_id,expected_revision)?;
        Ok(self.repository.get_workspace_state()?)
    }

    pub fn list_workspaces(&self) -> Result<WorkspaceCatalog, WorkspaceManagerError> {
        let mut workspaces = Vec::with_capacity(self.catalog.workspace_ids.len());
        for workspace_id in &self.catalog.workspace_ids {
            workspaces.push(self.descriptor(workspace_id)?);
        }
        Ok(WorkspaceCatalog {
            active_workspace_id: self.catalog.active_workspace_id.clone(),
            workspaces,
        })
    }

    pub fn create_workspace(
        &mut self,
        name: &str,
    ) -> Result<WorkspaceLifecycleResult, WorkspaceManagerError> {
        let name = validate_workspace_name(name)?;
        self.ensure_unique_name(&name, None)?;
        let (repository, workspace_id) = create_blank_database(&self.workspaces_directory, &name)?;
        if let Err(error) = self.attachment_storage.ensure_workspace(&workspace_id) {
            drop(repository);
            let database_path = database_path_for(&self.workspaces_directory, &workspace_id)?;
            let _ = remove_database_family(&database_path);
            return Err(WorkspaceManagerError::Governance(error));
        }

        let mut next_catalog = self.catalog.clone();
        next_catalog.workspace_ids.push(workspace_id.clone());
        next_catalog.active_workspace_id = workspace_id.clone();
        if let Err(error) = persist_catalog(&self.catalog_path, &next_catalog) {
            drop(repository);
            let database_path = database_path_for(&self.workspaces_directory, &workspace_id)?;
            let _ = remove_database_family(&database_path);
            if let Ok(directory) = attachment_directory_for(&self.workspaces_directory, &workspace_id) {
                let _ = remove_directory_if_present(&directory);
            }
            return Err(error);
        }

        self.catalog = next_catalog;
        self.repository = repository;
        self.lifecycle_result()
    }

    pub fn create_workspace_with_files_root(
        &mut self,
        name: &str,
        selected_root: PathBuf,
    ) -> Result<WorkspaceLifecycleResult, WorkspaceManagerError> {
        let name = validate_workspace_name(name)?;
        self.ensure_unique_name(&name, None)?;
        let canonical_root = self.validate_files_root_candidate(None, &selected_root)?;
        let (repository, workspace_id) = create_blank_database(&self.workspaces_directory, &name)?;
        let state = repository.get_workspace_state()?;
        let prepared = match self.attachment_storage.prepare_workspace_root(
            &workspace_id,
            &canonical_root,
            &state,
        ) {
            Ok(prepared) => prepared,
            Err(error) => {
                drop(repository);
                let database_path = database_path_for(&self.workspaces_directory, &workspace_id)?;
                let _ = remove_database_family(&database_path);
                return Err(WorkspaceManagerError::Governance(error));
            }
        };

        let mut next_catalog = self.catalog.clone();
        next_catalog.workspace_ids.push(workspace_id.clone());
        next_catalog.active_workspace_id = workspace_id.clone();
        next_catalog.workspace_file_roots.insert(
            workspace_id.clone(),
            prepared.canonical_root.clone(),
        );
        #[cfg(test)]
        let persist_result = if self.fail_next_files_root_catalog_persist {
            self.fail_next_files_root_catalog_persist = false;
            Err(WorkspaceManagerError::Governance(
                "Injected Working Files catalog publication failure.".to_string(),
            ))
        } else {
            persist_catalog(&self.catalog_path, &next_catalog)
        };
        #[cfg(not(test))]
        let persist_result = persist_catalog(&self.catalog_path, &next_catalog);
        if let Err(error) = persist_result {
            if let Err(rollback) = self
                .attachment_storage
                .rollback_prepared_workspace_root(&prepared)
            {
                drop(repository);
                let database_path = database_path_for(&self.workspaces_directory, &workspace_id)?;
                let _ = remove_database_family(&database_path);
                return Err(WorkspaceManagerError::Governance(format!(
                    "{error} The selected-root hierarchy rollback also failed: {rollback}"
                )));
            }
            drop(repository);
            let database_path = database_path_for(&self.workspaces_directory, &workspace_id)?;
            let _ = remove_database_family(&database_path);
            return Err(error);
        }

        self.catalog = next_catalog;
        self.repository = repository;
        self.attachment_storage.activate_configured_root(
            &workspace_id,
            prepared.canonical_root,
        );
        self.attachment_storage
            .set_workspace_layout(&workspace_id, &state)
            .map_err(WorkspaceManagerError::Governance)?;
        self.lifecycle_result()
    }

    pub fn configure_workspace_files_directory(
        &mut self,
        workspace_id: &str,
        selected_root: PathBuf,
    ) -> Result<WorkspaceLifecycleResult, WorkspaceManagerError> {
        self.require_active_workspace_id(workspace_id)?;
        let canonical_root = self.validate_files_root_candidate(Some(workspace_id), &selected_root)?;
        if self
            .catalog
            .workspace_file_roots
            .get(workspace_id)
            .is_some_and(|current| current == &canonical_root)
        {
            let state = self.repository.get_workspace_state()?;
            self.attachment_storage
                .set_workspace_layout(workspace_id, &state)
                .map_err(WorkspaceManagerError::Governance)?;
            self.attachment_storage
                .reconcile(
                    workspace_id,
                    &self.repository.list_attachments()?,
                    &self.repository.list_inbox_files()?,
                )
                .map_err(WorkspaceManagerError::Governance)?;
            return self.lifecycle_result();
        }
        let state = self.repository.get_workspace_state()?;
        let previous_root = self
            .catalog
            .workspace_file_roots
            .get(workspace_id)
            .cloned()
            .unwrap_or(attachment_directory_for(
                &self.workspaces_directory,
                workspace_id,
            )
            .map_err(WorkspaceManagerError::Governance)?);
        self.attachment_storage
            .set_workspace_layout(workspace_id, &state)
            .map_err(WorkspaceManagerError::Governance)?;
        // Repair any known crash boundary before copying when the current
        // root is available. An offline old cloud root is still recoverable
        // by selecting a complete same-workspace target.
        let _ = self.attachment_storage.reconcile(
            workspace_id,
            &self.repository.list_attachments()?,
            &self.repository.list_inbox_files()?,
        );
        let prepared = self
            .attachment_storage
            .prepare_workspace_root(workspace_id, &canonical_root, &state)
            .map_err(WorkspaceManagerError::Governance)?;
        let mut next_catalog = self.catalog.clone();
        next_catalog.workspace_file_roots.insert(
            workspace_id.to_string(),
            prepared.canonical_root.clone(),
        );
        #[cfg(test)]
        let persist_result = if self.fail_next_files_root_catalog_persist {
            self.fail_next_files_root_catalog_persist = false;
            Err(WorkspaceManagerError::Governance(
                "Injected Working Files catalog publication failure.".to_string(),
            ))
        } else {
            persist_catalog(&self.catalog_path, &next_catalog)
        };
        #[cfg(not(test))]
        let persist_result = persist_catalog(&self.catalog_path, &next_catalog);
        if let Err(error) = persist_result {
            if let Err(rollback) = self
                .attachment_storage
                .rollback_prepared_workspace_root(&prepared)
            {
                return Err(WorkspaceManagerError::Governance(format!(
                    "{error} The selected-root hierarchy rollback also failed: {rollback}"
                )));
            }
            return Err(error);
        }
        self.catalog = next_catalog;
        self.attachment_storage.activate_configured_root(
            workspace_id,
            prepared.canonical_root,
        );
        self.attachment_storage
            .set_workspace_layout(workspace_id, &state)
            .map_err(WorkspaceManagerError::Governance)?;
        self.attachment_storage
            .reconcile(
                workspace_id,
                &self.repository.list_attachments()?,
                &self.repository.list_inbox_files()?,
            )
            .map_err(WorkspaceManagerError::Governance)?;
        self.lifecycle_result_with_warnings(vec![format!(
            "The previous managed Files directory was preserved as a backup at {}.",
            previous_root.display()
        )])
    }

    pub fn validate_new_workspace_name(&self, name: &str) -> Result<(), WorkspaceManagerError> {
        let name = validate_workspace_name(name)?;
        self.ensure_unique_name(&name, None)
    }

    pub fn validate_active_workspace_id(
        &self,
        workspace_id: &str,
    ) -> Result<(), WorkspaceManagerError> {
        self.require_active_workspace_id(workspace_id)
    }

    pub fn open_workspace(
        &mut self,
        workspace_id: &str,
    ) -> Result<WorkspaceLifecycleResult, WorkspaceManagerError> {
        self.require_catalog_workspace(workspace_id)?;
        if workspace_id == self.catalog.active_workspace_id {
            return self.lifecycle_result();
        }

        let path = database_path_for(&self.workspaces_directory, workspace_id)?;
        ensure_contained_database_file(&self.workspaces_directory, &path)?;
        let repository = Repository::open(path)?;
        let state = repository.get_workspace_state()?;
        if state.workspace.id != workspace_id {
            return Err(WorkspaceManagerError::Governance(format!(
                "Workspace file identity mismatch for {workspace_id}. No switch was performed."
            )));
        }
        self.attachment_storage
            .set_workspace_layout(workspace_id, &state)
            .map_err(WorkspaceManagerError::Governance)?;
        let storage_warning = self
            .attachment_storage
            .reconcile(
                workspace_id,
                &repository.list_attachments()?,
                &repository.list_inbox_files()?,
            )
            .err()
            .map(|error| format!("Workspace metadata opened, but its Working Files directory is unavailable or needs attention: {error}"));

        let mut next_catalog = self.catalog.clone();
        next_catalog.active_workspace_id = workspace_id.to_string();
        persist_catalog(&self.catalog_path, &next_catalog)?;
        self.catalog = next_catalog;
        // Assignment drops the previous SQLite connection. Nothing from the
        // former workspace remains attached to the active Repository.
        self.repository = repository;
        self.lifecycle_result_with_warnings(storage_warning.into_iter().collect())
    }

    pub fn rename_workspace(
        &mut self,
        workspace_id: &str,
        name: &str,
        expected_revision: i64,
    ) -> Result<WorkspaceLifecycleResult, WorkspaceManagerError> {
        self.require_catalog_workspace(workspace_id)?;
        let name = validate_workspace_name(name)?;
        self.ensure_unique_name(&name, Some(workspace_id))?;
        let operation = Operation::RenameWorkspace { name };

        if workspace_id == self.catalog.active_workspace_id {
            self.repository
                .commit_operation(operation, expected_revision)?;
        } else {
            let path = database_path_for(&self.workspaces_directory, workspace_id)?;
            ensure_contained_database_file(&self.workspaces_directory, &path)?;
            let mut repository = Repository::open(path)?;
            let state = repository.get_workspace_state()?;
            if state.workspace.id != workspace_id {
                return Err(WorkspaceManagerError::Governance(format!(
                    "Workspace file identity mismatch for {workspace_id}. No rename was performed."
                )));
            }
            repository.commit_operation(operation, expected_revision)?;
        }
        self.lifecycle_result()
    }

    pub fn preview_delete_workspace(
        &self,
        workspace_id: &str,
    ) -> Result<WorkspaceDeletePreview, WorkspaceManagerError> {
        self.require_catalog_workspace(workspace_id)?;
        let workspace = self.descriptor(workspace_id)?;
        let path = database_path_for(&self.workspaces_directory, workspace_id)?;
        ensure_contained_database_file(&self.workspaces_directory, &path)?;
        let repository = Repository::open(path)?;
        let audit_entries = repository.audit_entry_count()?;
        let (attachments, attachment_bytes) = repository.attachment_totals()?;
        let mut blockers = Vec::new();
        if workspace_id == self.catalog.active_workspace_id {
            blockers.push(
                "The active workspace cannot be deleted. Open a different workspace first."
                    .to_string(),
            );
        }
        if self.catalog.workspace_ids.len() == 1 {
            blockers.push(
                "The final workspace cannot be deleted. Create another workspace first."
                    .to_string(),
            );
        }
        let warnings = if blockers.is_empty() {
            if workspace.files_directory.is_some() {
                vec![format!(
                    "Deleting “{}” removes its database and audit history. Its user-selected Working Files directory and {} managed attachment(s) are retained as a backup.",
                    workspace.name, attachments
                )]
            } else {
                vec![format!(
                    "Deleting “{}” permanently removes its separate database, audit history, and {} legacy managed attachment(s).",
                    workspace.name, attachments
                )]
            }
        } else {
            Vec::new()
        };
        Ok(WorkspaceDeletePreview {
            allowed: blockers.is_empty(),
            destructive: true,
            counts: WorkspaceDeleteCounts {
                templates: workspace.summary.templates,
                fields: workspace.summary.fields,
                instances: workspace.summary.instances,
                audit_entries,
                attachments,
                attachment_bytes,
            },
            workspace,
            blockers,
            warnings,
        })
    }

    pub fn delete_workspace(
        &mut self,
        workspace_id: &str,
        expected_revision: i64,
        confirmation_workspace_id: &str,
    ) -> Result<WorkspaceLifecycleResult, WorkspaceManagerError> {
        if confirmation_workspace_id != workspace_id {
            return Err(WorkspaceManagerError::Governance(
                "Workspace deletion confirmation did not match the selected workspace."
                    .to_string(),
            ));
        }
        let preview = self.preview_delete_workspace(workspace_id)?;
        if !preview.allowed {
            return Err(WorkspaceManagerError::Governance(
                preview.blockers.join(" "),
            ));
        }
        if preview.workspace.revision != expected_revision {
            return Err(WorkspaceManagerError::Governance(format!(
                "The workspace changed from revision {expected_revision} to {}. Preview deletion again.",
                preview.workspace.revision
            )));
        }

        let database_path = database_path_for(&self.workspaces_directory, workspace_id)?;
        ensure_contained_database_file(&self.workspaces_directory, &database_path)?;
        let staged_path = deletion_staging_path(&database_path)?;
        let legacy_attachment_paths = if self
            .catalog
            .workspace_file_roots
            .contains_key(workspace_id)
        {
            None
        } else {
            let attachment_path = self
                .attachment_storage
                .ensure_workspace(workspace_id)
                .map_err(WorkspaceManagerError::Governance)?;
            let staged_attachment_path = attachment_deletion_staging_path(&attachment_path)
                .map_err(WorkspaceManagerError::Governance)?;
            Some((attachment_path, staged_attachment_path))
        };
        move_database_family(&database_path, &staged_path)?;
        if let Some((attachment_path, staged_attachment_path)) = &legacy_attachment_paths {
            if let Err(error) = move_managed_directory(
                &self.workspaces_directory,
                attachment_path,
                staged_attachment_path,
            ) {
                let _ = move_database_family(&staged_path, &database_path);
                return Err(error);
            }
        }

        let mut next_catalog = self.catalog.clone();
        next_catalog.workspace_ids.retain(|id| id != workspace_id);
        next_catalog.workspace_file_roots.remove(workspace_id);
        if let Err(error) = persist_catalog(&self.catalog_path, &next_catalog) {
            if let Some((attachment_path, staged_attachment_path)) = &legacy_attachment_paths {
                let _ = move_managed_directory(
                    &self.workspaces_directory,
                    staged_attachment_path,
                    attachment_path,
                );
            }
            let _ = move_database_family(&staged_path, &database_path);
            return Err(error);
        }
        self.catalog = next_catalog;
        self.attachment_storage.remove_configured_root(workspace_id);
        #[cfg(test)]
        let cleanup_result = if self.fail_next_delete_cleanup {
            self.fail_next_delete_cleanup = false;
            Err(WorkspaceManagerError::Governance(
                "Injected post-commit cleanup failure.".to_string(),
            ))
        } else {
            remove_database_family(&staged_path).and_then(|_| {
                if let Some((_, staged_attachment_path)) = &legacy_attachment_paths {
                    remove_managed_directory(&self.workspaces_directory, staged_attachment_path)
                } else {
                    Ok(())
                }
            })
        };
        #[cfg(not(test))]
        let cleanup_result = remove_database_family(&staged_path).and_then(|_| {
            if let Some((_, staged_attachment_path)) = &legacy_attachment_paths {
                remove_managed_directory(&self.workspaces_directory, staged_attachment_path)
            } else {
                Ok(())
            }
        });
        let mut warnings = cleanup_result
            .err()
            .map(|error| {
                vec![format!(
                    "Workspace deletion committed, but staged file cleanup could not finish ({error}). Cleanup will be retried at next launch."
                )]
            })
            .unwrap_or_default();
        if preview.workspace.files_directory.is_some() {
            warnings.push(
                "The former user-selected Working Files directory was preserved as a backup."
                    .to_string(),
            );
        }
        self.lifecycle_result_with_warnings(warnings)
    }

    pub fn preview_operation(
        &self,
        operation: &Operation,
    ) -> Result<ImpactPreview, WorkspaceManagerError> {
        if let Operation::RenameWorkspace { name } = operation {
            let name = validate_workspace_name(name)?;
            self.ensure_unique_name(
                &name,
                Some(self.catalog.active_workspace_id.as_str()),
            )?;
        }
        Ok(self.repository.preview_operation(operation)?)
    }

    pub fn commit_operation(
        &mut self,
        operation: Operation,
        expected_revision: i64,
    ) -> Result<OperationResult, WorkspaceManagerError> {
        if let Operation::RenameWorkspace { name } = &operation {
            let name = validate_workspace_name(name)?;
            self.ensure_unique_name(
                &name,
                Some(self.catalog.active_workspace_id.as_str()),
            )?;
        }
        let result = self
            .repository
            .commit_operation(operation, expected_revision)?;
        self.attachment_storage
            .set_workspace_layout(&self.catalog.active_workspace_id, &result.state)
            .map_err(WorkspaceManagerError::Governance)?;
        // Stable identity suffixes let reconciliation find and reorganise
        // files after Template/Instance rename, reparent, or reclassification.
        let _ = self.attachment_storage.reconcile(
            &self.catalog.active_workspace_id,
            &self.repository.list_attachments()?,
            &self.repository.list_inbox_files()?,
        );
        Ok(result)
    }

    pub fn import_attachments_from_paths(
        &mut self,
        instance_id: &str,
        source_paths: Vec<PathBuf>,
        expected_revision: i64,
    ) -> Result<WorkspaceState, WorkspaceManagerError> {
        let workspace_id = self.catalog.active_workspace_id.clone();
        self.require_configured_files_directory(&workspace_id)?;
        // Validate ownership and revision before copying potentially large
        // files, then validate them again inside the metadata transaction.
        self.repository
            .validate_attachment_import(instance_id, expected_revision)?;
        let mut prepared = self
            .attachment_storage
            .prepare_instance_import(&workspace_id, instance_id, &source_paths)
            .map_err(WorkspaceManagerError::Governance)?;
        let inserts = prepared
            .records
            .iter()
            .map(|record| AttachmentInsert {
                id: record.id.clone(),
                original_name: record.original_name.clone(),
                stored_name: record.stored_name.clone(),
                mime_type: record.mime_type.clone(),
                size_bytes: record.size_bytes,
                checksum_sha256: record.checksum_sha256.clone(),
            })
            .collect::<Vec<_>>();
        if let Err(error) = self.attachment_storage.publish_import(&mut prepared) {
            self.attachment_storage.rollback_import(&mut prepared);
            return Err(WorkspaceManagerError::Governance(error));
        }
        match self
            .repository
            .insert_attachments(instance_id, &inserts, expected_revision)
        {
            Ok(state) => {
                // An empty staging directory is harmless and startup removes it
                // if cleanup is interrupted after the committed metadata write.
                let _ = self.attachment_storage.finish_import(&mut prepared);
                Ok(state)
            }
            Err(error) => {
                self.attachment_storage.rollback_import(&mut prepared);
                Err(error.into())
            }
        }
    }

    pub fn import_inbox_files_from_paths(
        &mut self,
        source_paths:Vec<PathBuf>,
        expected_workspace_id:&str,
        expected_revision:i64,
    )->Result<WorkspaceState,WorkspaceManagerError>{
        self.require_configured_files_directory(expected_workspace_id)?;
        self.repository
            .validate_inbox_import(expected_workspace_id,expected_revision)?;
        let mut prepared=self.attachment_storage
            .prepare_inbox_import(expected_workspace_id,&source_paths)
            .map_err(WorkspaceManagerError::Governance)?;
        let inserts=prepared.records.iter().map(|record|AttachmentInsert{
            id:record.id.clone(),
            original_name:record.original_name.clone(),
            stored_name:record.stored_name.clone(),
            mime_type:record.mime_type.clone(),
            size_bytes:record.size_bytes,
            checksum_sha256:record.checksum_sha256.clone(),
        }).collect::<Vec<_>>();
        if let Err(error)=self.attachment_storage.publish_import(&mut prepared){
            self.attachment_storage.rollback_import(&mut prepared);
            return Err(WorkspaceManagerError::Governance(error));
        }
        match self.repository.insert_inbox_files(
            &inserts,expected_workspace_id,expected_revision
        ){
            Ok(state)=>{
                let _=self.attachment_storage.finish_import(&mut prepared);
                Ok(state)
            }
            Err(error)=>{
                self.attachment_storage.rollback_import(&mut prepared);
                Err(error.into())
            }
        }
    }

    pub fn attach_inbox_file(
        &mut self,file_id:&str,instance_id:&str,expected_workspace_id:&str,expected_revision:i64
    )->Result<WorkspaceState,WorkspaceManagerError>{
        self.attach_inbox_files(
            vec![file_id.to_string()],instance_id,expected_workspace_id,expected_revision
        )
    }

    pub fn attach_inbox_files(
        &mut self,file_ids:Vec<String>,instance_id:&str,
        expected_workspace_id:&str,expected_revision:i64
    )->Result<WorkspaceState,WorkspaceManagerError>{
        // Validate the entire ordered selection and its proposed owner before
        // any managed byte moves. Repository validation is repeated inside the
        // one SQLite ownership transaction.
        let records=self.repository.validate_inbox_file_claims(
            &file_ids,expected_workspace_id,expected_revision
        )?;
        // Resolve the proposed owner before moving managed bytes. The metadata
        // transaction repeats this check, preserving the same fail-closed
        // contract on both sides of the filesystem/SQLite boundary.
        self.repository
            .validate_attachment_import(instance_id,expected_revision)?;
        self.attachment_storage.claim_inbox_files_for_instance(
            expected_workspace_id,instance_id,&records
        )
            .map_err(WorkspaceManagerError::Governance)?;
        match self.repository.attach_inbox_files(
            &file_ids,instance_id,expected_workspace_id,expected_revision
        ){
            Ok(state)=>Ok(state),
            Err(error)=>{
                if let Err(rollback)=self.attachment_storage
                    .rollback_inbox_claim_batch_for_instance(
                        expected_workspace_id,instance_id,&records
                    )
                {
                    return Err(WorkspaceManagerError::Governance(format!(
                        "{error} The Inbox batch rollback also failed: {rollback}"
                    )));
                }
                Err(error.into())
            }
        }
    }

    pub fn archive_inbox_file(
        &mut self,file_id:&str,expected_workspace_id:&str,expected_revision:i64
    )->Result<WorkspaceState,WorkspaceManagerError>{
        self.change_inbox_file_status(
            file_id,"inbox","archived",expected_workspace_id,expected_revision
        )
    }

    pub fn restore_inbox_file(
        &mut self,file_id:&str,expected_workspace_id:&str,expected_revision:i64
    )->Result<WorkspaceState,WorkspaceManagerError>{
        self.change_inbox_file_status(
            file_id,"archived","inbox",expected_workspace_id,expected_revision
        )
    }

    pub fn permanently_delete_inbox_file(
        &mut self,file_id:&str,expected_workspace_id:&str,expected_revision:i64
    )->Result<WorkspaceState,WorkspaceManagerError>{
        let record=self.repository.validate_inbox_file_transition(
            file_id,"archived",expected_workspace_id,expected_revision
        )?;
        let staged=self.attachment_storage
            .stage_inbox_permanent_delete(expected_workspace_id,&record)
            .map_err(WorkspaceManagerError::Governance)?;
        match self.repository.delete_archived_inbox_file(
            file_id,expected_workspace_id,expected_revision
        ){
            Ok(state)=>{
                let _=self.attachment_storage.finish_permanent_delete(&staged);
                Ok(state)
            }
            Err(error)=>{
                if let Err(rollback)=self.attachment_storage.rollback_inbox_permanent_delete(
                    expected_workspace_id,&record,&staged
                ){
                    return Err(WorkspaceManagerError::Governance(format!(
                        "{error} The Inbox deletion rollback also failed: {rollback}"
                    )));
                }
                Err(error.into())
            }
        }
    }

    pub fn inbox_file_path(
        &self,file_id:&str,expected_workspace_id:&str
    )->Result<PathBuf,WorkspaceManagerError>{
        self.require_active_workspace_id(expected_workspace_id)?;
        let record=self.repository.get_inbox_file(file_id)?;
        self.attachment_storage.inbox_file_path(expected_workspace_id,&record)
            .map_err(WorkspaceManagerError::Governance)
    }

    pub fn workspace_files_path(
        &self,expected_workspace_id:&str
    )->Result<PathBuf,WorkspaceManagerError>{
        self.require_active_workspace_id(expected_workspace_id)?;
        self.attachment_storage.ensure_workspace(expected_workspace_id)
            .map_err(WorkspaceManagerError::Governance)
    }

    pub fn open_workspace_files(
        &self,expected_workspace_id:&str
    )->Result<(),WorkspaceManagerError>{
        let path=self.workspace_files_path(expected_workspace_id)?;
        open_managed_directory(&path).map_err(WorkspaceManagerError::Governance)
    }

    pub fn open_inbox_file(
        &self,file_id:&str,expected_workspace_id:&str
    )->Result<(),WorkspaceManagerError>{
        let path=self.inbox_file_path(file_id,expected_workspace_id)?;
        open_managed_file(&path).map_err(WorkspaceManagerError::Governance)
    }

    pub fn reveal_inbox_file(
        &self,file_id:&str,expected_workspace_id:&str
    )->Result<(),WorkspaceManagerError>{
        let path=self.inbox_file_path(file_id,expected_workspace_id)?;
        reveal_managed_file(&path).map_err(WorkspaceManagerError::Governance)
    }

    fn change_inbox_file_status(
        &mut self,file_id:&str,expected_status:&str,next_status:&str,
        expected_workspace_id:&str,expected_revision:i64,
    )->Result<WorkspaceState,WorkspaceManagerError>{
        let record=self.repository.validate_inbox_file_transition(
            file_id,expected_status,expected_workspace_id,expected_revision
        )?;
        if next_status=="archived"{
            self.attachment_storage.move_inbox_to_archive(expected_workspace_id,&record)
                .map_err(WorkspaceManagerError::Governance)?;
        }else{
            self.attachment_storage.restore_inbox_from_archive(expected_workspace_id,&record)
                .map_err(WorkspaceManagerError::Governance)?;
        }
        match self.repository.set_inbox_file_status(
            file_id,next_status,expected_workspace_id,expected_revision
        ){
            Ok(state)=>Ok(state),
            Err(error)=>{
                if let Err(rollback)=self.attachment_storage.rollback_inbox_state_move(
                    expected_workspace_id,&record,next_status
                ){
                    return Err(WorkspaceManagerError::Governance(format!(
                        "{error} The Inbox state rollback also failed: {rollback}"
                    )));
                }
                Err(error.into())
            }
        }
    }

    pub fn reorder_attachments(
        &mut self,
        instance_id: &str,
        attachment_ids: Vec<String>,
        status: &str,
        expected_revision: i64,
    ) -> Result<WorkspaceState, WorkspaceManagerError> {
        Ok(self.repository.reorder_attachments(
            instance_id,
            &attachment_ids,
            status,
            expected_revision,
        )?)
    }

    pub fn archive_attachment(
        &mut self,
        attachment_id: &str,
        expected_revision: i64,
    ) -> Result<WorkspaceState, WorkspaceManagerError> {
        self.change_attachment_status(attachment_id, "active", "archived", expected_revision)
    }

    pub fn restore_attachment(
        &mut self,
        attachment_id: &str,
        expected_revision: i64,
    ) -> Result<WorkspaceState, WorkspaceManagerError> {
        self.change_attachment_status(attachment_id, "archived", "active", expected_revision)
    }

    pub fn permanently_delete_attachment(
        &mut self,
        attachment_id: &str,
        expected_revision: i64,
    ) -> Result<WorkspaceState, WorkspaceManagerError> {
        let workspace_id = self.catalog.active_workspace_id.clone();
        let record = self.repository.get_attachment(attachment_id)?;
        let staged = self
            .attachment_storage
            .stage_permanent_delete(&workspace_id, &record)
            .map_err(WorkspaceManagerError::Governance)?;
        match self
            .repository
            .delete_archived_attachment(attachment_id, expected_revision)
        {
            Ok(state) => {
                // The database is authoritative after commit. A failed physical
                // cleanup leaves the file in .deleting for startup reconciliation.
                let _ = self.attachment_storage.finish_permanent_delete(&staged);
                Ok(state)
            }
            Err(error) => {
                self.attachment_storage.rollback_permanent_delete(
                    &workspace_id,
                    &record,
                    &staged,
                );
                Err(error.into())
            }
        }
    }

    pub fn attachment_file_path(
        &self,
        attachment_id: &str,
    ) -> Result<PathBuf, WorkspaceManagerError> {
        let record = self.repository.get_attachment(attachment_id)?;
        self.attachment_storage
            .file_path(&self.catalog.active_workspace_id, &record)
            .map_err(WorkspaceManagerError::Governance)
    }

    pub fn open_attachment(&self, attachment_id: &str) -> Result<(), WorkspaceManagerError> {
        let path = self.attachment_file_path(attachment_id)?;
        open_managed_file(&path).map_err(WorkspaceManagerError::Governance)
    }

    pub fn reveal_attachment(&self, attachment_id: &str) -> Result<(), WorkspaceManagerError> {
        let path = self.attachment_file_path(attachment_id)?;
        reveal_managed_file(&path).map_err(WorkspaceManagerError::Governance)
    }

    fn change_attachment_status(
        &mut self,
        attachment_id: &str,
        expected_status: &str,
        next_status: &str,
        expected_revision: i64,
    ) -> Result<WorkspaceState, WorkspaceManagerError> {
        let workspace_id = self.catalog.active_workspace_id.clone();
        let record = self.repository.get_attachment(attachment_id)?;
        if record.status != expected_status {
            return Err(WorkspaceManagerError::Governance(format!(
                "Attachment must be {expected_status} before this operation."
            )));
        }
        if next_status == "archived" {
            self.attachment_storage
                .move_to_archive(&workspace_id, &record)
                .map_err(WorkspaceManagerError::Governance)?;
        } else {
            self.attachment_storage
                .restore_from_archive(&workspace_id, &record)
                .map_err(WorkspaceManagerError::Governance)?;
        }
        match self.repository.set_attachment_status(
            attachment_id,
            next_status,
            expected_revision,
        ) {
            Ok(state) => Ok(state),
            Err(error) => {
                self.attachment_storage
                    .rollback_state_move(&workspace_id, &record, next_status);
                Err(error.into())
            }
        }
    }

    pub fn integrity_audit(&self) -> Result<AuditReport, WorkspaceManagerError> {
        let mut report = self.repository.integrity_audit()?;
        let attachments = self.repository.list_attachments()?;
        let inbox_files = self.repository.list_inbox_files()?;
        let failures = self
            .attachment_storage
            .deep_audit(&self.catalog.active_workspace_id, &attachments, &inbox_files)
            .map_err(WorkspaceManagerError::Governance)?;
        report.checks.push(AuditCheck {
            name: "Attachment files and checksums".to_string(),
            valid: failures.is_empty(),
            detail: if failures.is_empty() {
                format!(
                    "{} owned attachment(s) and {} Inbox file(s) verified",
                    attachments.len(),inbox_files.len()
                )
            } else {
                failures.join("; ")
            },
        });
        report.valid = report.checks.iter().all(|check| check.valid);
        Ok(report)
    }

    pub fn export_workspace_json(&self) -> Result<String, WorkspaceManagerError> {
        Ok(self.repository.export_workspace_json()?)
    }

    fn lifecycle_result(&self) -> Result<WorkspaceLifecycleResult, WorkspaceManagerError> {
        self.lifecycle_result_with_warnings(Vec::new())
    }

    fn lifecycle_result_with_warnings(
        &self,
        warnings: Vec<String>,
    ) -> Result<WorkspaceLifecycleResult, WorkspaceManagerError> {
        Ok(WorkspaceLifecycleResult {
            catalog: self.list_workspaces()?,
            state: self.get_workspace_state()?,
            warnings,
        })
    }

    fn descriptor(
        &self,
        workspace_id: &str,
    ) -> Result<WorkspaceDescriptor, WorkspaceManagerError> {
        let state = if workspace_id == self.catalog.active_workspace_id {
            self.repository.get_workspace_state()?
        } else {
            let path = database_path_for(&self.workspaces_directory, workspace_id)?;
            ensure_contained_database_file(&self.workspaces_directory, &path)?;
            let repository = Repository::open(path)?;
            repository.get_workspace_state()?
        };
        if state.workspace.id != workspace_id {
            return Err(WorkspaceManagerError::Governance(format!(
                "Workspace file identity mismatch for {workspace_id}."
            )));
        }
        let files_directory = self
            .catalog
            .workspace_file_roots
            .get(workspace_id)
            .map(|path| {
                path.to_str()
                    .map(str::to_string)
                    .ok_or_else(|| WorkspaceManagerError::Governance(
                        "The configured Working Files directory cannot be represented safely in the interface."
                            .to_string(),
                    ))
            })
            .transpose()?;
        Ok(WorkspaceDescriptor {
            id: state.workspace.id,
            name: state.workspace.name,
            active: workspace_id == self.catalog.active_workspace_id,
            revision: state.workspace.revision,
            summary: state.summary,
            created_at: state.workspace.created_at,
            updated_at: state.workspace.updated_at,
            files_directory,
        })
    }

    fn require_catalog_workspace(&self, workspace_id: &str) -> Result<(), WorkspaceManagerError> {
        validate_workspace_id(workspace_id)?;
        if !self.catalog.workspace_ids.iter().any(|id| id == workspace_id) {
            return Err(WorkspaceManagerError::Governance(format!(
                "Workspace {workspace_id} is not registered in this application."
            )));
        }
        Ok(())
    }

    fn require_active_workspace_id(&self,workspace_id:&str)->Result<(),WorkspaceManagerError>{
        self.require_catalog_workspace(workspace_id)?;
        if self.catalog.active_workspace_id!=workspace_id{
            return Err(WorkspaceManagerError::Governance(
                "The requested workspace is no longer active. No file path was disclosed.".to_string()
            ));
        }
        Ok(())
    }

    pub fn require_configured_files_directory(
        &self,
        workspace_id: &str,
    ) -> Result<(), WorkspaceManagerError> {
        self.require_active_workspace_id(workspace_id)?;
        if !self.catalog.workspace_file_roots.contains_key(workspace_id) {
            return Err(WorkspaceManagerError::Governance(
                "Choose a Working Files directory for this workspace before importing files."
                    .to_string(),
            ));
        }
        Ok(())
    }

    fn ensure_unique_name(
        &self,
        name: &str,
        excluded_workspace_id: Option<&str>,
    ) -> Result<(), WorkspaceManagerError> {
        let duplicate = self.list_workspaces()?.workspaces.into_iter().any(|workspace| {
            Some(workspace.id.as_str()) != excluded_workspace_id
                && workspace.name.eq_ignore_ascii_case(name)
        });
        if duplicate {
            return Err(WorkspaceManagerError::Governance(format!(
                "A workspace named “{name}” already exists."
            )));
        }
        Ok(())
    }

    fn validate_files_root_candidate(
        &self,
        workspace_id: Option<&str>,
        selected_root: &Path,
    ) -> Result<PathBuf, WorkspaceManagerError> {
        let canonical = fs::canonicalize(selected_root).map_err(|error| {
            WorkspaceManagerError::Governance(format!(
                "The selected Working Files directory is unavailable: {error}"
            ))
        })?;
        if !canonical.is_dir() {
            return Err(WorkspaceManagerError::Governance(
                "The selected Working Files location must be a directory.".to_string(),
            ));
        }
        let app_data = self
            .workspaces_directory
            .parent()
            .ok_or_else(|| WorkspaceManagerError::Governance(
                "Clade application-data storage has no parent directory.".to_string(),
            ))?;
        let managed = fs::canonicalize(app_data)?;
        if canonical.starts_with(&managed) || managed.starts_with(&canonical) {
            return Err(WorkspaceManagerError::Governance(
                "Choose a Working Files directory outside Clade's private application-data storage."
                    .to_string(),
            ));
        }
        for (other_workspace_id, other_root) in &self.catalog.workspace_file_roots {
            if Some(other_workspace_id.as_str()) == workspace_id && other_root == &canonical {
                continue;
            }
            if canonical.starts_with(other_root) || other_root.starts_with(&canonical) {
                return Err(WorkspaceManagerError::Governance(
                    "Working Files directories cannot contain or overlap another workspace's directory."
                        .to_string(),
                ));
            }
        }
        Ok(canonical)
    }

    #[cfg(test)]
    fn active_database_path(&self) -> Result<PathBuf, WorkspaceManagerError> {
        database_path_for(
            &self.workspaces_directory,
            &self.catalog.active_workspace_id,
        )
    }
}

fn validate_workspace_name(name: &str) -> Result<String, WorkspaceManagerError> {
    let name = name.trim();
    if name.is_empty() {
        return Err(WorkspaceManagerError::Governance(
            "Workspace name cannot be blank.".to_string(),
        ));
    }
    if name.chars().count() > 120 {
        return Err(WorkspaceManagerError::Governance(
            "Workspace name cannot exceed 120 characters.".to_string(),
        ));
    }
    if name.chars().any(char::is_control) {
        return Err(WorkspaceManagerError::Governance(
            "Workspace name cannot contain control characters.".to_string(),
        ));
    }
    Ok(name.to_string())
}

fn validate_workspace_id(workspace_id: &str) -> Result<(), WorkspaceManagerError> {
    let Some(token) = workspace_id.strip_prefix("workspace_") else {
        return Err(WorkspaceManagerError::Governance(
            "Workspace identity is malformed.".to_string(),
        ));
    };
    if token.len() != 32 || !token.bytes().all(|byte| byte.is_ascii_hexdigit()) {
        return Err(WorkspaceManagerError::Governance(
            "Workspace identity is malformed.".to_string(),
        ));
    }
    Ok(())
}

fn database_path_for(
    workspaces_directory: &Path,
    workspace_id: &str,
) -> Result<PathBuf, WorkspaceManagerError> {
    validate_workspace_id(workspace_id)?;
    // The display name is never used in this path. Exact ID validation above
    // makes separators and traversal components impossible.
    Ok(workspaces_directory.join(format!("{workspace_id}.sqlite3")))
}

fn ensure_contained_database_file(
    containing_directory: &Path,
    database_path: &Path,
) -> Result<(), WorkspaceManagerError> {
    let canonical_directory = fs::canonicalize(containing_directory)?;
    for (index, candidate) in database_family(database_path).into_iter().enumerate() {
        let metadata = match fs::symlink_metadata(&candidate) {
            Ok(metadata) => metadata,
            Err(error) if error.kind() == std::io::ErrorKind::NotFound && index > 0 => {
                continue;
            }
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
                return Err(WorkspaceManagerError::Governance(
                    "Workspace database file is missing.".to_string(),
                ));
            }
            Err(error) => return Err(error.into()),
        };
        if metadata.file_type().is_symlink() || !metadata.is_file() {
            return Err(WorkspaceManagerError::Governance(
                "Workspace database files must be regular files, never symbolic links."
                    .to_string(),
            ));
        }
        let canonical_candidate = fs::canonicalize(&candidate)?;
        if !canonical_candidate.starts_with(&canonical_directory) {
            return Err(WorkspaceManagerError::Governance(
                "Workspace database files resolve outside their managed directory."
                    .to_string(),
            ));
        }
    }
    Ok(())
}

fn validate_catalog(catalog: &StoredCatalog) -> Result<(), WorkspaceManagerError> {
    if catalog.version != CATALOG_VERSION {
        return Err(WorkspaceManagerError::Governance(format!(
            "Unsupported workspace catalog version {}. Expected {CATALOG_VERSION}.",
            catalog.version
        )));
    }
    if catalog.workspace_ids.is_empty() {
        return Err(WorkspaceManagerError::Governance(
            "Workspace catalog cannot be empty.".to_string(),
        ));
    }
    let mut unique = HashSet::new();
    for workspace_id in &catalog.workspace_ids {
        validate_workspace_id(workspace_id)?;
        if !unique.insert(workspace_id.as_str()) {
            return Err(WorkspaceManagerError::Governance(
                "Workspace catalog contains a duplicate identity.".to_string(),
            ));
        }
    }
    if !unique.contains(catalog.active_workspace_id.as_str()) {
        return Err(WorkspaceManagerError::Governance(
            "Workspace catalog does not contain its active workspace.".to_string(),
        ));
    }
    for (workspace_id, root) in &catalog.workspace_file_roots {
        if !unique.contains(workspace_id.as_str()) {
            return Err(WorkspaceManagerError::Governance(
                "Workspace catalog has a Working Files directory for an unknown workspace."
                    .to_string(),
            ));
        }
        if !root.is_absolute() {
            return Err(WorkspaceManagerError::Governance(
                "Configured Working Files directories must be stored as absolute canonical paths."
                    .to_string(),
            ));
        }
    }
    let roots = catalog.workspace_file_roots.values().collect::<Vec<_>>();
    for (index, root) in roots.iter().enumerate() {
        if roots
            .iter()
            .skip(index + 1)
            .any(|other| root.starts_with(other) || other.starts_with(root))
        {
            return Err(WorkspaceManagerError::Governance(
                "Configured Working Files directories cannot overlap.".to_string(),
            ));
        }
    }
    Ok(())
}

fn validate_catalog_file_root_boundaries(
    workspaces_directory: &Path,
    catalog: &StoredCatalog,
) -> Result<(), WorkspaceManagerError> {
    let app_data = workspaces_directory.parent().ok_or_else(|| {
        WorkspaceManagerError::Governance(
            "Clade application-data storage has no parent directory.".to_string(),
        )
    })?;
    let canonical_app_data = fs::canonicalize(app_data)?;
    if catalog.workspace_file_roots.values().any(|root| {
        root.starts_with(&canonical_app_data) || canonical_app_data.starts_with(root)
    }) {
        return Err(WorkspaceManagerError::Governance(
            "A configured Working Files directory overlaps Clade's private application-data storage."
                .to_string(),
        ));
    }
    Ok(())
}

fn validate_catalog_databases(
    workspaces_directory: &Path,
    catalog: &StoredCatalog,
) -> Result<(), WorkspaceManagerError> {
    for workspace_id in &catalog.workspace_ids {
        let path = database_path_for(workspaces_directory, workspace_id)?;
        if !path.is_file() {
            return Err(WorkspaceManagerError::Governance(format!(
                "Workspace database {workspace_id} is missing. The catalog was not changed."
            )));
        }
        ensure_contained_database_file(workspaces_directory, &path)?;
        let repository = Repository::open(path)?;
        if repository
            .get_workspace_state()?
            .workspace
            .id
            .as_str()
            != workspace_id.as_str()
        {
            return Err(WorkspaceManagerError::Governance(format!(
                "Workspace database identity mismatch for {workspace_id}."
            )));
        }
    }
    Ok(())
}

fn recover_catalog_backup(catalog_path: &Path) -> Result<(), WorkspaceManagerError> {
    let backup = catalog_path.with_extension("json.bak");
    reject_symlink_if_present(catalog_path, "Workspace catalog")?;
    reject_symlink_if_present(&backup, "Workspace catalog backup")?;
    if !catalog_path.exists() && backup.exists() {
        fs::rename(backup, catalog_path)?;
    }
    Ok(())
}

fn persist_catalog(
    catalog_path: &Path,
    catalog: &StoredCatalog,
) -> Result<(), WorkspaceManagerError> {
    validate_catalog(catalog)?;
    let temporary = catalog_path.with_extension("json.tmp");
    let backup = catalog_path.with_extension("json.bak");
    reject_symlink_if_present(catalog_path, "Workspace catalog")?;
    reject_symlink_if_present(&temporary, "Workspace catalog temporary file")?;
    reject_symlink_if_present(&backup, "Workspace catalog backup")?;
    if temporary.exists() {
        fs::remove_file(&temporary)?;
    }
    let bytes = serde_json::to_vec_pretty(catalog)?;
    let mut file = File::create(&temporary)?;
    file.write_all(&bytes)?;
    file.sync_all()?;
    drop(file);

    if backup.exists() {
        fs::remove_file(&backup)?;
    }
    if catalog_path.exists() {
        fs::rename(catalog_path, &backup)?;
    }
    if let Err(error) = fs::rename(&temporary, catalog_path) {
        if backup.exists() {
            let _ = fs::rename(&backup, catalog_path);
        }
        return Err(error.into());
    }
    if backup.exists() {
        let _ = fs::remove_file(backup);
    }
    Ok(())
}

fn reject_symlink_if_present(
    path: &Path,
    label: &str,
) -> Result<(), WorkspaceManagerError> {
    match fs::symlink_metadata(path) {
        Ok(metadata) if metadata.file_type().is_symlink() => {
            Err(WorkspaceManagerError::Governance(format!(
                "{label} cannot be a symbolic link."
            )))
        }
        Ok(_) => Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(error.into()),
    }
}

fn recover_workspace_ids(
    workspaces_directory: &Path,
) -> Result<Vec<String>, WorkspaceManagerError> {
    let mut recovered = Vec::new();
    for entry in fs::read_dir(workspaces_directory)? {
        let path = entry?.path();
        if path.extension().and_then(|value| value.to_str()) != Some("sqlite3") {
            continue;
        }
        let Some(workspace_id) = path.file_stem().and_then(|value| value.to_str()) else {
            continue;
        };
        if validate_workspace_id(workspace_id).is_err() {
            continue;
        }
        ensure_contained_database_file(workspaces_directory, &path)?;
        let repository = Repository::open(path.clone())?;
        if repository.get_workspace_state()?.workspace.id == workspace_id {
            recovered.push(workspace_id.to_string());
        }
    }
    recovered.sort();
    recovered.dedup();
    Ok(recovered)
}

fn recover_unindexed_catalog_entries(
    workspaces_directory: &Path,
    catalog: &mut StoredCatalog,
) -> Result<bool, WorkspaceManagerError> {
    let mut changed = false;
    for workspace_id in recover_workspace_ids(workspaces_directory)? {
        if !catalog.workspace_ids.iter().any(|known| known == &workspace_id) {
            // Creation writes and validates the independent database before
            // catalog publication. If the process stops at that boundary,
            // preserving the valid stable-ID database as an inactive entry is
            // safer than leaking or deleting it.
            catalog.workspace_ids.push(workspace_id);
            changed = true;
        }
    }
    Ok(changed)
}

fn recover_missing_legacy_catalog_entry(
    app_data_directory: &Path,
    workspaces_directory: &Path,
    catalog: &StoredCatalog,
) -> Result<(), WorkspaceManagerError> {
    let missing_ids: HashSet<_> = catalog
        .workspace_ids
        .iter()
        .filter(|workspace_id| {
            database_path_for(workspaces_directory, workspace_id)
                .map(|path| !path.exists())
                .unwrap_or(false)
        })
        .cloned()
        .collect();
    if missing_ids.is_empty() {
        return Ok(());
    }
    let legacy_path = app_data_directory.join(LEGACY_V3_DATABASE);
    reject_symlink_if_present(&legacy_path, "Legacy v3 workspace database")?;
    if !legacy_path.exists() {
        return Ok(());
    }
    let copied_id = copy_legacy_workspace(&legacy_path, workspaces_directory)?;
    // If this was the missing catalog entry, copy_legacy_workspace has now
    // restored it. If it was not, validation below will still report the
    // unrelated missing database without mutating the rollback source.
    let _restored_catalog_entry = missing_ids.contains(&copied_id);
    Ok(())
}

fn staged_workspace_ids(
    workspaces_directory: &Path,
) -> Result<Vec<String>, WorkspaceManagerError> {
    let mut workspace_ids = HashSet::new();
    for entry in fs::read_dir(workspaces_directory)? {
        let path = entry?.path();
        let Some(file_name) = path.file_name().and_then(|value| value.to_str()) else {
            continue;
        };
        let parsed = file_name
            .split_once(".sqlite3.deleting")
            .filter(|(_, remainder)| matches!(*remainder, "" | "-wal" | "-shm"))
            .map(|(workspace_id, _)| workspace_id)
            .or_else(|| file_name.strip_suffix(".attachments.deleting"));
        let Some(workspace_id) = parsed else { continue };
        if validate_workspace_id(workspace_id).is_ok() {
            workspace_ids.insert(workspace_id.to_string());
        }
    }
    let mut workspace_ids: Vec<_> = workspace_ids.into_iter().collect();
    workspace_ids.sort();
    Ok(workspace_ids)
}

fn restore_unindexed_staging(
    workspaces_directory: &Path,
) -> Result<(), WorkspaceManagerError> {
    for workspace_id in staged_workspace_ids(workspaces_directory)? {
        let database_path = database_path_for(workspaces_directory, &workspace_id)?;
        let staged_path = deletion_staging_path(&database_path)?;
        let attachment_path = attachment_directory_for(workspaces_directory, &workspace_id)
            .map_err(WorkspaceManagerError::Governance)?;
        let staged_attachments = attachment_deletion_staging_path(&attachment_path)
            .map_err(WorkspaceManagerError::Governance)?;
        if staged_path.exists() {
            if database_path.exists() {
                return Err(WorkspaceManagerError::Governance(format!(
                    "Both live and staged database files exist for {workspace_id}; neither was changed."
                )));
            }
            move_database_family(&staged_path, &database_path)?;
        }
        if staged_attachments.exists() {
            if attachment_path.exists() {
                return Err(WorkspaceManagerError::Governance(format!(
                    "Both live and staged attachment directories exist for {workspace_id}; neither was changed."
                )));
            }
            move_managed_directory(workspaces_directory, &staged_attachments, &attachment_path)?;
        }
    }
    Ok(())
}

fn reconcile_deletion_staging(
    workspaces_directory: &Path,
    catalog: &StoredCatalog,
) -> Result<(), WorkspaceManagerError> {
    for workspace_id in staged_workspace_ids(workspaces_directory)? {
        let database_path = database_path_for(workspaces_directory, &workspace_id)?;
        let staged_path = deletion_staging_path(&database_path)?;
        let attachment_path = attachment_directory_for(workspaces_directory, &workspace_id)
            .map_err(WorkspaceManagerError::Governance)?;
        let staged_attachments = attachment_deletion_staging_path(&attachment_path)
            .map_err(WorkspaceManagerError::Governance)?;
        if catalog.workspace_ids.iter().any(|id| id == &workspace_id) {
            // The catalog still references this ID, so deletion was never
            // committed. Restore the complete staged family; never discard it.
            if staged_path.exists() {
                if database_path.exists() {
                    return Err(WorkspaceManagerError::Governance(format!(
                        "Both live and staged database files exist for {workspace_id}; neither was changed."
                    )));
                }
                move_database_family(&staged_path, &database_path)?;
            }
            if staged_attachments.exists() {
                if attachment_path.exists() {
                    return Err(WorkspaceManagerError::Governance(format!(
                        "Both live and staged attachment directories exist for {workspace_id}; neither was changed."
                    )));
                }
                move_managed_directory(workspaces_directory, &staged_attachments, &attachment_path)?;
            }
        } else {
            // The catalog no longer references the ID, proving the confirmed
            // deletion committed before a crash interrupted file cleanup.
            remove_database_family(&staged_path)?;
            remove_managed_directory(workspaces_directory, &staged_attachments)?;
        }
    }
    Ok(())
}

fn create_blank_database(
    workspaces_directory: &Path,
    name: &str,
) -> Result<(Repository, String), WorkspaceManagerError> {
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|_| {
            WorkspaceManagerError::Governance(
                "System clock cannot generate a temporary workspace path.".to_string(),
            )
        })?
        .as_nanos();
    let temporary = workspaces_directory.join(format!(
        ".workspace-creating-{}-{stamp}.sqlite3",
        std::process::id()
    ));
    let repository = match Repository::create_blank(temporary.clone(), name) {
        Ok(repository) => repository,
        Err(error) => {
            let _ = remove_database_family(&temporary);
            return Err(error.into());
        }
    };
    let state = match repository.get_workspace_state() {
        Ok(state) => state,
        Err(error) => {
            drop(repository);
            let _ = remove_database_family(&temporary);
            return Err(error.into());
        }
    };
    let workspace_id = state.workspace.id;
    if let Err(error) = validate_workspace_id(&workspace_id) {
        drop(repository);
        let _ = remove_database_family(&temporary);
        return Err(error);
    }
    let final_path = match database_path_for(workspaces_directory, &workspace_id) {
        Ok(path) => path,
        Err(error) => {
            drop(repository);
            let _ = remove_database_family(&temporary);
            return Err(error);
        }
    };
    drop(repository);
    if final_path.exists() {
        remove_database_family(&temporary)?;
        return Err(WorkspaceManagerError::Governance(
            "Generated workspace identity already exists. No workspace was created.".to_string(),
        ));
    }
    if let Err(error) = move_database_family(&temporary, &final_path) {
        let _ = remove_database_family(&temporary);
        return Err(error);
    }
    match Repository::open(final_path.clone()) {
        Ok(repository) => Ok((repository, workspace_id)),
        Err(error) => {
            let _ = remove_database_family(&final_path);
            Err(error.into())
        }
    }
}

fn copy_legacy_workspace(
    legacy_path: &Path,
    workspaces_directory: &Path,
) -> Result<String, WorkspaceManagerError> {
    let app_data_directory = workspaces_directory.parent().ok_or_else(|| {
        WorkspaceManagerError::Governance(
            "Managed workspaces directory has no application-data parent.".to_string(),
        )
    })?;
    ensure_contained_database_file(app_data_directory, legacy_path)?;
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|_| {
            WorkspaceManagerError::Governance(
                "System clock cannot generate a temporary legacy-copy path."
                    .to_string(),
            )
        })?
        .as_nanos();
    let copying_path = workspaces_directory.join(format!(
        ".legacy-v3-{}-{stamp}.sqlite3.copying",
        std::process::id()
    ));
    remove_database_family(&copying_path)?;
    // Copy the closed source family strictly as bytes. Repository::open is
    // intentionally called only on this managed staging copy, so migrations,
    // journal-mode PRAGMAs, and checkpoints can never touch the root backup.
    copy_database_family(legacy_path, &copying_path)?;
    let managed_copy = match Repository::open(copying_path.clone()) {
        Ok(repository) => repository,
        Err(error) => {
            let _ = remove_database_family(&copying_path);
            return Err(error.into());
        }
    };
    let copied_state = match managed_copy.get_workspace_state() {
        Ok(state) => state,
        Err(error) => {
            drop(managed_copy);
            let _ = remove_database_family(&copying_path);
            return Err(error.into());
        }
    };
    let workspace_id = copied_state.workspace.id;
    if let Err(error) = validate_workspace_id(&workspace_id) {
        drop(managed_copy);
        let _ = remove_database_family(&copying_path);
        return Err(error);
    }
    if let Err(error) = managed_copy.checkpoint_for_copy() {
        drop(managed_copy);
        let _ = remove_database_family(&copying_path);
        return Err(error.into());
    }
    drop(managed_copy);

    let destination = database_path_for(workspaces_directory, &workspace_id)?;
    if destination.exists() {
        if let Err(error) = ensure_contained_database_file(workspaces_directory, &destination) {
            let _ = remove_database_family(&copying_path);
            return Err(error);
        }
        let existing = match Repository::open(destination) {
            Ok(repository) => repository,
            Err(error) => {
                let _ = remove_database_family(&copying_path);
                return Err(error.into());
            }
        };
        let existing_state = match existing.get_workspace_state() {
            Ok(state) => state,
            Err(error) => {
                drop(existing);
                let _ = remove_database_family(&copying_path);
                return Err(error.into());
            }
        };
        if existing_state.workspace.id != workspace_id {
            drop(existing);
            let _ = remove_database_family(&copying_path);
            return Err(WorkspaceManagerError::Governance(format!(
                "Managed workspace identity mismatch for legacy workspace {workspace_id}."
            )));
        }
        drop(existing);
        remove_database_family(&copying_path)?;
        return Ok(workspace_id);
    }

    // A missing main file makes same-name WAL/SHM remnants unusable. The
    // byte-preserved legacy family is the authoritative recovery source.
    remove_database_family(&destination)?;
    if let Err(error) = move_database_family(&copying_path, &destination) {
        let _ = remove_database_family(&copying_path);
        return Err(error);
    }
    let installed = match Repository::open(destination.clone()) {
        Ok(repository) => repository,
        Err(error) => {
            let _ = remove_database_family(&destination);
            return Err(error.into());
        }
    };
    let installed_state = match installed.get_workspace_state() {
        Ok(state) => state,
        Err(error) => {
            drop(installed);
            let _ = remove_database_family(&destination);
            return Err(error.into());
        }
    };
    if installed_state.workspace.id != workspace_id {
        drop(installed);
        let _ = remove_database_family(&destination);
        return Err(WorkspaceManagerError::Governance(
            "Installed legacy workspace failed its stable identity check; the root backup remains unchanged."
                .to_string(),
        ));
    }
    Ok(workspace_id)
}

fn database_family(path: &Path) -> Vec<PathBuf> {
    let mut wal = path.as_os_str().to_os_string();
    wal.push("-wal");
    let mut shm = path.as_os_str().to_os_string();
    shm.push("-shm");
    vec![path.to_path_buf(), PathBuf::from(wal), PathBuf::from(shm)]
}

fn reject_database_family_symlinks(path: &Path) -> Result<(), WorkspaceManagerError> {
    for candidate in database_family(path) {
        reject_symlink_if_present(&candidate, "Workspace database file")?;
    }
    Ok(())
}

fn move_database_family(source: &Path, destination: &Path) -> Result<(), WorkspaceManagerError> {
    reject_database_family_symlinks(source)?;
    reject_database_family_symlinks(destination)?;
    if !source.is_file() {
        return Err(WorkspaceManagerError::Governance(
            "Workspace database file is missing or incomplete.".to_string(),
        ));
    }
    let source_family = database_family(source);
    let destination_family = database_family(destination);
    let pairs: Vec<_> = source_family
        .into_iter()
        .zip(destination_family)
        .filter(|(source, _)| source.exists())
        .collect();
    if pairs.is_empty() {
        return Err(WorkspaceManagerError::Governance(
            "Workspace database file is missing.".to_string(),
        ));
    }
    if pairs.iter().any(|(_, destination)| destination.exists()) {
        return Err(WorkspaceManagerError::Governance(
            "Workspace destination is already occupied.".to_string(),
        ));
    }

    let mut moved: Vec<(PathBuf, PathBuf)> = Vec::new();
    for (source, destination) in pairs {
        if let Err(error) = fs::rename(&source, &destination) {
            for (original, staged) in moved.into_iter().rev() {
                let _ = fs::rename(staged, original);
            }
            return Err(error.into());
        }
        moved.push((source, destination));
    }
    Ok(())
}

fn copy_database_family(source: &Path, destination: &Path) -> Result<(), WorkspaceManagerError> {
    reject_database_family_symlinks(source)?;
    reject_database_family_symlinks(destination)?;
    if !source.is_file() {
        return Err(WorkspaceManagerError::Governance(
            "Legacy workspace database file is missing or incomplete.".to_string(),
        ));
    }
    let source_family = database_family(source);
    let destination_family = database_family(destination);
    let pairs: Vec<_> = source_family
        .into_iter()
        .zip(destination_family)
        .filter(|(source, _)| source.exists())
        .collect();
    if pairs.is_empty() {
        return Err(WorkspaceManagerError::Governance(
            "Legacy workspace database file is missing.".to_string(),
        ));
    }
    if pairs.iter().any(|(_, destination)| destination.exists()) {
        return Err(WorkspaceManagerError::Governance(
            "Workspace copy destination is already occupied.".to_string(),
        ));
    }

    let mut copied = Vec::new();
    for (source, destination) in pairs {
        if let Err(error) = fs::copy(&source, &destination) {
            for candidate in copied {
                let _ = fs::remove_file(candidate);
            }
            return Err(error.into());
        }
        copied.push(destination);
    }
    Ok(())
}

fn remove_database_family(path: &Path) -> Result<(), WorkspaceManagerError> {
    for candidate in database_family(path) {
        match fs::symlink_metadata(&candidate) {
            Ok(_) => fs::remove_file(candidate)?,
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
            Err(error) => return Err(error.into()),
        }
    }
    Ok(())
}

fn deletion_staging_path(database_path: &Path) -> Result<PathBuf, WorkspaceManagerError> {
    let Some(file_name) = database_path.file_name() else {
        return Err(WorkspaceManagerError::Governance(
            "Workspace database path has no filename.".to_string(),
        ));
    };
    let mut staged_name = file_name.to_os_string();
    staged_name.push(".deleting");
    Ok(database_path.with_file_name(staged_name))
}

fn move_managed_directory(
    workspaces_directory: &Path,
    source: &Path,
    destination: &Path,
) -> Result<(), WorkspaceManagerError> {
    reject_symlink_if_present(source, "Workspace attachment directory")?;
    reject_symlink_if_present(destination, "Workspace attachment staging directory")?;
    if !source.is_dir() {
        return Err(WorkspaceManagerError::Governance(
            "Workspace attachment directory is missing.".to_string(),
        ));
    }
    if destination.exists() {
        return Err(WorkspaceManagerError::Governance(
            "Workspace attachment destination is already occupied.".to_string(),
        ));
    }
    let canonical_root = fs::canonicalize(workspaces_directory)?;
    let canonical_source = fs::canonicalize(source)?;
    if !canonical_source.starts_with(&canonical_root) || destination.parent() != Some(workspaces_directory) {
        return Err(WorkspaceManagerError::Governance(
            "Workspace attachment path resolves outside managed storage.".to_string(),
        ));
    }
    fs::rename(source, destination)?;
    Ok(())
}

fn remove_managed_directory(
    workspaces_directory: &Path,
    path: &Path,
) -> Result<(), WorkspaceManagerError> {
    if !path.exists() { return Ok(()); }
    reject_symlink_if_present(path, "Workspace attachment directory")?;
    let canonical_root = fs::canonicalize(workspaces_directory)?;
    let canonical_path = fs::canonicalize(path)?;
    if !canonical_path.starts_with(&canonical_root) || path.parent() != Some(workspaces_directory) {
        return Err(WorkspaceManagerError::Governance(
            "Workspace attachment path resolves outside managed storage.".to_string(),
        ));
    }
    fs::remove_dir_all(path)?;
    Ok(())
}

fn remove_directory_if_present(path: &Path) -> Result<(), WorkspaceManagerError> {
    match fs::symlink_metadata(path) {
        Ok(metadata) if metadata.file_type().is_symlink() => Err(WorkspaceManagerError::Governance(
            "Managed directory cannot be a symbolic link.".to_string(),
        )),
        Ok(metadata) if metadata.is_dir() => {
            fs::remove_dir_all(path)?;
            Ok(())
        }
        Ok(_) => Err(WorkspaceManagerError::Governance(
            "Managed directory path is not a directory.".to_string(),
        )),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(error.into()),
    }
}

#[cfg(target_os = "windows")]
fn open_managed_file(path: &Path) -> Result<(), String> {
    Command::new("explorer.exe")
        .arg(path)
        .spawn()
        .map(|_| ())
        .map_err(|error| format!("Could not open the attachment: {error}"))
}

#[cfg(not(target_os = "windows"))]
fn open_managed_file(path: &Path) -> Result<(), String> {
    Command::new("xdg-open")
        .arg(path)
        .spawn()
        .map(|_| ())
        .map_err(|error| format!("Could not open the attachment: {error}"))
}

#[cfg(target_os = "windows")]
fn reveal_managed_file(path: &Path) -> Result<(), String> {
    let mut command=Command::new("explorer.exe");
    configure_windows_explorer_reveal(&mut command,path);
    command
        .spawn()
        .map(|_| ())
        .map_err(|error| format!("Could not reveal the attachment: {error}"))
}

// Explorer's documented selection syntax treats `/select,` as a switch and
// the target path as a separate argument. Concatenating them forces Rust to
// quote the entire switch when a path contains spaces, which can open an
// Explorer window without selecting anything. Keeping the Path argument
// separate also preserves non-Unicode Windows paths without lossy formatting.
#[cfg(any(target_os = "windows", test))]
fn configure_windows_explorer_reveal(command:&mut Command,path:&Path){
    command.arg("/select,").arg(path);
}

#[cfg(not(target_os = "windows"))]
fn reveal_managed_file(path: &Path) -> Result<(), String> {
    let parent = path.parent().ok_or_else(|| "Attachment has no containing directory.".to_string())?;
    Command::new("xdg-open")
        .arg(parent)
        .spawn()
        .map(|_| ())
        .map_err(|error| format!("Could not reveal the attachment: {error}"))
}

#[cfg(target_os = "windows")]
fn open_managed_directory(path:&Path)->Result<(),String>{
    Command::new("explorer.exe")
        .arg(path)
        .spawn()
        .map(|_|())
        .map_err(|error|format!("Could not open the managed Files directory: {error}"))
}

#[cfg(not(target_os = "windows"))]
fn open_managed_directory(path:&Path)->Result<(),String>{
    Command::new("xdg-open")
        .arg(path)
        .spawn()
        .map(|_|())
        .map_err(|error|format!("Could not open the managed Files directory: {error}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::repository::{Operation, ParentPatch, CURRENT_SCHEMA_VERSION};
    use std::hash::{Hash, Hasher};

    fn temporary_app_data(label: &str) -> PathBuf {
        let stamp = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        std::env::temp_dir().join(format!(
            "mks-workspace-manager-{label}-{}-{stamp}",
            std::process::id()
        ))
    }

    fn create_template(manager: &mut WorkspaceManager, name: &str) -> String {
        let revision = manager.get_workspace_state().unwrap().workspace.revision;
        let result = manager
            .commit_operation(
                Operation::CreateTemplate {
                    name: name.to_string(),
                    definition: String::new(),
                    parent_template_id: None,
                    naming_convention: "unique".to_string(),
                },
                revision,
            )
            .unwrap();
        result
            .state
            .templates
            .into_iter()
            .find(|template| template.name == name)
            .unwrap()
            .id
    }

    fn configure_active_files(
        manager: &mut WorkspaceManager,
        _app_data: &Path,
        label: &str,
    ) -> PathBuf {
        let root = temporary_app_data(label);
        fs::create_dir(&root).unwrap();
        let workspace_id = manager.get_workspace_state().unwrap().workspace.id;
        manager
            .configure_workspace_files_directory(&workspace_id, root.clone())
            .unwrap();
        fs::canonicalize(root).unwrap()
    }

    fn files_with_identity(root: &Path, identity: &str) -> Vec<PathBuf> {
        fn visit(directory: &Path, identity: &str, files: &mut Vec<PathBuf>) {
            for entry in fs::read_dir(directory).unwrap() {
                let entry = entry.unwrap();
                let file_type = entry.file_type().unwrap();
                if file_type.is_dir() {
                    visit(&entry.path(), identity, files);
                } else if file_type.is_file()
                    && entry.file_name().to_string_lossy().contains(identity)
                {
                    files.push(entry.path());
                }
            }
        }

        let mut files = Vec::new();
        visit(root, identity, &mut files);
        files
    }

    #[test]
    fn explorer_reveal_keeps_the_switch_separate_from_paths_with_spaces(){
        let path=PathBuf::from(r"C:\Users\Clade User\AppData\Roaming\Clade\report.pdf");
        let mut command=Command::new("explorer.exe");
        configure_windows_explorer_reveal(&mut command,&path);
        let arguments=command.get_args().collect::<Vec<_>>();
        assert_eq!(arguments.len(),2);
        assert_eq!(arguments[0],std::ffi::OsStr::new("/select,"));
        assert_eq!(arguments[1],path.as_os_str());
    }

    #[test]
    fn managed_files_directory_is_disclosed_only_for_the_active_workspace(){
        let directory=temporary_app_data("managed-files-path");
        let mut manager=WorkspaceManager::open(directory.clone()).unwrap();
        let first_workspace=manager.get_workspace_state().unwrap().workspace.id;
        let first_path=manager.workspace_files_path(&first_workspace).unwrap();
        let expected_directory_name=format!("{first_workspace}.attachments");
        assert_eq!(first_path.parent(),Some(manager.workspaces_directory.as_path()));
        assert_eq!(
            first_path.file_name().and_then(|name|name.to_str()),
            Some(expected_directory_name.as_str())
        );
        assert!(first_path.is_dir());

        let second_workspace=manager.create_workspace("Second Files Workspace")
            .unwrap().state.workspace.id;
        assert!(manager.workspace_files_path(&first_workspace).is_err());
        assert!(manager.workspace_files_path("../../outside").is_err());
        assert!(manager.workspace_files_path(&second_workspace).unwrap().is_dir());
        let _=fs::remove_dir_all(directory);
    }

    fn create_legacy_v1_database(path: &Path) -> String {
        let workspace_id = "workspace_11111111111111111111111111111111".to_string();
        let connection = rusqlite::Connection::open(path).unwrap();
        connection
            .execute_batch(&format!(
                "CREATE TABLE schema_migrations (
                   version INTEGER PRIMARY KEY,
                   name TEXT NOT NULL UNIQUE,
                   applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                 );
                 INSERT INTO schema_migrations(version,name) VALUES(1,'canonical-workspace');
                 CREATE TABLE workspace_meta (
                   singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
                   id TEXT NOT NULL UNIQUE,
                   name TEXT NOT NULL,
                   revision INTEGER NOT NULL DEFAULT 0,
                   created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                   updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                 );
                 INSERT INTO workspace_meta(singleton,id,name) VALUES(1,'{workspace_id}','Legacy v1');
                 CREATE TABLE templates (
                   id TEXT PRIMARY KEY,
                   name TEXT NOT NULL COLLATE NOCASE UNIQUE,
                   definition TEXT NOT NULL DEFAULT '',
                   parent_template_id TEXT REFERENCES templates(id) ON DELETE RESTRICT,
                   naming_convention TEXT,
                   version INTEGER NOT NULL DEFAULT 1,
                   created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                   updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                 );
                 INSERT INTO templates(id,name,definition,parent_template_id,naming_convention)
                 VALUES('template_legacy','Legacy Template','v1 record',NULL,'Unique');
                 CREATE TABLE naming_sequences (
                   root_template_id TEXT PRIMARY KEY REFERENCES templates(id) ON DELETE CASCADE,
                   next_value INTEGER NOT NULL DEFAULT 1
                 );
                 CREATE TABLE fields (
                   id TEXT PRIMARY KEY,
                   name TEXT NOT NULL COLLATE NOCASE UNIQUE,
                   field_type TEXT NOT NULL,
                   role TEXT NOT NULL DEFAULT 'Ordinary Field',
                   definition TEXT NOT NULL DEFAULT '',
                   required INTEGER NOT NULL DEFAULT 0,
                   created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                   updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                 );
                 CREATE TABLE template_fields (
                   template_id TEXT NOT NULL REFERENCES templates(id) ON DELETE CASCADE,
                   field_id TEXT NOT NULL REFERENCES fields(id) ON DELETE CASCADE,
                   position INTEGER NOT NULL,
                   PRIMARY KEY (template_id, field_id)
                 );
                 CREATE TABLE instances (
                   id TEXT PRIMARY KEY,
                   name TEXT NOT NULL COLLATE NOCASE UNIQUE,
                   template_id TEXT NOT NULL REFERENCES templates(id) ON DELETE RESTRICT,
                   notes TEXT NOT NULL DEFAULT '',
                   completed INTEGER NOT NULL DEFAULT 0,
                   created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                   updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                 );
                 CREATE TABLE instance_values (
                   instance_id TEXT NOT NULL REFERENCES instances(id) ON DELETE CASCADE,
                   field_id TEXT NOT NULL REFERENCES fields(id) ON DELETE CASCADE,
                   value_json TEXT NOT NULL,
                   PRIMARY KEY (instance_id, field_id)
                 );
                 CREATE TABLE instance_links (
                   instance_id TEXT NOT NULL REFERENCES instances(id) ON DELETE CASCADE,
                   field_id TEXT NOT NULL REFERENCES fields(id) ON DELETE CASCADE,
                   ordinal INTEGER NOT NULL,
                   target_instance_id TEXT NOT NULL REFERENCES instances(id) ON DELETE RESTRICT,
                   PRIMARY KEY (instance_id, field_id, ordinal),
                   UNIQUE (instance_id, field_id, target_instance_id)
                 );
                 CREATE TABLE audit_log (
                   id INTEGER PRIMARY KEY AUTOINCREMENT,
                   revision INTEGER NOT NULL,
                   operation TEXT NOT NULL,
                   entity_kind TEXT NOT NULL,
                   entity_id TEXT,
                   summary TEXT NOT NULL,
                   payload_json TEXT NOT NULL DEFAULT '{{}}',
                   created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                 );"
            ))
            .unwrap();
        drop(connection);
        workspace_id
    }

    fn family_fingerprint(path: &Path) -> Vec<(String, Vec<u8>, u64, SystemTime)> {
        database_family(path)
            .into_iter()
            .filter(|candidate| candidate.exists())
            .map(|candidate| {
                let bytes = fs::read(&candidate).unwrap();
                let mut hasher = std::collections::hash_map::DefaultHasher::new();
                bytes.hash(&mut hasher);
                let metadata = fs::metadata(&candidate).unwrap();
                (
                    candidate.file_name().unwrap().to_string_lossy().into_owned(),
                    bytes,
                    hasher.finish(),
                    metadata.modified().unwrap(),
                )
            })
            .collect()
    }

    #[test]
    fn first_catalog_workspace_is_blank_and_active_persists() {
        let directory = temporary_app_data("first-run");
        let first_id;
        {
            let mut manager = WorkspaceManager::open(directory.clone()).unwrap();
            let first = manager.get_workspace_state().unwrap();
            first_id = first.workspace.id.clone();
            assert_eq!(
                (
                    first.summary.templates,
                    first.summary.fields,
                    first.summary.instances
                ),
                (0, 0, 0)
            );
            assert!(first.audit_entries.is_empty());
            let second = manager.create_workspace("Second Workspace").unwrap();
            assert_eq!(second.state.workspace.name, "Second Workspace");
            assert_eq!(second.catalog.workspaces.len(), 2);
            assert_ne!(second.state.workspace.id, first_id);
        }
        let reopened = WorkspaceManager::open(directory.clone()).unwrap();
        assert_eq!(reopened.get_workspace_state().unwrap().workspace.name, "Second Workspace");
        assert_eq!(reopened.list_workspaces().unwrap().workspaces.len(), 2);
        let _ = fs::remove_dir_all(directory);
    }

    #[test]
    fn interrupted_create_is_recovered_as_an_inactive_blank_workspace() {
        let directory = temporary_app_data("create-recovery");
        let original_id;
        let recovered_id;
        {
            let manager = WorkspaceManager::open(directory.clone()).unwrap();
            original_id = manager.get_workspace_state().unwrap().workspace.id;
            let (repository, workspace_id) =
                create_blank_database(&manager.workspaces_directory, "Recovered Create")
                    .unwrap();
            recovered_id = workspace_id;
            assert_eq!(repository.get_workspace_state().unwrap().workspace.revision, 0);
            drop(repository);
            // Simulate process termination before catalog publication.
        }

        let reopened = WorkspaceManager::open(directory.clone()).unwrap();
        let catalog = reopened.list_workspaces().unwrap();
        assert_eq!(catalog.active_workspace_id, original_id);
        assert_eq!(catalog.workspaces.len(), 2);
        let recovered = catalog
            .workspaces
            .iter()
            .find(|workspace| workspace.id == recovered_id)
            .unwrap();
        assert!(!recovered.active);
        assert_eq!(
            (
                recovered.summary.templates,
                recovered.summary.fields,
                recovered.summary.instances
            ),
            (0, 0, 0)
        );
        let _ = fs::remove_dir_all(directory);
    }

    #[test]
    fn workspaces_have_separate_databases_domain_records_links_and_audits() {
        let directory = temporary_app_data("isolation");
        let mut manager = WorkspaceManager::open(directory.clone()).unwrap();
        let first_id = manager.get_workspace_state().unwrap().workspace.id;
        let first_template = create_template(&mut manager, "First Only");
        let revision = manager.get_workspace_state().unwrap().workspace.revision;
        let field_result = manager
            .commit_operation(
                Operation::CreateField {
                    name: "First Workspace Link".to_string(),
                    field_type: "link".to_string(),
                    allowed_target_template_id: Some(first_template.clone()),
                    role: "ordinary".to_string(),
                    definition: String::new(),
                    required: false,
                    template_id: Some(first_template.clone()),
                    position: None,
                },
                revision,
            )
            .unwrap();
        let link_field = field_result
            .state
            .fields
            .iter()
            .find(|field| field.name == "First Workspace Link")
            .unwrap()
            .id
            .clone();
        let revision = field_result.state.workspace.revision;
        let source_result = manager
            .commit_operation(
                Operation::CreateInstance {
                    template_id: first_template.clone(),
                    name: "First Source".to_string(),
                    notes: String::new(),
                },
                revision,
            )
            .unwrap();
        let source_id = source_result
            .state
            .instances
            .iter()
            .find(|instance| instance.name == "First Source")
            .unwrap()
            .id
            .clone();
        let target_result = manager
            .commit_operation(
                Operation::CreateInstance {
                    template_id: first_template,
                    name: "First Target".to_string(),
                    notes: String::new(),
                },
                source_result.state.workspace.revision,
            )
            .unwrap();
        let target_id = target_result
            .state
            .instances
            .iter()
            .find(|instance| instance.name == "First Target")
            .unwrap()
            .id
            .clone();
        manager
            .commit_operation(
                Operation::SetInstanceValue {
                    instance_id: source_id.clone(),
                    field_id: link_field.clone(),
                    value: serde_json::json!(target_id.clone()),
                },
                target_result.state.workspace.revision,
            )
            .unwrap();
        let first_revision = manager.get_workspace_state().unwrap().workspace.revision;

        let created = manager.create_workspace("Second").unwrap();
        let second_id = created.state.workspace.id.clone();
        assert_eq!(
            (
                created.state.summary.templates,
                created.state.summary.fields,
                created.state.summary.instances
            ),
            (0, 0, 0)
        );
        assert!(created.state.audit_entries.is_empty());
        create_template(&mut manager, "Second Only");
        assert_eq!(manager.get_workspace_state().unwrap().templates[0].name, "Second Only");

        let first = manager.open_workspace(&first_id).unwrap();
        assert_eq!(first.state.templates[0].name, "First Only");
        assert_eq!(first.state.workspace.revision, first_revision);
        assert_eq!((first.state.summary.fields, first.state.summary.instances), (1, 2));
        let source = first
            .state
            .instances
            .iter()
            .find(|instance| instance.id == source_id)
            .unwrap();
        assert_eq!(
            source
                .values
                .iter()
                .find(|value| value.field_id == link_field)
                .unwrap()
                .value,
            serde_json::json!(target_id)
        );
        assert!(first.state.templates.iter().all(|item| item.name != "Second Only"));
        assert_ne!(
            database_path_for(&manager.workspaces_directory, &first_id).unwrap(),
            database_path_for(&manager.workspaces_directory, &second_id).unwrap()
        );
        let _ = fs::remove_dir_all(directory);
    }

    #[test]
    fn display_names_never_control_paths_and_traversal_ids_are_rejected() {
        let directory = temporary_app_data("safe-paths");
        let mut manager = WorkspaceManager::open(directory.clone()).unwrap();
        let created = manager.create_workspace("Projects / 2026 .. \\ West").unwrap();
        let id = created.state.workspace.id;
        let path = manager.active_database_path().unwrap();
        let expected_file_name = format!("{id}.sqlite3");
        assert_eq!(path.parent(), Some(manager.workspaces_directory.as_path()));
        assert_eq!(
            path.file_name().and_then(|value| value.to_str()),
            Some(expected_file_name.as_str())
        );
        assert!(!path.to_string_lossy().contains("Projects"));
        assert!(database_path_for(&manager.workspaces_directory, "../../outside").is_err());
        assert!(manager.open_workspace("workspace_../../outside").is_err());
        let _ = fs::remove_dir_all(directory);
    }

    #[test]
    fn deletion_is_previewed_confirmed_revision_checked_and_never_removes_active_or_last() {
        let directory = temporary_app_data("delete");
        let mut manager = WorkspaceManager::open(directory.clone()).unwrap();
        let first_id = manager.get_workspace_state().unwrap().workspace.id;
        let only = manager.preview_delete_workspace(&first_id).unwrap();
        assert!(!only.allowed);
        assert!(only.blockers.iter().any(|item| item.contains("active")));
        assert!(only.blockers.iter().any(|item| item.contains("final")));

        create_template(&mut manager, "Disposable Template");
        let first_revision = manager.get_workspace_state().unwrap().workspace.revision;
        let second_id = manager.create_workspace("Keeper").unwrap().state.workspace.id;
        let preview = manager.preview_delete_workspace(&first_id).unwrap();
        assert!(preview.allowed && preview.destructive);
        assert_eq!(preview.counts.templates, 1);
        assert!(manager
            .delete_workspace(&first_id, first_revision, &second_id)
            .is_err());
        assert!(manager
            .delete_workspace(&first_id, first_revision - 1, &first_id)
            .is_err());
        let deleted = manager
            .delete_workspace(&first_id, first_revision, &first_id)
            .unwrap();
        assert_eq!(deleted.catalog.workspaces.len(), 1);
        assert_eq!(deleted.state.workspace.id, second_id);
        assert!(database_path_for(&manager.workspaces_directory, &first_id)
            .unwrap()
            .exists()
            == false);
        assert!(!manager.preview_delete_workspace(&second_id).unwrap().allowed);
        let _ = fs::remove_dir_all(directory);
    }

    #[test]
    fn post_commit_delete_cleanup_failure_returns_success_with_warning_and_retries() {
        let directory = temporary_app_data("delete-cleanup-warning");
        let first_id;
        let staged_path;
        {
            let mut manager = WorkspaceManager::open(directory.clone()).unwrap();
            first_id = manager.get_workspace_state().unwrap().workspace.id;
            create_template(&mut manager, "To Be Deleted");
            let revision = manager.get_workspace_state().unwrap().workspace.revision;
            manager.create_workspace("Keeper").unwrap();
            let database_path =
                database_path_for(&manager.workspaces_directory, &first_id).unwrap();
            staged_path = deletion_staging_path(&database_path).unwrap();
            manager.fail_next_delete_cleanup = true;
            let result = manager
                .delete_workspace(&first_id, revision, &first_id)
                .unwrap();
            assert_eq!(result.catalog.workspaces.len(), 1);
            assert_eq!(result.warnings.len(), 1);
            assert!(result.warnings[0].contains("deletion committed"));
            assert!(staged_path.exists());
            assert!(manager.preview_delete_workspace(&first_id).is_err());
        }
        let reopened = WorkspaceManager::open(directory.clone()).unwrap();
        assert_eq!(reopened.list_workspaces().unwrap().workspaces.len(), 1);
        assert!(!staged_path.exists());
        let _ = fs::remove_dir_all(directory);
    }

    #[test]
    fn legacy_v3_workspace_is_copied_intact_and_retained_as_a_rollback_backup() {
        let directory = temporary_app_data("legacy");
        fs::create_dir_all(&directory).unwrap();
        let legacy_path = directory.join(LEGACY_V3_DATABASE);
        let legacy_id = create_legacy_v1_database(&legacy_path);
        let source_before = family_fingerprint(&legacy_path);

        let managed_path;
        {
            let manager = WorkspaceManager::open(directory.clone()).unwrap();
            let state = manager.get_workspace_state().unwrap();
            assert_eq!(state.workspace.id, legacy_id);
            assert_eq!(state.templates[0].name, "Legacy Template");
            assert_eq!(manager.list_workspaces().unwrap().workspaces.len(), 1);
            assert!(legacy_path.exists());
            managed_path =
                database_path_for(&manager.workspaces_directory, &legacy_id).unwrap();
            assert!(managed_path.exists());
            let managed_read_only = rusqlite::Connection::open_with_flags(
                &managed_path,
                rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY,
            )
            .unwrap();
            let migrated_version: i64 = managed_read_only
                .query_row(
                    "SELECT MAX(version) FROM schema_migrations",
                    [],
                    |row| row.get(0),
                )
                .unwrap();
            assert_eq!(migrated_version, CURRENT_SCHEMA_VERSION);
        }
        assert_eq!(family_fingerprint(&legacy_path), source_before);
        remove_database_family(&managed_path).unwrap();
        let restored = WorkspaceManager::open(directory.clone()).unwrap();
        assert_eq!(
            restored.get_workspace_state().unwrap().templates[0].name,
            "Legacy Template"
        );
        assert!(managed_path.exists());
        assert!(legacy_path.exists());
        assert_eq!(family_fingerprint(&legacy_path), source_before);
        let _ = fs::remove_dir_all(directory);
    }

    #[test]
    fn startup_reconciles_both_sides_of_the_staged_deletion_boundary() {
        let directory = temporary_app_data("delete-recovery");
        let first_id;
        let second_id;
        let first_path;
        let first_staged;
        {
            let mut manager = WorkspaceManager::open(directory.clone()).unwrap();
            first_id = manager.get_workspace_state().unwrap().workspace.id;
            second_id = manager.create_workspace("Keeper").unwrap().state.workspace.id;
            first_path = database_path_for(&manager.workspaces_directory, &first_id).unwrap();
            first_staged = deletion_staging_path(&first_path).unwrap();
            move_database_family(&first_path, &first_staged).unwrap();
        }

        // Catalog still references the staged ID: reopening restores it.
        {
            let manager = WorkspaceManager::open(directory.clone()).unwrap();
            assert!(first_path.exists());
            assert!(!first_staged.exists());
            assert!(manager
                .list_workspaces()
                .unwrap()
                .workspaces
                .iter()
                .any(|workspace| workspace.id == first_id));
        }

        // Catalog no longer references the staged ID: reopening completes
        // file cleanup instead of resurrecting a confirmed deletion.
        {
            let manager = WorkspaceManager::open(directory.clone()).unwrap();
            move_database_family(&first_path, &first_staged).unwrap();
            let committed_catalog = StoredCatalog {
                version: CATALOG_VERSION,
                active_workspace_id: second_id.clone(),
                workspace_ids: vec![second_id.clone()],
                workspace_file_roots: BTreeMap::new(),
            };
            persist_catalog(&manager.catalog_path, &committed_catalog).unwrap();
        }
        let reopened = WorkspaceManager::open(directory.clone()).unwrap();
        assert_eq!(reopened.list_workspaces().unwrap().workspaces.len(), 1);
        assert_eq!(reopened.get_workspace_state().unwrap().workspace.id, second_id);
        assert!(!first_staged.exists());
        let _ = fs::remove_dir_all(directory);
    }

    #[test]
    fn inactive_workspace_can_be_renamed_without_switching_or_cross_contamination() {
        let directory = temporary_app_data("rename");
        let mut manager = WorkspaceManager::open(directory.clone()).unwrap();
        let first_id = manager.get_workspace_state().unwrap().workspace.id;
        let first_revision = manager.get_workspace_state().unwrap().workspace.revision;
        let second_id = manager.create_workspace("Second").unwrap().state.workspace.id;
        let result = manager
            .rename_workspace(&first_id, "Renamed First", first_revision)
            .unwrap();
        assert_eq!(result.state.workspace.id, second_id);
        assert_eq!(result.state.workspace.name, "Second");
        assert!(result
            .catalog
            .workspaces
            .iter()
            .any(|workspace| workspace.id == first_id && workspace.name == "Renamed First"));
        let _ = fs::remove_dir_all(directory);
    }

    #[test]
    fn active_inline_rename_is_immediately_reflected_in_the_live_catalog() {
        let directory = temporary_app_data("inline-rename");
        let mut manager = WorkspaceManager::open(directory.clone()).unwrap();
        let first_name = manager.get_workspace_state().unwrap().workspace.name;
        manager.create_workspace("Second").unwrap();
        let active_id = manager.get_workspace_state().unwrap().workspace.id;
        let revision = manager.get_workspace_state().unwrap().workspace.revision;
        manager
            .commit_operation(
                Operation::RenameWorkspace {
                    name: "Renamed Inline".to_string(),
                },
                revision,
            )
            .unwrap();
        let catalog = manager.list_workspaces().unwrap();
        assert!(catalog.workspaces.iter().any(|workspace| {
            workspace.id == active_id && workspace.active && workspace.name == "Renamed Inline"
        }));
        let revision = manager.get_workspace_state().unwrap().workspace.revision;
        assert!(manager
            .commit_operation(
                Operation::RenameWorkspace { name: first_name },
                revision,
            )
            .is_err());
        assert_eq!(
            manager.get_workspace_state().unwrap().workspace.name,
            "Renamed Inline"
        );
        let _ = fs::remove_dir_all(directory);
    }

    #[test]
    fn inbox_file_lifecycle_preserves_identity_owner_and_workspace_boundaries(){
        let directory=temporary_app_data("inbox-files");
        let mut manager=WorkspaceManager::open(directory.clone()).unwrap();
        let first_workspace=manager.get_workspace_state().unwrap().workspace.id;
        let files_root=configure_active_files(&mut manager,&directory,"working-inbox-files");
        let template_id=create_template(&mut manager,"Inbox Owner");
        let revision=manager.get_workspace_state().unwrap().workspace.revision;
        let result=manager.commit_operation(
            Operation::CreateInstance{
                template_id,name:"Inbox Target".to_string(),notes:String::new(),
            },revision,
        ).unwrap();
        let instance_id=result.state.instances[0].id.clone();
        let source_claim=directory.join("claim.pdf");
        let source_delete=directory.join("discard.txt");
        fs::write(&source_claim,b"claim bytes").unwrap();
        fs::write(&source_delete,b"discard bytes").unwrap();
        let state=manager.import_inbox_files_from_paths(
            vec![source_claim.clone(),source_delete.clone()],
            &first_workspace,result.state.workspace.revision,
        ).unwrap();
        assert_eq!(state.inbox_files.len(),2);
        assert!(state.attachments.is_empty());
        assert_eq!(fs::read(&source_claim).unwrap(),b"claim bytes");
        let claim_id=state.inbox_files.iter().find(|file|file.original_name=="claim.pdf").unwrap().id.clone();
        let delete_id=state.inbox_files.iter().find(|file|file.original_name=="discard.txt").unwrap().id.clone();
        let revision_after_import=state.workspace.revision;

        // Cancellation returns the same context without mutation; stale or
        // switched contexts are rejected rather than returning another workspace.
        let cancelled=manager.get_workspace_state_for_context(
            &first_workspace,revision_after_import
        ).unwrap();
        assert_eq!(cancelled.workspace.revision,revision_after_import);
        assert!(manager.get_workspace_state_for_context(
            &first_workspace,revision_after_import-1
        ).is_err());

        let second_workspace=manager.create_workspace("Inbox Isolation").unwrap().state.workspace.id;
        assert!(manager.inbox_file_path(&claim_id,&first_workspace).is_err());
        assert!(manager.inbox_file_path(&claim_id,&second_workspace).is_err());
        manager.open_workspace(&first_workspace).unwrap();
        assert!(manager.inbox_file_path(&claim_id,&first_workspace).unwrap().is_file());

        let revision=manager.get_workspace_state().unwrap().workspace.revision;
        let state=manager.archive_inbox_file(&delete_id,&first_workspace,revision).unwrap();
        let archived_path=manager.inbox_file_path(&delete_id,&first_workspace).unwrap();
        assert!(archived_path.components().any(|part|part.as_os_str()==std::ffi::OsStr::new("Archive")));
        let state=manager.permanently_delete_inbox_file(
            &delete_id,&first_workspace,state.workspace.revision
        ).unwrap();
        assert!(!archived_path.exists());

        let state=manager.archive_inbox_file(
            &claim_id,&first_workspace,state.workspace.revision
        ).unwrap();
        let state=manager.restore_inbox_file(
            &claim_id,&first_workspace,state.workspace.revision
        ).unwrap();
        let state=manager.attach_inbox_file(
            &claim_id,&instance_id,&first_workspace,state.workspace.revision
        ).unwrap();
        assert!(state.inbox_files.is_empty());
        let attachment=state.attachments.iter().find(|item|item.id==claim_id).unwrap();
        assert_eq!(attachment.instance_id,instance_id);
        assert!(manager.attachment_file_path(&claim_id).unwrap().is_file());
        assert!(manager.integrity_audit().unwrap().valid);
        let _=fs::remove_dir_all(directory);
        let _=fs::remove_dir_all(files_root);
    }

    #[test]
    fn batch_inbox_claim_is_end_to_end_atomic_and_keeps_the_requested_order(){
        let directory=temporary_app_data("batch-inbox-claim");
        let mut manager=WorkspaceManager::open(directory.clone()).unwrap();
        let workspace_id=manager.get_workspace_state().unwrap().workspace.id;
        let files_root=configure_active_files(&mut manager,&directory,"working-batch-inbox");
        let template_id=create_template(&mut manager,"Batch Claim Owner");
        let revision=manager.get_workspace_state().unwrap().workspace.revision;
        let result=manager.commit_operation(
            Operation::CreateInstance{
                template_id,name:"Batch Claim Target".to_string(),notes:String::new(),
            },revision,
        ).unwrap();
        let instance_id=result.state.instances[0].id.clone();
        let first=directory.join("first-claim.pdf");
        let second=directory.join("second-claim.pdf");
        fs::write(&first,b"first claim").unwrap();
        fs::write(&second,b"second claim").unwrap();
        let state=manager.import_inbox_files_from_paths(
            vec![first,second],&workspace_id,result.state.workspace.revision
        ).unwrap();
        let first_id=state.inbox_files.iter()
            .find(|file|file.original_name=="first-claim.pdf").unwrap().id.clone();
        let second_id=state.inbox_files.iter()
            .find(|file|file.original_name=="second-claim.pdf").unwrap().id.clone();
        let unchanged_revision=state.workspace.revision;
        assert!(manager.attach_inbox_files(
            vec![first_id.clone(),format!("attachment_{}","f".repeat(32))],
            &instance_id,&workspace_id,unchanged_revision
        ).is_err());
        let unchanged=manager.get_workspace_state().unwrap();
        assert_eq!(unchanged.workspace.revision,unchanged_revision);
        assert_eq!(unchanged.inbox_files.len(),2);
        assert!(unchanged.attachments.is_empty());
        assert!(manager.inbox_file_path(&first_id,&workspace_id).unwrap().is_file());

        let requested=vec![second_id.clone(),first_id.clone()];
        let state=manager.attach_inbox_files(
            requested.clone(),&instance_id,&workspace_id,unchanged_revision
        ).unwrap();
        assert!(state.inbox_files.is_empty());
        assert_eq!(
            state.attachments.iter().map(|attachment|attachment.id.as_str()).collect::<Vec<_>>(),
            requested.iter().map(String::as_str).collect::<Vec<_>>()
        );
        assert!(manager.attachment_file_path(&first_id).unwrap().is_file());
        assert!(manager.attachment_file_path(&second_id).unwrap().is_file());
        assert!(manager.integrity_audit().unwrap().valid);
        let _=fs::remove_dir_all(directory);
        let _=fs::remove_dir_all(files_root);
    }

    #[test]
    fn attachment_bytes_follow_metadata_lifecycle_and_workspace_isolation() {
        let directory = temporary_app_data("attachments");
        let mut manager = WorkspaceManager::open(directory.clone()).unwrap();
        let owner_workspace = manager.get_workspace_state().unwrap().workspace.id;
        let configured_root=configure_active_files(
            &mut manager,&directory,"working-attachments"
        );
        let template_id = create_template(&mut manager, "Attachment Owner");
        let revision = manager.get_workspace_state().unwrap().workspace.revision;
        let result = manager.commit_operation(
            Operation::CreateInstance {
                template_id,
                name: "Wrapped Evidence".to_string(),
                notes: String::new(),
            },
            revision,
        ).unwrap();
        let instance_id = result.state.instances[0].id.clone();
        let first = directory.join("source-one.pdf");
        let second = directory.join("source-two.mp3");
        fs::write(&first,b"first bytes").unwrap();
        fs::write(&second,b"second bytes").unwrap();
        let state = manager.import_attachments_from_paths(
            &instance_id,
            vec![first.clone(),second.clone()],
            result.state.workspace.revision,
        ).unwrap();
        assert_eq!(state.attachments.len(),2);
        assert_eq!(state.summary.attachments,2);
        assert_eq!(fs::read(&first).unwrap(),b"first bytes");
        assert_eq!(fs::read(&second).unwrap(),b"second bytes");
        let first_id=state.attachments[0].id.clone();
        let second_id=state.attachments[1].id.clone();
        let first_live=manager.attachment_file_path(&first_id).unwrap();
        assert!(first_live.is_file());
        assert_eq!(fs::read(&first_live).unwrap(),b"first bytes");

        let state=manager.reorder_attachments(
            &instance_id,vec![second_id.clone(),first_id.clone()],"active",state.workspace.revision
        ).unwrap();
        assert_eq!(state.attachments[0].id,second_id);
        let state=manager.archive_attachment(&first_id,state.workspace.revision).unwrap();
        let archived_path=manager.attachment_file_path(&first_id).unwrap();
        assert!(archived_path.components().any(|part|part.as_os_str()==std::ffi::OsStr::new("Archive")));
        let state=manager.restore_attachment(&first_id,state.workspace.revision).unwrap();
        let restored_path=manager.attachment_file_path(&first_id).unwrap();
        assert!(restored_path.components().any(|part|part.as_os_str()==std::ffi::OsStr::new("Templates")));
        let state=manager.archive_attachment(&second_id,state.workspace.revision).unwrap();
        let staged_for_delete=manager.attachment_file_path(&second_id).unwrap();
        let state=manager.permanently_delete_attachment(&second_id,state.workspace.revision).unwrap();
        assert!(!staged_for_delete.exists());
        assert_eq!(state.attachments.len(),1);

        manager.create_workspace("Attachment-Free Workspace").unwrap();
        let preview=manager.preview_delete_workspace(&owner_workspace).unwrap();
        assert_eq!(preview.counts.attachments,1);
        assert_eq!(preview.counts.attachment_bytes,b"first bytes".len() as i64);
        manager.delete_workspace(
            &owner_workspace,preview.workspace.revision,&owner_workspace
        ).unwrap();
        assert!(configured_root.exists());
        assert!(configured_root.join(".clade").join("workspace.json").is_file());
        let _=fs::remove_dir_all(directory);
        let _=fs::remove_dir_all(configured_root);
    }

    #[test]
    fn catalog_v1_migrates_to_v2_without_configuring_legacy_workspaces() {
        let directory = temporary_app_data("catalog-v2-migration");
        let workspace_id;
        {
            let manager = WorkspaceManager::open(directory.clone()).unwrap();
            workspace_id = manager.get_workspace_state().unwrap().workspace.id;
        }
        let catalog_path = directory.join(CATALOG_FILE);
        let mut catalog: serde_json::Value =
            serde_json::from_slice(&fs::read(&catalog_path).unwrap()).unwrap();
        catalog["version"] = serde_json::Value::from(1);
        catalog
            .as_object_mut()
            .unwrap()
            .remove("workspaceFileRoots");
        fs::write(&catalog_path, serde_json::to_vec_pretty(&catalog).unwrap()).unwrap();

        let manager = WorkspaceManager::open(directory.clone()).unwrap();
        let descriptor = manager
            .list_workspaces()
            .unwrap()
            .workspaces
            .into_iter()
            .find(|workspace| workspace.id == workspace_id)
            .unwrap();
        assert!(descriptor.files_directory.is_none());
        let migrated: serde_json::Value =
            serde_json::from_slice(&fs::read(catalog_path).unwrap()).unwrap();
        assert_eq!(migrated["version"], CATALOG_VERSION);
        assert_eq!(migrated["workspaceFileRoots"], serde_json::json!({}));
        let _ = fs::remove_dir_all(directory);
    }

    #[test]
    fn unconfigured_workspaces_reject_every_new_file_import_without_mutation() {
        let directory = temporary_app_data("unconfigured-import-block");
        let mut manager = WorkspaceManager::open(directory.clone()).unwrap();
        let workspace_id = manager.get_workspace_state().unwrap().workspace.id;
        let template_id = create_template(&mut manager, "Unconfigured Owner");
        let revision = manager.get_workspace_state().unwrap().workspace.revision;
        let result = manager
            .commit_operation(
                Operation::CreateInstance {
                    template_id,
                    name: "No Files Yet".to_string(),
                    notes: String::new(),
                },
                revision,
            )
            .unwrap();
        let instance_id = result.state.instances[0].id.clone();
        let source = directory.join("must-not-copy.txt");
        fs::write(&source, b"source remains external").unwrap();
        let revision = result.state.workspace.revision;
        let inbox_error = manager
            .import_inbox_files_from_paths(
                vec![source.clone()],
                &workspace_id,
                revision,
            )
            .unwrap_err()
            .to_string();
        let attachment_error = manager
            .import_attachments_from_paths(&instance_id, vec![source.clone()], revision)
            .unwrap_err()
            .to_string();
        assert!(inbox_error.contains("Choose a Working Files directory"));
        assert!(attachment_error.contains("Choose a Working Files directory"));
        let state = manager.get_workspace_state().unwrap();
        assert_eq!(state.workspace.revision, revision);
        assert!(state.inbox_files.is_empty());
        assert!(state.attachments.is_empty());
        assert_eq!(fs::read(source).unwrap(), b"source remains external");
        let _ = fs::remove_dir_all(directory);
    }

    #[test]
    fn readable_external_hierarchy_tracks_names_lineage_and_verified_relocation() {
        let directory = temporary_app_data("readable-files-hierarchy");
        let first_root = temporary_app_data("readable-files-first-root");
        let second_root = temporary_app_data("readable-files-second-root");
        fs::create_dir_all(&first_root).unwrap();
        fs::create_dir_all(&second_root).unwrap();
        let mut manager = WorkspaceManager::open(directory.clone()).unwrap();
        let workspace_id = manager.get_workspace_state().unwrap().workspace.id;
        manager
            .configure_workspace_files_directory(&workspace_id, first_root.clone())
            .unwrap();

        let media_id = create_template(&mut manager, "Media: Root");
        let revision = manager.get_workspace_state().unwrap().workspace.revision;
        let result = manager
            .commit_operation(
                Operation::CreateTemplate {
                    name: "Video/Game".to_string(),
                    definition: String::new(),
                    parent_template_id: Some(media_id.clone()),
                    naming_convention: "unique".to_string(),
                },
                revision,
            )
            .unwrap();
        let game_id = result
            .state
            .templates
            .iter()
            .find(|template| template.name == "Video/Game")
            .unwrap()
            .id
            .clone();
        let result = manager
            .commit_operation(
                Operation::CreateInstance {
                    template_id: game_id.clone(),
                    name: "Elden Ring?".to_string(),
                    notes: String::new(),
                },
                result.state.workspace.revision,
            )
            .unwrap();
        let instance_id = result.state.instances[0].id.clone();
        let source = directory.join("Cover Art.PNG");
        fs::write(&source, b"readable hierarchy bytes").unwrap();
        let state = manager
            .import_attachments_from_paths(
                &instance_id,
                vec![source],
                result.state.workspace.revision,
            )
            .unwrap();
        let attachment_id = state.attachments[0].id.clone();
        let first_path = manager.attachment_file_path(&attachment_id).unwrap();
        let first_display = first_path.to_string_lossy();
        assert!(first_display.contains(&format!("Media Root [{media_id}]")));
        assert!(first_display.contains(&format!("Video Game [{game_id}]")));
        assert!(first_display.contains(&format!("Elden Ring [{instance_id}]")));
        assert!(first_display.contains(&format!("Cover Art [{attachment_id}].png")));

        let result = manager
            .commit_operation(
                Operation::UpdateTemplate {
                    template_id: media_id.clone(),
                    name: Some("Library".to_string()),
                    definition: None,
                    naming_convention: None,
                    parent_template_id: ParentPatch::Unchanged,
                },
                state.workspace.revision,
            )
            .unwrap();
        manager
            .commit_operation(
                Operation::UpdateInstance {
                    instance_id: instance_id.clone(),
                    name: Some("Elden Ring Remastered".to_string()),
                    notes: None,
                    completed: None,
                    template_id: None,
                },
                result.state.workspace.revision,
            )
            .unwrap();
        let reorganised = manager.attachment_file_path(&attachment_id).unwrap();
        assert!(reorganised
            .to_string_lossy()
            .contains(&format!("Library [{media_id}]")));
        assert!(reorganised
            .to_string_lossy()
            .contains(&format!("Elden Ring Remastered [{instance_id}]")));
        assert!(!first_path.exists());

        let unknown = first_root.join("user-note.txt");
        fs::write(&unknown, b"never adopted or removed").unwrap();
        manager
            .configure_workspace_files_directory(&workspace_id, second_root.clone())
            .unwrap();
        let relocated = manager.attachment_file_path(&attachment_id).unwrap();
        assert!(relocated.starts_with(fs::canonicalize(&second_root).unwrap()));
        assert_eq!(fs::read(&relocated).unwrap(), b"readable hierarchy bytes");
        assert_eq!(fs::read(&reorganised).unwrap(), b"readable hierarchy bytes");
        assert_eq!(fs::read(&unknown).unwrap(), b"never adopted or removed");
        assert!(manager.integrity_audit().unwrap().valid);

        let catalog = manager.list_workspaces().unwrap();
        let descriptor = catalog
            .workspaces
            .iter()
            .find(|workspace| workspace.id == workspace_id)
            .unwrap();
        let canonical_second_root = fs::canonicalize(&second_root).unwrap();
        assert_eq!(
            descriptor.files_directory.as_deref(),
            canonical_second_root.to_str()
        );
        let _ = fs::remove_dir_all(directory);
        let _ = fs::remove_dir_all(first_root);
        let _ = fs::remove_dir_all(second_root);
    }

    #[test]
    fn external_reconciliation_finishes_a_committed_permanent_deletion() {
        let directory = temporary_app_data("external-delete-reconciliation");
        let mut manager = WorkspaceManager::open(directory.clone()).unwrap();
        let workspace_id = manager.get_workspace_state().unwrap().workspace.id;
        let files_root = configure_active_files(
            &mut manager,
            &directory,
            "external-delete-reconciliation-root",
        );
        let template_id = create_template(&mut manager, "Deletion Owner");
        let revision = manager.get_workspace_state().unwrap().workspace.revision;
        let result = manager
            .commit_operation(
                Operation::CreateInstance {
                    template_id,
                    name: "Disposable Owner".to_string(),
                    notes: String::new(),
                },
                revision,
            )
            .unwrap();
        let instance_id = result.state.instances[0].id.clone();
        let source = directory.join("permanent-delete.txt");
        fs::write(&source, b"delete after commit").unwrap();
        let state = manager
            .import_attachments_from_paths(
                &instance_id,
                vec![source],
                result.state.workspace.revision,
            )
            .unwrap();
        let attachment_id = state.attachments[0].id.clone();
        let state = manager
            .archive_attachment(&attachment_id, state.workspace.revision)
            .unwrap();
        let record = manager.repository.get_attachment(&attachment_id).unwrap();
        let staged = manager
            .attachment_storage
            .stage_permanent_delete(&workspace_id, &record)
            .unwrap();
        let staged_name = staged.file_name().unwrap().to_owned();
        manager
            .repository
            .delete_archived_attachment(&attachment_id, state.workspace.revision)
            .unwrap();

        manager
            .attachment_storage
            .reconcile(
                &workspace_id,
                &manager.repository.list_attachments().unwrap(),
                &manager.repository.list_inbox_files().unwrap(),
            )
            .unwrap();

        assert!(!staged.exists());
        assert!(!files_root
            .join(".clade")
            .join("recovery")
            .join(staged_name)
            .exists());
        assert!(files_with_identity(&files_root, &attachment_id).is_empty());
        let _ = fs::remove_dir_all(directory);
        let _ = fs::remove_dir_all(files_root);
    }

    #[test]
    fn moved_offline_root_recovers_stale_stable_id_paths_and_rolls_them_back() {
        let directory = temporary_app_data("moved-offline-root");
        let original_root = temporary_app_data("moved-offline-root-original");
        let moved_root = temporary_app_data("moved-offline-root-selected");
        fs::create_dir_all(&original_root).unwrap();
        let mut manager = WorkspaceManager::open(directory.clone()).unwrap();
        let workspace_id = manager.get_workspace_state().unwrap().workspace.id;
        manager
            .configure_workspace_files_directory(&workspace_id, original_root.clone())
            .unwrap();
        let canonical_original = fs::canonicalize(&original_root).unwrap();
        let template_id = create_template(&mut manager, "Offline Root Template");
        let revision = manager.get_workspace_state().unwrap().workspace.revision;
        let result = manager
            .commit_operation(
                Operation::CreateInstance {
                    template_id,
                    name: "Before Offline Rename".to_string(),
                    notes: String::new(),
                },
                revision,
            )
            .unwrap();
        let instance_id = result.state.instances[0].id.clone();
        let source = directory.join("offline-root-file.txt");
        fs::write(&source, b"stable ID recovery bytes").unwrap();
        let state = manager
            .import_attachments_from_paths(
                &instance_id,
                vec![source],
                result.state.workspace.revision,
            )
            .unwrap();
        let attachment_id = state.attachments[0].id.clone();
        let stale_path = manager.attachment_file_path(&attachment_id).unwrap();
        let stale_relative = stale_path.strip_prefix(&canonical_original).unwrap().to_path_buf();

        fs::rename(&canonical_original, &moved_root).unwrap();
        manager
            .commit_operation(
                Operation::UpdateInstance {
                    instance_id,
                    name: Some("After Offline Rename".to_string()),
                    notes: None,
                    completed: None,
                    template_id: None,
                },
                state.workspace.revision,
            )
            .unwrap();
        let moved_stale_path = moved_root.join(&stale_relative);
        assert!(moved_stale_path.is_file());

        manager.fail_next_files_root_catalog_persist = true;
        let error = manager
            .configure_workspace_files_directory(&workspace_id, moved_root.clone())
            .unwrap_err()
            .to_string();
        assert!(error.contains("Injected Working Files catalog publication failure"));
        assert!(moved_stale_path.is_file());
        assert_eq!(
            files_with_identity(&moved_root, &attachment_id),
            vec![moved_stale_path.clone()]
        );
        assert_eq!(
            manager
                .catalog
                .workspace_file_roots
                .get(&workspace_id),
            Some(&canonical_original)
        );

        manager
            .configure_workspace_files_directory(&workspace_id, moved_root.clone())
            .unwrap();
        let configured_path = manager.attachment_file_path(&attachment_id).unwrap();
        assert!(configured_path
            .to_string_lossy()
            .contains("After Offline Rename"));
        assert_eq!(fs::read(configured_path).unwrap(), b"stable ID recovery bytes");
        let _ = fs::remove_dir_all(directory);
        let _ = fs::remove_dir_all(moved_root);
    }

    #[test]
    fn configured_roots_cannot_overlap_app_data_or_another_workspace() {
        let directory = temporary_app_data("working-root-overlap");
        let first_root = temporary_app_data("working-root-overlap-first");
        fs::create_dir_all(&first_root).unwrap();
        let mut manager = WorkspaceManager::open(directory.clone()).unwrap();
        let first_id = manager.get_workspace_state().unwrap().workspace.id;
        assert!(manager
            .configure_workspace_files_directory(&first_id, directory.clone())
            .is_err());
        manager
            .configure_workspace_files_directory(&first_id, first_root.clone())
            .unwrap();
        fs::create_dir(first_root.join("Nested")).unwrap();
        assert!(manager
            .create_workspace_with_files_root("Overlapping", first_root.join("Nested"))
            .is_err());
        let _ = fs::remove_dir_all(directory);
        let _ = fs::remove_dir_all(first_root);
    }

    #[test]
    fn unavailable_configured_root_does_not_block_metadata_recovery() {
        let directory = temporary_app_data("offline-working-root");
        let root = temporary_app_data("offline-working-root-selected");
        let offline = root.with_extension("offline");
        fs::create_dir_all(&root).unwrap();
        let workspace_id;
        {
            let mut manager = WorkspaceManager::open(directory.clone()).unwrap();
            workspace_id = manager.get_workspace_state().unwrap().workspace.id;
            manager
                .configure_workspace_files_directory(&workspace_id, root.clone())
                .unwrap();
        }
        fs::rename(&root, &offline).unwrap();
        let manager = WorkspaceManager::open(directory.clone()).unwrap();
        assert_eq!(manager.get_workspace_state().unwrap().workspace.id, workspace_id);
        assert!(manager.workspace_files_path(&workspace_id).is_err());
        assert!(manager
            .list_workspaces()
            .unwrap()
            .workspaces
            .iter()
            .any(|workspace| workspace.id == workspace_id && workspace.files_directory.is_some()));
        drop(manager);
        fs::rename(&offline, &root).unwrap();
        let _ = fs::remove_dir_all(directory);
        let _ = fs::remove_dir_all(root);
    }
}
