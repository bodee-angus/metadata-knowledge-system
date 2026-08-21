# Metadata Knowledge System Desktop

This repository contains the first interactive design prototype for a purpose-built Metadata Knowledge System application.

All records, names, identifiers, dates, and source references shown in the prototype are fictional demonstration data. Personal workspaces, operational records, and source attachments are deliberately excluded from this repository.

![Metadata Knowledge System desktop prototype](assets/first-design.png)

The prototype demonstrates the governing interface contract:

- Instance Field names and order are controlled by the associated Template.
- An Instance editor may change Field values, Notes, and completion state only through supported controls.
- System Fields and inherited classification values remain read-only.
- Schema changes occur in a separate Template workflow with an impact plan and final authorisation.
- Record completion is blocked while required relationships or values remain unresolved.
- Sources, relationships, and integrity information remain visible beside the record being edited.

## Open the prototype

The simplest method is to open `src/index.html` in a modern browser. The included `bundle.js` allows the prototype to run directly from the extracted folder without installing development software.

For the local development server, if Node.js is installed:

```bash
npm start
```

Then open `http://127.0.0.1:4173`.

## Run the domain tests

```bash
npm test
```

The tests verify that Instance values can change while Field identity, ordering, and System Fields remain governed.

## Status

This is a user-interface and domain-contract prototype. It does not alter an Obsidian vault or write a production database. The intended production shell is Tauri 2 with a TypeScript interface and SQLite-backed domain services.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the proposed application architecture and migration boundary.

## Repository boundary

Source code, tests, documentation, build workflows, and fictional fixtures belong here. Real workspace databases, vault Snapshots, Instances, attachments, credentials, exports, and backups must remain outside source control.
