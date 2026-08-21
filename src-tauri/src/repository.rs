use rusqlite::{params, Connection, OptionalExtension, Transaction};
use serde::Serialize;
use serde_json::{json, Map, Value};
use std::collections::HashSet;
use std::path::PathBuf;
use thiserror::Error;

const DEMO_TEMPLATE_ID: &str = "tpl-temporary-trip-permit";
const DEMO_INSTANCE_ID: &str = "ins-demo-permit-tp10482";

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
pub struct FieldDefinition {
    pub id: String,
    pub key: String,
    pub name: String,
    #[serde(rename = "type")]
    pub field_type: String,
    pub role: String,
    pub origin: String,
    pub read_only: bool,
    pub required: bool,
    pub group: String,
    pub definition: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TemplateRecord {
    pub id: String,
    pub name: String,
    pub version: i64,
    pub parent: String,
    pub element: String,
    pub definition: String,
    pub fields: Vec<FieldDefinition>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SourceRecord {
    pub name: String,
    pub kind: String,
    pub size: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InstanceRecord {
    pub id: String,
    pub name: String,
    pub template_id: String,
    pub notes: String,
    pub source: SourceRecord,
    pub values: Map<String, Value>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceSummary {
    pub name: String,
    pub generated_at: String,
    pub templates: i64,
    pub instances: i64,
    pub fields: i64,
    pub prime_types: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CompletionValidation {
    pub valid: bool,
    pub missing: Vec<MissingField>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MissingField {
    pub key: String,
    pub name: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceBootstrap {
    pub template: TemplateRecord,
    pub instance: InstanceRecord,
    pub summary: WorkspaceSummary,
    pub validation: CompletionValidation,
    pub database_path: String,
    pub persistent: bool,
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
    pub checks: Vec<AuditCheck>,
}

pub struct Repository {
    connection: Connection,
    database_path: String,
}

impl Repository {
    pub fn open(database_path: PathBuf) -> Result<Self, RepositoryError> {
        let path_text = database_path.to_string_lossy().into_owned();
        let connection = Connection::open(database_path)?;
        Self::initialise(connection, path_text)
    }

    #[cfg(test)]
    fn open_in_memory() -> Result<Self, RepositoryError> {
        Self::initialise(Connection::open_in_memory()?, ":memory:".to_string())
    }

    fn initialise(mut connection: Connection, database_path: String) -> Result<Self, RepositoryError> {
        connection.execute_batch(
            "PRAGMA foreign_keys = ON;
             PRAGMA journal_mode = WAL;
             CREATE TABLE IF NOT EXISTS templates (
               id TEXT PRIMARY KEY,
               name TEXT NOT NULL UNIQUE,
               version INTEGER NOT NULL,
               parent_name TEXT NOT NULL,
               element TEXT NOT NULL,
               definition TEXT NOT NULL
             );
             CREATE TABLE IF NOT EXISTS fields (
               id TEXT PRIMARY KEY,
               field_key TEXT NOT NULL UNIQUE,
               name TEXT NOT NULL UNIQUE,
               field_type TEXT NOT NULL,
               role TEXT NOT NULL,
               origin TEXT NOT NULL,
               read_only INTEGER NOT NULL CHECK (read_only IN (0, 1)),
               required INTEGER NOT NULL CHECK (required IN (0, 1)),
               field_group TEXT NOT NULL,
               definition TEXT NOT NULL DEFAULT ''
             );
             CREATE TABLE IF NOT EXISTS template_fields (
               template_id TEXT NOT NULL REFERENCES templates(id) ON DELETE RESTRICT,
               field_id TEXT NOT NULL REFERENCES fields(id) ON DELETE RESTRICT,
               position INTEGER NOT NULL,
               PRIMARY KEY (template_id, field_id),
               UNIQUE (template_id, position)
             );
             CREATE TABLE IF NOT EXISTS instances (
               id TEXT PRIMARY KEY,
               name TEXT NOT NULL UNIQUE,
               template_id TEXT NOT NULL REFERENCES templates(id) ON DELETE RESTRICT,
               notes TEXT NOT NULL DEFAULT '',
               source_name TEXT NOT NULL DEFAULT '',
               source_kind TEXT NOT NULL DEFAULT '',
               source_size TEXT NOT NULL DEFAULT ''
             );
             CREATE TABLE IF NOT EXISTS instance_values (
               instance_id TEXT NOT NULL REFERENCES instances(id) ON DELETE CASCADE,
               field_id TEXT NOT NULL REFERENCES fields(id) ON DELETE RESTRICT,
               value_json TEXT NOT NULL,
               PRIMARY KEY (instance_id, field_id)
             );
             CREATE TABLE IF NOT EXISTS audit_log (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               action TEXT NOT NULL,
               instance_id TEXT REFERENCES instances(id) ON DELETE SET NULL,
               field_key TEXT,
               old_value_json TEXT,
               new_value_json TEXT,
               created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
             );
             CREATE TABLE IF NOT EXISTS schema_migrations (
               version INTEGER PRIMARY KEY,
               name TEXT NOT NULL UNIQUE,
               applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
             );",
        )?;

        ensure_field_definition_column(&connection)?;

        let template_count: i64 = connection.query_row("SELECT COUNT(*) FROM templates", [], |row| row.get(0))?;
        if template_count == 0 {
            seed_demo_workspace(&mut connection)?;
        }
        apply_alpha_migrations(&mut connection)?;

        Ok(Self {
            connection,
            database_path,
        })
    }

    pub fn bootstrap(&self) -> Result<WorkspaceBootstrap, RepositoryError> {
        let template = self.load_template(DEMO_TEMPLATE_ID)?;
        let instance = self.load_instance(DEMO_INSTANCE_ID)?;
        let validation = validate_instance(&template.fields, &instance.values);
        let summary = WorkspaceSummary {
            name: "Metadata Knowledge System Alpha Workspace".to_string(),
            generated_at: "Persistent local workspace".to_string(),
            templates: self.connection.query_row("SELECT COUNT(*) FROM templates", [], |row| row.get(0))?,
            instances: self.connection.query_row("SELECT COUNT(*) FROM instances", [], |row| row.get(0))?,
            fields: self.connection.query_row(
                "SELECT COUNT(*) FROM fields WHERE role != 'System Field'",
                [],
                |row| row.get(0),
            )?,
            prime_types: self.connection.query_row("SELECT COUNT(DISTINCT element) FROM templates", [], |row| row.get(0))?,
        };
        Ok(WorkspaceBootstrap {
            template,
            instance,
            summary,
            validation,
            database_path: self.database_path.clone(),
            persistent: true,
        })
    }

    pub fn update_instance_value(
        &mut self,
        instance_id: &str,
        field_key: &str,
        value: Value,
    ) -> Result<WorkspaceBootstrap, RepositoryError> {
        let (field_id, field_name, field_type, role, read_only): (String, String, String, String, bool) = self.connection.query_row(
            "SELECT f.id, f.name, f.field_type, f.role, f.read_only
             FROM instances i
             JOIN template_fields tf ON tf.template_id = i.template_id
             JOIN fields f ON f.id = tf.field_id
             WHERE i.id = ?1 AND f.field_key = ?2",
            params![instance_id, field_key],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?, row.get(4)?)),
        ).optional()?.ok_or_else(|| RepositoryError::Governance(format!("Unknown Field: {field_key}")))?;

        if read_only || role != "Ordinary Field" {
            return Err(RepositoryError::Governance(format!(
                "{field_name} is governed by the Template and cannot be edited from an Instance."
            )));
        }
        let value = canonicalise_field_value(&field_type, value).map_err(RepositoryError::Governance)?;
        let next_json = serde_json::to_string(&value)?;
        let transaction = self.connection.transaction()?;
        let previous_json: String = transaction.query_row(
            "SELECT value_json FROM instance_values WHERE instance_id = ?1 AND field_id = ?2",
            params![instance_id, field_id],
            |row| row.get(0),
        )?;
        transaction.execute(
            "UPDATE instance_values SET value_json = ?1 WHERE instance_id = ?2 AND field_id = ?3",
            params![next_json, instance_id, field_id],
        )?;
        transaction.execute(
            "INSERT INTO audit_log (action, instance_id, field_key, old_value_json, new_value_json)
             VALUES ('Update Instance Value', ?1, ?2, ?3, ?4)",
            params![instance_id, field_key, previous_json, next_json],
        )?;
        let completion_value: Option<String> = transaction
            .query_row(
                "SELECT iv.value_json
                 FROM instance_values iv
                 JOIN fields f ON f.id = iv.field_id
                 WHERE iv.instance_id = ?1 AND f.field_key = 'completedNote'",
                [instance_id],
                |row| row.get(0),
            )
            .optional()?;
        if completion_value.as_deref() == Some("true") {
            transaction.execute(
                "UPDATE instance_values
                 SET value_json = 'false'
                 WHERE instance_id = ?1 AND field_id = (SELECT id FROM fields WHERE field_key = 'completedNote')",
                [instance_id],
            )?;
            transaction.execute(
                "INSERT INTO audit_log (action, instance_id, field_key, old_value_json, new_value_json)
                 VALUES ('Reset Completion After Value Change', ?1, 'completedNote', 'true', 'false')",
                [instance_id],
            )?;
        }
        transaction.commit()?;
        self.bootstrap()
    }

    pub fn update_instance_notes(
        &mut self,
        instance_id: &str,
        notes: &str,
    ) -> Result<WorkspaceBootstrap, RepositoryError> {
        let transaction = self.connection.transaction()?;
        let previous: String = transaction.query_row(
            "SELECT notes FROM instances WHERE id = ?1",
            [instance_id],
            |row| row.get(0),
        )?;
        transaction.execute("UPDATE instances SET notes = ?1 WHERE id = ?2", params![notes, instance_id])?;
        transaction.execute(
            "INSERT INTO audit_log (action, instance_id, field_key, old_value_json, new_value_json)
             VALUES ('Update Instance Notes', ?1, NULL, ?2, ?3)",
            params![instance_id, serde_json::to_string(&previous)?, serde_json::to_string(notes)?],
        )?;
        transaction.commit()?;
        self.bootstrap()
    }

    pub fn set_instance_completion(
        &mut self,
        instance_id: &str,
        completed: bool,
    ) -> Result<WorkspaceBootstrap, RepositoryError> {
        let instance = self.load_instance(instance_id)?;
        let template = self.load_template(&instance.template_id)?;
        let validation = validate_instance(&template.fields, &instance.values);
        if completed && !validation.valid {
            let missing = validation
                .missing
                .iter()
                .map(|field| field.name.as_str())
                .collect::<Vec<_>>()
                .join(", ");
            return Err(RepositoryError::Governance(format!(
                "Completion is blocked by required Fields: {missing}."
            )));
        }

        let completed_field_id: String = self.connection.query_row(
            "SELECT id FROM fields WHERE field_key = 'completedNote'",
            [],
            |row| row.get(0),
        )?;
        let next_json = serde_json::to_string(&completed)?;
        let transaction = self.connection.transaction()?;
        let previous_json: String = transaction.query_row(
            "SELECT value_json FROM instance_values WHERE instance_id = ?1 AND field_id = ?2",
            params![instance_id, completed_field_id],
            |row| row.get(0),
        )?;
        transaction.execute(
            "UPDATE instance_values SET value_json = ?1 WHERE instance_id = ?2 AND field_id = ?3",
            params![next_json, instance_id, completed_field_id],
        )?;
        transaction.execute(
            "INSERT INTO audit_log (action, instance_id, field_key, old_value_json, new_value_json)
             VALUES ('Set Instance Completion', ?1, 'completedNote', ?2, ?3)",
            params![instance_id, previous_json, next_json],
        )?;
        transaction.commit()?;
        self.bootstrap()
    }

    pub fn integrity_audit(&self) -> Result<AuditReport, RepositoryError> {
        let foreign_key_errors: i64 = self.connection.query_row(
            "SELECT COUNT(*) FROM pragma_foreign_key_check",
            [],
            |row| row.get(0),
        )?;
        let missing_contract_values: i64 = self.connection.query_row(
            "SELECT COUNT(*)
             FROM instances i
             JOIN template_fields tf ON tf.template_id = i.template_id
             LEFT JOIN instance_values iv ON iv.instance_id = i.id AND iv.field_id = tf.field_id
             WHERE iv.instance_id IS NULL",
            [],
            |row| row.get(0),
        )?;
        let extraneous_contract_values: i64 = self.connection.query_row(
            "SELECT COUNT(*)
             FROM instance_values iv
             JOIN instances i ON i.id = iv.instance_id
             LEFT JOIN template_fields tf ON tf.template_id = i.template_id AND tf.field_id = iv.field_id
             WHERE tf.field_id IS NULL",
            [],
            |row| row.get(0),
        )?;
        let edit_boundary_errors: i64 = self.connection.query_row(
            "SELECT COUNT(*) FROM fields
             WHERE role IN ('System Field', 'Subtype Generating Field') AND read_only = 0",
            [],
            |row| row.get(0),
        )?;
        let incomplete_field_metadata: i64 = self.connection.query_row(
            "SELECT COUNT(*) FROM fields
             WHERE name = '' OR field_type = '' OR role = '' OR origin = '' OR definition = ''",
            [],
            |row| row.get(0),
        )?;
        let instance_ids = {
            let mut statement = self.connection.prepare("SELECT id FROM instances ORDER BY id")?;
            let rows = statement.query_map([], |row| row.get::<_, String>(0))?;
            rows.collect::<Result<Vec<_>, _>>()?
        };
        let mut invalid_completed_instances = 0;
        for instance_id in instance_ids {
            let instance = self.load_instance(&instance_id)?;
            let completed = instance.values.get("completedNote").and_then(Value::as_bool) == Some(true);
            if completed {
                let template = self.load_template(&instance.template_id)?;
                if !validate_instance(&template.fields, &instance.values).valid {
                    invalid_completed_instances += 1;
                }
            }
        }
        let contract_errors = missing_contract_values + extraneous_contract_values;
        let checks = vec![
            AuditCheck {
                name: "Storage foreign keys".to_string(),
                valid: foreign_key_errors == 0,
                detail: format!("{foreign_key_errors} SQLite foreign-key violations"),
            },
            AuditCheck {
                name: "Instance Field contracts".to_string(),
                valid: contract_errors == 0,
                detail: format!("{missing_contract_values} missing and {extraneous_contract_values} extraneous values"),
            },
            AuditCheck {
                name: "Governed edit boundary".to_string(),
                valid: edit_boundary_errors == 0,
                detail: format!("{edit_boundary_errors} governed Fields are incorrectly writable"),
            },
            AuditCheck {
                name: "Completion consistency".to_string(),
                valid: invalid_completed_instances == 0,
                detail: format!("{invalid_completed_instances} completed Instances contain blank required values"),
            },
            AuditCheck {
                name: "Field metadata completeness".to_string(),
                valid: incomplete_field_metadata == 0,
                detail: format!("{incomplete_field_metadata} Fields lack a Type, Role, introducer, or definition"),
            },
        ];
        Ok(AuditReport {
            valid: checks.iter().all(|check| check.valid),
            checks,
        })
    }

    fn load_template(&self, template_id: &str) -> Result<TemplateRecord, RepositoryError> {
        let mut template: TemplateRecord = self.connection.query_row(
            "SELECT id, name, version, parent_name, element, definition FROM templates WHERE id = ?1",
            [template_id],
            |row| {
                Ok(TemplateRecord {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    version: row.get(2)?,
                    parent: row.get(3)?,
                    element: row.get(4)?,
                    definition: row.get(5)?,
                    fields: Vec::new(),
                })
            },
        )?;
        let mut statement = self.connection.prepare(
            "SELECT f.id, f.field_key, f.name, f.field_type, f.role, f.origin, f.read_only, f.required, f.field_group, f.definition
             FROM template_fields tf
             JOIN fields f ON f.id = tf.field_id
             WHERE tf.template_id = ?1
             ORDER BY tf.position",
        )?;
        template.fields = statement
            .query_map([template_id], |row| {
                Ok(FieldDefinition {
                    id: row.get(0)?,
                    key: row.get(1)?,
                    name: row.get(2)?,
                    field_type: row.get(3)?,
                    role: row.get(4)?,
                    origin: row.get(5)?,
                    read_only: row.get(6)?,
                    required: row.get(7)?,
                    group: row.get(8)?,
                    definition: row.get(9)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(template)
    }

    fn load_instance(&self, instance_id: &str) -> Result<InstanceRecord, RepositoryError> {
        let mut instance: InstanceRecord = self.connection.query_row(
            "SELECT id, name, template_id, notes, source_name, source_kind, source_size FROM instances WHERE id = ?1",
            [instance_id],
            |row| {
                Ok(InstanceRecord {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    template_id: row.get(2)?,
                    notes: row.get(3)?,
                    source: SourceRecord {
                        name: row.get(4)?,
                        kind: row.get(5)?,
                        size: row.get(6)?,
                    },
                    values: Map::new(),
                })
            },
        )?;
        let mut statement = self.connection.prepare(
            "SELECT f.field_key, iv.value_json
             FROM instance_values iv
             JOIN fields f ON f.id = iv.field_id
             JOIN template_fields tf ON tf.field_id = f.id AND tf.template_id = (SELECT template_id FROM instances WHERE id = ?1)
             WHERE iv.instance_id = ?1
             ORDER BY tf.position",
        )?;
        let values = statement.query_map([instance_id], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
        })?;
        for value in values {
            let (key, value_json) = value?;
            instance.values.insert(key, serde_json::from_str(&value_json)?);
        }
        Ok(instance)
    }
}

#[derive(Clone, Copy)]
struct SeedField {
    key: &'static str,
    name: &'static str,
    field_type: &'static str,
    role: &'static str,
    origin: &'static str,
    read_only: bool,
    required: bool,
    group: &'static str,
}

fn seed_fields() -> Vec<SeedField> {
    vec![
        SeedField { key: "template", name: "Template", field_type: "link", role: "System Field", origin: "Base Template", read_only: true, required: false, group: "System" },
        SeedField { key: "templateVersion", name: "Template Version", field_type: "number", role: "System Field", origin: "Base Template", read_only: true, required: false, group: "System" },
        SeedField { key: "parentTemplate", name: "Parent Template", field_type: "link", role: "System Field", origin: "Base Template", read_only: true, required: false, group: "System" },
        SeedField { key: "element", name: "Element", field_type: "link", role: "System Field", origin: "Base Template", read_only: true, required: false, group: "System" },
        SeedField { key: "createdBy", name: "Created By", field_type: "link", role: "System Field", origin: "Base Template", read_only: true, required: false, group: "System" },
        SeedField { key: "completedNote", name: "Completed Note", field_type: "checkbox", role: "System Field", origin: "Base Template", read_only: true, required: false, group: "System" },
        SeedField { key: "documentDate", name: "Document Date", field_type: "link", role: "Ordinary Field", origin: "Document Template", read_only: false, required: true, group: "Provenance" },
        SeedField { key: "documentIssuer", name: "Document Issuer", field_type: "link", role: "Ordinary Field", origin: "Document Template", read_only: false, required: true, group: "Provenance" },
        SeedField { key: "acquisitionMethod", name: "Acquisition Method", field_type: "link", role: "Ordinary Field", origin: "Document Template", read_only: false, required: false, group: "Provenance" },
        SeedField { key: "documentType", name: "Document Type", field_type: "link", role: "Subtype Generating Field", origin: "Document Template", read_only: true, required: false, group: "Classification" },
        SeedField { key: "project", name: "Project", field_type: "link", role: "Ordinary Field", origin: "Hypothetical Load Template", read_only: false, required: true, group: "Relationships" },
        SeedField { key: "freightDocumentType", name: "Freight Document Type", field_type: "link", role: "Subtype Generating Field", origin: "Freight Document Template", read_only: true, required: false, group: "Classification" },
        SeedField { key: "permitNumber", name: "Permit Number", field_type: "text", role: "Ordinary Field", origin: "Temporary Trip Permit Template", read_only: false, required: true, group: "Permit" },
        SeedField { key: "effectiveDate", name: "Effective Date", field_type: "link", role: "Ordinary Field", origin: "Temporary Trip Permit Template", read_only: false, required: true, group: "Permit" },
        SeedField { key: "expirationDate", name: "Expiration Date", field_type: "link", role: "Ordinary Field", origin: "Temporary Trip Permit Template", read_only: false, required: true, group: "Permit" },
        SeedField { key: "carrier", name: "Carrier", field_type: "link", role: "Ordinary Field", origin: "Carrier Confirmation Template", read_only: false, required: true, group: "Permit" },
        SeedField { key: "permittedEquipment", name: "Permitted Equipment", field_type: "link", role: "Ordinary Field", origin: "Temporary Trip Permit Template", read_only: false, required: true, group: "Permit" },
        SeedField { key: "permittedRoute", name: "Permitted Route", field_type: "linkList", role: "Ordinary Field", origin: "Temporary Trip Permit Template", read_only: false, required: true, group: "Permit" },
        SeedField { key: "declaredWeightPounds", name: "Declared Weight Pounds", field_type: "number", role: "Ordinary Field", origin: "Temporary Trip Permit Template", read_only: false, required: true, group: "Permit" },
        SeedField { key: "taxableMiles", name: "Taxable Miles", field_type: "number", role: "Ordinary Field", origin: "Temporary Trip Permit Template", read_only: false, required: true, group: "Permit" },
        SeedField { key: "transactions", name: "Transactions", field_type: "linkList", role: "Ordinary Field", origin: "Temporary Trip Permit Template", read_only: false, required: true, group: "Relationships" },
        SeedField { key: "temporaryTripPermitType", name: "Temporary Trip Permit Type", field_type: "link", role: "Subtype Generating Field", origin: "Temporary Trip Permit Template", read_only: true, required: false, group: "Classification" },
    ]
}

fn ensure_field_definition_column(connection: &Connection) -> Result<(), RepositoryError> {
    let has_definition = {
        let mut statement = connection.prepare("PRAGMA table_info(fields)")?;
        let mut rows = statement.query([])?;
        let mut found = false;
        while let Some(row) = rows.next()? {
            let name: String = row.get(1)?;
            if name == "definition" {
                found = true;
                break;
            }
        }
        found
    };
    if !has_definition {
        connection.execute(
            "ALTER TABLE fields ADD COLUMN definition TEXT NOT NULL DEFAULT ''",
            [],
        )?;
    }
    Ok(())
}

fn apply_alpha_migrations(connection: &mut Connection) -> Result<(), RepositoryError> {
    const FIELD_NAVIGATION_METADATA: i64 = 1;
    let applied = connection
        .query_row(
            "SELECT version FROM schema_migrations WHERE version = ?1",
            [FIELD_NAVIGATION_METADATA],
            |row| row.get::<_, i64>(0),
        )
        .optional()?
        .is_some();
    if applied {
        return Ok(());
    }

    let transaction = connection.transaction()?;
    synchronise_alpha_field_registry(&transaction)?;
    transaction.execute(
        "INSERT INTO schema_migrations (version, name) VALUES (?1, ?2)",
        params![FIELD_NAVIGATION_METADATA, "field-navigation-metadata"],
    )?;
    transaction.commit()?;
    Ok(())
}

fn synchronise_alpha_field_registry(connection: &Connection) -> Result<(), RepositoryError> {
    for field in seed_fields() {
        connection.execute(
            "UPDATE fields
             SET name = ?2, field_type = ?3, role = ?4, origin = ?5, read_only = ?6,
                 required = ?7, field_group = ?8, definition = ?9
             WHERE field_key = ?1",
            params![
                field.key,
                field.name,
                field.field_type,
                field.role,
                field.origin,
                field.read_only,
                field.required,
                field.group,
                alpha_field_definition(field.key)
            ],
        )?;
    }
    Ok(())
}

fn alpha_field_definition(field_key: &str) -> &'static str {
    match field_key {
        "template" => "Records the exact Template associated with the Note. In a Template, this identifies the Template itself. In an Instance, this identifies the Template from which the Instance was created.",
        "templateVersion" => "Records the version number of the Template structure associated with the Note. This is used to track structural changes over time.",
        "parentTemplate" => "Records the direct parent Template from which a Template inherits.",
        "element" => "Records the Prime Type of the Note. This Field determines the top-level classification branch of the Note.",
        "createdBy" => "Records who created the Note.",
        "completedNote" => "Indicates whether the Note has been completed according to its intended structure.",
        "documentDate" => "Links the date associated with a Document.",
        "documentIssuer" => "Identifies the Entity that formally produced or released a Document as an authoritative record, communication, or instruction.",
        "acquisitionMethod" => "A field that explicitly connects to instances of the Acquisition Method Controlled Term.",
        "documentType" => "Defines the type of document.",
        "project" => "Identifies the Project to which a record pertains.",
        "freightDocumentType" => "Classifies a Freight Document according to the operational or commercial function it performs in the transportation of freight.",
        "permitNumber" => "Records the identifier assigned by an issuing authority to a permit.",
        "effectiveDate" => "Links the Date on which a time-bounded status, credential, agreement, or other matter becomes effective.",
        "expirationDate" => "Links the Date after which a time-bounded status, credential, agreement, or other matter ceases to be valid.",
        "carrier" => "Identifies the Entity acting as the carrier in relation to a record.",
        "permittedEquipment" => "Identifies the Equipment to which a permit applies.",
        "permittedRoute" => "Links the ordered Locations defining the route or jurisdictional segment covered by a permit.",
        "declaredWeightPounds" => "Records the declared operating weight, measured in pounds, for the Equipment or configuration to which a record pertains.",
        "taxableMiles" => "Records the mileage on which a tax, fee, or jurisdictional charge is calculated.",
        "transactions" => "Links the Transactions evidenced, authorised, requested, or otherwise documented by a record.",
        "temporaryTripPermitType" => "Classifies a Temporary Trip Permit according to a more specific credentialing function or operating condition.",
        _ => "",
    }
}

fn seed_demo_workspace(connection: &mut Connection) -> Result<(), RepositoryError> {
    let transaction = connection.transaction()?;
    transaction.execute(
        "INSERT INTO templates (id, name, version, parent_name, element, definition) VALUES (?1, ?2, 1, ?3, ?4, ?5)",
        params![
            DEMO_TEMPLATE_ID,
            "Temporary Trip Permit Template",
            "Freight Document Template",
            "Document",
            "Represents a Freight Document issued by a transportation authority to temporarily identify or credential specified Equipment for a defined jurisdictional trip, route, weight, or validity period."
        ],
    )?;
    let fields = seed_fields();
    for (position, field) in fields.iter().enumerate() {
        let field_id = format!("field-{}", field.key);
        transaction.execute(
            "INSERT INTO fields (id, field_key, name, field_type, role, origin, read_only, required, field_group, definition)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
            params![field_id, field.key, field.name, field.field_type, field.role, field.origin, field.read_only, field.required, field.group, alpha_field_definition(field.key)],
        )?;
        transaction.execute(
            "INSERT INTO template_fields (template_id, field_id, position) VALUES (?1, ?2, ?3)",
            params![DEMO_TEMPLATE_ID, field_id, position as i64],
        )?;
    }
    transaction.execute(
        "INSERT INTO instances (id, name, template_id, notes, source_name, source_kind, source_size)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![
            DEMO_INSTANCE_ID,
            "Northland Temporary Trip Permit TP 10482",
            DEMO_TEMPLATE_ID,
            "Fictional demonstration credential used to exercise governed Fields, source evidence, and completion checks.",
            "Northland Temporary Trip Permit TP 10482.pdf",
            "Fictional PDF document",
            "186 KB"
        ],
    )?;
    let values = vec![
        ("template", json!("Temporary Trip Permit Template")),
        ("templateVersion", json!(1)),
        ("parentTemplate", json!("Freight Document Template")),
        ("element", json!("Document")),
        ("createdBy", json!("Demonstration User")),
        ("completedNote", json!(false)),
        ("documentDate", json!("03-14-2026")),
        ("documentIssuer", json!("Northland Transport Authority")),
        ("acquisitionMethod", json!("Website Download")),
        ("documentType", json!("Freight Document")),
        ("project", json!("")),
        ("freightDocumentType", json!("Temporary Trip Permit")),
        ("permitNumber", json!("TP 10482")),
        ("effectiveDate", json!("03-14-2026")),
        ("expirationDate", json!("03-21-2026")),
        ("carrier", json!("Aster Freight Demonstration")),
        ("permittedEquipment", json!("Tractor 12 4581")),
        ("permittedRoute", json!(["East Border at Route 18", "North Border at Route 7"])),
        ("declaredWeightPounds", json!(76000)),
        ("taxableMiles", json!(184)),
        ("transactions", json!([])),
        ("temporaryTripPermitType", json!("")),
    ];
    insert_instance_values(&transaction, DEMO_INSTANCE_ID, values)?;
    transaction.execute(
        "INSERT INTO audit_log (action, instance_id, new_value_json) VALUES ('Seed Alpha Workspace', ?1, ?2)",
        params![DEMO_INSTANCE_ID, serde_json::to_string(&json!({ "fictional": true }))?],
    )?;
    transaction.commit()?;
    Ok(())
}

fn insert_instance_values(
    transaction: &Transaction<'_>,
    instance_id: &str,
    values: Vec<(&str, Value)>,
) -> Result<(), RepositoryError> {
    for (field_key, value) in values {
        transaction.execute(
            "INSERT INTO instance_values (instance_id, field_id, value_json)
             SELECT ?1, id, ?3 FROM fields WHERE field_key = ?2",
            params![instance_id, field_key, serde_json::to_string(&value)?],
        )?;
    }
    Ok(())
}

fn is_blank(value: &Value) -> bool {
    value.is_null()
        || value.as_str().is_some_and(str::is_empty)
        || value.as_array().is_some_and(Vec::is_empty)
}

fn validate_field_value(field_type: &str, value: &Value) -> Result<(), String> {
    if is_blank(value) {
        return Ok(());
    }
    let valid = match field_type {
        "checkbox" => value.is_boolean(),
        "number" => value.is_number(),
        "link" | "text" | "date" | "datetime" => value.is_string(),
        "linkList" | "textList" => value
            .as_array()
            .is_some_and(|items| items.iter().all(Value::is_string)),
        _ => false,
    };
    if valid {
        Ok(())
    } else {
        Err(format!("The supplied value does not match Field Type {field_type}."))
    }
}

fn canonicalise_field_value(field_type: &str, value: Value) -> Result<Value, String> {
    validate_field_value(field_type, &value)?;
    if !matches!(field_type, "linkList" | "textList") || is_blank(&value) {
        return Ok(value);
    }
    let mut seen = HashSet::new();
    let values = value
        .as_array()
        .expect("list Field validation guarantees an array")
        .iter()
        .filter_map(Value::as_str)
        .filter(|item| seen.insert((*item).to_string()))
        .map(|item| Value::String(item.to_string()))
        .collect::<Vec<_>>();
    Ok(Value::Array(values))
}

fn validate_instance(fields: &[FieldDefinition], values: &Map<String, Value>) -> CompletionValidation {
    let missing = fields
        .iter()
        .filter(|field| field.required)
        .filter(|field| values.get(&field.key).is_none_or(is_blank))
        .map(|field| MissingField {
            key: field.key.clone(),
            name: field.name.clone(),
        })
        .collect::<Vec<_>>();
    CompletionValidation {
        valid: missing.is_empty(),
        missing,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ordinary_value_persists() {
        let mut repository = Repository::open_in_memory().unwrap();
        repository
            .update_instance_value(DEMO_INSTANCE_ID, "permitNumber", json!("TP 20000"))
            .unwrap();
        assert_eq!(
            repository.bootstrap().unwrap().instance.values["permitNumber"],
            json!("TP 20000")
        );
    }

    #[test]
    fn system_and_subtype_fields_are_rejected() {
        let mut repository = Repository::open_in_memory().unwrap();
        let system_error = repository
            .update_instance_value(DEMO_INSTANCE_ID, "template", json!("Other Template"))
            .unwrap_err();
        let subtype_error = repository
            .update_instance_value(DEMO_INSTANCE_ID, "freightDocumentType", json!("Other Type"))
            .unwrap_err();
        assert!(system_error.to_string().contains("governed by the Template"));
        assert!(subtype_error.to_string().contains("governed by the Template"));
    }

    #[test]
    fn field_type_is_enforced() {
        let mut repository = Repository::open_in_memory().unwrap();
        let error = repository
            .update_instance_value(DEMO_INSTANCE_ID, "taxableMiles", json!("many"))
            .unwrap_err();
        assert!(error.to_string().contains("Field Type number"));
    }

    #[test]
    fn completion_remains_blocked_until_required_values_exist() {
        let mut repository = Repository::open_in_memory().unwrap();
        let error = repository
            .set_instance_completion(DEMO_INSTANCE_ID, true)
            .unwrap_err();
        assert!(error.to_string().contains("Project"));
        assert!(error.to_string().contains("Transactions"));
    }

    #[test]
    fn audit_records_changes() {
        let mut repository = Repository::open_in_memory().unwrap();
        repository
            .update_instance_notes(DEMO_INSTANCE_ID, "Reviewed during product test.")
            .unwrap();
        let count: i64 = repository
            .connection
            .query_row(
                "SELECT COUNT(*) FROM audit_log WHERE action = 'Update Instance Notes'",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(count, 1);
    }

    #[test]
    fn editing_a_completed_instance_reopens_it() {
        let mut repository = Repository::open_in_memory().unwrap();
        repository
            .update_instance_value(DEMO_INSTANCE_ID, "project", json!("Alpha Project"))
            .unwrap();
        repository
            .update_instance_value(DEMO_INSTANCE_ID, "transactions", json!(["Alpha Expense"]))
            .unwrap();
        repository
            .set_instance_completion(DEMO_INSTANCE_ID, true)
            .unwrap();
        repository
            .update_instance_value(DEMO_INSTANCE_ID, "taxableMiles", json!(185))
            .unwrap();
        assert_eq!(
            repository.bootstrap().unwrap().instance.values["completedNote"],
            json!(false)
        );
    }

    #[test]
    fn field_contract_retains_exact_order() {
        let repository = Repository::open_in_memory().unwrap();
        let fields = repository.bootstrap().unwrap().template.fields;
        assert_eq!(fields.first().unwrap().name, "Template");
        assert_eq!(fields.last().unwrap().name, "Temporary Trip Permit Type");
        assert_eq!(fields.len(), 22);
    }

    #[test]
    fn field_registry_supplies_navigation_metadata() {
        let repository = Repository::open_in_memory().unwrap();
        let fields = repository.bootstrap().unwrap().template.fields;
        assert!(fields.iter().all(|field| !field.definition.is_empty()));
        assert!(fields.iter().all(|field| field.id.starts_with("field-")));
        assert_eq!(
            fields.iter().find(|field| field.key == "project").unwrap().origin,
            "Hypothetical Load Template"
        );
        assert_eq!(
            fields.iter().find(|field| field.key == "carrier").unwrap().origin,
            "Carrier Confirmation Template"
        );
        let audit = repository.integrity_audit().unwrap();
        assert!(audit
            .checks
            .iter()
            .find(|check| check.name == "Field metadata completeness")
            .unwrap()
            .valid);
    }

    #[test]
    fn completion_validates_the_requested_instance() {
        let mut repository = Repository::open_in_memory().unwrap();
        repository
            .update_instance_value(DEMO_INSTANCE_ID, "project", json!("Known Project"))
            .unwrap();
        repository
            .update_instance_value(DEMO_INSTANCE_ID, "transactions", json!(["Known Transaction"]))
            .unwrap();
        repository
            .connection
            .execute(
                "INSERT INTO instances (id, name, template_id, notes, source_name, source_kind, source_size)
                 SELECT 'ins-demo-second', 'Second Permit', template_id, '', '', '', ''
                 FROM instances WHERE id = ?1",
                [DEMO_INSTANCE_ID],
            )
            .unwrap();
        repository
            .connection
            .execute(
                "INSERT INTO instance_values (instance_id, field_id, value_json)
                 SELECT 'ins-demo-second', field_id, value_json FROM instance_values WHERE instance_id = ?1",
                [DEMO_INSTANCE_ID],
            )
            .unwrap();
        repository
            .connection
            .execute(
                "UPDATE instance_values SET value_json = '\"\"'
                 WHERE instance_id = 'ins-demo-second'
                   AND field_id = (SELECT id FROM fields WHERE field_key = 'project')",
                [],
            )
            .unwrap();

        let error = repository
            .set_instance_completion("ins-demo-second", true)
            .unwrap_err();
        assert!(error.to_string().contains("Project"));
    }

    #[test]
    fn list_values_remove_exact_duplicates_without_reordering() {
        let mut repository = Repository::open_in_memory().unwrap();
        repository
            .update_instance_value(
                DEMO_INSTANCE_ID,
                "transactions",
                json!(["Expense A", "Expense A", "Expense B"]),
            )
            .unwrap();
        assert_eq!(
            repository.bootstrap().unwrap().instance.values["transactions"],
            json!(["Expense A", "Expense B"])
        );
    }

    #[test]
    fn integrity_audit_detects_an_exact_contract_gap() {
        let repository = Repository::open_in_memory().unwrap();
        repository
            .connection
            .execute(
                "DELETE FROM instance_values
                 WHERE instance_id = ?1
                   AND field_id = (SELECT id FROM fields WHERE field_key = 'permitNumber')",
                [DEMO_INSTANCE_ID],
            )
            .unwrap();
        let audit = repository.integrity_audit().unwrap();
        let contract = audit
            .checks
            .iter()
            .find(|check| check.name == "Instance Field contracts")
            .unwrap();
        assert!(!contract.valid);
        assert!(!audit.valid);
    }

    #[test]
    fn alpha_registry_migration_does_not_overwrite_later_edits() {
        let mut repository = Repository::open_in_memory().unwrap();
        repository
            .connection
            .execute(
                "UPDATE fields SET definition = 'Reviewed definition' WHERE field_key = 'permitNumber'",
                [],
            )
            .unwrap();
        apply_alpha_migrations(&mut repository.connection).unwrap();
        let definition: String = repository
            .connection
            .query_row(
                "SELECT definition FROM fields WHERE field_key = 'permitNumber'",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(definition, "Reviewed definition");
    }

    #[test]
    fn workspace_summary_counts_content_fields_only() {
        let repository = Repository::open_in_memory().unwrap();
        let bootstrap = repository.bootstrap().unwrap();
        assert_eq!(bootstrap.summary.fields, 16);
        assert_eq!(bootstrap.template.fields.len(), 22);
    }

    #[test]
    fn legacy_field_registry_gains_definition_column() {
        let connection = Connection::open_in_memory().unwrap();
        connection
            .execute_batch(
                "CREATE TABLE fields (
                   id TEXT PRIMARY KEY,
                   field_key TEXT NOT NULL UNIQUE,
                   name TEXT NOT NULL UNIQUE,
                   field_type TEXT NOT NULL,
                   role TEXT NOT NULL,
                   origin TEXT NOT NULL,
                   read_only INTEGER NOT NULL,
                   required INTEGER NOT NULL,
                   field_group TEXT NOT NULL
                 );",
            )
            .unwrap();
        ensure_field_definition_column(&connection).unwrap();
        let has_definition: bool = connection
            .prepare("PRAGMA table_info(fields)")
            .unwrap()
            .query_map([], |row| row.get::<_, String>(1))
            .unwrap()
            .any(|name| name.unwrap() == "definition");
        assert!(has_definition);
    }
}
