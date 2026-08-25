# Application architecture

## Product boundary

Clade is a dedicated, local Windows application for designing and operating a governed knowledge system. It is not a Markdown editor and does not depend on an Obsidian vault.

Version 0.7.0 does not bundle or import the user's Snapshot, Templates, Fields, Instances, Notes, documents, or attachments. The Snapshot informed application behavior only. The user defines each new system from inside the application.

## Current stack

- Tauri 2 provides the Windows desktop shell.
- The renderer is plain HTML, CSS, and JavaScript.
- Rust owns the privileged command boundary, workspace lifecycle, native file selection, managed attachment storage, Windows shell integration, and SQLite access.
- SQLite is the metadata source of truth within each workspace.
- Each workspace may configure one user-selected external Workspace Files root containing its readable Inbox, active attachment, Archive, and private transaction-staging areas.
- A small JSON catalog stores workspace IDs, the active workspace ID, and each configured Workspace Files root. Domain metadata remains in SQLite.
- The browser preview uses one isolated in-memory adapter and is never represented as persistent.

## Visual and interaction system

The 0.7.0 renderer uses an Apple-inspired, platform-native visual language: native system fonts, restrained hierarchy, 15-pixel body text, connected collection surfaces, light and dark themes, contrast-corrected accents, visible keyboard focus, and reduced-motion support. “Apple-inspired” describes the interaction and visual direction; Clade is a Windows product and is not an Apple product.

Major collection shells share a 14-pixel radius token and a complete boundary. Table headers and rows are clipped by that outer shell, so Field Registry, Instances, Bases, lists, cards, hierarchy canvases, managed-file lists, fact grids, and related collection surfaces do not expose sharp outer corners. A table nested inside an already rounded parent can remain borderless to avoid a doubled frame.

The right rail is a collapsible Inspector, not a second content canvas. It displays concise secondary metadata such as stable identity, timestamps, governance, completion, and relationship counts, and disappears when the current route has nothing useful to inspect. At narrower supported widths it becomes an overlay drawer instead of being removed. Its application-wide collapsed state is stored as a presentation preference.

Asynchronous renderer operations expose a shared progress state and suppress duplicate commits. Startup failures render a persistent, retryable error surface without replacing the unread workspace with an apparently empty one. Route navigation moves focus to the new heading, while in-place refreshes attempt to preserve the user's control-level context.

Decorative object-type glyphs are not used as structural punctuation. The collapsible Template hierarchy uses conventional vertical and horizontal connector lines so ancestry and branch splits remain legible. Its width is adjustable with pointer dragging or keyboard controls and persists locally within bounded limits.

Section headings render as standalone titles. The shared heading surface does not accept or place helper captions on the heading baseline, preventing the small exponent-like annotations that previously appeared beside headings across Field, Instance, Files, and related views.

Every list-selection workflow uses the same searchable picker rather than a mixture of native dropdowns and bespoke lists. This includes:

- parent Template;
- root naming convention;
- Field Type and Field Role;
- allowed target Template for Link Fields;
- destination Template when moving a Field introduction;
- Template for an Instance;
- existing Field for a Template;
- single and ordered-list Link targets;
- finite value choices;
- active workspace.

The picker exposes combobox/listbox semantics, filters as the user types, supports Arrow Up, Arrow Down, Home, End, Enter, Escape, and ordinary button activation, and retains stable IDs in hidden form values. Multi-value pickers preserve explicit selection order.

Any dialog whose content contains a searchable picker automatically opts into the shared adaptive layout. Opening the picker expands the dialog from its natural form size to a viewport-safe width and a calculated height capped at 820 pixels and the available viewport. The picker becomes part of normal dialog flow; the dialog shell remains fixed while only the result list receives vertical overflow. Filtering and window resizing recalculate the allocation. Closing the picker removes the adaptive classes and inline measurements, restores the dialog's natural size, and preserves the established focus-return behavior. On an unusually short viewport where even the minimum usable result area cannot fit, a bounded dialog-scroll fallback prevents inaccessible controls.

Theme and accent settings are opened from the application chrome. The user can choose light or dark mode, choose any valid three- or six-digit hexadecimal accent through a colour well or text entry, and restore the default. The renderer derives readable accent variants and contrasting foreground colours. Theme, accent, and sidebar width are presentation preferences in local storage; they apply application-wide and do not become workspace metadata.

## Empty-first contract

A fresh installation creates one workspace whose database contains only its storage schema and migration ledger. Every later **New Workspace** action also creates an independent blank database. Its first state must report:

| Object | Count |
|---|---:|
| Templates | 0 |
| Fields | 0 |
| Instances | 0 |
| Attachments | 0 |

There are no privileged example records, implicit root Templates, universal Fields, Snapshot records, demonstration attachments, or fictional navigation targets. Interface guidance is not domain data.

An upgrade is intentionally different from a fresh installation: existing data is preserved in its own workspace rather than replaced with an empty state. Creating another workspace still produces the exact blank state.

## Workspace catalog and isolation

The installed application stores its catalog and managed data under:

```text
%APPDATA%\com.bodeeangus.metadataknowledgesystem\workspace-catalog.json
%APPDATA%\com.bodeeangus.metadataknowledgesystem\workspaces\workspace_<32-hex-character-id>.sqlite3
```

The catalog contains a schema version, one active workspace ID, an ordered list of registered workspace IDs, and an optional validated Workspace Files root for each workspace. Names, summaries, revisions, and file records are read from the workspace databases, so the catalog cannot become an alternate source of truth for domain metadata. A pre-0.7.0 `workspace_<id>.attachments` directory may remain beside a database as a retained migration backup.

Workspace IDs are opaque, immutable identities. An internal database path is derived only after validating the exact `workspace_` plus 32 hexadecimal-character format. Editable display names, including names containing spaces, slashes, dots, or other filename-sensitive characters, never determine those private paths.

Each workspace owns a distinct SQLite connection and selected Workspace Files root. Its Templates, Fields, Instances, values, Links, attachments, revisions, and audit entries cannot be queried, linked, or shared from another workspace. A candidate root is rejected when it contains or is contained by Clade's private application-data storage, or when it contains or is contained by another workspace's configured root. Switching persists the active ID, opens the selected database, verifies that the database's internal ID matches the catalog ID, attempts managed-file reconciliation, and then replaces the active repository. No former workspace remains attached. If an external or cloud-backed root is temporarily unavailable, metadata startup still succeeds and file commands report that the root is unavailable.

Create, open, and rename return both the refreshed catalog and active workspace state. The renderer overlays the active descriptor with the latest canonical name, revision, counts, and attachment totals after ordinary commits, so the workspace manager cannot show a stale summary.

## Workspace deletion contract

Workspace deletion is a governed application-level operation:

1. Resolve a registered workspace by validated opaque ID.
2. Produce a read-only preview with Template, Field, Instance, audit, attachment-count, and attachment-byte totals.
3. Block deletion of the active workspace.
4. Block deletion of the final workspace.
5. Require the previewed revision and exact workspace ID as confirmation.
6. Stage the complete SQLite database family (`.sqlite3`, `-wal`, and `-shm`). If the workspace never configured an external root, also stage its active private legacy attachment directory.
7. Atomically persist the catalog without the workspace.
8. Remove staged private metadata only after the catalog commit.

Startup reconciliation covers both crash boundaries. If the catalog still references staged private data, the database family and any staged active legacy directory are restored. If the catalog no longer references them, staged private data is removed. Deletion never resolves a target from a display name or arbitrary path. The user-selected external Workspace Files root, and any legacy internal migration backup retained after that root was configured, are outside the deletion staging protocol and are never deleted with the workspace.

## Schema v5 migration and rollback backup

The current workspace schema version is 5. Migration 3 adds:

- `fields.allowed_target_template_id`, referencing the one allowed Template branch for a Link or List of Links Field;
- the `attachments` table, including immutable owner, original and managed names, MIME type, size, checksum, display order, status, and timestamps;
- indexes supporting target-Template and attachment queries.

Existing schema-v2 managed databases are upgraded transactionally. Existing non-Link Fields remain unaffected. Legacy Link Fields can temporarily have a null target in stored migration data, but the application requires a valid target Template before a new Link Field is created or an edited Link Field is committed. Existing Link values remain preserved.

Migration 4 adds the workspace-scoped `inbox_files` table, lifecycle ordering and status index, and the unowned Inbox-to-exclusive-attachment claiming boundary. Existing schema-v3 workspaces are upgraded transactionally without changing their Templates, Fields, Instances, values, attachments, or audit history.

Migration 5 adds canonical Function Field metadata, stable-ID formula dependencies, derived-value state, saved `analyses`, and Analysis dependencies. Existing ordinary Fields and values remain unchanged. Formula definitions and Analysis definitions are validated before commit, and every migration runs inside the same repository transaction and integrity boundary.

When the application starts without a workspace catalog, it looks for the 0.3 database:

```text
metadata-knowledge-system-v3.sqlite3
```

If present, the complete, closed SQLite family is copied into managed staging before any current repository code opens it. Schema migration, journal-mode changes, checkpointing, identity validation, and integrity validation run only against that managed copy. Once validated, it is moved into `workspaces/` under its existing internal workspace ID, cataloged once, and opened as the active workspace. Records are not merged into another database.

The original `metadata-knowledge-system-v3.sqlite3` family remains byte-for-byte untouched in the application-data root as a rollback backup. The Alpha 0.2.1 `metadata-knowledge-system.sqlite3` file is not cataloged, opened, migrated, or modified.

If a catalog is absent but valid managed workspace databases already exist, startup reconstructs the catalog from their validated internal IDs instead of creating or seeding domain records.

## Canonical object model

Every durable domain object has an immutable internal identifier. Names and definitions remain mutable because relationships use identifiers rather than display text.

| Object | Canonical identity | Mutable or derived content |
|---|---|---|
| Workspace | Workspace ID | name and active selection |
| Template | Template ID | name, definition, parent, naming convention, ordered Field contract |
| Field | Field ID | name, definition, type, role, required marker, allowed Link target Template |
| Function Field | Field ID | result type and stable-ID formula AST; dependency rows and values are derived |
| Field introduction | Template ID + Field ID | direct position and inherited reach |
| Instance | Instance ID | name, Template association, Field values, Notes; completion is derived |
| Link value | source Instance ID + Field ID + ordinal | target Instance ID; target display name is resolved live |
| Base | selected Template ID and a live query | hierarchy groups, columns, and rows are derived live |
| Analysis | Analysis ID | name, description, source Template, grouping, measures, and chart preference |
| Attachment | Attachment ID | immutable owning Instance, metadata, order, active/archive status; bytes live in managed storage |

A Field label in the Registry, a Template contract, an Instance editor, a Base column, a validation message, or a search result is another view of the same Field row. Renaming any editable appearance invokes one canonical operation by Field ID. When the transaction commits, the workspace is re-read and every view displays the new name without rewriting values or changing routes.

The Field Registry projection displays **Created** and **Edited**, and sorts by the Field's immutable `created_at` timestamp newest first, then by stable Field ID. A rename or definition edit changes `updated_at` only and therefore cannot reorder the Registry. Migrated records without a usable creation timestamp sort after timestamped records rather than receiving invented dates. Its collection surface has no arbitrary fixed vertical limit or nested vertical scroller; it grows through the available content area and participates in page scrolling.

The same principle applies to Template and Instance names. A Link survives an Instance rename because it retains the target's immutable ID.

## Templates and inheritance

A Template owns an ordered contract of direct Field IDs. A child Template's effective contract is derived from its complete lineage plus its own direct Fields. Reordering changes positions, not identities. Reusing a Field adds its existing ID to another compatible branch without cloning the Field.

Every Template detail page exposes:

- **Edit Template**;
- **Define Child Template**, with the current Template preselected as parent;
- **Open Base**;
- **Create Instance**, with the current Template preselected;
- direct contract controls for adding, defining, ordering, and removing Fields.

Parent relationships must be acyclic. A Template with child Templates or Instances cannot be removed through a mutation that would leave orphans. A reparent operation revalidates the moved subtree against the new inherited contract.

After a successful Template deletion, the renderer discards the deleted stable ID from route and expansion state, re-reads the committed workspace, and rebuilds both Template trees from that current projection. The sidebar therefore cannot retain a stale branch or enter an invalid expansion state after deletion.

## Field introductions and movement

A Field may have one or more direct introductions on independent Template branches. Each introduction determines where that Field enters a lineage and which descendant Templates inherit it. The Field detail page shows both direct introductions and full reverse usage.

**Move introduction** moves one direct `(Template, Field)` declaration to another Template. The preview computes the resulting contracts before any write. The operation is blocked when:

- any populated value would be left on an Instance whose resulting Template contract no longer includes the Field;
- the destination already directly introduces or inherits the Field through a surviving introduction;
- the move would make another surviving descendant introduction redundant;
- the source and destination are the same or another structural constraint fails.

If allowed, the source declaration is removed, the Field is inserted into the destination's direct order, affected Template versions are advanced, and all still-governed values remain attached to their original `(Instance ID, Field ID)` pairs. Moving upward can expand the contract and make newly covered Instances incomplete. Moving downward is safe only when populated values outside the destination branch do not exist.

## Field types, constrained Links, and values

The storage layer validates values according to Field Type. Ordered values retain order. Link and List of Links values are stored as target Instance IDs in `instance_links`; ordinary typed values are stored by `(instance_id, field_id)`.

A Link or List of Links Field must choose exactly one `allowed_target_template_id`. An eligible target Instance is one whose exact Template is that target or any recursive descendant. The renderer's searchable value picker is filtered to the same set enforced by the repository. A crafted request cannot bypass the constraint.

Retargeting a Link Field is validated against every existing Link value and is blocked if any target would become ineligible. Reclassifying a linked target Instance is likewise blocked if its new Template would violate an incoming Field constraint.

The allowed target Template is also linkable metadata on the Field detail page. It supports relationship discovery but does not itself create an inbound panel: only an actual stored Link value does.

## Derived Instance completion

`instances.completed` is a repository-maintained projection, not a user-editable switch. Manual completion updates are rejected.

An Instance is complete when every Field in its effective Template contract has a nonblank value. An empty contract satisfies that condition and is complete.

Blank text, `null`, and empty lists are incomplete. Numeric zero and checkbox `false` are populated. A Function Field is populated only when its typed calculation succeeds; a missing input or calculation error keeps the Instance incomplete. Completion is recomputed after value, formula, contract, Field-introduction, and classification changes and when an older workspace opens under schema v5. Adding an unfilled inherited Field reopens affected Instances; filling the final blank input completes them automatically after derived values recalculate.

## Function Fields

A Function Field is a canonical Field with `field_type = function`, a declared result type, and a versioned formula abstract syntax tree. Formula Field references use immutable Field IDs rather than names, so renaming an input does not alter the calculation. Derived values are read-only projections and cannot be written through ordinary value operations.

The guided editor exposes typed operations for date and time duration, arithmetic, aggregation across list values, text combination, and comparisons. Creation and edits validate operation arity, input types, result type, dependency existence, every Template contract in which the Function Field appears, and the complete Function dependency graph. Cycles and dependencies outside any effective contract are rejected before mutation.

After a permitted change, derived values are recalculated in dependency order for every affected Instance within the transaction. A calculation failure is stored as derived error state for honest display and completion, not converted into an invented value.

## Bases

A Base is a live tabular projection, not a separately maintained record. For a selected Template it derives:

- the selected Template and its complete descendant branch;
- the selected Template's effective ordered Field columns, including ancestors and local introductions;
- exact Instance rows at each Template node;
- a recursively pruned Template group tree;
- current Field, Template, and Instance names from canonical IDs.

The root section contains only Instances whose exact Template is the selected Template. Each child group contains only exact Instances of that child; deeper descendants appear as nested groups. A completely empty branch is omitted, but an empty intermediate node is retained when a nonempty descendant requires its lineage. Template groups are ordered deterministically by name. Rows within each exact group are ordered by creation time newest first, with stable ID as a tie-breaker; records with no usable creation time follow recorded records.

Columns are deliberately limited to the selected Template's complete effective contract. Descendant-only Fields cannot become columns in an ancestor Base because not every row is governed by them.

Bases are available globally from `#/bases`, from every Template page, from the Template tree, and from matching Instance context. Headers are canonical Field links and support inline renaming. Each value cell opens the same typed editor used by the Instance page and commits by `(instance_id, field_id)`.

### Workspace-wide Instances projection

The global `#/instances` destination is a Base-like projection across every root Template branch rather than a flat record list. It builds a pruned recursive forest by applying the same grouping algorithm to every root and removing roots and branches with no Instances. Each group contains only Instances whose exact Template is that node; an empty intermediate ancestor remains when required to connect a populated descendant. Rows inside each exact group are sorted by creation time newest first with the same stable-ID tie-breaker. The collection has no fixed vertical cap or nested vertical scroller and expands through the available page height.

A workspace-wide forest cannot safely expose arbitrary Field columns because unrelated roots may have no common contract. Its universal columns are therefore **Instance**, **Exact Template**, **Completion**, **Created**, and **Edited**. Instance and Template cells retain canonical navigation. **Created** uses the immutable creation timestamp rather than last-modified time. Dedicated `#/base/<template-id>` views continue to expose the selected Template's effective Fields and typed cell editors.

Every dedicated and embedded Base also appends **Created** and **Edited** as universal system metadata. Those columns are not part of the selected Template's Field contract and therefore do not allow descendant-only user Fields to leak into ancestor Bases. Exact-group ordering continues to use **Created**; changing an Instance updates **Edited** without reordering it.

## Saved Analytics

An Analysis is a saved aggregate definition, not a copied result set. It selects one source Template branch, optional exact-Template or Field-value grouping, and a typed measure such as count, distinct count, sum, average, minimum, maximum, earliest, or latest. The source branch always includes the selected Template and every descendant Template.

Analysis definitions reference Templates and Fields by immutable ID. The repository validates source reachability, measure compatibility, and dependencies before commit. Deleting or changing a Field or Template reports dependent Analyses in impact preview and cannot silently leave a saved definition pointing at missing metadata.

The renderer evaluates each Analysis from the same normalized Instance and derived Function values used elsewhere in the workspace. Its detail view presents the headline result, an accessible native SVG bar or line chart when selected, and an exact-value table. Charts are a presentation of the aggregate result; they are never a second source of truth.

## Automatic embedded inbound Bases

An Instance page derives contextual inbound Bases by scanning actual Link and List of Links values that target that Instance. No backlink row or embedded-Base configuration is stored.

For each matching source value, the renderer uses the source Instance's exact Template as the panel identity. Every represented exact source Template receives a separate embedded Base. Multiple linking Fields from that exact Template share the panel, and a source Instance linked through more than one of those Fields appears once.

Each embedded Base contains only source Instances created from its exact Template, ordered newest first, and uses that exact Template's effective Field columns plus universal system metadata. It does not render an ancestor-to-descendant pseudo-hierarchy inside a combined panel. Panels with no matching rows do not exist. Removing the final authoritative Link removes the corresponding panel on refresh.

## Files Inbox, Instances, and attachments

An Instance belongs to one Template by ID. The editor derives Fields from the effective contract and writes values by `(instance_id, field_id)`. It cannot manufacture a local Field definition disconnected from the Registry.

Every Instance can own zero or more attachments. There is no separate wrapper class: adding the first file gives an ordinary Instance managed file content without changing its Template identity.

Each workspace has an optional `filesDirectory` in its catalog descriptor. On the first desktop bootstrap with no configured directory, the renderer opens an explanatory setup prompt with **Choose Folder** and **Not Now**. It does not open the native operating-system picker until the user chooses the setup action. New workspace creation presents the same explanation, then asks for a directory as part of the backend creation flow. Cancelling either native picker returns no lifecycle result and leaves the current workspace and catalog unchanged.

An unconfigured workspace remains available for metadata work, but all direct import entry points are disabled or route back to the explanatory setup prompt. The backend also rejects imports without a configured root. Existing managed-file open, reveal, archive, and restore commands remain record-governed. After configuration, the Files page exposes the current path with **Copy Path**, **Open Folder**, and **Change Folder**.

The selected root uses this external layout:

```text
<Workspace Files root>\
  Inbox\
    File name [stable-file-id].ext
  Templates\
    Root Template [stable-template-id]\
      Child Template [stable-template-id]\
        Instances\
          Instance name [stable-instance-id]\
            File name [stable-file-id].ext
  Archive\
    Inbox\
    Templates\
      <the same Template lineage and Instance structure>\
  .clade\
    workspace.json
    importing\
    deleting\
    recovery\
```

Every visible Template, Instance, and file segment combines a sanitised readable name with its full stable ID in brackets. The ID suffix prevents collisions between equal names, case variants, Unicode variants, and renames. File extensions are preserved. Windows-unsafe characters are replaced, whitespace is collapsed, and long display portions are bounded without changing identity. The `.clade` directory and its marker and transaction subdirectories are private implementation details.

The workspace-level Files Inbox is an unowned staging area analogous to the former To Sort folder. The native Windows picker copies external files into the selected root's `Inbox` without modifying the originals. An Inbox file can be opened, revealed, archived, or atomically claimed by exactly one existing or newly created Instance. Claiming preserves its immutable file ID, moves it into the owner's readable Template lineage, removes it from Inbox, and creates the attachment ownership record in the same governed operation. It is never offered as attachable again.

Direct Computer-to-Instance import follows this lifecycle:

1. Open the native Windows multi-file picker before taking the repository lock.
2. Validate the expected revision and owning Instance.
3. Copy each selected regular file into isolated staging while calculating byte length and SHA-256.
4. Assign a stable Attachment ID and managed filename; preserve the original display filename.
5. Publish the bytes into the owning Instance's readable `Templates/<lineage>/Instances/<instance>` directory.
6. Insert every attachment record for the one owner in one SQLite transaction and audit the batch.
7. Roll back copied bytes if the metadata transaction fails.

A managed attachment has exactly one immutable owner and is never exposed as a selectable, shareable object. The external source remains untouched; the application thereafter operates on its managed copy. Active and archived order are explicit and contiguous. SQLite schema v4 also enforces immutable non-null ownership at the database boundary.

Images, PDFs, audio, and video receive inline Instance-page renderers through a scoped Tauri asset URL. Unsupported types receive a fallback card. **Open** delegates to the Windows default application. **Show in Explorer** passes Explorer a separate selection switch and native file path so it selects the managed copy even when the path contains spaces. The renderer never supplies a raw filesystem target; Rust resolves and validates the stable file record inside the active workspace root first.

The Files page obtains the active workspace's validated root through an active-workspace-governed command. The catalog path is exposed to the renderer only through the workspace descriptor and is not part of WorkspaceState, audit history, or exports. Rust resolves every file operation from the active stable record and expected readable path, then validates containment before disclosing or opening it.

Archiving moves both metadata status and bytes into `Archive`, preserving the Template lineage and owner, with rollback if the coupled operation fails. Restore performs the reverse move. Permanent deletion is permitted only from Archive, stages the bytes under `.clade`, deletes metadata transactionally, and completes physical removal after commit. Startup reconciliation restores or finishes interrupted imports, state moves, and deletions without inventing records.

Users may copy a managed file out of the hierarchy in Explorer. They should not rename, move, or delete Clade-managed entries in place because the database governs their expected stable-ID paths. Unknown user-created files and directories in the selected root are ignored rather than imported, adopted, moved, or deleted.

Changing the selected root runs a copy-first migration. Clade copies every recorded Inbox file and attachment to its expected readable destination, verifies the recorded byte length and SHA-256, rolls back newly created destination files if verification fails, and persists the new root only after the complete copy succeeds. The prior root is retained. Selecting a root for a legacy workspace applies the same process to its private internal `.attachments` storage, which remains as a rollback backup after activation.

A selected root can be a local directory or a directory managed by a user's cloud provider, including iCloud Drive for Windows. Clade does not provide a sync engine, multi-writer coordination, or conflict resolution. The provider may synchronize the ordinary hierarchy, while each workspace's SQLite metadata remains in Clade's local application data. A temporarily missing external root does not block metadata startup. File commands fail clearly until the root is restored or changed.

Root validation requires a real directory that is empty or already marked for the same workspace. Roots cannot contain or be contained by Clade's application-data workspace directory, and roots for different workspaces cannot contain or overlap one another. Symlink and traversal checks preserve the containment boundary.

An Instance cannot be deleted while any active or archived attachment references it. Whole-workspace deletion removes the local catalog registration and private metadata database, but deliberately leaves the external Workspace Files root and every remaining byte in place.

## Navigation

Structured objects use typed stable-ID routes:

```text
#/template/<template-id>
#/field/<field-id>
#/instance/<instance-id>
#/base/<template-id>
```

Workspace-level destinations include Overview, Templates, Bases, Fields, Instances, Graph, Files, and History. Files contains Inbox, Attached, and Archive sections. Clickable labels never infer identity from display text. Navigation history and search retain object kind and ID, so renames do not invalidate routes. Switching workspaces returns to Overview rather than retaining a route that may not exist in the newly active database.

## Hardware-accelerated graph

`#/graph` projects the current workspace into Template and Instance nodes. Edges represent Template inheritance, Template-to-Instance governance, and populated Instance Link/List of Links values. The projection deduplicates identical semantic edges without merging distinct canonical Fields.

The renderer requests WebGL2 with `powerPreference: high-performance`, uploads positions into dynamic GPU buffers, and draws inside `requestAnimationFrame`. A fixed-timestep damped force simulation combines relation springs, spatial-grid repulsion, centering, cooling, and bounded velocity. Camera orbit, pan, and zoom remain independent of physics. Pause stops both simulation and rendering; resume and reset reheat deterministically.

Search, focus, selection, pointer hit testing, hover, and direct stable-ID navigation are part of the graph view. Clicking a node updates selection and reorients the camera target so that node occupies the centre of the 3D viewport without changing its simulated position or pinning it. The graph never contains generated fixture nodes. Unsupported WebGL2 produces an explicit fallback panel and leaves the rest of Clade functional.

## Transaction and integrity model

Every metadata mutation crosses one Rust command boundary and executes inside one SQLite transaction:

1. Validate identifiers, names, types, relationships, revision, and dependency constraints.
2. Determine the affected canonical rows and derived contracts.
3. Perform the complete metadata mutation.
4. Recompute affected completion state.
5. Write its audit record in the same transaction.
6. Commit, or roll back all metadata changes on any error.
7. Return a fresh workspace projection to the renderer.

SQLite foreign keys are enabled for every connection. Referential restrictions prevent dangling Template, Field, Instance, Link, or attachment-owner references. A failed duplicate-name, target-Template, revision, value-loss, dependency, or completion check leaves names, contracts, values, counts, and audit history unchanged.

Managed files require filesystem staging around the SQLite commit. Preparation, rollback, and startup reconciliation preserve the same user-visible all-or-nothing contract across process interruption.

Application-level undo is separate future work. Transaction rollback means an uncommitted operation has no partial effect; it does not promise an end-user undo button after a successful commit.

## Audit reporting

Governance status is unknown until an audit is run. The interface does not display a passed, healthy, synchronized, or verified state based on fixture text.

An integrity report states the checks actually executed, including foreign keys, dangling contract members, orphan values, invalid Links and allowed-target relationships, attachment records, file presence, file size, and SHA-256 checksums. Empty is a valid audited workspace when every measured violation equals zero.

## Source and privacy boundary

The repository contains application source, tests, documentation, icons, and workflows only. It must not contain the supplied Snapshot, copied user objects, personal SQLite databases, attachments, exports, credentials, or backups.

Snapshot import is deliberately absent from 0.7.0. A future importer must be explicit, previewed, user-authorized, and scoped to a selected workspace; it may not seed first run.

The backend can serialize the active workspace and complete audit history as JSON, but 0.7.0 does not expose that command in the interface. History shows the latest 250 entries.

## Release boundary and limitations

The product-test installer is unsigned. Dependency inputs are locked by `package-lock.json` and `Cargo.lock`; CI tests both application layers before packaging. The artifact includes its installer checksum, source commit, workflow URL, toolchain versions, lockfile hashes, architecture, product-test instructions, and a release manifest.

Version 0.7.0 does not provide:

- Snapshot or Obsidian-vault import;
- JSON export UI;
- saved custom Base filters, user-defined grouping, or layout configurations;
- committed-operation undo;
- Clade-provided cloud sync or conflict resolution, multi-user editing, or multi-window subscriptions; a Workspace Files root may still live in a user-managed cloud or iCloud Drive folder;
- workspace duplicate, archive, export, or restore UI;
- automatic backup scheduling or recovery-verification UI;
- automatic updates or code signing.
