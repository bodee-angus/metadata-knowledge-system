# Application architecture

## Product boundary

The application manages Metadata Knowledge System workspaces. It is purpose-built for Templates, Fields, Instances, typed relationships, source Files, Notes, schema evolution, and integrity auditing. It does not reproduce a general-purpose Markdown editor.

## Current stack

- Tauri 2 desktop shell, initially targeting Windows.
- Vanilla JavaScript renderer and domain client for the first vertical slice.
- Rust command boundary for privileged persistence and governance operations.
- SQLite for Templates, ordered Fields, Instance values, Notes, completion state, schema migrations, and audit history.
- Ordinary directories for future source attachments.
- Human-readable Snapshot, Markdown, and JSON exports in later increments.

The domain model remains independent of the Windows shell so a later client can share its schema and validation rules.

## Governing model

### Templates

Templates define ordered Field contracts, inheritance, subtype generation, definitions, and naming rules. Structural editing belongs only in the Template workspace. The Alpha catalogues the complete 47-Template definition hierarchy and loads one exact ordered contract.

### Fields

Every loaded Field has a stable internal identifier, display name, Field Type, Field Role, definition, and introducing Template. Renaming a Field is a migration of one schema object. It is never a text edit inside an Instance.

The Field Registry is the authority for these properties. Field pages expose them and build reverse usage from exact contracts currently loaded. Complete system-wide usage awaits the Snapshot importer.

### Instances

Instances store values against Field identifiers. The interface renders labels from the Template contract and offers only controls appropriate to each Field Type. It cannot create, rename, remove, or reorder Fields.

### System Fields

`Template`, `Template Version`, `Parent Template`, `Element`, `Created By`, and `Completed Note` remain the six canonical System Fields inherited from Base Template. They are read-only, navigable Registry objects. Instance pages present their values through a separate System metadata panel rather than ordinary content editors.

Future relational storage may normalise some values into dedicated columns, but that implementation must preserve their canonical Field identities and must be treated as an explicit schema migration.

### Bases

A Base is the live collection for one Template branch. Its page derives parent and child Bases, Template scope, known content columns, and matching fixture Instances from the same schema catalogue. A branch with no exact imported contract shows only Fields whose introducing Templates are in its lineage; it does not borrow positions from an unrelated contract.

### Relationships

The production relationship model will store an immutable target Instance identifier with a foreign-key constraint. Renaming an Instance will change its display name without breaking incoming Links.

Alpha 0.2.1 does not claim that guarantee. Its editable Link values are text. Known fictional fixture names resolve to explicit fixture IDs for navigation; unmatched text receives a collision-resistant provisional route scoped to the source Field. A provisional target has no inferred Template or Prime Type and is not proof of referential integrity. Production import remains blocked until relational Link storage and resolution are implemented.

### Navigation

Structured references are typed before rendering. Templates, Fields, Instances, Bases, source Files, Field Types, and Field Roles use `#/<kind>/<identifier>` routes. Ordinary Links navigate to Instance pages; Template metadata navigates to Templates; Subtype Generating Fields navigate to Bases.

The same renderer is used in tables, Field rows, System metadata, breadcrumbs, badges, usage panels, relationship panels, completion blockers, Base columns, and global search. A known object opens a detail page. Incomplete fixture objects open honest catalogue summaries. Newly typed unresolved Link text opens a provisional page and is never assigned fabricated classification.

Object definitions remain prose unless a reference has been explicitly modelled as structured data. The renderer does not guess links from capitalisation or incidental words.

### Sources and Notes

Source Files remain ordinary Files. The future database will record their identity, checksum, media type, original name, storage location, and evidentiary relationships. The current File entry is fictional metadata only; no fixture PDF or checksum is supplied. Notes hold explanation outside reusable structured Fields.

## Transaction model

The intended mutation lifecycle is:

1. Read current schema and affected records.
2. Build an immutable operation plan.
3. Show consequences, validation warnings, and affected counts.
4. Require final authorisation.
5. Execute database changes inside one SQLite transaction.
6. Stage filesystem changes with a persistent recovery journal.
7. Validate the resulting workspace.
8. Preserve an audit entry and reversible operation details.

Alpha 0.2.1 implements this boundary for Instance values, Notes, completion, audit entries, and a one-time versioned Registry migration. Template mutations and filesystem recovery remain planned work.

## Integrity scope

The desktop audit measures SQLite foreign keys, exact Instance-to-Template Field contracts, governed read-only flags, completed-record required-value consistency, and loaded Field metadata completeness. It does not claim Link target integrity, source checksums, Snapshot parity, or migration safety before those facilities exist.

## Existing-vault migration

The importer will treat the latest complete Snapshot and live source vault as evidence. Its first action will be a read-only migration report. Only an authorised second phase may import Templates, Fields, Instances, relationships, Notes, Base definitions, and source Files into a new workspace. The original vault must remain untouched.

## Repository boundary

Application source, tests, build workflows, and fictional fixtures belong in GitHub. Personal databases, real records, attachments, credentials, exports, and backups do not.
