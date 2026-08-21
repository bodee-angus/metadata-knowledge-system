# Windows Alpha 0.2 product test

This build is a deliberately narrow vertical slice. It proves that the approved interface can operate as an installed Windows application while the governing rules live behind a Rust command boundary and the data survives in SQLite.

All included records are fictional. Do not enter sensitive or production information into this alpha.

## Installation

1. Download the `Metadata-Knowledge-System-Windows-Alpha` artifact from the GitHub Actions run.
2. Extract the artifact ZIP.
3. Run the enclosed `Metadata Knowledge System_0.2.0_x64-setup.exe` installer.
4. Windows may show a SmartScreen warning because this first alpha is unsigned. Review the publisher information, then continue only if the installer came from this repository's successful workflow run.

## Product-test sequence

1. Launch the installed application. Confirm that no Command Prompt or blank console window opens with it.
2. Review the title bar, sidebar, main content, tables, modals, and right context panel. Confirm that ordinary copy is comfortably readable throughout, particularly in the right panel.
3. Select **Instances**. Confirm that the page shows every Instance currently known to the Alpha in one table, rather than opening one Instance. Filter by `Tractor`, `Date`, and `Border` and confirm the visible count updates.
4. Select the seeded `Northland Temporary Trip Permit TP 10482` Instance. Confirm that Template identity, version, Prime Type, creator, and completion no longer appear as a System Field section. The Template, Base, version, and completion state should remain available through the page header and relationships.
5. Select **Templates**. Confirm that all 47 current Template definitions appear in the hierarchy table and that all 11 Prime Base collections appear above it. Filter by `Freight`, `Person`, and `Financial`.
6. Open `Document Base`. Confirm that the page shows its parent and child scope, descendant Templates, matching Instances, and known content columns. Follow the permit Instance, `Temporary Trip Permit Template`, and several Field links from that page.
7. Open `Equipment Base` and confirm that `Tractor 12 4581` appears through descendant membership. Open `Date Base` and confirm that the two known dates appear as relationship targets.
8. Open `Temporary Trip Permit Template`. Confirm that its content contract contains 16 Fields and no System Fields. Open the Field Registry and confirm the same boundary.
9. Select the `Permit Number` Field name. Confirm that its Field page shows its definition, Field Type, Field Role, introducing Template, Template usage, and Instance usage.
10. From that Field page, follow `Text`, `Ordinary Field`, `Temporary Trip Permit Template`, and the permit Instance. Use the back and forward buttons to traverse the same path.
11. On the permit Instance, select `Document Issuer`, `Carrier`, and `Permitted Equipment` values. Confirm that each opens the named target Instance summary. Select `Document Type` and confirm that it opens a Base page rather than an Instance page.
12. Press `Ctrl+K`, search separately for a content Field, Template, Instance, Base, source, and Field Role. Confirm that System Fields and the System Field role are absent.
13. Edit `Permit Number`, close the application, reopen it, and confirm the value persists.
14. Enter `Alpha Project` in `Project` and `Alpha Expense` in `Transactions`. Confirm that the saved values immediately become navigable Instance links.
15. Complete the record and confirm its completion badge changes. Edit `Taxable Miles` and confirm the completed record reopens automatically.
16. Open Governance, run the integrity audit, and confirm every governed check passes. Edit Notes, restart the application, and confirm the Notes persist.

## Intentional limits

- One fictional Template and one fictional Instance are stored as complete records.
- Link editors accept text in this slice. Each non-empty value receives a stable typed route and an honest target summary, but selecting an existing target by stable Instance identifier is scheduled for the next data-workspace increment.
- All 47 current Template definitions are catalogued. One complete Template contract and one complete Instance are seeded. Other displayed Instances and Template contracts are navigable summaries until the real importer supplies their full data.
- The six former System Fields remain in the Alpha database solely for migration compatibility. They are application-managed and intentionally absent from content views.
- Template structural actions display their immutable impact plan but do not yet execute migrations.
- Source preview, source import, search indexing, and Obsidian migration are presentation-only.
- There is no cloud synchronisation, multi-user access, automatic updater, or code signing yet.

Please record every surprising behaviour, unclear label, missing safeguard, and unnecessary click. Product testing is most useful when it is slightly impolite.
