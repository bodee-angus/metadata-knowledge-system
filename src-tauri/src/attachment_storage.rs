use crate::repository::AttachmentRecord;
use sha2::{Digest, Sha256};
use std::collections::{HashMap, HashSet};
use std::fs::{self, File, OpenOptions};
use std::io::{Read, Write};
use std::path::{Component, Path, PathBuf};
use uuid::Uuid;

const ACTIVE_DIRECTORY: &str = "active";
const ARCHIVE_DIRECTORY: &str = "archive";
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
        for name in [ACTIVE_DIRECTORY, ARCHIVE_DIRECTORY, IMPORT_DIRECTORY, DELETE_DIRECTORY, RECOVERY_DIRECTORY] {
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
            match prepare_one(source_path, &batch_directory, &root.join(ACTIVE_DIRECTORY)) {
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

    pub fn reconcile(&self, workspace_id: &str, records: &[AttachmentRecord]) -> Result<(), String> {
        let root = self.ensure_workspace(workspace_id)?;
        let records_by_name: HashMap<_, _> = records
            .iter()
            .map(|record| (record.stored_name.as_str(), record))
            .collect();
        // Resolve the permanent-delete crash boundary first. If metadata still
        // names the archived attachment, deletion did not commit and its bytes
        // are restored. Otherwise the committed deletion is completed.
        let deleting = root.join(DELETE_DIRECTORY);
        for path in regular_children(&deleting)? {
            let Some(name) = path.file_name().and_then(|value| value.to_str()) else {
                return Err("Attachment deletion staging contains an invalid filename.".to_string());
            };
            if let Some(record) = records_by_name.get(name) {
                if record.status != "archived" {
                    return Err("Deletion staging references an attachment that is not archived.".to_string());
                }
                let destination = root.join(ARCHIVE_DIRECTORY).join(name);
                if destination.exists() {
                    return Err("Archived attachment and deletion staging both exist.".to_string());
                }
                fs::rename(path, destination).map_err(storage_error)?;
            } else {
                fs::remove_file(path).map_err(storage_error)?;
            }
        }
        for record in records {
            validate_stored_name(&record.id, &record.stored_name)?;
            let expected_directory = status_directory(&record.status)?;
            let alternate_directory = if expected_directory == ACTIVE_DIRECTORY {
                ARCHIVE_DIRECTORY
            } else {
                ACTIVE_DIRECTORY
            };
            let expected = root.join(expected_directory).join(&record.stored_name);
            let alternate = root.join(alternate_directory).join(&record.stored_name);
            match (expected.exists(), alternate.exists()) {
                (true, true) => return Err(format!(
                    "Attachment {} exists in both live and alternate storage.",
                    record.id
                )),
                (false, true) => fs::rename(&alternate, &expected).map_err(storage_error)?,
                (false, false) => return Err(format!("Attachment bytes are missing for {}.", record.original_name)),
                (true, false) => {}
            }
            ensure_regular_file(&expected, "Attachment")?;
            let size = fs::metadata(&expected).map_err(storage_error)?.len();
            if size != record.size_bytes as u64 {
                return Err(format!("Attachment size does not match its record: {}.", record.original_name));
            }
        }

        let known: HashSet<_> = records.iter().map(|record| record.stored_name.as_str()).collect();
        for directory in [ACTIVE_DIRECTORY, ARCHIVE_DIRECTORY] {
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

    pub fn deep_audit(&self, workspace_id: &str, records: &[AttachmentRecord]) -> Result<Vec<String>, String> {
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
        let root = self.ensure_workspace(workspace_id)?;
        validate_stored_name(&record.id, &record.stored_name)?;
        let source = root.join(status_directory(expected_status)?).join(&record.stored_name);
        let destination = root.join(status_directory(next_status)?).join(&record.stored_name);
        ensure_regular_file(&source, "Attachment")?;
        if destination.exists() {
            return Err("Attachment destination is already occupied.".to_string());
        }
        fs::rename(source, destination).map_err(storage_error)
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
}
