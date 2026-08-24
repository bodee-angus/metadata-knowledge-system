use crate::repository::{AttachmentRecord, InboxFileRecord, WorkspaceState};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::{HashMap, HashSet};
use std::fs::{self, File, OpenOptions};
use std::io::{Read, Write};
use std::path::{Component, Path, PathBuf};
use uuid::Uuid;

const ACTIVE_DIRECTORY: &str = "active";
const ARCHIVE_DIRECTORY: &str = "archive";
const INBOX_DIRECTORY: &str = "inbox";
const INBOX_ARCHIVE_DIRECTORY: &str = "inbox-archive";
const IMPORT_DIRECTORY: &str = ".importing";
const DELETE_DIRECTORY: &str = ".deleting";
const RECOVERY_DIRECTORY: &str = ".recovery";
const EXTERNAL_INBOX_DIRECTORY: &str = "Inbox";
const EXTERNAL_TEMPLATES_DIRECTORY: &str = "Templates";
const EXTERNAL_ARCHIVE_DIRECTORY: &str = "Archive";
const EXTERNAL_INSTANCES_DIRECTORY: &str = "Instances";
const PRIVATE_DIRECTORY: &str = ".clade";
const MARKER_FILE: &str = "workspace.json";
const EXTERNAL_LAYOUT_VERSION: i64 = 1;

#[derive(Debug, Clone)]
pub struct PreparedAttachment {
    pub id: String,
    pub original_name: String,
    pub stored_name: String,
    pub mime_type: String,
    pub size_bytes: i64,
    pub checksum_sha256: String,
    stage_path: PathBuf,
    final_path: PathBuf,
}

#[derive(Debug)]
pub struct PreparedImport {
    pub records: Vec<PreparedAttachment>,
    batch_directory: PathBuf,
    published_paths: Vec<PathBuf>,
}

#[derive(Debug, Clone, Default)]
struct WorkspaceLayout {
    template_lineages: HashMap<String, Vec<String>>,
    instances: HashMap<String, (Vec<String>, String)>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct WorkspaceRootMarker {
    version: i64,
    workspace_id: String,
}

#[derive(Debug)]
pub struct PreparedWorkspaceRoot {
    pub canonical_root: PathBuf,
    created_files: Vec<PathBuf>,
    relocated_files: Vec<(PathBuf, PathBuf)>,
    root_was_empty: bool,
}

#[derive(Debug, Clone)]
pub struct AttachmentStorage {
    workspaces_directory: PathBuf,
    configured_roots: HashMap<String, PathBuf>,
    layouts: HashMap<String, WorkspaceLayout>,
}

impl AttachmentStorage {
    pub fn new(workspaces_directory: PathBuf) -> Self {
        Self {
            workspaces_directory,
            configured_roots: HashMap::new(),
            layouts: HashMap::new(),
        }
    }

    pub fn with_configured_roots(
        workspaces_directory: PathBuf,
        configured_roots: HashMap<String, PathBuf>,
    ) -> Self {
        Self {
            workspaces_directory,
            configured_roots,
            layouts: HashMap::new(),
        }
    }

    pub fn configured_root(&self, workspace_id: &str) -> Option<&Path> {
        self.configured_roots.get(workspace_id).map(PathBuf::as_path)
    }

    pub fn set_workspace_layout(
        &mut self,
        workspace_id: &str,
        state: &WorkspaceState,
    ) -> Result<(), String> {
        validate_workspace_id(workspace_id)?;
        if state.workspace.id != workspace_id {
            return Err("Workspace layout identity does not match its catalog entry.".to_string());
        }
        self.layouts
            .insert(workspace_id.to_string(), WorkspaceLayout::from_state(state)?);
        Ok(())
    }

    pub fn activate_configured_root(&mut self, workspace_id: &str, root: PathBuf) {
        self.configured_roots.insert(workspace_id.to_string(), root);
    }

    pub fn remove_configured_root(&mut self, workspace_id: &str) {
        self.configured_roots.remove(workspace_id);
        self.layouts.remove(workspace_id);
    }

    pub fn ensure_workspace(&self, workspace_id: &str) -> Result<PathBuf, String> {
        validate_workspace_id(workspace_id)?;
        if let Some(root) = self.configured_roots.get(workspace_id) {
            ensure_external_workspace(root, workspace_id)?;
            return Ok(root.clone());
        }
        let root = attachment_directory_for(&self.workspaces_directory, workspace_id)?;
        reject_symlink_if_present(&root, "Workspace attachment directory")?;
        fs::create_dir_all(&root).map_err(storage_error)?;
        ensure_contained_directory(&self.workspaces_directory, &root)?;
        for name in [
            ACTIVE_DIRECTORY,ARCHIVE_DIRECTORY,INBOX_DIRECTORY,INBOX_ARCHIVE_DIRECTORY,
            IMPORT_DIRECTORY,DELETE_DIRECTORY,RECOVERY_DIRECTORY,
        ] {
            let directory = root.join(name);
            reject_symlink_if_present(&directory, "Managed attachment subdirectory")?;
            fs::create_dir_all(&directory).map_err(storage_error)?;
            ensure_contained_directory(&root, &directory)?;
        }
        Ok(root)
    }

    pub fn prepare_workspace_root(
        &self,
        workspace_id: &str,
        selected_root: &Path,
        state: &WorkspaceState,
    ) -> Result<PreparedWorkspaceRoot, String> {
        validate_workspace_id(workspace_id)?;
        if state.workspace.id != workspace_id {
            return Err("Workspace file migration identity does not match its metadata.".to_string());
        }
        let canonical_root = validate_selected_root(selected_root, workspace_id)?;
        let root_was_empty = fs::read_dir(&canonical_root)
            .map_err(storage_error)?
            .next()
            .is_none();
        let layout = WorkspaceLayout::from_state(state)?;
        if let Err(error) = initialise_external_workspace(&canonical_root, workspace_id) {
            if root_was_empty {
                cleanup_initialised_empty_root(&canonical_root);
            }
            return Err(error);
        }

        let mut created_files = Vec::new();
        let mut relocated_files = Vec::new();
        let migration = (|| {
            for record in &state.attachments {
                let destination = external_attachment_path(&canonical_root, &layout, record, &record.status)?;
                if verify_existing_destination(
                    &destination,
                    record.size_bytes,
                    &record.checksum_sha256,
                )? {
                    continue;
                }
                if relocate_existing_target_file(
                    &canonical_root,
                    &destination,
                    &record.id,
                    record.size_bytes,
                    &record.checksum_sha256,
                    &mut relocated_files,
                )? {
                    continue;
                }
                let source = self.file_path(workspace_id, record)?;
                copy_verified_managed_file(&source, &destination, record.size_bytes, &record.checksum_sha256, &mut created_files)?;
            }
            for record in &state.inbox_files {
                let destination = external_inbox_path(&canonical_root, record, &record.status)?;
                if verify_existing_destination(
                    &destination,
                    record.size_bytes,
                    &record.checksum_sha256,
                )? {
                    continue;
                }
                if relocate_existing_target_file(
                    &canonical_root,
                    &destination,
                    &record.id,
                    record.size_bytes,
                    &record.checksum_sha256,
                    &mut relocated_files,
                )? {
                    continue;
                }
                let source = self.inbox_file_path(workspace_id, record)?;
                copy_verified_managed_file(&source, &destination, record.size_bytes, &record.checksum_sha256, &mut created_files)?;
            }
            let source_root = if self.configured_roots.contains_key(workspace_id) {
                self.ensure_workspace(workspace_id).ok()
            } else {
                let legacy = attachment_directory_for(&self.workspaces_directory, workspace_id)?;
                legacy.exists().then(|| self.ensure_workspace(workspace_id)).transpose()?
            };
            if let Some(source_root) = source_root {
                if source_root != canonical_root {
                    let source_recovery = if self.configured_roots.contains_key(workspace_id) {
                        private_subdirectory(&source_root, RECOVERY_DIRECTORY)
                    } else {
                        source_root.join(RECOVERY_DIRECTORY)
                    };
                    copy_recovery_files(
                        &source_recovery,
                        &private_subdirectory(&canonical_root, RECOVERY_DIRECTORY),
                        &mut created_files,
                    )?;
                }
            }
            Ok(())
        })();
        if let Err(error) = migration {
            let rollback_error = rollback_relocated_files(&relocated_files).err();
            rollback_created_files(&created_files);
            if root_was_empty {
                cleanup_initialised_empty_root(&canonical_root);
            }
            return Err(match rollback_error {
                Some(rollback) => format!(
                    "{error} The selected-root hierarchy rollback also failed: {rollback}"
                ),
                None => error,
            });
        }
        Ok(PreparedWorkspaceRoot {
            canonical_root,
            created_files,
            relocated_files,
            root_was_empty,
        })
    }

    pub fn rollback_prepared_workspace_root(
        &self,
        prepared: &PreparedWorkspaceRoot,
    ) -> Result<(), String> {
        let relocation_result = rollback_relocated_files(&prepared.relocated_files);
        rollback_created_files(&prepared.created_files);
        if prepared.root_was_empty {
            cleanup_initialised_empty_root(&prepared.canonical_root);
        }
        relocation_result
    }

    pub fn prepare_instance_import(
        &self,
        workspace_id: &str,
        instance_id: &str,
        source_paths: &[PathBuf],
    ) -> Result<PreparedImport, String> {
        if self.configured_roots.contains_key(workspace_id) {
            let root = self.ensure_workspace(workspace_id)?;
            let layout = self.layout(workspace_id)?;
            let directory = external_instance_directory(&root, layout, instance_id, "active")?;
            return self.prepare_import_at(workspace_id, source_paths, directory, true);
        }
        self.prepare_import(workspace_id, source_paths)
    }

    pub fn prepare_import(
        &self,
        workspace_id: &str,
        source_paths: &[PathBuf],
    ) -> Result<PreparedImport, String> {
        self.prepare_import_into(workspace_id,source_paths,ACTIVE_DIRECTORY)
    }

    pub fn prepare_inbox_import(
        &self,
        workspace_id: &str,
        source_paths: &[PathBuf],
    ) -> Result<PreparedImport, String> {
        self.prepare_import_into(workspace_id,source_paths,INBOX_DIRECTORY)
    }

    fn prepare_import_into(
        &self,
        workspace_id:&str,
        source_paths:&[PathBuf],
        destination_directory:&str,
    )->Result<PreparedImport,String>{
        if source_paths.is_empty() {
            return Err("Choose at least one file to attach.".to_string());
        }
        let root = self.ensure_workspace(workspace_id)?;
        let batch_directory = import_directory(&root, self.configured_roots.contains_key(workspace_id))
            .join(format!("batch_{}", Uuid::new_v4().simple()));
        fs::create_dir(&batch_directory).map_err(storage_error)?;
        ensure_contained_directory(&root, &batch_directory)?;

        let mut records = Vec::with_capacity(source_paths.len());
        for source_path in source_paths {
            let destination = if self.configured_roots.contains_key(workspace_id) {
                match destination_directory {
                    INBOX_DIRECTORY => root.join(EXTERNAL_INBOX_DIRECTORY),
                    _ => root.join(destination_directory),
                }
            } else {
                root.join(destination_directory)
            };
            match prepare_one(source_path, &batch_directory, &destination, self.configured_roots.contains_key(workspace_id)) {
                Ok(record) => records.push(record),
                Err(error) => {
                    let _ = fs::remove_dir_all(&batch_directory);
                    return Err(error);
                }
            }
        }
        Ok(PreparedImport {
            records,
            batch_directory,
            published_paths: Vec::new(),
        })
    }

    fn prepare_import_at(
        &self,
        workspace_id: &str,
        source_paths: &[PathBuf],
        destination: PathBuf,
        readable_name: bool,
    ) -> Result<PreparedImport, String> {
        if source_paths.is_empty() {
            return Err("Choose at least one file to attach.".to_string());
        }
        let root = self.ensure_workspace(workspace_id)?;
        ensure_managed_directory(&root, &destination)?;
        let batch_directory = import_directory(&root, self.configured_roots.contains_key(workspace_id))
            .join(format!("batch_{}", Uuid::new_v4().simple()));
        fs::create_dir(&batch_directory).map_err(storage_error)?;
        ensure_contained_directory(&root, &batch_directory)?;
        let mut records = Vec::with_capacity(source_paths.len());
        for source_path in source_paths {
            match prepare_one(source_path, &batch_directory, &destination, readable_name) {
                Ok(record) => records.push(record),
                Err(error) => {
                    let _ = fs::remove_dir_all(&batch_directory);
                    return Err(error);
                }
            }
        }
        Ok(PreparedImport {
            records,
            batch_directory,
            published_paths: Vec::new(),
        })
    }

    /// Publishes bytes before the SQLite metadata transaction. A process stop
    /// at this boundary can create only an unreferenced file; startup
    /// reconciliation moves such a file to recovery rather than inventing a
    /// database record or leaving a committed record without bytes.
    pub fn publish_import(&self, prepared: &mut PreparedImport) -> Result<(), String> {
        if !prepared.published_paths.is_empty() {
            return Err("This prepared attachment batch was already published.".to_string());
        }
        let mut destinations = HashSet::with_capacity(prepared.records.len());
        for record in &prepared.records {
            if !destinations.insert(record.final_path.as_path()) {
                return Err("A prepared attachment batch contains a duplicate destination.".to_string());
            }
            if record.final_path.exists() {
                return Err("A generated attachment destination is already occupied.".to_string());
            }
        }

        let mut published = Vec::new();
        for record in &prepared.records {
            if let Err(error) = fs::rename(&record.stage_path, &record.final_path) {
                rollback_paths(&published);
                prepared.published_paths = published
                    .iter()
                    .filter_map(|(final_path, stage_path)| {
                        (final_path.is_file() && !stage_path.exists()).then(|| final_path.clone())
                    })
                    .collect();
                return Err(storage_error(error));
            }
            published.push((record.final_path.clone(), record.stage_path.clone()));
        }
        prepared.published_paths = published
            .iter()
            .map(|(final_path, _)| final_path.clone())
            .collect();
        Ok(())
    }

    pub fn finish_import(&self, prepared: &mut PreparedImport) -> Result<(), String> {
        let result = match fs::remove_dir(&prepared.batch_directory) {
            Ok(()) => Ok(()),
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
            Err(error) => Err(storage_error(error)),
        };
        if result.is_ok() {
            prepared.published_paths.clear();
        }
        result
    }

    pub fn rollback_import(&self, prepared: &mut PreparedImport) {
        for path in prepared.published_paths.drain(..).rev() {
            if path.is_file() {
                let _ = fs::remove_file(path);
            }
        }
        let _ = fs::remove_dir_all(&prepared.batch_directory);
    }

    pub fn move_to_archive(&self, workspace_id: &str, record: &AttachmentRecord) -> Result<(), String> {
        if self.configured_roots.contains_key(workspace_id) {
            return self.move_external_attachment(workspace_id, record, "active", "archived");
        }
        self.move_record(workspace_id, record, "active", "archived")
    }

    pub fn restore_from_archive(&self, workspace_id: &str, record: &AttachmentRecord) -> Result<(), String> {
        if self.configured_roots.contains_key(workspace_id) {
            return self.move_external_attachment(workspace_id, record, "archived", "active");
        }
        self.move_record(workspace_id, record, "archived", "active")
    }

    pub fn move_inbox_to_archive(&self, workspace_id:&str, record:&InboxFileRecord)->Result<(),String>{
        if self.configured_roots.contains_key(workspace_id) {
            return self.move_external_inbox(workspace_id, record, "inbox", "archived");
        }
        self.move_inbox_record(workspace_id,record,"inbox","archived")
    }

    pub fn restore_inbox_from_archive(&self, workspace_id:&str, record:&InboxFileRecord)->Result<(),String>{
        if self.configured_roots.contains_key(workspace_id) {
            return self.move_external_inbox(workspace_id, record, "archived", "inbox");
        }
        self.move_inbox_record(workspace_id,record,"archived","inbox")
    }

    pub fn claim_inbox_files_for_instance(
        &self,
        workspace_id: &str,
        instance_id: &str,
        records: &[InboxFileRecord],
    ) -> Result<(), String> {
        if !self.configured_roots.contains_key(workspace_id) {
            return self.claim_inbox_files(workspace_id, records);
        }
        if records.is_empty() {
            return Err("Select at least one Inbox file to attach.".to_string());
        }
        let root = self.ensure_workspace(workspace_id)?;
        let layout = self.layout(workspace_id)?;
        let destination_directory = external_instance_directory(&root, layout, instance_id, "active")?;
        ensure_managed_directory(&root, &destination_directory)?;
        let mut identities = HashSet::with_capacity(records.len());
        let mut moves = Vec::with_capacity(records.len());
        for record in records {
            if record.status != "inbox" || !identities.insert(record.id.as_str()) {
                return Err("Every batch member must be a distinct live Inbox file.".to_string());
            }
            let source = external_inbox_path(&root, record, "inbox")?;
            let destination = destination_directory.join(readable_attachment_name(
                &record.original_name,
                &record.id,
                &record.stored_name,
            )?);
            ensure_regular_file(&source, "Inbox file")?;
            if destination.exists() {
                return Err("Managed file destination is already occupied.".to_string());
            }
            moves.push((source, destination));
        }
        move_paths_atomically(&moves)
    }

    pub fn rollback_inbox_claim_batch_for_instance(
        &self,
        workspace_id: &str,
        instance_id: &str,
        records: &[InboxFileRecord],
    ) -> Result<(), String> {
        if !self.configured_roots.contains_key(workspace_id) {
            return self.rollback_inbox_claim_batch(workspace_id, records);
        }
        let root = self.ensure_workspace(workspace_id)?;
        let layout = self.layout(workspace_id)?;
        let source_directory = external_instance_directory(&root, layout, instance_id, "active")?;
        let moves = records
            .iter()
            .rev()
            .map(|record| {
                Ok((
                    source_directory.join(readable_attachment_name(
                        &record.original_name,
                        &record.id,
                        &record.stored_name,
                    )?),
                    external_inbox_path(&root, record, "inbox")?,
                ))
            })
            .collect::<Result<Vec<_>, String>>()?;
        move_paths_atomically(&moves)
    }

    pub fn claim_inbox_file(&self, workspace_id:&str, record:&InboxFileRecord)->Result<(),String>{
        if record.status!="inbox"{
            return Err("Only a live Inbox file can be attached to an Instance.".to_string());
        }
        self.move_named_record(
            workspace_id,&record.id,&record.stored_name,INBOX_DIRECTORY,ACTIVE_DIRECTORY
        )
    }

    pub fn claim_inbox_files(
        &self,workspace_id:&str,records:&[InboxFileRecord]
    )->Result<(),String>{
        if records.is_empty(){
            return Err("Select at least one Inbox file to attach.".to_string());
        }
        let mut identities=HashSet::with_capacity(records.len());
        let mut moves=Vec::with_capacity(records.len());
        for record in records{
            if record.status!="inbox"||!identities.insert(record.id.as_str()){
                return Err("Every batch member must be a distinct live Inbox file.".to_string());
            }
            moves.push(self.named_move_paths(
                workspace_id,&record.id,&record.stored_name,INBOX_DIRECTORY,ACTIVE_DIRECTORY
            )?);
        }
        let mut claimed=Vec::with_capacity(records.len());
        for (record,(source,destination)) in records.iter().zip(moves){
            if let Err(error)=fs::rename(source,destination).map_err(storage_error){
                let rollback_failures=self.rollback_inbox_claims(
                    workspace_id,claimed.into_iter().rev()
                );
                return match rollback_failures{
                    Ok(())=>Err(error),
                    Err(rollback)=>Err(format!(
                        "{error} The partial Inbox batch rollback also failed: {rollback}"
                    )),
                };
            }
            claimed.push(record);
        }
        Ok(())
    }

    pub fn rollback_inbox_claim(&self, workspace_id:&str, record:&InboxFileRecord)->Result<(),String>{
        self.move_named_record(
            workspace_id,&record.id,&record.stored_name,ACTIVE_DIRECTORY,INBOX_DIRECTORY
        )
    }

    pub fn rollback_inbox_claim_batch(
        &self,workspace_id:&str,records:&[InboxFileRecord]
    )->Result<(),String>{
        self.rollback_inbox_claims(workspace_id,records.iter().rev())
    }

    fn rollback_inbox_claims<'a,I>(
        &self,workspace_id:&str,records:I
    )->Result<(),String>
    where I:IntoIterator<Item=&'a InboxFileRecord>{
        let failures=records.into_iter().filter_map(|record|{
            self.rollback_inbox_claim(workspace_id,record).err().map(|error|
                format!("{}: {error}",record.original_name)
            )
        }).collect::<Vec<_>>();
        if failures.is_empty(){Ok(())}else{Err(failures.join("; "))}
    }

    pub fn rollback_state_move(
        &self,
        workspace_id: &str,
        record: &AttachmentRecord,
        attempted_status: &str,
    ) {
        if self.configured_roots.contains_key(workspace_id) {
            let (from, to) = if attempted_status == "archived" {
                ("archived", "active")
            } else {
                ("active", "archived")
            };
            let _ = self.move_external_attachment_unchecked(workspace_id, record, from, to);
            return;
        }
        let (from, to) = if attempted_status == "archived" {
            (ARCHIVE_DIRECTORY, ACTIVE_DIRECTORY)
        } else {
            (ACTIVE_DIRECTORY, ARCHIVE_DIRECTORY)
        };
        if let Ok(root) = self.ensure_workspace(workspace_id) {
            let source = root.join(from).join(&record.stored_name);
            let destination = root.join(to).join(&record.stored_name);
            if source.is_file() && !destination.exists() {
                let _ = fs::rename(source, destination);
            }
        }
    }

    pub fn rollback_inbox_state_move(
        &self,workspace_id:&str,record:&InboxFileRecord,attempted_status:&str
    )->Result<(),String>{
        if self.configured_roots.contains_key(workspace_id) {
            let (from, to) = if attempted_status == "archived" {
                ("archived", "inbox")
            } else {
                ("inbox", "archived")
            };
            return self.move_external_inbox_unchecked(workspace_id, record, from, to);
        }
        let (from,to)=if attempted_status=="archived"{
            (INBOX_ARCHIVE_DIRECTORY,INBOX_DIRECTORY)
        }else{
            (INBOX_DIRECTORY,INBOX_ARCHIVE_DIRECTORY)
        };
        self.move_named_record(workspace_id,&record.id,&record.stored_name,from,to)
    }

    pub fn stage_permanent_delete(
        &self,
        workspace_id: &str,
        record: &AttachmentRecord,
    ) -> Result<PathBuf, String> {
        if record.status != "archived" {
            return Err("Only an archived attachment can be permanently deleted.".to_string());
        }
        if self.configured_roots.contains_key(workspace_id) {
            let root = self.ensure_workspace(workspace_id)?;
            let layout = self.layout(workspace_id)?;
            let expected_source = external_attachment_path(&root, layout, record, "archived")?;
            let source = resolve_external_file(&root, &expected_source, &record.id, "Archived attachment")?;
            let staged = private_subdirectory(&root, DELETE_DIRECTORY)
                .join(readable_attachment_name(&record.original_name, &record.id, &record.stored_name)?);
            ensure_regular_file(&source, "Archived attachment")?;
            if staged.exists() {
                return Err("Attachment deletion staging is already occupied.".to_string());
            }
            fs::rename(&source, &staged).map_err(storage_error)?;
            return Ok(staged);
        }
        let root = self.ensure_workspace(workspace_id)?;
        validate_stored_name(&record.id, &record.stored_name)?;
        let source = root.join(ARCHIVE_DIRECTORY).join(&record.stored_name);
        let staged = root.join(DELETE_DIRECTORY).join(&record.stored_name);
        ensure_regular_file(&source, "Archived attachment")?;
        if staged.exists() {
            return Err("Attachment deletion staging is already occupied.".to_string());
        }
        fs::rename(&source, &staged).map_err(storage_error)?;
        Ok(staged)
    }

    pub fn rollback_permanent_delete(
        &self,
        workspace_id: &str,
        record: &AttachmentRecord,
        staged: &Path,
    ) {
        if self.configured_roots.contains_key(workspace_id) {
            if let (Ok(root), Ok(layout)) = (self.ensure_workspace(workspace_id), self.layout(workspace_id)) {
                if let Ok(destination) = external_attachment_path(&root, layout, record, "archived") {
                    if let Some(parent) = destination.parent() {
                        let _ = ensure_managed_directory(&root, parent);
                    }
                    if staged.is_file() && !destination.exists() {
                        let _ = fs::rename(staged, destination);
                    }
                }
            }
            return;
        }
        if let Ok(root) = self.ensure_workspace(workspace_id) {
            let destination = root.join(ARCHIVE_DIRECTORY).join(&record.stored_name);
            if staged.is_file() && !destination.exists() {
                let _ = fs::rename(staged, destination);
            }
        }
    }

    pub fn finish_permanent_delete(&self, staged: &Path) -> Result<(), String> {
        match fs::remove_file(staged) {
            Ok(()) => Ok(()),
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
            Err(error) => Err(storage_error(error)),
        }
    }

    pub fn stage_inbox_permanent_delete(
        &self,workspace_id:&str,record:&InboxFileRecord
    )->Result<PathBuf,String>{
        if record.status!="archived"{
            return Err("Only an archived Inbox file can be permanently deleted.".to_string());
        }
        if self.configured_roots.contains_key(workspace_id) {
            let root = self.ensure_workspace(workspace_id)?;
            let expected_source = external_inbox_path(&root, record, "archived")?;
            let source = resolve_external_file(&root, &expected_source, &record.id, "Archived Inbox file")?;
            let staged = private_subdirectory(&root, DELETE_DIRECTORY)
                .join(readable_attachment_name(&record.original_name, &record.id, &record.stored_name)?);
            ensure_regular_file(&source, "Archived Inbox file")?;
            if staged.exists() {
                return Err("Managed file deletion staging is already occupied.".to_string());
            }
            fs::rename(&source, &staged).map_err(storage_error)?;
            return Ok(staged);
        }
        self.stage_named_delete(workspace_id,&record.id,&record.stored_name,INBOX_ARCHIVE_DIRECTORY)
    }

    pub fn rollback_inbox_permanent_delete(
        &self,workspace_id:&str,record:&InboxFileRecord,staged:&Path
    )->Result<(),String>{
        if self.configured_roots.contains_key(workspace_id) {
            let root = self.ensure_workspace(workspace_id)?;
            let destination = external_inbox_path(&root, record, "archived")?;
            if !staged.is_file() {
                return Err("Inbox deletion staging is missing its managed file.".to_string());
            }
            if destination.exists() {
                return Err("Inbox archive destination is already occupied.".to_string());
            }
            fs::rename(staged, destination).map_err(storage_error)?;
            return Ok(());
        }
        let root=self.ensure_workspace(workspace_id)?;
        let destination=root.join(INBOX_ARCHIVE_DIRECTORY).join(&record.stored_name);
        if !staged.is_file(){
            return Err("Inbox deletion staging is missing its managed file.".to_string());
        }
        if destination.exists(){
            return Err("Inbox archive destination is already occupied.".to_string());
        }
        fs::rename(staged,destination).map_err(storage_error)
    }

    pub fn file_path(&self, workspace_id: &str, record: &AttachmentRecord) -> Result<PathBuf, String> {
        if self.configured_roots.contains_key(workspace_id) {
            let root = self.ensure_workspace(workspace_id)?;
            let layout = self.layout(workspace_id)?;
            let expected = external_attachment_path(&root, layout, record, &record.status)?;
            return resolve_external_file(&root, &expected, &record.id, "Attachment");
        }
        let root = self.ensure_workspace(workspace_id)?;
        validate_stored_name(&record.id, &record.stored_name)?;
        let directory = status_directory(&record.status)?;
        let path = root.join(directory).join(&record.stored_name);
        ensure_regular_file(&path, "Attachment")?;
        let canonical_root = fs::canonicalize(&root).map_err(storage_error)?;
        let canonical_path = fs::canonicalize(&path).map_err(storage_error)?;
        if !canonical_path.starts_with(&canonical_root) {
            return Err("Attachment resolves outside its managed workspace.".to_string());
        }
        Ok(path)
    }

    pub fn inbox_file_path(&self,workspace_id:&str,record:&InboxFileRecord)->Result<PathBuf,String>{
        if self.configured_roots.contains_key(workspace_id) {
            let root = self.ensure_workspace(workspace_id)?;
            let expected = external_inbox_path(&root, record, &record.status)?;
            return resolve_external_file(&root, &expected, &record.id, "Inbox file");
        }
        let directory=inbox_status_directory(&record.status)?;
        self.named_file_path(workspace_id,&record.id,&record.stored_name,directory)
    }

    pub fn reconcile(
        &self,workspace_id:&str,records:&[AttachmentRecord],inbox_files:&[InboxFileRecord]
    )->Result<(),String>{
        if self.configured_roots.contains_key(workspace_id) {
            return self.reconcile_external(workspace_id, records, inbox_files);
        }
        let root = self.ensure_workspace(workspace_id)?;
        let records_by_name: HashMap<_, _> = records
            .iter()
            .map(|record| (record.stored_name.as_str(), record))
            .collect();
        let inbox_by_name:HashMap<_,_>=inbox_files
            .iter()
            .map(|record|(record.stored_name.as_str(),record))
            .collect();
        // Resolve the permanent-delete crash boundary first. If metadata still
        // names the archived attachment, deletion did not commit and its bytes
        // are restored. Otherwise the committed deletion is completed.
        let deleting = root.join(DELETE_DIRECTORY);
        for path in regular_children(&deleting)? {
            let Some(name) = path.file_name().and_then(|value| value.to_str()) else {
                return Err("Attachment deletion staging contains an invalid filename.".to_string());
            };
            if records_by_name.contains_key(name)&&inbox_by_name.contains_key(name){
                return Err("Deletion staging has a cross-lifecycle file identity collision.".to_string());
            }
            if let Some(record) = records_by_name.get(name) {
                if record.status != "archived" {
                    return Err("Deletion staging references an attachment that is not archived.".to_string());
                }
                let destination = root.join(ARCHIVE_DIRECTORY).join(name);
                if destination.exists() {
                    return Err("Archived attachment and deletion staging both exist.".to_string());
                }
                fs::rename(path, destination).map_err(storage_error)?;
            } else if let Some(record)=inbox_by_name.get(name){
                if record.status!="archived"{
                    return Err("Deletion staging references an Inbox file that is not archived.".to_string());
                }
                let destination=root.join(INBOX_ARCHIVE_DIRECTORY).join(name);
                if destination.exists(){
                    return Err("Archived Inbox file and deletion staging both exist.".to_string());
                }
                fs::rename(path,destination).map_err(storage_error)?;
            }else {
                fs::remove_file(path).map_err(storage_error)?;
            }
        }
        for record in records {
            let expected_directory = status_directory(&record.status)?;
            let alternate_directories:&[&str] = if expected_directory == ACTIVE_DIRECTORY {
                // `inbox` is also a safe recovery source for an owned active
                // record if the metadata commit succeeded but a prior runtime
                // rolled back the physical claim after misreading its result.
                &[ARCHIVE_DIRECTORY,INBOX_DIRECTORY]
            } else {
                &[ACTIVE_DIRECTORY]
            };
            reconcile_managed_record(
                &root,&record.id,&record.stored_name,&record.original_name,record.size_bytes,
                expected_directory,alternate_directories,
            )?;
        }
        for record in inbox_files{
            let expected=inbox_status_directory(&record.status)?;
            let alternates:Vec<&str>=if record.status=="inbox"{
                // `active` is a possible pre-commit crash boundary while an
                // Inbox identity is being claimed by its first and only owner.
                vec![INBOX_ARCHIVE_DIRECTORY,ACTIVE_DIRECTORY]
            }else{
                vec![INBOX_DIRECTORY]
            };
            reconcile_managed_record(
                &root,&record.id,&record.stored_name,&record.original_name,record.size_bytes,
                expected,&alternates,
            )?;
        }

        let known:HashSet<_>=records.iter().map(|record|record.stored_name.as_str())
            .chain(inbox_files.iter().map(|record|record.stored_name.as_str())).collect();
        for directory in [ACTIVE_DIRECTORY,ARCHIVE_DIRECTORY,INBOX_DIRECTORY,INBOX_ARCHIVE_DIRECTORY] {
            for path in regular_children(&root.join(directory))? {
                let Some(name) = path.file_name().and_then(|value| value.to_str()) else { continue };
                if known.contains(name) { continue; }
                let recovery = unique_recovery_path(&root.join(RECOVERY_DIRECTORY), name);
                fs::rename(path, recovery).map_err(storage_error)?;
            }
        }
        clear_import_staging(&root.join(IMPORT_DIRECTORY))?;
        Ok(())
    }

    pub fn deep_audit(
        &self,workspace_id:&str,records:&[AttachmentRecord],inbox_files:&[InboxFileRecord]
    )->Result<Vec<String>,String>{
        let mut failures = Vec::new();
        for record in records {
            match self.file_path(workspace_id, record) {
                Ok(path) => match checksum_file(&path) {
                    Ok((size, checksum)) => {
                        if size != record.size_bytes || checksum != record.checksum_sha256 {
                            failures.push(format!("{} failed its size or checksum verification.", record.original_name));
                        }
                    }
                    Err(error) => failures.push(format!("{}: {error}", record.original_name)),
                },
                Err(error) => failures.push(format!("{}: {error}", record.original_name)),
            }
        }
        for record in inbox_files{
            match self.inbox_file_path(workspace_id,record){
                Ok(path)=>match checksum_file(&path){
                    Ok((size,checksum))=>{
                        if size!=record.size_bytes||checksum!=record.checksum_sha256{
                            failures.push(format!("{} failed its size or checksum verification.",record.original_name));
                        }
                    }
                    Err(error)=>failures.push(format!("{}: {error}",record.original_name)),
                },
                Err(error)=>failures.push(format!("{}: {error}",record.original_name)),
            }
        }
        Ok(failures)
    }

    fn layout(&self, workspace_id: &str) -> Result<&WorkspaceLayout, String> {
        self.layouts.get(workspace_id).ok_or_else(|| {
            "The configured workspace file hierarchy is not available yet.".to_string()
        })
    }

    fn move_external_attachment(
        &self,
        workspace_id: &str,
        record: &AttachmentRecord,
        expected_status: &str,
        next_status: &str,
    ) -> Result<(), String> {
        if record.status != expected_status {
            return Err(format!("Attachment must be {expected_status} before this operation."));
        }
        self.move_external_attachment_unchecked(
            workspace_id,
            record,
            expected_status,
            next_status,
        )
    }

    fn move_external_attachment_unchecked(
        &self,
        workspace_id: &str,
        record: &AttachmentRecord,
        expected_status: &str,
        next_status: &str,
    ) -> Result<(), String> {
        let root = self.ensure_workspace(workspace_id)?;
        let layout = self.layout(workspace_id)?;
        let expected_source = external_attachment_path(&root, layout, record, expected_status)?;
        let source = resolve_external_file(&root, &expected_source, &record.id, "Attachment")?;
        let destination = external_attachment_path(&root, layout, record, next_status)?;
        move_one_managed_file(&root, source, destination)
    }

    fn move_external_inbox(
        &self,
        workspace_id: &str,
        record: &InboxFileRecord,
        expected_status: &str,
        next_status: &str,
    ) -> Result<(), String> {
        if record.status != expected_status {
            return Err(format!("Inbox file must be {expected_status} before this operation."));
        }
        self.move_external_inbox_unchecked(workspace_id, record, expected_status, next_status)
    }

    fn move_external_inbox_unchecked(
        &self,
        workspace_id: &str,
        record: &InboxFileRecord,
        expected_status: &str,
        next_status: &str,
    ) -> Result<(), String> {
        let root = self.ensure_workspace(workspace_id)?;
        let expected_source = external_inbox_path(&root, record, expected_status)?;
        let source = resolve_external_file(&root, &expected_source, &record.id, "Inbox file")?;
        let destination = external_inbox_path(&root, record, next_status)?;
        move_one_managed_file(&root, source, destination)
    }

    fn reconcile_external(
        &self,
        workspace_id: &str,
        records: &[AttachmentRecord],
        inbox_files: &[InboxFileRecord],
    ) -> Result<(), String> {
        let root = self.ensure_workspace(workspace_id)?;
        let layout = self.layout(workspace_id)?;
        let mut moves = Vec::new();
        let mut expected_files = Vec::new();

        for record in records {
            let expected = external_attachment_path(&root, layout, record, &record.status)?;
            if let Some(source) = plan_external_reconciliation(
                &root,
                &expected,
                &record.id,
                &record.stored_name,
                &record.original_name,
                record.size_bytes,
            )? {
                moves.push((source, expected.clone()));
            }
            expected_files.push((expected, record.original_name.as_str(), record.size_bytes));
        }
        for record in inbox_files {
            let expected = external_inbox_path(&root, record, &record.status)?;
            if let Some(source) = plan_external_reconciliation(
                &root,
                &expected,
                &record.id,
                &record.stored_name,
                &record.original_name,
                record.size_bytes,
            )? {
                moves.push((source, expected.clone()));
            }
            expected_files.push((expected, record.original_name.as_str(), record.size_bytes));
        }
        for (_, destination) in &moves {
            let parent = destination.parent().ok_or_else(|| {
                "Managed destination has no parent directory.".to_string()
            })?;
            ensure_managed_directory(&root, parent)?;
        }
        move_paths_atomically(&moves)?;
        for (path, original_name, size_bytes) in expected_files {
            ensure_regular_file(&path, "Managed file")?;
            ensure_file_contained(&root, &path)?;
            if fs::metadata(&path).map_err(storage_error)?.len() != size_bytes as u64 {
                // Best-effort physical rollback keeps the prior readable
                // hierarchy authoritative if post-move verification fails.
                let rollback = moves
                    .iter()
                    .rev()
                    .map(|(source, destination)| (destination.clone(), source.clone()))
                    .collect::<Vec<_>>();
                let _ = move_paths_atomically(&rollback);
                return Err(format!(
                    "Managed file size does not match its record: {original_name}."
                ));
            }
        }

        // Known records staged before a failed metadata commit were restored
        // above through their stable IDs. Anything left in this private-only
        // directory is therefore a deletion whose metadata commit succeeded.
        let deleting = private_subdirectory(&root, DELETE_DIRECTORY);
        for path in regular_children_ignoring_directories(&deleting)? {
            fs::remove_file(path).map_err(storage_error)?;
        }
        clear_external_import_staging(&private_subdirectory(&root, IMPORT_DIRECTORY))?;
        Ok(())
    }

    fn move_record(
        &self,
        workspace_id: &str,
        record: &AttachmentRecord,
        expected_status: &str,
        next_status: &str,
    ) -> Result<(), String> {
        if record.status != expected_status {
            return Err(format!("Attachment must be {expected_status} before this operation."));
        }
        self.move_named_record(
            workspace_id,&record.id,&record.stored_name,
            status_directory(expected_status)?,status_directory(next_status)?,
        )
    }

    fn move_inbox_record(
        &self,workspace_id:&str,record:&InboxFileRecord,expected_status:&str,next_status:&str
    )->Result<(),String>{
        if record.status!=expected_status{
            return Err(format!("Inbox file must be {expected_status} before this operation."));
        }
        self.move_named_record(
            workspace_id,&record.id,&record.stored_name,
            inbox_status_directory(expected_status)?,inbox_status_directory(next_status)?,
        )
    }

    fn move_named_record(
        &self,workspace_id:&str,id:&str,stored_name:&str,from:&str,to:&str
    )->Result<(),String>{
        let (source,destination)=self.named_move_paths(
            workspace_id,id,stored_name,from,to
        )?;
        fs::rename(source,destination).map_err(storage_error)
    }

    fn named_move_paths(
        &self,workspace_id:&str,id:&str,stored_name:&str,from:&str,to:&str
    )->Result<(PathBuf,PathBuf),String>{
        let root=self.ensure_workspace(workspace_id)?;
        validate_stored_name(id,stored_name)?;
        let source=root.join(from).join(stored_name);
        let destination=root.join(to).join(stored_name);
        ensure_regular_file(&source,"Managed file")?;
        if destination.exists(){
            return Err("Managed file destination is already occupied.".to_string());
        }
        Ok((source,destination))
    }

    fn stage_named_delete(
        &self,workspace_id:&str,id:&str,stored_name:&str,source_directory:&str
    )->Result<PathBuf,String>{
        let root=self.ensure_workspace(workspace_id)?;
        validate_stored_name(id,stored_name)?;
        let source=root.join(source_directory).join(stored_name);
        let staged=root.join(DELETE_DIRECTORY).join(stored_name);
        ensure_regular_file(&source,"Archived managed file")?;
        if staged.exists(){
            return Err("Managed file deletion staging is already occupied.".to_string());
        }
        fs::rename(source,&staged).map_err(storage_error)?;
        Ok(staged)
    }

    fn named_file_path(
        &self,workspace_id:&str,id:&str,stored_name:&str,directory:&str
    )->Result<PathBuf,String>{
        let root=self.ensure_workspace(workspace_id)?;
        validate_stored_name(id,stored_name)?;
        let path=root.join(directory).join(stored_name);
        ensure_regular_file(&path,"Managed file")?;
        let canonical_root=fs::canonicalize(&root).map_err(storage_error)?;
        let canonical_path=fs::canonicalize(&path).map_err(storage_error)?;
        if !canonical_path.starts_with(&canonical_root){
            return Err("Managed file resolves outside its workspace.".to_string());
        }
        Ok(path)
    }
}

pub fn attachment_directory_for(workspaces_directory: &Path, workspace_id: &str) -> Result<PathBuf, String> {
    validate_workspace_id(workspace_id)?;
    Ok(workspaces_directory.join(format!("{workspace_id}.attachments")))
}

pub fn attachment_deletion_staging_path(path: &Path) -> Result<PathBuf, String> {
    let Some(name) = path.file_name() else {
        return Err("Workspace attachment path has no filename.".to_string());
    };
    let mut staged = name.to_os_string();
    staged.push(".deleting");
    Ok(path.with_file_name(staged))
}

impl WorkspaceLayout {
    fn from_state(state: &WorkspaceState) -> Result<Self, String> {
        let templates = state
            .templates
            .iter()
            .map(|template| (template.id.as_str(), template))
            .collect::<HashMap<_, _>>();
        let mut template_lineages = HashMap::new();
        for template in &state.templates {
            let mut lineage = Vec::new();
            let mut seen = HashSet::new();
            let mut cursor = Some(template.id.as_str());
            while let Some(template_id) = cursor {
                if !seen.insert(template_id) {
                    return Err("Template hierarchy contains a cycle while arranging files.".to_string());
                }
                let current = templates.get(template_id).ok_or_else(|| {
                    "Template hierarchy references a missing parent while arranging files.".to_string()
                })?;
                lineage.push(readable_directory_segment(&current.name, &current.id)?);
                cursor = current.parent_template_id.as_deref();
            }
            lineage.reverse();
            template_lineages.insert(template.id.clone(), lineage);
        }
        let mut instances = HashMap::new();
        for instance in &state.instances {
            let lineage = template_lineages.get(&instance.template_id).ok_or_else(|| {
                "An Instance references a missing Template while arranging files.".to_string()
            })?;
            instances.insert(
                instance.id.clone(),
                (
                    lineage.clone(),
                    readable_directory_segment(&instance.name, &instance.id)?,
                ),
            );
        }
        Ok(Self { template_lineages, instances })
    }
}

fn validate_selected_root(selected_root: &Path, workspace_id: &str) -> Result<PathBuf, String> {
    let metadata = fs::metadata(selected_root).map_err(|error| {
        format!("The selected Working Files directory is unavailable: {error}")
    })?;
    if !metadata.is_dir() {
        return Err("The selected Working Files location must be a directory.".to_string());
    }
    let canonical_root = fs::canonicalize(selected_root).map_err(storage_error)?;
    let entries = fs::read_dir(&canonical_root)
        .map_err(storage_error)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(storage_error)?;
    if entries.is_empty() {
        return Ok(canonical_root);
    }
    let private = canonical_root.join(PRIVATE_DIRECTORY);
    reject_symlink_if_present(&private, "Clade private directory")?;
    let marker_path = private.join(MARKER_FILE);
    ensure_regular_file(&marker_path, "Clade workspace marker").map_err(|_| {
        "Choose an empty directory or this workspace's existing Clade Working Files directory."
            .to_string()
    })?;
    let marker: WorkspaceRootMarker = serde_json::from_slice(
        &fs::read(&marker_path).map_err(storage_error)?,
    )
    .map_err(|_| "The selected directory has an invalid Clade workspace marker.".to_string())?;
    if marker.version != EXTERNAL_LAYOUT_VERSION || marker.workspace_id != workspace_id {
        return Err("The selected directory belongs to a different Clade workspace.".to_string());
    }
    Ok(canonical_root)
}

fn initialise_external_workspace(root: &Path, workspace_id: &str) -> Result<(), String> {
    if !root.is_dir() {
        return Err("The configured Working Files directory is unavailable.".to_string());
    }
    for directory in [
        root.join(EXTERNAL_INBOX_DIRECTORY),
        root.join(EXTERNAL_TEMPLATES_DIRECTORY),
        root.join(EXTERNAL_ARCHIVE_DIRECTORY).join(EXTERNAL_INBOX_DIRECTORY),
        root.join(EXTERNAL_ARCHIVE_DIRECTORY).join(EXTERNAL_TEMPLATES_DIRECTORY),
        private_subdirectory(root, IMPORT_DIRECTORY),
        private_subdirectory(root, DELETE_DIRECTORY),
        private_subdirectory(root, RECOVERY_DIRECTORY),
    ] {
        ensure_managed_directory(root, &directory)?;
    }
    let marker_path = root.join(PRIVATE_DIRECTORY).join(MARKER_FILE);
    if marker_path.exists() {
        ensure_regular_file(&marker_path, "Clade workspace marker")?;
        let marker: WorkspaceRootMarker = serde_json::from_slice(
            &fs::read(&marker_path).map_err(storage_error)?,
        )
        .map_err(|_| "The configured directory has an invalid Clade workspace marker.".to_string())?;
        if marker.version != EXTERNAL_LAYOUT_VERSION || marker.workspace_id != workspace_id {
            return Err("The configured directory belongs to a different Clade workspace.".to_string());
        }
    } else {
        let marker = WorkspaceRootMarker {
            version: EXTERNAL_LAYOUT_VERSION,
            workspace_id: workspace_id.to_string(),
        };
        let bytes = serde_json::to_vec_pretty(&marker)
            .map_err(|error| format!("Could not serialize the workspace marker: {error}"))?;
        let mut file = OpenOptions::new()
            .create_new(true)
            .write(true)
            .open(&marker_path)
            .map_err(storage_error)?;
        file.write_all(&bytes).map_err(storage_error)?;
        file.sync_all().map_err(storage_error)?;
    }
    Ok(())
}

fn ensure_external_workspace(root: &Path, workspace_id: &str) -> Result<(), String> {
    if !root.exists() {
        return Err(format!(
            "The configured Working Files directory is unavailable: {}",
            root.display()
        ));
    }
    let resolved = fs::canonicalize(root).map_err(storage_error)?;
    if resolved != root {
        return Err(
            "The configured Working Files directory no longer resolves to its pinned location. Choose it again before file operations."
                .to_string(),
        );
    }
    let marker_path = root.join(PRIVATE_DIRECTORY).join(MARKER_FILE);
    ensure_regular_file(&marker_path, "Clade workspace marker").map_err(|_| {
        "The configured Working Files directory is missing its Clade workspace marker. Choose the directory again or select a new one."
            .to_string()
    })?;
    initialise_external_workspace(root, workspace_id)
}

fn private_subdirectory(root: &Path, name: &str) -> PathBuf {
    root.join(PRIVATE_DIRECTORY).join(name.trim_start_matches('.'))
}

fn import_directory(root: &Path, external: bool) -> PathBuf {
    if external {
        private_subdirectory(root, IMPORT_DIRECTORY)
    } else {
        root.join(IMPORT_DIRECTORY)
    }
}

fn external_instance_directory(
    root: &Path,
    layout: &WorkspaceLayout,
    instance_id: &str,
    status: &str,
) -> Result<PathBuf, String> {
    let (lineage, instance_segment) = layout.instances.get(instance_id).ok_or_else(|| {
        "The attachment owner is missing from the workspace file hierarchy.".to_string()
    })?;
    let mut path = match status {
        "active" => root.join(EXTERNAL_TEMPLATES_DIRECTORY),
        "archived" => root
            .join(EXTERNAL_ARCHIVE_DIRECTORY)
            .join(EXTERNAL_TEMPLATES_DIRECTORY),
        _ => return Err("Attachment status is invalid.".to_string()),
    };
    for segment in lineage {
        path.push(segment);
    }
    path.push(EXTERNAL_INSTANCES_DIRECTORY);
    path.push(instance_segment);
    Ok(path)
}

fn external_attachment_path(
    root: &Path,
    layout: &WorkspaceLayout,
    record: &AttachmentRecord,
    status: &str,
) -> Result<PathBuf, String> {
    Ok(external_instance_directory(root, layout, &record.instance_id, status)?.join(
        readable_attachment_name(&record.original_name, &record.id, &record.stored_name)?,
    ))
}

fn external_inbox_path(
    root: &Path,
    record: &InboxFileRecord,
    status: &str,
) -> Result<PathBuf, String> {
    let directory = match status {
        "inbox" => root.join(EXTERNAL_INBOX_DIRECTORY),
        "archived" => root
            .join(EXTERNAL_ARCHIVE_DIRECTORY)
            .join(EXTERNAL_INBOX_DIRECTORY),
        _ => return Err("Inbox file status is invalid.".to_string()),
    };
    Ok(directory.join(readable_attachment_name(
        &record.original_name,
        &record.id,
        &record.stored_name,
    )?))
}

fn readable_directory_segment(name: &str, id: &str) -> Result<String, String> {
    validate_readable_identity(id)?;
    Ok(format!("{} [{id}]", sanitise_windows_segment(name, "Untitled")))
}

fn readable_attachment_name(
    original_name: &str,
    id: &str,
    stored_name: &str,
) -> Result<String, String> {
    validate_attachment_id(id)?;
    validate_stored_name(id, stored_name)?;
    let stem = Path::new(original_name)
        .file_stem()
        .and_then(|value| value.to_str())
        .unwrap_or(original_name);
    let extension = &stored_name[id.len()..];
    Ok(format!(
        "{} [{id}]{extension}",
        sanitise_windows_segment(stem, "Attachment")
    ))
}

fn sanitise_windows_segment(value: &str, fallback: &str) -> String {
    let mut output = String::new();
    let mut previous_space = false;
    for character in value.chars().take(80) {
        let unsafe_character = character.is_control()
            || matches!(character, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*');
        let character = if unsafe_character { ' ' } else { character };
        if character.is_whitespace() {
            if !previous_space {
                output.push(' ');
            }
            previous_space = true;
        } else {
            output.push(character);
            previous_space = false;
        }
    }
    let trimmed = output
        .trim()
        .trim_end_matches(|character| character == '.' || character == ' ')
        .trim();
    if trimmed.is_empty() { fallback.to_string() } else { trimmed.to_string() }
}

fn validate_readable_identity(id: &str) -> Result<(), String> {
    if id.is_empty()
        || id.len() > 96
        || !id
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'_' | b'-'))
    {
        return Err("A stable object identity is unsafe for the file hierarchy.".to_string());
    }
    Ok(())
}

fn ensure_managed_directory(root: &Path, directory: &Path) -> Result<(), String> {
    let relative = directory
        .strip_prefix(root)
        .map_err(|_| "Managed directory escapes its configured root.".to_string())?;
    let canonical_root = fs::canonicalize(root).map_err(storage_error)?;
    let mut current = root.to_path_buf();
    for component in relative.components() {
        let Component::Normal(segment) = component else {
            return Err("Managed directory contains an unsafe path component.".to_string());
        };
        current.push(segment);
        reject_symlink_if_present(&current, "Managed Working Files directory")?;
        match fs::create_dir(&current) {
            Ok(()) => {}
            Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => {}
            Err(error) => return Err(storage_error(error)),
        }
        let metadata = fs::symlink_metadata(&current).map_err(storage_error)?;
        if metadata.file_type().is_symlink() || !metadata.is_dir() {
            return Err("Managed Working Files path must contain only real directories.".to_string());
        }
        let canonical = fs::canonicalize(&current).map_err(storage_error)?;
        if !canonical.starts_with(&canonical_root) {
            return Err("Managed Working Files directory escapes its configured root.".to_string());
        }
    }
    Ok(())
}

fn move_one_managed_file(root: &Path, source: PathBuf, destination: PathBuf) -> Result<(), String> {
    ensure_regular_file(&source, "Managed file")?;
    if destination.exists() {
        return Err("Managed file destination is already occupied.".to_string());
    }
    let parent = destination
        .parent()
        .ok_or_else(|| "Managed file destination has no parent directory.".to_string())?;
    ensure_managed_directory(root, parent)?;
    fs::rename(source, destination).map_err(storage_error)
}

fn move_paths_atomically(moves: &[(PathBuf, PathBuf)]) -> Result<(), String> {
    for (source, destination) in moves {
        ensure_regular_file(source, "Managed source file")?;
        if destination.exists() {
            return Err("Managed file destination is already occupied.".to_string());
        }
        let parent = destination
            .parent()
            .ok_or_else(|| "Managed destination has no parent directory.".to_string())?;
        let metadata = fs::symlink_metadata(parent).map_err(storage_error)?;
        if metadata.file_type().is_symlink() || !metadata.is_dir() {
            return Err("Managed destination parent must be a real directory.".to_string());
        }
    }
    let mut moved = Vec::new();
    for (source, destination) in moves {
        if let Err(error) = fs::rename(source, destination).map_err(storage_error) {
            for (published, original) in moved.into_iter().rev() {
                let _ = fs::rename(published, original);
            }
            return Err(error);
        }
        moved.push((destination.clone(), source.clone()));
    }
    Ok(())
}

fn copy_verified_managed_file(
    source: &Path,
    destination: &Path,
    expected_size: i64,
    expected_checksum: &str,
    created_files: &mut Vec<PathBuf>,
) -> Result<(), String> {
    ensure_regular_file(source, "Managed source file")?;
    if destination.exists() {
        ensure_regular_file(destination, "Managed destination file")?;
        let (size, checksum) = checksum_file(destination)?;
        if size == expected_size && checksum == expected_checksum {
            return Ok(());
        }
        return Err(format!(
            "The selected directory already contains different bytes at {}.",
            destination.display()
        ));
    }
    let root = destination
        .ancestors()
        .find(|path| path.join(PRIVATE_DIRECTORY).join(MARKER_FILE).is_file())
        .ok_or_else(|| "Managed destination is outside its marked workspace root.".to_string())?;
    let parent = destination
        .parent()
        .ok_or_else(|| "Managed destination has no parent directory.".to_string())?;
    ensure_managed_directory(root, parent)?;
    let (size, checksum) = copy_and_checksum(source, destination)?;
    if size != expected_size || checksum != expected_checksum {
        let _ = fs::remove_file(destination);
        return Err("Copied managed bytes failed checksum verification.".to_string());
    }
    created_files.push(destination.to_path_buf());
    Ok(())
}

fn verify_existing_destination(
    destination: &Path,
    expected_size: i64,
    expected_checksum: &str,
) -> Result<bool, String> {
    if !destination.exists() {
        return Ok(false);
    }
    ensure_regular_file(destination, "Managed destination file")?;
    let (size, checksum) = checksum_file(destination)?;
    if size != expected_size || checksum != expected_checksum {
        return Err(format!(
            "The selected directory already contains different bytes at {}.",
            destination.display()
        ));
    }
    Ok(true)
}

fn relocate_existing_target_file(
    root: &Path,
    destination: &Path,
    id: &str,
    expected_size: i64,
    expected_checksum: &str,
    relocated_files: &mut Vec<(PathBuf, PathBuf)>,
) -> Result<bool, String> {
    let candidates = external_candidates(root, id)?;
    let source = match candidates.as_slice() {
        [] => return Ok(false),
        [source] => source,
        _ => {
            return Err(format!(
                "Managed file {id} exists in multiple locations inside the selected Working Files directory."
            ))
        }
    };
    if !verify_existing_destination(source, expected_size, expected_checksum)? {
        return Ok(false);
    }
    let parent = destination
        .parent()
        .ok_or_else(|| "Managed destination has no parent directory.".to_string())?;
    ensure_managed_directory(root, parent)?;
    if destination.exists() {
        return Err("Managed file destination is already occupied.".to_string());
    }
    fs::rename(source, destination).map_err(storage_error)?;
    relocated_files.push((source.clone(), destination.to_path_buf()));
    Ok(true)
}

fn rollback_relocated_files(relocated_files: &[(PathBuf, PathBuf)]) -> Result<(), String> {
    let reverse = relocated_files
        .iter()
        .rev()
        .map(|(source, destination)| (destination.clone(), source.clone()))
        .collect::<Vec<_>>();
    move_paths_atomically(&reverse)
}

fn rollback_created_files(paths: &[PathBuf]) {
    for path in paths.iter().rev() {
        let _ = fs::remove_file(path);
    }
}

fn cleanup_initialised_empty_root(root: &Path) {
    let _ = fs::remove_file(root.join(PRIVATE_DIRECTORY).join(MARKER_FILE));
    for path in [
        private_subdirectory(root, IMPORT_DIRECTORY),
        private_subdirectory(root, DELETE_DIRECTORY),
        private_subdirectory(root, RECOVERY_DIRECTORY),
        root.join(PRIVATE_DIRECTORY),
        root.join(EXTERNAL_ARCHIVE_DIRECTORY)
            .join(EXTERNAL_INBOX_DIRECTORY),
        root.join(EXTERNAL_ARCHIVE_DIRECTORY)
            .join(EXTERNAL_TEMPLATES_DIRECTORY),
        root.join(EXTERNAL_ARCHIVE_DIRECTORY),
        root.join(EXTERNAL_INBOX_DIRECTORY),
        root.join(EXTERNAL_TEMPLATES_DIRECTORY),
    ] {
        // Remove only directories that are still empty. A user file created
        // concurrently is never erased during rollback.
        let _ = fs::remove_dir(path);
    }
}

fn copy_recovery_files(
    source: &Path,
    destination: &Path,
    created_files: &mut Vec<PathBuf>,
) -> Result<(), String> {
    if !source.exists() {
        return Ok(());
    }
    for entry in fs::read_dir(source).map_err(storage_error)? {
        let entry = entry.map_err(storage_error)?;
        let file_type = entry.file_type().map_err(storage_error)?;
        if file_type.is_symlink() {
            return Err("Clade recovery storage cannot contain symbolic links.".to_string());
        }
        if !file_type.is_file() {
            continue;
        }
        let original_destination = destination.join(entry.file_name());
        let target = if original_destination.exists() {
            ensure_regular_file(&original_destination, "Clade recovery destination")?;
            let source_digest = checksum_file(&entry.path())?;
            let destination_digest = checksum_file(&original_destination)?;
            if source_digest == destination_digest {
                continue;
            }
            unique_recovery_path(
                destination,
                &entry.file_name().to_string_lossy(),
            )
        } else {
            original_destination
        };
        let (size, checksum) = checksum_file(&entry.path())?;
        copy_verified_managed_file(&entry.path(), &target, size, &checksum, created_files)?;
    }
    Ok(())
}

fn resolve_external_file(root: &Path, expected: &Path, id: &str, label: &str) -> Result<PathBuf, String> {
    if expected.exists() {
        ensure_regular_file(expected, label)?;
        ensure_file_contained(root, expected)?;
        return Ok(expected.to_path_buf());
    }
    let candidates = external_candidates(root, id)?;
    match candidates.as_slice() {
        [candidate] => Ok(candidate.clone()),
        [] => Err(format!("{label} bytes are missing from the configured Working Files directory.")),
        _ => Err(format!("{label} exists in multiple locations inside the configured hierarchy.")),
    }
}

fn plan_external_reconciliation(
    root: &Path,
    expected: &Path,
    id: &str,
    stored_name: &str,
    original_name: &str,
    size_bytes: i64,
) -> Result<Option<PathBuf>, String> {
    validate_stored_name(id, stored_name)?;
    let mut candidates = external_candidates(root, id)?;
    if expected.exists() && !candidates.iter().any(|path| path == expected) {
        candidates.push(expected.to_path_buf());
    }
    candidates.sort();
    candidates.dedup();
    if expected.exists() && candidates.len() > 1 {
        return Err(format!("Managed file {id} exists in multiple locations."));
    }
    let source = if expected.exists() {
        expected.to_path_buf()
    } else {
        match candidates.as_slice() {
            [source] => source.clone(),
            [] => return Err(format!("Managed bytes are missing for {original_name}.")),
            _ => return Err(format!("Managed file {id} exists in multiple locations.")),
        }
    };
    ensure_regular_file(&source, "Managed file")?;
    ensure_file_contained(root, &source)?;
    let size = fs::metadata(&source).map_err(storage_error)?.len();
    if size != size_bytes as u64 {
        return Err(format!("Managed file size does not match its record: {original_name}."));
    }
    Ok((source.as_path() != expected).then_some(source))
}

fn external_candidates(root: &Path, id: &str) -> Result<Vec<PathBuf>, String> {
    validate_readable_identity(id)?;
    let mut files = Vec::new();
    for start in [
        root.join(EXTERNAL_INBOX_DIRECTORY),
        root.join(EXTERNAL_TEMPLATES_DIRECTORY),
        root.join(EXTERNAL_ARCHIVE_DIRECTORY),
        private_subdirectory(root, DELETE_DIRECTORY),
    ] {
        collect_known_candidates(root, &start, id, &mut files)?;
    }
    Ok(files)
}

fn collect_known_candidates(
    root: &Path,
    directory: &Path,
    id: &str,
    files: &mut Vec<PathBuf>,
) -> Result<(), String> {
    if !directory.exists() {
        return Ok(());
    }
    reject_symlink_if_present(directory, "Managed Working Files directory")?;
    ensure_contained_directory(root, directory)?;
    for entry in fs::read_dir(directory).map_err(storage_error)? {
        let entry = entry.map_err(storage_error)?;
        let file_type = entry.file_type().map_err(storage_error)?;
        if file_type.is_symlink() {
            return Err("Managed Working Files paths cannot contain symbolic links.".to_string());
        }
        if file_type.is_dir() {
            collect_known_candidates(root, &entry.path(), id, files)?;
        } else if file_type.is_file() && file_name_has_stable_id(&entry.path(), id) {
            files.push(entry.path());
        }
    }
    Ok(())
}

fn file_name_has_stable_id(path: &Path, id: &str) -> bool {
    path.file_stem()
        .and_then(|value| value.to_str())
        .is_some_and(|stem| stem.ends_with(&format!(" [{id}]")))
}

fn ensure_file_contained(root: &Path, path: &Path) -> Result<(), String> {
    let canonical_root = fs::canonicalize(root).map_err(storage_error)?;
    let canonical_path = fs::canonicalize(path).map_err(storage_error)?;
    if !canonical_path.starts_with(canonical_root) {
        return Err("Managed file resolves outside its configured workspace.".to_string());
    }
    Ok(())
}

fn regular_children_ignoring_directories(directory: &Path) -> Result<Vec<PathBuf>, String> {
    let mut files = Vec::new();
    for entry in fs::read_dir(directory).map_err(storage_error)? {
        let entry = entry.map_err(storage_error)?;
        let file_type = entry.file_type().map_err(storage_error)?;
        if file_type.is_symlink() {
            return Err("Clade private storage cannot contain symbolic links.".to_string());
        }
        if file_type.is_file() {
            files.push(entry.path());
        }
    }
    Ok(files)
}

fn clear_external_import_staging(directory: &Path) -> Result<(), String> {
    for entry in fs::read_dir(directory).map_err(storage_error)? {
        let entry = entry.map_err(storage_error)?;
        let file_type = entry.file_type().map_err(storage_error)?;
        if file_type.is_symlink() {
            return Err("Attachment import staging cannot contain a symbolic link.".to_string());
        }
        let name = entry.file_name().to_string_lossy().into_owned();
        if file_type.is_dir() && name.starts_with("batch_") {
            fs::remove_dir_all(entry.path()).map_err(storage_error)?;
        }
    }
    Ok(())
}

fn prepare_one(
    source: &Path,
    batch: &Path,
    destination_directory: &Path,
    readable_name: bool,
) -> Result<PreparedAttachment, String> {
    ensure_regular_file(source, "Selected attachment")?;
    let original_name = source
        .file_name()
        .and_then(|value| value.to_str())
        .filter(|value| !value.trim().is_empty())
        .ok_or_else(|| "Selected attachment has no valid filename.".to_string())?
        .to_string();
    if original_name.chars().any(char::is_control) {
        return Err("Attachment filenames cannot contain control characters.".to_string());
    }
    let id = format!("attachment_{}", Uuid::new_v4().simple());
    let extension = safe_extension(source);
    let stored_name = if extension.is_empty() { id.clone() } else { format!("{id}.{extension}") };
    validate_stored_name(&id, &stored_name)?;
    let stage_path = batch.join(&stored_name);
    let final_name = if readable_name {
        readable_attachment_name(&original_name, &id, &stored_name)?
    } else {
        stored_name.clone()
    };
    let final_path = destination_directory.join(final_name);
    let (size_bytes, checksum_sha256) = copy_and_checksum(source, &stage_path)?;
    let mime_type = mime_type_for_path(source);
    Ok(PreparedAttachment {
        id,
        original_name,
        stored_name,
        mime_type,
        size_bytes,
        checksum_sha256,
        stage_path,
        final_path,
    })
}

fn copy_and_checksum(source: &Path, destination: &Path) -> Result<(i64, String), String> {
    let mut input = File::open(source).map_err(storage_error)?;
    let mut output = OpenOptions::new()
        .create_new(true)
        .write(true)
        .open(destination)
        .map_err(storage_error)?;
    let mut digest = Sha256::new();
    let mut buffer = vec![0_u8; 1024 * 1024];
    let mut size = 0_u64;
    loop {
        let read = input.read(&mut buffer).map_err(storage_error)?;
        if read == 0 { break; }
        output.write_all(&buffer[..read]).map_err(storage_error)?;
        digest.update(&buffer[..read]);
        size = size.checked_add(read as u64).ok_or_else(|| "Attachment is too large to index.".to_string())?;
    }
    output.sync_all().map_err(storage_error)?;
    let size = i64::try_from(size).map_err(|_| "Attachment is too large to index.".to_string())?;
    Ok((size, format!("{:x}", digest.finalize())))
}

fn checksum_file(path: &Path) -> Result<(i64, String), String> {
    let mut input = File::open(path).map_err(storage_error)?;
    let mut digest = Sha256::new();
    let mut buffer = vec![0_u8; 1024 * 1024];
    let mut size = 0_u64;
    loop {
        let read = input.read(&mut buffer).map_err(storage_error)?;
        if read == 0 { break; }
        digest.update(&buffer[..read]);
        size = size.checked_add(read as u64).ok_or_else(|| "Attachment is too large to audit.".to_string())?;
    }
    Ok((i64::try_from(size).map_err(|_| "Attachment is too large to audit.".to_string())?, format!("{:x}", digest.finalize())))
}

fn safe_extension(path: &Path) -> String {
    path.extension()
        .and_then(|value| value.to_str())
        .filter(|value| !value.is_empty() && value.len() <= 16 && value.bytes().all(|byte| byte.is_ascii_alphanumeric()))
        .map(|value| value.to_ascii_lowercase())
        .unwrap_or_default()
}

fn mime_type_for_path(path: &Path) -> String {
    match safe_extension(path).as_str() {
        "pdf" => "application/pdf",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "bmp" => "image/bmp",
        "tif" | "tiff" => "image/tiff",
        "svg" => "image/svg+xml",
        "mp3" => "audio/mpeg",
        "wav" => "audio/wav",
        "m4a" => "audio/mp4",
        "ogg" | "oga" => "audio/ogg",
        "flac" => "audio/flac",
        "mp4" | "m4v" => "video/mp4",
        "webm" => "video/webm",
        "mov" => "video/quicktime",
        "avi" => "video/x-msvideo",
        "txt" | "md" => "text/plain",
        "json" => "application/json",
        "csv" => "text/csv",
        "zip" => "application/zip",
        _ => "application/octet-stream",
    }
    .to_string()
}

fn validate_stored_name(id: &str, stored_name: &str) -> Result<(), String> {
    validate_attachment_id(id)?;
    if !stored_name.starts_with(id) || stored_name.len() > id.len() + 17 {
        return Err("Attachment storage name does not match its stable identity.".to_string());
    }
    let suffix = &stored_name[id.len()..];
    if !suffix.is_empty()
        && !(suffix.starts_with('.')
            && suffix.len() > 1
            && suffix[1..].bytes().all(|byte| byte.is_ascii_alphanumeric()))
    {
        return Err("Attachment storage name contains an unsafe extension.".to_string());
    }
    if Path::new(stored_name).components().count() != 1
        || !matches!(Path::new(stored_name).components().next(), Some(Component::Normal(_)))
    {
        return Err("Attachment storage name is not path-safe.".to_string());
    }
    Ok(())
}

fn validate_attachment_id(id: &str) -> Result<(), String> {
    let token = id.strip_prefix("attachment_").ok_or_else(|| "Attachment identity is malformed.".to_string())?;
    if token.len() != 32 || !token.bytes().all(|byte| byte.is_ascii_hexdigit()) {
        return Err("Attachment identity is malformed.".to_string());
    }
    Ok(())
}

fn validate_workspace_id(id: &str) -> Result<(), String> {
    let token = id.strip_prefix("workspace_").ok_or_else(|| "Workspace identity is malformed.".to_string())?;
    if token.len() != 32 || !token.bytes().all(|byte| byte.is_ascii_hexdigit()) {
        return Err("Workspace identity is malformed.".to_string());
    }
    Ok(())
}

fn status_directory(status: &str) -> Result<&'static str, String> {
    match status {
        "active" => Ok(ACTIVE_DIRECTORY),
        "archived" => Ok(ARCHIVE_DIRECTORY),
        _ => Err("Attachment status is invalid.".to_string()),
    }
}

fn inbox_status_directory(status:&str)->Result<&'static str,String>{
    match status{
        "inbox"=>Ok(INBOX_DIRECTORY),
        "archived"=>Ok(INBOX_ARCHIVE_DIRECTORY),
        _=>Err("Inbox file status is invalid.".to_string()),
    }
}

fn reconcile_managed_record(
    root:&Path,id:&str,stored_name:&str,original_name:&str,size_bytes:i64,
    expected_directory:&str,alternate_directories:&[&str],
)->Result<(),String>{
    validate_stored_name(id,stored_name)?;
    let expected=root.join(expected_directory).join(stored_name);
    let alternates=alternate_directories.iter()
        .map(|directory|root.join(directory).join(stored_name))
        .filter(|path|path.exists())
        .collect::<Vec<_>>();
    if expected.exists()&&!alternates.is_empty(){
        return Err(format!("Managed file {id} exists in both expected and alternate storage."));
    }
    if !expected.exists(){
        match alternates.as_slice(){
            [alternate]=>fs::rename(alternate,&expected).map_err(storage_error)?,
            []=>return Err(format!("Managed bytes are missing for {original_name}.")),
            _=>return Err(format!("Managed file {id} exists in multiple alternate locations.")),
        }
    }
    ensure_regular_file(&expected,"Managed file")?;
    let size=fs::metadata(&expected).map_err(storage_error)?.len();
    if size!=size_bytes as u64{
        return Err(format!("Managed file size does not match its record: {original_name}."));
    }
    Ok(())
}

fn ensure_regular_file(path: &Path, label: &str) -> Result<(), String> {
    let metadata = fs::symlink_metadata(path).map_err(storage_error)?;
    if metadata.file_type().is_symlink() || !metadata.is_file() {
        return Err(format!("{label} must be a regular file, never a symbolic link."));
    }
    Ok(())
}

fn ensure_contained_directory(parent: &Path, child: &Path) -> Result<(), String> {
    let parent = fs::canonicalize(parent).map_err(storage_error)?;
    let child = fs::canonicalize(child).map_err(storage_error)?;
    if !child.starts_with(parent) {
        return Err("Managed attachment path resolves outside its workspace.".to_string());
    }
    Ok(())
}

fn reject_symlink_if_present(path: &Path, label: &str) -> Result<(), String> {
    match fs::symlink_metadata(path) {
        Ok(metadata) if metadata.file_type().is_symlink() => Err(format!("{label} cannot be a symbolic link.")),
        Ok(_) => Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(storage_error(error)),
    }
}

fn regular_children(directory: &Path) -> Result<Vec<PathBuf>, String> {
    let mut files = Vec::new();
    for entry in fs::read_dir(directory).map_err(storage_error)? {
        let entry = entry.map_err(storage_error)?;
        let metadata = entry.file_type().map_err(storage_error)?;
        if metadata.is_symlink() || !metadata.is_file() {
            return Err("Managed attachment directory contains a non-file entry.".to_string());
        }
        files.push(entry.path());
    }
    Ok(files)
}

fn clear_import_staging(directory: &Path) -> Result<(), String> {
    for entry in fs::read_dir(directory).map_err(storage_error)? {
        let entry = entry.map_err(storage_error)?;
        let file_type = entry.file_type().map_err(storage_error)?;
        if file_type.is_symlink() {
            return Err("Attachment import staging cannot contain a symbolic link.".to_string());
        }
        if file_type.is_dir() {
            fs::remove_dir_all(entry.path()).map_err(storage_error)?;
        } else if file_type.is_file() {
            fs::remove_file(entry.path()).map_err(storage_error)?;
        } else {
            return Err("Attachment import staging contains an unsupported entry.".to_string());
        }
    }
    Ok(())
}

fn unique_recovery_path(directory: &Path, name: &str) -> PathBuf {
    let candidate = directory.join(name);
    if !candidate.exists() { return candidate; }
    directory.join(format!("{}_{}", Uuid::new_v4().simple(), name))
}

fn rollback_paths(paths: &[(PathBuf, PathBuf)]) {
    for (published, staged) in paths.iter().rev() {
        if published.exists() && !staged.exists() {
            let _ = fs::rename(published, staged);
        }
    }
}

fn storage_error(error: std::io::Error) -> String {
    format!("Attachment storage error: {error}")
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temp_root(label: &str) -> PathBuf {
        let stamp = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
        std::env::temp_dir().join(format!("mks-attachment-storage-{label}-{}-{stamp}", std::process::id()))
    }

    #[test]
    fn generated_storage_names_do_not_use_user_controlled_filenames() {
        let root = temp_root("safe-name");
        fs::create_dir_all(&root).unwrap();
        let source = root.join("A report with spaces.PDF");
        fs::write(&source, b"evidence").unwrap();
        let workspaces = root.join("workspaces");
        fs::create_dir(&workspaces).unwrap();
        let storage = AttachmentStorage::new(workspaces);
        let workspace = "workspace_0123456789abcdef0123456789abcdef";
        let mut prepared = storage.prepare_import(workspace, &[source]).unwrap();
        assert_eq!(prepared.records.len(), 1);
        assert!(prepared.records[0].stored_name.starts_with("attachment_"));
        assert!(prepared.records[0].stored_name.ends_with(".pdf"));
        assert!(!prepared.records[0].stored_name.contains(' '));
        storage.rollback_import(&mut prepared);
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn failed_publish_never_deletes_a_preexisting_destination() {
        let root = temp_root("publish-destination-collision");
        fs::create_dir_all(&root).unwrap();
        let first = root.join("first.txt");
        let second = root.join("second.txt");
        fs::write(&first, b"first import").unwrap();
        fs::write(&second, b"second import").unwrap();
        let workspaces = root.join("workspaces");
        fs::create_dir(&workspaces).unwrap();
        let storage = AttachmentStorage::new(workspaces);
        let workspace = "workspace_0123456789abcdef0123456789abcdef";
        let mut prepared = storage.prepare_import(workspace, &[first, second]).unwrap();
        let first_destination = prepared.records[0].final_path.clone();
        let occupied_destination = prepared.records[1].final_path.clone();
        fs::write(&occupied_destination, b"preexisting user bytes").unwrap();

        assert!(storage.publish_import(&mut prepared).is_err());
        storage.rollback_import(&mut prepared);

        assert!(!first_destination.exists());
        assert_eq!(
            fs::read(&occupied_destination).unwrap(),
            b"preexisting user bytes"
        );
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn unsafe_stable_ids_are_rejected_before_path_derivation() {
        let root = temp_root("unsafe-id");
        fs::create_dir_all(&root).unwrap();
        assert!(attachment_directory_for(&root, "../../escape").is_err());
        assert!(validate_attachment_id("attachment_../escape").is_err());
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn inbox_reconciliation_repairs_claim_and_permanent_delete_crash_boundaries(){
        let root=temp_root("inbox-reconcile");
        fs::create_dir_all(&root).unwrap();
        let source=root.join("incoming.pdf");
        fs::write(&source,b"inbox evidence").unwrap();
        let workspaces=root.join("workspaces");
        fs::create_dir(&workspaces).unwrap();
        let storage=AttachmentStorage::new(workspaces);
        let workspace="workspace_0123456789abcdef0123456789abcdef";
        let mut prepared=storage.prepare_inbox_import(workspace,&[source]).unwrap();
        let staged=prepared.records[0].clone();
        storage.publish_import(&mut prepared).unwrap();
        storage.finish_import(&mut prepared).unwrap();
        let mut record=InboxFileRecord{
            id:staged.id,original_name:staged.original_name,stored_name:staged.stored_name,
            mime_type:staged.mime_type,size_bytes:staged.size_bytes,checksum_sha256:staged.checksum_sha256,
            ordinal:0,status:"inbox".to_string(),created_at:String::new(),updated_at:String::new(),
        };
        assert!(storage.inbox_file_path(workspace,&record).unwrap().is_file());

        storage.claim_inbox_file(workspace,&record).unwrap();
        storage.reconcile(workspace,&[],std::slice::from_ref(&record)).unwrap();
        assert!(storage.inbox_file_path(workspace,&record).unwrap().is_file());

        storage.move_inbox_to_archive(workspace,&record).unwrap();
        record.status="archived".to_string();
        let staged_delete=storage.stage_inbox_permanent_delete(workspace,&record).unwrap();
        assert!(staged_delete.is_file());
        storage.reconcile(workspace,&[],std::slice::from_ref(&record)).unwrap();
        assert!(storage.inbox_file_path(workspace,&record).unwrap().is_file());

        let staged_delete=storage.stage_inbox_permanent_delete(workspace,&record).unwrap();
        storage.reconcile(workspace,&[],&[]).unwrap();
        assert!(!staged_delete.exists());
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn batch_claim_preflights_every_destination_and_moves_none_when_one_is_blocked(){
        let root=temp_root("inbox-batch-rollback");
        fs::create_dir_all(&root).unwrap();
        let first=root.join("first.pdf");
        let second=root.join("second.pdf");
        fs::write(&first,b"first").unwrap();
        fs::write(&second,b"second").unwrap();
        let workspaces=root.join("workspaces");
        fs::create_dir(&workspaces).unwrap();
        let storage=AttachmentStorage::new(workspaces);
        let workspace="workspace_0123456789abcdef0123456789abcdef";
        let mut prepared=storage.prepare_inbox_import(workspace,&[first,second]).unwrap();
        let records=prepared.records.iter().enumerate().map(|(ordinal,record)|InboxFileRecord{
            id:record.id.clone(),original_name:record.original_name.clone(),
            stored_name:record.stored_name.clone(),mime_type:record.mime_type.clone(),
            size_bytes:record.size_bytes,checksum_sha256:record.checksum_sha256.clone(),
            ordinal:ordinal as i64,status:"inbox".to_string(),
            created_at:String::new(),updated_at:String::new(),
        }).collect::<Vec<_>>();
        storage.publish_import(&mut prepared).unwrap();
        storage.finish_import(&mut prepared).unwrap();
        let managed_root=storage.ensure_workspace(workspace).unwrap();
        let blocked=managed_root.join(ACTIVE_DIRECTORY).join(&records[1].stored_name);
        fs::write(&blocked,b"occupied").unwrap();

        assert!(storage.claim_inbox_files(workspace,&records).is_err());
        for record in &records{
            assert!(managed_root.join(INBOX_DIRECTORY).join(&record.stored_name).is_file());
        }
        assert!(!managed_root.join(ACTIVE_DIRECTORY).join(&records[0].stored_name).exists());
        assert!(blocked.is_file());
        fs::remove_dir_all(root).unwrap();
    }
}
