use crate::calculations;
use rusqlite::{backup::Backup, params, Connection, OpenFlags, OptionalExtension, Transaction};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::time::Duration;
use thiserror::Error;

mod intrinsics;

pub(crate) const CURRENT_SCHEMA_VERSION: i64 = 6;

#[derive(Debug, Error)]
pub enum RepositoryError {
    #[error("Database error: {0}")]
    Database(#[from] rusqlite::Error),
    #[error("Stored JSON is invalid: {0}")]
    Json(#[from] serde_json::Error),
    #[error("{0}")]
    Governance(String),
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceInfo {
    pub id: String,
    pub name: String,
    pub revision: i64,
    pub database_path: String,
    pub persistent: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceSummary {
    pub templates: i64,
    pub intrinsic_templates: i64,
    pub fields: i64,
    pub instances: i64,
    pub intrinsic_instances: i64,
    pub analyses: i64,
    pub attachments: i64,
    pub attachment_bytes: i64,
    pub inbox_files: i64,
    pub inbox_file_bytes: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TemplateRecord {
    pub id: String,
    pub name: String,
    pub kind: String,
    pub intrinsic_key: Option<String>,
    pub definition: String,
    pub parent_template_id: Option<String>,
    /// The effective convention inherited from this Template's root.
    pub naming_convention: String,
    pub version: i64,
    pub direct_field_ids: Vec<String>,
    pub effective_field_ids: Vec<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FieldRecord {
    pub id: String,
    pub name: String,
    pub field_type: String,
    pub allowed_target_template_id: Option<String>,
    pub role: String,
    pub definition: String,
    pub required: bool,
    pub function_result_type: Option<String>,
    pub formula: Option<Value>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AnalysisRecord {
    pub id: String,
    pub name: String,
    pub description: String,
    pub source_template_id: String,
    pub definition: Value,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InstanceValueRecord {
    pub field_id: String,
    pub value: Value,
    pub derived: bool,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InstanceRecord {
    pub id: String,
    pub name: String,
    pub template_id: String,
    pub canonical_key: Option<String>,
    pub notes: String,
    pub completed: bool,
    pub values: Vec<InstanceValueRecord>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DerivedRelationshipRecord {
    pub source_instance_id: String,
    pub target_instance_id: String,
    pub relation_kind: String,
    pub field_id: Option<String>,
    pub provenance: Value,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AttachmentRecord {
    pub id: String,
    pub instance_id: String,
    pub original_name: String,
    /// Canonical workspace state never serializes the managed filename.
    /// Privileged file commands resolve it from the stable Attachment ID.
    #[serde(skip_serializing)]
    pub(crate) stored_name: String,
    pub mime_type: String,
    pub size_bytes: i64,
    pub checksum_sha256: String,
    pub ordinal: i64,
    pub status: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InboxFileRecord {
    pub id: String,
    pub original_name: String,
    #[serde(skip_serializing)]
    pub(crate) stored_name: String,
    pub mime_type: String,
    pub size_bytes: i64,
    pub checksum_sha256: String,
    pub ordinal: i64,
    pub status: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone)]
pub(crate) struct AttachmentInsert {
    pub id: String,
    pub original_name: String,
    pub stored_name: String,
    pub mime_type: String,
    pub size_bytes: i64,
    pub checksum_sha256: String,
}

pub(crate) type InboxFileInsert = AttachmentInsert;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuditEntry {
    pub id: i64,
    pub revision: i64,
    pub operation: String,
    pub object_kind: String,
    pub object_id: Option<String>,
    pub summary: String,
    pub payload: Value,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceState {
    pub workspace: WorkspaceInfo,
    pub summary: WorkspaceSummary,
    pub templates: Vec<TemplateRecord>,
    pub fields: Vec<FieldRecord>,
    pub instances: Vec<InstanceRecord>,
    pub derived_relationships: Vec<DerivedRelationshipRecord>,
    pub analyses: Vec<AnalysisRecord>,
    pub attachments: Vec<AttachmentRecord>,
    pub inbox_files: Vec<InboxFileRecord>,
    pub audit_entries: Vec<AuditEntry>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EntityReference {
    pub id: String,
    pub kind: String,
    pub name: String,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImpactCounts {
    pub templates: i64,
    pub fields: i64,
    pub instances: i64,
    pub analyses: i64,
    pub values: i64,
    pub incoming_links: i64,
    pub attachments: i64,
    pub attachment_bytes: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImpactPreview {
    pub operation: String,
    pub allowed: bool,
    pub destructive: bool,
    pub revision: i64,
    pub summary: String,
    pub counts: ImpactCounts,
    pub affected: Vec<EntityReference>,
    pub blockers: Vec<String>,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OperationResult {
    pub impact: ImpactPreview,
    pub state: WorkspaceState,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuditCheck {
    pub name: String,
    pub valid: bool,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuditReport {
    pub valid: bool,
    pub revision: i64,
    pub checks: Vec<AuditCheck>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum Operation {
    RenameWorkspace { name: String },
    CreateTemplate {
        name: String,
        #[serde(default)] definition: String,
        #[serde(default)] parent_template_id: Option<String>,
        #[serde(default = "default_naming_convention")] naming_convention: String,
    },
    UpdateTemplate {
        template_id: String,
        #[serde(default)] name: Option<String>,
        #[serde(default)] definition: Option<String>,
        #[serde(default)] naming_convention: Option<String>,
        /// Missing means "do not change"; JSON null or an empty string means "make root".
        #[serde(default)] parent_template_id: ParentPatch,
    },
    SetTemplateParent {
        template_id: String,
        #[serde(default)] parent_template_id: Option<String>,
    },
    DeleteTemplate { template_id: String },
    CreateField {
        name: String,
        field_type: String,
        #[serde(default)] allowed_target_template_id: Option<String>,
        #[serde(default = "default_field_role")] role: String,
        #[serde(default)] definition: String,
        #[serde(default)] required: bool,
        #[serde(default)] template_id: Option<String>,
        #[serde(default)] position: Option<i64>,
    },
    CreateFunctionField {
        name: String,
        result_type: String,
        formula: Value,
        #[serde(default = "default_field_role")] role: String,
        #[serde(default)] definition: String,
        #[serde(default)] required: bool,
        #[serde(default)] template_id: Option<String>,
        #[serde(default)] position: Option<i64>,
    },
    UpdateField {
        field_id: String,
        #[serde(default)] name: Option<String>,
        #[serde(default)] field_type: Option<String>,
        /// Missing means "do not change"; JSON null or an empty string clears
        /// the target contract. A Link Field may not remain cleared after an
        /// edit, but the explicit clear state lets type changes be expressed.
        #[serde(default)] allowed_target_template_id: AllowedTargetTemplatePatch,
        #[serde(default)] role: Option<String>,
        #[serde(default)] definition: Option<String>,
        #[serde(default)] required: Option<bool>,
    },
    UpdateFunctionField {
        field_id: String,
        #[serde(default)] name: Option<String>,
        result_type: String,
        formula: Value,
        #[serde(default)] role: Option<String>,
        #[serde(default)] definition: Option<String>,
        #[serde(default)] required: Option<bool>,
    },
    DeleteField { field_id: String },
    AddTemplateField {
        template_id: String,
        field_id: String,
        #[serde(default)] position: Option<i64>,
    },
    RemoveTemplateField { template_id: String, field_id: String },
    ReorderTemplateField { template_id: String, field_id: String, position: i64 },
    MoveFieldIntroduction {
        field_id: String,
        from_template_id: String,
        to_template_id: String,
        #[serde(default)] position: Option<i64>,
    },
    CreateInstance {
        template_id: String,
        #[serde(default)] name: String,
        #[serde(default)] notes: String,
    },
    UpdateInstance {
        instance_id: String,
        #[serde(default)] name: Option<String>,
        #[serde(default)] notes: Option<String>,
        #[serde(default)] completed: Option<bool>,
        #[serde(default)] template_id: Option<String>,
    },
    ReclassifyInstance { instance_id: String, template_id: String },
    DeleteInstance { instance_id: String },
    SetInstanceValue { instance_id: String, field_id: String, value: Value },
    ClearInstanceValue { instance_id: String, field_id: String },
    CreateAnalysis {
        name: String,
        #[serde(default)] description: String,
        source_template_id: String,
        #[serde(alias = "configuration")]
        definition: Value,
    },
    UpdateAnalysis {
        analysis_id: String,
        #[serde(default)] name: Option<String>,
        #[serde(default)] description: Option<String>,
        #[serde(default)] source_template_id: Option<String>,
        #[serde(default, alias = "configuration")]
        definition: Option<Value>,
    },
    DeleteAnalysis { analysis_id: String },
}

#[derive(Debug, Clone, Default)]
pub enum ParentPatch {
    #[default]
    Unchanged,
    Clear,
    Set(String),
}

#[derive(Debug, Clone, Default)]
pub enum AllowedTargetTemplatePatch {
    #[default]
    Unchanged,
    Clear,
    Set(String),
}

impl<'de> Deserialize<'de> for ParentPatch {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: serde::Deserializer<'de>,
    {
        let value = Option::<String>::deserialize(deserializer)?;
        Ok(match value {
            None => Self::Clear,
            Some(value) if value.trim().is_empty() => Self::Clear,
            Some(value) => Self::Set(value),
        })
    }
}

impl<'de> Deserialize<'de> for AllowedTargetTemplatePatch {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: serde::Deserializer<'de>,
    {
        let value = Option::<String>::deserialize(deserializer)?;
        Ok(match value {
            None => Self::Clear,
            Some(value) if value.trim().is_empty() => Self::Clear,
            Some(value) => Self::Set(value),
        })
    }
}

impl Operation {
    fn kind(&self) -> &'static str {
        match self {
            Self::RenameWorkspace { .. } => "renameWorkspace",
            Self::CreateTemplate { .. } => "createTemplate",
            Self::UpdateTemplate { .. } => "updateTemplate",
            Self::SetTemplateParent { .. } => "setTemplateParent",
            Self::DeleteTemplate { .. } => "deleteTemplate",
            Self::CreateField { .. } => "createField",
            Self::CreateFunctionField { .. } => "createFunctionField",
            Self::UpdateField { .. } => "updateField",
            Self::UpdateFunctionField { .. } => "updateFunctionField",
            Self::DeleteField { .. } => "deleteField",
            Self::AddTemplateField { .. } => "addTemplateField",
            Self::RemoveTemplateField { .. } => "removeTemplateField",
            Self::ReorderTemplateField { .. } => "reorderTemplateField",
            Self::MoveFieldIntroduction { .. } => "moveFieldIntroduction",
            Self::CreateInstance { .. } => "createInstance",
            Self::UpdateInstance { .. } => "updateInstance",
            Self::ReclassifyInstance { .. } => "reclassifyInstance",
            Self::DeleteInstance { .. } => "deleteInstance",
            Self::SetInstanceValue { .. } => "setInstanceValue",
            Self::ClearInstanceValue { .. } => "clearInstanceValue",
            Self::CreateAnalysis { .. } => "createAnalysis",
            Self::UpdateAnalysis { .. } => "updateAnalysis",
            Self::DeleteAnalysis { .. } => "deleteAnalysis",
        }
    }
}

fn default_naming_convention() -> String { "Unique".to_string() }
fn default_field_role() -> String { "Ordinary Field".to_string() }

pub struct Repository {
    connection: Connection,
    database_path: String,
}

impl Repository {
    pub fn open(database_path: PathBuf) -> Result<Self, RepositoryError> {
        let path_text = database_path.to_string_lossy().into_owned();
        Self::initialise(Connection::open(database_path)?, path_text)
    }

    /// Creates a genuinely blank repository with its user-facing name set as
    /// initialization metadata. This deliberately does not create an audit
    /// entry or advance the revision: a newly created workspace begins at
    /// revision zero with no domain records and no pre-authored history.
    pub fn create_blank(database_path: PathBuf, name: &str) -> Result<Self, RepositoryError> {
        if database_path.exists() {
            return Err(RepositoryError::Governance(
                "A workspace database already exists at the generated destination.".to_string(),
            ));
        }
        let repository = Self::open(database_path)?;
        repository.connection.execute(
            "UPDATE workspace_meta SET name=?1 WHERE singleton=1",
            [name],
        )?;
        Ok(repository)
    }

    #[cfg(test)]
    fn open_in_memory() -> Result<Self, RepositoryError> {
        Self::initialise(Connection::open_in_memory()?, ":memory:".to_string())
    }

    fn initialise(mut connection: Connection, database_path: String) -> Result<Self, RepositoryError> {
        connection.execute_batch(
            "PRAGMA foreign_keys = ON;
             PRAGMA journal_mode = WAL;
             PRAGMA synchronous = NORMAL;
             PRAGMA busy_timeout = 5000;",
        )?;
        apply_migrations(&mut connection)?;
        intrinsics::seed_templates(&connection)?;
        {
            let transaction=connection.transaction()?;
            recompute_all_instance_completion(&transaction)?;
            transaction.commit()?;
        }
        Ok(Self { connection, database_path })
    }

    pub fn get_workspace_state(&self) -> Result<WorkspaceState, RepositoryError> {
        load_workspace_state(&self.connection, &self.database_path)
    }

    pub fn export_workspace_json(&self) -> Result<String, RepositoryError> {
        let mut state=self.get_workspace_state()?;
        state.audit_entries=load_audit_entries(&self.connection,None)?;
        Ok(serde_json::to_string_pretty(&state)?)
    }

    pub fn preview_operation(&self, operation: &Operation) -> Result<ImpactPreview, RepositoryError> {
        preview_operation_on(&self.connection, operation)
    }

    pub fn commit_operation(&mut self, operation: Operation, expected_revision: i64) -> Result<OperationResult, RepositoryError> {
        let current_revision = workspace_revision(&self.connection)?;
        if current_revision != expected_revision {
            return Err(RepositoryError::Governance(format!(
                "The workspace changed from revision {expected_revision} to {current_revision}. Refresh before committing this operation."
            )));
        }
        let impact = preview_operation_on(&self.connection, &operation)?;
        if !impact.allowed {
            return Err(RepositoryError::Governance(impact.blockers.join(" ")));
        }
        let transaction = self.connection.transaction()?;
        apply_operation(&transaction, &operation, current_revision + 1)?;
        validate_storage_integrity(&transaction)?;
        transaction.execute(
            "UPDATE workspace_meta SET revision = revision + 1, updated_at = CURRENT_TIMESTAMP WHERE singleton = 1",
            [],
        )?;
        transaction.commit()?;
        Ok(OperationResult { impact, state: self.get_workspace_state()? })
    }

    pub fn integrity_audit(&self) -> Result<AuditReport, RepositoryError> {
        integrity_audit_on(&self.connection)
    }

    pub fn audit_entry_count(&self) -> Result<i64, RepositoryError> {
        Ok(self
            .connection
            .query_row("SELECT COUNT(*) FROM audit_log", [], |row| row.get(0))?)
    }

    pub(crate) fn list_attachments(&self)->Result<Vec<AttachmentRecord>,RepositoryError>{
        load_attachments(&self.connection)
    }

    pub(crate) fn list_inbox_files(&self)->Result<Vec<InboxFileRecord>,RepositoryError>{
        load_inbox_files(&self.connection)
    }

    pub(crate) fn get_attachment(&self,attachment_id:&str)->Result<AttachmentRecord,RepositoryError>{
        validate_attachment_identity(attachment_id)?;
        self.connection.query_row(
            "SELECT id,instance_id,original_name,stored_name,mime_type,size_bytes,
                    checksum_sha256,ordinal,status,created_at,updated_at
             FROM attachments WHERE id=?1",
            [attachment_id],
            |row|Ok(AttachmentRecord{
                id:row.get(0)?,instance_id:row.get(1)?,original_name:row.get(2)?,stored_name:row.get(3)?,
                mime_type:row.get(4)?,size_bytes:row.get(5)?,checksum_sha256:row.get(6)?,ordinal:row.get(7)?,
                status:row.get(8)?,created_at:row.get(9)?,updated_at:row.get(10)?,
            }),
        ).optional()?.ok_or_else(||RepositoryError::Governance(format!("Unknown Attachment ID: {attachment_id}")))
    }

    pub(crate) fn attachment_totals(&self)->Result<(i64,i64),RepositoryError>{
        Ok(self.connection.query_row(
            "SELECT
               (SELECT COUNT(*) FROM attachments)+(SELECT COUNT(*) FROM inbox_files),
               (SELECT COALESCE(SUM(size_bytes),0) FROM attachments)+
               (SELECT COALESCE(SUM(size_bytes),0) FROM inbox_files)",
            [],
            |row|Ok((row.get(0)?,row.get(1)?)),
        )?)
    }

    pub(crate) fn validate_workspace_context(
        &self,workspace_id:&str,expected_revision:i64
    )->Result<(),RepositoryError>{
        let stored_id:String=self.connection.query_row(
            "SELECT id FROM workspace_meta WHERE singleton=1",[],|row|row.get(0)
        )?;
        if stored_id!=workspace_id{
            return Err(RepositoryError::Governance(
                "The requested workspace is no longer active. No file operation was performed.".to_string()
            ));
        }
        ensure_expected_revision(&self.connection,expected_revision)
    }

    pub(crate) fn get_inbox_file(&self,file_id:&str)->Result<InboxFileRecord,RepositoryError>{
        Self::inbox_file_record_on(&self.connection,file_id)
    }

    pub(crate) fn validate_inbox_file_claims(
        &self,file_ids:&[String],workspace_id:&str,expected_revision:i64
    )->Result<Vec<InboxFileRecord>,RepositoryError>{
        self.validate_workspace_context(workspace_id,expected_revision)?;
        if file_ids.is_empty(){
            return Err(RepositoryError::Governance(
                "Select at least one Inbox file to attach.".to_string()
            ));
        }
        let mut unique=HashSet::with_capacity(file_ids.len());
        let mut records=Vec::with_capacity(file_ids.len());
        for file_id in file_ids{
            if !unique.insert(file_id.as_str()){
                return Err(RepositoryError::Governance(
                    "An Inbox attachment selection contains a duplicate file identity.".to_string()
                ));
            }
            let record=Self::inbox_file_record_on(&self.connection,file_id)?;
            if record.status!="inbox"{
                return Err(RepositoryError::Governance(format!(
                    "Inbox file {} must be inbox before it can be attached.",record.original_name
                )));
            }
            records.push(record);
        }
        Ok(records)
    }

    fn inbox_file_record_on(
        connection:&Connection,file_id:&str
    )->Result<InboxFileRecord,RepositoryError>{
        validate_attachment_identity(file_id)?;
        connection.query_row(
            "SELECT id,original_name,stored_name,mime_type,size_bytes,checksum_sha256,
                    ordinal,status,created_at,updated_at
             FROM inbox_files WHERE id=?1",
            [file_id],
            |row|Ok(InboxFileRecord{
                id:row.get(0)?,original_name:row.get(1)?,stored_name:row.get(2)?,mime_type:row.get(3)?,
                size_bytes:row.get(4)?,checksum_sha256:row.get(5)?,ordinal:row.get(6)?,status:row.get(7)?,
                created_at:row.get(8)?,updated_at:row.get(9)?,
            }),
        ).optional()?.ok_or_else(||RepositoryError::Governance(format!("Unknown Inbox File ID: {file_id}")))
    }

    pub(crate) fn validate_inbox_import(
        &self,workspace_id:&str,expected_revision:i64
    )->Result<(),RepositoryError>{
        self.validate_workspace_context(workspace_id,expected_revision)
    }

    pub(crate) fn insert_inbox_files(
        &mut self,inserts:&[InboxFileInsert],workspace_id:&str,expected_revision:i64
    )->Result<WorkspaceState,RepositoryError>{
        if inserts.is_empty(){
            return Err(RepositoryError::Governance("Choose at least one file for the Inbox.".to_string()));
        }
        self.validate_workspace_context(workspace_id,expected_revision)?;
        let mut ids=HashSet::new();
        let mut stored_names=HashSet::new();
        for insert in inserts{
            validate_attachment_insert(insert)?;
            if !ids.insert(insert.id.as_str())||!stored_names.insert(insert.stored_name.as_str()){
                return Err(RepositoryError::Governance("An Inbox import batch contains a duplicate stable identity.".to_string()));
            }
            let collision:i64=self.connection.query_row(
                "SELECT
                   (SELECT COUNT(*) FROM attachments WHERE id=?1 OR stored_name=?2)+
                   (SELECT COUNT(*) FROM inbox_files WHERE id=?1 OR stored_name=?2)",
                params![insert.id,insert.stored_name],|row|row.get(0)
            )?;
            if collision>0{
                return Err(RepositoryError::Governance("A generated Inbox file identity is already in use.".to_string()));
            }
        }
        let transaction=self.connection.transaction()?;
        ensure_expected_workspace_context(&transaction,workspace_id,expected_revision)?;
        let start:i64=transaction.query_row(
            "SELECT COUNT(*) FROM inbox_files WHERE status='inbox'",[],|row|row.get(0)
        )?;
        for (index,insert) in inserts.iter().enumerate(){
            transaction.execute(
                "INSERT INTO inbox_files(
                   id,original_name,stored_name,mime_type,size_bytes,checksum_sha256,ordinal,status
                 ) VALUES(?1,?2,?3,?4,?5,?6,?7,'inbox')",
                params![insert.id,insert.original_name,insert.stored_name,insert.mime_type,
                    insert.size_bytes,insert.checksum_sha256,start+index as i64],
            )?;
        }
        let ids=inserts.iter().map(|insert|insert.id.clone()).collect::<Vec<_>>();
        audit(&transaction,expected_revision+1,"importInboxFiles","inbox",None,
            &format!("Imported {} managed file(s) into Inbox",inserts.len()),
            json!({"fileIds":ids,"count":inserts.len()}))?;
        finish_attachment_transaction(transaction,&self.database_path)
    }

    pub(crate) fn validate_inbox_file_transition(
        &self,file_id:&str,expected_status:&str,workspace_id:&str,expected_revision:i64
    )->Result<InboxFileRecord,RepositoryError>{
        self.validate_workspace_context(workspace_id,expected_revision)?;
        let record=self.get_inbox_file(file_id)?;
        if record.status!=expected_status{
            return Err(RepositoryError::Governance(format!(
                "Inbox file must be {expected_status} before this operation."
            )));
        }
        Ok(record)
    }

    pub(crate) fn attach_inbox_file(
        &mut self,file_id:&str,instance_id:&str,workspace_id:&str,expected_revision:i64
    )->Result<WorkspaceState,RepositoryError>{
        self.attach_inbox_files(
            &[file_id.to_string()],instance_id,workspace_id,expected_revision
        )
    }

    pub(crate) fn attach_inbox_files(
        &mut self,file_ids:&[String],instance_id:&str,workspace_id:&str,expected_revision:i64
    )->Result<WorkspaceState,RepositoryError>{
        let records=self.validate_inbox_file_claims(
            file_ids,workspace_id,expected_revision
        )?;
        entity_reference(&self.connection,"instance",instance_id)?;
        let transaction=self.connection.transaction()?;
        ensure_expected_workspace_context(&transaction,workspace_id,expected_revision)?;
        entity_reference(&transaction,"instance",instance_id)?;
        for record in &records{
            let current=Self::inbox_file_record_on(&transaction,&record.id)?;
            if current.status!="inbox"||current.stored_name!=record.stored_name{
                return Err(RepositoryError::Governance(
                    "An Inbox file changed while the attachment batch was being prepared. No ownership was assigned.".to_string()
                ));
            }
            let collision:i64=transaction.query_row(
                "SELECT COUNT(*) FROM attachments WHERE id=?1 OR stored_name=?2",
                params![record.id,record.stored_name],|row|row.get(0)
            )?;
            if collision>0{
                return Err(RepositoryError::Governance(
                    "An Inbox file identity is already attached. Ownership was not changed.".to_string()
                ));
            }
        }
        let first_ordinal:i64=transaction.query_row(
            "SELECT COUNT(*) FROM attachments WHERE instance_id=?1 AND status='active'",
            [instance_id],|row|row.get(0)
        )?;
        for (index,record) in records.iter().enumerate(){
            let ordinal=first_ordinal.checked_add(index as i64).ok_or_else(||
                RepositoryError::Governance("Attachment order is too large to extend safely.".to_string())
            )?;
            transaction.execute(
                "INSERT INTO attachments(
                   id,instance_id,original_name,stored_name,mime_type,size_bytes,checksum_sha256,ordinal,status,
                   created_at,updated_at
                 ) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,'active',?9,CURRENT_TIMESTAMP)",
                params![record.id,instance_id,record.original_name,record.stored_name,record.mime_type,
                    record.size_bytes,record.checksum_sha256,ordinal,record.created_at],
            )?;
            let deleted=transaction.execute(
                "DELETE FROM inbox_files WHERE id=?1 AND status='inbox'",[&record.id]
            )?;
            if deleted!=1{
                return Err(RepositoryError::Governance(
                    "An Inbox file changed during batch attachment. No files were attached.".to_string()
                ));
            }
        }
        let remaining=inbox_file_ids_for(&transaction,"inbox")?;
        write_inbox_file_order(&transaction,"inbox",&remaining)?;
        transaction.execute("UPDATE instances SET updated_at=CURRENT_TIMESTAMP WHERE id=?1",[instance_id])?;
        let original_names=records.iter().map(|record|record.original_name.clone()).collect::<Vec<_>>();
        audit(&transaction,expected_revision+1,"attachInboxFiles","instance",Some(instance_id),
            &format!("Attached {} Inbox file(s) to their immutable owning Instance",records.len()),
            json!({"instanceId":instance_id,"fileIds":file_ids,"originalNames":original_names,
                "count":records.len()}))?;
        finish_attachment_transaction(transaction,&self.database_path)
    }

    pub(crate) fn set_inbox_file_status(
        &mut self,file_id:&str,next_status:&str,workspace_id:&str,expected_revision:i64
    )->Result<WorkspaceState,RepositoryError>{
        validate_inbox_file_status(next_status)?;
        self.validate_workspace_context(workspace_id,expected_revision)?;
        let record=self.get_inbox_file(file_id)?;
        let valid=matches!((record.status.as_str(),next_status),("inbox","archived")|("archived","inbox"));
        if !valid{
            return Err(RepositoryError::Governance(format!(
                "Inbox file cannot move from {} to {next_status}.",record.status
            )));
        }
        let transaction=self.connection.transaction()?;
        ensure_expected_workspace_context(&transaction,workspace_id,expected_revision)?;
        let destination_ordinal:i64=transaction.query_row(
            "SELECT COUNT(*) FROM inbox_files WHERE status=?1",[next_status],|row|row.get(0)
        )?;
        let maximum_ordinal:i64=transaction.query_row(
            "SELECT COALESCE(MAX(ordinal),-1) FROM inbox_files",[],|row|row.get(0)
        )?;
        let staging_ordinal=maximum_ordinal.checked_add(1_000_001).ok_or_else(||
            RepositoryError::Governance("Inbox order is too large to rewrite safely.".to_string())
        )?;
        transaction.execute("UPDATE inbox_files SET ordinal=?1 WHERE id=?2",params![staging_ordinal,file_id])?;
        transaction.execute(
            "UPDATE inbox_files SET status=?1,ordinal=?2,updated_at=CURRENT_TIMESTAMP WHERE id=?3",
            params![next_status,destination_ordinal,file_id],
        )?;
        let source_order=inbox_file_ids_for(&transaction,&record.status)?;
        write_inbox_file_order(&transaction,&record.status,&source_order)?;
        let operation=if next_status=="archived"{"archiveInboxFile"}else{"restoreInboxFile"};
        audit(&transaction,expected_revision+1,operation,"inboxFile",Some(file_id),
            if next_status=="archived"{"Archived Inbox file"}else{"Restored Inbox file"},
            json!({"originalName":record.original_name,"status":next_status}))?;
        finish_attachment_transaction(transaction,&self.database_path)
    }

    pub(crate) fn delete_archived_inbox_file(
        &mut self,file_id:&str,workspace_id:&str,expected_revision:i64
    )->Result<WorkspaceState,RepositoryError>{
        let record=self.validate_inbox_file_transition(
            file_id,"archived",workspace_id,expected_revision
        )?;
        let transaction=self.connection.transaction()?;
        ensure_expected_workspace_context(&transaction,workspace_id,expected_revision)?;
        transaction.execute("DELETE FROM inbox_files WHERE id=?1 AND status='archived'",[file_id])?;
        let remaining=inbox_file_ids_for(&transaction,"archived")?;
        write_inbox_file_order(&transaction,"archived",&remaining)?;
        audit(&transaction,expected_revision+1,"permanentlyDeleteInboxFile","inboxFile",Some(file_id),
            "Permanently deleted an archived Inbox file",
            json!({"originalName":record.original_name,"sizeBytes":record.size_bytes,
                "checksumSha256":record.checksum_sha256}))?;
        finish_attachment_transaction(transaction,&self.database_path)
    }

    pub(crate) fn validate_attachment_import(
        &self,instance_id:&str,expected_revision:i64
    )->Result<(),RepositoryError>{
        ensure_expected_revision(&self.connection,expected_revision)?;
        entity_reference(&self.connection,"instance",instance_id)?;
        Ok(())
    }

    pub(crate) fn insert_attachments(
        &mut self,
        instance_id:&str,
        inserts:&[AttachmentInsert],
        expected_revision:i64,
    )->Result<WorkspaceState,RepositoryError>{
        if inserts.is_empty(){
            return Err(RepositoryError::Governance("Choose at least one file to attach.".to_string()));
        }
        ensure_expected_revision(&self.connection,expected_revision)?;
        entity_reference(&self.connection,"instance",instance_id)?;
        let mut ids=HashSet::new();
        let mut stored_names=HashSet::new();
        for insert in inserts{
            validate_attachment_insert(insert)?;
            if !ids.insert(insert.id.as_str())||!stored_names.insert(insert.stored_name.as_str()){
                return Err(RepositoryError::Governance("An attachment import batch contains a duplicate stable identity.".to_string()));
            }
        }
        let transaction=self.connection.transaction()?;
        ensure_expected_revision(&transaction,expected_revision)?;
        entity_reference(&transaction,"instance",instance_id)?;
        let start:i64=transaction.query_row(
            "SELECT COUNT(*) FROM attachments WHERE instance_id=?1 AND status='active'",
            [instance_id],|row|row.get(0)
        )?;
        for (index,insert) in inserts.iter().enumerate(){
            transaction.execute(
                "INSERT INTO attachments(
                   id,instance_id,original_name,stored_name,mime_type,size_bytes,
                   checksum_sha256,ordinal,status
                 ) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,'active')",
                params![
                    insert.id,instance_id,insert.original_name,insert.stored_name,
                    insert.mime_type,insert.size_bytes,insert.checksum_sha256,start+index as i64
                ],
            )?;
        }
        transaction.execute("UPDATE instances SET updated_at=CURRENT_TIMESTAMP WHERE id=?1",[instance_id])?;
        let ids=inserts.iter().map(|insert|insert.id.clone()).collect::<Vec<_>>();
        audit(&transaction,expected_revision+1,"importAttachments","instance",Some(instance_id),
            &format!("Imported {} managed attachment(s)",inserts.len()),
            json!({"attachmentIds":ids,"count":inserts.len()}))?;
        finish_attachment_transaction(transaction,&self.database_path)
    }

    pub(crate) fn reorder_attachments(
        &mut self,
        instance_id:&str,
        attachment_ids:&[String],
        status:&str,
        expected_revision:i64,
    )->Result<WorkspaceState,RepositoryError>{
        validate_attachment_status(status)?;
        ensure_expected_revision(&self.connection,expected_revision)?;
        entity_reference(&self.connection,"instance",instance_id)?;
        let current=attachment_ids_for(&self.connection,instance_id,status)?;
        validate_exact_attachment_order(&current,attachment_ids)?;
        let transaction=self.connection.transaction()?;
        ensure_expected_revision(&transaction,expected_revision)?;
        write_attachment_order(&transaction,instance_id,status,attachment_ids)?;
        transaction.execute("UPDATE instances SET updated_at=CURRENT_TIMESTAMP WHERE id=?1",[instance_id])?;
        audit(&transaction,expected_revision+1,"reorderAttachments","instance",Some(instance_id),
            "Reordered managed attachments",json!({"status":status,"attachmentIds":attachment_ids}))?;
        finish_attachment_transaction(transaction,&self.database_path)
    }

    pub(crate) fn set_attachment_status(
        &mut self,
        attachment_id:&str,
        next_status:&str,
        expected_revision:i64,
    )->Result<WorkspaceState,RepositoryError>{
        validate_attachment_status(next_status)?;
        ensure_expected_revision(&self.connection,expected_revision)?;
        let record=self.get_attachment(attachment_id)?;
        let valid=matches!((record.status.as_str(),next_status),("active","archived")|("archived","active"));
        if !valid{
            return Err(RepositoryError::Governance(format!(
                "Attachment cannot move from {} to {next_status}.",record.status
            )));
        }
        let transaction=self.connection.transaction()?;
        ensure_expected_revision(&transaction,expected_revision)?;
        let destination_ordinal:i64=transaction.query_row(
            "SELECT COUNT(*) FROM attachments WHERE instance_id=?1 AND status=?2",
            params![record.instance_id,next_status],|row|row.get(0)
        )?;
        let staging_ordinal:i64=transaction.query_row(
            "SELECT COALESCE(MAX(ordinal),-1)+1000001 FROM attachments WHERE instance_id=?1",
            [&record.instance_id],|row|row.get(0)
        )?;
        transaction.execute(
            "UPDATE attachments SET ordinal=?1 WHERE id=?2",
            params![staging_ordinal,attachment_id],
        )?;
        transaction.execute(
            "UPDATE attachments SET status=?1,ordinal=?2,updated_at=CURRENT_TIMESTAMP WHERE id=?3",
            params![next_status,destination_ordinal,attachment_id],
        )?;
        let source_order=attachment_ids_for(&transaction,&record.instance_id,&record.status)?;
        write_attachment_order(&transaction,&record.instance_id,&record.status,&source_order)?;
        transaction.execute("UPDATE instances SET updated_at=CURRENT_TIMESTAMP WHERE id=?1",[&record.instance_id])?;
        let operation=if next_status=="archived"{"archiveAttachment"}else{"restoreAttachment"};
        audit(&transaction,expected_revision+1,operation,"attachment",Some(attachment_id),
            if next_status=="archived"{"Archived managed attachment"}else{"Restored managed attachment"},
            json!({"instanceId":record.instance_id,"originalName":record.original_name,"status":next_status}))?;
        finish_attachment_transaction(transaction,&self.database_path)
    }

    pub(crate) fn delete_archived_attachment(
        &mut self,attachment_id:&str,expected_revision:i64
    )->Result<WorkspaceState,RepositoryError>{
        ensure_expected_revision(&self.connection,expected_revision)?;
        let record=self.get_attachment(attachment_id)?;
        if record.status!="archived"{
            return Err(RepositoryError::Governance("Only an archived attachment can be permanently deleted.".to_string()));
        }
        let transaction=self.connection.transaction()?;
        ensure_expected_revision(&transaction,expected_revision)?;
        transaction.execute("DELETE FROM attachments WHERE id=?1",[attachment_id])?;
        let remaining=attachment_ids_for(&transaction,&record.instance_id,"archived")?;
        write_attachment_order(&transaction,&record.instance_id,"archived",&remaining)?;
        transaction.execute("UPDATE instances SET updated_at=CURRENT_TIMESTAMP WHERE id=?1",[&record.instance_id])?;
        audit(&transaction,expected_revision+1,"permanentlyDeleteAttachment","attachment",Some(attachment_id),
            "Permanently deleted an archived managed attachment",
            json!({"instanceId":record.instance_id,"originalName":record.original_name,"sizeBytes":record.size_bytes,"checksumSha256":record.checksum_sha256}))?;
        finish_attachment_transaction(transaction,&self.database_path)
    }

    /// Folds committed WAL pages into the main database of a managed staging
    /// copy. Callers must never invoke this on the retained root v3 backup.
    pub fn checkpoint_for_copy(&self) -> Result<(), RepositoryError> {
        self.connection
            .execute_batch("PRAGMA wal_checkpoint(TRUNCATE);")?;
        Ok(())
    }

    /// Writes a transactionally consistent, standalone SQLite image. Portable
    /// vault snapshots never copy the live database or its WAL files directly.
    pub(crate) fn snapshot_to(&self, destination: &Path) -> Result<(), RepositoryError> {
        if destination.exists() {
            return Err(RepositoryError::Governance(
                "Portable snapshot destination is already occupied.".to_string(),
            ));
        }
        let mut output = Connection::open(destination)?;
        let backup = Backup::new(&self.connection, &mut output)?;
        backup.run_to_completion(64, Duration::from_millis(10), None)?;
        drop(backup);
        output.execute_batch("PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL;")?;
        Ok(())
    }

    /// Validates a portable image without mutating it. Supported older images
    /// are copied into memory and migrated there before their state is read.
    pub(crate) fn inspect_portable_image(source: &Path) -> Result<WorkspaceState, RepositoryError> {
        let connection = Connection::open_with_flags(source, OpenFlags::SQLITE_OPEN_READ_ONLY)?;
        connection.execute_batch(
            "PRAGMA query_only=ON;
             PRAGMA foreign_keys=ON;
             PRAGMA busy_timeout=5000;",
        )?;
        let quick_check: String = connection.query_row("PRAGMA quick_check", [], |row| row.get(0))?;
        if quick_check != "ok" {
            return Err(RepositoryError::Governance(format!(
                "Portable workspace database failed SQLite quick_check: {quick_check}."
            )));
        }
        let migration_table_count: i64 = connection.query_row(
            "SELECT COUNT(*) FROM sqlite_schema
             WHERE type='table' AND name='schema_migrations'",
            [],
            |row| row.get(0),
        )?;
        if migration_table_count != 1 {
            return Err(RepositoryError::Governance(
                "Portable workspace snapshot has no supported schema metadata.".to_string(),
            ));
        }
        let (schema_version, migration_count): (i64, i64) = connection.query_row(
            "SELECT COALESCE(MAX(version), 0), COUNT(*) FROM schema_migrations",
            [],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )?;
        let unexpected_migrations: i64 = connection.query_row(
            "SELECT COUNT(*) FROM schema_migrations WHERE version < 1 OR version > ?1",
            [CURRENT_SCHEMA_VERSION],
            |row| row.get(0),
        )?;
        if schema_version < 1 || schema_version > CURRENT_SCHEMA_VERSION
            || migration_count != schema_version || unexpected_migrations != 0 {
            return Err(RepositoryError::Governance(format!(
                "Portable workspace schema {schema_version} is not supported by this Clade release."
            )));
        }
        let mut migrated=Connection::open_in_memory()?;
        {
            let backup=Backup::new(&connection,&mut migrated)?;
            backup.run_to_completion(64,Duration::from_millis(10),None)?;
        }
        migrated.execute_batch("PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;")?;
        apply_migrations(&mut migrated)?;
        intrinsics::seed_templates(&migrated)?;
        recompute_all_instance_completion(&migrated)?;
        validate_storage_integrity(&migrated)?;
        let path_text = source.to_string_lossy().into_owned();
        load_workspace_state(&migrated, &path_text)
    }

    /// Replaces this installation's private working copy from a verified
    /// portable snapshot while retaining the same local database identity.
    pub(crate) fn restore_from_portable_image(&mut self, source: &Path) -> Result<(), RepositoryError> {
        let input = Connection::open_with_flags(source, OpenFlags::SQLITE_OPEN_READ_ONLY)?;
        let backup = Backup::new(&input, &mut self.connection)?;
        backup.run_to_completion(64, Duration::from_millis(10), None)?;
        drop(backup);
        self.connection.execute_batch(
            "PRAGMA foreign_keys=ON;
             PRAGMA journal_mode=WAL;
             PRAGMA synchronous=NORMAL;
             PRAGMA busy_timeout=5000;",
        )?;
        apply_migrations(&mut self.connection)?;
        intrinsics::seed_templates(&self.connection)?;
        recompute_all_instance_completion(&self.connection)?;
        Ok(())
    }
}

fn apply_migrations(connection: &mut Connection) -> Result<(), RepositoryError> {
    connection.execute_batch(
        "CREATE TABLE IF NOT EXISTS schema_migrations (
           version INTEGER PRIMARY KEY,
           name TEXT NOT NULL UNIQUE,
           applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
         );",
    )?;
    let mut applied: i64 = connection.query_row(
        "SELECT COALESCE(MAX(version), 0) FROM schema_migrations", [], |row| row.get(0)
    )?;
    if applied < 1 {
        let transaction = connection.transaction()?;
        transaction.execute_batch(
            "CREATE TABLE workspace_meta (
               singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
               id TEXT NOT NULL UNIQUE,
               name TEXT NOT NULL,
               revision INTEGER NOT NULL DEFAULT 0,
               created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
               updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
             );
             INSERT INTO workspace_meta (singleton, id, name)
             VALUES (1, 'workspace_' || lower(hex(randomblob(16))), 'Untitled Workspace');
             CREATE TABLE templates (
               id TEXT PRIMARY KEY,
               name TEXT NOT NULL COLLATE NOCASE UNIQUE,
               definition TEXT NOT NULL DEFAULT '',
               parent_template_id TEXT REFERENCES templates(id) ON DELETE RESTRICT,
               naming_convention TEXT CHECK (naming_convention IN ('Unique', 'Generated')),
               version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
               created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
               updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
               CHECK (parent_template_id IS NULL OR parent_template_id <> id),
               CHECK ((parent_template_id IS NULL AND naming_convention IS NOT NULL) OR
                      (parent_template_id IS NOT NULL AND naming_convention IS NULL))
             );
             CREATE TABLE naming_sequences (
               root_template_id TEXT PRIMARY KEY REFERENCES templates(id) ON DELETE CASCADE,
               next_value INTEGER NOT NULL DEFAULT 1 CHECK (next_value >= 1)
             );
             CREATE TABLE fields (
               id TEXT PRIMARY KEY,
               name TEXT NOT NULL COLLATE NOCASE UNIQUE,
               field_type TEXT NOT NULL CHECK (field_type IN
                 ('text','number','checkbox','date','datetime','link','linkList','textList','numberList')),
               role TEXT NOT NULL DEFAULT 'Ordinary Field',
               definition TEXT NOT NULL DEFAULT '',
               required INTEGER NOT NULL DEFAULT 0 CHECK (required IN (0,1)),
               created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
               updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
             );
             CREATE TABLE template_fields (
               template_id TEXT NOT NULL REFERENCES templates(id) ON DELETE CASCADE,
               field_id TEXT NOT NULL REFERENCES fields(id) ON DELETE CASCADE,
               position INTEGER NOT NULL CHECK (position >= 0),
               PRIMARY KEY (template_id, field_id)
             );
             CREATE TABLE instances (
               id TEXT PRIMARY KEY,
               name TEXT NOT NULL COLLATE NOCASE UNIQUE,
               template_id TEXT NOT NULL REFERENCES templates(id) ON DELETE RESTRICT,
               notes TEXT NOT NULL DEFAULT '',
               completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0,1)),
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
               ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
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
               payload_json TEXT NOT NULL DEFAULT '{}',
               created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
             );",
        )?;
        transaction.execute("INSERT INTO schema_migrations (version,name) VALUES (1,'canonical-workspace')", [])?;
        transaction.commit()?;
        applied = 1;
    }
    if applied < 2 {
        let transaction = connection.transaction()?;
        transaction.execute_batch(
            "CREATE INDEX idx_templates_parent ON templates(parent_template_id);
             CREATE INDEX idx_template_fields_order ON template_fields(template_id,position);
             CREATE INDEX idx_instances_template ON instances(template_id);
             CREATE INDEX idx_instance_values_field ON instance_values(field_id);
             CREATE INDEX idx_instance_links_target ON instance_links(target_instance_id);
             CREATE INDEX idx_instance_links_field ON instance_links(field_id);
             CREATE INDEX idx_audit_revision ON audit_log(revision DESC,id DESC);",
        )?;
        transaction.execute("INSERT INTO schema_migrations (version,name) VALUES (2,'workspace-indexes')", [])?;
        transaction.commit()?;
        applied = 2;
    }
    if applied < 3 {
        let transaction = connection.transaction()?;
        transaction.execute_batch(
            "ALTER TABLE fields ADD COLUMN allowed_target_template_id TEXT
               REFERENCES templates(id) ON DELETE RESTRICT;
             CREATE INDEX idx_fields_allowed_target_template
               ON fields(allowed_target_template_id);
             CREATE TABLE attachments (
               id TEXT PRIMARY KEY,
               instance_id TEXT NOT NULL REFERENCES instances(id) ON DELETE RESTRICT,
               original_name TEXT NOT NULL,
               stored_name TEXT NOT NULL UNIQUE,
               mime_type TEXT NOT NULL,
               size_bytes INTEGER NOT NULL CHECK (size_bytes >= 0),
               checksum_sha256 TEXT NOT NULL CHECK (
                 length(checksum_sha256) = 64 AND
                 checksum_sha256 NOT GLOB '*[^0-9a-f]*'
               ),
               ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
               status TEXT NOT NULL DEFAULT 'active'
                 CHECK (status IN ('active','archived')),
               created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
               updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
               UNIQUE (instance_id, status, ordinal)
             );
             CREATE INDEX idx_attachments_instance_status_order
               ON attachments(instance_id,status,ordinal,id);",
        )?;
        transaction.execute(
            "INSERT INTO schema_migrations (version,name) VALUES (3,'relational-contracts-and-attachments')",
            [],
        )?;
        transaction.commit()?;
        applied = 3;
    }
    if applied < 4 {
        let transaction = connection.transaction()?;
        transaction.execute_batch(
            "CREATE TABLE inbox_files (
               id TEXT PRIMARY KEY,
               original_name TEXT NOT NULL,
               stored_name TEXT NOT NULL UNIQUE,
               mime_type TEXT NOT NULL,
               size_bytes INTEGER NOT NULL CHECK (size_bytes >= 0),
               checksum_sha256 TEXT NOT NULL CHECK (
                 length(checksum_sha256) = 64 AND
                 checksum_sha256 NOT GLOB '*[^0-9a-f]*'
               ),
               ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
               status TEXT NOT NULL DEFAULT 'inbox'
                 CHECK (status IN ('inbox','archived')),
               created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
               updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
               UNIQUE (status, ordinal)
             );
             CREATE INDEX idx_inbox_files_status_order
               ON inbox_files(status,ordinal,id);
             CREATE TRIGGER attachments_owner_immutable
             BEFORE UPDATE OF instance_id ON attachments
             WHEN NEW.instance_id <> OLD.instance_id
             BEGIN
               SELECT RAISE(ABORT,'Attachment ownership is immutable');
             END;",
        )?;
        transaction.execute(
            "INSERT INTO schema_migrations (version,name) VALUES (4,'governed-file-inbox')",
            [],
        )?;
        transaction.commit()?;
        applied = 4;
    }
    if applied < 5 {
        let transaction = connection.transaction()?;
        transaction.execute_batch(
            "ALTER TABLE fields ADD COLUMN function_result_type TEXT
               CHECK (function_result_type IS NULL OR function_result_type IN
                 ('text','number','checkbox','date','datetime','duration'));
             ALTER TABLE fields ADD COLUMN formula_json TEXT
               CHECK (formula_json IS NULL OR json_valid(formula_json));
             CREATE TABLE function_field_dependencies (
               function_field_id TEXT NOT NULL REFERENCES fields(id) ON DELETE CASCADE,
               dependency_field_id TEXT NOT NULL REFERENCES fields(id) ON DELETE RESTRICT,
               ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
               PRIMARY KEY (function_field_id, dependency_field_id),
               UNIQUE (function_field_id, ordinal),
               CHECK (function_field_id <> dependency_field_id)
             );
             CREATE TABLE analyses (
               id TEXT PRIMARY KEY,
               name TEXT NOT NULL COLLATE NOCASE UNIQUE,
               description TEXT NOT NULL DEFAULT '',
               source_template_id TEXT NOT NULL REFERENCES templates(id) ON DELETE RESTRICT,
               configuration_json TEXT NOT NULL CHECK (json_valid(configuration_json)),
               created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
               updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
             );
             CREATE INDEX idx_analyses_source_template
               ON analyses(source_template_id);
             CREATE TABLE analysis_field_dependencies (
               analysis_id TEXT NOT NULL REFERENCES analyses(id) ON DELETE CASCADE,
               field_id TEXT NOT NULL REFERENCES fields(id) ON DELETE RESTRICT,
               PRIMARY KEY (analysis_id, field_id)
             );
             CREATE TRIGGER fields_function_contract_insert
             BEFORE INSERT ON fields
             WHEN (NEW.function_result_type IS NULL) <> (NEW.formula_json IS NULL)
             BEGIN
               SELECT RAISE(ABORT,'Function result type and formula must be stored together');
             END;
             CREATE TRIGGER fields_function_contract_update
             BEFORE UPDATE OF function_result_type,formula_json ON fields
             WHEN (NEW.function_result_type IS NULL) <> (NEW.formula_json IS NULL)
             BEGIN
               SELECT RAISE(ABORT,'Function result type and formula must be stored together');
             END;
             CREATE TRIGGER function_values_are_derived
             BEFORE INSERT ON instance_values
             WHEN EXISTS(SELECT 1 FROM fields WHERE id=NEW.field_id AND formula_json IS NOT NULL)
             BEGIN
               SELECT RAISE(ABORT,'Function Fields are derived and cannot store Instance values');
             END;
             CREATE TRIGGER function_links_are_derived
             BEFORE INSERT ON instance_links
             WHEN EXISTS(SELECT 1 FROM fields WHERE id=NEW.field_id AND formula_json IS NOT NULL)
             BEGIN
               SELECT RAISE(ABORT,'Function Fields are derived and cannot store Instance links');
             END;",
        )?;
        transaction.execute(
            "INSERT INTO schema_migrations (version,name) VALUES (5,'functions-and-analytics')",
            [],
        )?;
        transaction.commit()?;
        applied = 5;
    }
    if applied < 6 {
        let transaction = connection.transaction()?;
        transaction.execute_batch(
            "ALTER TABLE templates ADD COLUMN template_kind TEXT NOT NULL DEFAULT 'user'
               CHECK (template_kind IN ('user','intrinsic'));
             ALTER TABLE templates ADD COLUMN intrinsic_key TEXT;
             ALTER TABLE templates ADD COLUMN intrinsic_display_name TEXT;
             CREATE UNIQUE INDEX idx_templates_intrinsic_key
               ON templates(intrinsic_key) WHERE intrinsic_key IS NOT NULL;
             ALTER TABLE fields ADD COLUMN semantic_type TEXT
               CHECK (semantic_type IS NULL OR semantic_type IN ('temporal','location'));
             ALTER TABLE instances ADD COLUMN canonical_key TEXT;
             ALTER TABLE instances ADD COLUMN intrinsic_display_name TEXT;
             CREATE UNIQUE INDEX idx_instances_intrinsic_canonical
               ON instances(template_id,canonical_key) WHERE canonical_key IS NOT NULL;
             CREATE TABLE derived_relationships (
               id TEXT PRIMARY KEY,
               source_instance_id TEXT NOT NULL REFERENCES instances(id) ON DELETE CASCADE,
               target_instance_id TEXT NOT NULL REFERENCES instances(id) ON DELETE RESTRICT,
               relation_kind TEXT NOT NULL CHECK (relation_kind IN ('temporal','location')),
               field_id TEXT REFERENCES fields(id) ON DELETE CASCADE,
               provenance_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(provenance_json)),
               created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
               updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
               CHECK (source_instance_id <> target_instance_id)
             );
             CREATE INDEX idx_derived_relationships_source
               ON derived_relationships(source_instance_id);
             CREATE INDEX idx_derived_relationships_target
               ON derived_relationships(target_instance_id);
             CREATE INDEX idx_derived_relationships_field
               ON derived_relationships(field_id) WHERE field_id IS NOT NULL;",
        )?;
        intrinsics::seed_templates(&transaction)?;
        transaction.execute(
            "INSERT INTO schema_migrations (version,name) VALUES (6,'intrinsic-templates-and-derived-values')",
            [],
        )?;
        transaction.commit()?;
        applied = 6;
    }
    if applied != CURRENT_SCHEMA_VERSION {
        return Err(RepositoryError::Governance(format!(
            "Unsupported workspace schema version {applied}. Expected {CURRENT_SCHEMA_VERSION}."
        )));
    }
    Ok(())
}

fn generate_id(connection: &Connection, prefix: &str) -> Result<String, RepositoryError> {
    let random: String = connection.query_row("SELECT lower(hex(randomblob(16)))", [], |row| row.get(0))?;
    Ok(format!("{prefix}_{random}"))
}

fn workspace_revision(connection: &Connection) -> Result<i64, RepositoryError> {
    Ok(connection.query_row("SELECT revision FROM workspace_meta WHERE singleton=1", [], |row| row.get(0))?)
}

fn ensure_expected_revision(connection:&Connection,expected_revision:i64)->Result<(),RepositoryError>{
    let current_revision=workspace_revision(connection)?;
    if current_revision!=expected_revision{
        return Err(RepositoryError::Governance(format!(
            "The workspace changed from revision {expected_revision} to {current_revision}. Refresh before committing this operation."
        )));
    }
    Ok(())
}

fn ensure_expected_workspace_context(
    connection:&Connection,workspace_id:&str,expected_revision:i64
)->Result<(),RepositoryError>{
    let stored_id:String=connection.query_row(
        "SELECT id FROM workspace_meta WHERE singleton=1",[],|row|row.get(0)
    )?;
    if stored_id!=workspace_id{
        return Err(RepositoryError::Governance(
            "The requested workspace is no longer active. No file operation was performed.".to_string()
        ));
    }
    ensure_expected_revision(connection,expected_revision)
}

fn validate_attachment_identity(id:&str)->Result<(),RepositoryError>{
    let Some(token)=id.strip_prefix("attachment_") else{
        return Err(RepositoryError::Governance("Attachment identity is malformed.".to_string()));
    };
    if token.len()!=32||!token.bytes().all(|byte|byte.is_ascii_hexdigit()){
        return Err(RepositoryError::Governance("Attachment identity is malformed.".to_string()));
    }
    Ok(())
}

fn validate_attachment_insert(insert:&AttachmentInsert)->Result<(),RepositoryError>{
    validate_attachment_identity(&insert.id)?;
    let original_name=insert.original_name.trim();
    if original_name.is_empty()||original_name.chars().count()>1024||original_name.chars().any(char::is_control){
        return Err(RepositoryError::Governance("Attachment filename is blank, too long, or contains control characters.".to_string()));
    }
    if !insert.stored_name.starts_with(&insert.id)||insert.stored_name.len()>insert.id.len()+17{
        return Err(RepositoryError::Governance("Attachment storage name does not match its stable identity.".to_string()));
    }
    let suffix=&insert.stored_name[insert.id.len()..];
    if !suffix.is_empty()&&!(suffix.starts_with('.')&&suffix.len()>1&&suffix[1..].bytes().all(|byte|byte.is_ascii_alphanumeric())){
        return Err(RepositoryError::Governance("Attachment storage name contains an unsafe extension.".to_string()));
    }
    if insert.mime_type.trim().is_empty()||insert.mime_type.len()>255||insert.mime_type.chars().any(char::is_control){
        return Err(RepositoryError::Governance("Attachment MIME type is invalid.".to_string()));
    }
    if insert.size_bytes<0{
        return Err(RepositoryError::Governance("Attachment size cannot be negative.".to_string()));
    }
    if insert.checksum_sha256.len()!=64||!insert.checksum_sha256.bytes().all(|byte|byte.is_ascii_hexdigit()&&!byte.is_ascii_uppercase()){
        return Err(RepositoryError::Governance("Attachment checksum must be a lowercase SHA-256 digest.".to_string()));
    }
    Ok(())
}

fn validate_attachment_status(status:&str)->Result<(),RepositoryError>{
    if matches!(status,"active"|"archived"){Ok(())}else{
        Err(RepositoryError::Governance("Attachment status must be active or archived.".to_string()))
    }
}

fn validate_inbox_file_status(status:&str)->Result<(),RepositoryError>{
    if matches!(status,"inbox"|"archived"){Ok(())}else{
        Err(RepositoryError::Governance("Inbox file status must be inbox or archived.".to_string()))
    }
}

fn attachment_ids_for(
    connection:&Connection,instance_id:&str,status:&str
)->Result<Vec<String>,RepositoryError>{
    validate_attachment_status(status)?;
    let mut statement=connection.prepare(
        "SELECT id FROM attachments WHERE instance_id=?1 AND status=?2 ORDER BY ordinal,id"
    )?;
    let rows=statement.query_map(params![instance_id,status],|row|row.get(0))?;
    let collected=rows.collect::<Result<Vec<_>,_>>()?;
    Ok(collected)
}

fn inbox_file_ids_for(
    connection:&Connection,status:&str
)->Result<Vec<String>,RepositoryError>{
    validate_inbox_file_status(status)?;
    let mut statement=connection.prepare(
        "SELECT id FROM inbox_files WHERE status=?1 ORDER BY ordinal,id"
    )?;
    let rows=statement.query_map([status],|row|row.get(0))?;
    let collected=rows.collect::<Result<Vec<_>,_>>()?;
    Ok(collected)
}

fn validate_exact_attachment_order(current:&[String],requested:&[String])->Result<(),RepositoryError>{
    if current.len()!=requested.len(){
        return Err(RepositoryError::Governance(
            "Attachment reordering must include the complete list for this Instance and archive state.".to_string()
        ));
    }
    let current_set=current.iter().collect::<HashSet<_>>();
    let requested_set=requested.iter().collect::<HashSet<_>>();
    if requested_set.len()!=requested.len()||current_set!=requested_set{
        return Err(RepositoryError::Governance(
            "Attachment reordering contains a duplicate, missing, foreign, or differently archived attachment.".to_string()
        ));
    }
    Ok(())
}

fn write_attachment_order(
    transaction:&Transaction<'_>,instance_id:&str,status:&str,attachment_ids:&[String]
)->Result<(),RepositoryError>{
    let current=attachment_ids_for(transaction,instance_id,status)?;
    validate_exact_attachment_order(&current,attachment_ids)?;
    if attachment_ids.is_empty(){return Ok(());}
    let maximum:i64=transaction.query_row(
        "SELECT COALESCE(MAX(ordinal),-1) FROM attachments WHERE instance_id=?1 AND status=?2",
        params![instance_id,status],|row|row.get(0)
    )?;
    let offset=maximum.checked_add(attachment_ids.len() as i64+1)
        .ok_or_else(||RepositoryError::Governance("Attachment order is too large to rewrite safely.".to_string()))?;
    transaction.execute(
        "UPDATE attachments SET ordinal=ordinal+?1 WHERE instance_id=?2 AND status=?3",
        params![offset,instance_id,status],
    )?;
    for (ordinal,attachment_id) in attachment_ids.iter().enumerate(){
        transaction.execute(
            "UPDATE attachments SET ordinal=?1,updated_at=CURRENT_TIMESTAMP
             WHERE id=?2 AND instance_id=?3 AND status=?4",
            params![ordinal as i64,attachment_id,instance_id,status],
        )?;
    }
    Ok(())
}

fn write_inbox_file_order(
    transaction:&Transaction<'_>,status:&str,file_ids:&[String]
)->Result<(),RepositoryError>{
    let current=inbox_file_ids_for(transaction,status)?;
    validate_exact_attachment_order(&current,file_ids)?;
    if file_ids.is_empty(){return Ok(());}
    let maximum:i64=transaction.query_row(
        "SELECT COALESCE(MAX(ordinal),-1) FROM inbox_files WHERE status=?1",
        [status],|row|row.get(0)
    )?;
    let offset=maximum
        .checked_add(file_ids.len() as i64)
        .and_then(|value|value.checked_add(1_000_001))
        .ok_or_else(||RepositoryError::Governance(
            "Inbox order is too large to rewrite safely.".to_string()
        ))?;
    transaction.execute(
        "UPDATE inbox_files SET ordinal=ordinal+?1 WHERE status=?2",
        params![offset,status],
    )?;
    for (ordinal,file_id) in file_ids.iter().enumerate(){
        transaction.execute(
            "UPDATE inbox_files SET ordinal=?1,updated_at=CURRENT_TIMESTAMP
             WHERE id=?2 AND status=?3",
            params![ordinal as i64,file_id,status],
        )?;
    }
    Ok(())
}

fn finish_attachment_transaction(
    transaction:Transaction<'_>,database_path:&str
)->Result<WorkspaceState,RepositoryError>{
    validate_storage_integrity(&transaction)?;
    transaction.execute(
        "UPDATE workspace_meta SET revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE singleton=1",
        [],
    )?;
    // Materialize the return value while the transaction is still open. This
    // prevents a successful SQLite commit followed by a failed state reload
    // from being mistaken for a failed commit by the filesystem coordinator.
    let state=load_workspace_state(&transaction,database_path)?;
    transaction.commit()?;
    Ok(state)
}

fn load_workspace_state(connection: &Connection, database_path: &str) -> Result<WorkspaceState, RepositoryError> {
    let workspace = connection.query_row(
        "SELECT id,name,revision,created_at,updated_at FROM workspace_meta WHERE singleton=1", [],
        |row| Ok(WorkspaceInfo {
            id: row.get(0)?, name: row.get(1)?, revision: row.get(2)?,
            database_path: database_path.to_string(), persistent:true, created_at: row.get(3)?, updated_at: row.get(4)?,
        }),
    )?;
    let fields = {
        let mut statement = connection.prepare(
            "SELECT id,name,COALESCE(semantic_type,field_type),allowed_target_template_id,role,definition,required,
                    function_result_type,formula_json,created_at,updated_at
             FROM fields ORDER BY name COLLATE NOCASE,id"
        )?;
        let rows=statement.query_map([], |row| Ok(FieldRecord {
            id: row.get(0)?, name: row.get(1)?,
            field_type: if row.get::<_,Option<String>>(7)?.is_some() { "function".to_string() } else { row.get(2)? },
            allowed_target_template_id: row.get(3)?, role: row.get(4)?, definition: row.get(5)?, required: row.get(6)?,
            function_result_type: row.get(7)?,
            formula: row.get::<_,Option<String>>(8)?.map(|value|serde_json::from_str(&value)).transpose().map_err(|error|{
                rusqlite::Error::FromSqlConversionFailure(8,rusqlite::types::Type::Text,Box::new(error))
            })?,
            created_at: row.get(9)?, updated_at: row.get(10)?,
        }))?;
        let collected=rows.collect::<Result<Vec<_>,_>>()?;
        collected
    };
    let template_rows = {
        let mut statement = connection.prepare(
            "SELECT id,COALESCE(intrinsic_display_name,name),template_kind,intrinsic_key,
                    definition,parent_template_id,version,created_at,updated_at
             FROM templates
             ORDER BY CASE template_kind WHEN 'user' THEN 0 ELSE 1 END,
                      COALESCE(intrinsic_display_name,name) COLLATE NOCASE,id"
        )?;
        let rows=statement.query_map([], |row| Ok((
            row.get::<_,String>(0)?, row.get::<_,String>(1)?, row.get::<_,String>(2)?,
            row.get::<_,Option<String>>(3)?, row.get::<_,String>(4)?,
            row.get::<_,Option<String>>(5)?, row.get::<_,i64>(6)?,
            row.get::<_,String>(7)?, row.get::<_,String>(8)?,
        )))?;
        let collected=rows.collect::<Result<Vec<_>,_>>()?;
        collected
    };
    let mut templates = Vec::with_capacity(template_rows.len());
    for (id,name,kind,intrinsic_key,definition,parent_template_id,version,created_at,updated_at) in template_rows {
        templates.push(TemplateRecord {
            naming_convention: effective_naming_convention(connection,&id)?,
            direct_field_ids: direct_field_ids(connection,&id)?,
            effective_field_ids: effective_field_ids(connection,&id)?,
            id,name,kind,intrinsic_key,definition,parent_template_id,version,created_at,updated_at,
        });
    }
    let instance_rows = {
        let mut statement = connection.prepare(
            "SELECT id,COALESCE(intrinsic_display_name,name),template_id,canonical_key,
                    notes,completed,created_at,updated_at
             FROM instances
             ORDER BY CASE WHEN canonical_key IS NULL THEN 0 ELSE 1 END,
                      COALESCE(intrinsic_display_name,name) COLLATE NOCASE,id"
        )?;
        let rows=statement.query_map([], |row| Ok((
            row.get::<_,String>(0)?, row.get::<_,String>(1)?, row.get::<_,String>(2)?,
            row.get::<_,Option<String>>(3)?, row.get::<_,String>(4)?, row.get::<_,bool>(5)?,
            row.get::<_,String>(6)?, row.get::<_,String>(7)?,
        )))?;
        let collected=rows.collect::<Result<Vec<_>,_>>()?;
        collected
    };
    let mut instances = Vec::with_capacity(instance_rows.len());
    for (id,name,template_id,canonical_key,notes,completed,created_at,updated_at) in instance_rows {
        instances.push(InstanceRecord {
            values: load_instance_values(connection,&id)?, id,name,template_id,canonical_key,notes,completed,created_at,updated_at,
        });
    }
    let derived_relationships=intrinsics::load_relationships(connection)?;
    let attachments=load_attachments(connection)?;
    let inbox_files=load_inbox_files(connection)?;
    let analyses=load_analyses(connection)?;
    let attachment_bytes=attachments.iter().map(|attachment|attachment.size_bytes).sum();
    let inbox_file_bytes=inbox_files.iter().map(|file|file.size_bytes).sum();
    let audit_entries=load_audit_entries(connection,Some(250))?;
    Ok(WorkspaceState {
        summary: WorkspaceSummary {
            templates:templates.iter().filter(|template|template.kind=="user").count() as i64,
            intrinsic_templates:templates.iter().filter(|template|template.kind=="intrinsic").count() as i64,
            fields:fields.len() as i64,
            instances:instances.iter().filter(|instance|instance.canonical_key.is_none()).count() as i64,
            intrinsic_instances:instances.iter().filter(|instance|instance.canonical_key.is_some()).count() as i64,
            analyses:analyses.len() as i64,
            attachments:attachments.len() as i64,
            attachment_bytes,
            inbox_files:inbox_files.len() as i64,
            inbox_file_bytes,
        },
        workspace,templates,fields,instances,derived_relationships,analyses,attachments,inbox_files,audit_entries,
    })
}

fn load_analyses(connection:&Connection)->Result<Vec<AnalysisRecord>,RepositoryError>{
    let mut statement=connection.prepare(
        "SELECT id,name,description,source_template_id,configuration_json,created_at,updated_at
         FROM analyses ORDER BY updated_at DESC,name COLLATE NOCASE,id"
    )?;
    let rows=statement.query_map([],|row|Ok((
        row.get::<_,String>(0)?,row.get::<_,String>(1)?,row.get::<_,String>(2)?,
        row.get::<_,String>(3)?,row.get::<_,String>(4)?,row.get::<_,String>(5)?,row.get::<_,String>(6)?,
    )))?;
    rows.map(|row|{
        let (id,name,description,source_template_id,configuration_json,created_at,updated_at)=row?;
        Ok(AnalysisRecord{id,name,description,source_template_id,
            definition:serde_json::from_str(&configuration_json)?,created_at,updated_at})
    }).collect()
}

fn load_attachments(connection:&Connection)->Result<Vec<AttachmentRecord>,RepositoryError>{
    let mut statement=connection.prepare(
        "SELECT id,instance_id,original_name,stored_name,mime_type,size_bytes,
                checksum_sha256,ordinal,status,created_at,updated_at
         FROM attachments
         ORDER BY instance_id,
                  CASE status WHEN 'active' THEN 0 ELSE 1 END,
                  ordinal,id"
    )?;
    let rows=statement.query_map([],|row|Ok(AttachmentRecord{
        id:row.get(0)?,instance_id:row.get(1)?,original_name:row.get(2)?,stored_name:row.get(3)?,
        mime_type:row.get(4)?,size_bytes:row.get(5)?,checksum_sha256:row.get(6)?,ordinal:row.get(7)?,
        status:row.get(8)?,created_at:row.get(9)?,updated_at:row.get(10)?,
    }))?;
    let collected=rows.collect::<Result<Vec<_>,_>>()?;
    Ok(collected)
}

fn load_inbox_files(connection:&Connection)->Result<Vec<InboxFileRecord>,RepositoryError>{
    let mut statement=connection.prepare(
        "SELECT id,original_name,stored_name,mime_type,size_bytes,checksum_sha256,
                ordinal,status,created_at,updated_at
         FROM inbox_files
         ORDER BY CASE status WHEN 'inbox' THEN 0 ELSE 1 END,ordinal,id"
    )?;
    let rows=statement.query_map([],|row|Ok(InboxFileRecord{
        id:row.get(0)?,original_name:row.get(1)?,stored_name:row.get(2)?,mime_type:row.get(3)?,
        size_bytes:row.get(4)?,checksum_sha256:row.get(5)?,ordinal:row.get(6)?,status:row.get(7)?,
        created_at:row.get(8)?,updated_at:row.get(9)?,
    }))?;
    let collected=rows.collect::<Result<Vec<_>,_>>()?;
    Ok(collected)
}

fn load_audit_entries(connection:&Connection,limit:Option<i64>)->Result<Vec<AuditEntry>,RepositoryError>{
    let sql=if limit.is_some(){
        "SELECT id,revision,operation,entity_kind,entity_id,summary,payload_json,created_at FROM audit_log ORDER BY id DESC LIMIT ?1"
    }else{
        "SELECT id,revision,operation,entity_kind,entity_id,summary,payload_json,created_at FROM audit_log ORDER BY id DESC"
    };
    let mut statement=connection.prepare(sql)?;
    let collect_rows=|row:&rusqlite::Row<'_>|Ok((
        row.get::<_,i64>(0)?,row.get::<_,i64>(1)?,row.get::<_,String>(2)?,row.get::<_,String>(3)?,
        row.get::<_,Option<String>>(4)?,row.get::<_,String>(5)?,row.get::<_,String>(6)?,row.get::<_,String>(7)?,
    ));
    let rows=if let Some(limit)=limit{
        let mapped=statement.query_map([limit],collect_rows)?;
        let collected=mapped.collect::<Result<Vec<_>,_>>()?;
        collected
    }else{
        let mapped=statement.query_map([],collect_rows)?;
        let collected=mapped.collect::<Result<Vec<_>,_>>()?;
        collected
    };
    rows.into_iter().map(|(id,revision,operation,object_kind,object_id,summary,payload,created_at)|Ok(AuditEntry{
        id,revision,operation,object_kind,object_id,summary,payload:serde_json::from_str(&payload)?,created_at,
    })).collect()
}

fn load_instance_values(connection:&Connection, instance_id:&str) -> Result<Vec<InstanceValueRecord>,RepositoryError> {
    let template_id:String = connection.query_row("SELECT template_id FROM instances WHERE id=?1",[instance_id],|row|row.get(0))?;
    let effective = effective_field_ids(connection,&template_id)?;
    let mut values=Vec::new();
    for field_id in effective {
        let (value,error,derived)=load_value_with_status(connection,instance_id,&field_id,&mut HashSet::new())?;
        if let Some(value)=value {
            values.push(InstanceValueRecord{field_id,value,derived,error});
        } else if derived && error.is_some() {
            values.push(InstanceValueRecord{field_id,value:Value::Null,derived,error});
        }
    }
    Ok(values)
}

fn direct_field_ids(connection:&Connection, template_id:&str)->Result<Vec<String>,RepositoryError>{
    let mut statement=connection.prepare("SELECT field_id FROM template_fields WHERE template_id=?1 ORDER BY position,field_id")?;
    let rows=statement.query_map([template_id],|row|row.get(0))?;
    let collected=rows.collect::<Result<Vec<_>,_>>()?;
    Ok(collected)
}

fn effective_field_ids(connection:&Connection,template_id:&str)->Result<Vec<String>,RepositoryError>{
    effective_field_ids_with_override(connection,template_id,None)
}

fn effective_field_ids_with_override(
    connection:&Connection,template_id:&str,parent_override:Option<(&str,Option<&str>)>
)->Result<Vec<String>,RepositoryError>{
    let mut chain=Vec::new(); let mut cursor=Some(template_id.to_string()); let mut seen=HashSet::new();
    while let Some(id)=cursor {
        if !seen.insert(id.clone()) { return Err(RepositoryError::Governance("The Template hierarchy contains a cycle.".to_string())); }
        chain.push(id.clone());
        cursor=if parent_override.is_some_and(|(target,_)|target==id) {
            parent_override.and_then(|(_,parent)|parent.map(ToOwned::to_owned))
        } else {
            connection.query_row("SELECT parent_template_id FROM templates WHERE id=?1",[&id],|row|row.get::<_,Option<String>>(0))
                .optional()?.ok_or_else(||RepositoryError::Governance(format!("Unknown Template ID: {id}")))?
        };
    }
    chain.reverse(); let mut result=Vec::new(); let mut seen_fields=HashSet::new();
    for id in chain { for field_id in direct_field_ids(connection,&id)? { if seen_fields.insert(field_id.clone()){result.push(field_id);} } }
    Ok(result)
}

fn root_template_id(connection:&Connection,template_id:&str)->Result<String,RepositoryError>{
    let mut cursor=template_id.to_string(); let mut seen=HashSet::new();
    loop {
        if !seen.insert(cursor.clone()){return Err(RepositoryError::Governance("The Template hierarchy contains a cycle.".to_string()));}
        let parent=connection.query_row("SELECT parent_template_id FROM templates WHERE id=?1",[&cursor],|row|row.get::<_,Option<String>>(0))
            .optional()?.ok_or_else(||RepositoryError::Governance(format!("Unknown Template ID: {cursor}")))?;
        match parent { Some(parent)=>cursor=parent, None=>return Ok(cursor) }
    }
}

fn effective_naming_convention(connection:&Connection,template_id:&str)->Result<String,RepositoryError>{
    let root=root_template_id(connection,template_id)?;
    connection.query_row("SELECT naming_convention FROM templates WHERE id=?1",[root],|row|row.get::<_,Option<String>>(0))?
        .ok_or_else(||RepositoryError::Governance("A root Template lacks its Naming Convention.".to_string()))
}

fn descendant_template_ids(connection:&Connection,template_id:&str,include_self:bool)->Result<Vec<String>,RepositoryError>{
    let mut statement=connection.prepare(
        "WITH RECURSIVE d(id,depth) AS (
           SELECT id,0 FROM templates WHERE id=?1 UNION ALL
           SELECT t.id,d.depth+1 FROM templates t JOIN d ON t.parent_template_id=d.id
         ) SELECT id FROM d WHERE depth>=?2 ORDER BY depth,id"
    )?;
    let rows=statement.query_map(params![template_id,if include_self{0}else{1}],|row|row.get(0))?;
    let collected=rows.collect::<Result<Vec<_>,_>>()?;
    Ok(collected)
}

fn entity_reference(connection:&Connection,kind:&str,id:&str)->Result<EntityReference,RepositoryError>{
    let table=match kind{"template"=>"templates","field"=>"fields","instance"=>"instances","analysis"=>"analyses",_
        =>return Err(RepositoryError::Governance(format!("Unknown entity kind: {kind}")))};
    let name_column=if matches!(kind,"template"|"instance"){"COALESCE(intrinsic_display_name,name)"}else{"name"};
    let name=connection.query_row(&format!("SELECT {name_column} FROM {table} WHERE id=?1"),[id],|row|row.get(0))
        .optional()?.ok_or_else(||RepositoryError::Governance(format!("Unknown {kind} ID: {id}")))?;
    Ok(EntityReference{id:id.to_string(),kind:kind.to_string(),name})
}

fn base_preview(connection:&Connection,operation:&Operation)->Result<ImpactPreview,RepositoryError>{
    Ok(ImpactPreview{
        operation:operation.kind().to_string(),allowed:true,destructive:false,revision:workspace_revision(connection)?,
        summary:operation.kind().to_string(),counts:ImpactCounts::default(),affected:Vec::new(),blockers:Vec::new(),warnings:Vec::new(),
    })
}

fn validate_system_operation_boundaries(
    connection:&Connection,
    operation:&Operation,
)->Result<(),RepositoryError>{
    let user_template=|id:&str|intrinsics::ensure_user_template(connection,id);
    let user_instance=|id:&str|intrinsics::ensure_user_instance(connection,id);
    match operation{
        Operation::CreateTemplate{parent_template_id,..}=>{
            if let Some(id)=parent_template_id{user_template(id)?;}
        }
        Operation::UpdateTemplate{template_id,parent_template_id,..}=>{
            user_template(template_id)?;
            if let ParentPatch::Set(id)=parent_template_id{user_template(id)?;}
        }
        Operation::SetTemplateParent{template_id,parent_template_id}=>{
            user_template(template_id)?;
            if let Some(id)=parent_template_id{user_template(id)?;}
        }
        Operation::DeleteTemplate{template_id}=>user_template(template_id)?,
        Operation::CreateField{template_id,..}|Operation::CreateFunctionField{template_id,..}=>{
            if let Some(id)=template_id{user_template(id)?;}
        }
        Operation::AddTemplateField{template_id,..}
        |Operation::RemoveTemplateField{template_id,..}
        |Operation::ReorderTemplateField{template_id,..}=>user_template(template_id)?,
        Operation::MoveFieldIntroduction{from_template_id,to_template_id,..}=>{
            user_template(from_template_id)?;user_template(to_template_id)?;
        }
        Operation::CreateInstance{template_id,..}=>user_template(template_id)?,
        Operation::UpdateInstance{instance_id,template_id,..}=>{
            user_instance(instance_id)?;
            if let Some(id)=template_id{user_template(id)?;}
        }
        Operation::ReclassifyInstance{instance_id,template_id}=>{
            user_instance(instance_id)?;user_template(template_id)?;
        }
        Operation::DeleteInstance{instance_id}
        |Operation::SetInstanceValue{instance_id,..}
        |Operation::ClearInstanceValue{instance_id,..}=>user_instance(instance_id)?,
        _=>{}
    }
    Ok(())
}

fn preview_operation_on(connection:&Connection,operation:&Operation)->Result<ImpactPreview,RepositoryError>{
    validate_system_operation_boundaries(connection,operation)?;
    let mut preview=base_preview(connection,operation)?;
    match operation {
        Operation::RenameWorkspace{name}=>{
            require_name(name,"Workspace")?;
            preview.summary=format!("Rename the workspace to {}.",name.trim());
        }
        Operation::CreateTemplate{name,parent_template_id,naming_convention,..}=>{
            require_name(name,"Template")?; normalise_naming_convention(naming_convention)?;
            ensure_unique_name(connection,"templates",None,name,"Template")?;
            if let Some(parent)=parent_template_id { preview.affected.push(entity_reference(connection,"template",parent)?); }
            preview.summary=format!("Create Template {}.",name.trim());
        }
        Operation::UpdateTemplate{template_id,name,naming_convention,parent_template_id,..}=>{
            preview.affected.push(entity_reference(connection,"template",template_id)?);
            if let Some(name)=name { require_name(name,"Template")?; ensure_unique_name(connection,"templates",Some(template_id),name,"Template")?; }
            let requested_parent=parent_patch_value(parent_template_id);
            let parent_change=actual_parent_change(connection,template_id,requested_parent.clone())?;
            if let Some(parent)=&parent_change {
                ensure_parent_change_valid(connection,template_id,parent.as_deref())?;
                validate_link_targets_after_parent_change(connection,template_id,parent.as_deref())?;
                if let Some(id)=parent { preview.affected.push(entity_reference(connection,"template",id)?); }
                let losses=lost_fields_for_parent_change(connection,template_id,parent.as_deref())?;
                let (_,values)=count_lost_values(connection,&losses)?;
                let (blockers,affected,analyses)=contract_loss_impact(connection,&losses)?;
                let subtree=descendant_template_ids(connection,template_id,true)?;
                let instances=instance_count_for_templates(connection,&subtree)?;
                preview.counts.instances=instances;preview.counts.values=values;preview.destructive=values>0||instances>0;
                preview.counts.templates=subtree.len() as i64;
                preview.counts.analyses=analyses;
                preview.blockers.extend(blockers);preview.affected.extend(affected);
                if values>0{preview.warnings.push(format!("{values} value(s) outside the new inherited contract will be removed transactionally."));}
                if instances>0{preview.warnings.push(format!("Completion will be recomputed for {instances} Instance(s) in the moved Template subtree."));}
            }
            if let Some(convention)=naming_convention {
                let convention=normalise_naming_convention(convention)?;
                let resulting_parent=if let Some(parent)=&requested_parent {parent.clone()} else {
                    connection.query_row("SELECT parent_template_id FROM templates WHERE id=?1",[template_id],|row|row.get::<_,Option<String>>(0))?
                };
                if let Some(parent)=resulting_parent {
                    let inherited=effective_naming_convention(connection,&parent)?;
                    if convention!=inherited {preview.allowed=false;preview.blockers.push("Naming Convention belongs to the root Template and is inherited by descendants.".to_string());}
                }
            }
            preview.counts.templates=preview.counts.templates.max(1);
            preview.summary="Update one canonical Template and any requested hierarchy change atomically.".to_string();
        }
        Operation::SetTemplateParent{template_id,parent_template_id}=>{
            preview.affected.push(entity_reference(connection,"template",template_id)?);
            if let Some(parent)=parent_template_id {preview.affected.push(entity_reference(connection,"template",parent)?);}
            let parent_change=actual_parent_change(connection,template_id,Some(parent_template_id.clone()))?;
            if let Some(parent)=parent_change{
                ensure_parent_change_valid(connection,template_id,parent.as_deref())?;
                validate_link_targets_after_parent_change(connection,template_id,parent.as_deref())?;
                let losses=lost_fields_for_parent_change(connection,template_id,parent.as_deref())?;
                let (_,values)=count_lost_values(connection,&losses)?;
                let (blockers,affected,analyses)=contract_loss_impact(connection,&losses)?;
                let subtree=descendant_template_ids(connection,template_id,true)?;
                let instances=instance_count_for_templates(connection,&subtree)?;
                preview.counts.templates=subtree.len() as i64;preview.counts.instances=instances;preview.counts.values=values;
                preview.counts.analyses=analyses;
                preview.blockers.extend(blockers);preview.affected.extend(affected);
                preview.destructive=values>0||instances>0;
                if values>0 {preview.warnings.push(format!("{values} value(s) outside the new inherited contract will be removed transactionally."));}
                if instances>0{preview.warnings.push(format!("Completion will be recomputed for {instances} Instance(s) in the moved Template subtree."));}
            }else{preview.counts.templates=1;}
            preview.summary="Change the Template parent and recompute inherited Field contracts for its subtree.".to_string();
        }
        Operation::DeleteTemplate{template_id}=>{
            preview.affected.push(entity_reference(connection,"template",template_id)?);
            let descendants=descendant_template_ids(connection,template_id,false)?;
            let instances:i64=connection.query_row("SELECT COUNT(*) FROM instances WHERE template_id=?1",[template_id],|row|row.get(0))?;
            let source_analyses=template_source_analyses(connection,template_id)?;
            let pruned_fields=fields_pruned_by_template_deletion(connection,template_id)?;
            let pruned_field_ids:HashSet<_>=pruned_fields.iter().map(|field|field.id.as_str()).collect();
            let target_contract_fields={
                let mut statement=connection.prepare(
                    "SELECT id FROM fields WHERE allowed_target_template_id=?1 ORDER BY name COLLATE NOCASE,id"
                )?;
                let rows=statement.query_map([template_id],|row|row.get::<_,String>(0))?;
                rows.collect::<Result<Vec<_>,_>>()?.into_iter()
                    .filter(|field_id|!pruned_field_ids.contains(field_id.as_str()))
                    .collect::<Vec<_>>()
            };
            preview.counts.templates=1+descendants.len() as i64;preview.counts.fields=pruned_fields.len() as i64;preview.counts.instances=instances;
            preview.counts.analyses=source_analyses.len() as i64;preview.destructive=true;
            preview.affected.extend(pruned_fields.iter().cloned());
            preview.affected.extend(source_analyses.iter().cloned());
            if !descendants.is_empty(){preview.blockers.push(format!("Delete or reparent {} descendant Template(s) first.",descendants.len()));}
            if instances>0{preview.blockers.push(format!("Delete or reclassify {instances} Instance(s) first."));}
            if !source_analyses.is_empty(){preview.blockers.push(format!(
                "Delete or change the source of {} Analysis record(s) first.",source_analyses.len()
            ));}
            if !target_contract_fields.is_empty(){
                preview.blockers.push(format!(
                    "Change the allowed target on {} Link Field(s) before deleting this Template.",
                    target_contract_fields.len()
                ));
                for field_id in target_contract_fields{
                    preview.affected.push(entity_reference(connection,"field",&field_id)?);
                }
            }
            if !pruned_fields.is_empty(){preview.warnings.push(format!("{} last-use Field(s) will be deleted from the Field Registry by automatic pruning.",pruned_fields.len()));}
            preview.allowed=preview.blockers.is_empty();
            preview.summary="Delete an empty leaf Template and automatically prune any Fields whose final membership it owns.".to_string();
        }
        Operation::CreateField{name,field_type,allowed_target_template_id,role,template_id,position,..}=>{
            require_name(name,"Field")?; normalise_role(role)?;
            let field_type=normalise_field_type(field_type)?;
            validate_allowed_target_contract(
                connection,
                &field_type,
                allowed_target_template_id.as_deref(),
                true,
            )?;
            ensure_unique_name(connection,"fields",None,name,"Field")?;
            if let Some(target)=allowed_target_template_id {
                preview.affected.push(entity_reference(connection,"template",target)?);
            }
            if let Some(template)=template_id {preview.affected.push(entity_reference(connection,"template",template)?); preview.counts.templates=1;}
            if position.is_some_and(|value|value<0){preview.allowed=false;preview.blockers.push("Field position cannot be negative.".to_string());}
            preview.counts.fields=1;
            preview.summary=if template_id.is_some(){format!("Create canonical Field {} and attach it to the Template atomically.",name.trim())}
                else{format!("Create canonical Field {} in the Field Registry.",name.trim())};
        }
        Operation::CreateFunctionField{name,result_type,formula,role,template_id,position,..}=>{
            require_name(name,"Field")?;normalise_role(role)?;
            ensure_unique_name(connection,"fields",None,name,"Field")?;
            let (_,dependencies)=validate_function_definition(connection,None,result_type,formula)?;
            for dependency in &dependencies{
                preview.affected.push(entity_reference(connection,"field",dependency)?);
            }
            if let Some(template)=template_id{
                preview.affected.push(entity_reference(connection,"template",template)?);
                validate_function_template_dependencies(
                    connection,name,std::slice::from_ref(template),&dependencies
                )?;
                let templates=descendant_template_ids(connection,template,true)?;
                preview.counts.templates=templates.len() as i64;
                preview.counts.instances=instance_count_for_templates(connection,&templates)?;
            }
            if position.is_some_and(|value|value<0){
                preview.allowed=false;preview.blockers.push("Field position cannot be negative.".to_string());
            }
            preview.counts.fields=1;
            preview.summary=if template_id.is_some(){
                format!("Create calculated Function Field {} and attach it to the Template contract.",name.trim())
            }else{format!("Create calculated Function Field {} in the Field Registry.",name.trim())};
        }
        Operation::UpdateField{field_id,name,field_type,allowed_target_template_id,role,..}=>{
            preview.affected.push(entity_reference(connection,"field",field_id)?);
            ensure_standard_field_operation(connection,field_id)?;
            if let Some(name)=name {require_name(name,"Field")?;ensure_unique_name(connection,"fields",Some(field_id),name,"Field")?;}
            if let Some(role)=role{normalise_role(role)?;}
            let (current_type,current_target):(String,Option<String>)=connection.query_row(
                "SELECT COALESCE(semantic_type,field_type),allowed_target_template_id FROM fields WHERE id=?1",
                [field_id],
                |row|Ok((row.get(0)?,row.get(1)?)),
            )?;
            let next_type=field_type.as_deref().map(normalise_field_type).transpose()?
                .unwrap_or_else(||current_type.clone());
            let next_target=resulting_allowed_target_template(
                &current_type,
                current_target,
                &next_type,
                allowed_target_template_id,
            );
            validate_allowed_target_contract(connection,&next_type,next_target.as_deref(),true)?;
            if let Some(target)=&next_target {
                preview.affected.push(entity_reference(connection,"template",target)?);
                validate_existing_link_targets(connection,field_id,target)?;
            }
            if let Some(next)=field_type {
                let next=normalise_field_type(next)?;
                if next!=current_type {let (instances,values)=field_value_counts(connection,field_id)?;preview.counts.instances=instances;preview.counts.values=values;preview.destructive=values>0;
                    if values>0{preview.warnings.push(format!("Changing Field Type will clear {values} existing value(s)."));}}
            }
            preview.counts.fields=1;
            preview.counts.templates=all_templates_effectively_using_field(connection,field_id)?.len() as i64;
            preview.summary="Update one canonical Field. Its name and metadata change everywhere by stable ID.".to_string();
        }
        Operation::UpdateFunctionField{field_id,name,result_type,formula,role,..}=>{
            let current=entity_reference(connection,"field",field_id)?;
            preview.affected.push(current.clone());
            ensure_function_field_operation(connection,field_id)?;
            if let Some(name)=name{
                require_name(name,"Field")?;ensure_unique_name(connection,"fields",Some(field_id),name,"Field")?;
            }
            if let Some(role)=role{normalise_role(role)?;}
            let (_,dependencies)=validate_function_definition(connection,Some(field_id),result_type,formula)?;
            validate_proposed_function_cycle(connection,field_id,&dependencies)?;
            let templates=all_templates_effectively_using_field(connection,field_id)?;
            validate_function_template_dependencies(connection,&current.name,&templates,&dependencies)?;
            for dependency in &dependencies{
                preview.affected.push(entity_reference(connection,"field",dependency)?);
            }
            preview.counts.fields=1;preview.counts.templates=templates.len() as i64;
            preview.counts.instances=instance_count_for_templates(connection,&templates)?;
            preview.summary="Update the canonical Function Field formula and recompute every derived value by stable ID.".to_string();
        }
        Operation::DeleteField{field_id}=>{
            preview.affected.push(entity_reference(connection,"field",field_id)?);
            let (dependent_functions,dependent_analyses)=field_dependent_entities(connection,field_id)?;
            let memberships:i64=connection.query_row("SELECT COUNT(*) FROM template_fields WHERE field_id=?1",[field_id],|row|row.get(0))?;
            let affected_templates=all_templates_effectively_using_field(connection,field_id)?.len() as i64;
            let (instances,values)=field_value_counts(connection,field_id)?;
            preview.counts.fields=1;preview.counts.templates=affected_templates;preview.counts.instances=instances;preview.counts.values=values;
            preview.counts.analyses=dependent_analyses.len() as i64;
            preview.destructive=true;
            preview.affected.extend(dependent_functions.iter().cloned());
            preview.affected.extend(dependent_analyses.iter().cloned());
            if !dependent_functions.is_empty(){preview.blockers.push(format!(
                "Update or delete {} Function Field(s) that depend on this Field first.",dependent_functions.len()
            ));}
            if !dependent_analyses.is_empty(){preview.blockers.push(format!(
                "Update or delete {} Analysis record(s) that depend on this Field first.",dependent_analyses.len()
            ));}
            if memberships>0{preview.warnings.push(format!("The Field will be removed from {memberships} direct Template contract(s)."));}
            if values>0{preview.warnings.push(format!("{values} stored value(s) will be deleted."));}
            preview.summary="Delete the canonical Field and all memberships and values that use its stable ID.".to_string();
        }
        Operation::AddTemplateField{template_id,field_id,position}=>{
            preview.affected.push(entity_reference(connection,"template",template_id)?);
            preview.affected.push(entity_reference(connection,"field",field_id)?);
            if effective_field_ids(connection,template_id)?.iter().any(|id|id==field_id){preview.allowed=false;preview.blockers.push("That Field already belongs to the effective Template contract.".to_string());}
            if position.is_some_and(|value|value<0){preview.allowed=false;preview.blockers.push("Field position cannot be negative.".to_string());}
            preview.counts.templates=descendant_template_ids(connection,template_id,true)?.len() as i64;
            preview.summary="Add a canonical Field and propagate the inherited contract to descendants.".to_string();
        }
        Operation::RemoveTemplateField{template_id,field_id}=>{
            preview.affected.push(entity_reference(connection,"template",template_id)?);
            preview.affected.push(entity_reference(connection,"field",field_id)?);
            ensure_direct_membership(connection,template_id,field_id)?;
            let pruned=field_pruned_by_membership_removal(connection,template_id,field_id)?;
            let losses=lost_fields_for_membership_removal(connection,template_id,field_id)?;
            let (instances,values)=count_lost_values(connection,&losses)?;
            let (blockers,affected,analyses)=contract_loss_impact(connection,&losses)?;
            preview.counts.templates=losses.len() as i64;preview.counts.fields=if pruned{1}else{0};preview.counts.instances=instances;preview.counts.values=values;preview.destructive=values>0||pruned;
            preview.counts.analyses=analyses;preview.blockers.extend(blockers);preview.affected.extend(affected);
            if values>0{preview.warnings.push(format!("{values} value(s) outside the resulting contract will be deleted."));}
            if pruned{preview.warnings.push("This is the Field's final Template membership, so the canonical Field will be deleted from the Field Registry by automatic pruning.".to_string());}
            preview.summary="Remove the direct Field membership, propagate the contract change, and prune the Field if it becomes unused.".to_string();
        }
        Operation::ReorderTemplateField{template_id,field_id,position}=>{
            preview.affected.push(entity_reference(connection,"template",template_id)?);
            preview.affected.push(entity_reference(connection,"field",field_id)?);
            ensure_direct_membership(connection,template_id,field_id)?;
            if *position<0{preview.allowed=false;preview.blockers.push("Field position cannot be negative.".to_string());}
            preview.counts.templates=descendant_template_ids(connection,template_id,true)?.len() as i64;
            preview.summary="Reorder directly declared Fields and propagate effective order.".to_string();
        }
        Operation::MoveFieldIntroduction{field_id,from_template_id,to_template_id,position}=>{
            preview.affected.push(entity_reference(connection,"field",field_id)?);
            preview.affected.push(entity_reference(connection,"template",from_template_id)?);
            preview.affected.push(entity_reference(connection,"template",to_template_id)?);
            ensure_direct_membership(connection,from_template_id,field_id)?;
            if from_template_id==to_template_id{
                preview.allowed=false;
                preview.blockers.push("The source and destination Template must be different.".to_string());
            }
            if position.is_some_and(|value|value<0){
                preview.allowed=false;
                preview.blockers.push("Field position cannot be negative.".to_string());
            }
            if let Some(conflict)=move_field_destination_conflict(connection,field_id,from_template_id,to_template_id)?{
                preview.allowed=false;
                preview.blockers.push(conflict);
            }
            let losing=populated_instances_losing_field_after_move(
                connection,field_id,from_template_id,to_template_id
            )?;
            preview.counts.instances=losing.len() as i64;
            preview.counts.values=losing.iter().map(|(_,_,values)|*values).sum();
            if !losing.is_empty(){
                preview.allowed=false;
                preview.blockers.push(format!(
                    "{} populated Instance(s) would lose this Field from their effective Template contract. Move or clear those values first.",
                    losing.len()
                ));
                for (instance_id,_,_) in &losing{
                    preview.affected.push(entity_reference(connection,"instance",instance_id)?);
                }
            }
            let mut affected_templates=descendant_template_ids(connection,from_template_id,true)?;
            affected_templates.extend(descendant_template_ids(connection,to_template_id,true)?);
            affected_templates.sort();affected_templates.dedup();
            preview.counts.templates=affected_templates.len() as i64;
            preview.counts.fields=1;
            preview.summary="Move one canonical Field introduction while preserving every still-covered Instance value.".to_string();
        }
        Operation::CreateInstance{template_id,name,..}=>{
            preview.affected.push(entity_reference(connection,"template",template_id)?);
            let convention=effective_naming_convention(connection,template_id)?;
            if convention=="Unique"{require_name(name,"Instance")?;ensure_unique_name(connection,"instances",None,name,"Instance")?;}
            else if !name.trim().is_empty(){ensure_unique_name(connection,"instances",None,name,"Instance")?;}
            preview.counts.instances=1;preview.summary="Create an empty Instance from the selected Template.".to_string();
        }
        Operation::UpdateInstance{instance_id,name,completed,template_id,..}=>{
            preview.affected.push(entity_reference(connection,"instance",instance_id)?);
            if completed.is_some(){
                return Err(RepositoryError::Governance(
                    "Completed is derived from the Instance's effective Field values and cannot be set manually.".to_string()
                ));
            }
            if let Some(name)=name{require_name(name,"Instance")?;ensure_unique_name(connection,"instances",Some(instance_id),name,"Instance")?;}
            if let Some(next_template)=template_id {
                preview.affected.push(entity_reference(connection,"template",next_template)?);
                let current_template:String=connection.query_row("SELECT template_id FROM instances WHERE id=?1",[instance_id],|row|row.get(0))?;
                if &current_template!=next_template {
                    validate_incoming_link_targets_for_template(connection,instance_id,next_template)?;
                    let current:HashSet<_>=effective_field_ids(connection,&current_template)?.into_iter().collect();
                    let next:HashSet<_>=effective_field_ids(connection,next_template)?.into_iter().collect();
                    let lost=current.difference(&next).cloned().collect::<Vec<_>>();
                    let values=count_instance_values_for_fields(connection,instance_id,&lost)?;
                    preview.counts.values=values;preview.destructive=values>0;
                    if values>0{preview.warnings.push(format!("{values} value(s) outside the new Template contract will be deleted."));}
                }
            }
            preview.counts.instances=1;preview.summary="Update one canonical Instance by stable ID.".to_string();
        }
        Operation::ReclassifyInstance{instance_id,template_id}=>{
            preview.affected.push(entity_reference(connection,"instance",instance_id)?);
            preview.affected.push(entity_reference(connection,"template",template_id)?);
            let current_template:String=connection.query_row("SELECT template_id FROM instances WHERE id=?1",[instance_id],|row|row.get(0))?;
            validate_incoming_link_targets_for_template(connection,instance_id,template_id)?;
            let current:HashSet<_>=effective_field_ids(connection,&current_template)?.into_iter().collect();
            let next:HashSet<_>=effective_field_ids(connection,template_id)?.into_iter().collect();
            let lost=current.difference(&next).cloned().collect::<Vec<_>>();
            let values=count_instance_values_for_fields(connection,instance_id,&lost)?;
            preview.counts.instances=1;preview.counts.values=values;preview.destructive=values>0;
            if values>0{preview.warnings.push(format!("{values} value(s) outside the new Template contract will be deleted."));}
            preview.summary="Reclassify the Instance while retaining values shared by stable Field ID.".to_string();
        }
        Operation::DeleteInstance{instance_id}=>{
            preview.affected.push(entity_reference(connection,"instance",instance_id)?);
            let incoming:i64=connection.query_row("SELECT COUNT(*) FROM instance_links WHERE target_instance_id=?1",[instance_id],|row|row.get(0))?;
            let values:i64=connection.query_row(
                "SELECT (SELECT COUNT(*) FROM instance_values WHERE instance_id=?1)+(SELECT COUNT(*) FROM instance_links WHERE instance_id=?1)",[instance_id],|row|row.get(0))?;
            let (attachments,attachment_bytes):(i64,i64)=connection.query_row(
                "SELECT COUNT(*),COALESCE(SUM(size_bytes),0) FROM attachments WHERE instance_id=?1",
                [instance_id],|row|Ok((row.get(0)?,row.get(1)?))
            )?;
            preview.counts.instances=1;preview.counts.values=values;preview.counts.incoming_links=incoming;
            preview.counts.attachments=attachments;preview.counts.attachment_bytes=attachment_bytes;preview.destructive=true;
            if incoming>0{preview.allowed=false;preview.blockers.push(format!("This Instance is targeted by {incoming} resolved link(s). Clear or redirect them first."));}
            if attachments>0{
                preview.allowed=false;
                preview.blockers.push(format!(
                    "This Instance owns {attachments} managed attachment(s). Archive and permanently delete them before deleting the Instance."
                ));
            }
            preview.summary="Delete the Instance and its own values. Incoming links and attachment ownership are never silently broken.".to_string();
        }
        Operation::SetInstanceValue{instance_id,field_id,value}=>{
            preview.affected.push(entity_reference(connection,"instance",instance_id)?);
            preview.affected.push(entity_reference(connection,"field",field_id)?);
            validate_value_for_instance(connection,instance_id,field_id,value)?;
            preview.counts.instances=1;preview.counts.values=1;preview.summary="Set a typed value by stable Instance and Field IDs.".to_string();
        }
        Operation::ClearInstanceValue{instance_id,field_id}=>{
            preview.affected.push(entity_reference(connection,"instance",instance_id)?);
            preview.affected.push(entity_reference(connection,"field",field_id)?);
            ensure_field_effective_for_instance(connection,instance_id,field_id)?;
            ensure_field_value_is_editable(connection,field_id)?;
            let count=count_instance_values_for_fields(connection,instance_id,std::slice::from_ref(field_id))?;
            preview.counts.instances=1;preview.counts.values=count;preview.destructive=count>0;preview.summary="Clear this Instance value.".to_string();
        }
        Operation::CreateAnalysis{name,source_template_id,definition,..}=>{
            require_name(name,"Analysis")?;
            ensure_unique_name(connection,"analyses",None,name,"Analysis")?;
            preview.affected.push(entity_reference(connection,"template",source_template_id)?);
            let dependencies=validate_analysis_definition(connection,source_template_id,definition)?;
            for field_id in dependencies{
                preview.affected.push(entity_reference(connection,"field",&field_id)?);
            }
            preview.counts.analyses=1;
            preview.summary=format!("Create saved Analysis {} for the selected Template branch.",name.trim());
        }
        Operation::UpdateAnalysis{analysis_id,name,source_template_id,definition,..}=>{
            let current=analysis_audit_payload(connection,analysis_id)?;
            preview.affected.push(entity_reference(connection,"analysis",analysis_id)?);
            if let Some(name)=name{
                require_name(name,"Analysis")?;
                ensure_unique_name(connection,"analyses",Some(analysis_id),name,"Analysis")?;
            }
            let next_source=source_template_id.clone().unwrap_or_else(||
                current.get("sourceTemplateId").and_then(Value::as_str).unwrap_or("").to_string()
            );
            let current_definition=current.get("definition").cloned().unwrap_or(Value::Null);
            let next_definition=definition.as_ref().unwrap_or(&current_definition);
            preview.affected.push(entity_reference(connection,"template",&next_source)?);
            let dependencies=validate_analysis_definition(connection,&next_source,next_definition)?;
            for field_id in dependencies{
                preview.affected.push(entity_reference(connection,"field",&field_id)?);
            }
            preview.counts.analyses=1;
            preview.summary="Update the saved Analysis definition without changing source Instance values.".to_string();
        }
        Operation::DeleteAnalysis{analysis_id}=>{
            preview.affected.push(entity_reference(connection,"analysis",analysis_id)?);
            preview.counts.analyses=1;preview.destructive=true;
            preview.summary="Delete the saved Analysis; source Templates, Fields, and Instances remain unchanged.".to_string();
        }
    }
    if !preview.blockers.is_empty(){preview.allowed=false;}
    Ok(preview)
}

fn apply_operation(transaction:&Transaction<'_>,operation:&Operation,revision:i64)->Result<(),RepositoryError>{
    validate_system_operation_boundaries(transaction,operation)?;
    match operation {
        Operation::RenameWorkspace{name}=>{
            let name=name.trim();
            transaction.execute("UPDATE workspace_meta SET name=?1 WHERE singleton=1",[name])?;
            audit(transaction,revision,operation.kind(),"workspace",None,&format!("Renamed workspace to {name}"),json!({"name":name}))?;
        }
        Operation::CreateTemplate{name,definition,parent_template_id,naming_convention}=>{
            let id=generate_id(transaction,"template")?;
            let convention=normalise_naming_convention(naming_convention)?;
            let stored_convention=if parent_template_id.is_none(){Some(convention)}else{None};
            transaction.execute(
                "INSERT INTO templates(id,name,definition,parent_template_id,naming_convention) VALUES(?1,?2,?3,?4,?5)",
                params![id,name.trim(),definition.trim(),parent_template_id,stored_convention]
            )?;
            if parent_template_id.is_none(){transaction.execute("INSERT INTO naming_sequences(root_template_id) VALUES(?1)",[&id])?;}
            audit(transaction,revision,operation.kind(),"template",Some(&id),&format!("Created Template {}",name.trim()),
                json!({"name":name.trim(),"parentTemplateId":parent_template_id}))?;
        }
        Operation::UpdateTemplate{template_id,name,definition,naming_convention,parent_template_id}=>{
            let before=template_audit_payload(transaction,template_id)?;
            let parent_change=actual_parent_change(transaction,template_id,parent_patch_value(parent_template_id))?;
            let parent_changed=parent_change.is_some();
            if let Some(next_parent)=parent_change {
                let inherited_before=effective_naming_convention(transaction,template_id)?;
                let subtree=descendant_template_ids(transaction,template_id,true)?;
                let losses=lost_fields_for_parent_change(transaction,template_id,next_parent.as_deref())?;
                clear_lost_values(transaction,&losses)?;
                if let Some(parent)=next_parent {
                    transaction.execute(
                        "UPDATE templates SET parent_template_id=?1,naming_convention=NULL WHERE id=?2",
                        params![parent,template_id]
                    )?;
                    transaction.execute("DELETE FROM naming_sequences WHERE root_template_id=?1",[template_id])?;
                }else{
                    let convention=naming_convention.as_ref().map(|value|normalise_naming_convention(value)).transpose()?.unwrap_or(inherited_before);
                    transaction.execute(
                        "UPDATE templates SET parent_template_id=NULL,naming_convention=?1 WHERE id=?2",
                        params![convention,template_id]
                    )?;
                    transaction.execute(
                        "INSERT INTO naming_sequences(root_template_id) VALUES(?1) ON CONFLICT(root_template_id) DO NOTHING",
                        [template_id]
                    )?;
                }
                reopen_instances_for_templates(transaction,&subtree)?;
                bump_subtree_versions(transaction,template_id)?;
            }
            if let Some(name)=name{transaction.execute("UPDATE templates SET name=?1 WHERE id=?2",params![name.trim(),template_id])?;}
            if let Some(definition)=definition{transaction.execute("UPDATE templates SET definition=?1 WHERE id=?2",params![definition.trim(),template_id])?;}
            if let Some(convention)=naming_convention {
                let is_root:bool=transaction.query_row("SELECT parent_template_id IS NULL FROM templates WHERE id=?1",[template_id],|row|row.get(0))?;
                if is_root{transaction.execute("UPDATE templates SET naming_convention=?1 WHERE id=?2",params![normalise_naming_convention(convention)?,template_id])?;}
            }
            if !parent_changed{bump_subtree_versions(transaction,template_id)?;}
            transaction.execute("UPDATE templates SET updated_at=CURRENT_TIMESTAMP WHERE id=?1",[template_id])?;
            audit(transaction,revision,operation.kind(),"template",Some(template_id),"Updated canonical Template atomically",
                json!({"before":before,"after":template_audit_payload(transaction,template_id)?}))?;
        }
        Operation::SetTemplateParent{template_id,parent_template_id}=>{
            if let Some(next_parent)=actual_parent_change(transaction,template_id,Some(parent_template_id.clone()))?{
                let inherited_before=effective_naming_convention(transaction,template_id)?;
                let subtree=descendant_template_ids(transaction,template_id,true)?;
                let losses=lost_fields_for_parent_change(transaction,template_id,next_parent.as_deref())?;
                clear_lost_values(transaction,&losses)?;
                if let Some(parent)=next_parent {
                    transaction.execute("UPDATE templates SET parent_template_id=?1,naming_convention=NULL WHERE id=?2",params![parent,template_id])?;
                    transaction.execute("DELETE FROM naming_sequences WHERE root_template_id=?1",[template_id])?;
                }else{
                    transaction.execute("UPDATE templates SET parent_template_id=NULL,naming_convention=?1 WHERE id=?2",params![inherited_before,template_id])?;
                    transaction.execute("INSERT INTO naming_sequences(root_template_id) VALUES(?1) ON CONFLICT(root_template_id) DO NOTHING",[template_id])?;
                }
                reopen_instances_for_templates(transaction,&subtree)?;
                bump_subtree_versions(transaction,template_id)?;
            }
            audit(transaction,revision,operation.kind(),"template",Some(template_id),"Changed Template parent and recomputed inherited contracts",
                json!({"parentTemplateId":parent_template_id}))?;
        }
        Operation::DeleteTemplate{template_id}=>{
            let name:String=transaction.query_row("SELECT COALESCE(intrinsic_display_name,name) FROM templates WHERE id=?1",[template_id],|row|row.get(0))?;
            let formerly_direct=direct_field_ids(transaction,template_id)?;
            for field_id in &formerly_direct{
                let memberships:i64=transaction.query_row(
                    "SELECT COUNT(*) FROM template_fields WHERE field_id=?1",
                    [field_id],
                    |row|row.get(0),
                )?;
                if memberships==1{
                    transaction.execute(
                        "UPDATE fields SET allowed_target_template_id=NULL WHERE id=?1 AND allowed_target_template_id=?2",
                        params![field_id,template_id],
                    )?;
                }
            }
            transaction.execute("DELETE FROM templates WHERE id=?1",[template_id])?;
            audit(transaction,revision,operation.kind(),"template",Some(template_id),&format!("Deleted Template {name}"),json!({"name":name}))?;
            let mut pending=formerly_direct;
            loop{
                let mut changed=false;
                let mut retained=Vec::new();
                for field_id in pending{
                    if prune_field_if_unused(transaction,&field_id)?{
                        changed=true;
                        audit(transaction,revision,"pruneUnusedField","field",Some(&field_id),"Pruned a Field after its final Template membership was removed",json!({"causedBy":"deleteTemplate"}))?;
                    }else{retained.push(field_id);}
                }
                if !changed{break;}
                pending=retained;
            }
        }
        Operation::CreateField{name,field_type,allowed_target_template_id,role,definition,required,template_id,position}=>{
            let id=generate_id(transaction,"field")?;
            let field_type=normalise_field_type(field_type)?; let role=normalise_role(role)?;
            let (storage_type,semantic_type)=field_storage_contract(&field_type);
            validate_allowed_target_contract(transaction,&field_type,allowed_target_template_id.as_deref(),true)?;
            transaction.execute(
                "INSERT INTO fields(id,name,field_type,semantic_type,allowed_target_template_id,role,definition,required)
                 VALUES(?1,?2,?3,?4,?5,?6,?7,?8)",
                params![id,name.trim(),storage_type,semantic_type,allowed_target_template_id.as_deref().map(str::trim),role,definition.trim(),required]
            )?;
            if let Some(template)=template_id {
                add_template_field(transaction,template,&id,*position)?;
                bump_subtree_versions(transaction,template)?;
                if *required{reopen_instances_for_templates(transaction,&descendant_template_ids(transaction,template,true)?)?;}
            }
            audit(transaction,revision,operation.kind(),"field",Some(&id),&format!("Created canonical Field {}",name.trim()),
                json!({"name":name.trim(),"fieldType":field_type,"allowedTargetTemplateId":allowed_target_template_id,"templateId":template_id}))?;
        }
        Operation::CreateFunctionField{name,result_type,formula,role,definition,required,template_id,position}=>{
            let (result_type,dependencies)=validate_function_definition(transaction,None,result_type,formula)?;
            if let Some(template)=template_id{
                validate_function_template_dependencies(
                    transaction,name,std::slice::from_ref(template),&dependencies
                )?;
            }
            let id=generate_id(transaction,"field")?;
            let role=normalise_role(role)?;
            let formula_json=serde_json::to_string(formula)?;
            transaction.execute(
                "INSERT INTO fields(
                   id,name,field_type,allowed_target_template_id,role,definition,required,
                   function_result_type,formula_json
                 ) VALUES(?1,?2,?3,NULL,?4,?5,?6,?7,?8)",
                params![id,name.trim(),function_storage_type(&result_type),role,definition.trim(),required,result_type,formula_json],
            )?;
            write_function_dependencies(transaction,&id,&dependencies)?;
            if let Some(template)=template_id{
                add_template_field(transaction,template,&id,*position)?;
                let templates=descendant_template_ids(transaction,template,true)?;
                bump_subtree_versions(transaction,template)?;
                reopen_instances_for_templates(transaction,&templates)?;
            }
            audit(
                transaction,revision,operation.kind(),"field",Some(&id),
                &format!("Created calculated Function Field {}",name.trim()),
                json!({"field":field_audit_payload(transaction,&id)?,"templateId":template_id,"dependencies":dependencies}),
            )?;
        }
        Operation::UpdateField{field_id,name,field_type,allowed_target_template_id,role,definition,required}=>{
            ensure_standard_field_operation(transaction,field_id)?;
            let before=field_audit_payload(transaction,field_id)?;
            let affected_templates=all_templates_effectively_using_field(transaction,field_id)?;
            let (previous_type,previous_target):(String,Option<String>)=transaction.query_row(
                "SELECT COALESCE(semantic_type,field_type),allowed_target_template_id FROM fields WHERE id=?1",
                [field_id],
                |row|Ok((row.get(0)?,row.get(1)?)),
            )?;
            let next_type=field_type.as_deref().map(normalise_field_type).transpose()?
                .unwrap_or_else(||previous_type.clone());
            let next_target=resulting_allowed_target_template(
                &previous_type,
                previous_target,
                &next_type,
                allowed_target_template_id,
            );
            validate_allowed_target_contract(transaction,&next_type,next_target.as_deref(),true)?;
            if let Some(target)=&next_target{validate_existing_link_targets(transaction,field_id,target)?;}
            let semantic_change=field_type.is_some()
                ||!matches!(allowed_target_template_id,AllowedTargetTemplatePatch::Unchanged)
                ||role.is_some()||definition.is_some()||required.is_some();
            if let Some(next_type)=field_type {
                let next_type=normalise_field_type(next_type)?;
                if next_type!=previous_type{
                    clear_field_values(transaction,field_id)?;
                    let (storage_type,semantic_type)=field_storage_contract(&next_type);
                    transaction.execute(
                        "UPDATE fields SET field_type=?1,semantic_type=?2 WHERE id=?3",
                        params![storage_type,semantic_type,field_id],
                    )?;
                }
            }
            transaction.execute(
                "UPDATE fields SET allowed_target_template_id=?1 WHERE id=?2",
                params![next_target,field_id],
            )?;
            if let Some(name)=name{transaction.execute("UPDATE fields SET name=?1 WHERE id=?2",params![name.trim(),field_id])?;}
            if let Some(role)=role{transaction.execute("UPDATE fields SET role=?1 WHERE id=?2",params![normalise_role(role)?,field_id])?;}
            if let Some(definition)=definition{transaction.execute("UPDATE fields SET definition=?1 WHERE id=?2",params![definition.trim(),field_id])?;}
            if let Some(required)=required{
                transaction.execute("UPDATE fields SET required=?1 WHERE id=?2",params![required,field_id])?;
                if *required{reopen_instances_missing_field(transaction,field_id)?;}
            }
            transaction.execute("UPDATE fields SET updated_at=CURRENT_TIMESTAMP WHERE id=?1",[field_id])?;
            bump_template_versions_exact(transaction,&affected_templates)?;
            if semantic_change{reopen_instances_for_templates(transaction,&affected_templates)?;}
            audit(transaction,revision,operation.kind(),"field",Some(field_id),"Updated canonical Field; every appearance resolves the same ID",
                json!({"before":before,"after":field_audit_payload(transaction,field_id)?}))?;
        }
        Operation::UpdateFunctionField{field_id,name,result_type,formula,role,definition,required}=>{
            ensure_function_field_operation(transaction,field_id)?;
            let before=field_audit_payload(transaction,field_id)?;
            let (result_type,dependencies)=validate_function_definition(
                transaction,Some(field_id),result_type,formula
            )?;
            validate_proposed_function_cycle(transaction,field_id,&dependencies)?;
            let affected_templates=all_templates_effectively_using_field(transaction,field_id)?;
            let current_name:String=transaction.query_row(
                "SELECT name FROM fields WHERE id=?1",[field_id],|row|row.get(0)
            )?;
            let next_name=name.as_deref().unwrap_or(&current_name);
            validate_function_template_dependencies(
                transaction,next_name,&affected_templates,&dependencies
            )?;
            transaction.execute(
                "UPDATE fields SET field_type=?1,semantic_type=NULL,allowed_target_template_id=NULL,
                   function_result_type=?2,formula_json=?3,updated_at=CURRENT_TIMESTAMP
                 WHERE id=?4",
                params![function_storage_type(&result_type),result_type,serde_json::to_string(formula)?,field_id],
            )?;
            if let Some(name)=name{transaction.execute("UPDATE fields SET name=?1 WHERE id=?2",params![name.trim(),field_id])?;}
            if let Some(role)=role{transaction.execute("UPDATE fields SET role=?1 WHERE id=?2",params![normalise_role(role)?,field_id])?;}
            if let Some(definition)=definition{transaction.execute("UPDATE fields SET definition=?1 WHERE id=?2",params![definition.trim(),field_id])?;}
            if let Some(required)=required{transaction.execute("UPDATE fields SET required=?1 WHERE id=?2",params![required,field_id])?;}
            write_function_dependencies(transaction,field_id,&dependencies)?;
            bump_template_versions_exact(transaction,&affected_templates)?;
            reopen_instances_for_templates(transaction,&affected_templates)?;
            audit(
                transaction,revision,operation.kind(),"field",Some(field_id),
                "Updated canonical Function Field formula and derived values",
                json!({"before":before,"after":field_audit_payload(transaction,field_id)?,"dependencies":dependencies}),
            )?;
        }
        Operation::DeleteField{field_id}=>{
            let (dependent_functions,dependent_analyses)=field_dependency_counts(transaction,field_id)?;
            if dependent_functions>0||dependent_analyses>0{
                return Err(RepositoryError::Governance(
                    "A Field cannot be deleted while Function Fields or Analyses depend on it.".to_string()
                ));
            }
            let name:String=transaction.query_row("SELECT name FROM fields WHERE id=?1",[field_id],|row|row.get(0))?;
            let affected=all_templates_effectively_using_field(transaction,field_id)?;
            reopen_instances_for_templates(transaction,&affected)?;
            transaction.execute("DELETE FROM fields WHERE id=?1",[field_id])?;
            bump_template_versions_exact(transaction,&affected)?;
            audit(transaction,revision,operation.kind(),"field",Some(field_id),&format!("Deleted canonical Field {name}"),json!({"name":name}))?;
        }
        Operation::AddTemplateField{template_id,field_id,position}=>{
            add_template_field(transaction,template_id,field_id,*position)?;
            bump_subtree_versions(transaction,template_id)?;
            if is_field_required(transaction,field_id)?{reopen_instances_for_templates(transaction,&descendant_template_ids(transaction,template_id,true)?)?;}
            audit(transaction,revision,operation.kind(),"template",Some(template_id),"Added Field to Template contract",json!({"fieldId":field_id,"position":position}))?;
        }
        Operation::RemoveTemplateField{template_id,field_id}=>{
            let losses=lost_fields_for_membership_removal(transaction,template_id,field_id)?;
            clear_lost_values(transaction,&losses)?;
            transaction.execute("DELETE FROM template_fields WHERE template_id=?1 AND field_id=?2",params![template_id,field_id])?;
            write_direct_field_order(transaction,template_id,&direct_field_ids(transaction,template_id)?)?;
            bump_subtree_versions(transaction,template_id)?;
            let pruned=prune_field_if_unused(transaction,field_id)?;
            audit(transaction,revision,operation.kind(),"template",Some(template_id),"Removed Field from Template contract",json!({"fieldId":field_id,"prunedUnusedField":pruned}))?;
            if pruned{audit(transaction,revision,"pruneUnusedField","field",Some(field_id),"Pruned a Field after its final Template membership was removed",json!({"causedBy":"removeTemplateField"}))?;}
        }
        Operation::ReorderTemplateField{template_id,field_id,position}=>{
            let mut order=direct_field_ids(transaction,template_id)?;order.retain(|id|id!=field_id);
            let index=(*position).clamp(0,order.len() as i64) as usize;order.insert(index,field_id.clone());
            write_direct_field_order(transaction,template_id,&order)?;bump_subtree_versions(transaction,template_id)?;
            audit(transaction,revision,operation.kind(),"template",Some(template_id),"Reordered direct Template Field",json!({"fieldId":field_id,"position":index}))?;
        }
        Operation::MoveFieldIntroduction{field_id,from_template_id,to_template_id,position}=>{
            let mut affected_templates=descendant_template_ids(transaction,from_template_id,true)?;
            affected_templates.extend(descendant_template_ids(transaction,to_template_id,true)?);
            affected_templates.sort();affected_templates.dedup();
            transaction.execute(
                "DELETE FROM template_fields WHERE template_id=?1 AND field_id=?2",
                params![from_template_id,field_id],
            )?;
            write_direct_field_order(transaction,from_template_id,&direct_field_ids(transaction,from_template_id)?)?;
            add_template_field(transaction,to_template_id,field_id,*position)?;
            bump_template_versions_exact(transaction,&affected_templates)?;
            if is_field_required(transaction,field_id)?{
                reopen_instances_missing_field(transaction,field_id)?;
            }
            audit(
                transaction,revision,operation.kind(),"field",Some(field_id),
                "Moved the Template that introduces this canonical Field",
                json!({
                    "fieldId":field_id,
                    "fromTemplateId":from_template_id,
                    "toTemplateId":to_template_id,
                    "position":position
                }),
            )?;
        }
        Operation::CreateInstance{template_id,name,notes}=>{
            let id=generate_id(transaction,"instance")?;
            let resolved=if effective_naming_convention(transaction,template_id)?=="Generated"&&name.trim().is_empty(){next_generated_name(transaction,template_id)?}else{name.trim().to_string()};
            transaction.execute("INSERT INTO instances(id,name,template_id,notes) VALUES(?1,?2,?3,?4)",params![id,resolved,template_id,notes])?;
            audit(transaction,revision,operation.kind(),"instance",Some(&id),&format!("Created Instance {resolved}"),json!({"name":resolved,"templateId":template_id}))?;
        }
        Operation::UpdateInstance{instance_id,name,notes,completed,template_id}=>{
            let before=instance_audit_payload(transaction,instance_id)?;
            if completed.is_some(){
                return Err(RepositoryError::Governance(
                    "Completed is derived from the Instance's effective Field values and cannot be set manually.".to_string()
                ));
            }
            if let Some(next_template)=template_id {
                let previous_template:String=transaction.query_row("SELECT template_id FROM instances WHERE id=?1",[instance_id],|row|row.get(0))?;
                if &previous_template!=next_template {
                    let current:HashSet<_>=effective_field_ids(transaction,&previous_template)?.into_iter().collect();
                    let next:HashSet<_>=effective_field_ids(transaction,next_template)?.into_iter().collect();
                    let lost=current.difference(&next).cloned().collect::<Vec<_>>();clear_instance_fields(transaction,instance_id,&lost)?;
                    transaction.execute("UPDATE instances SET template_id=?1,completed=0 WHERE id=?2",params![next_template,instance_id])?;
                }
            }
            if let Some(name)=name{transaction.execute("UPDATE instances SET name=?1 WHERE id=?2",params![name.trim(),instance_id])?;}
            if let Some(notes)=notes{transaction.execute("UPDATE instances SET notes=?1 WHERE id=?2",params![notes,instance_id])?;}
            transaction.execute("UPDATE instances SET updated_at=CURRENT_TIMESTAMP WHERE id=?1",[instance_id])?;
            recompute_instance_completion(transaction,instance_id)?;
            audit(transaction,revision,operation.kind(),"instance",Some(instance_id),"Updated canonical Instance atomically",
                json!({"before":before,"after":instance_audit_payload(transaction,instance_id)?}))?;
        }
        Operation::ReclassifyInstance{instance_id,template_id}=>{
            let previous:String=transaction.query_row("SELECT template_id FROM instances WHERE id=?1",[instance_id],|row|row.get(0))?;
            let current:HashSet<_>=effective_field_ids(transaction,&previous)?.into_iter().collect();
            let next:HashSet<_>=effective_field_ids(transaction,template_id)?.into_iter().collect();
            let lost=current.difference(&next).cloned().collect::<Vec<_>>();clear_instance_fields(transaction,instance_id,&lost)?;
            transaction.execute("UPDATE instances SET template_id=?1,completed=0,updated_at=CURRENT_TIMESTAMP WHERE id=?2",params![template_id,instance_id])?;
            audit(transaction,revision,operation.kind(),"instance",Some(instance_id),"Reclassified Instance",json!({"fromTemplateId":previous,"toTemplateId":template_id}))?;
        }
        Operation::DeleteInstance{instance_id}=>{
            let name:String=transaction.query_row("SELECT COALESCE(intrinsic_display_name,name) FROM instances WHERE id=?1",[instance_id],|row|row.get(0))?;
            transaction.execute("DELETE FROM instances WHERE id=?1",[instance_id])?;
            audit(transaction,revision,operation.kind(),"instance",Some(instance_id),&format!("Deleted Instance {name}"),json!({"name":name}))?;
        }
        Operation::SetInstanceValue{instance_id,field_id,value}=>{
            validate_value_for_instance(transaction,instance_id,field_id,value)?;
            let field_type:String=transaction.query_row("SELECT COALESCE(semantic_type,field_type) FROM fields WHERE id=?1",[field_id],|row|row.get(0))?;
            let before=load_value(transaction,instance_id,field_id)?;
            let stored_value=intrinsics::normalize_authoritative_value(&field_type,value)?;
            transaction.execute("DELETE FROM instance_values WHERE instance_id=?1 AND field_id=?2",params![instance_id,field_id])?;
            transaction.execute("DELETE FROM instance_links WHERE instance_id=?1 AND field_id=?2",params![instance_id,field_id])?;
            intrinsics::clear_field_resolution(transaction,instance_id,field_id)?;
            if !is_blank(&stored_value) {
                if matches!(field_type.as_str(),"link"|"linkList") {
                    for (ordinal,target) in link_target_ids(&field_type,&stored_value)?.iter().enumerate(){
                        transaction.execute("INSERT INTO instance_links(instance_id,field_id,ordinal,target_instance_id) VALUES(?1,?2,?3,?4)",
                            params![instance_id,field_id,ordinal as i64,target])?;
                    }
                }else{
                    transaction.execute("INSERT INTO instance_values(instance_id,field_id,value_json) VALUES(?1,?2,?3)",
                        params![instance_id,field_id,serde_json::to_string(&stored_value)?])?;
                    intrinsics::resolve_authoritative_value(transaction,instance_id,field_id,&field_type,&stored_value)?;
                }
            }
            transaction.execute("UPDATE instances SET completed=0,updated_at=CURRENT_TIMESTAMP WHERE id=?1",[instance_id])?;
            audit(transaction,revision,operation.kind(),"instance",Some(instance_id),"Set typed Instance value",
                json!({"fieldId":field_id,"before":before,"after":stored_value}))?;
        }
        Operation::ClearInstanceValue{instance_id,field_id}=>{
            ensure_field_effective_for_instance(transaction,instance_id,field_id)?;
            ensure_field_value_is_editable(transaction,field_id)?;
            let before=load_value(transaction,instance_id,field_id)?;
            transaction.execute("DELETE FROM instance_values WHERE instance_id=?1 AND field_id=?2",params![instance_id,field_id])?;
            transaction.execute("DELETE FROM instance_links WHERE instance_id=?1 AND field_id=?2",params![instance_id,field_id])?;
            intrinsics::clear_field_resolution(transaction,instance_id,field_id)?;
            transaction.execute("UPDATE instances SET completed=0,updated_at=CURRENT_TIMESTAMP WHERE id=?1",[instance_id])?;
            audit(transaction,revision,operation.kind(),"instance",Some(instance_id),"Cleared Instance value",json!({"fieldId":field_id,"before":before}))?;
        }
        Operation::CreateAnalysis{name,description,source_template_id,definition}=>{
            let dependencies=validate_analysis_definition(transaction,source_template_id,definition)?;
            let id=generate_id(transaction,"analysis")?;
            transaction.execute(
                "INSERT INTO analyses(id,name,description,source_template_id,configuration_json)
                 VALUES(?1,?2,?3,?4,?5)",
                params![id,name.trim(),description.trim(),source_template_id,serde_json::to_string(definition)?],
            )?;
            write_analysis_dependencies(transaction,&id,&dependencies)?;
            audit(
                transaction,revision,operation.kind(),"analysis",Some(&id),
                &format!("Created saved Analysis {}",name.trim()),
                analysis_audit_payload(transaction,&id)?,
            )?;
        }
        Operation::UpdateAnalysis{analysis_id,name,description,source_template_id,definition}=>{
            let before=analysis_audit_payload(transaction,analysis_id)?;
            let current_name=before.get("name").and_then(Value::as_str).unwrap_or("").to_string();
            let current_description=before.get("description").and_then(Value::as_str).unwrap_or("").to_string();
            let current_source=before.get("sourceTemplateId").and_then(Value::as_str).unwrap_or("").to_string();
            let current_definition=before.get("definition").cloned().unwrap_or(Value::Null);
            let next_name=name.as_deref().unwrap_or(&current_name);
            let next_description=description.as_deref().unwrap_or(&current_description);
            let next_source=source_template_id.as_deref().unwrap_or(&current_source);
            let next_definition=definition.as_ref().unwrap_or(&current_definition);
            let dependencies=validate_analysis_definition(transaction,next_source,next_definition)?;
            transaction.execute(
                "UPDATE analyses SET name=?1,description=?2,source_template_id=?3,
                   configuration_json=?4,updated_at=CURRENT_TIMESTAMP WHERE id=?5",
                params![next_name.trim(),next_description.trim(),next_source,serde_json::to_string(next_definition)?,analysis_id],
            )?;
            write_analysis_dependencies(transaction,analysis_id,&dependencies)?;
            audit(
                transaction,revision,operation.kind(),"analysis",Some(analysis_id),
                "Updated saved Analysis definition",
                json!({"before":before,"after":analysis_audit_payload(transaction,analysis_id)?}),
            )?;
        }
        Operation::DeleteAnalysis{analysis_id}=>{
            let before=analysis_audit_payload(transaction,analysis_id)?;
            let name=before.get("name").and_then(Value::as_str).unwrap_or("Analysis").to_string();
            transaction.execute("DELETE FROM analyses WHERE id=?1",[analysis_id])?;
            audit(
                transaction,revision,operation.kind(),"analysis",Some(analysis_id),
                &format!("Deleted saved Analysis {name}"),before,
            )?;
        }
    }
    validate_all_function_contracts(transaction)?;
    validate_all_analysis_contracts(transaction)?;
    recompute_all_instance_completion(transaction)?;
    Ok(())
}

fn require_name(value:&str,kind:&str)->Result<(),RepositoryError>{
    if value.trim().is_empty(){return Err(RepositoryError::Governance(format!("{kind} name cannot be blank.")));}
    if value.trim().chars().count()>200{return Err(RepositoryError::Governance(format!("{kind} name cannot exceed 200 characters.")));}
    Ok(())
}

fn ensure_unique_name(connection:&Connection,table:&str,exclude_id:Option<&str>,name:&str,kind:&str)->Result<(),RepositoryError>{
    let exists:bool=connection.query_row(
        &format!("SELECT EXISTS(SELECT 1 FROM {table} WHERE name=?1 COLLATE NOCASE AND (?2 IS NULL OR id<>?2))"),
        params![name.trim(),exclude_id],|row|row.get(0)
    )?;
    if exists{return Err(RepositoryError::Governance(format!("A {kind} named '{}' already exists.",name.trim())));}
    Ok(())
}

fn parent_patch_value(value:&ParentPatch)->Option<Option<String>>{
    match value{ParentPatch::Unchanged=>None,ParentPatch::Clear=>Some(None),ParentPatch::Set(id)=>Some(Some(id.clone()))}
}

fn resulting_allowed_target_template(
    current_type:&str,
    current_target:Option<String>,
    next_type:&str,
    patch:&AllowedTargetTemplatePatch,
)->Option<String>{
    if !is_link_field_type(next_type){return None;}
    match patch{
        AllowedTargetTemplatePatch::Set(id)=>Some(id.trim().to_string()),
        AllowedTargetTemplatePatch::Clear=>None,
        AllowedTargetTemplatePatch::Unchanged if is_link_field_type(current_type)=>current_target,
        AllowedTargetTemplatePatch::Unchanged=>None,
    }
}

fn is_link_field_type(field_type:&str)->bool{
    matches!(field_type,"link"|"linkList")
}

fn validate_allowed_target_contract(
    connection:&Connection,
    field_type:&str,
    allowed_target_template_id:Option<&str>,
    require_configured_link:bool,
)->Result<(),RepositoryError>{
    if is_link_field_type(field_type){
        let Some(target)=allowed_target_template_id.filter(|id|!id.trim().is_empty()) else{
            if require_configured_link{
                return Err(RepositoryError::Governance(
                    "A Link or List of Links Field must identify exactly one allowed target Template.".to_string(),
                ));
            }
            return Ok(());
        };
        entity_reference(connection,"template",target)?;
    }else if allowed_target_template_id.is_some(){
        return Err(RepositoryError::Governance(
            "Only Link and List of Links Fields can define an allowed target Template.".to_string(),
        ));
    }
    Ok(())
}

fn template_is_same_or_descendant(
    connection:&Connection,
    template_id:&str,
    allowed_target_template_id:&str,
)->Result<bool,RepositoryError>{
    Ok(descendant_template_ids(connection,allowed_target_template_id,true)?
        .iter().any(|candidate|candidate==template_id))
}

fn template_is_same_or_descendant_with_parent_override(
    connection:&Connection,
    template_id:&str,
    allowed_target_template_id:&str,
    moved_template_id:&str,
    next_parent_template_id:Option<&str>,
)->Result<bool,RepositoryError>{
    let mut cursor=Some(template_id.to_string());
    let mut seen=HashSet::new();
    while let Some(id)=cursor{
        if !seen.insert(id.clone()){
            return Err(RepositoryError::Governance("The Template hierarchy contains a cycle.".to_string()));
        }
        if id==allowed_target_template_id{return Ok(true);}
        cursor=if id==moved_template_id{
            next_parent_template_id.map(ToOwned::to_owned)
        }else{
            connection.query_row(
                "SELECT parent_template_id FROM templates WHERE id=?1",
                [&id],
                |row|row.get::<_,Option<String>>(0),
            ).optional()?.ok_or_else(||RepositoryError::Governance(format!("Unknown Template ID: {id}")))?
        };
    }
    Ok(false)
}

fn validate_link_targets_after_parent_change(
    connection:&Connection,
    moved_template_id:&str,
    next_parent_template_id:Option<&str>,
)->Result<(),RepositoryError>{
    let mut statement=connection.prepare(
        "SELECT DISTINCT field.name,COALESCE(target.intrinsic_display_name,target.name),target.template_id,field.allowed_target_template_id
         FROM instance_links links
         JOIN fields field ON field.id=links.field_id
         JOIN instances target ON target.id=links.target_instance_id
         WHERE field.allowed_target_template_id IS NOT NULL
         ORDER BY field.name COLLATE NOCASE,target.name COLLATE NOCASE"
    )?;
    let rows=statement.query_map([],|row|Ok((
        row.get::<_,String>(0)?,row.get::<_,String>(1)?,row.get::<_,String>(2)?,row.get::<_,String>(3)?
    )))?;
    for row in rows{
        let (field_name,target_name,target_template_id,allowed_target)=row?;
        if !template_is_same_or_descendant_with_parent_override(
            connection,&target_template_id,&allowed_target,moved_template_id,next_parent_template_id
        )?{
            return Err(RepositoryError::Governance(format!(
                "Moving this Template would place linked Instance {target_name} outside the allowed target lineage of Field {field_name}. Clear or redirect the link first."
            )));
        }
    }
    Ok(())
}

fn validate_incoming_link_targets_for_template(
    connection:&Connection,
    instance_id:&str,
    next_template_id:&str,
)->Result<(),RepositoryError>{
    entity_reference(connection,"template",next_template_id)?;
    let mut statement=connection.prepare(
        "SELECT DISTINCT field.name,field.allowed_target_template_id
         FROM instance_links links
         JOIN fields field ON field.id=links.field_id
         WHERE links.target_instance_id=?1 AND field.allowed_target_template_id IS NOT NULL
         ORDER BY field.name COLLATE NOCASE,field.id"
    )?;
    let rows=statement.query_map([instance_id],|row|Ok((
        row.get::<_,String>(0)?,row.get::<_,String>(1)?
    )))?;
    for row in rows{
        let (field_name,allowed_target)=row?;
        if !template_is_same_or_descendant(connection,next_template_id,&allowed_target)?{
            return Err(RepositoryError::Governance(format!(
                "Reclassification would move this Instance outside the allowed target lineage of incoming Field {field_name}. Clear or redirect that link first."
            )));
        }
    }
    Ok(())
}

fn validate_existing_link_targets(
    connection:&Connection,
    field_id:&str,
    allowed_target_template_id:&str,
)->Result<(),RepositoryError>{
    let mut statement=connection.prepare(
        "SELECT DISTINCT target.id,COALESCE(target.intrinsic_display_name,target.name),target.template_id
         FROM instance_links links
         JOIN instances target ON target.id=links.target_instance_id
         WHERE links.field_id=?1
         ORDER BY target.name COLLATE NOCASE,target.id"
    )?;
    let rows=statement.query_map([field_id],|row|Ok((
        row.get::<_,String>(0)?,row.get::<_,String>(1)?,row.get::<_,String>(2)?
    )))?;
    for row in rows{
        let (_id,name,template_id)=row?;
        if !template_is_same_or_descendant(connection,&template_id,allowed_target_template_id)?{
            let allowed_name:String=connection.query_row(
                "SELECT COALESCE(intrinsic_display_name,name) FROM templates WHERE id=?1",
                [allowed_target_template_id],
                |row|row.get(0),
            )?;
            return Err(RepositoryError::Governance(format!(
                "Existing linked Instance {name} is outside the allowed {allowed_name} Template lineage. Clear or redirect incompatible values before changing this target contract."
            )));
        }
    }
    Ok(())
}

fn actual_parent_change(
    connection:&Connection,template_id:&str,requested:Option<Option<String>>
)->Result<Option<Option<String>>,RepositoryError>{
    let Some(requested)=requested else{return Ok(None)};
    let current=connection.query_row("SELECT parent_template_id FROM templates WHERE id=?1",[template_id],|row|row.get::<_,Option<String>>(0))
        .optional()?.ok_or_else(||RepositoryError::Governance(format!("Unknown Template ID: {template_id}")))?;
    if current==requested{Ok(None)}else{Ok(Some(requested))}
}

fn normalise_naming_convention(value:&str)->Result<String,RepositoryError>{
    match value.trim().to_ascii_lowercase().as_str(){
        "unique"|"entered names"|"entered names (unique)"=>Ok("Unique".to_string()),
        "generated"|"generated names"=>Ok("Generated".to_string()),
        _=>Err(RepositoryError::Governance("Naming Convention must be unique or generated.".to_string())),
    }
}

fn normalise_role(value:&str)->Result<String,RepositoryError>{
    match value.trim().to_ascii_lowercase().as_str(){
        "ordinary"|"ordinary field"=>Ok("Ordinary Field".to_string()),
        "system"|"system field"=>Ok("System Field".to_string()),
        "subtype"|"subtype field"|"subtype generating field"|"subtype-generating field"=>Ok("Subtype Generating Field".to_string()),
        _=>Err(RepositoryError::Governance("Field role must be ordinary, system, or subtype.".to_string())),
    }
}

fn normalise_field_type(value:&str)->Result<String,RepositoryError>{
    let compact=value.trim().to_ascii_lowercase().chars()
        .filter(|character|!matches!(character,' '|'-'|'_')).collect::<String>();
    let value=match compact.as_str(){
        "text"=>"text","number"=>"number","checkbox"|"boolean"|"bool"=>"checkbox","date"=>"date","datetime"=>"datetime",
        "link"=>"link","linklist"|"listoflinks"=>"linkList","textlist"|"listoftext"=>"textList","numberlist"|"listofnumbers"=>"numberList",
        "temporal"|"temporalfield"=>"temporal","location"|"locationfield"=>"location",
        _=>return Err(RepositoryError::Governance(format!("Unsupported Field Type: {value}."))),
    };
    Ok(value.to_string())
}

fn field_storage_contract(field_type:&str)->(String,Option<String>){
    match field_type{
        "temporal"=>("datetime".to_string(),Some("temporal".to_string())),
        "location"=>("text".to_string(),Some("location".to_string())),
        other=>(other.to_string(),None),
    }
}

fn ensure_standard_field_operation(connection:&Connection,field_id:&str)->Result<(),RepositoryError>{
    let is_function:bool=connection.query_row(
        "SELECT formula_json IS NOT NULL FROM fields WHERE id=?1",
        [field_id],|row|row.get(0),
    ).optional()?.ok_or_else(||RepositoryError::Governance(format!("Unknown Field ID: {field_id}")))?;
    if is_function{
        return Err(RepositoryError::Governance(
            "Use the dedicated Function Field operation to edit a calculated Field.".to_string()
        ));
    }
    Ok(())
}

fn ensure_function_field_operation(connection:&Connection,field_id:&str)->Result<(),RepositoryError>{
    let is_function:bool=connection.query_row(
        "SELECT formula_json IS NOT NULL FROM fields WHERE id=?1",
        [field_id],|row|row.get(0),
    ).optional()?.ok_or_else(||RepositoryError::Governance(format!("Unknown Field ID: {field_id}")))?;
    if !is_function{
        return Err(RepositoryError::Governance(
            "Only an existing Function Field can be changed with this operation.".to_string()
        ));
    }
    Ok(())
}

fn field_value_type(connection:&Connection,field_id:&str)->Result<String,RepositoryError>{
    let value:String=connection.query_row(
        "SELECT COALESCE(function_result_type,semantic_type,field_type) FROM fields WHERE id=?1",
        [field_id],|row|row.get(0),
    ).optional()?.ok_or_else(||RepositoryError::Governance(format!("Unknown Field ID: {field_id}")))?;
    Ok(if value=="temporal"{"datetime".to_string()}else{value})
}

fn formula_expression_type(connection:&Connection,node:&Value)->Result<String,RepositoryError>{
    let kind=node.get("kind").and_then(Value::as_str).unwrap_or("");
    if kind=="field"{
        let field_id=node.get("fieldId").and_then(Value::as_str).unwrap_or("");
        return field_value_type(connection,field_id);
    }
    if kind=="literal"{
        let value=node.get("value").unwrap_or(&Value::Null);
        return Ok(if value.is_null(){"blank"}else if value.is_boolean(){"checkbox"}else if value.is_number(){"number"}
            else if value.is_array(){"list"}else{"text"}.to_string());
    }
    if kind!="call"{return Err(RepositoryError::Governance("A formula expression has an unsupported kind.".to_string()));}
    let name=node.get("name").and_then(Value::as_str).unwrap_or("");
    let args=node.get("args").and_then(Value::as_array)
        .ok_or_else(||RepositoryError::Governance(format!("Function {name} requires arguments.")))?;
    let types=args.iter().map(|argument|formula_expression_type(connection,argument)).collect::<Result<Vec<_>,_>>()?;
    let all=|allowed:&[&str]|types.iter().all(|value|allowed.contains(&value.as_str()));
    let numeric=||all(&["number"]);
    let expect=|condition:bool,message:&str|if condition{Ok(())}else{Err(RepositoryError::Governance(message.to_string()))};
    match name{
        "duration_between"=>{expect(types.len()==2&&all(&["date","datetime","text"]),"Duration Between requires two Date or Date and time Fields.")?;Ok("duration".to_string())},
        "add"|"subtract"|"multiply"|"divide"|"average"|"min"|"max"=>{
            expect(numeric(),"This arithmetic function requires Number Fields and numeric constants.")?;
            Ok("number".to_string())
        },
        "concat"=>Ok("text".to_string()),
        "count"=>{expect(types.len()==1&&types.iter().all(|value|matches!(value.as_str(),"linkList"|"textList"|"numberList"|"list")),"Count requires one List Field.")?;Ok("number".to_string())},
        "date_add"=>{
            expect(types.len()==3&&types.first().is_some_and(|value|matches!(value.as_str(),"date"|"datetime")),"Date Add requires a Date or Date and time Field first.")?;
            expect(types.get(1).is_some_and(|value|value=="number"),"Date Add requires a Number amount second.")?;
            expect(types.get(2).is_some_and(|value|value=="text"),"Date Add requires a text time unit third.")?;
            Ok("datetime".to_string())
        },
        "equals"|"greater_than"|"less_than"=>{
            expect(types.len()==2&&types[0]==types[1],"Compared formula values must have the same type.")?;Ok("checkbox".to_string())
        },
        "if"=>{
            expect(types.first().is_some_and(|value|value=="checkbox"),"If requires a Checkbox condition.")?;
            expect(types.len()==3&&types[1]==types[2],"If requires matching result types for both outcomes.")?;
            Ok(types.get(1).cloned().unwrap_or_else(||"text".to_string()))
        },
        "round"=>{expect((1..=2).contains(&types.len())&&numeric(),"Round requires a Number and an optional Number of digits.")?;Ok("number".to_string())},
        "and"|"or"=>{expect(types.len()>=2&&all(&["checkbox"]),"Logical functions require Checkbox values.")?;Ok("checkbox".to_string())},
        "not"=>{expect(types.len()==1&&all(&["checkbox"]),"Not requires one Checkbox value.")?;Ok("checkbox".to_string())},
        _=>Err(RepositoryError::Governance(format!("Unsupported formula function: {name}."))),
    }
}

fn validate_function_definition(
    connection:&Connection,field_id:Option<&str>,result_type:&str,formula:&Value
)->Result<(String,Vec<String>),RepositoryError>{
    let result_type=calculations::normalize_result_type(result_type).map_err(RepositoryError::Governance)?;
    let dependencies=calculations::validate_formula(formula,&result_type).map_err(RepositoryError::Governance)?;
    if field_id.is_some_and(|id|dependencies.iter().any(|dependency|dependency==id)){
        return Err(RepositoryError::Governance("A Function Field cannot depend on itself.".to_string()));
    }
    for dependency in &dependencies{entity_reference(connection,"field",dependency)?;}
    let expression=formula.get("expression").ok_or_else(||RepositoryError::Governance("A Function formula requires an expression.".to_string()))?;
    let inferred=formula_expression_type(connection,expression)?;
    if inferred!=result_type&&!(inferred=="datetime"&&result_type=="date"){
        return Err(RepositoryError::Governance(format!("This formula evaluates to {inferred}, not {result_type}.")));
    }
    Ok((result_type,dependencies))
}

fn function_storage_type(result_type:&str)->&str{
    match result_type{"duration"=>"number",other=>other}
}

fn write_function_dependencies(
    transaction:&Transaction<'_>,field_id:&str,dependencies:&[String]
)->Result<(),RepositoryError>{
    transaction.execute("DELETE FROM function_field_dependencies WHERE function_field_id=?1",[field_id])?;
    for (ordinal,dependency) in dependencies.iter().enumerate(){
        transaction.execute(
            "INSERT INTO function_field_dependencies(function_field_id,dependency_field_id,ordinal) VALUES(?1,?2,?3)",
            params![field_id,dependency,ordinal as i64],
        )?;
    }
    Ok(())
}

fn function_dependency_graph(connection:&Connection)->Result<HashMap<String,Vec<String>>,RepositoryError>{
    let functions={
        let mut statement=connection.prepare("SELECT id FROM fields WHERE formula_json IS NOT NULL ORDER BY id")?;
        let rows=statement.query_map([],|row|row.get::<_,String>(0))?;
        rows.collect::<Result<Vec<_>,_>>()?
    };
    let function_set=functions.iter().cloned().collect::<HashSet<_>>();
    let mut graph=HashMap::new();
    for function in functions{
        let mut statement=connection.prepare(
            "SELECT dependency_field_id FROM function_field_dependencies
             WHERE function_field_id=?1 ORDER BY ordinal,dependency_field_id"
        )?;
        let rows=statement.query_map([&function],|row|row.get::<_,String>(0))?;
        let dependencies=rows.collect::<Result<Vec<_>,_>>()?.into_iter()
            .filter(|dependency|function_set.contains(dependency)).collect();
        graph.insert(function,dependencies);
    }
    Ok(graph)
}

fn ensure_acyclic_function_graph(graph:&HashMap<String,Vec<String>>)->Result<(),RepositoryError>{
    fn visit(node:&str,graph:&HashMap<String,Vec<String>>,visiting:&mut HashSet<String>,visited:&mut HashSet<String>)->bool{
        if visited.contains(node){return false;}
        if !visiting.insert(node.to_string()){return true;}
        if graph.get(node).is_some_and(|dependencies|dependencies.iter().any(|dependency|visit(dependency,graph,visiting,visited))){return true;}
        visiting.remove(node);visited.insert(node.to_string());false
    }
    let mut visiting=HashSet::new();let mut visited=HashSet::new();
    if graph.keys().any(|field|visit(field,graph,&mut visiting,&mut visited)){
        return Err(RepositoryError::Governance("Function Fields cannot contain circular dependencies.".to_string()));
    }
    Ok(())
}

fn validate_proposed_function_cycle(
    connection:&Connection,field_id:&str,dependencies:&[String]
)->Result<(),RepositoryError>{
    let mut graph=function_dependency_graph(connection)?;
    let functions=graph.keys().cloned().collect::<HashSet<_>>();
    graph.insert(
        field_id.to_string(),
        dependencies.iter()
            .filter(|id|functions.contains(id.as_str())||id.as_str()==field_id)
            .cloned()
            .collect(),
    );
    ensure_acyclic_function_graph(&graph)
}

fn validate_function_template_dependencies(
    connection:&Connection,function_name:&str,template_ids:&[String],dependencies:&[String]
)->Result<(),RepositoryError>{
    for template in template_ids{
        let effective=effective_field_ids(connection,template)?.into_iter().collect::<HashSet<_>>();
        if let Some(missing)=dependencies.iter().find(|dependency|!effective.contains(*dependency)){
            let dependency_name:String=connection.query_row("SELECT name FROM fields WHERE id=?1",[missing],|row|row.get(0))?;
            let template_name:String=connection.query_row("SELECT COALESCE(intrinsic_display_name,name) FROM templates WHERE id=?1",[template],|row|row.get(0))?;
            return Err(RepositoryError::Governance(format!(
                "Function Field {function_name} requires {dependency_name}, which is not available on Template {template_name}."
            )));
        }
    }
    Ok(())
}

fn validate_all_function_contracts(connection:&Connection)->Result<(),RepositoryError>{
    let functions={
        let mut statement=connection.prepare("SELECT id FROM fields WHERE formula_json IS NOT NULL ORDER BY id")?;
        let rows=statement.query_map([],|row|row.get::<_,String>(0))?;
        rows.collect::<Result<Vec<_>,_>>()?
    };
    let function_set=functions.iter().cloned().collect::<HashSet<_>>();
    let mut graph:HashMap<String,Vec<String>>=HashMap::new();
    let mut all_dependencies:HashMap<String,Vec<String>>=HashMap::new();
    for function in &functions{
        let formula_json:String=connection.query_row("SELECT formula_json FROM fields WHERE id=?1",[function],|row|row.get(0))?;
        let result_type:String=connection.query_row("SELECT function_result_type FROM fields WHERE id=?1",[function],|row|row.get(0))?;
        let formula:Value=serde_json::from_str(&formula_json)?;
        let (_,dependencies)=validate_function_definition(connection,Some(function),&result_type,&formula)?;
        let stored_dependencies={
            let mut statement=connection.prepare(
                "SELECT dependency_field_id,ordinal FROM function_field_dependencies
                 WHERE function_field_id=?1 ORDER BY ordinal,dependency_field_id"
            )?;
            let rows=statement.query_map([function],|row|Ok((row.get::<_,String>(0)?,row.get::<_,i64>(1)?)))?;
            rows.collect::<Result<Vec<_>,_>>()?
        };
        let expected_dependencies=dependencies.iter().enumerate()
            .map(|(ordinal,id)|(id.clone(),ordinal as i64)).collect::<Vec<_>>();
        if stored_dependencies!=expected_dependencies{
            return Err(RepositoryError::Governance(
                "Stored Function Field dependencies do not match the canonical formula.".to_string()
            ));
        }
        graph.insert(
            function.clone(),
            dependencies.iter().filter(|id|function_set.contains(id.as_str())).cloned().collect(),
        );
        all_dependencies.insert(function.clone(),dependencies);
    }
    ensure_acyclic_function_graph(&graph)?;
    let templates={let mut statement=connection.prepare("SELECT id FROM templates ORDER BY id")?;
        let rows=statement.query_map([],|row|row.get::<_,String>(0))?;rows.collect::<Result<Vec<_>,_>>()?};
    for template in templates{
        let effective=effective_field_ids(connection,&template)?.into_iter().collect::<HashSet<_>>();
        for function in effective.iter().filter(|field|all_dependencies.contains_key(*field)){
            if let Some(missing)=all_dependencies[function].iter().find(|dependency|!effective.contains(*dependency)){
                let function_name:String=connection.query_row("SELECT name FROM fields WHERE id=?1",[function],|row|row.get(0))?;
                let dependency_name:String=connection.query_row("SELECT name FROM fields WHERE id=?1",[missing],|row|row.get(0))?;
                let template_name:String=connection.query_row("SELECT COALESCE(intrinsic_display_name,name) FROM templates WHERE id=?1",[&template],|row|row.get(0))?;
                return Err(RepositoryError::Governance(format!("Function Field {function_name} requires {dependency_name}, which is not available on Template {template_name}.")));
            }
        }
    }
    Ok(())
}

fn collect_analysis_field_ids(value:&Value,result:&mut Vec<String>){
    match value{
        Value::Object(object)=>for (key,value) in object{
            if (key=="fieldId"||key.ends_with("FieldId"))&&value.as_str().is_some(){
                let id=value.as_str().unwrap().to_string();if !id.is_empty()&&!result.contains(&id){result.push(id);}
            }else{collect_analysis_field_ids(value,result);}
        },
        Value::Array(values)=>for value in values{collect_analysis_field_ids(value,result);},
        _=>{},
    }
}

fn validate_analysis_definition(
    connection:&Connection,source_template_id:&str,definition:&Value
)->Result<Vec<String>,RepositoryError>{
    entity_reference(connection,"template",source_template_id)?;
    if !definition.is_object(){return Err(RepositoryError::Governance("An Analysis definition must be a structured object.".to_string()));}
    if definition.get("version").and_then(Value::as_i64).unwrap_or(1)!=1{
        return Err(RepositoryError::Governance("Unsupported Analysis definition version.".to_string()));
    }
    if definition.get("filters").is_some_and(|value|!value.is_array()){
        return Err(RepositoryError::Governance("Analysis filters must be an ordered list.".to_string()));
    }
    if definition.get("groupBy").is_some_and(|value|!value.is_null()&&!value.is_object()){
        return Err(RepositoryError::Governance("Analysis grouping must be a structured object or blank.".to_string()));
    }
    let measures=definition.get("measures").and_then(Value::as_array)
        .ok_or_else(||RepositoryError::Governance("An Analysis requires a list of measures.".to_string()))?;
    if measures.is_empty(){
        return Err(RepositoryError::Governance("An Analysis requires at least one measure.".to_string()));
    }
    for measure in measures{
        let operation=measure.get("operation").and_then(Value::as_str).unwrap_or("");
        if !matches!(operation,"count"|"distinct_count"|"sum"|"average"|"min"|"max"|"earliest"|"latest"){
            return Err(RepositoryError::Governance(format!("Unsupported Analysis measure operation: {operation}.")));
        }
        let field_id=measure.get("fieldId").and_then(Value::as_str).unwrap_or("").trim();
        if operation!="count"&&field_id.is_empty(){
            return Err(RepositoryError::Governance(format!("Analysis measure {operation} requires a Field.")));
        }
        if !field_id.is_empty(){
            let value_type=field_value_type(connection,field_id)?;
            if matches!(operation,"sum"|"average")&&!matches!(value_type.as_str(),"number"|"duration"){
                return Err(RepositoryError::Governance(format!("Analysis measure {operation} requires a Number or Duration Field.")));
            }
            if matches!(operation,"min"|"max")&&!matches!(value_type.as_str(),"number"|"duration"|"date"|"datetime"){
                return Err(RepositoryError::Governance(format!("Analysis measure {operation} requires a Number, Duration, Date, or Date and time Field.")));
            }
            if matches!(operation,"earliest"|"latest")&&!matches!(value_type.as_str(),"date"|"datetime"){
                return Err(RepositoryError::Governance(format!("Analysis measure {operation} requires a Date or Date and time Field.")));
            }
        }
    }
    if let Some(visualization)=definition.get("visualization"){
        if !visualization.is_object(){
            return Err(RepositoryError::Governance("Analysis visualization must be a structured object.".to_string()));
        }
        let chart_type=visualization.get("type").and_then(Value::as_str).unwrap_or("auto");
        if !matches!(chart_type,"auto"|"bar"|"line"|"none"){
            return Err(RepositoryError::Governance(format!("Unsupported Analysis chart type: {chart_type}.")));
        }
    }
    let mut dependencies=Vec::new();collect_analysis_field_ids(definition,&mut dependencies);
    let effective=effective_field_ids(connection,source_template_id)?.into_iter().collect::<HashSet<_>>();
    for field in &dependencies{
        entity_reference(connection,"field",field)?;
        if !effective.contains(field){
            let name:String=connection.query_row("SELECT name FROM fields WHERE id=?1",[field],|row|row.get(0))?;
            return Err(RepositoryError::Governance(format!("Analysis Field {name} is not part of the selected source Template contract.")));
        }
    }
    Ok(dependencies)
}

fn validate_all_analysis_contracts(connection:&Connection)->Result<(),RepositoryError>{
    let mut statement=connection.prepare(
        "SELECT id,source_template_id,configuration_json FROM analyses ORDER BY id"
    )?;
    let rows=statement.query_map([],|row|Ok((row.get::<_,String>(0)?,row.get::<_,String>(1)?,row.get::<_,String>(2)?)))?;
    let definitions=rows.collect::<Result<Vec<_>,_>>()?;
    for (analysis_id,source_template_id,definition_json) in definitions{
        let definition:Value=serde_json::from_str(&definition_json)?;
        let mut expected=validate_analysis_definition(connection,&source_template_id,&definition)?;
        expected.sort();
        let mut stored={
            let mut statement=connection.prepare(
                "SELECT field_id FROM analysis_field_dependencies WHERE analysis_id=?1 ORDER BY field_id"
            )?;
            let rows=statement.query_map([&analysis_id],|row|row.get::<_,String>(0))?;
            rows.collect::<Result<Vec<_>,_>>()?
        };
        stored.sort();
        if stored!=expected{
            return Err(RepositoryError::Governance(
                "Stored Analysis dependencies do not match the canonical definition.".to_string()
            ));
        }
    }
    Ok(())
}

fn write_analysis_dependencies(
    transaction:&Transaction<'_>,analysis_id:&str,dependencies:&[String]
)->Result<(),RepositoryError>{
    transaction.execute("DELETE FROM analysis_field_dependencies WHERE analysis_id=?1",[analysis_id])?;
    for field in dependencies{
        transaction.execute("INSERT INTO analysis_field_dependencies(analysis_id,field_id) VALUES(?1,?2)",params![analysis_id,field])?;
    }
    Ok(())
}

fn ensure_parent_change_valid(connection:&Connection,template_id:&str,parent_id:Option<&str>)->Result<(),RepositoryError>{
    entity_reference(connection,"template",template_id)?;
    if let Some(parent)=parent_id{
        entity_reference(connection,"template",parent)?;
        if parent==template_id{return Err(RepositoryError::Governance("A Template cannot be its own parent.".to_string()));}
        if descendant_template_ids(connection,template_id,false)?.iter().any(|id|id==parent){
            return Err(RepositoryError::Governance("A Template cannot inherit from one of its descendants.".to_string()));
        }
        let inherited:HashSet<_>=effective_field_ids(connection,parent)?.into_iter().collect();
        for moved_template_id in descendant_template_ids(connection,template_id,true)?{
            for duplicate in direct_field_ids(connection,&moved_template_id)?.iter().filter(|id|inherited.contains(*id)){
                let template_name:String=connection.query_row("SELECT COALESCE(intrinsic_display_name,name) FROM templates WHERE id=?1",[&moved_template_id],|row|row.get(0))?;
                let field_name:String=connection.query_row("SELECT name FROM fields WHERE id=?1",[duplicate],|row|row.get(0))?;
                return Err(RepositoryError::Governance(format!(
                    "Template {template_name} directly declares Field {field_name}, which the proposed parent chain already supplies."
                )));
            }
        }
    }
    Ok(())
}

fn instance_count_for_templates(connection:&Connection,template_ids:&[String])->Result<i64,RepositoryError>{
    let mut count=0;
    for template_id in template_ids{
        count+=connection.query_row("SELECT COUNT(*) FROM instances WHERE template_id=?1",[template_id],|row|row.get::<_,i64>(0))?;
    }
    Ok(count)
}

fn field_dependency_counts(connection:&Connection,field_id:&str)->Result<(i64,i64),RepositoryError>{
    Ok(connection.query_row(
        "SELECT
           (SELECT COUNT(*) FROM function_field_dependencies WHERE dependency_field_id=?1),
           (SELECT COUNT(*) FROM analysis_field_dependencies WHERE field_id=?1)",
        [field_id],|row|Ok((row.get(0)?,row.get(1)?)),
    )?)
}

fn field_dependent_entities(
    connection:&Connection,field_id:&str
)->Result<(Vec<EntityReference>,Vec<EntityReference>),RepositoryError>{
    let functions={
        let mut statement=connection.prepare(
            "SELECT function_field_id FROM function_field_dependencies
             WHERE dependency_field_id=?1 ORDER BY function_field_id"
        )?;
        let rows=statement.query_map([field_id],|row|row.get::<_,String>(0))?;
        rows.collect::<Result<Vec<_>,_>>()?
    };
    let analyses={
        let mut statement=connection.prepare(
            "SELECT analysis_id FROM analysis_field_dependencies
             WHERE field_id=?1 ORDER BY analysis_id"
        )?;
        let rows=statement.query_map([field_id],|row|row.get::<_,String>(0))?;
        rows.collect::<Result<Vec<_>,_>>()?
    };
    Ok((
        functions.iter().map(|id|entity_reference(connection,"field",id)).collect::<Result<Vec<_>,_>>()?,
        analyses.iter().map(|id|entity_reference(connection,"analysis",id)).collect::<Result<Vec<_>,_>>()?,
    ))
}

fn template_source_analyses(
    connection:&Connection,template_id:&str
)->Result<Vec<EntityReference>,RepositoryError>{
    let mut statement=connection.prepare(
        "SELECT id FROM analyses WHERE source_template_id=?1 ORDER BY name COLLATE NOCASE,id"
    )?;
    let rows=statement.query_map([template_id],|row|row.get::<_,String>(0))?;
    let ids=rows.collect::<Result<Vec<_>,_>>()?;
    ids.into_iter().map(|id|entity_reference(connection,"analysis",&id)).collect()
}

fn contract_loss_impact(
    connection:&Connection,losses:&[(String,Vec<String>)]
)->Result<(Vec<String>,Vec<EntityReference>,i64),RepositoryError>{
    let mut blockers=Vec::new();
    let mut affected=Vec::new();
    let mut seen_entities=HashSet::new();
    let mut analysis_ids=HashSet::new();
    for (template_id,lost_fields) in losses{
        if lost_fields.is_empty(){continue;}
        let effective=effective_field_ids(connection,template_id)?.into_iter().collect::<HashSet<_>>();
        let lost=lost_fields.iter().cloned().collect::<HashSet<_>>();
        for function_id in effective.iter().filter(|id|!lost.contains(*id)){
            let missing:i64=connection.query_row(
                "SELECT COUNT(*) FROM function_field_dependencies
                 WHERE function_field_id=?1 AND dependency_field_id IN (
                   SELECT value FROM json_each(?2)
                 )",
                params![function_id,serde_json::to_string(lost_fields)?],|row|row.get(0),
            )?;
            if missing>0{
                let reference=entity_reference(connection,"field",function_id)?;
                if seen_entities.insert((reference.kind.clone(),reference.id.clone())){affected.push(reference.clone());}
                blockers.push(format!(
                    "Function Field {} would lose a required dependency from its Template contract.",reference.name
                ));
            }
        }
        let analysis_rows={
            let mut statement=connection.prepare(
                "SELECT DISTINCT analysis_id FROM analysis_field_dependencies
                 WHERE field_id IN (SELECT value FROM json_each(?1))
                   AND analysis_id IN (SELECT id FROM analyses WHERE source_template_id=?2)
                 ORDER BY analysis_id"
            )?;
            let lost_json=serde_json::to_string(lost_fields)?;
            let rows=statement.query_map(params![lost_json,template_id],|row|row.get::<_,String>(0))?;
            rows.collect::<Result<Vec<_>,_>>()?
        };
        for analysis_id in analysis_rows{
            let reference=entity_reference(connection,"analysis",&analysis_id)?;
            if seen_entities.insert((reference.kind.clone(),reference.id.clone())){affected.push(reference.clone());}
            if analysis_ids.insert(analysis_id){
                blockers.push(format!(
                    "Analysis {} would lose a Field from its source Template contract.",reference.name
                ));
            }
        }
    }
    blockers.sort();blockers.dedup();
    Ok((blockers,affected,analysis_ids.len() as i64))
}

fn fields_pruned_by_template_deletion(connection:&Connection,template_id:&str)->Result<Vec<EntityReference>,RepositoryError>{
    let mut candidates=HashSet::new();
    for field_id in direct_field_ids(connection,template_id)?{
        let memberships:i64=connection.query_row("SELECT COUNT(*) FROM template_fields WHERE field_id=?1",[&field_id],|row|row.get(0))?;
        let analysis_dependencies:i64=connection.query_row(
            "SELECT COUNT(*) FROM analysis_field_dependencies WHERE field_id=?1",
            [&field_id],|row|row.get(0),
        )?;
        if memberships==1&&analysis_dependencies==0{
            candidates.insert(field_id);
        }
    }
    loop{
        let mut removed=Vec::new();
        for field_id in &candidates{
            let dependent_functions={
                let mut statement=connection.prepare(
                    "SELECT function_field_id FROM function_field_dependencies
                     WHERE dependency_field_id=?1 ORDER BY function_field_id"
                )?;
                let rows=statement.query_map([field_id],|row|row.get::<_,String>(0))?;
                rows.collect::<Result<Vec<_>,_>>()?
            };
            if dependent_functions.iter().any(|dependent|!candidates.contains(dependent)){
                removed.push(field_id.clone());
            }
        }
        if removed.is_empty(){break;}
        for field_id in removed{candidates.remove(&field_id);}
    }
    let mut pruned=candidates.into_iter()
        .map(|field_id|entity_reference(connection,"field",&field_id))
        .collect::<Result<Vec<_>,_>>()?;
    pruned.sort_by(|left,right|left.name.to_ascii_lowercase().cmp(&right.name.to_ascii_lowercase()).then_with(||left.id.cmp(&right.id)));
    Ok(pruned)
}

fn field_pruned_by_membership_removal(connection:&Connection,template_id:&str,field_id:&str)->Result<bool,RepositoryError>{
    ensure_direct_membership(connection,template_id,field_id)?;
    let memberships:i64=connection.query_row("SELECT COUNT(*) FROM template_fields WHERE field_id=?1",[field_id],|row|row.get(0))?;
    let (function_dependencies,analysis_dependencies)=field_dependency_counts(connection,field_id)?;
    Ok(memberships==1&&function_dependencies==0&&analysis_dependencies==0)
}

fn ensure_direct_membership(connection:&Connection,template_id:&str,field_id:&str)->Result<(),RepositoryError>{
    let exists:bool=connection.query_row(
        "SELECT EXISTS(SELECT 1 FROM template_fields WHERE template_id=?1 AND field_id=?2)",params![template_id,field_id],|row|row.get(0)
    )?;
    if !exists{return Err(RepositoryError::Governance("That Field is not directly declared by the selected Template.".to_string()));}
    Ok(())
}

fn direct_template_ids_for_field(connection:&Connection,field_id:&str)->Result<Vec<String>,RepositoryError>{
    let mut statement=connection.prepare(
        "SELECT template_id FROM template_fields WHERE field_id=?1 ORDER BY template_id"
    )?;
    let rows=statement.query_map([field_id],|row|row.get(0))?;
    let collected=rows.collect::<Result<Vec<_>,_>>()?;
    Ok(collected)
}

fn move_field_destination_conflict(
    connection:&Connection,
    field_id:&str,
    from_template_id:&str,
    to_template_id:&str,
)->Result<Option<String>,RepositoryError>{
    for introduction in direct_template_ids_for_field(connection,field_id)?{
        if introduction==from_template_id{continue;}
        let introduction_name:String=connection.query_row(
            "SELECT COALESCE(intrinsic_display_name,name) FROM templates WHERE id=?1",
            [&introduction],
            |row|row.get(0),
        )?;
        if introduction==to_template_id{
            return Ok(Some(format!(
                "The destination Template already directly introduces this Field through {introduction_name}."
            )));
        }
        if template_is_same_or_descendant(connection,to_template_id,&introduction)?{
            return Ok(Some(format!(
                "The destination already inherits this Field from surviving introduction {introduction_name}."
            )));
        }
        if template_is_same_or_descendant(connection,&introduction,to_template_id)?{
            return Ok(Some(format!(
                "Moving the introduction here would make the surviving direct declaration on descendant Template {introduction_name} redundant."
            )));
        }
    }
    Ok(None)
}

fn populated_instances_losing_field_after_move(
    connection:&Connection,
    field_id:&str,
    from_template_id:&str,
    to_template_id:&str,
)->Result<Vec<(String,String,i64)>,RepositoryError>{
    let mut final_introductions=direct_template_ids_for_field(connection,field_id)?;
    final_introductions.retain(|template_id|template_id!=from_template_id);
    if !final_introductions.iter().any(|template_id|template_id==to_template_id){
        final_introductions.push(to_template_id.to_string());
    }
    let mut statement=connection.prepare(
        "SELECT instance.id,instance.name,instance.template_id,
                (SELECT COUNT(*) FROM instance_values value
                 WHERE value.instance_id=instance.id AND value.field_id=?1)+
                (SELECT COUNT(*) FROM instance_links link
                 WHERE link.instance_id=instance.id AND link.field_id=?1) AS value_count
         FROM instances instance
         WHERE EXISTS(SELECT 1 FROM instance_values value
                      WHERE value.instance_id=instance.id AND value.field_id=?1)
            OR EXISTS(SELECT 1 FROM instance_links link
                      WHERE link.instance_id=instance.id AND link.field_id=?1)
         ORDER BY instance.name COLLATE NOCASE,instance.id"
    )?;
    let rows=statement.query_map([field_id],|row|Ok((
        row.get::<_,String>(0)?,row.get::<_,String>(1)?,row.get::<_,String>(2)?,row.get::<_,i64>(3)?
    )))?;
    let mut losing=Vec::new();
    for row in rows{
        let (instance_id,name,template_id,value_count)=row?;
        let mut covered=false;
        for introduction in &final_introductions{
            if template_is_same_or_descendant(connection,&template_id,introduction)?{
                covered=true;break;
            }
        }
        if !covered{losing.push((instance_id,name,value_count));}
    }
    Ok(losing)
}

fn add_template_field(transaction:&Transaction<'_>,template_id:&str,field_id:&str,position:Option<i64>)->Result<(),RepositoryError>{
    let mut order=direct_field_ids(transaction,template_id)?;
    let index=position.unwrap_or(order.len() as i64).clamp(0,order.len() as i64) as usize;
    order.insert(index,field_id.to_string());
    transaction.execute("INSERT INTO template_fields(template_id,field_id,position) VALUES(?1,?2,?3)",
        params![template_id,field_id,order.len() as i64+1000])?;
    write_direct_field_order(transaction,template_id,&order)
}

fn write_direct_field_order(transaction:&Transaction<'_>,template_id:&str,order:&[String])->Result<(),RepositoryError>{
    transaction.execute("UPDATE template_fields SET position=position+1000000 WHERE template_id=?1",[template_id])?;
    for (position,field_id) in order.iter().enumerate(){
        transaction.execute("UPDATE template_fields SET position=?1 WHERE template_id=?2 AND field_id=?3",params![position as i64,template_id,field_id])?;
    }
    Ok(())
}

fn bump_subtree_versions(transaction:&Transaction<'_>,template_id:&str)->Result<(),RepositoryError>{
    for id in descendant_template_ids(transaction,template_id,true)?{
        transaction.execute("UPDATE templates SET version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?1",[id])?;
    }
    Ok(())
}

fn bump_template_versions_exact(transaction:&Transaction<'_>,template_ids:&[String])->Result<(),RepositoryError>{
    let unique=template_ids.iter().collect::<HashSet<_>>();
    for id in unique{
        transaction.execute("UPDATE templates SET version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?1",[id])?;
    }
    Ok(())
}

fn prune_field_if_unused(transaction:&Transaction<'_>,field_id:&str)->Result<bool,RepositoryError>{
    let references:i64=transaction.query_row(
        "SELECT (SELECT COUNT(*) FROM template_fields WHERE field_id=?1)+
                (SELECT COUNT(*) FROM instance_values WHERE field_id=?1)+
                (SELECT COUNT(*) FROM instance_links WHERE field_id=?1)+
                (SELECT COUNT(*) FROM function_field_dependencies WHERE dependency_field_id=?1)+
                (SELECT COUNT(*) FROM analysis_field_dependencies WHERE field_id=?1)",
        [field_id],|row|row.get(0)
    )?;
    if references==0{return Ok(transaction.execute("DELETE FROM fields WHERE id=?1",[field_id])?>0);}
    Ok(false)
}

fn all_templates_effectively_using_field(connection:&Connection,field_id:&str)->Result<Vec<String>,RepositoryError>{
    let ids={let mut statement=connection.prepare("SELECT id FROM templates ORDER BY id")?;
        let rows=statement.query_map([],|row|row.get::<_,String>(0))?;
        let collected=rows.collect::<Result<Vec<_>,_>>()?;
        collected};
    let mut result=Vec::new();
    for id in ids{if effective_field_ids(connection,&id)?.iter().any(|candidate|candidate==field_id){result.push(id);}}
    Ok(result)
}

fn lost_fields_for_membership_removal(connection:&Connection,template_id:&str,field_id:&str)->Result<Vec<(String,Vec<String>)>,RepositoryError>{
    let mut losses=Vec::new();
    for id in descendant_template_ids(connection,template_id,true)?{
        let mut still_effective=false;let mut cursor=Some(id.clone());
        while let Some(current)=cursor{
            if current!=template_id&&direct_field_ids(connection,&current)?.iter().any(|candidate|candidate==field_id){still_effective=true;break;}
            cursor=connection.query_row("SELECT parent_template_id FROM templates WHERE id=?1",[&current],|row|row.get::<_,Option<String>>(0))?;
        }
        if !still_effective{losses.push((id,vec![field_id.to_string()]));}
    }
    Ok(losses)
}

fn lost_fields_for_parent_change(connection:&Connection,template_id:&str,new_parent:Option<&str>)->Result<Vec<(String,Vec<String>)>,RepositoryError>{
    let mut losses=Vec::new();
    for id in descendant_template_ids(connection,template_id,true)?{
        let before:HashSet<_>=effective_field_ids(connection,&id)?.into_iter().collect();
        let after:HashSet<_>=effective_field_ids_with_override(connection,&id,Some((template_id,new_parent)))?.into_iter().collect();
        let lost=before.difference(&after).cloned().collect::<Vec<_>>();if !lost.is_empty(){losses.push((id,lost));}
    }
    Ok(losses)
}

fn count_lost_values(connection:&Connection,losses:&[(String,Vec<String>)])->Result<(i64,i64),RepositoryError>{
    let mut instances=HashSet::new();let mut values=0;
    for (template,fields) in losses{for instance in instance_ids_for_template(connection,template)?{
        let count=count_instance_values_for_fields(connection,&instance,fields)?;if count>0{instances.insert(instance);values+=count;}
    }}
    Ok((instances.len() as i64,values))
}

fn clear_lost_values(transaction:&Transaction<'_>,losses:&[(String,Vec<String>)])->Result<(),RepositoryError>{
    for (template,fields) in losses{for instance in instance_ids_for_template(transaction,template)?{clear_instance_fields(transaction,&instance,fields)?;}}
    Ok(())
}

fn instance_ids_for_template(connection:&Connection,template_id:&str)->Result<Vec<String>,RepositoryError>{
    let mut statement=connection.prepare("SELECT id FROM instances WHERE template_id=?1 ORDER BY id")?;
    let rows=statement.query_map([template_id],|row|row.get(0))?;
    let collected=rows.collect::<Result<Vec<_>,_>>()?;
    Ok(collected)
}

fn count_instance_values_for_fields(connection:&Connection,instance_id:&str,field_ids:&[String])->Result<i64,RepositoryError>{
    let mut total=0;
    for field_id in field_ids{total+=connection.query_row(
        "SELECT (SELECT COUNT(*) FROM instance_values WHERE instance_id=?1 AND field_id=?2)+
                (SELECT COUNT(*) FROM instance_links WHERE instance_id=?1 AND field_id=?2)",params![instance_id,field_id],|row|row.get::<_,i64>(0))?;}
    Ok(total)
}

fn clear_instance_fields(transaction:&Transaction<'_>,instance_id:&str,field_ids:&[String])->Result<(),RepositoryError>{
    let mut changed=false;
    for field in field_ids{
        changed|=transaction.execute("DELETE FROM instance_values WHERE instance_id=?1 AND field_id=?2",params![instance_id,field])?>0;
        changed|=transaction.execute("DELETE FROM instance_links WHERE instance_id=?1 AND field_id=?2",params![instance_id,field])?>0;
        let derived_before:i64=transaction.query_row(
            "SELECT COUNT(*) FROM derived_relationships WHERE source_instance_id=?1 AND field_id=?2",
            params![instance_id,field],|row|row.get(0),
        )?;
        intrinsics::clear_field_resolution(transaction,instance_id,field)?;
        changed|=derived_before>0;
    }
    if changed{transaction.execute("UPDATE instances SET completed=0,updated_at=CURRENT_TIMESTAMP WHERE id=?1",[instance_id])?;}
    Ok(())
}

fn clear_field_values(transaction:&Transaction<'_>,field_id:&str)->Result<(),RepositoryError>{
    let ids={let mut statement=transaction.prepare(
        "SELECT instance_id FROM instance_values WHERE field_id=?1 UNION SELECT instance_id FROM instance_links WHERE field_id=?1")?;
        let rows=statement.query_map([field_id],|row|row.get::<_,String>(0))?;
        let collected=rows.collect::<Result<Vec<_>,_>>()?;
        collected};
    transaction.execute("DELETE FROM instance_values WHERE field_id=?1",[field_id])?;
    transaction.execute("DELETE FROM instance_links WHERE field_id=?1",[field_id])?;
    intrinsics::clear_all_field_resolutions(transaction,field_id)?;
    for id in ids{transaction.execute("UPDATE instances SET completed=0,updated_at=CURRENT_TIMESTAMP WHERE id=?1",[id])?;}
    Ok(())
}

fn field_value_counts(connection:&Connection,field_id:&str)->Result<(i64,i64),RepositoryError>{
    let values=connection.query_row(
        "SELECT (SELECT COUNT(*) FROM instance_values WHERE field_id=?1)+(SELECT COUNT(*) FROM instance_links WHERE field_id=?1)",[field_id],|row|row.get(0))?;
    let instances=connection.query_row(
        "SELECT COUNT(*) FROM (SELECT instance_id FROM instance_values WHERE field_id=?1 UNION SELECT instance_id FROM instance_links WHERE field_id=?1)",
        [field_id],|row|row.get(0))?;
    Ok((instances,values))
}

fn is_field_required(connection:&Connection,field_id:&str)->Result<bool,RepositoryError>{
    Ok(connection.query_row("SELECT required FROM fields WHERE id=?1",[field_id],|row|row.get(0))?)
}

fn reopen_instances_for_templates(transaction:&Transaction<'_>,template_ids:&[String])->Result<(),RepositoryError>{
    for template in template_ids{transaction.execute("UPDATE instances SET completed=0,updated_at=CURRENT_TIMESTAMP WHERE template_id=?1",[template])?;}
    Ok(())
}

fn reopen_instances_missing_field(transaction:&Transaction<'_>,field_id:&str)->Result<(),RepositoryError>{
    for template in all_templates_effectively_using_field(transaction,field_id)?{
        for instance in instance_ids_for_template(transaction,&template)?{
            if load_value(transaction,&instance,field_id)?.map_or(true,|value|is_blank(&value)){
                transaction.execute("UPDATE instances SET completed=0,updated_at=CURRENT_TIMESTAMP WHERE id=?1",[instance])?;
            }
        }
    }
    Ok(())
}

fn next_generated_name(transaction:&Transaction<'_>,template_id:&str)->Result<String,RepositoryError>{
    let root=root_template_id(transaction,template_id)?;
    transaction.execute("INSERT INTO naming_sequences(root_template_id) VALUES(?1) ON CONFLICT(root_template_id) DO NOTHING",[&root])?;
    let root_name:String=transaction.query_row("SELECT COALESCE(intrinsic_display_name,name) FROM templates WHERE id=?1",[&root],|row|row.get(0))?;
    let stem=root_name.trim_end_matches(" Template").trim();
    loop{
        let number:i64=transaction.query_row("SELECT next_value FROM naming_sequences WHERE root_template_id=?1",[&root],|row|row.get(0))?;
        transaction.execute("UPDATE naming_sequences SET next_value=next_value+1 WHERE root_template_id=?1",[&root])?;
        let candidate=format!("{stem} {number:06}");
        let exists:bool=transaction.query_row("SELECT EXISTS(SELECT 1 FROM instances WHERE name=?1 COLLATE NOCASE)",[&candidate],|row|row.get(0))?;
        if !exists{return Ok(candidate);}
    }
}

fn ensure_field_effective_for_instance(connection:&Connection,instance_id:&str,field_id:&str)->Result<String,RepositoryError>{
    let template=connection.query_row("SELECT template_id FROM instances WHERE id=?1",[instance_id],|row|row.get::<_,String>(0))
        .optional()?.ok_or_else(||RepositoryError::Governance(format!("Unknown Instance ID: {instance_id}")))?;
    entity_reference(connection,"field",field_id)?;
    if !effective_field_ids(connection,&template)?.iter().any(|id|id==field_id){
        return Err(RepositoryError::Governance("That Field is not part of this Instance's effective Template contract.".to_string()));
    }
    Ok(template)
}

fn ensure_field_value_is_editable(connection:&Connection,field_id:&str)->Result<(),RepositoryError>{
    let is_function:bool=connection.query_row(
        "SELECT formula_json IS NOT NULL FROM fields WHERE id=?1",
        [field_id],|row|row.get(0),
    ).optional()?.ok_or_else(||RepositoryError::Governance(format!("Unknown Field ID: {field_id}")))?;
    if is_function{
        return Err(RepositoryError::Governance(
            "Function Fields are calculated and cannot be edited or cleared on an Instance.".to_string()
        ));
    }
    Ok(())
}

fn validate_value_for_instance(connection:&Connection,instance_id:&str,field_id:&str,value:&Value)->Result<(),RepositoryError>{
    ensure_field_effective_for_instance(connection,instance_id,field_id)?;
    ensure_field_value_is_editable(connection,field_id)?;
    let (field_type,allowed_target_template_id):(String,Option<String>)=connection.query_row(
        "SELECT COALESCE(semantic_type,field_type),allowed_target_template_id FROM fields WHERE id=?1",
        [field_id],
        |row|Ok((row.get(0)?,row.get(1)?)),
    )?;
    validate_typed_value(&field_type,value)?;
    if is_link_field_type(&field_type)&&!is_blank(value){
        let allowed_target_template_id=allowed_target_template_id.ok_or_else(||RepositoryError::Governance(
            "This migrated Link Field is not configured with an allowed target Template. Edit the Field before assigning new link values.".to_string()
        ))?;
        let mut seen=HashSet::new();
        for target in link_target_ids(&field_type,value)?{
            if !seen.insert(target.clone()){return Err(RepositoryError::Governance("A List of Links cannot contain the same target twice.".to_string()));}
            entity_reference(connection,"instance",&target)?;
            let (target_name,target_template_id):(String,String)=connection.query_row(
                "SELECT COALESCE(intrinsic_display_name,name),template_id FROM instances WHERE id=?1",
                [&target],
                |row|Ok((row.get(0)?,row.get(1)?)),
            )?;
            if !template_is_same_or_descendant(connection,&target_template_id,&allowed_target_template_id)?{
                let allowed_name:String=connection.query_row(
                    "SELECT COALESCE(intrinsic_display_name,name) FROM templates WHERE id=?1",
                    [&allowed_target_template_id],
                    |row|row.get(0),
                )?;
                return Err(RepositoryError::Governance(format!(
                    "Instance {target_name} is outside the allowed {allowed_name} Template lineage."
                )));
            }
        }
    }
    Ok(())
}

fn validate_typed_value(field_type:&str,value:&Value)->Result<(),RepositoryError>{
    if is_blank(value){return Ok(());}
    if matches!(field_type,"temporal"|"location"){
        return intrinsics::validate_authoritative_value(field_type,value);
    }
    let valid=match field_type{
        "text"|"date"|"datetime"|"link"=>value.is_string(),"number"=>value.is_number(),"checkbox"=>value.is_boolean(),
        "linkList"|"textList"=>value.as_array().is_some_and(|values|values.iter().all(Value::is_string)),
        "numberList"=>value.as_array().is_some_and(|values|values.iter().all(Value::is_number)),_=>false,
    };
    if !valid{return Err(RepositoryError::Governance(format!("The supplied value does not match Field Type {field_type}.")));}
    Ok(())
}

fn is_blank(value:&Value)->bool{
    value.is_null()||value.as_str().is_some_and(|text|text.trim().is_empty())||value.as_array().is_some_and(Vec::is_empty)
}

fn link_target_ids(field_type:&str,value:&Value)->Result<Vec<String>,RepositoryError>{
    if is_blank(value){return Ok(Vec::new());}
    if field_type=="link"{
        return value.as_str().map(|id|vec![id.to_string()])
            .ok_or_else(||RepositoryError::Governance("A Link value must be one target Instance ID.".to_string()));
    }
    value.as_array().map(|values|values.iter().filter_map(Value::as_str).map(ToOwned::to_owned).collect())
        .ok_or_else(||RepositoryError::Governance("A List of Links must be an ordered array of target Instance IDs.".to_string()))
}

fn load_stored_value(connection:&Connection,instance_id:&str,field_id:&str)->Result<Option<Value>,RepositoryError>{
    if let Some(value_json)=connection.query_row(
        "SELECT value_json FROM instance_values WHERE instance_id=?1 AND field_id=?2",params![instance_id,field_id],|row|row.get::<_,String>(0)
    ).optional()?{return Ok(Some(serde_json::from_str(&value_json)?));}
    let field_type=connection.query_row("SELECT COALESCE(semantic_type,field_type) FROM fields WHERE id=?1",[field_id],|row|row.get::<_,String>(0)).optional()?;
    let mut statement=connection.prepare("SELECT target_instance_id FROM instance_links WHERE instance_id=?1 AND field_id=?2 ORDER BY ordinal")?;
    let rows=statement.query_map(params![instance_id,field_id],|row|row.get::<_,String>(0))?;
    let ids=rows.collect::<Result<Vec<_>,_>>()?;
    if ids.is_empty(){return Ok(None);}
    Ok(Some(if field_type.as_deref()==Some("link"){Value::String(ids[0].clone())}
        else{Value::Array(ids.into_iter().map(Value::String).collect())}))
}

fn load_value_with_status(
    connection:&Connection,instance_id:&str,field_id:&str,stack:&mut HashSet<String>
)->Result<(Option<Value>,Option<String>,bool),RepositoryError>{
    let formula_json:Option<String>=connection.query_row(
        "SELECT formula_json FROM fields WHERE id=?1",[field_id],|row|row.get(0)
    ).optional()?.flatten();
    let Some(formula_json)=formula_json else{
        return Ok((load_stored_value(connection,instance_id,field_id)?,None,false));
    };
    if !stack.insert(field_id.to_string()){
        return Ok((None,Some("This Function Field contains a circular dependency.".to_string()),true));
    }
    let formula:Value=serde_json::from_str(&formula_json)?;
    let evaluation=calculations::evaluate(&formula,|dependency|{
        let dependency_type=connection.query_row(
            "SELECT COALESCE(semantic_type,field_type) FROM fields WHERE id=?1",
            [dependency],|row|row.get::<_,String>(0),
        ).map_err(|error|error.to_string())?;
        load_value_with_status(connection,instance_id,dependency,stack)
            .map_err(|error|error.to_string())
            .and_then(|(value,error,_)|match error{
                Some(error)=>Err(error),
                None=>Ok(value.map(|item|intrinsics::calculation_value(&dependency_type,item))),
            })
    });
    stack.remove(field_id);
    match evaluation{
        Ok(value)=>Ok((value,None,true)),
        Err(error)=>Ok((None,Some(error),true)),
    }
}

fn load_value(connection:&Connection,instance_id:&str,field_id:&str)->Result<Option<Value>,RepositoryError>{
    let (value,_,_)=load_value_with_status(connection,instance_id,field_id,&mut HashSet::new())?;
    Ok(value)
}

fn derived_instance_completion(connection:&Connection,instance_id:&str)->Result<bool,RepositoryError>{
    let template=connection.query_row(
        "SELECT template_id FROM instances WHERE id=?1",
        [instance_id],
        |row|row.get::<_,String>(0),
    ).optional()?.ok_or_else(||RepositoryError::Governance(format!("Unknown Instance ID: {instance_id}")))?;
    let fields=effective_field_ids(connection,&template)?;
    for field in fields{
        if load_value(connection,instance_id,&field)?.map_or(true,|value|is_blank(&value)){
            return Ok(false);
        }
    }
    Ok(true)
}

fn recompute_instance_completion(connection:&Connection,instance_id:&str)->Result<(),RepositoryError>{
    let completed=derived_instance_completion(connection,instance_id)?;
    connection.execute(
        "UPDATE instances SET completed=?1,updated_at=CURRENT_TIMESTAMP WHERE id=?2 AND completed<>?1",
        params![completed,instance_id],
    )?;
    Ok(())
}

fn recompute_all_instance_completion(connection:&Connection)->Result<(),RepositoryError>{
    let instance_ids={
        let mut statement=connection.prepare("SELECT id FROM instances ORDER BY id")?;
        let rows=statement.query_map([],|row|row.get::<_,String>(0))?;
        rows.collect::<Result<Vec<_>,_>>()?
    };
    for instance_id in instance_ids{
        recompute_instance_completion(connection,&instance_id)?;
    }
    Ok(())
}

fn template_audit_payload(connection:&Connection,template_id:&str)->Result<Value,RepositoryError>{
    let naming_convention=effective_naming_convention(connection,template_id)?;
    Ok(connection.query_row("SELECT name,definition,parent_template_id,version FROM templates WHERE id=?1",[template_id],|row|Ok(json!({
        "name":row.get::<_,String>(0)?,"definition":row.get::<_,String>(1)?,"parentTemplateId":row.get::<_,Option<String>>(2)?,
        "namingConvention":naming_convention,"version":row.get::<_,i64>(3)?
    })))?)
}

fn field_audit_payload(connection:&Connection,field_id:&str)->Result<Value,RepositoryError>{
    Ok(connection.query_row(
        "SELECT name,COALESCE(semantic_type,field_type),allowed_target_template_id,role,definition,required,
                function_result_type,formula_json FROM fields WHERE id=?1",
        [field_id],|row|{
        let function_result_type=row.get::<_,Option<String>>(6)?;
        let formula=row.get::<_,Option<String>>(7)?
            .map(|value|serde_json::from_str::<Value>(&value))
            .transpose().map_err(|error|rusqlite::Error::FromSqlConversionFailure(
                7,rusqlite::types::Type::Text,Box::new(error)
            ))?;
        Ok(json!({
        "name":row.get::<_,String>(0)?,"fieldType":if function_result_type.is_some(){"function".to_string()}else{row.get::<_,String>(1)?},
        "allowedTargetTemplateId":row.get::<_,Option<String>>(2)?,"role":row.get::<_,String>(3)?,
        "definition":row.get::<_,String>(4)?,"required":row.get::<_,bool>(5)?,
        "functionResultType":function_result_type,"formula":formula
    }))})?)
}

fn analysis_audit_payload(connection:&Connection,analysis_id:&str)->Result<Value,RepositoryError>{
    let row=connection.query_row(
        "SELECT name,description,source_template_id,configuration_json FROM analyses WHERE id=?1",
        [analysis_id],|row|Ok((
            row.get::<_,String>(0)?,row.get::<_,String>(1)?,
            row.get::<_,String>(2)?,row.get::<_,String>(3)?,
        )),
    ).optional()?.ok_or_else(||RepositoryError::Governance(format!("Unknown Analysis ID: {analysis_id}")))?;
    Ok(json!({
        "name":row.0,"description":row.1,"sourceTemplateId":row.2,
        "definition":serde_json::from_str::<Value>(&row.3)?,
    }))
}

fn instance_audit_payload(connection:&Connection,instance_id:&str)->Result<Value,RepositoryError>{
    Ok(connection.query_row("SELECT name,template_id,notes,completed FROM instances WHERE id=?1",[instance_id],|row|Ok(json!({
        "name":row.get::<_,String>(0)?,"templateId":row.get::<_,String>(1)?,"notes":row.get::<_,String>(2)?,"completed":row.get::<_,bool>(3)?
    })))?)
}

fn audit(transaction:&Transaction<'_>,revision:i64,operation:&str,entity_kind:&str,entity_id:Option<&str>,summary:&str,payload:Value)->Result<(),RepositoryError>{
    transaction.execute(
        "INSERT INTO audit_log(revision,operation,entity_kind,entity_id,summary,payload_json) VALUES(?1,?2,?3,?4,?5,?6)",
        params![revision,operation,entity_kind,entity_id,summary,serde_json::to_string(&payload)?]
    )?;Ok(())
}

fn validate_storage_integrity(connection:&Connection)->Result<(),RepositoryError>{
    let audit=integrity_audit_on(connection)?;
    if !audit.valid{
        let failures=audit.checks.iter().filter(|check|!check.valid).map(|check|format!("{}: {}",check.name,check.detail)).collect::<Vec<_>>().join("; ");
        return Err(RepositoryError::Governance(format!("The operation was rolled back because the integrity audit failed: {failures}")));
    }
    Ok(())
}

fn integrity_audit_on(connection:&Connection)->Result<AuditReport,RepositoryError>{
    let foreign_key_errors:i64=connection.query_row("SELECT COUNT(*) FROM pragma_foreign_key_check",[],|row|row.get(0))?;
    let position_errors:i64=connection.query_row(
        "SELECT COUNT(*) FROM (
           SELECT template_id,COUNT(*) count,COALESCE(MAX(position),-1) max_position,COUNT(DISTINCT position) distinct_positions
           FROM template_fields GROUP BY template_id HAVING max_position<>count-1 OR distinct_positions<>count
         )",[],|row|row.get(0))?;
    let attachment_order_errors:i64=connection.query_row(
        "SELECT COUNT(*) FROM (
           SELECT instance_id,status,COUNT(*) count,COALESCE(MAX(ordinal),-1) max_ordinal,
                  COUNT(DISTINCT ordinal) distinct_ordinals
           FROM attachments GROUP BY instance_id,status
           HAVING max_ordinal<>count-1 OR distinct_ordinals<>count
         )",[],|row|row.get(0))?;
    let inbox_order_errors:i64=connection.query_row(
        "SELECT COUNT(*) FROM (
           SELECT status,COUNT(*) count,COALESCE(MAX(ordinal),-1) max_ordinal,
                  COUNT(DISTINCT ordinal) distinct_ordinals
           FROM inbox_files GROUP BY status
           HAVING max_ordinal<>count-1 OR distinct_ordinals<>count
         )",[],|row|row.get(0))?;
    let function_metadata_errors:i64=connection.query_row(
        "SELECT COUNT(*) FROM fields WHERE
           (function_result_type IS NULL) <> (formula_json IS NULL) OR
           (formula_json IS NOT NULL AND allowed_target_template_id IS NOT NULL) OR
           (function_result_type IS NOT NULL AND field_type <>
             CASE function_result_type
               WHEN 'duration' THEN 'number'
               ELSE function_result_type
             END)",
        [],|row|row.get(0),
    )?;
    let stored_function_value_errors:i64=connection.query_row(
        "SELECT
           (SELECT COUNT(*) FROM instance_values values_table
            JOIN fields ON fields.id=values_table.field_id WHERE fields.formula_json IS NOT NULL)+
           (SELECT COUNT(*) FROM instance_links links
            JOIN fields ON fields.id=links.field_id WHERE fields.formula_json IS NOT NULL)",
        [],|row|row.get(0),
    )?;
    let function_dependency_order_errors:i64=connection.query_row(
        "SELECT COUNT(*) FROM (
           SELECT function_field_id,COUNT(*) count,COALESCE(MAX(ordinal),-1) max_ordinal,
                  COUNT(DISTINCT ordinal) distinct_ordinals
           FROM function_field_dependencies GROUP BY function_field_id
           HAVING max_ordinal<>count-1 OR distinct_ordinals<>count
         )",[],|row|row.get(0),
    )?;
    let function_trigger_count:i64=connection.query_row(
        "SELECT COUNT(*) FROM sqlite_master WHERE type='trigger' AND name IN (
           'fields_function_contract_insert','fields_function_contract_update',
           'function_values_are_derived','function_links_are_derived'
         )",[],|row|row.get(0),
    )?;
    let function_contract_errors=if validate_all_function_contracts(connection).is_err(){1}else{0};
    let analysis_contract_errors=if validate_all_analysis_contracts(connection).is_err(){1}else{0};
    let (reserved_intrinsic_errors,canonical_intrinsic_errors,derived_relationship_errors)=
        intrinsics::integrity_errors(connection)?;
    let mut attachment_metadata_errors=0;
    for attachment in load_attachments(connection)?{
        let status_valid=validate_attachment_status(&attachment.status).is_ok();
        let insert=AttachmentInsert{
            id:attachment.id,
            original_name:attachment.original_name,
            stored_name:attachment.stored_name,
            mime_type:attachment.mime_type,
            size_bytes:attachment.size_bytes,
            checksum_sha256:attachment.checksum_sha256,
        };
        if validate_attachment_insert(&insert).is_err()||!status_valid{
            attachment_metadata_errors+=1;
        }
    }
    let mut inbox_metadata_errors=0;
    for file in load_inbox_files(connection)?{
        let status_valid=validate_inbox_file_status(&file.status).is_ok();
        let insert=AttachmentInsert{
            id:file.id,
            original_name:file.original_name,
            stored_name:file.stored_name,
            mime_type:file.mime_type,
            size_bytes:file.size_bytes,
            checksum_sha256:file.checksum_sha256,
        };
        if validate_attachment_insert(&insert).is_err()||!status_valid{
            inbox_metadata_errors+=1;
        }
    }
    let managed_identity_collisions:i64=connection.query_row(
        "SELECT COUNT(*) FROM attachments attachment
         JOIN inbox_files inbox
           ON attachment.id=inbox.id OR attachment.stored_name=inbox.stored_name",
        [],|row|row.get(0)
    )?;
    let immutable_owner_trigger:i64=connection.query_row(
        "SELECT COUNT(*) FROM sqlite_master
         WHERE type='trigger' AND name='attachments_owner_immutable'",
        [],|row|row.get(0)
    )?;
    let template_ids={let mut statement=connection.prepare("SELECT id FROM templates ORDER BY id")?;
        let rows=statement.query_map([],|row|row.get::<_,String>(0))?;
        let collected=rows.collect::<Result<Vec<_>,_>>()?;
        collected};
    let mut hierarchy_cycles=0;let mut duplicate_effective=0;let mut naming_errors=0;
    for template in &template_ids{
        match effective_field_ids(connection,template){
            Ok(fields)=>{if fields.iter().collect::<HashSet<_>>().len()!=fields.len(){duplicate_effective+=1;}},Err(_)=>hierarchy_cycles+=1,
        }
        if effective_naming_convention(connection,template).is_err(){naming_errors+=1;}
    }
    let mut field_target_contract_errors=0;
    {
        let mut statement=connection.prepare(
            "SELECT COALESCE(semantic_type,field_type),allowed_target_template_id FROM fields ORDER BY id"
        )?;
        let rows=statement.query_map([],|row|Ok((
            row.get::<_,String>(0)?,row.get::<_,Option<String>>(1)?
        )))?;
        for row in rows{
            let (field_type,target)=row?;
            // A NULL target on a Link Field is a supported legacy state. It
            // remains visible for configuration, but cannot accept new values.
            if !is_link_field_type(&field_type)&&target.is_some(){field_target_contract_errors+=1;}
        }
    }
    let instance_ids={let mut statement=connection.prepare("SELECT id FROM instances ORDER BY id")?;
        let rows=statement.query_map([],|row|row.get::<_,String>(0))?;
        let collected=rows.collect::<Result<Vec<_>,_>>()?;
        collected};
    let mut contract_errors=0;let mut type_errors=0;let mut link_target_errors=0;let mut completion_errors=0;
    for instance in &instance_ids{
        let template:String=connection.query_row("SELECT template_id FROM instances WHERE id=?1",[instance],|row|row.get(0))?;
        let effective:HashSet<_>=effective_field_ids(connection,&template)?.into_iter().collect();
        let stored={let mut statement=connection.prepare(
            "SELECT field_id FROM instance_values WHERE instance_id=?1 UNION SELECT field_id FROM instance_links WHERE instance_id=?1")?;
            let rows=statement.query_map([instance],|row|row.get::<_,String>(0))?;
            let collected=rows.collect::<Result<Vec<_>,_>>()?;
            collected};
        for field in stored{
            if !effective.contains(&field){contract_errors+=1;continue;}
            let field_type:String=connection.query_row("SELECT COALESCE(semantic_type,field_type) FROM fields WHERE id=?1",[&field],|row|row.get(0))?;
            let primitive:i64=connection.query_row("SELECT COUNT(*) FROM instance_values WHERE instance_id=?1 AND field_id=?2",params![instance,field],|row|row.get(0))?;
            let links:i64=connection.query_row("SELECT COUNT(*) FROM instance_links WHERE instance_id=?1 AND field_id=?2",params![instance,field],|row|row.get(0))?;
            if matches!(field_type.as_str(),"link"|"linkList"){
                if primitive>0||(field_type=="link"&&links>1){type_errors+=1;}
                let allowed_target:Option<String>=connection.query_row(
                    "SELECT allowed_target_template_id FROM fields WHERE id=?1",
                    [&field],
                    |row|row.get(0),
                )?;
                if let Some(allowed_target)=allowed_target{
                    let mut statement=connection.prepare(
                        "SELECT target.template_id
                         FROM instance_links links
                         JOIN instances target ON target.id=links.target_instance_id
                         WHERE links.instance_id=?1 AND links.field_id=?2"
                    )?;
                    let rows=statement.query_map(params![instance,&field],|row|row.get::<_,String>(0))?;
                    for row in rows{
                        if !template_is_same_or_descendant(connection,&row?,&allowed_target)?{
                            link_target_errors+=1;
                        }
                    }
                }
            }else{
                if links>0{type_errors+=1;}
                if let Some(value)=load_value(connection,instance,&field)?{if validate_typed_value(&field_type,&value).is_err(){type_errors+=1;}}
            }
        }
        let completed:bool=connection.query_row("SELECT completed FROM instances WHERE id=?1",[instance],|row|row.get(0))?;
        if completed!=derived_instance_completion(connection,instance)?{completion_errors+=1;}
    }
    let checks=vec![
        AuditCheck{name:"Storage foreign keys".to_string(),valid:foreign_key_errors==0,detail:format!("{foreign_key_errors} foreign-key violation(s)")},
        AuditCheck{name:"Template hierarchy and naming".to_string(),valid:hierarchy_cycles==0&&naming_errors==0,detail:format!("{hierarchy_cycles} cycle(s), {naming_errors} naming inheritance error(s)")},
        AuditCheck{name:"Ordered Field contracts".to_string(),valid:position_errors==0&&duplicate_effective==0,detail:format!("{position_errors} direct-order error(s), {duplicate_effective} duplicate effective contract(s)")},
        AuditCheck{name:"Instance Field contracts".to_string(),valid:contract_errors==0,detail:format!("{contract_errors} value(s) outside effective contracts")},
        AuditCheck{name:"Link Field target contracts".to_string(),valid:field_target_contract_errors==0&&link_target_errors==0,
            detail:format!("{field_target_contract_errors} invalid Field target declaration(s), {link_target_errors} linked value(s) outside allowed Template lineages")},
        AuditCheck{name:"Typed values and resolved links".to_string(),valid:type_errors==0,detail:format!("{type_errors} typed storage violation(s)")},
        AuditCheck{name:"Attachment metadata and order".to_string(),valid:attachment_metadata_errors==0&&attachment_order_errors==0,
            detail:format!("{attachment_metadata_errors} invalid metadata record(s), {attachment_order_errors} non-contiguous attachment order group(s)")},
        AuditCheck{name:"Inbox file metadata and order".to_string(),
            valid:inbox_metadata_errors==0&&inbox_order_errors==0&&managed_identity_collisions==0,
            detail:format!("{inbox_metadata_errors} invalid metadata record(s), {inbox_order_errors} non-contiguous Inbox order group(s), {managed_identity_collisions} cross-lifecycle identity collision(s)")},
        AuditCheck{name:"Immutable attachment ownership".to_string(),valid:immutable_owner_trigger==1,
            detail:format!("{immutable_owner_trigger} immutable-owner trigger(s) installed")},
        AuditCheck{name:"Function Field storage".to_string(),
            valid:function_metadata_errors==0&&stored_function_value_errors==0&&function_dependency_order_errors==0&&function_trigger_count==4,
            detail:format!(
                "{function_metadata_errors} metadata violation(s), {stored_function_value_errors} stored derived value(s), {function_dependency_order_errors} dependency-order error(s), {function_trigger_count} of 4 protection trigger(s) installed"
            )},
        AuditCheck{name:"Function Field contracts".to_string(),valid:function_contract_errors==0,
            detail:format!("{function_contract_errors} invalid formula, dependency, cycle, or Template contract set(s)")},
        AuditCheck{name:"Analysis contracts".to_string(),valid:analysis_contract_errors==0,
            detail:format!("{analysis_contract_errors} invalid saved Analysis definition or dependency set(s)")},
        AuditCheck{name:"Intrinsic identity and derivation".to_string(),
            valid:reserved_intrinsic_errors==0&&canonical_intrinsic_errors==0&&derived_relationship_errors==0,
            detail:format!(
                "{reserved_intrinsic_errors} reserved Template error(s), {canonical_intrinsic_errors} canonical record error(s), {derived_relationship_errors} invalid derived relationship(s)"
            )},
        AuditCheck{name:"Derived completion consistency".to_string(),valid:completion_errors==0,
            detail:format!("{completion_errors} Instance(s) whose stored completion differs from their complete effective Field contract")},
    ];
    Ok(AuditReport{valid:checks.iter().all(|check|check.valid),revision:workspace_revision(connection)?,checks})
}

#[cfg(test)]
mod tests{
    use super::*;
    use std::time::{SystemTime,UNIX_EPOCH};

    fn temporary_database_path(label:&str)->PathBuf{
        let stamp=SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
        std::env::temp_dir().join(format!(
            "clade-{label}-{}-{stamp}.sqlite3",
            std::process::id()
        ))
    }

    fn remove_test_database_family(path:&Path){
        let _=std::fs::remove_file(path);
        let _=std::fs::remove_file(path.with_extension("sqlite3-wal"));
        let _=std::fs::remove_file(path.with_extension("sqlite3-shm"));
        let _=std::fs::remove_file(path.with_extension("sqlite3-journal"));
    }

    fn make_snapshot_schema_v5(path:&Path){
        let connection=Connection::open(path).unwrap();
        connection.execute_batch(
            "PRAGMA foreign_keys=OFF;
             DROP TABLE derived_relationships;
             DELETE FROM naming_sequences WHERE root_template_id IN (
               SELECT id FROM templates WHERE template_kind='intrinsic'
             );
             DELETE FROM templates WHERE template_kind='intrinsic';
             DROP INDEX idx_templates_intrinsic_key;
             DROP INDEX idx_instances_intrinsic_canonical;
             ALTER TABLE templates DROP COLUMN intrinsic_display_name;
             ALTER TABLE templates DROP COLUMN intrinsic_key;
             ALTER TABLE templates DROP COLUMN template_kind;
             ALTER TABLE fields DROP COLUMN semantic_type;
             ALTER TABLE instances DROP COLUMN intrinsic_display_name;
             ALTER TABLE instances DROP COLUMN canonical_key;
             DELETE FROM schema_migrations WHERE version=6;
             PRAGMA foreign_keys=ON;"
        ).unwrap();
    }

    fn commit(repository:&mut Repository,operation:Operation)->OperationResult{
        let revision=repository.get_workspace_state().unwrap().workspace.revision;
        repository.commit_operation(operation,revision).unwrap()
    }
    fn template(repository:&mut Repository,name:&str,parent:Option<String>)->String{
        let result=commit(repository,Operation::CreateTemplate{
            name:name.to_string(),definition:String::new(),parent_template_id:parent,naming_convention:"unique".to_string(),
        });
        result.state.templates.iter().find(|item|item.name==name).unwrap().id.clone()
    }
    fn field(repository:&mut Repository,name:&str,field_type:&str,required:bool)->String{
        let result=commit(repository,Operation::CreateField{
            name:name.to_string(),field_type:field_type.to_string(),allowed_target_template_id:None,
            role:"ordinary".to_string(),definition:format!("Definition of {name}"),
            required,template_id:None,position:None,
        });
        result.state.fields.iter().find(|item|item.name==name).unwrap().id.clone()
    }
    fn link_field(repository:&mut Repository,name:&str,field_type:&str,allowed_target_template_id:&str)->String{
        let result=commit(repository,Operation::CreateField{
            name:name.to_string(),field_type:field_type.to_string(),
            allowed_target_template_id:Some(allowed_target_template_id.to_string()),
            role:"ordinary".to_string(),definition:format!("Definition of {name}"),
            required:false,template_id:None,position:None,
        });
        result.state.fields.iter().find(|item|item.name==name).unwrap().id.clone()
    }
    fn instance(repository:&mut Repository,template_id:&str,name:&str)->String{
        let result=commit(repository,Operation::CreateInstance{template_id:template_id.to_string(),name:name.to_string(),notes:String::new()});
        result.state.instances.iter().find(|item|item.name==name).unwrap().id.clone()
    }
    fn update_field_name(field_id:&str,name:&str)->Operation{
        Operation::UpdateField{field_id:field_id.to_string(),name:Some(name.to_string()),field_type:None,
            allowed_target_template_id:AllowedTargetTemplatePatch::Unchanged,role:None,definition:None,required:None}
    }
    fn field_expression(field_id:&str)->Value{json!({"kind":"field","fieldId":field_id})}
    fn literal_expression(value:Value)->Value{json!({"kind":"literal","value":value})}
    fn call_formula(name:&str,args:Vec<Value>)->Value{
        json!({"version":1,"expression":{"kind":"call","name":name,"args":args}})
    }
    fn function_field(
        repository:&mut Repository,name:&str,result_type:&str,formula:Value,template_id:Option<String>
    )->String{
        let result=commit(repository,Operation::CreateFunctionField{
            name:name.to_string(),result_type:result_type.to_string(),formula,
            role:"ordinary".to_string(),definition:format!("Calculated {name}"),required:false,
            template_id,position:None,
        });
        result.state.fields.iter().find(|item|item.name==name).unwrap().id.clone()
    }
    fn intrinsic_template_id(state:&WorkspaceState,key:&str)->String{
        state.templates.iter().find(|item|item.intrinsic_key.as_deref()==Some(key)).unwrap().id.clone()
    }

    #[test]
    fn first_run_has_exactly_zero_domain_records_and_no_prepassed_audit(){
        let repository=Repository::open_in_memory().unwrap();let state=repository.get_workspace_state().unwrap();
        assert_eq!((state.summary.templates,state.summary.fields,state.summary.instances),(0,0,0));
        assert_eq!(state.summary.intrinsic_templates,8);
        assert_eq!(state.summary.intrinsic_instances,0);
        assert!(state.templates.iter().all(|template|template.kind=="intrinsic"));
        assert!(state.fields.is_empty()&&state.instances.is_empty()&&state.audit_entries.is_empty());
        assert_eq!(state.workspace.revision,0);
    }

    #[test]
    fn portable_image_inspection_loads_a_current_snapshot_without_migrating_it(){
        let live=temporary_database_path("portable-inspection-live");
        let snapshot=temporary_database_path("portable-inspection-snapshot");
        let expected_workspace_id;
        {
            let mut repository=Repository::open(live.clone()).unwrap();
            template(&mut repository,"Portable Template",None);
            expected_workspace_id=repository.get_workspace_state().unwrap().workspace.id;
            repository.snapshot_to(&snapshot).unwrap();
        }

        let inspected=Repository::inspect_portable_image(&snapshot).unwrap();
        assert_eq!(inspected.workspace.id,expected_workspace_id);
        assert_eq!(inspected.summary.templates,1);
        assert_eq!(inspected.templates[0].name,"Portable Template");
        let connection=Connection::open_with_flags(
            &snapshot,
            OpenFlags::SQLITE_OPEN_READ_ONLY,
        ).unwrap();
        assert_eq!(connection.query_row(
            "SELECT MAX(version) FROM schema_migrations",[],|row|row.get::<_,i64>(0)
        ).unwrap(),CURRENT_SCHEMA_VERSION);

        drop(connection);
        remove_test_database_family(&snapshot);
        remove_test_database_family(&live);
    }

    #[test]
    fn portable_image_inspection_migrates_a_v5_copy_without_mutating_the_snapshot(){
        let live=temporary_database_path("portable-old-schema-live");
        let snapshot=temporary_database_path("portable-old-schema-snapshot");
        {
            let mut repository=Repository::open(live.clone()).unwrap();
            let user_date=template(&mut repository,"Date",None);
            instance(&mut repository,&user_date,"August 2026");
            repository.snapshot_to(&snapshot).unwrap();
        }
        make_snapshot_schema_v5(&snapshot);

        let inspected=Repository::inspect_portable_image(&snapshot).unwrap();
        assert!(inspected.templates.iter().any(|template|template.kind=="user"&&template.name=="Date"));
        assert!(inspected.templates.iter().any(|template|template.kind=="intrinsic"&&template.name=="Date"));
        assert!(inspected.instances.iter().any(|instance|instance.canonical_key.is_none()&&instance.name=="August 2026"));
        let connection=Connection::open_with_flags(
            &snapshot,
            OpenFlags::SQLITE_OPEN_READ_ONLY,
        ).unwrap();
        assert_eq!(connection.query_row(
            "SELECT MAX(version) FROM schema_migrations",[],|row|row.get::<_,i64>(0)
        ).unwrap(),5);

        drop(connection);
        let restored_path=temporary_database_path("portable-old-schema-restored");
        let mut restored=Repository::open(restored_path.clone()).unwrap();
        restored.restore_from_portable_image(&snapshot).unwrap();
        let restored_state=restored.get_workspace_state().unwrap();
        assert!(restored_state.templates.iter().any(|template|template.kind=="user"&&template.name=="Date"));
        assert_eq!(restored.connection.query_row(
            "SELECT MAX(version) FROM schema_migrations",[],|row|row.get::<_,i64>(0)
        ).unwrap(),CURRENT_SCHEMA_VERSION);
        drop(restored);
        remove_test_database_family(&restored_path);
        remove_test_database_family(&snapshot);
        remove_test_database_family(&live);
    }

    #[test]
    fn portable_image_inspection_rejects_logically_invalid_current_data(){
        let live=temporary_database_path("portable-invalid-live");
        let snapshot=temporary_database_path("portable-invalid-snapshot");
        let second_field;
        {
            let mut repository=Repository::open(live.clone()).unwrap();
            let template_id=template(&mut repository,"Portable Contract",None);
            let first_field=field(&mut repository,"Portable First","text",false);
            second_field=field(&mut repository,"Portable Second","text",false);
            commit(&mut repository,Operation::AddTemplateField{
                template_id:template_id.clone(),field_id:first_field,position:None,
            });
            commit(&mut repository,Operation::AddTemplateField{
                template_id,field_id:second_field.clone(),position:None,
            });
            repository.snapshot_to(&snapshot).unwrap();
        }
        {
            let connection=Connection::open(&snapshot).unwrap();
            connection.execute(
                "UPDATE template_fields SET position=0 WHERE field_id=?1",
                [&second_field],
            ).unwrap();
        }

        let error=Repository::inspect_portable_image(&snapshot).unwrap_err();
        assert!(error.to_string().contains("Ordered Field contracts"));

        remove_test_database_family(&snapshot);
        remove_test_database_family(&live);
    }

    #[test]
    fn intrinsic_names_coexist_with_preserved_user_ontology_and_instances(){
        let mut repository=Repository::open_in_memory().unwrap();
        let user_year=template(&mut repository,"Year",None);
        let user_date=template(&mut repository,"Date",None);
        let user_time=template(&mut repository,"Time",None);
        let user_location=template(&mut repository,"Location",None);
        let user_address=template(&mut repository,"Address",None);
        let august=instance(&mut repository,&user_time,"August 2026");
        let utah=instance(&mut repository,&user_location,"Utah");
        let state=repository.get_workspace_state().unwrap();
        for id in [&user_year,&user_date,&user_time,&user_location,&user_address]{
            let record=state.templates.iter().find(|item|&item.id==id).unwrap();
            assert_eq!(record.kind,"user");assert!(record.intrinsic_key.is_none());
        }
        assert!(state.templates.iter().any(|item|item.kind=="intrinsic"&&item.name=="Year"));
        assert!(state.templates.iter().any(|item|item.kind=="intrinsic"&&item.name=="Date"));
        assert!(state.templates.iter().any(|item|item.kind=="intrinsic"&&item.name=="Address"));
        assert!(state.instances.iter().any(|item|item.id==august&&item.canonical_key.is_none()));
        assert!(state.instances.iter().any(|item|item.id==utah&&item.canonical_key.is_none()));
        assert_eq!(state.summary.templates,5);
        assert_eq!(state.summary.intrinsic_templates,8);
    }

    #[test]
    fn temporal_fields_reuse_canonical_chain_and_owned_edges_clear_independently(){
        let mut repository=Repository::open_in_memory().unwrap();
        let movement=template(&mut repository,"Temporal Movement",None);
        let occurred=field(&mut repository,"Occurred At","temporal",false);
        commit(&mut repository,Operation::AddTemplateField{
            template_id:movement.clone(),field_id:occurred.clone(),position:None,
        });
        let first=instance(&mut repository,&movement,"Temporal Movement One");
        let second=instance(&mut repository,&movement,"Temporal Movement Two");
        for instance_id in [&first,&second]{
            commit(&mut repository,Operation::SetInstanceValue{
                instance_id:(*instance_id).clone(),field_id:occurred.clone(),
                value:json!({"value":"2026-08-25T09:30:00","precision":"datetime"}),
            });
        }
        let state=repository.get_workspace_state().unwrap();
        assert_eq!(state.summary.intrinsic_instances,4);
        for key in ["2026","2026-Q3","2026-08","2026-08-25"]{
            assert_eq!(state.instances.iter().filter(|item|item.canonical_key.as_deref()==Some(key)).count(),1);
        }
        assert_eq!(state.derived_relationships.iter().filter(|edge|edge.field_id.as_deref()==Some(occurred.as_str())).count(),2);
        assert_eq!(state.derived_relationships.iter().filter(|edge|edge.field_id.is_none()&&edge.relation_kind=="temporal").count(),3);
        commit(&mut repository,Operation::ClearInstanceValue{instance_id:first,field_id:occurred.clone()});
        let state=repository.get_workspace_state().unwrap();
        assert_eq!(state.derived_relationships.iter().filter(|edge|edge.field_id.as_deref()==Some(occurred.as_str())).count(),1);
        assert_eq!(state.summary.intrinsic_instances,4);
        commit(&mut repository,Operation::UpdateField{
            field_id:occurred.clone(),name:None,field_type:Some("text".to_string()),
            allowed_target_template_id:AllowedTargetTemplatePatch::Unchanged,role:None,definition:None,required:None,
        });
        assert!(repository.get_workspace_state().unwrap().derived_relationships.iter().all(|edge|edge.field_id.as_deref()!=Some(occurred.as_str())));
    }

    #[test]
    fn location_fields_build_and_reuse_country_region_city_address_chain(){
        let mut repository=Repository::open_in_memory().unwrap();
        let legacy_location=template(&mut repository,"Legacy Location",None);
        let user_utah=instance(&mut repository,&legacy_location,"Utah");
        let movement=template(&mut repository,"Located Movement",None);
        let place=field(&mut repository,"Starting Location","location",false);
        commit(&mut repository,Operation::AddTemplateField{
            template_id:movement.clone(),field_id:place.clone(),position:None,
        });
        let first=instance(&mut repository,&movement,"Located Movement One");
        let second=instance(&mut repository,&movement,"Located Movement Two");
        let value=json!({
            "label":"Dwight D. Eisenhower Highway, Summit County, Utah",
            "addressLine":"Dwight D. Eisenhower Highway","city":"Coalville","region":"Utah",
            "postalCode":"84017","country":"United States","countryCode":"US"
        });
        commit(&mut repository,Operation::SetInstanceValue{instance_id:first,field_id:place.clone(),value:value.clone()});
        commit(&mut repository,Operation::SetInstanceValue{instance_id:second,field_id:place.clone(),value});
        let state=repository.get_workspace_state().unwrap();
        assert_eq!(state.summary.intrinsic_instances,4);
        for key in ["location.country","location.region","location.city","location.address"]{
            let template_id=intrinsic_template_id(&state,key);
            assert_eq!(state.instances.iter().filter(|item|item.template_id==template_id).count(),1);
        }
        assert!(state.instances.iter().any(|item|item.canonical_key.is_some()&&item.name=="Utah"));
        assert!(state.instances.iter().any(|item|item.id==user_utah&&item.canonical_key.is_none()&&item.name=="Utah"));
        assert_eq!(state.derived_relationships.iter().filter(|edge|edge.field_id.as_deref()==Some(place.as_str())).count(),2);
        assert_eq!(state.derived_relationships.iter().filter(|edge|edge.field_id.is_none()&&edge.relation_kind=="location").count(),3);
    }

    #[test]
    fn intrinsic_templates_and_instances_reject_ordinary_mutation(){
        let mut repository=Repository::open_in_memory().unwrap();
        let year_template=intrinsic_template_id(&repository.get_workspace_state().unwrap(),"temporal.year");
        let revision=repository.get_workspace_state().unwrap().workspace.revision;
        let create_error=repository.commit_operation(Operation::CreateInstance{
            template_id:year_template.clone(),name:"Manual Year".to_string(),notes:String::new(),
        },revision).unwrap_err();
        assert!(create_error.to_string().contains("Intrinsic Templates"));
        let source_template=template(&mut repository,"Mutation Source",None);
        let temporal=field(&mut repository,"Mutation Date","temporal",false);
        commit(&mut repository,Operation::AddTemplateField{template_id:source_template.clone(),field_id:temporal.clone(),position:None});
        let source=instance(&mut repository,&source_template,"Mutation Source One");
        let result=commit(&mut repository,Operation::SetInstanceValue{
            instance_id:source,field_id:temporal,value:json!("2026-08-25"),
        });
        let year=result.state.instances.iter().find(|item|item.canonical_key.as_deref()==Some("2026")).unwrap().id.clone();
        let error=repository.preview_operation(&Operation::DeleteInstance{instance_id:year}).unwrap_err();
        assert!(error.to_string().contains("Intrinsic Instances"));
        let error=repository.preview_operation(&Operation::DeleteTemplate{template_id:year_template}).unwrap_err();
        assert!(error.to_string().contains("Intrinsic Templates"));
    }

    #[test]
    fn temporal_objects_feed_function_field_date_calculations(){
        let mut repository=Repository::open_in_memory().unwrap();
        let template_id=template(&mut repository,"Intrinsic Timed Session",None);
        let start=field(&mut repository,"Intrinsic Session Start","temporal",false);
        let end=field(&mut repository,"Intrinsic Session End","temporal",false);
        commit(&mut repository,Operation::AddTemplateField{template_id:template_id.clone(),field_id:start.clone(),position:None});
        commit(&mut repository,Operation::AddTemplateField{template_id:template_id.clone(),field_id:end.clone(),position:None});
        let duration=function_field(
            &mut repository,"Intrinsic Session Duration","duration",
            call_formula("duration_between",vec![field_expression(&start),field_expression(&end)]),
            Some(template_id.clone()),
        );
        let record=instance(&mut repository,&template_id,"Intrinsic Morning Session");
        commit(&mut repository,Operation::SetInstanceValue{
            instance_id:record.clone(),field_id:start,value:json!({"value":"2026-08-25T08:00:00","precision":"datetime"}),
        });
        let result=commit(&mut repository,Operation::SetInstanceValue{
            instance_id:record.clone(),field_id:end,value:json!({"value":"2026-08-25T09:30:00","precision":"datetime"}),
        });
        let value=result.state.instances.iter().find(|item|item.id==record).unwrap().values.iter()
            .find(|item|item.field_id==duration).unwrap();
        assert_eq!(value.value,json!(5_400_000.0));
    }

    #[test]
    fn camel_case_frontend_operations_deserialise(){
        let create:Operation=serde_json::from_value(json!({
            "kind":"createField","name":"Related Records","fieldType":"linkList","role":"ordinary","definition":"Links records.",
            "allowedTargetTemplateId":"template_target","required":true,"templateId":"template_123","position":2
        })).unwrap();
        match create{Operation::CreateField{field_type,allowed_target_template_id,template_id,position,..}=>{
            assert_eq!(field_type,"linkList");assert_eq!(allowed_target_template_id.as_deref(),Some("template_target"));
            assert_eq!(template_id.as_deref(),Some("template_123"));assert_eq!(position,Some(2));},_=>panic!()}
        let update_field:Operation=serde_json::from_value(json!({
            "kind":"updateField","fieldId":"field_1","allowedTargetTemplateId":null
        })).unwrap();
        assert!(matches!(update_field,Operation::UpdateField{
            allowed_target_template_id:AllowedTargetTemplatePatch::Clear,..
        }));
        let update:Operation=serde_json::from_value(json!({
            "kind":"updateTemplate","templateId":"template_1","parentTemplateId":null,"namingConvention":"generated"
        })).unwrap();
        match update{Operation::UpdateTemplate{template_id,parent_template_id,..}=>{
            assert_eq!(template_id,"template_1");assert!(matches!(parent_template_id,ParentPatch::Clear));},_=>panic!()}
        let empty_parent:Operation=serde_json::from_value(json!({
            "kind":"updateTemplate","templateId":"template_1","parentTemplateId":""
        })).unwrap();
        assert!(matches!(empty_parent,Operation::UpdateTemplate{parent_template_id:ParentPatch::Clear,..}));
        let instance:Operation=serde_json::from_value(json!({"kind":"updateInstance","instanceId":"instance_1","templateId":"template_2"})).unwrap();
        assert!(matches!(instance,Operation::UpdateInstance{template_id:Some(_),..}));
        let move_introduction:Operation=serde_json::from_value(json!({
            "kind":"moveFieldIntroduction","fieldId":"field_1","fromTemplateId":"template_1",
            "toTemplateId":"template_2","position":3
        })).unwrap();
        assert!(matches!(move_introduction,Operation::MoveFieldIntroduction{
            field_id,from_template_id,to_template_id,position:Some(3)
        } if field_id=="field_1"&&from_template_id=="template_1"&&to_template_id=="template_2"));
    }

    #[test]
    fn schema_two_migration_adds_a_nullable_link_target_contract_without_rewriting_fields(){
        let mut connection=Connection::open_in_memory().unwrap();
        connection.execute_batch(
            "PRAGMA foreign_keys=ON;
             CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY,name TEXT NOT NULL UNIQUE,applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
             INSERT INTO schema_migrations(version,name) VALUES(1,'canonical-workspace'),(2,'workspace-indexes');
             CREATE TABLE templates(
               id TEXT PRIMARY KEY,
               name TEXT NOT NULL COLLATE NOCASE UNIQUE,
               definition TEXT NOT NULL DEFAULT '',
               parent_template_id TEXT REFERENCES templates(id) ON DELETE RESTRICT,
               naming_convention TEXT CHECK (naming_convention IN ('Unique','Generated')),
               version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
               created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
               updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
               CHECK (parent_template_id IS NULL OR parent_template_id <> id),
               CHECK ((parent_template_id IS NULL AND naming_convention IS NOT NULL) OR
                      (parent_template_id IS NOT NULL AND naming_convention IS NULL))
             );
             CREATE TABLE fields(
               id TEXT PRIMARY KEY,
               name TEXT NOT NULL COLLATE NOCASE UNIQUE,
               field_type TEXT NOT NULL,
               role TEXT NOT NULL DEFAULT 'Ordinary Field',
               definition TEXT NOT NULL DEFAULT '',
               required INTEGER NOT NULL DEFAULT 0,
               created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
               updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
             );
             CREATE TABLE instances(
               id TEXT PRIMARY KEY,
               name TEXT NOT NULL COLLATE NOCASE UNIQUE,
               template_id TEXT NOT NULL REFERENCES templates(id) ON DELETE RESTRICT,
               notes TEXT NOT NULL DEFAULT '',
               completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0,1)),
               created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
               updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
             );
             CREATE TABLE instance_values(
               instance_id TEXT NOT NULL,
               field_id TEXT NOT NULL,
               value_json TEXT NOT NULL,
               PRIMARY KEY(instance_id,field_id)
             );
             CREATE TABLE instance_links(
               instance_id TEXT NOT NULL,
               field_id TEXT NOT NULL,
               ordinal INTEGER NOT NULL,
               target_instance_id TEXT NOT NULL,
               PRIMARY KEY(instance_id,field_id,ordinal)
             );
             INSERT INTO templates(id,name,naming_convention)
             VALUES('template_target','Target','Unique');
             INSERT INTO fields(id,name,field_type) VALUES('field_legacy','Legacy Link','link');"
        ).unwrap();
        apply_migrations(&mut connection).unwrap();
        let (version,target):(i64,Option<String>)=(
            connection.query_row("SELECT MAX(version) FROM schema_migrations",[],|row|row.get(0)).unwrap(),
            connection.query_row("SELECT allowed_target_template_id FROM fields WHERE id='field_legacy'",[],|row|row.get(0)).unwrap(),
        );
        assert_eq!(version,CURRENT_SCHEMA_VERSION);
        assert_eq!(target,None);
        let attachment_table:i64=connection.query_row(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='attachments'",
            [],|row|row.get(0)
        ).unwrap();
        assert_eq!(attachment_table,1);
        let inbox_table:i64=connection.query_row(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='inbox_files'",
            [],|row|row.get(0)
        ).unwrap();
        let immutable_owner_trigger:i64=connection.query_row(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='trigger' AND name='attachments_owner_immutable'",
            [],|row|row.get(0)
        ).unwrap();
        assert_eq!((inbox_table,immutable_owner_trigger),(1,1));
    }

    #[test]
    fn current_schema_preserves_owned_attachments_and_has_an_empty_inbox(){
        let mut repository=Repository::open_in_memory().unwrap();
        let template=template(&mut repository,"Migrated Owner",None);
        let owner=instance(&mut repository,&template,"Migrated Instance");
        let insert=AttachmentInsert{
            id:format!("attachment_{}","6".repeat(32)),original_name:"retained.pdf".to_string(),
            stored_name:format!("attachment_{}.pdf","6".repeat(32)),mime_type:"application/pdf".to_string(),
            size_bytes:8,checksum_sha256:"7".repeat(64),
        };
        let revision=repository.get_workspace_state().unwrap().workspace.revision;
        repository.insert_attachments(&owner,std::slice::from_ref(&insert),revision).unwrap();
        let state=repository.get_workspace_state().unwrap();
        assert_eq!(state.attachments.len(),1);
        assert_eq!(state.attachments[0].id,insert.id);
        assert_eq!(state.attachments[0].instance_id,owner);
        assert!(state.inbox_files.is_empty());
        assert_eq!(repository.connection.query_row(
            "SELECT MAX(version) FROM schema_migrations",[],|row|row.get::<_,i64>(0)
        ).unwrap(),CURRENT_SCHEMA_VERSION);
        assert!(repository.integrity_audit().unwrap().valid);
    }

    #[test]
    fn function_fields_derive_duration_govern_completion_and_reject_stored_writes(){
        let mut repository=Repository::open_in_memory().unwrap();
        let template_id=template(&mut repository,"Timed Session",None);
        let start=field(&mut repository,"Session Start","datetime",false);
        let end=field(&mut repository,"Session End","datetime",false);
        commit(&mut repository,Operation::AddTemplateField{
            template_id:template_id.clone(),field_id:start.clone(),position:None,
        });
        commit(&mut repository,Operation::AddTemplateField{
            template_id:template_id.clone(),field_id:end.clone(),position:None,
        });
        let duration=function_field(
            &mut repository,"Session Duration","duration",
            call_formula("duration_between",vec![field_expression(&start),field_expression(&end)]),
            Some(template_id.clone()),
        );
        let instance_id=instance(&mut repository,&template_id,"Morning Session");
        assert!(!repository.get_workspace_state().unwrap().instances[0].completed);
        commit(&mut repository,Operation::SetInstanceValue{
            instance_id:instance_id.clone(),field_id:start,value:json!("2026-08-24T08:00:00"),
        });
        assert!(!repository.get_workspace_state().unwrap().instances[0].completed);
        let result=commit(&mut repository,Operation::SetInstanceValue{
            instance_id:instance_id.clone(),field_id:end,value:json!("2026-08-24T09:30:00"),
        });
        let record=result.state.instances.iter().find(|item|item.id==instance_id).unwrap();
        let derived=record.values.iter().find(|item|item.field_id==duration).unwrap();
        assert_eq!(derived.value,json!(5_400_000.0));
        assert!(derived.derived&&derived.error.is_none()&&record.completed);

        let set_error=repository.preview_operation(&Operation::SetInstanceValue{
            instance_id:instance_id.clone(),field_id:duration.clone(),value:json!(1),
        }).unwrap_err();
        assert!(set_error.to_string().contains("calculated"));
        let clear_error=repository.preview_operation(&Operation::ClearInstanceValue{
            instance_id:instance_id.clone(),field_id:duration.clone(),
        }).unwrap_err();
        assert!(clear_error.to_string().contains("calculated"));
        let trigger_error=repository.connection.execute(
            "INSERT INTO instance_values(instance_id,field_id,value_json) VALUES(?1,?2,'1')",
            params![instance_id,duration],
        ).unwrap_err();
        assert!(trigger_error.to_string().contains("derived"));
        assert!(repository.integrity_audit().unwrap().valid);
    }

    #[test]
    fn function_cycles_and_template_contract_breaks_are_blocked_before_commit(){
        let mut repository=Repository::open_in_memory().unwrap();
        let template_id=template(&mut repository,"Calculated Numbers",None);
        let input=field(&mut repository,"Calculation Input","number",false);
        let unattached=field(&mut repository,"Unavailable Input","number",false);
        commit(&mut repository,Operation::AddTemplateField{
            template_id:template_id.clone(),field_id:input.clone(),position:None,
        });
        let invalid=Operation::CreateFunctionField{
            name:"Unavailable Result".to_string(),result_type:"number".to_string(),
            formula:call_formula("add",vec![field_expression(&unattached),literal_expression(json!(1))]),
            role:"ordinary".to_string(),definition:String::new(),required:false,
            template_id:Some(template_id.clone()),position:None,
        };
        assert!(repository.preview_operation(&invalid).unwrap_err().to_string().contains("not available"));

        let one=function_field(
            &mut repository,"Calculated One","number",
            call_formula("add",vec![field_expression(&input),literal_expression(json!(1))]),
            Some(template_id.clone()),
        );
        let two=function_field(
            &mut repository,"Calculated Two","number",
            call_formula("multiply",vec![field_expression(&one),literal_expression(json!(2))]),
            Some(template_id.clone()),
        );
        let cycle=Operation::UpdateFunctionField{
            field_id:one.clone(),name:None,result_type:"number".to_string(),
            formula:call_formula("add",vec![field_expression(&two),literal_expression(json!(1))]),
            role:None,definition:None,required:None,
        };
        assert!(repository.preview_operation(&cycle).unwrap_err().to_string().contains("circular"));
        let removal=repository.preview_operation(&Operation::RemoveTemplateField{
            template_id:template_id.clone(),field_id:input,
        }).unwrap();
        assert!(!removal.allowed);
        assert!(removal.blockers.iter().any(|message|message.contains("required dependency")));
        assert!(repository.preview_operation(&update_field_name(&one,"Not Allowed")).unwrap_err()
            .to_string().contains("dedicated Function Field"));
        assert!(repository.integrity_audit().unwrap().valid);
    }

    #[test]
    fn analyses_support_preview_create_update_delete_and_protect_dependencies(){
        let mut repository=Repository::open_in_memory().unwrap();
        let template_id=template(&mut repository,"Analysed Trips",None);
        let distance=field(&mut repository,"Trip Distance","number",false);
        commit(&mut repository,Operation::AddTemplateField{
            template_id:template_id.clone(),field_id:distance.clone(),position:None,
        });
        let definition=json!({
            "version":1,"filters":[],"groupBy":null,
            "measures":[
                {"id":"distance","label":"Distance","operation":"sum","fieldId":distance.clone()},
                {"id":"records","label":"Records","operation":"count","fieldId":""}
            ],
            "visualization":{"type":"bar","measureId":"distance"}
        });
        let create=Operation::CreateAnalysis{
            name:"Trip Totals".to_string(),description:"Distance across trips".to_string(),
            source_template_id:template_id.clone(),definition:definition.clone(),
        };
        let preview=repository.preview_operation(&create).unwrap();
        assert!(preview.allowed);assert_eq!(preview.counts.analyses,1);
        let created=commit(&mut repository,create);
        let analysis=created.state.analyses.iter().find(|item|item.name=="Trip Totals").unwrap();
        let analysis_id=analysis.id.clone();
        assert_eq!(analysis.definition,definition);
        let template_delete=repository.preview_operation(&Operation::DeleteTemplate{
            template_id:template_id.clone(),
        }).unwrap();
        assert!(!template_delete.allowed&&template_delete.counts.analyses==1);
        let field_delete=repository.preview_operation(&Operation::DeleteField{
            field_id:distance.clone(),
        }).unwrap();
        assert!(!field_delete.allowed&&field_delete.counts.analyses==1);

        let count_definition=json!({
            "version":1,"filters":[],"groupBy":null,
            "measures":[{"id":"records","label":"Records","operation":"count","fieldId":""}],
            "visualization":{"type":"none","measureId":"records"}
        });
        let updated=commit(&mut repository,Operation::UpdateAnalysis{
            analysis_id:analysis_id.clone(),name:Some("Trip Count".to_string()),
            description:Some("Count of trips".to_string()),source_template_id:None,
            definition:Some(count_definition.clone()),
        });
        let analysis=updated.state.analyses.iter().find(|item|item.id==analysis_id).unwrap();
        assert_eq!(analysis.name,"Trip Count");assert_eq!(analysis.definition,count_definition);
        let deleted=commit(&mut repository,Operation::DeleteAnalysis{analysis_id:analysis_id.clone()});
        assert!(deleted.state.analyses.is_empty());assert_eq!(deleted.state.summary.analyses,0);
        let operations=deleted.state.audit_entries.iter().map(|entry|entry.operation.as_str()).collect::<Vec<_>>();
        assert!(operations.contains(&"createAnalysis")&&operations.contains(&"updateAnalysis")&&operations.contains(&"deleteAnalysis"));
        assert!(repository.integrity_audit().unwrap().valid);
    }

    #[test]
    fn new_and_edited_link_fields_require_exactly_one_allowed_target_template(){
        let mut repository=Repository::open_in_memory().unwrap();
        let source_template=template(&mut repository,"Source Template",None);
        let target_template=template(&mut repository,"Target Template",None);
        let missing=Operation::CreateField{
            name:"Unconfigured Link".to_string(),field_type:"link".to_string(),allowed_target_template_id:None,
            role:"ordinary".to_string(),definition:String::new(),required:false,template_id:None,position:None,
        };
        assert!(repository.preview_operation(&missing).unwrap_err().to_string().contains("exactly one"));
        let invalid_non_link=Operation::CreateField{
            name:"Invalid Text".to_string(),field_type:"text".to_string(),
            allowed_target_template_id:Some(target_template.clone()),role:"ordinary".to_string(),definition:String::new(),
            required:false,template_id:None,position:None,
        };
        assert!(repository.preview_operation(&invalid_non_link).unwrap_err().to_string().contains("Only Link"));
        let link=link_field(&mut repository,"Configured Link","link",&target_template);
        let state=repository.get_workspace_state().unwrap();
        assert_eq!(state.fields.iter().find(|field|field.id==link).unwrap().allowed_target_template_id.as_deref(),Some(target_template.as_str()));

        let text=field(&mut repository,"Convertible","text",false);
        let incomplete=Operation::UpdateField{field_id:text.clone(),name:None,field_type:Some("linkList".to_string()),
            allowed_target_template_id:AllowedTargetTemplatePatch::Unchanged,role:None,definition:None,required:None};
        assert!(repository.preview_operation(&incomplete).unwrap_err().to_string().contains("exactly one"));
        let configured=Operation::UpdateField{field_id:text.clone(),name:None,field_type:Some("linkList".to_string()),
            allowed_target_template_id:AllowedTargetTemplatePatch::Set(target_template.clone()),role:None,definition:None,required:None};
        commit(&mut repository,configured);
        let field=repository.get_workspace_state().unwrap().fields.into_iter().find(|field|field.id==text).unwrap();
        assert_eq!(field.field_type,"linkList");assert_eq!(field.allowed_target_template_id,Some(target_template));
        assert!(!source_template.is_empty());
    }

    #[test]
    fn link_values_accept_the_allowed_template_and_every_descendant_but_reject_other_branches(){
        let mut repository=Repository::open_in_memory().unwrap();
        let source_template=template(&mut repository,"Source Records",None);
        let allowed=template(&mut repository,"Allowed Records",None);
        let allowed_child=template(&mut repository,"Allowed Child Records",Some(allowed.clone()));
        let unrelated=template(&mut repository,"Unrelated Records",None);
        let relation=link_field(&mut repository,"Related Records","linkList",&allowed);
        commit(&mut repository,Operation::AddTemplateField{template_id:source_template.clone(),field_id:relation.clone(),position:None});
        let source=instance(&mut repository,&source_template,"Source");
        let direct=instance(&mut repository,&allowed,"Direct Target");
        let descendant=instance(&mut repository,&allowed_child,"Descendant Target");
        let invalid=instance(&mut repository,&unrelated,"Invalid Target");
        commit(&mut repository,Operation::SetInstanceValue{instance_id:source.clone(),field_id:relation.clone(),value:json!([direct,descendant.clone()])});
        let revision=repository.get_workspace_state().unwrap().workspace.revision;
        let error=repository.commit_operation(
            Operation::SetInstanceValue{instance_id:source,field_id:relation,value:json!([descendant,invalid])},revision
        ).unwrap_err();
        assert!(error.to_string().contains("outside the allowed"));
        assert_eq!(repository.get_workspace_state().unwrap().workspace.revision,revision);
        assert!(repository.integrity_audit().unwrap().valid);
    }

    #[test]
    fn crud_persists_across_reopen(){
        let stamp=SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
        let path=std::env::temp_dir().join(format!("mks-v3-test-{stamp}.sqlite3"));
        let (template_id,field_id,instance_id);
        {let mut repository=Repository::open(path.clone()).unwrap();
            template_id=template(&mut repository,"Persistence Root",None);
            field_id=field(&mut repository,"Reference Code","text",false);
            commit(&mut repository,Operation::AddTemplateField{template_id:template_id.clone(),field_id:field_id.clone(),position:None});
            instance_id=instance(&mut repository,&template_id,"Persistent Record");
            commit(&mut repository,Operation::SetInstanceValue{instance_id:instance_id.clone(),field_id:field_id.clone(),value:json!("P-1")});
        }
        {let repository=Repository::open(path.clone()).unwrap();let state=repository.get_workspace_state().unwrap();
            assert_eq!((state.summary.templates,state.summary.fields,state.summary.instances),(1,1,1));
            assert_eq!(state.templates[0].id,template_id);assert_eq!(state.fields[0].id,field_id);assert_eq!(state.instances[0].id,instance_id);
            assert_eq!(state.instances[0].values[0].value,json!("P-1"));}
        let _=std::fs::remove_file(&path);let _=std::fs::remove_file(path.with_extension("sqlite3-wal"));let _=std::fs::remove_file(path.with_extension("sqlite3-shm"));
    }

    #[test]
    fn canonical_field_and_instance_renames_preserve_ids_membership_values_and_links(){
        let mut repository=Repository::open_in_memory().unwrap();
        let template_id=template(&mut repository,"Canonical Root",None);
        let unit=field(&mut repository,"Serial Label","text",false);
        let related=link_field(&mut repository,"Linked Record","link",&template_id);
        commit(&mut repository,Operation::AddTemplateField{template_id:template_id.clone(),field_id:unit.clone(),position:None});
        commit(&mut repository,Operation::AddTemplateField{template_id:template_id.clone(),field_id:related.clone(),position:None});
        let source=instance(&mut repository,&template_id,"Record 69");let target=instance(&mut repository,&template_id,"Record 70");
        commit(&mut repository,Operation::SetInstanceValue{instance_id:source.clone(),field_id:unit.clone(),value:json!("69")});
        commit(&mut repository,Operation::SetInstanceValue{instance_id:source.clone(),field_id:related.clone(),value:json!(target.clone())});
        let version_before=repository.get_workspace_state().unwrap().templates[0].version;
        commit(&mut repository,update_field_name(&unit,"Canonical Serial Label"));
        commit(&mut repository,Operation::UpdateInstance{instance_id:target.clone(),name:Some("Renamed Record".to_string()),notes:None,completed:None,template_id:None});
        let state=repository.get_workspace_state().unwrap();
        assert_eq!(state.fields.iter().find(|item|item.id==unit).unwrap().name,"Canonical Serial Label");
        assert_eq!(state.templates[0].version,version_before+1);
        assert!(state.templates[0].effective_field_ids.contains(&unit));
        let source_record=state.instances.iter().find(|item|item.id==source).unwrap();
        assert_eq!(source_record.values.iter().find(|value|value.field_id==unit).unwrap().value,json!("69"));
        assert_eq!(source_record.values.iter().find(|value|value.field_id==related).unwrap().value,json!(target));
    }

    #[test]
    fn inheritance_is_live_ordered_and_visible_to_descendant_instances(){
        let mut repository=Repository::open_in_memory().unwrap();
        let parent=template(&mut repository,"Ancestor Root",None);let child=template(&mut repository,"Descendant Root",Some(parent.clone()));
        let make=field(&mut repository,"Parent Value","text",false);let vin=field(&mut repository,"Child Value","text",false);
        commit(&mut repository,Operation::AddTemplateField{template_id:parent,field_id:make.clone(),position:None});
        commit(&mut repository,Operation::AddTemplateField{template_id:child.clone(),field_id:vin.clone(),position:None});
        let child_record=instance(&mut repository,&child,"Child Record");
        commit(&mut repository,Operation::SetInstanceValue{instance_id:child_record,field_id:make.clone(),value:json!("Example")});
        let state=repository.get_workspace_state().unwrap();let child=state.templates.iter().find(|item|item.id==child).unwrap();
        assert_eq!(child.effective_field_ids,vec![make,vin]);
    }

    #[test]
    fn moving_a_field_introduction_preserves_covered_values_and_reports_the_exact_payload(){
        let mut repository=Repository::open_in_memory().unwrap();
        let root=template(&mut repository,"Move Root",None);
        let child=template(&mut repository,"Move Child",Some(root.clone()));
        let other_root=template(&mut repository,"Move Other Root",None);
        let field=field(&mut repository,"Movable Value","text",false);
        commit(&mut repository,Operation::AddTemplateField{template_id:root.clone(),field_id:field.clone(),position:None});
        commit(&mut repository,Operation::AddTemplateField{template_id:other_root.clone(),field_id:field.clone(),position:None});
        let record=instance(&mut repository,&child,"Covered Record");
        let other_record=instance(&mut repository,&other_root,"Covered By Surviving Introduction");
        commit(&mut repository,Operation::SetInstanceValue{instance_id:record.clone(),field_id:field.clone(),value:json!("preserve me")});
        commit(&mut repository,Operation::SetInstanceValue{instance_id:other_record.clone(),field_id:field.clone(),value:json!("also preserve me")});
        let operation=Operation::MoveFieldIntroduction{
            field_id:field.clone(),from_template_id:root.clone(),to_template_id:child.clone(),position:Some(0),
        };
        let preview=repository.preview_operation(&operation).unwrap();
        assert!(preview.allowed);assert_eq!(preview.counts.values,0);
        let result=commit(&mut repository,operation);
        let root_record=result.state.templates.iter().find(|template|template.id==root).unwrap();
        let child_record=result.state.templates.iter().find(|template|template.id==child).unwrap();
        assert!(!root_record.direct_field_ids.contains(&field));
        assert_eq!(child_record.direct_field_ids.first(),Some(&field));
        let value=result.state.instances.iter().find(|instance|instance.id==record).unwrap()
            .values.iter().find(|value|value.field_id==field).unwrap();
        assert_eq!(value.value,json!("preserve me"));
        let other_value=result.state.instances.iter().find(|instance|instance.id==other_record).unwrap()
            .values.iter().find(|value|value.field_id==field).unwrap();
        assert_eq!(other_value.value,json!("also preserve me"));
        let audit=result.state.audit_entries.iter().find(|entry|entry.operation=="moveFieldIntroduction").unwrap();
        assert_eq!(audit.payload,json!({
            "fieldId":field,"fromTemplateId":root,"toTemplateId":child,"position":0
        }));
    }

    #[test]
    fn moving_a_field_introduction_blocks_any_populated_instance_that_would_lose_coverage(){
        let mut repository=Repository::open_in_memory().unwrap();
        let root=template(&mut repository,"Coverage Root",None);
        let retained_branch=template(&mut repository,"Retained Branch",Some(root.clone()));
        let losing_branch=template(&mut repository,"Losing Branch",Some(root.clone()));
        let field=field(&mut repository,"Covered Value","text",false);
        commit(&mut repository,Operation::AddTemplateField{template_id:root.clone(),field_id:field.clone(),position:None});
        let losing_record=instance(&mut repository,&losing_branch,"Losing Record");
        commit(&mut repository,Operation::SetInstanceValue{
            instance_id:losing_record.clone(),field_id:field.clone(),value:json!("must survive")
        });
        let operation=Operation::MoveFieldIntroduction{
            field_id:field.clone(),from_template_id:root.clone(),to_template_id:retained_branch,position:None,
        };
        let preview=repository.preview_operation(&operation).unwrap();
        assert!(!preview.allowed);assert_eq!(preview.counts.instances,1);assert_eq!(preview.counts.values,1);
        assert!(preview.affected.iter().any(|entity|entity.id==losing_record));
        let revision=repository.get_workspace_state().unwrap().workspace.revision;
        assert!(repository.commit_operation(operation,revision).is_err());
        let state=repository.get_workspace_state().unwrap();
        assert!(state.templates.iter().find(|template|template.id==root).unwrap().direct_field_ids.contains(&field));
    }

    #[test]
    fn moving_a_field_introduction_rejects_redundant_destination_inheritance_in_either_direction(){
        let mut repository=Repository::open_in_memory().unwrap();
        let source=template(&mut repository,"Introduction Source",None);
        let other_root=template(&mut repository,"Other Introduction Root",None);
        let other_child=template(&mut repository,"Other Introduction Child",Some(other_root.clone()));
        let first_field=field(&mut repository,"Multi Introduction","text",false);
        commit(&mut repository,Operation::AddTemplateField{template_id:source.clone(),field_id:first_field.clone(),position:None});
        commit(&mut repository,Operation::AddTemplateField{template_id:other_root.clone(),field_id:first_field.clone(),position:None});
        let inherited=repository.preview_operation(&Operation::MoveFieldIntroduction{
            field_id:first_field,from_template_id:source.clone(),to_template_id:other_child,position:None,
        }).unwrap();
        assert!(!inherited.allowed);assert!(inherited.blockers.iter().any(|message|message.contains("already inherits")));

        let third_root=template(&mut repository,"Third Root",None);
        let third_child=template(&mut repository,"Third Child",Some(third_root.clone()));
        let second_field=field(&mut repository,"Descendant Introduction","text",false);
        commit(&mut repository,Operation::AddTemplateField{template_id:source.clone(),field_id:second_field.clone(),position:None});
        commit(&mut repository,Operation::AddTemplateField{template_id:third_child,field_id:second_field.clone(),position:None});
        let descendant=repository.preview_operation(&Operation::MoveFieldIntroduction{
            field_id:second_field,from_template_id:source,to_template_id:third_root,position:None,
        }).unwrap();
        assert!(!descendant.allowed);assert!(descendant.blockers.iter().any(|message|message.contains("descendant Template")));
    }

    #[test]
    fn incoming_resolved_links_block_target_deletion(){
        let mut repository=Repository::open_in_memory().unwrap();let template=template(&mut repository,"Link Root",None);
        let relation=link_field(&mut repository,"Related","link",&template);
        commit(&mut repository,Operation::AddTemplateField{template_id:template.clone(),field_id:relation.clone(),position:None});
        let source=instance(&mut repository,&template,"Source");let target=instance(&mut repository,&template,"Target");
        commit(&mut repository,Operation::SetInstanceValue{instance_id:source,field_id:relation,value:json!(target.clone())});
        let preview=repository.preview_operation(&Operation::DeleteInstance{instance_id:target}).unwrap();
        assert!(!preview.allowed);assert_eq!(preview.counts.incoming_links,1);
    }

    #[test]
    fn migrated_unconfigured_links_are_preserved_but_cannot_accept_new_values_until_configured(){
        let mut repository=Repository::open_in_memory().unwrap();
        let source_template=template(&mut repository,"Legacy Sources",None);
        let target_template=template(&mut repository,"Legacy Targets",None);
        let field_id=generate_id(&repository.connection,"field").unwrap();
        repository.connection.execute(
            "INSERT INTO fields(id,name,field_type,role,definition,required) VALUES(?1,'Legacy Relationship','link','Ordinary Field','',0)",
            [&field_id],
        ).unwrap();
        repository.connection.execute(
            "INSERT INTO template_fields(template_id,field_id,position) VALUES(?1,?2,0)",
            params![source_template,field_id],
        ).unwrap();
        let source=instance(&mut repository,&source_template,"Legacy Source");
        let target=instance(&mut repository,&target_template,"Legacy Target");
        repository.connection.execute(
            "INSERT INTO instance_links(instance_id,field_id,ordinal,target_instance_id) VALUES(?1,?2,0,?3)",
            params![source,field_id,target],
        ).unwrap();
        // Direct fixture writes bypass the governed operation that maintains
        // derived completion. Real migrated repositories perform this
        // reconciliation during startup, so mirror that boundary here.
        recompute_instance_completion(&repository.connection,&source).unwrap();
        let state=repository.get_workspace_state().unwrap();
        let projected=state.fields.iter().find(|field|field.id==field_id).unwrap();
        assert_eq!(projected.allowed_target_template_id,None);
        assert_eq!(state.instances.iter().find(|record|record.id==source).unwrap().values[0].value,json!(target.clone()));
        assert!(repository.integrity_audit().unwrap().valid);

        let revision=state.workspace.revision;
        let error=repository.commit_operation(
            Operation::SetInstanceValue{instance_id:source.clone(),field_id:field_id.clone(),value:json!(target.clone())},revision
        ).unwrap_err();
        assert!(error.to_string().contains("not configured"));
        commit(&mut repository,Operation::UpdateField{field_id:field_id.clone(),name:None,field_type:None,
            allowed_target_template_id:AllowedTargetTemplatePatch::Set(target_template.clone()),role:None,definition:None,required:None});
        let configured=repository.get_workspace_state().unwrap().fields.into_iter().find(|field|field.id==field_id).unwrap();
        assert_eq!(configured.allowed_target_template_id,Some(target_template));
    }

    #[test]
    fn reclassification_and_reparenting_cannot_break_existing_link_target_contracts(){
        let mut repository=Repository::open_in_memory().unwrap();
        let source_template=template(&mut repository,"Constraint Sources",None);
        let allowed=template(&mut repository,"Constraint Targets",None);
        let allowed_child=template(&mut repository,"Constraint Target Child",Some(allowed.clone()));
        let unrelated=template(&mut repository,"Other Branch",None);
        let relation=link_field(&mut repository,"Constrained Target","link",&allowed);
        commit(&mut repository,Operation::AddTemplateField{template_id:source_template.clone(),field_id:relation.clone(),position:None});
        let source=instance(&mut repository,&source_template,"Constraint Source");
        let target=instance(&mut repository,&allowed_child,"Constraint Target");
        commit(&mut repository,Operation::SetInstanceValue{instance_id:source,field_id:relation,value:json!(target.clone())});

        let reclassify=repository.preview_operation(&Operation::ReclassifyInstance{
            instance_id:target.clone(),template_id:unrelated.clone()
        }).unwrap_err();
        assert!(reclassify.to_string().contains("incoming Field"));
        let reparent=repository.preview_operation(&Operation::SetTemplateParent{
            template_id:allowed_child,parent_template_id:Some(unrelated)
        }).unwrap_err();
        assert!(reparent.to_string().contains("outside the allowed target lineage"));
        assert!(repository.integrity_audit().unwrap().valid);
    }

    #[test]
    fn integrity_audit_detects_a_stored_link_outside_its_configured_target_lineage(){
        let mut repository=Repository::open_in_memory().unwrap();
        let source_template=template(&mut repository,"Audit Sources",None);
        let allowed=template(&mut repository,"Audit Allowed",None);
        let unrelated=template(&mut repository,"Audit Unrelated",None);
        let relation=link_field(&mut repository,"Audited Relationship","link",&allowed);
        commit(&mut repository,Operation::AddTemplateField{template_id:source_template.clone(),field_id:relation.clone(),position:None});
        let source=instance(&mut repository,&source_template,"Audit Source");
        let target=instance(&mut repository,&allowed,"Audit Target");
        commit(&mut repository,Operation::SetInstanceValue{instance_id:source,field_id:relation,value:json!(target.clone())});
        repository.connection.execute(
            "UPDATE instances SET template_id=?1 WHERE id=?2",
            params![unrelated,target],
        ).unwrap();
        let audit=repository.integrity_audit().unwrap();
        assert!(!audit.valid);
        let target_check=audit.checks.iter().find(|check|check.name=="Link Field target contracts").unwrap();
        assert!(!target_check.valid);assert!(target_check.detail.contains("1 linked value"));
    }

    #[test]
    fn template_deletion_and_cycles_are_blocked_without_revision_or_audit_changes(){
        let mut repository=Repository::open_in_memory().unwrap();let parent=template(&mut repository,"Parent Template",None);
        let child=template(&mut repository,"Child Template",Some(parent.clone()));
        assert!(!repository.preview_operation(&Operation::DeleteTemplate{template_id:parent.clone()}).unwrap().allowed);
        let revision=repository.get_workspace_state().unwrap().workspace.revision;let audits=repository.get_workspace_state().unwrap().audit_entries.len();
        let cycle=Operation::SetTemplateParent{template_id:parent,parent_template_id:Some(child)};
        assert!(repository.commit_operation(cycle,revision).is_err());
        let state=repository.get_workspace_state().unwrap();assert_eq!(state.workspace.revision,revision);assert_eq!(state.audit_entries.len(),audits);
    }

    #[test]
    fn duplicate_names_and_stale_revisions_roll_back_atomically(){
        let mut repository=Repository::open_in_memory().unwrap();template(&mut repository,"Only Template",None);
        let revision=repository.get_workspace_state().unwrap().workspace.revision;
        let duplicate=Operation::CreateTemplate{name:"only template".to_string(),definition:String::new(),parent_template_id:None,naming_convention:"unique".to_string()};
        assert!(repository.commit_operation(duplicate,revision).is_err());
        let stale=Operation::RenameWorkspace{name:"New Name".to_string()};assert!(repository.commit_operation(stale,0).is_err());
        let state=repository.get_workspace_state().unwrap();assert_eq!(state.summary.templates,1);assert_eq!(state.workspace.revision,revision);
    }

    #[test]
    fn destructive_type_change_is_previewed_and_committed_atomically(){
        let mut repository=Repository::open_in_memory().unwrap();let template=template(&mut repository,"Record Template",None);
        let field=field(&mut repository,"Identifier","text",false);
        commit(&mut repository,Operation::AddTemplateField{template_id:template.clone(),field_id:field.clone(),position:None});
        let instance=instance(&mut repository,&template,"Record A");
        commit(&mut repository,Operation::SetInstanceValue{instance_id:instance,field_id:field.clone(),value:json!("A-1")});
        let operation=Operation::UpdateField{field_id:field,name:None,field_type:Some("number".to_string()),
            allowed_target_template_id:AllowedTargetTemplatePatch::Unchanged,role:None,definition:None,required:None};
        let preview=repository.preview_operation(&operation).unwrap();assert!(preview.destructive);assert_eq!(preview.counts.values,1);
        assert!(commit(&mut repository,operation).state.instances[0].values.is_empty());
    }

    #[test]
    fn final_membership_removal_prunes_a_genuinely_unused_field(){
        let mut repository=Repository::open_in_memory().unwrap();let template=template(&mut repository,"Record Template",None);
        let field=field(&mut repository,"Ephemeral Field","text",false);
        commit(&mut repository,Operation::AddTemplateField{template_id:template.clone(),field_id:field.clone(),position:None});
        let operation=Operation::RemoveTemplateField{template_id:template,field_id:field.clone()};
        let preview=repository.preview_operation(&operation).unwrap();
        assert!(preview.destructive);assert_eq!(preview.counts.fields,1);
        assert!(preview.warnings.iter().any(|warning|warning.contains("final Template membership")));
        let result=commit(&mut repository,operation);
        assert!(result.state.fields.iter().all(|item|item.id!=field));
        assert!(result.state.audit_entries.iter().any(|entry|entry.operation=="pruneUnusedField"));
    }

    #[test]
    fn template_delete_preview_discloses_automatic_last_use_field_pruning(){
        let mut repository=Repository::open_in_memory().unwrap();let template=template(&mut repository,"Disposable Root",None);
        let field=field(&mut repository,"Disposable Field","text",false);
        commit(&mut repository,Operation::AddTemplateField{template_id:template.clone(),field_id:field.clone(),position:None});
        let operation=Operation::DeleteTemplate{template_id:template};
        let preview=repository.preview_operation(&operation).unwrap();
        assert!(preview.allowed&&preview.destructive);assert_eq!(preview.counts.fields,1);
        assert!(preview.warnings.iter().any(|warning|warning.contains("last-use Field")));
        assert!(!preview.summary.contains("remain"));
        let result=commit(&mut repository,operation);
        assert!(result.state.fields.iter().all(|item|item.id!=field));
    }

    #[test]
    fn reparent_preview_and_commit_recompute_every_instance_in_the_moved_subtree(){
        let mut repository=Repository::open_in_memory().unwrap();
        let old_parent=template(&mut repository,"Old Parent",None);let new_parent=template(&mut repository,"New Parent",None);
        let moved=template(&mut repository,"Moved Root",Some(old_parent));let child=template(&mut repository,"Moved Child",Some(moved.clone()));
        let existing=field(&mut repository,"Existing Value","text",false);
        let required=field(&mut repository,"New Required Value","text",true);
        commit(&mut repository,Operation::AddTemplateField{template_id:moved.clone(),field_id:existing.clone(),position:None});
        commit(&mut repository,Operation::AddTemplateField{template_id:new_parent.clone(),field_id:required,position:None});
        let first=instance(&mut repository,&moved,"Moved Record One");let second=instance(&mut repository,&child,"Moved Record Two");
        commit(&mut repository,Operation::SetInstanceValue{instance_id:first.clone(),field_id:existing.clone(),value:json!("one")});
        commit(&mut repository,Operation::SetInstanceValue{instance_id:second.clone(),field_id:existing,value:json!("two")});
        assert!(repository.get_workspace_state().unwrap().instances.iter()
            .filter(|item|item.id==first||item.id==second).all(|item|item.completed));
        let operation=Operation::UpdateTemplate{template_id:moved,name:None,definition:None,naming_convention:None,
            parent_template_id:ParentPatch::Set(new_parent)};
        let preview=repository.preview_operation(&operation).unwrap();
        assert_eq!(preview.counts.instances,2);assert!(preview.destructive);
        assert!(preview.warnings.iter().any(|warning|warning.contains("2 Instance(s)")&&warning.contains("recomputed")));
        let result=commit(&mut repository,operation);
        assert!(result.state.instances.iter().filter(|item|item.id==first||item.id==second).all(|item|!item.completed));
        assert!(repository.integrity_audit().unwrap().valid);
    }

    #[test]
    fn reparent_validation_checks_duplicate_declarations_in_the_entire_moved_subtree(){
        let mut repository=Repository::open_in_memory().unwrap();
        let old_parent=template(&mut repository,"Original Parent",None);let new_parent=template(&mut repository,"Proposed Parent",None);
        let moved=template(&mut repository,"Moved Branch",Some(old_parent));
        let descendant=template(&mut repository,"Deep Descendant",Some(moved.clone()));
        let shared=field(&mut repository,"Shared Definition","text",false);
        commit(&mut repository,Operation::AddTemplateField{template_id:new_parent.clone(),field_id:shared.clone(),position:None});
        commit(&mut repository,Operation::AddTemplateField{template_id:descendant,field_id:shared,position:None});
        let error=repository.preview_operation(&Operation::SetTemplateParent{template_id:moved,parent_template_id:Some(new_parent)}).unwrap_err();
        let message=error.to_string();assert!(message.contains("Deep Descendant"));assert!(message.contains("Shared Definition"));
    }

    #[test]
    fn completion_is_derived_from_every_effective_field_and_treats_false_and_zero_as_populated(){
        let mut repository=Repository::open_in_memory().unwrap();
        let template=template(&mut repository,"Completion Root",None);
        let checkbox=field(&mut repository,"Boolean Value","checkbox",false);
        let number=field(&mut repository,"Numeric Value","number",false);
        commit(&mut repository,Operation::AddTemplateField{template_id:template.clone(),field_id:checkbox.clone(),position:None});
        commit(&mut repository,Operation::AddTemplateField{template_id:template.clone(),field_id:number.clone(),position:None});
        let instance=instance(&mut repository,&template,"Completion Record");
        assert!(!repository.get_workspace_state().unwrap().instances[0].completed);
        commit(&mut repository,Operation::SetInstanceValue{instance_id:instance.clone(),field_id:checkbox,value:json!(false)});
        assert!(!repository.get_workspace_state().unwrap().instances[0].completed);
        commit(&mut repository,Operation::SetInstanceValue{instance_id:instance.clone(),field_id:number.clone(),value:json!(0)});
        assert!(repository.get_workspace_state().unwrap().instances[0].completed);
        commit(&mut repository,Operation::ClearInstanceValue{instance_id:instance,field_id:number});
        assert!(!repository.get_workspace_state().unwrap().instances[0].completed);
    }

    #[test]
    fn zero_field_instances_are_complete_and_manual_completion_is_rejected(){
        let mut repository=Repository::open_in_memory().unwrap();
        let template=template(&mut repository,"Empty Contract",None);
        let instance=instance(&mut repository,&template,"Empty Record");
        assert!(repository.get_workspace_state().unwrap().instances[0].completed);
        let revision=repository.get_workspace_state().unwrap().workspace.revision;
        let operation=Operation::UpdateInstance{
            instance_id:instance.clone(),name:None,notes:None,completed:Some(true),template_id:None,
        };
        let error=repository.commit_operation(operation,revision).unwrap_err();
        assert!(error.to_string().contains("derived"));
        assert_eq!(repository.get_workspace_state().unwrap().workspace.revision,revision);
        repository.connection.execute("UPDATE instances SET completed=0 WHERE id=?1",[&instance]).unwrap();
        let audit=repository.integrity_audit().unwrap();
        assert!(!audit.valid);
        assert!(!audit.checks.iter().find(|check|check.name=="Derived completion consistency").unwrap().valid);
    }

    #[test]
    fn completion_recomputes_after_contract_moves_removals_type_changes_and_reclassification(){
        let mut repository=Repository::open_in_memory().unwrap();
        let root=template(&mut repository,"Live Completion Root",None);
        let child=template(&mut repository,"Live Completion Child",Some(root.clone()));
        let empty=template(&mut repository,"Live Completion Empty",None);
        let primary=field(&mut repository,"Primary Completion Value","text",false);
        let removable=field(&mut repository,"Removable Completion Value","text",false);
        commit(&mut repository,Operation::AddTemplateField{template_id:root.clone(),field_id:primary.clone(),position:None});
        commit(&mut repository,Operation::AddTemplateField{template_id:root.clone(),field_id:removable.clone(),position:None});
        let instance=instance(&mut repository,&child,"Live Completion Record");
        commit(&mut repository,Operation::SetInstanceValue{instance_id:instance.clone(),field_id:primary.clone(),value:json!("ready")});
        assert!(!repository.get_workspace_state().unwrap().instances[0].completed);
        commit(&mut repository,Operation::DeleteField{field_id:removable});
        assert!(repository.get_workspace_state().unwrap().instances[0].completed);

        commit(&mut repository,Operation::UpdateField{field_id:primary.clone(),name:None,field_type:Some("number".to_string()),
            allowed_target_template_id:AllowedTargetTemplatePatch::Unchanged,role:None,definition:None,required:None});
        assert!(!repository.get_workspace_state().unwrap().instances[0].completed);
        commit(&mut repository,Operation::SetInstanceValue{instance_id:instance.clone(),field_id:primary.clone(),value:json!(0)});
        assert!(repository.get_workspace_state().unwrap().instances[0].completed);

        commit(&mut repository,Operation::MoveFieldIntroduction{
            field_id:primary.clone(),from_template_id:root,to_template_id:child,position:None,
        });
        assert!(repository.get_workspace_state().unwrap().instances[0].completed);
        commit(&mut repository,Operation::ReclassifyInstance{instance_id:instance,template_id:empty});
        assert!(repository.get_workspace_state().unwrap().instances[0].completed);
    }

    #[test]
    fn root_naming_convention_is_inherited_and_changes_do_not_rename_existing_instances(){
        let mut repository=Repository::open_in_memory().unwrap();let root=template(&mut repository,"Naming Root",None);
        let child=template(&mut repository,"Naming Child",Some(root.clone()));
        commit(&mut repository,Operation::UpdateTemplate{template_id:root,name:None,definition:None,naming_convention:Some("generated".to_string()),parent_template_id:ParentPatch::Unchanged});
        let first=commit(&mut repository,Operation::CreateInstance{template_id:child.clone(),name:String::new(),notes:String::new()}).state.instances[0].name.clone();
        assert!(first.starts_with("Naming Root "));
        let root=repository.get_workspace_state().unwrap().templates.iter().find(|item|item.parent_template_id.is_none()).unwrap().id.clone();
        commit(&mut repository,Operation::UpdateTemplate{template_id:root,name:None,definition:None,naming_convention:Some("unique".to_string()),parent_template_id:ParentPatch::Unchanged});
        assert_eq!(repository.get_workspace_state().unwrap().instances[0].name,first);
    }

    #[test]
    fn update_operations_atomically_reparent_and_reclassify(){
        let mut repository=Repository::open_in_memory().unwrap();let root_a=template(&mut repository,"Root A Template",None);
        let root_b=template(&mut repository,"Root B Template",None);let child=template(&mut repository,"Child Template",Some(root_a));
        commit(&mut repository,Operation::UpdateTemplate{template_id:child.clone(),name:Some("Moved Child Template".to_string()),definition:None,
            naming_convention:Some("unique".to_string()),parent_template_id:ParentPatch::Set(root_b.clone())});
        let moved=repository.get_workspace_state().unwrap().templates.into_iter().find(|item|item.id==child).unwrap();assert_eq!(moved.parent_template_id,Some(root_b.clone()));
        let instance=instance(&mut repository,&root_b,"Record");
        commit(&mut repository,Operation::UpdateInstance{instance_id:instance.clone(),name:Some("Reclassified Record".to_string()),notes:None,
            completed:None,template_id:Some(child.clone())});
        let record=repository.get_workspace_state().unwrap().instances.into_iter().find(|item|item.id==instance).unwrap();assert_eq!(record.template_id,child);
    }

    #[test]
    fn inbox_files_are_unowned_archivable_claimed_once_and_keep_their_stable_identity(){
        let mut repository=Repository::open_in_memory().unwrap();
        let template=template(&mut repository,"Inbox Owner",None);
        let first_owner=instance(&mut repository,&template,"First Owner");
        let second_owner=instance(&mut repository,&template,"Second Owner");
        let workspace=repository.get_workspace_state().unwrap().workspace;
        let insert=AttachmentInsert{
            id:format!("attachment_{}","2".repeat(32)),
            original_name:"incoming.pdf".to_string(),
            stored_name:format!("attachment_{}.pdf","2".repeat(32)),
            mime_type:"application/pdf".to_string(),size_bytes:11,checksum_sha256:"3".repeat(64),
        };
        let state=repository.insert_inbox_files(
            std::slice::from_ref(&insert),&workspace.id,workspace.revision
        ).unwrap();
        assert_eq!(state.inbox_files.len(),1);
        assert_eq!(state.inbox_files[0].status,"inbox");
        assert_eq!(state.inbox_files[0].id,insert.id);
        assert!(state.attachments.is_empty());

        let state=repository.set_inbox_file_status(
            &insert.id,"archived",&workspace.id,state.workspace.revision
        ).unwrap();
        assert_eq!(state.inbox_files[0].status,"archived");
        let state=repository.set_inbox_file_status(
            &insert.id,"inbox",&workspace.id,state.workspace.revision
        ).unwrap();
        let state=repository.attach_inbox_file(
            &insert.id,&first_owner,&workspace.id,state.workspace.revision
        ).unwrap();
        assert!(state.inbox_files.is_empty());
        assert_eq!(state.attachments[0].id,insert.id);
        assert_eq!(state.attachments[0].instance_id,first_owner);
        let ownership_change=repository.connection.execute(
            "UPDATE attachments SET instance_id=?1 WHERE id=?2",
            params![&second_owner,&insert.id],
        );
        assert!(ownership_change.is_err());
        assert_eq!(repository.get_attachment(&insert.id).unwrap().instance_id,first_owner);
        assert!(repository.integrity_audit().unwrap().valid);
    }

    #[test]
    fn inbox_batch_claim_is_ordered_atomic_and_validates_every_identity_before_mutation(){
        let mut repository=Repository::open_in_memory().unwrap();
        let template=template(&mut repository,"Batch Inbox Owner",None);
        let owner=instance(&mut repository,&template,"Batch Owner");
        let workspace=repository.get_workspace_state().unwrap().workspace;
        let inserts=(0..3).map(|index|{
            let token=match index{0=>'a',1=>'b',_=>'c'};
            AttachmentInsert{
                id:format!("attachment_{}",token.to_string().repeat(32)),
                original_name:format!("batch-{index}.pdf"),
                stored_name:format!("attachment_{}.pdf",token.to_string().repeat(32)),
                mime_type:"application/pdf".to_string(),size_bytes:index+1,
                checksum_sha256:token.to_string().repeat(64),
            }
        }).collect::<Vec<_>>();
        let state=repository.insert_inbox_files(
            &inserts,&workspace.id,workspace.revision
        ).unwrap();
        let unchanged_revision=state.workspace.revision;
        let invalid=vec![
            inserts[0].id.clone(),format!("attachment_{}","d".repeat(32)),
        ];
        assert!(repository.attach_inbox_files(
            &invalid,&owner,&workspace.id,unchanged_revision
        ).is_err());
        assert_eq!(repository.get_workspace_state().unwrap().workspace.revision,unchanged_revision);
        assert_eq!(repository.get_workspace_state().unwrap().inbox_files.len(),3);
        assert!(repository.get_workspace_state().unwrap().attachments.is_empty());
        assert!(repository.attach_inbox_files(
            &[inserts[0].id.clone(),inserts[0].id.clone()],
            &owner,&workspace.id,unchanged_revision
        ).is_err());

        let selected=vec![inserts[2].id.clone(),inserts[0].id.clone()];
        let state=repository.attach_inbox_files(
            &selected,&owner,&workspace.id,unchanged_revision
        ).unwrap();
        assert_eq!(
            state.attachments.iter().map(|record|record.id.as_str()).collect::<Vec<_>>(),
            selected.iter().map(String::as_str).collect::<Vec<_>>()
        );
        assert_eq!(state.attachments.iter().map(|record|record.ordinal).collect::<Vec<_>>(),vec![0,1]);
        assert_eq!(state.inbox_files.len(),1);
        assert_eq!(state.inbox_files[0].id,inserts[1].id);
        assert_eq!(state.inbox_files[0].ordinal,0);
        assert!(repository.integrity_audit().unwrap().valid);
    }

    #[test]
    fn archived_inbox_files_delete_without_becoming_owned_and_context_mismatch_is_non_mutating(){
        let mut repository=Repository::open_in_memory().unwrap();
        let workspace=repository.get_workspace_state().unwrap().workspace;
        let insert=AttachmentInsert{
            id:format!("attachment_{}","4".repeat(32)),
            original_name:"unclaimed.txt".to_string(),
            stored_name:format!("attachment_{}.txt","4".repeat(32)),
            mime_type:"text/plain".to_string(),size_bytes:4,checksum_sha256:"5".repeat(64),
        };
        assert!(repository.insert_inbox_files(
            std::slice::from_ref(&insert),"workspace_ffffffffffffffffffffffffffffffff",workspace.revision
        ).is_err());
        assert_eq!(repository.get_workspace_state().unwrap().workspace.revision,workspace.revision);
        let state=repository.insert_inbox_files(
            std::slice::from_ref(&insert),&workspace.id,workspace.revision
        ).unwrap();
        let state=repository.set_inbox_file_status(
            &insert.id,"archived",&workspace.id,state.workspace.revision
        ).unwrap();
        let state=repository.delete_archived_inbox_file(
            &insert.id,&workspace.id,state.workspace.revision
        ).unwrap();
        assert!(state.inbox_files.is_empty());
        assert!(state.attachments.is_empty());
        assert!(repository.integrity_audit().unwrap().valid);
    }

    #[test]
    fn managed_attachments_are_exclusive_ordered_archivable_and_delete_guarded(){
        let mut repository=Repository::open_in_memory().unwrap();
        let template=template(&mut repository,"Attachment Owner",None);
        let instance=instance(&mut repository,&template,"Owner Record");
        let inserts=vec![
            AttachmentInsert{
                id:format!("attachment_{}","a".repeat(32)),original_name:"first.pdf".to_string(),
                stored_name:format!("attachment_{}.pdf","a".repeat(32)),mime_type:"application/pdf".to_string(),
                size_bytes:5,checksum_sha256:"b".repeat(64),
            },
            AttachmentInsert{
                id:format!("attachment_{}","c".repeat(32)),original_name:"second.mp3".to_string(),
                stored_name:format!("attachment_{}.mp3","c".repeat(32)),mime_type:"audio/mpeg".to_string(),
                size_bytes:7,checksum_sha256:"d".repeat(64),
            },
        ];
        let revision=repository.get_workspace_state().unwrap().workspace.revision;
        let state=repository.insert_attachments(&instance,&inserts,revision).unwrap();
        assert_eq!(state.summary.attachments,2);assert_eq!(state.summary.attachment_bytes,12);
        assert_eq!(state.attachments.iter().map(|item|item.ordinal).collect::<Vec<_>>(),vec![0,1]);
        assert_eq!(state.attachments[0].instance_id,instance);
        assert_eq!(state.attachments[0].status,"active");
        let preview=repository.preview_operation(&Operation::DeleteInstance{instance_id:instance.clone()}).unwrap();
        assert!(!preview.allowed);assert_eq!(preview.counts.attachments,2);assert_eq!(preview.counts.attachment_bytes,12);

        let reversed=vec![inserts[1].id.clone(),inserts[0].id.clone()];
        let state=repository.reorder_attachments(&instance,&reversed,"active",state.workspace.revision).unwrap();
        assert_eq!(state.attachments.iter().map(|item|item.id.as_str()).collect::<Vec<_>>(),
            vec![inserts[1].id.as_str(),inserts[0].id.as_str()]);
        let state=repository.set_attachment_status(&inserts[1].id,"archived",state.workspace.revision).unwrap();
        let active=state.attachments.iter().find(|item|item.status=="active").unwrap();
        let archived=state.attachments.iter().find(|item|item.status=="archived").unwrap();
        assert_eq!((active.ordinal,archived.ordinal),(0,0));
        let state=repository.set_attachment_status(&inserts[1].id,"active",state.workspace.revision).unwrap();
        let active=state.attachments.iter().filter(|item|item.status=="active").collect::<Vec<_>>();
        assert_eq!(active.iter().map(|item|item.id.as_str()).collect::<Vec<_>>(),
            vec![inserts[0].id.as_str(),inserts[1].id.as_str()]);

        let error=repository.delete_archived_attachment(&inserts[1].id,state.workspace.revision).unwrap_err();
        assert!(error.to_string().contains("Only an archived"));
        let state=repository.set_attachment_status(&inserts[1].id,"archived",state.workspace.revision).unwrap();
        let state=repository.delete_archived_attachment(&inserts[1].id,state.workspace.revision).unwrap();
        let state=repository.set_attachment_status(&inserts[0].id,"archived",state.workspace.revision).unwrap();
        let state=repository.delete_archived_attachment(&inserts[0].id,state.workspace.revision).unwrap();
        assert!(state.attachments.is_empty());
        assert!(repository.preview_operation(&Operation::DeleteInstance{instance_id:instance}).unwrap().allowed);
        assert!(repository.integrity_audit().unwrap().valid);
    }

    #[test]
    fn attachment_reordering_is_an_exact_set_revisioned_contract_and_audited(){
        let mut repository=Repository::open_in_memory().unwrap();
        let template=template(&mut repository,"Attachment Audit Owner",None);
        let instance=instance(&mut repository,&template,"Audited Owner");
        let insert=AttachmentInsert{
            id:format!("attachment_{}","e".repeat(32)),original_name:"evidence.png".to_string(),
            stored_name:format!("attachment_{}.png","e".repeat(32)),mime_type:"image/png".to_string(),
            size_bytes:8,checksum_sha256:"f".repeat(64),
        };
        let revision=repository.get_workspace_state().unwrap().workspace.revision;
        let state=repository.insert_attachments(&instance,std::slice::from_ref(&insert),revision).unwrap();
        let unchanged_revision=state.workspace.revision;
        let foreign=vec![format!("attachment_{}","1".repeat(32))];
        assert!(repository.reorder_attachments(&instance,&foreign,"active",unchanged_revision).is_err());
        assert_eq!(repository.get_workspace_state().unwrap().workspace.revision,unchanged_revision);
        assert!(repository.reorder_attachments(&instance,&[insert.id.clone(),insert.id.clone()],"active",unchanged_revision).is_err());
        repository.connection.execute("UPDATE attachments SET ordinal=3 WHERE id=?1",[&insert.id]).unwrap();
        let audit=repository.integrity_audit().unwrap();
        assert!(!audit.valid);
        assert!(!audit.checks.iter().find(|check|check.name=="Attachment metadata and order").unwrap().valid);
    }

    #[test]
    fn integrity_and_export_cover_the_current_live_workspace(){
        let mut repository=Repository::open_in_memory().unwrap();template(&mut repository,"Exported Template",None);
        let audit=repository.integrity_audit().unwrap();assert!(audit.valid,"{:#?}",audit.checks);
        let export=repository.export_workspace_json().unwrap();assert!(export.contains("Exported Template"));assert!(export.contains("auditEntries"));
        assert!(export.contains("\"instances\": []"));
    }
}
