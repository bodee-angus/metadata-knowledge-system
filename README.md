# Metadata Knowledge System Desktop

Metadata Knowledge System is a dedicated Windows application for creating and operating a live, governed metadata system. It replaces the editable Markdown surface with canonical Templates, Fields, Instances, Links, Bases, and transactional operations.

## Version 0.4.0

Version 0.4.0 adds the first complete multi-workspace and interaction pass:

- an Apple-inspired visual language built from native system fonts, restrained surfaces, light and dark themes, visible focus, and reduced-motion support;
- one reusable searchable picker for every list-selection workflow, with keyboard navigation and accessible combobox/listbox semantics;
- **Define Child Template** on every Template detail page;
- a horizontally resizable sidebar whose width persists locally;
- a global **Bases** destination in addition to every Template-level Base link;
- multiple discrete local workspaces with create, search, switch, rename, preview, and governed deletion flows.

A fresh installation creates one blank workspace. Every newly created workspace also begins with exactly:

- 0 Templates;
- 0 Fields;
- 0 Instances;
- no imported Snapshot;
- no fictional records or predefined ontology.

The supplied Snapshot informed application behavior only. None of its Templates, Fields, Instances, Notes, or documents are bundled.

## Live-system behavior

Each Template, Field, and Instance has one stable internal ID and one canonical, editable name. Every displayed name is a live view of the same object.

Renaming a Field from its Registry page, a Template contract, an Instance property label, or a Base column performs the same transaction by Field ID. Every surface then displays the canonical name while values, Links, and routes remain attached to the unchanged ID.

The application provides:

- empty-state onboarding and native creation flows;
- a navigable Template hierarchy with inherited and direct Field contracts;
- a global Field Registry with definitions, types, roles, and reverse usage;
- Instance creation and typed value editing;
- ID-backed single and ordered-list Links;
- live Base tables with descendant Instances as rows, effective Fields as columns, and direct typed cell editing;
- clickable structured labels, stable-ID routes, Back and Forward history, and `Ctrl+K` search;
- impact review and confirmation for structural and destructive changes;
- transactional SQLite persistence, referential restrictions, integrity checks, and audit history.

“Live” in 0.4.0 means every successful operation refreshes every relevant view in the active application window from the same canonical workspace database. It does not mean cloud synchronization, external file synchronization, or a second-window change subscription.

## Discrete workspaces

Workspace display names are editable, but storage never depends on those names. The application maintains:

```text
%APPDATA%\com.bodeeangus.metadataknowledgesystem\workspace-catalog.json
%APPDATA%\com.bodeeangus.metadataknowledgesystem\workspaces\<opaque-workspace-id>.sqlite3
```

Each workspace owns a separate SQLite database, revision history, Templates, Fields, Instances, values, and Links. Switching replaces the active repository; it never merges or shares records.

Deleting a workspace is blocked when it is active or is the final workspace. An allowed deletion requires a read-only preview, the expected revision, and the exact workspace ID as confirmation. Filesystem paths are derived only from validated opaque IDs.

## Upgrade preservation

On the first 0.4.0 launch without a catalog, an existing 0.3 database named `metadata-knowledge-system-v3.sqlite3` and its SQLite sidecars are copied as bytes into isolated staging before the current repository code is allowed to open them. Only that managed copy is migrated, checkpointed, and validated. The original database family remains byte-for-byte untouched in the application-data root as a rollback backup.

The Alpha 0.2.1 database, `metadata-knowledge-system.sqlite3`, remains outside the catalog and untouched. Back up the complete application-data directory before upgrading or product testing.

## Install the Windows product test

Open the latest successful **Windows Product-Test Installer** workflow run and download `Metadata-Knowledge-System-Windows-Product-Test-0.4.0`. The artifact contains:

- the unsigned NSIS setup executable;
- `PRODUCT-TEST.md`;
- `ARCHITECTURE.md`;
- `RELEASE-MANIFEST.txt`;
- `SHA256SUMS.txt`;
- `BUILD-PROVENANCE.txt`;
- the exact `Cargo.lock` used for the build.

Extract the artifact, verify its SHA-256 checksum, and run the setup executable. Windows may display a SmartScreen warning because this product-test build is not code-signed.

Follow [docs/PRODUCT-TEST.md](docs/PRODUCT-TEST.md) for fresh-install, 0.3-preservation, searchable-picker, hierarchy, Base, workspace-isolation, live-rename, persistence, relationship, rollback, and accessibility tests.

## Browser preview

The renderer can run without Tauri for interface development:

```bash
npm ci
npm start
```

Then open `http://127.0.0.1:4173`. Browser-preview records are temporary. Multiple persistent workspaces are available only in the installed desktop application.

## Tests

Run renderer, navigation, interaction, privacy, workspace-contract, and packaging tests:

```bash
npm ci
npm test
```

Run the governed SQLite and workspace-manager tests:

```bash
cargo test --locked --manifest-path src-tauri/Cargo.toml
```

Build the Windows installer on a configured Windows machine:

```bash
npm run tauri:build -- --bundles nsis -- --locked
```

The acceptance suite verifies blank creation, absence of Snapshot data, stable-ID propagation, searchable and keyboard-accessible selectors, Base projections, sidebar persistence, workspace isolation, safe path derivation, active-workspace persistence, deletion crash reconciliation, 0.3 copy-and-retain migration, package-version consistency, and locked release provenance.

## Current limits

- No Snapshot or Obsidian-vault importer.
- No source-attachment storage or interface.
- JSON export exists in the backend but has no interface.
- No custom contextual or saved Base configurations.
- No end-user undo for a committed operation.
- No cloud sync, external sync, multi-user editing, or multi-window live subscription.
- No workspace duplicate/archive/export/restore interface or automatic backups.
- No automatic updater or code signing.

## Development

Install Node.js 22, the stable Rust toolchain, Windows C++ build tools, and the [Tauri 2 Windows prerequisites](https://v2.tauri.app/start/prerequisites/). Then run:

```bash
npm ci
npm run tauri:dev
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the identity, propagation, transaction, workspace, migration, and privacy contracts.

## Repository boundary

Source code, tests, documentation, icons, and build workflows belong in GitHub. User Snapshots, Templates, Fields, Instances, SQLite databases, source documents, credentials, exports, and backups do not.
