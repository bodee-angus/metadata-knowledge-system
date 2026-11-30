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

## Source branches

The [current desktop source](https://github.com/bodee-angus/metadata-knowledge-system/tree/codex/windows-product-test) contains the Windows and Linux builds and their technical documentation. This branch contains the original design prototype, which runs in a browser with fictional records.

<details>
<summary>Original prototype on this branch</summary>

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

</details>
