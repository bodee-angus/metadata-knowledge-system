# Application architecture

## Product boundary

The application manages one or more Metadata Knowledge System workspaces. It is purpose-built for Templates, Fields, Instances, typed relationships, source Files, Notes, schema evolution, and integrity auditing. It does not attempt to reproduce a general-purpose Markdown editor.

## Current stack

- Tauri 2 desktop shell, initially targeting Windows.
- Vanilla JavaScript user interface and domain client for the first vertical slice. TypeScript remains a later hardening option.
- Rust command boundary for privileged filesystem and database operations.
- SQLite for transactional Templates, ordered Fields, Instance values, Notes, completion state, and audit history. Relationship tables, operation plans, and recovery state follow in later increments.
- Ordinary directories for attached source Files, addressed by stable identifiers rather than filenames alone.
- Human-readable Snapshot, Markdown, and JSON exports.

The domain layer remains independent of the Windows shell so that a later mobile client can share the same schema and validation rules.

## Governing model

### Templates

Templates define ordered content Field contracts, inheritance, subtype generation, definitions, and naming rules. Structural editing is available only from the Template workspace. The Template library exposes the complete current definition hierarchy even when an exact imported Field contract is not yet present.

### Fields

Every Field has a stable internal identifier, display name, Field Type, Field Role, definition, and introducing Template. Renaming a Field is a migration of one stable schema object. It is never an arbitrary text edit inside an Instance.

### Instances

Instances store values against stable Field identifiers. The Instance interface renders labels from its Template and offers only controls appropriate to each Field Type. It cannot create, rename, remove, or reorder Fields.

### Application-managed state

The Obsidian vault represented Template identity, version, ancestry, Prime Type, authorship, and completion as six System Fields because Markdown frontmatter was the available storage mechanism. These properties are application state in the desktop product. They remain readable in the Alpha database as a compatibility layer, but they are excluded from Instance content, Template content contracts, the public Field Registry, global search, and Field navigation. The importer will normalise them into dedicated relational columns without presenting them as user content.

### Bases

A Base is the live collection for one Template branch. It includes Instances governed directly by its associated Template and by every descendant Template. A Base page derives its parent and child Bases, Template scope, known content columns, direct membership, descendant membership, and matching Instances from the same schema catalogue. It is therefore a working branch view, not a copied classification file.

### Relationships

Links are foreign-key relationships between Instance identifiers. Renaming an Instance changes its display identity without breaking relationships.

### Navigation

Every displayed domain reference is typed before it is rendered. Templates, Fields, Instances, Bases, source Files, Field Types, and Field Roles each receive a stable route of the form `#/<kind>/<identifier>`. Ordinary Links resolve to Instances and subtype classification resolves to Bases. Application-managed metadata is rendered through purpose-built interface elements rather than Field links. The renderer does not infer a target from presentation styling.

Field pages are Registry views. They expose the canonical definition, Type, Role, introducing Template, ordered Template usage, and Instance usage. The same route contract drives tables, breadcrumbs, badges, relationship panels, global search, and browser-style back and forward history.

An unresolved or partially imported target retains its stable route and is shown as an explicit summary. The interface does not invent metadata to make an incomplete target appear complete.

The Template and Instance sidebar destinations are collection workspaces. They show every object currently known to the application, support in-place filtering, and lead to individual detail routes. Opening a library never silently selects one arbitrary object.

### Sources and Notes

Source Files remain ordinary Files. The database records their identity, checksum, media type, original name, storage location, and owning or evidencing records. Notes hold explanation and commentary outside reusable structured Fields.

## Transaction model

1. Read the current schema and affected records.
2. Build an immutable operation plan.
3. Show consequences, validation warnings, and affected counts.
4. Require final authorisation.
5. Execute metadata changes inside one SQLite transaction.
6. Stage filesystem mutations with a persistent recovery journal.
7. Validate the resulting workspace before commit completion.
8. Preserve an audit entry and reversible operation details.

## Existing-vault migration

The importer will treat the latest complete Snapshot and live source vault as evidence. It will first create a read-only migration report, then import Templates, Fields, Instances, relationships, Notes, Base definitions, and source Files into a new application workspace. The original vault remains untouched during import.

## Repository boundary

Application source, tests, build workflows, and sample fixtures belong in GitHub. Personal workspace databases, attachments, real business records, credentials, exports, and backups do not belong in the source repository.
