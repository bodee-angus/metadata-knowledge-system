# Metadata Knowledge System Desktop

This repository contains the first installable Windows alpha for a purpose-built Metadata Knowledge System application. It is a governed knowledge workspace, not a general Markdown editor.

All names, identifiers, dates, records, and source references included here are fictional. Personal workspaces, operational records, and source attachments are deliberately excluded from the repository.

![Metadata Knowledge System desktop prototype](assets/first-design.png)

## Alpha 0.2.1

This build provides one narrow but genuine end-to-end desktop workflow:

- The associated Template controls an Instance's Field identities and order. An Instance cannot rename, remove, insert, or reorder them.
- Ordinary Field values, Notes, and completion decisions persist locally in SQLite through a Rust command boundary.
- System Fields and Subtype Generating Fields are visible, read-only, canonical schema objects.
- Editing a completed Instance reopens it for review, and every accepted desktop write creates an audit entry.
- Template changes begin in a separate planning surface that shows an immutable impact plan. Execution of schema migrations is not enabled in this Alpha.
- The current 47-Template definition hierarchy, 11 Prime Base collections, 16 loaded content Fields, and six universal System Fields are browsable.
- Every structured reference rendered by the application uses the same typed navigation mechanism: Field names, Field Types, Field Roles, Templates, Bases, Instances, source Files, breadcrumbs, badges, table cells, and Link values.
- Selecting a Field name opens its Registry page with its stable identifier, canonical definition, Type, Role, introducing Template, and the exact Template and Instance usage currently loaded.
- Field names remain clickable in read-only metadata, editable rows, completion blockers, relationship panels, Template contracts, Base columns, and global search.
- Back, forward, keyboard focus, collection filtering, and global search preserve the same object-route contract.
- Governance reports only checks that were actually run against the local database.

The visible fixture contains one complete fictional Template and Instance plus ten fictional catalogue summaries needed to exercise Link navigation. A known fixture Link opens its stable fixture target. Newly typed Link text opens a clearly marked provisional target and receives no invented Template or Prime Type.

This is not yet a production data store. Link values are still persisted as text rather than foreign-key target IDs, completion proves required-value presence rather than referential resolution, and the Snapshot/vault importer is not implemented. Those boundaries are intentional and visible in the product.

## Install the Windows alpha

Open the latest successful **Windows Alpha Installer** workflow run and download `Metadata-Knowledge-System-Windows-Alpha-0.2.1`. The artifact contains:

- `Metadata Knowledge System_0.2.1_x64-setup.exe`
- `PRODUCT-TEST.md`
- `SHA256SUMS.txt`
- `BUILD-PROVENANCE.txt`

Extract the artifact and run the NSIS setup executable. The Alpha is unsigned, so Windows may display a SmartScreen warning. Verify the SHA-256 value and build provenance before continuing.

Follow [docs/PRODUCT-TEST.md](docs/PRODUCT-TEST.md) for the complete test and reset procedure.

## Browser design preview

The same renderer can run in a browser for interface work. Browser edits are temporary and labelled as demonstration state.

```bash
npm ci
npm start
```

Then open `http://127.0.0.1:4173`.

## Tests

```bash
npm test
```

The test suite covers the Instance/Template edit boundary, completion-value checks, ordered-list canonicalisation, Field and object routes, System Field navigation, Base scope, Unicode and duplicate provisional targets, packaging settings, version consistency, and release provenance requirements. Rust repository tests run in the Windows workflow.

## Desktop development

Install the stable Rust toolchain, Windows C++ build tools, Node.js 22, and the Tauri 2 prerequisites. Then run:

```bash
npm ci
npm run tauri:dev
```

Build the NSIS installer with:

```bash
npm run tauri:build -- --bundles nsis
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the governing design and import boundary.

## Repository boundary

Source code, tests, documentation, build workflows, and fictional fixtures belong here. Real workspace databases, vault Snapshots, Instances, attachments, credentials, exports, and backups must remain outside source control.
