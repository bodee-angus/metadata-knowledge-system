# Windows Alpha 1 product test

This build is a deliberately narrow vertical slice. It proves that the approved interface can operate as an installed Windows application while the governing rules live behind a Rust command boundary and the data survives in SQLite.

All included records are fictional. Do not enter sensitive or production information into this alpha.

## Installation

1. Download the `Metadata-Knowledge-System-Windows-Alpha` artifact from the GitHub Actions run.
2. Extract the artifact ZIP.
3. Run the enclosed `Metadata Knowledge System_0.1.1_x64-setup.exe` installer.
4. Windows may show a SmartScreen warning because this first alpha is unsigned. Review the publisher information, then continue only if the installer came from this repository's successful workflow run.

## Product-test sequence

1. Open the seeded `Northland Temporary Trip Permit TP 10482` Instance.
2. Select the `Permit Number` Field name. Confirm that its Field page shows its definition, Field Type, Field Role, introducing Template, Template usage, and Instance usage.
3. From that Field page, follow `Text`, `Ordinary Field`, `Temporary Trip Permit Template`, and the permit Instance. Use the back and forward buttons to traverse the same path.
4. On the permit Instance, select `Document Issuer`, `Carrier`, and `Permitted Equipment` values. Confirm that each opens the named target Instance summary. Select `Document Type` and confirm that it opens a Base page rather than an Instance page.
5. Open the Field Registry. Confirm that every Field, Field Type, Field Role, and introducing Template in the table is clickable. Open Templates and confirm the ordered Field contract behaves the same way.
6. Open Overview. Follow an Instance, its Template, and its Prime Base from the recent-records table. Open Sources and follow both the source File and its wrapper Instance.
7. Press `Ctrl+K`, search separately for a Field, Template, Instance, Base, source, and Field Role, and confirm that each result opens the corresponding page.
8. Edit `Permit Number`, close the application, reopen it, and confirm the value persists.
9. Confirm that `Template`, `Template Version`, `Completed Note`, and all subtype Fields have no edit control.
10. Enter `Alpha Project` in `Project` and `Alpha Expense` in `Transactions`. Confirm that the saved values immediately become navigable Instance links.
11. Complete the record and confirm its completion badge changes.
12. Edit `Taxable Miles` and confirm the completed record reopens automatically.
13. Open Governance, run the integrity audit, and confirm every governed check passes, including `Navigable Field metadata`.
14. Edit Notes, restart the application, and confirm the Notes persist.

## Intentional limits

- One fictional Template and one fictional Instance are seeded.
- Link editors accept text in this slice. Each non-empty value receives a stable typed route and an honest target summary, but selecting an existing target by stable Instance identifier is scheduled for the next data-workspace increment.
- One complete Template contract and one complete Instance are seeded. Other displayed Instances and Templates are navigable catalogue summaries until the real importer supplies their full contracts.
- Template structural actions display their immutable impact plan but do not yet execute migrations.
- Source preview, source import, search indexing, and Obsidian migration are presentation-only.
- There is no cloud synchronisation, multi-user access, automatic updater, or code signing yet.

Please record every surprising behaviour, unclear label, missing safeguard, and unnecessary click. Product testing is most useful when it is slightly impolite.
