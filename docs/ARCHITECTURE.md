# Application architecture

## Product boundary

Clade is a dedicated, local Windows application for designing and operating a governed knowledge system. It is not a Markdown editor and does not depend on an Obsidian vault.

Version 0.9.0 does not bundle or import the user's Snapshot, Templates, Fields, Instances, Notes, documents, or attachments. A genuinely fresh install creates a removable generic Example Workspace, authored specifically to teach Clade, plus a separate blank workspace. Existing or recovered installations are never seeded.

## Current stack

- Tauri 2 provides the Windows desktop shell.
- The renderer is plain HTML, CSS, and JavaScript.
- Rust owns the privileged command boundary, workspace lifecycle, native file selection, managed attachment storage, Windows shell integration, and SQLite access.
- SQLite is the transactional metadata source of truth within an opened local working copy.
- Each workspace may connect one user-selected portable Workspace Folder containing readable files plus immutable, verified database revisions and audit history.
- A small local JSON catalog stores workspace IDs, the active workspace ID, and each connected portable folder. Domain metadata remains in the verified SQLite working copy and published vault snapshots, never duplicated into the catalog.
- The browser preview uses one isolated in-memory adapter and is never represented as persistent.

## Visual and interaction system

The 0.9.0 renderer uses an Apple-inspired, platform-native visual language: native system fonts, restrained hierarchy, 15-pixel body text, connected collection surfaces, light and dark themes, contrast-corrected accents, visible keyboard focus, and reduced-motion support. “Apple-inspired” describes the interaction and visual direction; Clade is a Windows product and is not an Apple product.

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

## Fresh-install example and blank-workspace contract

A genuinely fresh installation is detected only when no catalog, managed workspace database, or legacy v3 database exists. It creates:

- an active, removable **Example Workspace** containing a generic Person and Activity model, child Templates, reusable ordinary Fields, Temporal and Location Fields, a Link-list Field, a calculated Duration Function Field, populated Instances, intrinsic relationships, Notes, audit history, and a saved Analytics bar chart;
- a separate blank **My Workspace**, allowing the example to be switched away from and deleted through the ordinary governed workspace-removal flow.

Existing, upgraded, recovered, or already cataloged installations never receive example records. Reopening a fresh installation does not duplicate them. Every later **New Workspace** action creates an independent blank database whose first state reports:

| Object | Count |
|---|---:|
| User-defined Templates | 0 |
| Fields | 0 |
| User-defined Instances | 0 |
| Attachments | 0 |

The Example Workspace has no privileged behavior and may be edited or deleted like any other workspace. There are no implicit user root Templates, universal Fields, Snapshot records, bundled user attachments, or hidden navigation targets. Every workspace has the same eight protected Intrinsic Templates in a separate interface; they are system vocabulary, are excluded from user counts and inheritance trees, and initially have no Instances. A normal new workspace remains exactly blank from the user's ontology perspective.

An upgrade is intentionally different from a fresh installation: existing data is preserved in its own workspace rather than replaced with an empty state. Creating another workspace still produces the exact blank state.

## Workspace catalog and isolation

The installed application stores its catalog and managed data under:

```text
%APPDATA%\com.bodeeangus.metadataknowledgesystem\workspace-catalog.json
%APPDATA%\com.bodeeangus.metadataknowledgesystem\workspaces\workspace_<32-hex-character-id>.sqlite3
```

The catalog contains a schema version, one active workspace ID, an ordered list of registered workspace IDs, and an optional validated portable folder for each workspace. Names, summaries, revisions, and file records are read from the workspace database, so the catalog cannot become an alternate source of truth for domain metadata. A pre-0.8.0 `workspace_<id>.attachments` directory may remain beside a database as a retained migration backup.

Workspace IDs are opaque, immutable identities. An internal database path is derived only after validating the exact `workspace_` plus 32 hexadecimal-character format. Editable display names, including names containing spaces, slashes, dots, or other filename-sensitive characters, never determine those private paths.

Each workspace owns a distinct local SQLite working copy and portable folder. Its Templates, Fields, Instances, values, Links, attachments, revisions, and audit entries cannot be queried, linked, or shared from another workspace. A candidate folder is rejected when it overlaps Clade's private application-data storage or another configured folder. Switching verifies the workspace identity and portable head, refreshes the local working copy when a newer verified head exists, reconciles managed files, persists the active ID, and replaces the active repository. No former workspace remains attached. An offline folder leaves recovery bytes intact and makes synchronization-dependent operations fail clearly rather than silently creating a second history.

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

Startup reconciliation covers both crash boundaries. If the catalog still references staged private data, the database family and any staged active legacy directory are restored. If the catalog no longer references them, staged private data is removed. Deletion never resolves a target from a display name or arbitrary path. A portable Workspace Folder and any legacy migration backup are outside the deletion staging protocol and are never deleted with the local registration.

## Schema v6 migration and rollback backup

The current workspace schema version is 6. Migration 3 adds:

- `fields.allowed_target_template_id`, referencing the one allowed Template branch for a Link or List of Links Field;
- the `attachments` table, including immutable owner, original and managed names, MIME type, size, checksum, display order, status, and timestamps;
- indexes supporting target-Template and attachment queries.

Existing schema-v2 managed databases are upgraded transactionally. Existing non-Link Fields remain unaffected. Legacy Link Fields can temporarily have a null target in stored migration data, but the application requires a valid target Template before a new Link Field is created or an edited Link Field is committed. Existing Link values remain preserved.

Migration 4 adds the workspace-scoped `inbox_files` table, lifecycle ordering and status index, and the unowned Inbox-to-exclusive-attachment claiming boundary. Existing schema-v3 workspaces are upgraded transactionally without changing their Templates, Fields, Instances, values, attachments, or audit history.

Migration 5 adds canonical Function Field metadata, stable-ID formula dependencies, derived-value state, saved `analyses`, and Analysis dependencies. Existing ordinary Fields and values remain unchanged. Formula definitions and Analysis definitions are validated before commit, and every migration runs inside the same repository transaction and integrity boundary.

Migration 6 adds Template kind and intrinsic key metadata, Field semantic type, canonical intrinsic Instance keys, protected display names, and the `derived_relationships` table. It seeds eight reserved Intrinsic Template identities using internal storage names, so the globally unique stored names of existing user Templates are never rewritten and a user-defined `Time`, `Location`, `Date`, `Address`, `City`, or `State` remains unambiguous and untouched. No existing user Template or Instance is converted, merged, renamed, reparented, deleted, or reinterpreted.

Portable snapshots from supported older schemas are opened read-only, copied into an in-memory or private working database, migrated there, and integrity checked. The immutable portable source is not modified. Restoring a verified older snapshot applies the same migrations to the installed private working copy before it is exposed to the renderer.

When the application starts without a workspace catalog, it looks for the 0.3 database:

```text
metadata-knowledge-system-v3.sqlite3
```

If present, the complete, closed SQLite family is copied into managed staging before any current repository code opens it. Schema migration, journal-mode changes, checkpointing, identity validation, and integrity validation run only against that managed copy. Once validated, it is moved into `workspaces/` under its existing internal workspace ID, cataloged once, and opened as the active workspace. Records are not merged into another database.

The original `metadata-knowledge-system-v3.sqlite3` family remains byte-for-byte untouched in the application-data root as a rollback backup. The Alpha 0.2.1 `metadata-knowledge-system.sqlite3` file is not cataloged, opened, migrated, or modified.

If a catalog is absent but valid managed workspace databases already exist, startup reconstructs the catalog from their validated internal IDs instead of creating or seeding domain records.

## Portable vault publication and refresh

A portable vault marker is versioned and names one published head. Each head records the workspace ID, workspace revision, snapshot filename, snapshot SHA-256, parent snapshot SHA-256, and installation writer ID. The matching immutable revision record is stored beside the immutable SQLite image. Publication uses a temporary checkpoint image, file synchronization, checksum verification, and atomic marker replacement; the live local database, `-wal`, and `-shm` files are never copied directly into the portable folder.

Before any mutation in a connected workspace, Clade compares the current marker with the head last observed by this installation. A mismatch blocks the mutation and asks the user to refresh. Revision records form a parent-linked history. If synchronization creates two valid children of one parent, the vault has divergent leaves; Clade preserves all files and refuses automatic selection or merge.

Opening an existing folder verifies the marker, safe snapshot name, checksum, workspace identity, and revision before atomically installing a local working copy and catalog entry. Refresh applies the same checks before replacing the current cache. A local recovery revision newer than the portable head is preserved and blocks overwrite. A portable folder may therefore be transported by iCloud Drive, OneDrive, Dropbox, removable storage, or an ordinary filesystem copy without making cloud-specific APIs part of Clade's trust boundary.

When 0.8 or later first opens a workspace whose configured folder still has the 0.7 attachment-only marker, the populated local database is authoritative. Clade lays out the recorded files, checkpoints and verifies a portable database image, and upgrades the marker only after both are complete. The original database family and old attachment layout remain rollback material. Existing catalogs, recovered databases, and legacy v3 workspaces never trigger fresh-install example creation.

## Canonical object model

Every durable domain object has an immutable internal identifier. Names and definitions remain mutable because relationships use identifiers rather than display text.

| Object | Canonical identity | Mutable or derived content |
|---|---|---|
| Workspace | Workspace ID | name and active selection |
| User Template | Template ID | name, definition, parent, naming convention, ordered Field contract |
| Intrinsic Template | reserved Template ID + intrinsic key | protected display name and definition; never a user-inheritance parent or child |
| Field | Field ID | name, definition, type, role, required marker, allowed Link target Template |
| Function Field | Field ID | result type and stable-ID formula AST; dependency rows and values are derived |
| Field introduction | Template ID + Field ID | direct position and inherited reach |
| User Instance | Instance ID | name, Template association, Field values, Notes; completion is derived |
| Intrinsic Instance | Instance ID + Template-scoped canonical key | protected display name; created and reused from authoritative values |
| Link value | source Instance ID + Field ID + ordinal | target Instance ID; target display name is resolved live |
| Derived relationship | source Instance ID + target Instance ID + relation kind + optional Field ID | provenance explaining intrinsic containment or Field resolution |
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

## Intrinsic Templates and derived structure

Intrinsic Templates represent deterministic structure inherent in particular datatypes. Version 0.9.0 provides independent Year, Quarter, Month, Date, Country, State / Province, City, and Address concepts. They are first-class Template records for routing, Bases, search, Graph governance, and Link target contracts, but they do not participate in the user Template hierarchy and cannot be changed through ordinary create, edit, reparent, Field-membership, Instance-create, rename, reclassify, value-write, or delete operations.

Reserved IDs and `intrinsic_key` values establish identity. Internal stored names keep SQLite's pre-existing global name constraints intact, while protected display-name columns allow same-named user and intrinsic records to coexist. A unique `(template_id, canonical_key)` index prevents duplicate intrinsic entities within a workspace.

The containment sequence is represented by Instance relationships, not Template inheritance. A canonical Month Instance points to its Quarter, which points to its Year; an Address points to its City, then region, then country when those components are known. Each source Field resolution points from the user Instance to the most precise intrinsic leaf it resolved. Relationship rows retain their source Field and structured provenance.

Clearing or replacing a Temporal or Location value removes that Field's resolution edge transactionally. Shared canonical Instances and deterministic hierarchy edges are retained for safe reuse. Ordinary user data that resembles an intrinsic concept is never inferred as intrinsic or migrated automatically.

Version 0.9.1 corrects precise Location resolution: coordinates or a complete provider identity select an Address/place leaf even when broader geographic components are supplied. Existing canonical keys remain unchanged. Existing source relationships are corrected when their authoritative value is saved; this patch does not rewrite stored workspace history during opening.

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

A Temporal Field stores an ISO year, quarter, month, date, or date-time plus explicit precision. The authoritative value remains in the ordinary `(instance_id, field_id)` value record. One transaction validates and normalizes it, upserts the required canonical Year → Quarter → Month → Date Instances, and writes the source-to-leaf derived relationship. Function Fields treat Temporal input as date-time input without replacing the authoritative object.

The editor exposes all five precision levels. Round-trip editing preserves clock seconds, fractional seconds, UTC offsets, and additional authoritative metadata. Native validation checks the entire ISO value before mutation, including calendar bounds, clock components, offset syntax, and ASCII notation. Invalid input returns a governed error rather than panicking or committing a partial revision.

A Location Field stores a structured value with any available label, address line, city, region, postal code, country, country code, coordinates, provider, and provider ID. Partial locations are valid; Clade materializes only the geographic levels justified by the supplied data. Stable normalized keys enable deterministic offline reuse. The provider fields form a future integration seam, but version 0.9.0 performs no external geocoding and sends no location data outside the workspace.

A Link or List of Links Field must choose exactly one `allowed_target_template_id`. An eligible target Instance is one whose exact Template is that target or any recursive descendant. The renderer's searchable value picker is filtered to the same set enforced by the repository. A crafted request cannot bypass the constraint.

Retargeting a Link Field is validated against every existing Link value and is blocked if any target would become ineligible. Reclassifying a linked target Instance is likewise blocked if its new Template would violate an incoming Field constraint.

The allowed target Template is also linkable metadata on the Field detail page. It supports relationship discovery but does not itself create an inbound panel: only an actual stored Link value does.

## Derived Instance completion

`instances.completed` is a repository-maintained projection, not a user-editable switch. Manual completion updates are rejected.

An Instance is complete when every Field in its effective Template contract has a nonblank value. An empty contract satisfies that condition and is complete.

Blank text, `null`, and empty lists are incomplete. Numeric zero and checkbox `false` are populated. A Function Field is populated only when its typed calculation succeeds; a missing input or calculation error keeps the Instance incomplete. Completion is recomputed after value, formula, contract, Field-introduction, and classification changes and when an older workspace opens under schema v6. Adding an unfilled inherited Field reopens affected Instances; filling the final blank input completes them automatically after derived values recalculate.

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

## Relationship-depth Embedded Bases

An Instance page derives contextual inbound Bases from actual Link/List of Links values and derived intrinsic relationships that point toward that Instance. No backlink row or embedded-Base configuration is stored.

Traversal is an incoming breadth-first search with no hard-coded maximum. It records the shortest depth at which each Instance is reached, prevents cycles from re-entering the traversal, deduplicates the same Instance across converging paths, retains every equally short provenance path, and chooses a deterministic canonical path for the primary explanation. Direct relationships remain depth one.

Results are grouped by relationship depth and exact source Template. Each embedded Base contains only source Instances created from that exact Template, ordered newest first, and uses that exact Template's effective Field columns plus universal system metadata. The UI exposes a source-to-target path with relationship provenance, so indirect results remain explainable. Panels with no matching rows do not exist. Removing an authoritative Link or derived Field resolution removes that route on refresh.

## Files Inbox, Instances, and attachments

An Instance belongs to one Template by ID. The editor derives Fields from the effective contract and writes values by `(instance_id, field_id)`. It cannot manufacture a local Field definition disconnected from the Registry.

Every Instance can own zero or more attachments. There is no separate wrapper class: adding the first file gives an ordinary Instance managed file content without changing its Template identity.

Each workspace has an optional `filesDirectory` in its catalog descriptor. In 0.8 and later this path identifies a complete portable Workspace Folder, not merely an attachment directory. The renderer explains preservation before opening the native picker. **New Workspace** creates a blank database and portable vault only after a destination is selected. **Open Existing Folder** verifies and imports an existing vault. Cancelling a native picker returns no lifecycle result and leaves the current workspace and catalog unchanged.

An unconfigured workspace remains available for metadata work, but all direct import entry points are disabled or route back to setup. The backend also rejects imports without a configured folder. After connection, Files exposes **Copy Path**, **Open Folder**, **Refresh**, **Move Folder**, and **Disconnect**. Disconnect removes only the local association and preserves the vault and local recovery cache.

The selected root uses this external layout:

```text
<Workspace Folder>\
  About This Clade Vault.txt
  Inbox\
    File name.ext
  Attachments\
    Root Template\
      Child Template\
        Instance name\
          File name.ext
  Archive\
    Inbox\
    Attachments\
      <the same Template lineage and Instance structure>\
  .clade\
    workspace.json
    revisions\
      revision_<zero-padded-revision>_<checksum-prefix>.sqlite3
      revision_<zero-padded-revision>_<checksum-prefix>.sqlite3.json
    importing\
    deleting\
    recovery\
```

Visible names are sanitized for Windows. Equal names, case or Unicode collisions, reserved device names, and path-length pressure are resolved deterministically with bounded stable suffixes while the authoritative full IDs stay in SQLite and private metadata. File extensions are preserved. The `.clade` directory, marker, immutable revisions, and transaction subdirectories are private implementation details.

The workspace-level Files Inbox is an unowned staging area analogous to the former To Sort folder. The native desktop picker copies external files into the selected root's `Inbox` without modifying the originals. An Inbox file can be opened, revealed, archived, or atomically claimed by exactly one existing or newly created Instance. Claiming preserves its immutable file ID, moves it into the owner's readable Template lineage, removes it from Inbox, and creates the attachment ownership record in the same governed operation. It is never offered as attachable again.

Direct Computer-to-Instance import follows this lifecycle:

1. Open the native desktop multi-file picker before taking the repository lock.
2. Validate the expected revision and owning Instance.
3. Copy each selected regular file into isolated staging while calculating byte length and SHA-256.
4. Assign a stable Attachment ID and managed filename; preserve the original display filename.
5. Publish the bytes into the owning Instance's readable `Attachments/<Template lineage>/<Instance>` directory.
6. Insert every attachment record for the one owner in one SQLite transaction and audit the batch.
7. Roll back copied bytes if the metadata transaction fails.

A managed attachment has exactly one immutable owner and is never exposed as a selectable, shareable object. The external source remains untouched; the application thereafter operates on its managed copy. Active and archived order are explicit and contiguous. SQLite schema v4 also enforces immutable non-null ownership at the database boundary.

Images, PDFs, audio, and video receive inline Instance-page renderers through a scoped Tauri asset URL. Unsupported types receive a fallback card. **Open** uses the Windows shell or Linux `xdg-open` to launch the registered default application. **Open containing folder** selects the file through the native Windows shell API, or opens its parent directory in the Linux desktop file manager. The renderer never supplies a raw filesystem target; Rust resolves and validates the stable file record inside the active workspace first.

The Linux AppImage bundles WebKitGTK and multimedia dependencies against an Ubuntu 22.04 baseline. When launching a host desktop application from an AppImage, Clade uses `/usr/bin/xdg-open` and removes only bundle-owned library and module path entries from that child command. Host paths, Flatpak export directories, the desktop session, and Clade's own environment remain intact. The native startup check uses an extracted AppImage with explicit runtime paths, an isolated XDG data directory, Xvfb, and D-Bus; physical Bazzite graphics and desktop integration remain manual acceptance checks.

The Files page obtains the active workspace's validated root through an active-workspace-governed command. The catalog path is exposed to the renderer only through the workspace descriptor and is not part of WorkspaceState, audit history, or exports. Rust resolves every file operation from the active stable record and expected readable path, then validates containment before disclosing or opening it.

Archiving moves both metadata status and bytes into `Archive`, preserving the Template lineage and owner, with rollback if the coupled operation fails. Restore performs the reverse move. Permanent deletion is permitted only from Archive, stages the bytes under `.clade`, deletes metadata transactionally, and completes physical removal after commit. Startup reconciliation restores or finishes interrupted imports, state moves, and deletions without inventing records.

Users may copy a managed file out of the hierarchy in Explorer. They should not rename, move, or delete Clade-managed entries in place because the database governs their expected stable-ID paths. Unknown user-created files and directories in the selected root are ignored rather than imported, adopted, moved, or deleted.

Connecting or moving a folder runs a copy-first migration. Clade copies every recorded Inbox file and attachment, checkpoints the local database through SQLite's backup API, verifies byte lengths and SHA-256 checksums, publishes the portable head, and persists the folder only after the complete result is durable. The prior local database and former attachment hierarchy remain as backups. Publication-failure handling either restores the pre-operation local state or records a recoverable pending local revision; it never reports an uncommitted state while silently discarding user data.

A Workspace Folder can be local or managed by a user's cloud provider, including iCloud Drive for Windows. Clade never opens the cloud copy in WAL mode. Instead, a successful mutation publishes an immutable snapshot and a head whose parent is the previously observed checksum. Before editing, Clade confirms that the head has not changed. **Refresh** verifies and restores a newer head into the local cache. More than one valid leaf is a divergence: Clade preserves every revision and blocks automatic overwrite or merge.

Folder validation requires a real directory that is empty, a complete existing vault, or the same workspace's legacy attachment-only root during one-time migration. Folders cannot contain or be contained by Clade's application-data workspace directory, and configured folders cannot overlap one another. Symlink and traversal checks preserve the containment boundary.

An Instance cannot be deleted while any active or archived attachment references it. Removing a portable workspace from one installation removes its local catalog registration and working copy, but deliberately leaves the Workspace Folder and every remaining byte in place.

## Navigation

Structured objects use typed stable-ID routes:

```text
#/template/<template-id>
#/field/<field-id>
#/instance/<instance-id>
#/base/<template-id>
```

Workspace-level destinations include Overview, Templates, Intrinsic Templates, Bases, Fields, Instances, Analytics, Graph, Files, and History. The ordinary Templates tree and global Instances projection include user-defined records only; Intrinsic Templates and canonical Instances have their own protected views and Bases. Files contains Inbox, Attached, and Archive sections. Clickable labels never infer identity from display text. Navigation history and search retain object kind and ID, so renames do not invalidate routes. Switching workspaces returns to Overview rather than retaining a route that may not exist in the newly active database.

## Hardware-accelerated graph

`#/graph` projects the current workspace into user and intrinsic Template and Instance nodes. Edges represent user Template inheritance, Template-to-Instance governance, populated Instance Link/List of Links values, and derived Temporal/Location relationships. The projection deduplicates identical semantic edges without merging distinct canonical Fields or intrinsic provenance.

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

Snapshot import is deliberately absent from 0.9.0. A future importer must be explicit, previewed, user-authorized, and scoped to a selected workspace. The generic Example Workspace is authored in source and contains no Snapshot-derived names or records.

The backend can serialize the active workspace and complete audit history as JSON, but 0.9.0 does not expose that command in the interface. History shows the latest 250 entries.

## Release boundary and limitations

The product-test installer is unsigned. Dependency inputs are locked by `package-lock.json` and `Cargo.lock`; CI tests both application layers before packaging. The artifact includes its installer checksum, source commit, workflow URL, toolchain versions, lockfile hashes, architecture, product-test instructions, and a release manifest.

Version 0.9.0 does not provide:

- Snapshot or Obsidian-vault import;
- JSON export UI;
- saved custom Base filters, user-defined grouping, or layout configurations;
- committed-operation undo;
- simultaneous multi-user editing, semantic merging of divergent vault branches, or multi-window subscriptions; filesystem transport is provided by the user's local or cloud-synchronized folder while Clade verifies and coordinates portable revisions;
- workspace duplicate, archive, export, or restore UI;
- provider-backed location search, reverse geocoding, or automatic reconciliation of an existing user-designed geographic/temporal ontology with Intrinsic Templates;
- automatic backup scheduling or recovery-verification UI;
- automatic updates or code signing.
