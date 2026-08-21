# Application architecture

## Product boundary

Metadata Knowledge System is a dedicated, local Windows application for designing and operating a governed metadata system. It is not a Markdown editor and it does not depend on an Obsidian vault.

The application begins empty. Version 0.3.0 does not bundle or import the user's Snapshot, Templates, Fields, Instances, Notes, or documents. The user defines the system from inside the application.

## Current stack

- Tauri 2 provides the Windows desktop shell.
- The renderer is plain HTML, CSS, and JavaScript.
- Rust owns the privileged command boundary and SQLite access.
- SQLite is the runtime source of truth.
- The browser preview uses an isolated in-memory adapter and is never represented as persistent.

The Windows product-test database is:

```text
%APPDATA%\com.bodeeangus.metadataknowledgesystem\metadata-knowledge-system-v3.sqlite3
```

The former Alpha database, `metadata-knowledge-system.sqlite3`, is neither opened nor migrated. It remains recoverable until the user chooses what to do with it.

## Empty-first contract

A new version 3 database contains only its storage schema and migration ledger. Its first workspace response must report:

| Object | Count |
|---|---:|
| Templates | 0 |
| Fields | 0 |
| Instances | 0 |

There are no privileged example records, implicit root Templates, universal Fields, Snapshot records, or fictional navigation targets. Anything shown in a new workspace must be interface guidance, not domain data.

## Canonical object model

Every durable domain object has an immutable internal identifier and a mutable display name. Relationships store identifiers, never names.

| Object | Canonical identity | Mutable content |
|---|---|---|
| Template | Template ID | name, definition, parent, naming convention, ordered Field contract |
| Field | Field ID | name, definition, type, role and other Field metadata |
| Instance | Instance ID | name, Template association, Field values, Notes and completion state |
| Link value | target Instance ID | target display name is resolved live |
| Base | Template ID and descendant query | displayed columns and rows are derived live |

Names are not copied into each place they appear. A Field label in the Registry, a Template contract, an Instance editor, a Base column, a validation message, or search result is another view of the same Field row. Renaming from any editable appearance invokes one canonical rename operation by Field ID. When the transaction commits, the workspace is re-read and every view displays the new name without rewriting values or changing routes.

The same principle applies to Template and Instance names. A Link survives an Instance rename because it retains the target's immutable ID.

Version 0.3.0 refreshes all views in the active window after each committed command. Watching for writes from a second running window or an external process is not yet implemented.

## Templates and inheritance

A Template owns an ordered contract of Field IDs. A child Template's effective contract is derived from its lineage plus its own Fields. Reordering changes contract positions, not Field identities. Reusing a Field adds the existing Field ID to another contract.

Template pages and the hierarchy are projections of the same canonical rows. Parent relationships must be acyclic. A Template that still has child Templates or Instances cannot be removed through a mutation that would leave orphans.

## Fields and values

A Field definition is global. Editing its name or definition affects every Template and Instance surface that uses that Field. Field values remain associated with Field IDs.

The storage layer validates values according to their declared Field Type. Link and List of Links values use target Instance IDs. Ordered list values retain their order. Required-value and completion rules are evaluated against the effective Template contract.

## Instances

An Instance belongs to one Template by ID. The Instance editor derives its Fields from the Template contract and writes values by `(instance_id, field_id)`. It cannot manufacture a local Field definition disconnected from the Registry.

Instance names may be edited. All incoming Link displays update because they resolve the target name by ID. Deletion is restricted while incoming Links exist unless a future explicitly planned operation resolves those references.

## Bases

A Base is a live tabular projection, not a separately maintained note. For a selected Template it derives:

- the applicable Template branch;
- the effective ordered Field columns;
- matching Instances as rows;
- current Field and Instance names from canonical IDs.

A Field rename therefore changes the matching Base column immediately. An Instance rename changes its row and every Link display immediately.

Base headers are canonical Field links and support inline Field renaming. Each Base value cell provides an edit pencil that opens the same typed value editor used by the Instance page and commits by `(instance_id, field_id)`, so editing a cell immediately refreshes both projections.

Version 0.3.0 provides this canonical hierarchy projection only. Custom embedded or contextual Base definitions are not yet stored.

## Navigation

Structured objects use typed stable-ID routes:

```text
#/template/<template-id>
#/field/<field-id>
#/instance/<instance-id>
#/base/<template-id>
```

Clickable labels never infer identity from display text. Navigation history and search results retain the object kind and stable ID. A rename does not invalidate an existing route.

## Transaction and integrity model

Every mutation crosses one Rust command boundary and executes inside one SQLite transaction:

1. Validate identifiers, names, types, relationships, and deletion constraints.
2. Determine the affected canonical rows.
3. Perform the complete mutation.
4. Write its audit record in the same transaction.
5. Commit, or roll back all changes on any error.
6. Return a fresh workspace projection to the renderer.

SQLite foreign keys are enabled for every connection. Referential restrictions prevent operations that would leave dangling Template, Field, Instance, or Link references. A failed duplicate-name or dependency check must leave object counts, names, contracts, values, and audit history unchanged.

Application-level undo and filesystem recovery journals are separate future facilities. Transaction rollback means an uncommitted operation has no partial database effect; it does not presently promise an end-user undo button after a successful commit.

## Audit reporting

Governance status is unknown until an audit is actually run. The interface must not display a passed, healthy, synchronised, or verified state based on static fixture text.

An integrity report should state the checks actually executed and their measured counts, including foreign keys, dangling contract members, orphan values, and invalid Links. Empty is a valid audited workspace when all measured violations equal zero.

## Source and privacy boundary

The repository contains application source, tests, documentation, icons, and workflows only. It must not contain the supplied Snapshot, the prior fictional permit, copied user Templates or Instances, personal SQLite databases, attachments, exports, credentials, or backups.

Snapshot import is deliberately absent from 0.3.0. If import is added later, it must be an explicit, previewed, user-authorised migration into an empty or separately selected workspace. It may not silently seed first run.

The repository can serialise the current workspace and complete audit history as JSON, but 0.3.0 does not expose that command in the interface. The History screen reads the latest 250 entries for responsiveness. Source attachments and their UI are absent from 0.3.0; attachment copying, checksums, binary preview, and recovery journalling remain future storage work.

## Release boundary

The product-test installer is unsigned. Dependency inputs are locked by `package-lock.json` and `Cargo.lock`; CI tests both application layers before packaging. The artifact includes its checksum, source commit, workflow URL, toolchain versions, lockfile hashes, architecture, product-test instructions, and a release manifest stating the empty-first contract.
