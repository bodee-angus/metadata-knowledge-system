use crate::repository::{AttachmentRecord, InboxFileRecord};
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
}

#[derive(Debug, Clone)]
pub struct AttachmentStorage {
    workspaces_directory: PathBuf,
}

impl AttachmentStorage {
    pub fn new(workspaces_directory: PathBuf) -> Self {
        Self { workspaces_directory }
    }

    pub fn ensure_workspace(&self, workspace_id: &str) -> Result<PathBuf, String> {
        validate_workspace_id(workspace_id)?;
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
        let batch_directory = root
            .join(IMPORT_DIRECTORY)
            .join(format!("batch_{}", Uuid::new_v4().simple()));
        fs::create_dir(&batch_directory).map_err(storage_error)?;
        ensure_contained_directory(&root, &batch_directory)?;

        let mut records = Vec::with_capacity(source_paths.len());
        for source_path in source_paths {
            match prepare_one(source_path, &batch_directory, &root.join(destination_directory)) {
                Ok(record) => records.push(record),
                Err(error) => {
                    let _ = fs::remove_dir_all(&batch_directory);
                    return Err(error);
                }
            }
        }
        Ok(PreparedImport { records, batch_directory })
    }

    /// Publishes bytes before the SQLite metadata transaction. A process stop
    /// at this boundary can create only an unreferenced file; startup
    /// reconciliation moves such a file to recovery rather than inventing a
    /// database record or leaving a committed record without bytes.
    pub fn publish_import(&self, prepared: &PreparedImport) -> Result<(), String> {
        let mut published = Vec::new();
        for record in &prepared.records {
            if record.final_path.exists() {
                rollback_paths(&published);
                return Err("A generated attachment destination is already occupied.".to_string());
            }
            if let Err(error) = fs::rename(&record.stage_path, &record.final_path) {
                rollback_paths(&published);
                return Err(storage_error(error));
            }
            published.push((record.final_path.clone(), record.stage_path.clone()));
        }
        Ok(())
    }

    pub fn finish_import(&self, prepared: &PreparedImport) -> Result<(), String> {
        match fs::remove_dir(&prepared.batch_directory) {
            Ok(()) => Ok(()),
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
            Err(error) => Err(storage_error(error)),
        }
    }

    pub fn rollback_import(&self, prepared: &PreparedImport) {
        for record in &prepared.records {
            if record.final_path.exists() {
                let _ = fs::remove_file(&record.final_path);
            }
        }
        let _ = fs::remove_dir_all(&prepared.batch_directory);
    }

    pub fn move_to_archive(&self, workspace_id: &str, record: &AttachmentRecord) -> Result<(), String> {
        self.move_record(workspace_id, record, "active", "archived")
    }

    pub fn restore_from_archive(&self, workspace_id: &str, record: &AttachmentRecord) -> Result<(), String> {
        self.move_record(workspace_id, record, "archived", "active")
    }

    pub fn move_inbox_to_archive(&self, workspace_id:&str, record:&InboxFileRecord)->Result<(),String>{
        self.move_inbox_record(workspace_id,record,"inbox","archived")
    }

    pub fn restore_inbox_from_archive(&self, workspace_id:&str, record:&InboxFileRecord)->Result<(),String>{
        self.move_inbox_record(workspace_id,record,"archived","inbox")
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
        self.stage_named_delete(workspace_id,&record.id,&record.stored_name,INBOX_ARCHIVE_DIRECTORY)
    }

    pub fn rollback_inbox_permanent_delete(
        &self,workspace_id:&str,record:&InboxFileRecord,staged:&Path
    )->Result<(),String>{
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
        let directory=inbox_status_directory(&record.status)?;
        self.named_file_path(workspace_id,&record.id,&record.stored_name,directory)
    }

    pub fn reconcile(
        &self,workspace_id:&str,records:&[AttachmentRecord],inbox_files:&[InboxFileRecord]
    )->Result<(),String>{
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

fn prepare_one(source: &Path, batch: &Path, active: &Path) -> Result<PreparedAttachment, String> {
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
    let final_path = active.join(&stored_name);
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
        let prepared = storage.prepare_import(workspace, &[source]).unwrap();
        assert_eq!(prepared.records.len(), 1);
        assert!(prepared.records[0].stored_name.starts_with("attachment_"));
        assert!(prepared.records[0].stored_name.ends_with(".pdf"));
        assert!(!prepared.records[0].stored_name.contains(' '));
        storage.rollback_import(&prepared);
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
        let prepared=storage.prepare_inbox_import(workspace,&[source]).unwrap();
        let staged=prepared.records[0].clone();
        storage.publish_import(&prepared).unwrap();
        storage.finish_import(&prepared).unwrap();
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
        let prepared=storage.prepare_inbox_import(workspace,&[first,second]).unwrap();
        let records=prepared.records.iter().enumerate().map(|(ordinal,record)|InboxFileRecord{
            id:record.id.clone(),original_name:record.original_name.clone(),
            stored_name:record.stored_name.clone(),mime_type:record.mime_type.clone(),
            size_bytes:record.size_bytes,checksum_sha256:record.checksum_sha256.clone(),
            ordinal:ordinal as i64,status:"inbox".to_string(),
            created_at:String::new(),updated_at:String::new(),
        }).collect::<Vec<_>>();
        storage.publish_import(&prepared).unwrap();
        storage.finish_import(&prepared).unwrap();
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
