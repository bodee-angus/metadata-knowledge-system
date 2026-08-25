# Clade

Clade is a dedicated Windows application for creating and operating a live, governed knowledge system. It replaces the editable Markdown surface with canonical Templates, Fields, Instances, Links, Bases, managed files, visual graph exploration, and transactional operations.

## Version 0.7.0

Version 0.7.0 adds guided Function Fields and saved Analytics while preserving the complete Workspace Files and knowledge-system feature set:

- read-only **Function Fields** built with a guided calculation editor that references stable Field IDs, validates Template contracts, rejects dependency cycles, and recalculates every affected Instance atomically;
- duration calculations between Date or Date and time Fields, numeric and text operations, comparisons, list counts, typed results, human-readable duration display, and explicit calculation errors;
- a first-class **Analytics** workspace for saved aggregate questions across a Template and all descendants, with optional grouping, typed measures, summary results, accessible bar or line charts, and exact-value tables;
- schema-v5 persistence for formula definitions, dependencies, derived values, saved Analyses, Analysis dependencies, transactional previews, audits, and migration from every supported older workspace;

- plain section headings throughout the application, without inline helper or exponent-style text;
- click-to-centre Graph selection that reorients the 3D view around the chosen node;
- immediate, stable Template-tree reconstruction after a successful Template deletion;
- full-height Field Registry and global Instances tables that use the page's available vertical space instead of an arbitrary inner scroll box;
- separate embedded inbound Bases for each exact source Template, without a pseudo-hierarchy inside a combined panel;
- one user-selected **Workspace Files** root per workspace, with a first-run explanation, native folder selection, and Copy Path and Open Folder controls;
- a readable `Inbox`, `Templates/<lineage>/Instances/<instance>`, and `Archive` hierarchy whose stable-ID suffixes keep equal names collision-safe;
- verified root changes and legacy-file migration that retain the prior folder as a backup, plus isolation rules that reject application-data and cross-workspace overlap;
- corrected Windows Explorer selection for managed file paths containing spaces, while retaining collision-safe physical filenames and workspace isolation;
- a more restrained Apple-inspired interface with larger body text, cohesive 14-pixel rounded collection shells, light and dark themes, and a configurable contrast-safe accent colour;
- icon-free name editing by double-click, automatic save when focus leaves the editor, and F2 keyboard access;
- completion that treats an empty Field contract as complete and otherwise requires every Field value;
- continuously rendered force-directed Graph motion, readable node labels, short strong links, strong repulsion, and direct node dragging;
- visible connector rails on both Template trees, compact aligned Base-directory rows, quieter subtype grouping inside Bases, and cleaner Files headings;
- a corrected adaptive target-Template picker that always reserves visible candidate space, even in a tall edit form;
- workflow-ordered navigation, route-aware content widths, sticky table headings, and explicit current-page orientation;
- visible progress for asynchronous work, dismissible accessible notifications, route-sensitive focus restoration, a keyboard skip link, and a persistent retryable workspace-open error state;
- a responsive Inspector drawer that remains available at the supported minimum window size instead of disappearing, plus viewport-aware sidebar clamping;
- the monochrome Structural Rail mark, native Clade installer identity, and a collapsible metadata Inspector that stays out of the primary workflow;
- a horizontally resizable sidebar and a collapsible Template tree drawn with conventional parent/child connector lines;
- one keyboard-accessible searchable picker everywhere the user chooses from a list;
- adaptive searchable dialogs that expand within the available viewport, reserve scrolling for long result lists, and return to their natural size when the picker closes;
- a workspace-wide Instances view presented as a pruned recursive Template forest with exact-Template groups and newest-first rows;
- recursive Bases that group exact Instance rows by Template lineage, hide empty branches, and sort each group newest first;
- automatic, nonempty embedded Bases on an Instance when other Instances actually link to it;
- required target-Template constraints for Link and List of Links Fields, including every descendant of the chosen target;
- safe movement of a Field's direct introduction between Templates without losing populated values;
- automatic Instance completion derived from the complete effective Field contract;
- **Create Instance** on every Template detail page;
- a first-class **Files** workspace with an unowned Inbox, owned attachments, and a recoverable Archive;
- any number of exclusively owned managed attachments on every Instance, with inline media, Windows open/reveal controls, ordering, restore, and deliberate permanent deletion;
- a hardware-accelerated WebGL2 **Graph** with live Template inheritance, Template-to-Instance governance, and Instance Link relationships.

A fresh installation creates one blank workspace. Every newly created workspace also begins with exactly:

- 0 Templates;
- 0 Fields;
- 0 Instances;
- 0 attachments;
- no imported Snapshot;
- no fictional records or predefined ontology.

The supplied Snapshot informed application behavior only. None of its Templates, Fields, Instances, Notes, documents, or files are bundled.

## One live system

Each Template, Field, and Instance has one stable internal ID and one canonical, editable name. Every displayed name is a live view of the same object.

Renaming a Field from its Registry page, a Template contract, an Instance property label, or a Base column performs the same transaction by Field ID. Every surface then displays the canonical name while values, Links, routes, and attachments remain attached to stable IDs.

The application provides:

- empty-state onboarding and native creation flows;
- a navigable Template hierarchy with inherited and direct Field contracts;
- a global Field Registry with definitions, types, direct introductions, allowed Link targets, reverse usage, and deterministic newest-first creation order;
- Instance creation from both the global Instances page and every specific Template page;
- typed value editing and ID-backed single and ordered-list Links;
- guided Function Fields whose derived values remain read-only and participate in automatic completion;
- saved Analytics that aggregate a Template branch into summaries, charts, and exact-value tables;
- a workspace-wide grouped Instance index, live recursive Template Bases, and derived inbound relationship views;
- clickable structured labels, stable-ID routes, Back and Forward history, and `Ctrl+K` search;
- a searchable, navigable 3D force graph whose nodes and edges are projected from the same live workspace state;
- impact review and confirmation for structural and destructive changes;
- transactional SQLite persistence, referential restrictions, integrity checks, managed file storage, and audit history.

“Live” means every successful operation refreshes every relevant view in the active application window from the same canonical workspace database. It does not mean Clade-provided cloud synchronization or conflict resolution, multi-user editing, or a second-window change subscription.

## Templates, Fields, Links, and completion

A child Template inherits the complete ordered contract of its ancestors. A Field can be reused on independent branches without duplicating its canonical identity.

The Field Registry is ordered by immutable creation time, newest first. Renaming or otherwise editing an older Field does not move it; equal timestamps use stable Field ID order, and legacy Fields without a usable timestamp follow recorded Fields. Its collection surface grows with the available page height, so the page owns vertical scrolling instead of trapping rows in an arbitrarily short inner box.

The Field detail page lists each Template that directly introduces the Field. **Move introduction** can move one such declaration to another Template, including upward to a parent or downward to a child. The impact review blocks the operation if any populated Instance value would fall outside the resulting effective contracts or if the move would create a redundant declaration. Covered values remain attached to the same Field IDs.

Every Link or List of Links Field must identify one allowed target Template. Its value picker contains only Instances of that Template or any descendant Template. Changing the target constraint is blocked if an existing Link would become invalid.

Completion is not manually set. An Instance is complete exactly when every Field in its effective Template contract has a populated value. An empty contract is therefore complete. Adding or moving a Field can reopen affected Instances, while filling the final blank value completes them automatically. `false` and `0` are populated values, while blank text and empty lists are not.

## Recursive and embedded Bases

A Base is a live projection identified by a Template ID. It includes Instances governed by the selected Template and every descendant Template, but it is not a flat list.

- exact Instances of the selected Template appear at the root;
- child and deeper descendant groups follow the Template hierarchy recursively;
- each group contains only Instances of that exact Template;
- empty branches are omitted, while an otherwise empty intermediate ancestor remains when it contains a nonempty descendant;
- rows inside each exact group are sorted by creation time, newest first, with a stable-ID tie-breaker;
- columns are the selected Template's complete effective contract, including its inherited and directly introduced Fields, so descendant-only Fields do not leak into the parent Base.

The global **Instances** destination applies the same pruning, exact-Template grouping, retained-intermediate-ancestor, and newest-first rules across every populated root branch in the workspace. Because unrelated root branches do not share one Field contract, this workspace-wide view uses universal columns: **Instance**, **Exact Template**, **Completion**, **Created**, and **Edited**. Dedicated Template Bases remain the place for effective Field columns and typed cell editing. Like the Field Registry, the collection fills the available page height and leaves vertical scrolling to the page.

**Created** and **Edited** are universal system columns on the Field Registry and every full or embedded Base. They do not become user-defined Fields or weaken the shared-contract rule. Sorting follows **Created**; an edit refreshes **Edited** without moving the row.

When an Instance is the actual target of one or more Link values, its detail page automatically shows nonempty embedded inbound Bases. Each exact source Template receives its own panel containing only linked Instances created from that Template. Multiple linking Fields from the same exact Template share the panel, and a source Instance linked through more than one of them appears once. The authoritative relationship remains the outbound Link value; no second backlink is stored or edited.

## Files and managed attachments

Each workspace uses one user-selected **Workspace Files** root. On the first desktop launch of an unconfigured workspace, Clade explains what it will create and offers **Choose Folder** or **Not Now** before opening a native folder picker. New workspace creation presents the same explanation as part of its creation flow. Metadata remains available if setup is postponed, but **Import to Inbox** and **Import from Computer** remain blocked until a root is configured.

The visible hierarchy is designed to remain understandable in File Explorer:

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
      <the same lineage and Instance structure>\
```

Readable names are sanitised for Windows, while full stable IDs in bracketed suffixes prevent collisions between objects with equal names. Original file extensions are retained. Clade also reserves a private `.clade` directory for its workspace marker and transaction staging.

The Files workspace restores the former To Sort concept as a governed Inbox. Import uses Tauri's native Windows multi-file picker, without a PowerShell or console intermediary, and copies each selected file into the active workspace's selected root while leaving the original untouched. The Files page displays that exact path and provides **Copy Path**, **Open Folder**, and **Change Folder** controls.

A Workspace Files root may be local or inside a user-managed cloud-synchronised directory, including iCloud Drive for Windows. Clade does not implement cloud sync or conflict resolution, so use one active Clade writer and let the selected storage provider synchronize ordinary files. Users may copy managed files elsewhere from Explorer, but should not rename, move, or delete Clade-managed entries outside Clade. Unrelated user-created files in the root are ignored rather than silently adopted.

Changing the root copies every recorded Inbox file and attachment, verifies file size and SHA-256, and commits the new path only after verification succeeds. The prior folder is retained. Choosing a root for a workspace with legacy internal storage follows the same copy-and-verify process and retains the internal folder as a rollback backup. A missing or temporarily offline selected root does not prevent the metadata database from opening; file actions report that the root is unavailable until it is restored or changed.

Clade rejects any selected root that overlaps its private application-data storage or another workspace's selected root, including parent and child overlap. Deleting a workspace removes its local metadata registration and database but never deletes its selected external Workspace Files root.

An Inbox file is unowned and may be opened, revealed in File Explorer, archived, attached to an existing Instance, or used while creating a new wrapper Instance. Claiming it is atomic: the same immutable file ID moves from Inbox to the chosen Instance and cannot then be offered to another Instance.

Each managed attachment has one immutable owning Instance. It is not a shareable source object and cannot be attached or reassigned to another Instance. The application preserves the original filename, records size and SHA-256 checksum, and keeps an explicit display order.

Instance pages render images, PDFs, audio, and video inline when supported. Other file types receive a fallback card. Every attachment can be opened in its Windows default application or selected in File Explorer at its managed location, and active attachments can be reordered.

Removing an attachment from an Instance sends it to the application-wide **Archive**. Archived files remain owned and recoverable. They can be opened, revealed, restored to their owner, or permanently deleted after a separate confirmation. An Instance cannot be deleted while it owns active or archived attachments.

## 3D knowledge graph

Graph is a first-class workspace destination. It renders every current Template and Instance without fixture data, with three relationship families:

- Template inheritance;
- Template-to-Instance governance;
- Instance-to-Instance Link and List of Links values.

The view uses a WebGL2 renderer with a high-performance GPU preference and a continuously active deterministic force simulation. Every visible node has a projected text label. Nodes strongly repel one another, short high-strength links pull connected nodes together, and dragging one node lets the rest of the graph respond. Clicking a node selects it and reorients the 3D view so that node becomes the centre of the visible space. The view also supports orbit, pan, zoom, pause/resume, reset, search, focus, selection, hit testing, and direct navigation to the selected Template or Instance. If WebGL2 is unavailable, Clade shows a clear unsupported-hardware state rather than a broken canvas.

## Discrete workspaces

Workspace display names are editable, but storage never depends on those names. The application maintains:

```text
%APPDATA%\com.bodeeangus.metadataknowledgesystem\workspace-catalog.json
%APPDATA%\com.bodeeangus.metadataknowledgesystem\workspaces\<opaque-workspace-id>.sqlite3
```

The catalog records each workspace's selected Workspace Files root. A pre-0.7.0 `<opaque-workspace-id>.attachments` directory may remain beside the database as a retained migration backup, but it is not the configured root after migration.

Each workspace owns a separate SQLite database, selected file root, revision history, Templates, Fields, Instances, values, and Links. Switching replaces the active repository; it never merges or shares records or files. Selected roots cannot overlap one another or Clade's private application-data directory.

Deleting a workspace is blocked when it is active or is the final workspace. An allowed deletion requires a read-only preview, the expected revision, and the exact workspace ID as confirmation. Its local database family is staged so startup can reconcile either crash boundary. The selected external Workspace Files root and its contents are deliberately retained for the user.

Theme, accent colour, and sidebar width are application presentation preferences and intentionally remain the same when switching workspaces. They are not workspace domain data.

## Upgrade preservation and schema v5

Version 0.7.0 uses workspace schema version 5. Existing managed workspaces retain their Templates, Fields, Instances, values, Links, files, and history. Migration 5 adds Function Field definitions and dependencies, derived-value state, and saved Analytics without rewriting ordinary values. When the user selects a Workspace Files root, legacy internally stored managed files are copied into it and verified before configuration commits. The legacy internal folder remains as a backup.

A configured external root may be temporarily missing, offline, or unavailable without blocking metadata startup. Clade continues to open the workspace database and reports file actions as unavailable until the root returns or the user selects another verified destination.

On the first catalog-aware launch, an existing 0.3 database named `metadata-knowledge-system-v3.sqlite3` and its SQLite sidecars are copied as bytes into isolated staging before current repository code opens them. Only that managed copy is migrated, checkpointed, and validated. The original database family remains byte-for-byte untouched in the application-data root as a rollback backup.

The Alpha 0.2.1 database, `metadata-knowledge-system.sqlite3`, remains outside the catalog and untouched. Back up the complete application-data directory before upgrading or product testing.

## Install the Windows product test

Open the latest successful **Windows Product-Test Installer** workflow run and download `Clade-Windows-Product-Test-0.7.0`. The artifact contains:

- the unsigned NSIS setup executable;
- `PRODUCT-TEST.md`;
- `ARCHITECTURE.md`;
- `RELEASE-MANIFEST.txt`;
- `SHA256SUMS.txt`;
- `BUILD-PROVENANCE.txt`;
- the exact `Cargo.lock` used for the build.

Extract the artifact, verify its SHA-256 checksum, and run `Clade_0.7.0_x64-setup.exe`. Windows may display a SmartScreen warning because this product-test build is not code-signed.

Follow [docs/PRODUCT-TEST.md](docs/PRODUCT-TEST.md) for fresh-install, metadata and legacy-file migration, Workspace Files setup and root safety, visual, adaptive-selector, hierarchy, Field-movement, completion, Link-constraint, workspace-Instance, grouped-Base, embedded-Base, Files Inbox, attachment, 3D Graph, workspace-isolation, navigation, rollback, and accessibility tests.

## Browser preview

The renderer can run without Tauri for interface development:

```bash
npm ci
npm start
```

Then open `http://127.0.0.1:4173`. Browser-preview records are temporary. It provides one in-memory workspace and cannot use native managed-attachment storage, Windows file dialogs, default applications, or File Explorer. Persistent workspaces and attachment testing require the installed desktop application.

## Tests

Run renderer, relational-Base, Link-contract, attachment-interface, navigation, interaction, privacy, workspace-contract, and packaging tests:

```bash
npm ci
npm test
```

Run the governed SQLite, schema-v5, calculation, Analytics, managed-file-storage, and workspace-manager tests:

```bash
cargo test --locked --manifest-path src-tauri/Cargo.toml
```

Build the Windows installer on a configured Windows machine:

```bash
npm run tauri:build -- --bundles nsis -- --locked
```

The acceptance suite verifies blank creation, absence of Snapshot data, stable-ID propagation, searchable and keyboard-accessible selectors, adaptive picker-dialog sizing, constrained Links, safe Field-introduction moves, Function evaluation and cycle rejection, saved Analytics and chart data, derived completion, full-height global collections, cohesive rounded collection shells, the recursive workspace-wide Instances forest, recursive newest-first Template Base projections, exact-Template inbound embedded Bases, click-to-centre WebGL2 graph projection and simulation, stable Template-tree refresh after deletion, Workspace Files setup and import gating, readable collision-safe file paths, verified root changes, missing-root metadata startup, Inbox and attachment ownership lifecycles, external-root retention on workspace deletion, sidebar/Inspector/accent persistence, workspace isolation, safe path derivation, deletion crash reconciliation, 0.3 copy-and-retain migration, schema-v5 migration, package-version consistency, and locked release provenance.

## Current limits

- No Snapshot or Obsidian-vault importer.
- JSON export exists in the backend but has no interface.
- No saved custom Base filters, user-defined groupings, or layouts beyond the canonical hierarchy projection.
- No end-user undo for a committed operation.
- No Clade-provided cloud sync or conflict resolution, multi-user editing, or multi-window live subscription. A Workspace Files root may still be placed in a user-managed cloud or iCloud Drive folder.
- No workspace duplicate, archive, export, or restore interface, and no automatic backup scheduler.
- No automatic updater or code signing.

## Development

Install Node.js 22, the stable Rust toolchain, Windows C++ build tools, and the [Tauri 2 Windows prerequisites](https://v2.tauri.app/start/prerequisites/). Then run:

```bash
npm ci
npm run tauri:dev
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the identity, inheritance, relationship, completion, Base, Files Inbox, attachment, Graph, transaction, workspace, migration, and privacy contracts.

## Repository boundary

Source code, tests, documentation, icons, and build workflows belong in GitHub. User Snapshots, Templates, Fields, Instances, SQLite databases, managed attachments, source documents, credentials, exports, and backups do not.
