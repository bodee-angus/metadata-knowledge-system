# Clade Desktop

Clade helps you keep related records together. You choose what goes on each form and how records connect. A trucking workspace, for example, can link a trip to its driver and vehicle and keep the bill of lading with that trip.

Clade saves workspaces on your computer. The desktop app provides reusable forms, searchable records, table views, calculated fields, charts, and a 3D view of how records connect. Changes are recorded in the workspace history.

## Try Clade

- **Linux**. Download the [0.9.1 AppImage](https://github.com/bodee-angus/metadata-knowledge-system/releases/tag/v0.9.1) for x86-64 Linux. On Bazzite, use Gear Lever to open it. This is a product-test release.
- **Windows**. See the [Windows product-test guide](https://github.com/bodee-angus/metadata-knowledge-system/blob/codex/windows-product-test/docs/PRODUCT-TEST.md) for the installer and build instructions.
- **Browser**. [Clade Web](https://github.com/bodee-angus/clade-web) runs locally and lets you try the record model, forms, and links in a browser.

On a fresh desktop install, open **Example Workspace** to explore sample records, calculated durations, charts, and links before setting up your own workspace.

## Project design

I designed how users create forms, edit records, and follow links between them. I used AI coding tools to help build and refine the app. The desktop app uses Tauri, Rust, and SQLite. Each workspace stores its records and change history locally, with managed files attached to their records.

## Technical documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Linux installation and updates](docs/LINUX-BAZZITE.md)
- [Desktop testing and acceptance checks](docs/PRODUCT-TEST.md)

<details>
<summary>Full desktop reference and release notes</summary>

## Version 0.9.1

This iteration adds a native Linux AppImage for Bazzite and repairs intrinsic value editing and resolution:

- Linux packaging includes desktop integration instructions, bundled multimedia support, and a native packaged-app launch check.

- Temporal editors offer Year, Quarter, Month, Calendar date, and Date and time without inventing greater precision.
- Editing preserves seconds, fractional seconds, UTC offsets, and existing authoritative metadata.
- Location editors retain coordinates and provider identity, including when only a display label changes.
- A precise location with geographic context resolves to its Address/place, with City, State / Province, and Country available through containment.
- Complete Temporal validation rejects malformed clocks, offsets, and Unicode input without committing a partial change.

The update retains schema v6 and the existing canonical-key scheme. It preserves the protected Intrinsic Templates, user-defined ontology, portable workspaces, and established editing and layout conventions.

### Features introduced in 0.9.0

Version 0.9.0 adds deterministic intrinsic structure while preserving every user-defined Template and the portable-vault, Function Field, Analytics, managed-file, and knowledge-system feature set:

- a separate, read-only **Intrinsic Templates** system for Year, Quarter, Month, Date, Country, State / Province, City, and Address, identified independently from display names so similarly named user Templates remain untouched;
- authoritative **Temporal Fields** that create and reuse canonical Year → Quarter → Month → Date Instances without adding redundant user-facing Fields;
- provider-ready **Location Fields** that accept precise or broad structured locations and create and reuse the available Country → State / Province → City → Address structure without selecting or embedding an external geocoder;
- first-class intrinsic Instances and derived relationships in Bases, navigation, search, Embedded Bases, and the 3D Graph;
- cycle-safe, unlimited incoming Embedded Base traversal grouped by shortest relationship depth, with one appearance per reachable Instance and an explainable source-to-target path;
- schema-v6 migration that preserves existing user-defined `Time`, `Location`, `Date`, `Address`, `City`, `State`, and similarly named structures exactly as user data, with no inferred conversion or merge;
- safe inspection and restoration of supported older portable vault snapshots through a migrated copy, leaving immutable synchronized revisions untouched;

- complete portable Workspace Folders containing verified knowledge-database revisions, history, and attachments, suitable for a user-managed iCloud Drive, OneDrive, Dropbox, or other synchronized location;
- **Open Existing Folder** and **Refresh** flows that reconstruct the same workspace on another Clade installation without opening a live SQLite database inside a cloud-sync folder;
- immutable, SHA-256-verified vault revisions, stale-writer refusal, and divergent-history detection so one installation cannot silently overwrite a newer synchronized state;
- a preservation-first 0.7 upgrade that treats the populated local database as authoritative, publishes and verifies it into the already chosen folder, and retains the prior local database and attachment layout as recovery material;
- a removable **Example Workspace** on genuinely fresh installs, alongside a separate blank workspace, demonstrating Template inheritance, reusable Fields, Links, calculated duration, Bases, Graph relationships, history, and an Analytics chart;
- drag-and-drop Template Field ordering with an accessible six-dot handle, keyboard reordering, and automatic save on release;
- localized, human-readable Date and Date & time values throughout Instance pages, Bases, and Analytics while canonical values remain stable internally;
- reliable native Windows default-application opening and File Explorer selection for managed files;

- read-only **Function Fields** built with a guided calculation editor that references stable Field IDs, validates Template contracts, rejects dependency cycles, and recalculates every affected Instance atomically;
- duration calculations between Date or Date and time Fields, numeric and text operations, comparisons, list counts, typed results, human-readable duration display, and explicit calculation errors;
- a first-class **Analytics** workspace for saved aggregate questions across a Template and all descendants, with optional grouping, typed measures, summary results, accessible bar or line charts, and exact-value tables;
- schema-v6 persistence for intrinsic identity, canonical keys, derived relationships, formula definitions, dependencies, saved Analyses, transactional previews, audits, and migration from every supported older workspace;

- plain section headings throughout the application, without inline helper or exponent-style text;
- click-to-centre Graph selection that reorients the 3D view around the chosen node;
- immediate, stable Template-tree reconstruction after a successful Template deletion;
- full-height Field Registry and global Instances tables that use the page's available vertical space instead of an arbitrary inner scroll box;
- separate embedded inbound Bases for each exact source Template, without a pseudo-hierarchy inside a combined panel;
- one user-selected portable **Workspace Folder** per workspace, with native create, connect, refresh, move, disconnect, Copy Path, and Open Folder controls;
- a readable `Inbox`, `Attachments/<Template lineage>/<Instance>`, and `Archive` hierarchy with deterministic collision safety;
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

A genuinely fresh installation creates a removable **Example Workspace** and a separate blank **My Workspace**. The example contains only generic learning data authored for Clade; it never contains the supplied Snapshot or any user's data. Existing and upgraded installations are never seeded.

Every newly created workspace begins with exactly:

- 0 user-defined Templates;
- 0 Fields;
- 0 user-defined Instances;
- 0 attachments;
- no imported Snapshot;
- no predefined ontology.

Clade also provides eight protected Intrinsic Templates in their own interface. They are system vocabulary rather than a predefined user ontology, and their canonical Instances appear only when a Temporal or Location value requires them.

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

“Live” means every successful operation refreshes every relevant view in the active application window from the same canonical workspace database. When a Workspace Folder is connected, Clade also publishes a verified portable revision for another installation to refresh after the user's storage provider finishes syncing. This is deliberate file-based synchronization, not simultaneous multi-user editing or a second-window change subscription.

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

When an Instance is the actual target of one or more Link or derived intrinsic relationships, its detail page automatically shows nonempty embedded inbound Bases. Direct incoming relationships remain the nearest level. Clade then follows incoming relationships to any depth with breadth-first traversal, prevents cycles from recursing forever, displays each reachable Instance at its shortest depth only, and retains the relationship path that explains why it appears. Panels remain separated by exact source Template and relationship depth rather than being limited to primary, secondary, and tertiary hard-coded levels. The authoritative relationship remains the outbound Link or the Temporal/Location value; no separately editable backlink is stored.

## Intrinsic structure and authoritative values

Intrinsic Templates are protected system concepts with stable intrinsic keys. Their display names do not participate in the uniqueness rules for user Templates, so a user-defined `Date` or `Location` can coexist with the system concept of the same name. Intrinsic Templates are independent concepts rather than members of the user Template inheritance tree; their containment is represented by canonical Instance relationships.

A Temporal Field stores one authoritative ISO temporal value and its precision. When needed, Clade resolves and reuses the corresponding canonical chain—for example `August 25, 2026 → August 2026 → Q3 2026 → 2026`. Date-time functions consume the authoritative value directly.

A Location Field stores a structured authoritative value containing any available label, street address, city, region, postal code, country, country code, coordinates, and provider identity. Clade derives the geographic levels that the supplied information can support. Provider-backed search and geocoding remain an explicit future integration decision; version 0.9.0 does not send location data to an external service.

Intrinsic Instances cannot be created, renamed, reclassified, assigned values, or deleted through ordinary operations. Canonical uniqueness is enforced per Intrinsic Template. Changing or clearing an authoritative Field replaces only that Field's source-to-intrinsic resolution edge; shared canonical Instances and their deterministic containment relationships remain available for reuse.

## Files and managed attachments

Each workspace can use one user-selected **Workspace Folder** as its complete portable home. The folder contains the knowledge database, audit history, and attachments needed to open the same workspace from another Clade installation. An unconfigured local workspace remains usable, but **Import to Inbox** and **Import from Computer** stay blocked until a folder is connected.

Clade keeps a private local SQLite working copy for safe transactions and publishes immutable, checkpointed database images into the Workspace Folder. It never runs a WAL-mode database directly from iCloud Drive or another synchronization provider. Every published head names its parent and carries the workspace ID, workspace revision, writer ID, and SHA-256 checksum. **Refresh** verifies the complete revision before replacing the local cache. If the folder changed since this installation last observed it, editing stops until refresh; if synchronized copies contain divergent children, Clade preserves both and refuses to guess which branch should win.

The visible hierarchy is designed to remain understandable in File Explorer:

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
      <immutable verified database images and revision records>
```

Readable names are sanitised for Windows and receive a short stable suffix only when needed for deterministic collision safety. Reserved device names and Windows path limits are handled before publication. Original file extensions are retained. The private `.clade` directory is application-managed; users may freely open and copy visible attachments, but should rename, move, archive, or delete managed files through Clade.

The Files workspace restores the former To Sort concept as a governed Inbox. Import uses Tauri's native Windows multi-file picker, without a PowerShell or console intermediary, and copies each selected file into the active Workspace Folder while leaving the original untouched. The Files page displays that exact path and provides **Copy Path**, **Open Folder**, **Refresh**, **Move Folder**, and **Disconnect** controls.

A Workspace Folder may be local or inside a user-managed cloud-synchronized directory, including iCloud Drive for Windows. After the provider finishes syncing, **Open Existing Folder** imports a verified vault into another installation and **Refresh** loads a newer published head. Only one installation should edit at a time; Clade detects stale or divergent revisions and does not silently merge concurrent edits. Unrelated user-created files in the folder are ignored rather than silently adopted.

Connecting or moving the folder copies every recorded Inbox file and attachment, creates a checkpointed database image, verifies sizes and SHA-256 checksums, and switches only after the portable head and catalog entry are durable. The prior local database family and former attachment hierarchy are retained as recovery material. A temporarily offline folder leaves the local cache readable, but synchronization-dependent edits and file actions report that the vault must return or be reconnected.

Clade rejects any selected folder that overlaps its private application-data storage or another workspace's selected folder, including parent and child overlap. Removing a connected workspace from one installation deletes only that catalog entry and local cache; the portable Workspace Folder remains intact and can be opened again. Disconnecting likewise preserves both the portable folder and local recovery copy.

An Inbox file is unowned and may be opened, revealed in File Explorer, archived, attached to an existing Instance, or used while creating a new wrapper Instance. Claiming it is atomic: the same immutable file ID moves from Inbox to the chosen Instance and cannot then be offered to another Instance.

Each managed attachment has one immutable owning Instance. It is not a shareable source object and cannot be attached or reassigned to another Instance. The application preserves the original filename, records size and SHA-256 checksum, and keeps an explicit display order.

Instance pages render images, PDFs, audio, and video inline when supported. Other file types receive a fallback card. Every attachment can be opened in its Windows default application or selected in File Explorer at its managed location, and active attachments can be reordered.

Removing an attachment from an Instance sends it to the application-wide **Archive**. Archived files remain owned and recoverable. They can be opened, revealed, restored to their owner, or permanently deleted after a separate confirmation. An Instance cannot be deleted while it owns active or archived attachments.

## 3D knowledge graph

Graph is a first-class workspace destination. It renders every current Template and Instance without fixture data, with four relationship families:

- Template inheritance;
- Template-to-Instance governance;
- Instance-to-Instance Link and List of Links values.
- automatically derived Temporal and Location relationships.

The view uses a WebGL2 renderer with a high-performance GPU preference and a continuously active deterministic force simulation. Every visible node has a projected text label. Nodes strongly repel one another, short high-strength links pull connected nodes together, and dragging one node lets the rest of the graph respond. Clicking a node selects it and reorients the 3D view so that node becomes the centre of the visible space. The view also supports orbit, pan, zoom, pause/resume, reset, search, focus, selection, hit testing, and direct navigation to the selected Template or Instance. If WebGL2 is unavailable, Clade shows a clear unsupported-hardware state rather than a broken canvas.

## Discrete workspaces

Workspace display names are editable, but storage never depends on those names. The application maintains:

```text
%APPDATA%\com.bodeeangus.metadataknowledgesystem\workspace-catalog.json
%APPDATA%\com.bodeeangus.metadataknowledgesystem\workspaces\<opaque-workspace-id>.sqlite3
```

The catalog records each workspace's selected portable folder and the local working-copy identity. A pre-0.8.0 `<opaque-workspace-id>.attachments` directory may remain beside the database as a retained migration backup, but it is not the portable source after migration.

Each workspace owns a separate SQLite database, selected file root, revision history, Templates, Fields, Instances, values, and Links. Switching replaces the active repository; it never merges or shares records or files. Selected roots cannot overlap one another or Clade's private application-data directory.

Removing or deleting a workspace is blocked when it is active or is the final workspace. An allowed removal requires a read-only preview, the expected revision, and the exact workspace ID as confirmation. Its local database family is staged so startup can reconcile either crash boundary. A connected portable Workspace Folder and its contents are deliberately retained for the user.

Theme, accent colour, and sidebar width are application presentation preferences and intentionally remain the same when switching workspaces. They are not workspace domain data.

## Upgrade preservation, portable vaults, and schema v6

Version 0.9.0 upgrades managed working copies to schema version 6. Existing managed workspaces retain their user Templates, Fields, Instances, values, Links, files, Functions, Analytics, and history. New intrinsic records use reserved IDs and protected display-name columns, so same-named user-defined temporal or geographic structures remain unchanged. Supported schema-v5 portable snapshots are migrated only after being copied into an in-memory inspection database or private working copy; immutable synchronized snapshots are never rewritten. A previously selected attachment-only folder still follows the preservation-first portable-vault upgrade: the populated local database is authoritative, is checkpointed and verified before publication, and its original database and prior attachment layout remain rollback backups.

A configured portable folder may be temporarily missing, offline, or unavailable without erasing its local working copy. Clade reports the disconnected state and prevents synchronization-dependent changes until the folder returns, refreshes, or is safely reconnected. A newer local recovery revision and a newer remote head are both preserved; neither is silently overwritten.

On the first catalog-aware launch, an existing 0.3 database named `metadata-knowledge-system-v3.sqlite3` and its SQLite sidecars are copied as bytes into isolated staging before current repository code opens them. Only that managed copy is migrated, checkpointed, and validated. The original database family remains byte-for-byte untouched in the application-data root as a rollback backup.

The Alpha 0.2.1 database, `metadata-knowledge-system.sqlite3`, remains outside the catalog and untouched. Back up the complete application-data directory before upgrading or product testing.

## Install on Bazzite / Linux

Download `Clade-Linux-Product-Test-0.9.1` from a successful **Linux Product-Test AppImage** workflow run. Extract the ZIP and add `Clade_0.9.1_amd64.AppImage` to **Gear Lever**, available in Bazzite's **Bazaar**, to launch Clade from the application menu.

See [docs/LINUX-BAZZITE.md](docs/LINUX-BAZZITE.md) for graphical installation, existing workspace transfer, Linux testing, and updates. The workflow validates an Ubuntu-built x86_64 package; testing on a physical Bazzite desktop remains a separate acceptance step.

## Install the Windows product test

Open the latest successful **Windows Product-Test Installer** workflow run and download `Clade-Windows-Product-Test-0.9.1`. The artifact contains:

- the unsigned NSIS setup executable;
- `PRODUCT-TEST.md`;
- `ARCHITECTURE.md`;
- `RELEASE-MANIFEST.txt`;
- `SHA256SUMS.txt`;
- `BUILD-PROVENANCE.txt`;
- the exact `Cargo.lock` used for the build.

Extract the artifact, verify its SHA-256 checksum, and run `Clade_0.9.1_x64-setup.exe`. Windows may display a SmartScreen warning because this product-test build is not code-signed.

Follow [docs/PRODUCT-TEST.md](docs/PRODUCT-TEST.md) for fresh-install Example Workspace behavior, no-loss 0.7 migration, cross-install portable-vault refresh and stale-writer protection, managed-file Open/Reveal, visual, hierarchy, Field-reordering, date/time display, Function, Analytics, Base, Graph, workspace-isolation, navigation, rollback, and accessibility tests.

## Browser preview

The renderer can run without Tauri for interface development:

```bash
npm ci
npm start
```

Then open `http://127.0.0.1:4173`. Browser-preview records are temporary. It provides one in-memory workspace and cannot use native managed-attachment storage, file dialogs, default applications, or desktop file managers. Persistent workspaces and attachment testing require the installed desktop application.

## Tests

Run renderer, relational-Base, Link-contract, attachment-interface, navigation, interaction, privacy, workspace-contract, and packaging tests:

```bash
npm ci
npm test
```

Run the governed SQLite, schema-v6, intrinsic-resolution, calculation, Analytics, managed-file-storage, and workspace-manager tests:

```bash
cargo test --locked --manifest-path src-tauri/Cargo.toml
```

Build the Windows installer on a configured Windows machine:

```bash
npm run tauri:build -- --bundles nsis -- --locked
```

Build the Linux AppImage on a configured Ubuntu 22.04 machine with the dependencies in `.github/workflows/linux-product-test.yml`:

```bash
npm run tauri:build -- --bundles appimage -- --locked
```

Tauri automatically merges `src-tauri/tauri.linux.conf.json` on Linux, selecting AppImage packaging and bundling the multimedia framework.

The acceptance suite verifies the fresh-only removable Example Workspace, blank user ontology, absence of Snapshot data, stable-ID propagation, drag-and-drop Field ordering, human-readable dates and times, Function Fields, Analytics, intrinsic canonical reuse, migration collision safety, unlimited relationship-depth Bases with provenance, derived Graph edges, portable vault publication and refresh, stale/divergent revision refusal, preservation-first 0.7 and schema-v5 migration, readable collision-safe file paths, Inbox and attachment lifecycles, native Open/Reveal, portable-folder retention, workspace isolation, crash recovery, package-version consistency, and locked release provenance.

## Current limits

- No Snapshot or Obsidian-vault importer.
- JSON export exists in the backend but has no interface.
- No saved custom Base filters, user-defined groupings, or layouts beyond the canonical hierarchy projection.
- No provider-backed location search/geocoding or automatic mapping of an existing user-designed temporal/geographic ontology into Intrinsic Templates.
- No end-user undo for a committed operation.
- No simultaneous multi-user editing, automatic semantic merge of divergent revisions, or multi-window live subscription. Portable vault transport is provided by the user's local or cloud-synchronized filesystem; Clade verifies revisions and refuses unsafe overwrites.
- No workspace duplicate, archive, export, or restore interface, and no automatic backup scheduler.
- No automatic updater or code signing.

## Development

Install Node.js 22, the stable Rust toolchain, and the [Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/) for your operating system. The Linux workflow records the Ubuntu build dependencies. Then run:

```bash
npm ci
npm run tauri:dev
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the identity, inheritance, relationship, completion, Base, Files Inbox, attachment, Graph, transaction, workspace, migration, and privacy contracts.

## Repository boundary

Source code, tests, documentation, icons, and build workflows belong in GitHub. User Snapshots, Templates, Fields, Instances, SQLite databases, managed attachments, source documents, credentials, exports, and backups do not.

</details>
