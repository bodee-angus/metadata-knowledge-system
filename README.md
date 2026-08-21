# Metadata Knowledge System Desktop

Metadata Knowledge System is a purpose-built Windows application for creating and operating a live, governed metadata system. It replaces the Obsidian editing surface with canonical Templates, Fields, Instances, Links, Bases, and transactional operations.

## Version 0.3.0

This product-test release begins completely empty:

- 0 Templates;
- 0 Fields;
- 0 Instances;
- no imported Snapshot;
- no fictional records or predefined ontology.

The attached Snapshot informed the application's behavioural design only. None of its Templates or Instances are bundled. You create the system you want from inside the application.

## Live-system behaviour

Each Template, Field, and Instance has one stable internal ID and one canonical, editable name. Every place a name appears is a live view of that same object.

For example, renaming a Field from its Registry page, a Template contract, an Instance property label, or a Base column performs the same transaction by Field ID. After the commit, every surface reloads the canonical state and displays the new name. Field values and navigation routes remain attached to the unchanged ID.

The application provides:

- empty-state onboarding and native creation flows;
- a navigable Template hierarchy with inherited and direct Field contracts;
- a global Field Registry with definitions, types, roles, and reverse usage;
- Instance creation and typed value editing;
- ID-backed single and ordered-list Links;
- live Base tables with descendant Instances as rows, effective Fields as columns, and direct typed cell editing;
- clickable structured labels, stable-ID routes, Back and Forward history, and `Ctrl+K` search;
- review, impact, and confirmation for structural changes;
- transactional SQLite persistence, referential restrictions, and audit history.

“Live” in 0.3.0 means every committed change refreshes every view in the active application window from the same canonical SQLite state. It does not yet mean cloud sync or an external multi-window change subscription.

## Install the Windows product test

Open the latest successful **Windows Product-Test Installer** workflow run and download `Metadata-Knowledge-System-Windows-Product-Test-0.3.0`. The artifact contains:

- the unsigned NSIS setup executable;
- `PRODUCT-TEST.md`;
- `ARCHITECTURE.md`;
- `RELEASE-MANIFEST.txt`;
- `SHA256SUMS.txt`;
- `BUILD-PROVENANCE.txt`;
- the exact `Cargo.lock` used for the build.

Extract the artifact, verify its SHA-256 checksum, and run the setup executable. Windows may display a SmartScreen warning because the product-test build is not code-signed.

Follow [docs/PRODUCT-TEST.md](docs/PRODUCT-TEST.md) for the clean-first-run, live-rename, persistence, relationship, Base, rollback, and upgrade-isolation tests.

## Local data and Alpha isolation

Version 0.3.0 stores its workspace at:

```text
%APPDATA%\com.bodeeangus.metadataknowledgesystem\metadata-knowledge-system-v3.sqlite3
```

It does not open the Alpha 0.2.1 database, `metadata-knowledge-system.sqlite3`. That earlier file remains untouched and recoverable. Back up the entire application-data directory before product testing or upgrading.

## Browser preview

The renderer can run without Tauri for interface development:

```bash
npm ci
npm start
```

Then open `http://127.0.0.1:4173`. Browser-preview records are temporary and are clearly identified as non-persistent.

## Tests

Run renderer, navigation, distribution, and packaging tests:

```bash
npm ci
npm test
```

Run the governed SQLite repository tests:

```bash
cargo test --locked --manifest-path src-tauri/Cargo.toml
```

Build the Windows installer on a configured Windows machine:

```bash
npm run tauri:build -- --bundles nsis -- --locked
```

The automated acceptance suite checks the empty-first contract, absence of former fixtures and Snapshot data, stable-ID rename propagation, CRUD persistence, foreign-key restrictions, transaction rollback, Base projections, honest audit status, package-version consistency, and locked release provenance.

Current release gaps are explicit: source attachments are absent, the backend JSON export has no interface yet, custom contextual Base configurations are not available, committed operations have no undo action, and external sync, multi-window live events, automatic updates, and code signing are not implemented.

## Development

Install Node.js 22, the stable Rust toolchain, Windows C++ build tools, and the [Tauri 2 Windows prerequisites](https://v2.tauri.app/start/prerequisites/). Then run:

```bash
npm ci
npm run tauri:dev
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the canonical identity, propagation, transaction, and privacy contracts.

## Repository boundary

Source code, tests, documentation, icons, and build workflows belong in GitHub. User Snapshots, Templates, Fields, Instances, SQLite databases, source documents, credentials, exports, and backups do not.
