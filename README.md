# Metadata Knowledge System Desktop

This repository contains the first installable Windows alpha for the purpose-built Metadata Knowledge System application.

All records, names, identifiers, dates, and source references shown in the prototype are fictional demonstration data. Personal workspaces, operational records, and source attachments are deliberately excluded from this repository.

![Metadata Knowledge System desktop prototype](assets/first-design.png)

Alpha 0.2 implements a narrow but genuine governed workflow:

- Instance Field names and order are controlled by the associated Template.
- An Instance editor may change Field values, Notes, and completion state only through supported controls.
- Template identity, versioning, ancestry, Prime Type, authorship, and completion are application-managed rather than exposed as content Fields.
- Schema changes occur in a separate Template workflow with an impact plan and final authorisation.
- Record completion is blocked while required relationships or values remain unresolved.
- Ordinary Instance value and Notes edits persist across application restarts in SQLite.
- Every accepted write produces an audit entry through the Rust command boundary.
- Editing a completed Instance automatically reopens it for review.
- Sources, relationships, and integrity information remain visible beside the record being edited.
- Every displayed Field, Template, Base, Instance, source, Field Type, and Field Role has a typed internal route.
- Templates and Instances open as complete filterable libraries before the user chooses an individual object.
- The current 47-Template definition hierarchy and all 11 Prime Base collections are browsable.
- Base pages expose branch hierarchy, Template scope, matching Instances, and known content columns.
- Field pages show the canonical definition, Registry properties, introducing Template, loaded Template usage, and loaded Instance usage.
- Ordinary Link values navigate to Instances, while System and subtype classification Links navigate to their proper Template or Base targets.
- Back, forward, global search, tables, breadcrumbs, badges, and relationship panels all use the same stable navigation contract.

## Install the Windows alpha

Open the latest successful **Windows Alpha Installer** workflow run, download the `Metadata-Knowledge-System-Windows-Alpha` artifact, extract it, and run the enclosed NSIS setup executable.

The first alpha is unsigned. Windows may display a SmartScreen warning until a code-signing certificate is introduced.

Follow [docs/PRODUCT-TEST.md](docs/PRODUCT-TEST.md) for the intended test sequence and current limits.

## Browser design preview

The renderer can still run in a browser for interface work. Browser edits are deliberately temporary and clearly labelled as demonstration state.

For the local development server, if Node.js is installed:

```bash
npm start
```

Then open `http://127.0.0.1:4173`.

## Run the domain tests

```bash
npm test
```

The tests verify that Instance values can change while Field identity, ordering, and application-managed state remain governed. They also audit every catalogued domain object, Base branch, and populated Link for a stable, round-trippable route.

## Desktop development

Install the current stable Rust toolchain, the Windows C++ build tools, Node.js 22, and the Tauri 2 prerequisites. Then run:

```bash
npm install
npm run tauri:dev
```

Build the NSIS installer with:

```bash
npm run tauri:build -- --bundles nsis
```

## Status

The installed alpha uses Tauri 2, a Rust governance boundary, and a local SQLite workspace. It contains fictional demonstration data only and does not alter an Obsidian vault. Importing the actual system will be a separate, read-only-first migration phase.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the proposed application architecture and migration boundary.

## Repository boundary

Source code, tests, documentation, build workflows, and fictional fixtures belong here. Real workspace databases, vault Snapshots, Instances, attachments, credentials, exports, and backups must remain outside source control.
