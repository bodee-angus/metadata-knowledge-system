use crate::repository::{Operation, Repository, RepositoryError, WorkspaceState};
use serde_json::{json, Value};

const EXAMPLE_WORKSPACE_NAME: &str = "Example Workspace";

fn governance(message: impl Into<String>) -> RepositoryError {
    RepositoryError::Governance(message.into())
}

fn commit(repository: &mut Repository, operation: Operation) -> Result<WorkspaceState, RepositoryError> {
    let revision = repository.get_workspace_state()?.workspace.revision;
    Ok(repository.commit_operation(operation, revision)?.state)
}

fn template_id(state: &WorkspaceState, name: &str) -> Result<String, RepositoryError> {
    state.templates.iter().find(|template| template.name == name)
        .map(|template| template.id.clone())
        .ok_or_else(|| governance(format!("Example Template {name} was not created.")))
}

fn field_id(state: &WorkspaceState, name: &str) -> Result<String, RepositoryError> {
    state.fields.iter().find(|field| field.name == name)
        .map(|field| field.id.clone())
        .ok_or_else(|| governance(format!("Example Field {name} was not created.")))
}

fn instance_id(state: &WorkspaceState, name: &str) -> Result<String, RepositoryError> {
    state.instances.iter().find(|instance| instance.name == name)
        .map(|instance| instance.id.clone())
        .ok_or_else(|| governance(format!("Example Instance {name} was not created.")))
}

fn create_template(
    repository: &mut Repository,
    name: &str,
    definition: &str,
    parent_template_id: Option<String>,
) -> Result<String, RepositoryError> {
    let state = commit(repository, Operation::CreateTemplate {
        name: name.to_string(),
        definition: definition.to_string(),
        parent_template_id,
        naming_convention: "unique".to_string(),
    })?;
    template_id(&state, name)
}

fn create_field(
    repository: &mut Repository,
    name: &str,
    field_type: &str,
    definition: &str,
    template_id: &str,
    allowed_target_template_id: Option<String>,
) -> Result<String, RepositoryError> {
    let state = commit(repository, Operation::CreateField {
        name: name.to_string(),
        field_type: field_type.to_string(),
        allowed_target_template_id,
        role: "ordinary".to_string(),
        definition: definition.to_string(),
        required: true,
        template_id: Some(template_id.to_string()),
        position: None,
    })?;
    field_id(&state, name)
}

fn create_instance(
    repository: &mut Repository,
    template_id: &str,
    name: &str,
    notes: &str,
) -> Result<String, RepositoryError> {
    let state = commit(repository, Operation::CreateInstance {
        template_id: template_id.to_string(),
        name: name.to_string(),
        notes: notes.to_string(),
    })?;
    instance_id(&state, name)
}

fn set_value(
    repository: &mut Repository,
    instance_id: &str,
    field_id: &str,
    value: Value,
) -> Result<(), RepositoryError> {
    commit(repository, Operation::SetInstanceValue {
        instance_id: instance_id.to_string(),
        field_id: field_id.to_string(),
        value,
    })?;
    Ok(())
}

/// Populates a newly created repository with generic, removable learning data.
/// The strict blank-workspace guard prevents accidental insertion into an
/// existing or recovered user workspace.
pub(crate) fn populate_example_workspace(
    repository: &mut Repository,
) -> Result<WorkspaceState, RepositoryError> {
    let initial = repository.get_workspace_state()?;
    if initial.workspace.name != EXAMPLE_WORKSPACE_NAME
        || initial.workspace.revision != 0
        || initial.summary.templates != 0
        || initial.summary.fields != 0
        || initial.summary.instances != 0
        || initial.summary.analyses != 0
        || initial.summary.attachments != 0
        || initial.summary.attachment_bytes != 0
        || initial.summary.inbox_files != 0
        || initial.summary.inbox_file_bytes != 0
        || !initial.audit_entries.is_empty()
    {
        return Err(governance(
            "Example content can only be added to a new, empty Example Workspace.",
        ));
    }

    let person = create_template(
        repository,
        "Person",
        "A person who participates in activities.",
        None,
    )?;
    let activity = create_template(
        repository,
        "Activity",
        "A scheduled activity with a calculated duration.",
        None,
    )?;
    let meeting = create_template(
        repository,
        "Meeting",
        "A collaborative activity involving one or more people.",
        Some(activity.clone()),
    )?;
    let focus_session = create_template(
        repository,
        "Focus Session",
        "An uninterrupted block of individual work.",
        Some(activity.clone()),
    )?;

    let email = create_field(
        repository,
        "Email",
        "text",
        "The person's email address.",
        &person,
        None,
    )?;
    let role = create_field(
        repository,
        "Role",
        "text",
        "The person's role in the example team.",
        &person,
        None,
    )?;
    let start_time = create_field(
        repository,
        "Start Time",
        "temporal",
        "When the activity begins. Clade derives its Year, Quarter, Month, and Date.",
        &activity,
        None,
    )?;
    let end_time = create_field(
        repository,
        "End Time",
        "temporal",
        "When the activity ends.",
        &activity,
        None,
    )?;
    let participants = create_field(
        repository,
        "Participants",
        "linkList",
        "People participating in the activity.",
        &activity,
        Some(person.clone()),
    )?;
    let description = create_field(
        repository,
        "Description",
        "text",
        "A short description of the activity.",
        &activity,
        None,
    )?;
    let venue = create_field(
        repository,
        "Venue",
        "location",
        "Where the activity occurs. Clade derives its Country, State / Province, City, and Address.",
        &activity,
        None,
    )?;
    let state = commit(repository, Operation::CreateFunctionField {
        name: "Duration".to_string(),
        result_type: "duration".to_string(),
        formula: json!({
            "version": 1,
            "expression": {
                "kind": "call",
                "name": "duration_between",
                "args": [
                    { "kind": "field", "fieldId": start_time },
                    { "kind": "field", "fieldId": end_time }
                ]
            }
        }),
        role: "ordinary".to_string(),
        definition: "The elapsed time between Start Time and End Time, calculated automatically.".to_string(),
        required: true,
        template_id: Some(activity.clone()),
        position: None,
    })?;
    let duration = field_id(&state, "Duration")?;

    let alex = create_instance(
        repository,
        &person,
        "Alex Rivera",
        "Open this Instance to see structured values, notes, attachments, and embedded Bases.",
    )?;
    let sam = create_instance(
        repository,
        &person,
        "Sam Patel",
        "This sample record is linked to activities in the Graph and embedded Bases.",
    )?;
    set_value(repository, &alex, &email, json!("alex@example.com"))?;
    set_value(repository, &alex, &role, json!("Product Designer"))?;
    set_value(repository, &sam, &email, json!("sam@example.com"))?;
    set_value(repository, &sam, &role, json!("Engineer"))?;

    let weekly_planning = create_instance(
        repository,
        &meeting,
        "Weekly Planning",
        "This Meeting inherits every Field defined on Activity.",
    )?;
    let design_review = create_instance(
        repository,
        &meeting,
        "Design Review",
        "Linked people make this record visible in relational views and the Graph.",
    )?;
    let research = create_instance(
        repository,
        &focus_session,
        "Research Session",
        "Compare this child Template with Meeting in the Activity Base.",
    )?;

    for (id, start, end, people, text) in [
        (
            weekly_planning.as_str(),
            "2026-08-25T09:00",
            "2026-08-25T10:00",
            vec![alex.clone(), sam.clone()],
            "Plan the week's work and assign priorities.",
        ),
        (
            design_review.as_str(),
            "2026-08-25T13:30",
            "2026-08-25T14:15",
            vec![alex.clone(), sam.clone()],
            "Review the latest product design together.",
        ),
        (
            research.as_str(),
            "2026-08-26T10:00",
            "2026-08-26T12:00",
            vec![alex.clone()],
            "Explore approaches for the next product milestone.",
        ),
    ] {
        set_value(repository, id, &start_time, json!({"value":start,"precision":"datetime"}))?;
        set_value(repository, id, &end_time, json!({"value":end,"precision":"datetime"}))?;
        set_value(repository, id, &participants, json!(people))?;
        set_value(repository, id, &description, json!(text))?;
        set_value(repository, id, &venue, json!({
            "label":"Central Library",
            "addressLine":"10 West 14th Avenue Parkway",
            "city":"Denver","region":"Colorado","postalCode":"80204",
            "country":"United States","countryCode":"US"
        }))?;
    }

    commit(repository, Operation::CreateAnalysis {
        name: "Time by Activity Type".to_string(),
        description: "Compares total scheduled time across exact Activity Templates.".to_string(),
        source_template_id: activity,
        definition: json!({
            "version": 1,
            "filters": [],
            "groupBy": { "kind": "template" },
            "measures": [
                {
                    "id": "total-duration",
                    "label": "Total Duration",
                    "operation": "sum",
                    "fieldId": duration
                },
                {
                    "id": "activity-count",
                    "label": "Activities",
                    "operation": "count",
                    "fieldId": ""
                }
            ],
            "visualization": {
                "type": "bar",
                "measureId": "total-duration"
            }
        }),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temporary_database(label: &str) -> std::path::PathBuf {
        let stamp = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
        std::env::temp_dir().join(format!(
            "clade-{label}-{}-{stamp}.sqlite3",
            std::process::id()
        ))
    }

    #[test]
    fn example_workspace_covers_inheritance_links_functions_analytics_and_history() {
        let path = temporary_database("example-workspace");
        let mut repository = Repository::create_blank(path.clone(), EXAMPLE_WORKSPACE_NAME).unwrap();
        let state = populate_example_workspace(&mut repository).unwrap();

        assert_eq!(state.workspace.name, EXAMPLE_WORKSPACE_NAME);
        assert_eq!((state.summary.templates, state.summary.fields, state.summary.instances, state.summary.analyses), (4, 8, 5, 1));
        assert_eq!(state.summary.intrinsic_templates,8);
        assert_eq!(state.summary.intrinsic_instances,9);
        let activity = state.templates.iter().find(|item| item.name == "Activity").unwrap();
        let meeting = state.templates.iter().find(|item| item.name == "Meeting").unwrap();
        assert_eq!(meeting.parent_template_id.as_deref(), Some(activity.id.as_str()));
        assert_eq!(meeting.effective_field_ids.len(), 6);
        let duration = state.fields.iter().find(|item| item.name == "Duration").unwrap();
        assert_eq!(duration.field_type, "function");
        assert_eq!(duration.function_result_type.as_deref(), Some("duration"));
        let planning = state.instances.iter().find(|item| item.name == "Weekly Planning").unwrap();
        let derived = planning.values.iter().find(|item| item.field_id == duration.id).unwrap();
        assert_eq!(derived.value, json!(3_600_000.0));
        assert!(derived.derived && planning.completed);
        assert_eq!(state.analyses[0].name, "Time by Activity Type");
        assert!(state.derived_relationships.iter().any(|edge|edge.relation_kind=="temporal"&&edge.field_id.is_some()));
        assert!(state.derived_relationships.iter().any(|edge|edge.relation_kind=="location"&&edge.field_id.is_some()));
        assert!(!state.audit_entries.is_empty());
        assert!(repository.integrity_audit().unwrap().valid);

        drop(repository);
        let _ = fs::remove_file(path);
    }

    #[test]
    fn example_population_refuses_any_nonblank_or_misnamed_workspace() {
        let path = temporary_database("example-guard");
        let mut repository = Repository::create_blank(path.clone(), "User Workspace").unwrap();
        let error = populate_example_workspace(&mut repository).unwrap_err().to_string();
        assert!(error.contains("new, empty Example Workspace"));
        assert_eq!(repository.get_workspace_state().unwrap().workspace.revision, 0);

        drop(repository);
        let _ = fs::remove_file(path);
    }
}
