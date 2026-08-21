use rusqlite::{params, Connection, OptionalExtension, Transaction};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::path::PathBuf;
use thiserror::Error;

pub(crate) const CURRENT_SCHEMA_VERSION: i64 = 2;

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
    pub fields: i64,
    pub instances: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TemplateRecord {
    pub id: String,
    pub name: String,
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
    pub role: String,
    pub definition: String,
    pub required: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InstanceValueRecord {
    pub field_id: String,
    pub value: Value,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InstanceRecord {
    pub id: String,
    pub name: String,
    pub template_id: String,
    pub notes: String,
    pub completed: bool,
    pub values: Vec<InstanceValueRecord>,
    pub created_at: String,
    pub updated_at: String,
}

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
    pub values: i64,
    pub incoming_links: i64,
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
}

#[derive(Debug, Clone, Default)]
pub enum ParentPatch {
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

impl Operation {
    fn kind(&self) -> &'static str {
        match self {
            Self::RenameWorkspace { .. } => "renameWorkspace",
            Self::CreateTemplate { .. } => "createTemplate",
            Self::UpdateTemplate { .. } => "updateTemplate",
            Self::SetTemplateParent { .. } => "setTemplateParent",
            Self::DeleteTemplate { .. } => "deleteTemplate",
            Self::CreateField { .. } => "createField",
            Self::UpdateField { .. } => "updateField",
            Self::DeleteField { .. } => "deleteField",
            Self::AddTemplateField { .. } => "addTemplateField",
            Self::RemoveTemplateField { .. } => "removeTemplateField",
            Self::ReorderTemplateField { .. } => "reorderTemplateField",
            Self::CreateInstance { .. } => "createInstance",
            Self::UpdateInstance { .. } => "updateInstance",
            Self::ReclassifyInstance { .. } => "reclassifyInstance",
            Self::DeleteInstance { .. } => "deleteInstance",
            Self::SetInstanceValue { .. } => "setInstanceValue",
            Self::ClearInstanceValue { .. } => "clearInstanceValue",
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

    /// Folds committed WAL pages into the main database of a managed staging
    /// copy. Callers must never invoke this on the retained root v3 backup.
    pub fn checkpoint_for_copy(&self) -> Result<(), RepositoryError> {
        self.connection
            .execute_batch("PRAGMA wal_checkpoint(TRUNCATE);")?;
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
            "SELECT id,name,field_type,role,definition,required,created_at,updated_at
             FROM fields ORDER BY name COLLATE NOCASE,id"
        )?;
        let rows=statement.query_map([], |row| Ok(FieldRecord {
            id: row.get(0)?, name: row.get(1)?, field_type: row.get(2)?, role: row.get(3)?,
            definition: row.get(4)?, required: row.get(5)?, created_at: row.get(6)?, updated_at: row.get(7)?,
        }))?;
        let collected=rows.collect::<Result<Vec<_>,_>>()?;
        collected
    };
    let template_rows = {
        let mut statement = connection.prepare(
            "SELECT id,name,definition,parent_template_id,version,created_at,updated_at
             FROM templates ORDER BY name COLLATE NOCASE,id"
        )?;
        let rows=statement.query_map([], |row| Ok((
            row.get::<_,String>(0)?, row.get::<_,String>(1)?, row.get::<_,String>(2)?,
            row.get::<_,Option<String>>(3)?, row.get::<_,i64>(4)?,
            row.get::<_,String>(5)?, row.get::<_,String>(6)?,
        )))?;
        let collected=rows.collect::<Result<Vec<_>,_>>()?;
        collected
    };
    let mut templates = Vec::with_capacity(template_rows.len());
    for (id,name,definition,parent_template_id,version,created_at,updated_at) in template_rows {
        templates.push(TemplateRecord {
            naming_convention: effective_naming_convention(connection,&id)?,
            direct_field_ids: direct_field_ids(connection,&id)?,
            effective_field_ids: effective_field_ids(connection,&id)?,
            id,name,definition,parent_template_id,version,created_at,updated_at,
        });
    }
    let instance_rows = {
        let mut statement = connection.prepare(
            "SELECT id,name,template_id,notes,completed,created_at,updated_at
             FROM instances ORDER BY name COLLATE NOCASE,id"
        )?;
        let rows=statement.query_map([], |row| Ok((
            row.get::<_,String>(0)?, row.get::<_,String>(1)?, row.get::<_,String>(2)?,
            row.get::<_,String>(3)?, row.get::<_,bool>(4)?, row.get::<_,String>(5)?, row.get::<_,String>(6)?,
        )))?;
        let collected=rows.collect::<Result<Vec<_>,_>>()?;
        collected
    };
    let mut instances = Vec::with_capacity(instance_rows.len());
    for (id,name,template_id,notes,completed,created_at,updated_at) in instance_rows {
        instances.push(InstanceRecord {
            values: load_instance_values(connection,&id)?, id,name,template_id,notes,completed,created_at,updated_at,
        });
    }
    let audit_entries=load_audit_entries(connection,Some(250))?;
    Ok(WorkspaceState {
        summary: WorkspaceSummary { templates:templates.len() as i64, fields:fields.len() as i64, instances:instances.len() as i64 },
        workspace,templates,fields,instances,audit_entries,
    })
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
    let mut primitive = HashMap::new();
    {
        let mut statement=connection.prepare("SELECT field_id,value_json FROM instance_values WHERE instance_id=?1")?;
        let rows=statement.query_map([instance_id],|row|Ok((row.get::<_,String>(0)?,row.get::<_,String>(1)?)))?;
        for row in rows { let (field_id,value_json)=row?; primitive.insert(field_id,serde_json::from_str(&value_json)?); }
    }
    let mut links:HashMap<String,Vec<String>>=HashMap::new();
    {
        let mut statement=connection.prepare(
            "SELECT field_id,target_instance_id FROM instance_links WHERE instance_id=?1 ORDER BY field_id,ordinal"
        )?;
        let rows=statement.query_map([instance_id],|row|Ok((row.get::<_,String>(0)?,row.get::<_,String>(1)?)))?;
        for row in rows { let (field_id,target)=row?; links.entry(field_id).or_default().push(target); }
    }
    let mut values=Vec::new();
    for field_id in effective {
        if let Some(value)=primitive.remove(&field_id) { values.push(InstanceValueRecord{field_id,value}); continue; }
        if let Some(targets)=links.remove(&field_id) {
            let field_type:String=connection.query_row("SELECT field_type FROM fields WHERE id=?1",[&field_id],|row|row.get(0))?;
            let value=if field_type=="link" { Value::String(targets[0].clone()) }
                else { Value::Array(targets.into_iter().map(Value::String).collect()) };
            values.push(InstanceValueRecord{field_id,value});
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
    let table=match kind{"template"=>"templates","field"=>"fields","instance"=>"instances",_
        =>return Err(RepositoryError::Governance(format!("Unknown entity kind: {kind}")))};
    let name=connection.query_row(&format!("SELECT name FROM {table} WHERE id=?1"),[id],|row|row.get(0))
        .optional()?.ok_or_else(||RepositoryError::Governance(format!("Unknown {kind} ID: {id}")))?;
    Ok(EntityReference{id:id.to_string(),kind:kind.to_string(),name})
}

fn base_preview(connection:&Connection,operation:&Operation)->Result<ImpactPreview,RepositoryError>{
    Ok(ImpactPreview{
        operation:operation.kind().to_string(),allowed:true,destructive:false,revision:workspace_revision(connection)?,
        summary:operation.kind().to_string(),counts:ImpactCounts::default(),affected:Vec::new(),blockers:Vec::new(),warnings:Vec::new(),
    })
}

fn preview_operation_on(connection:&Connection,operation:&Operation)->Result<ImpactPreview,RepositoryError>{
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
                if let Some(id)=parent { preview.affected.push(entity_reference(connection,"template",id)?); }
                let losses=lost_fields_for_parent_change(connection,template_id,parent.as_deref())?;
                let (_,values)=count_lost_values(connection,&losses)?;
                let subtree=descendant_template_ids(connection,template_id,true)?;
                let instances=instance_count_for_templates(connection,&subtree)?;
                preview.counts.instances=instances;preview.counts.values=values;preview.destructive=values>0||instances>0;
                preview.counts.templates=subtree.len() as i64;
                if values>0{preview.warnings.push(format!("{values} value(s) outside the new inherited contract will be removed transactionally."));}
                if instances>0{preview.warnings.push(format!("{instances} Instance(s) in the moved Template subtree will be reopened so newly inherited required Fields can be reviewed."));}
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
                let losses=lost_fields_for_parent_change(connection,template_id,parent.as_deref())?;
                let (_,values)=count_lost_values(connection,&losses)?;
                let subtree=descendant_template_ids(connection,template_id,true)?;
                let instances=instance_count_for_templates(connection,&subtree)?;
                preview.counts.templates=subtree.len() as i64;preview.counts.instances=instances;preview.counts.values=values;
                preview.destructive=values>0||instances>0;
                if values>0 {preview.warnings.push(format!("{values} value(s) outside the new inherited contract will be removed transactionally."));}
                if instances>0{preview.warnings.push(format!("{instances} Instance(s) in the moved Template subtree will be reopened so newly inherited required Fields can be reviewed."));}
            }else{preview.counts.templates=1;}
            preview.summary="Change the Template parent and recompute inherited Field contracts for its subtree.".to_string();
        }
        Operation::DeleteTemplate{template_id}=>{
            preview.affected.push(entity_reference(connection,"template",template_id)?);
            let descendants=descendant_template_ids(connection,template_id,false)?;
            let instances:i64=connection.query_row("SELECT COUNT(*) FROM instances WHERE template_id=?1",[template_id],|row|row.get(0))?;
            let pruned_fields=fields_pruned_by_template_deletion(connection,template_id)?;
            preview.counts.templates=1+descendants.len() as i64;preview.counts.fields=pruned_fields.len() as i64;preview.counts.instances=instances;preview.destructive=true;
            preview.affected.extend(pruned_fields.iter().cloned());
            if !descendants.is_empty(){preview.blockers.push(format!("Delete or reparent {} descendant Template(s) first.",descendants.len()));}
            if instances>0{preview.blockers.push(format!("Delete or reclassify {instances} Instance(s) first."));}
            if !pruned_fields.is_empty(){preview.warnings.push(format!("{} last-use Field(s) will be deleted from the Field Registry by automatic pruning.",pruned_fields.len()));}
            preview.allowed=preview.blockers.is_empty();
            preview.summary="Delete an empty leaf Template and automatically prune any Fields whose final membership it owns.".to_string();
        }
        Operation::CreateField{name,field_type,role,template_id,position,..}=>{
            require_name(name,"Field")?; normalise_role(role)?; normalise_field_type(field_type)?;
            ensure_unique_name(connection,"fields",None,name,"Field")?;
            if let Some(template)=template_id {preview.affected.push(entity_reference(connection,"template",template)?); preview.counts.templates=1;}
            if position.is_some_and(|value|value<0){preview.allowed=false;preview.blockers.push("Field position cannot be negative.".to_string());}
            preview.counts.fields=1;
            preview.summary=if template_id.is_some(){format!("Create canonical Field {} and attach it to the Template atomically.",name.trim())}
                else{format!("Create canonical Field {} in the Field Registry.",name.trim())};
        }
        Operation::UpdateField{field_id,name,field_type,role,..}=>{
            preview.affected.push(entity_reference(connection,"field",field_id)?);
            if let Some(name)=name {require_name(name,"Field")?;ensure_unique_name(connection,"fields",Some(field_id),name,"Field")?;}
            if let Some(role)=role{normalise_role(role)?;}
            if let Some(next)=field_type {
                let next=normalise_field_type(next)?;
                let current:String=connection.query_row("SELECT field_type FROM fields WHERE id=?1",[field_id],|row|row.get(0))?;
                if next!=current {let (instances,values)=field_value_counts(connection,field_id)?;preview.counts.instances=instances;preview.counts.values=values;preview.destructive=values>0;
                    if values>0{preview.warnings.push(format!("Changing Field Type will clear {values} existing value(s)."));}}
            }
            preview.counts.fields=1;
            preview.counts.templates=all_templates_effectively_using_field(connection,field_id)?.len() as i64;
            preview.summary="Update one canonical Field. Its name and metadata change everywhere by stable ID.".to_string();
        }
        Operation::DeleteField{field_id}=>{
            preview.affected.push(entity_reference(connection,"field",field_id)?);
            let memberships:i64=connection.query_row("SELECT COUNT(*) FROM template_fields WHERE field_id=?1",[field_id],|row|row.get(0))?;
            let affected_templates=all_templates_effectively_using_field(connection,field_id)?.len() as i64;
            let (instances,values)=field_value_counts(connection,field_id)?;
            preview.counts.fields=1;preview.counts.templates=affected_templates;preview.counts.instances=instances;preview.counts.values=values;
            preview.destructive=true;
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
            preview.counts.templates=losses.len() as i64;preview.counts.fields=if pruned{1}else{0};preview.counts.instances=instances;preview.counts.values=values;preview.destructive=values>0||pruned;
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
        Operation::CreateInstance{template_id,name,..}=>{
            preview.affected.push(entity_reference(connection,"template",template_id)?);
            let convention=effective_naming_convention(connection,template_id)?;
            if convention=="Unique"{require_name(name,"Instance")?;ensure_unique_name(connection,"instances",None,name,"Instance")?;}
            else if !name.trim().is_empty(){ensure_unique_name(connection,"instances",None,name,"Instance")?;}
            preview.counts.instances=1;preview.summary="Create an empty Instance from the selected Template.".to_string();
        }
        Operation::UpdateInstance{instance_id,name,completed,template_id,..}=>{
            preview.affected.push(entity_reference(connection,"instance",instance_id)?);
            if let Some(name)=name{require_name(name,"Instance")?;ensure_unique_name(connection,"instances",Some(instance_id),name,"Instance")?;}
            if let Some(next_template)=template_id {
                preview.affected.push(entity_reference(connection,"template",next_template)?);
                let current_template:String=connection.query_row("SELECT template_id FROM instances WHERE id=?1",[instance_id],|row|row.get(0))?;
                if &current_template!=next_template {
                    let current:HashSet<_>=effective_field_ids(connection,&current_template)?.into_iter().collect();
                    let next:HashSet<_>=effective_field_ids(connection,next_template)?.into_iter().collect();
                    let lost=current.difference(&next).cloned().collect::<Vec<_>>();
                    let values=count_instance_values_for_fields(connection,instance_id,&lost)?;
                    preview.counts.values=values;preview.destructive=values>0;
                    if values>0{preview.warnings.push(format!("{values} value(s) outside the new Template contract will be deleted."));}
                }
            }
            if *completed==Some(true){validate_instance_completion_for_template(connection,instance_id,template_id.as_deref())?;}
            preview.counts.instances=1;preview.summary="Update one canonical Instance by stable ID.".to_string();
        }
        Operation::ReclassifyInstance{instance_id,template_id}=>{
            preview.affected.push(entity_reference(connection,"instance",instance_id)?);
            preview.affected.push(entity_reference(connection,"template",template_id)?);
            let current_template:String=connection.query_row("SELECT template_id FROM instances WHERE id=?1",[instance_id],|row|row.get(0))?;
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
            preview.counts.instances=1;preview.counts.values=values;preview.counts.incoming_links=incoming;preview.destructive=true;
            if incoming>0{preview.allowed=false;preview.blockers.push(format!("This Instance is targeted by {incoming} resolved link(s). Clear or redirect them first."));}
            preview.summary="Delete the Instance and its own values. Incoming links are never silently broken.".to_string();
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
            let count=count_instance_values_for_fields(connection,instance_id,std::slice::from_ref(field_id))?;
            preview.counts.instances=1;preview.counts.values=count;preview.destructive=count>0;preview.summary="Clear this Instance value.".to_string();
        }
    }
    Ok(preview)
}

fn apply_operation(transaction:&Transaction<'_>,operation:&Operation,revision:i64)->Result<(),RepositoryError>{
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
            let name:String=transaction.query_row("SELECT name FROM templates WHERE id=?1",[template_id],|row|row.get(0))?;
            let formerly_direct=direct_field_ids(transaction,template_id)?;
            transaction.execute("DELETE FROM templates WHERE id=?1",[template_id])?;
            audit(transaction,revision,operation.kind(),"template",Some(template_id),&format!("Deleted Template {name}"),json!({"name":name}))?;
            for field_id in formerly_direct{
                if prune_field_if_unused(transaction,&field_id)?{
                    audit(transaction,revision,"pruneUnusedField","field",Some(&field_id),"Pruned a Field after its final Template membership was removed",json!({"causedBy":"deleteTemplate"}))?;
                }
            }
        }
        Operation::CreateField{name,field_type,role,definition,required,template_id,position}=>{
            let id=generate_id(transaction,"field")?;
            let field_type=normalise_field_type(field_type)?; let role=normalise_role(role)?;
            transaction.execute(
                "INSERT INTO fields(id,name,field_type,role,definition,required) VALUES(?1,?2,?3,?4,?5,?6)",
                params![id,name.trim(),field_type,role,definition.trim(),required]
            )?;
            if let Some(template)=template_id {
                add_template_field(transaction,template,&id,*position)?;
                bump_subtree_versions(transaction,template)?;
                if *required{reopen_instances_for_templates(transaction,&descendant_template_ids(transaction,template,true)?)?;}
            }
            audit(transaction,revision,operation.kind(),"field",Some(&id),&format!("Created canonical Field {}",name.trim()),
                json!({"name":name.trim(),"fieldType":field_type,"templateId":template_id}))?;
        }
        Operation::UpdateField{field_id,name,field_type,role,definition,required}=>{
            let before=field_audit_payload(transaction,field_id)?;
            let affected_templates=all_templates_effectively_using_field(transaction,field_id)?;
            let semantic_change=field_type.is_some()||role.is_some()||definition.is_some()||required.is_some();
            if let Some(next_type)=field_type {
                let next_type=normalise_field_type(next_type)?;
                let previous:String=transaction.query_row("SELECT field_type FROM fields WHERE id=?1",[field_id],|row|row.get(0))?;
                if next_type!=previous{clear_field_values(transaction,field_id)?;transaction.execute("UPDATE fields SET field_type=?1 WHERE id=?2",params![next_type,field_id])?;}
            }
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
        Operation::DeleteField{field_id}=>{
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
        Operation::CreateInstance{template_id,name,notes}=>{
            let id=generate_id(transaction,"instance")?;
            let resolved=if effective_naming_convention(transaction,template_id)?=="Generated"&&name.trim().is_empty(){next_generated_name(transaction,template_id)?}else{name.trim().to_string()};
            transaction.execute("INSERT INTO instances(id,name,template_id,notes) VALUES(?1,?2,?3,?4)",params![id,resolved,template_id,notes])?;
            audit(transaction,revision,operation.kind(),"instance",Some(&id),&format!("Created Instance {resolved}"),json!({"name":resolved,"templateId":template_id}))?;
        }
        Operation::UpdateInstance{instance_id,name,notes,completed,template_id}=>{
            let before=instance_audit_payload(transaction,instance_id)?;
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
            if let Some(completed)=completed{
                if *completed{validate_instance_completion(transaction,instance_id)?;}
                transaction.execute("UPDATE instances SET completed=?1 WHERE id=?2",params![completed,instance_id])?;
            }
            transaction.execute("UPDATE instances SET updated_at=CURRENT_TIMESTAMP WHERE id=?1",[instance_id])?;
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
            let name:String=transaction.query_row("SELECT name FROM instances WHERE id=?1",[instance_id],|row|row.get(0))?;
            transaction.execute("DELETE FROM instances WHERE id=?1",[instance_id])?;
            audit(transaction,revision,operation.kind(),"instance",Some(instance_id),&format!("Deleted Instance {name}"),json!({"name":name}))?;
        }
        Operation::SetInstanceValue{instance_id,field_id,value}=>{
            let field_type:String=transaction.query_row("SELECT field_type FROM fields WHERE id=?1",[field_id],|row|row.get(0))?;
            let before=load_value(transaction,instance_id,field_id)?;
            transaction.execute("DELETE FROM instance_values WHERE instance_id=?1 AND field_id=?2",params![instance_id,field_id])?;
            transaction.execute("DELETE FROM instance_links WHERE instance_id=?1 AND field_id=?2",params![instance_id,field_id])?;
            if !is_blank(value) {
                if matches!(field_type.as_str(),"link"|"linkList") {
                    for (ordinal,target) in link_target_ids(&field_type,value)?.iter().enumerate(){
                        transaction.execute("INSERT INTO instance_links(instance_id,field_id,ordinal,target_instance_id) VALUES(?1,?2,?3,?4)",
                            params![instance_id,field_id,ordinal as i64,target])?;
                    }
                }else{
                    transaction.execute("INSERT INTO instance_values(instance_id,field_id,value_json) VALUES(?1,?2,?3)",
                        params![instance_id,field_id,serde_json::to_string(value)?])?;
                }
            }
            transaction.execute("UPDATE instances SET completed=0,updated_at=CURRENT_TIMESTAMP WHERE id=?1",[instance_id])?;
            audit(transaction,revision,operation.kind(),"instance",Some(instance_id),"Set typed Instance value",
                json!({"fieldId":field_id,"before":before,"after":value}))?;
        }
        Operation::ClearInstanceValue{instance_id,field_id}=>{
            let before=load_value(transaction,instance_id,field_id)?;
            transaction.execute("DELETE FROM instance_values WHERE instance_id=?1 AND field_id=?2",params![instance_id,field_id])?;
            transaction.execute("DELETE FROM instance_links WHERE instance_id=?1 AND field_id=?2",params![instance_id,field_id])?;
            transaction.execute("UPDATE instances SET completed=0,updated_at=CURRENT_TIMESTAMP WHERE id=?1",[instance_id])?;
            audit(transaction,revision,operation.kind(),"instance",Some(instance_id),"Cleared Instance value",json!({"fieldId":field_id,"before":before}))?;
        }
    }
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
        _=>return Err(RepositoryError::Governance(format!("Unsupported Field Type: {value}."))),
    };
    Ok(value.to_string())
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
                let template_name:String=connection.query_row("SELECT name FROM templates WHERE id=?1",[&moved_template_id],|row|row.get(0))?;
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

fn fields_pruned_by_template_deletion(connection:&Connection,template_id:&str)->Result<Vec<EntityReference>,RepositoryError>{
    let mut pruned=Vec::new();
    for field_id in direct_field_ids(connection,template_id)?{
        let memberships:i64=connection.query_row("SELECT COUNT(*) FROM template_fields WHERE field_id=?1",[&field_id],|row|row.get(0))?;
        if memberships==1{pruned.push(entity_reference(connection,"field",&field_id)?);}
    }
    Ok(pruned)
}

fn field_pruned_by_membership_removal(connection:&Connection,template_id:&str,field_id:&str)->Result<bool,RepositoryError>{
    ensure_direct_membership(connection,template_id,field_id)?;
    let memberships:i64=connection.query_row("SELECT COUNT(*) FROM template_fields WHERE field_id=?1",[field_id],|row|row.get(0))?;
    Ok(memberships==1)
}

fn ensure_direct_membership(connection:&Connection,template_id:&str,field_id:&str)->Result<(),RepositoryError>{
    let exists:bool=connection.query_row(
        "SELECT EXISTS(SELECT 1 FROM template_fields WHERE template_id=?1 AND field_id=?2)",params![template_id,field_id],|row|row.get(0)
    )?;
    if !exists{return Err(RepositoryError::Governance("That Field is not directly declared by the selected Template.".to_string()));}
    Ok(())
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
                (SELECT COUNT(*) FROM instance_links WHERE field_id=?1)",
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
    let root_name:String=transaction.query_row("SELECT name FROM templates WHERE id=?1",[&root],|row|row.get(0))?;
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

fn validate_value_for_instance(connection:&Connection,instance_id:&str,field_id:&str,value:&Value)->Result<(),RepositoryError>{
    ensure_field_effective_for_instance(connection,instance_id,field_id)?;
    let field_type:String=connection.query_row("SELECT field_type FROM fields WHERE id=?1",[field_id],|row|row.get(0))?;
    validate_typed_value(&field_type,value)?;
    if matches!(field_type.as_str(),"link"|"linkList"){
        let mut seen=HashSet::new();
        for target in link_target_ids(&field_type,value)?{
            if !seen.insert(target.clone()){return Err(RepositoryError::Governance("A List of Links cannot contain the same target twice.".to_string()));}
            entity_reference(connection,"instance",&target)?;
        }
    }
    Ok(())
}

fn validate_typed_value(field_type:&str,value:&Value)->Result<(),RepositoryError>{
    if is_blank(value){return Ok(());}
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

fn load_value(connection:&Connection,instance_id:&str,field_id:&str)->Result<Option<Value>,RepositoryError>{
    if let Some(value_json)=connection.query_row(
        "SELECT value_json FROM instance_values WHERE instance_id=?1 AND field_id=?2",params![instance_id,field_id],|row|row.get::<_,String>(0)
    ).optional()?{return Ok(Some(serde_json::from_str(&value_json)?));}
    let field_type=connection.query_row("SELECT field_type FROM fields WHERE id=?1",[field_id],|row|row.get::<_,String>(0)).optional()?;
    let mut statement=connection.prepare("SELECT target_instance_id FROM instance_links WHERE instance_id=?1 AND field_id=?2 ORDER BY ordinal")?;
    let rows=statement.query_map(params![instance_id,field_id],|row|row.get::<_,String>(0))?;
    let ids=rows.collect::<Result<Vec<_>,_>>()?;
    if ids.is_empty(){return Ok(None);}
    Ok(Some(if field_type.as_deref()==Some("link"){Value::String(ids[0].clone())}
        else{Value::Array(ids.into_iter().map(Value::String).collect())}))
}

fn validate_instance_completion(connection:&Connection,instance_id:&str)->Result<(),RepositoryError>{
    validate_instance_completion_for_template(connection,instance_id,None)
}

fn validate_instance_completion_for_template(connection:&Connection,instance_id:&str,template_override:Option<&str>)->Result<(),RepositoryError>{
    let template=if let Some(template)=template_override{entity_reference(connection,"template",template)?;template.to_string()}
        else{connection.query_row("SELECT template_id FROM instances WHERE id=?1",[instance_id],|row|row.get::<_,String>(0))
            .optional()?.ok_or_else(||RepositoryError::Governance(format!("Unknown Instance ID: {instance_id}")))?};
    let mut missing=Vec::new();
    for field in effective_field_ids(connection,&template)?{
        let (name,required):(String,bool)=connection.query_row("SELECT name,required FROM fields WHERE id=?1",[&field],|row|Ok((row.get(0)?,row.get(1)?)))?;
        if required&&load_value(connection,instance_id,&field)?.map_or(true,|value|is_blank(&value)){missing.push(name);}
    }
    if !missing.is_empty(){return Err(RepositoryError::Governance(format!("Completion is blocked by required Fields: {}.",missing.join(", "))));}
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
    Ok(connection.query_row("SELECT name,field_type,role,definition,required FROM fields WHERE id=?1",[field_id],|row|Ok(json!({
        "name":row.get::<_,String>(0)?,"fieldType":row.get::<_,String>(1)?,"role":row.get::<_,String>(2)?,
        "definition":row.get::<_,String>(3)?,"required":row.get::<_,bool>(4)?
    })))?)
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
    let instance_ids={let mut statement=connection.prepare("SELECT id FROM instances ORDER BY id")?;
        let rows=statement.query_map([],|row|row.get::<_,String>(0))?;
        let collected=rows.collect::<Result<Vec<_>,_>>()?;
        collected};
    let mut contract_errors=0;let mut type_errors=0;let mut completion_errors=0;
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
            let field_type:String=connection.query_row("SELECT field_type FROM fields WHERE id=?1",[&field],|row|row.get(0))?;
            let primitive:i64=connection.query_row("SELECT COUNT(*) FROM instance_values WHERE instance_id=?1 AND field_id=?2",params![instance,field],|row|row.get(0))?;
            let links:i64=connection.query_row("SELECT COUNT(*) FROM instance_links WHERE instance_id=?1 AND field_id=?2",params![instance,field],|row|row.get(0))?;
            if matches!(field_type.as_str(),"link"|"linkList"){
                if primitive>0||(field_type=="link"&&links>1){type_errors+=1;}
            }else{
                if links>0{type_errors+=1;}
                if let Some(value)=load_value(connection,instance,&field)?{if validate_typed_value(&field_type,&value).is_err(){type_errors+=1;}}
            }
        }
        let completed:bool=connection.query_row("SELECT completed FROM instances WHERE id=?1",[instance],|row|row.get(0))?;
        if completed&&validate_instance_completion(connection,instance).is_err(){completion_errors+=1;}
    }
    let checks=vec![
        AuditCheck{name:"Storage foreign keys".to_string(),valid:foreign_key_errors==0,detail:format!("{foreign_key_errors} foreign-key violation(s)")},
        AuditCheck{name:"Template hierarchy and naming".to_string(),valid:hierarchy_cycles==0&&naming_errors==0,detail:format!("{hierarchy_cycles} cycle(s), {naming_errors} naming inheritance error(s)")},
        AuditCheck{name:"Ordered Field contracts".to_string(),valid:position_errors==0&&duplicate_effective==0,detail:format!("{position_errors} direct-order error(s), {duplicate_effective} duplicate effective contract(s)")},
        AuditCheck{name:"Instance Field contracts".to_string(),valid:contract_errors==0,detail:format!("{contract_errors} value(s) outside effective contracts")},
        AuditCheck{name:"Typed values and resolved links".to_string(),valid:type_errors==0,detail:format!("{type_errors} typed storage violation(s)")},
        AuditCheck{name:"Completion consistency".to_string(),valid:completion_errors==0,detail:format!("{completion_errors} completed Instance(s) missing required values")},
    ];
    Ok(AuditReport{valid:checks.iter().all(|check|check.valid),revision:workspace_revision(connection)?,checks})
}

#[cfg(test)]
mod tests{
    use super::*;
    use std::time::{SystemTime,UNIX_EPOCH};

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
            name:name.to_string(),field_type:field_type.to_string(),role:"ordinary".to_string(),definition:format!("Definition of {name}"),
            required,template_id:None,position:None,
        });
        result.state.fields.iter().find(|item|item.name==name).unwrap().id.clone()
    }
    fn instance(repository:&mut Repository,template_id:&str,name:&str)->String{
        let result=commit(repository,Operation::CreateInstance{template_id:template_id.to_string(),name:name.to_string(),notes:String::new()});
        result.state.instances.iter().find(|item|item.name==name).unwrap().id.clone()
    }
    fn update_field_name(field_id:&str,name:&str)->Operation{
        Operation::UpdateField{field_id:field_id.to_string(),name:Some(name.to_string()),field_type:None,role:None,definition:None,required:None}
    }

    #[test]
    fn first_run_has_exactly_zero_domain_records_and_no_prepassed_audit(){
        let repository=Repository::open_in_memory().unwrap();let state=repository.get_workspace_state().unwrap();
        assert_eq!((state.summary.templates,state.summary.fields,state.summary.instances),(0,0,0));
        assert!(state.templates.is_empty()&&state.fields.is_empty()&&state.instances.is_empty()&&state.audit_entries.is_empty());
        assert_eq!(state.workspace.revision,0);
    }

    #[test]
    fn camel_case_frontend_operations_deserialise(){
        let create:Operation=serde_json::from_value(json!({
            "kind":"createField","name":"Related Records","fieldType":"linkList","role":"ordinary","definition":"Links records.",
            "required":true,"templateId":"template_123","position":2
        })).unwrap();
        match create{Operation::CreateField{field_type,template_id,position,..}=>{
            assert_eq!(field_type,"linkList");assert_eq!(template_id.as_deref(),Some("template_123"));assert_eq!(position,Some(2));},_=>panic!()}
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
        let related=field(&mut repository,"Linked Record","link",false);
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
    fn incoming_resolved_links_block_target_deletion(){
        let mut repository=Repository::open_in_memory().unwrap();let template=template(&mut repository,"Link Root",None);
        let relation=field(&mut repository,"Related","link",false);
        commit(&mut repository,Operation::AddTemplateField{template_id:template.clone(),field_id:relation.clone(),position:None});
        let source=instance(&mut repository,&template,"Source");let target=instance(&mut repository,&template,"Target");
        commit(&mut repository,Operation::SetInstanceValue{instance_id:source,field_id:relation,value:json!(target.clone())});
        let preview=repository.preview_operation(&Operation::DeleteInstance{instance_id:target}).unwrap();
        assert!(!preview.allowed);assert_eq!(preview.counts.incoming_links,1);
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
        let operation=Operation::UpdateField{field_id:field,name:None,field_type:Some("number".to_string()),role:None,definition:None,required:None};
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
    fn reparent_preview_and_commit_reopen_every_instance_in_the_moved_subtree(){
        let mut repository=Repository::open_in_memory().unwrap();
        let old_parent=template(&mut repository,"Old Parent",None);let new_parent=template(&mut repository,"New Parent",None);
        let moved=template(&mut repository,"Moved Root",Some(old_parent));let child=template(&mut repository,"Moved Child",Some(moved.clone()));
        let required=field(&mut repository,"New Required Value","text",true);
        commit(&mut repository,Operation::AddTemplateField{template_id:new_parent.clone(),field_id:required,position:None});
        let first=instance(&mut repository,&moved,"Moved Record One");let second=instance(&mut repository,&child,"Moved Record Two");
        commit(&mut repository,Operation::UpdateInstance{instance_id:first.clone(),name:None,notes:None,completed:Some(true),template_id:None});
        commit(&mut repository,Operation::UpdateInstance{instance_id:second.clone(),name:None,notes:None,completed:Some(true),template_id:None});
        let operation=Operation::UpdateTemplate{template_id:moved,name:None,definition:None,naming_convention:None,
            parent_template_id:ParentPatch::Set(new_parent)};
        let preview=repository.preview_operation(&operation).unwrap();
        assert_eq!(preview.counts.instances,2);assert!(preview.destructive);
        assert!(preview.warnings.iter().any(|warning|warning.contains("2 Instance(s)")&&warning.contains("reopened")));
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
    fn required_fields_govern_completion(){
        let mut repository=Repository::open_in_memory().unwrap();let template=template(&mut repository,"Completion Root",None);
        let field=field(&mut repository,"Required Value","text",true);
        commit(&mut repository,Operation::AddTemplateField{template_id:template.clone(),field_id:field.clone(),position:None});
        let instance=instance(&mut repository,&template,"Completion Record");
        let completion=Operation::UpdateInstance{instance_id:instance.clone(),name:None,notes:None,completed:Some(true),template_id:None};
        assert!(repository.preview_operation(&completion).unwrap_err().to_string().contains("Required Value"));
        commit(&mut repository,Operation::SetInstanceValue{instance_id:instance,field_id:field,value:json!("P-1")});
        assert!(commit(&mut repository,completion).state.instances[0].completed);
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
    fn integrity_and_export_cover_the_current_live_workspace(){
        let mut repository=Repository::open_in_memory().unwrap();template(&mut repository,"Exported Template",None);
        let audit=repository.integrity_audit().unwrap();assert!(audit.valid,"{:#?}",audit.checks);
        let export=repository.export_workspace_json().unwrap();assert!(export.contains("Exported Template"));assert!(export.contains("auditEntries"));
        assert!(export.contains("\"instances\": []"));
    }
}
