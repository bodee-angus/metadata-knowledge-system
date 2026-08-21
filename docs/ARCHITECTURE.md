# Application architecture

## Product boundary

Metadata Knowledge System is a dedicated, local Windows application for designing and operating a governed metadata system. It is not a Markdown editor and does not depend on an Obsidian vault.

Version 0.4.0 does not bundle or import the user's Snapshot, Templates, Fields, Instances, Notes, or documents. The Snapshot informed behavior only. The user defines each new system from inside the application.

## Current stack

- Tauri 2 provides the Windows desktop shell.
- The renderer is plain HTML, CSS, and JavaScript.
- Rust owns the privileged command boundary, workspace lifecycle, and SQLite access.
- SQLite is the source of truth within each workspace.
- A small JSON catalog stores only workspace IDs and the active workspace ID.
- The browser preview uses one isolated in-memory adapter and is never represented as persistent.

## Visual and interaction system

The 0.4.0 renderer uses an Apple-inspired, platform-native visual language: system UI fonts, restrained hierarchy, translucent surfaces, readable spacing, light and dark themes, visible keyboard focus, and a reduced-motion mode. “Apple-inspired” describes the interaction and visual direction; the application is a Windows product and is not an Apple product.

Every list-selection workflow uses the same searchable picker rather than a mixture of native dropdowns and bespoke lists. This includes:

- parent Template;
- root naming convention;
- Field Type and Field Role;
- Template for an Instance;
- existing Field for a Template;
- single and ordered-list Link targets;
- finite value choices;
- active workspace.

The picker exposes combobox/listbox semantics, filters as the user types, supports Arrow Up, Arrow Down, Home, End, Enter, Escape, and ordinary button activation, closes when focus returns through Escape or the user clicks elsewhere, and retains stable IDs in hidden form values.

The left navigation width is stored as a local presentation preference. Pointer dragging and keyboard resizing change the CSS `--sidebar-width` value within bounded limits. This preference is not domain data and is not shared between workspaces.

## Empty-first contract

A fresh installation creates one workspace whose database contains only its storage schema and migration ledger. Every later **New Workspace** action also creates an independent blank database. Its first state must report:

| Object | Count |
|---|---:|
| Templates | 0 |
| Fields | 0 |
| Instances | 0 |

There are no privileged example records, implicit root Templates, universal Fields, Snapshot records, or fictional navigation targets. Interface guidance is not domain data.

An upgrade from 0.3 is intentionally different from a fresh installation: existing 0.3 data is preserved in its own workspace rather than replaced with an empty state. Creating another workspace still produces the exact `0 / 0 / 0` state.

## Workspace catalog and isolation

The installed application stores its catalog and managed databases under:

```text
%APPDATA%\com.bodeeangus.metadataknowledgesystem\workspace-catalog.json
%APPDATA%\com.bodeeangus.metadataknowledgesystem\workspaces\workspace_<32-hex-character-id>.sqlite3
```

The catalog contains a schema version, one active workspace ID, and an ordered list of registered workspace IDs. Names, summaries, and revisions are read from the workspace databases, so the catalog cannot become an alternate source of truth for domain metadata.

Workspace IDs are opaque, immutable identities. A filesystem path is derived only after validating the exact `workspace_` plus 32 hexadecimal-character format. Editable display names—including names containing spaces, slashes, dots, or other filename-sensitive characters—never participate in a path.

Each workspace owns a distinct SQLite connection and file. Its Templates, Fields, Instances, values, Links, revisions, and audit entries cannot be queried or linked from another workspace. Switching persists the active ID, opens the selected database, verifies that the database's internal ID matches the catalog ID, and then replaces the active repository. No former workspace remains attached.

Create, open, and rename return both the refreshed catalog and active workspace state. The renderer overlays the active descriptor with the latest canonical name, revision, and counts after ordinary commits, so the workspace manager cannot show a stale summary.

## Workspace deletion contract

Workspace deletion is a governed application-level operation:

1. Resolve a registered workspace by validated opaque ID.
2. Produce a read-only preview with Template, Field, Instance, and audit counts.
3. Block deletion of the active workspace.
4. Block deletion of the final workspace.
5. Require the previewed revision and the exact workspace ID as confirmation.
6. Stage the complete SQLite database family (`.sqlite3`, `-wal`, and `-shm`).
7. Atomically persist the catalog without the workspace.
8. Remove the staged files only after the catalog commit.

Startup reconciliation covers both crash boundaries. If the catalog still references a staged database, the files are restored. If the catalog no longer references it, the staged files are removed. Deletion never resolves a target from a display name or arbitrary path.

## 0.3 migration and rollback backup

When 0.4.0 starts without a workspace catalog, it looks for the 0.3 database:

```text
metadata-knowledge-system-v3.sqlite3
```

If present, the application copies the complete, closed SQLite family into managed staging before any current repository code opens it. Migrations, journal-mode changes, checkpointing, identity validation, and integrity validation run only against that managed copy. Once validated, it is moved into `workspaces/` under its existing internal workspace ID, cataloged once, and opened as the active workspace. Records are not merged into another database.

The original `metadata-knowledge-system-v3.sqlite3` family remains byte-for-byte untouched in the application-data root as a rollback backup. The Alpha 0.2.1 `metadata-knowledge-system.sqlite3` file is not cataloged, opened, migrated, or modified.

If a catalog is absent but valid managed workspace databases already exist, startup reconstructs the catalog from their validated internal IDs instead of creating or seeding domain records.

## Canonical object model

Every durable domain object has an immutable internal identifier and a mutable display name. Relationships store identifiers, never names.

| Object | Canonical identity | Mutable content |
|---|---|---|
| Workspace | Workspace ID | name and active selection |
| Template | Template ID | name, definition, parent, naming convention, ordered Field contract |
| Field | Field ID | name, definition, type, role, required status |
| Instance | Instance ID | name, Template association, Field values, Notes, completion state |
| Link value | target Instance ID | target display name is resolved live |
| Base | Template ID and descendant query | displayed columns and rows are derived live |

A Field label in the Registry, a Template contract, an Instance editor, a Base column, a validation message, or a search result is another view of the same Field row. Renaming any editable appearance invokes one canonical operation by Field ID. When the transaction commits, the workspace is re-read and every view displays the new name without rewriting values or changing routes.

The same principle applies to Template and Instance names. A Link survives an Instance rename because it retains the target's immutable ID.

## Templates and inheritance

A Template owns an ordered contract of Field IDs. A child Template's effective contract is derived from its lineage plus its own Fields. Reordering changes contract positions, not Field identities. Reusing a Field adds its existing ID to another contract.

Every Template detail page exposes **Define Child Template**, preselecting that Template as the parent. Parent relationships must be acyclic. A Template with child Templates or Instances cannot be removed through a mutation that would leave orphans. A genuine reparent operation revalidates the moved subtree against the new inherited contract.

## Fields and values

A Field definition is global within one workspace. Editing its name or definition affects every Template and Instance surface that uses that Field. Field values remain associated with Field IDs.

The storage layer validates values according to Field Type. Link and List of Links values use target Instance IDs from the same workspace. Ordered values retain order. Required-value and completion rules are evaluated against the effective Template contract.

Removing a Field's final Template membership previews and atomically prunes that now-unused canonical Field and its values. It cannot leave an orphan Registry entry.

## Instances

An Instance belongs to one Template by ID. The editor derives Fields from the effective Template contract and writes values by `(instance_id, field_id)`. It cannot manufacture a local Field definition disconnected from the Registry.

Instance names may be edited. Incoming Link displays update because they resolve the target by ID. Deletion is restricted while incoming Links exist.

## Bases

A Base is a live tabular projection, not a separately maintained record. For a selected Template it derives:

- the applicable Template branch;
- the selected Template's effective ordered Field columns;
- matching descendant Instances as rows;
- current Field, Template, and Instance names from canonical IDs.

Bases are available globally from `#/bases`, from every Template page, from the Template hierarchy, and from matching Instance context. A Base remains identified by its Template ID.

Base headers are canonical Field links and support inline renaming. Each value cell opens the same typed editor used by the Instance page and commits by `(instance_id, field_id)`.

Version 0.4.0 provides canonical hierarchy projections only. Custom contextual, filtered, sorted, grouped, or saved Base definitions are not yet stored.

## Navigation

Structured objects use typed stable-ID routes:

```text
#/template/<template-id>
#/field/<field-id>
#/instance/<instance-id>
#/base/<template-id>
```

Workspace-level destinations include Overview, Templates, Bases, Fields, Instances, and History. Clickable labels never infer identity from display text. Navigation history and search retain object kind and ID, so renames do not invalidate routes. Switching workspaces returns to Overview rather than retaining a route that may not exist in the newly active database.

## Transaction and integrity model

Every domain mutation crosses one Rust command boundary and executes inside one SQLite transaction:

1. Validate identifiers, names, types, relationships, and deletion constraints.
2. Determine the affected canonical rows.
3. Perform the complete mutation.
4. Write its audit record in the same transaction.
5. Commit, or roll back all changes on any error.
6. Return a fresh workspace projection to the renderer.

SQLite foreign keys are enabled for every connection. Referential restrictions prevent dangling Template, Field, Instance, or Link references. A failed duplicate-name, revision, dependency, or completion check leaves names, contracts, values, counts, and audit history unchanged.

Application-level undo is separate future work. Transaction rollback means an uncommitted operation has no partial effect; it does not promise an end-user undo button after a successful commit.

## Audit reporting

Governance status is unknown until an audit is run. The interface does not display a passed, healthy, synchronized, or verified state based on fixture text.

An integrity report states the checks actually executed, including foreign keys, dangling contract members, orphan values, and invalid Links. Empty is a valid audited workspace when every measured violation equals zero.

## Source and privacy boundary

The repository contains application source, tests, documentation, icons, and workflows only. It must not contain the supplied Snapshot, copied user objects, personal SQLite databases, attachments, exports, credentials, or backups.

Snapshot import is deliberately absent from 0.4.0. A future importer must be explicit, previewed, user-authorized, and scoped to a selected workspace; it may not seed first run.

The backend can serialize the active workspace and complete audit history as JSON, but 0.4.0 does not expose that command in the interface. History shows the latest 250 entries. Source-attachment copying, checksums, binary preview, and recovery journaling remain future storage work.

## Release boundary and limitations

The product-test installer is unsigned. Dependency inputs are locked by `package-lock.json` and `Cargo.lock`; CI tests both application layers before packaging. The artifact includes its installer checksum, source commit, workflow URL, toolchain versions, lockfile hashes, architecture, product-test instructions, and a release manifest.

Version 0.4.0 does not provide:

- Snapshot or Obsidian-vault import;
- source-attachment storage or UI;
- JSON export UI;
- saved custom Base configurations;
- committed-operation undo;
- cloud sync, external sync, multi-user editing, or multi-window subscriptions;
- workspace duplicate, archive, export, or restore UI;
- automatic backup scheduling or recovery verification;
- automatic updates or code signing.
