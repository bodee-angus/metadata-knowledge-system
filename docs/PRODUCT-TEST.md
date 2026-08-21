# Windows Alpha 0.2.1 product test

This is a deliberately narrow product-test build. It proves that the approved interface can run as an installed Windows application, govern one exact Template contract, persist one fictional Instance in SQLite, and navigate every structured reference the Alpha actually knows.

All included data is fictional. Do not enter sensitive, operational, or production information.

## Verify and install

1. Download the `Metadata-Knowledge-System-Windows-Alpha-0.2.1` artifact from its successful GitHub Actions run.
2. Extract the artifact. It should contain the setup executable, this guide, `SHA256SUMS.txt`, and `BUILD-PROVENANCE.txt`.
3. In PowerShell, change to the extracted directory and run:

   ```powershell
   Get-FileHash '.\Metadata Knowledge System_0.2.1_x64-setup.exe' -Algorithm SHA256
   Get-Content '.\SHA256SUMS.txt'
   ```

4. Confirm the two SHA-256 values agree. Review the recorded commit and workflow URL in `BUILD-PROVENANCE.txt`.
5. Run `Metadata Knowledge System_0.2.1_x64-setup.exe`.
6. Windows may show SmartScreen because the Alpha is unsigned. Continue only when the files came from this repository's successful workflow run.

## Navigation and governance test

1. Launch the installed application. Confirm no Command Prompt or blank console window opens.
2. Confirm the sidebar reports 47 Templates, 22 Fields, and 11 visible fictional Instances. It must not claim that an integrity audit passed before you run one.
3. Open **Instances**. Filter by `Tractor`, `Date`, and `Border`; confirm the visible count updates and every displayed Instance name is clickable.
4. Open `Northland Temporary Trip Permit TP 10482`. Confirm ordinary content is grouped in the centre and the right panel contains a separate six-row **System metadata** section.
5. Select the **Template** System Field label. Confirm its Field page shows the canonical definition, Field Type, System Field Role, Base Template introducer, usage, and read-only authority. Use Back and Forward to return and revisit it.
6. From the permit, select **Permit Number**. Confirm the Field page shows its stable ID, definition, Text Type, Ordinary Field Role, introducing Template, loaded Template usage, and loaded Instance usage.
7. Follow **Text**, **Ordinary Field**, **Temporary Trip Permit Template**, and the permit Instance from that Field page. Each should open its own typed page.
8. Open **Field Registry**. Confirm it has separate tables for 16 content Fields and six universal System Fields. Select several names from both tables.
9. Open **Templates**. Confirm all 47 definitions and all 11 Prime Base collections are visible. Filter by `Freight`, `Person`, and `Financial`.
10. Open `Temporary Trip Permit Template`. Confirm the page separates its 16 content Fields from the six universal System Fields and that every Field name, Type, Role, and introducer is clickable.
11. Open `Document Base`. Confirm its known columns are exactly Document Date, Document Issuer, Acquisition Method, and Document Type. Follow the associated Template, child Bases, matching Instance, and Field links.
12. Open `Temporary Trip Permit Base`. Confirm all 16 loaded content Fields appear in their exact contract order.
13. Return to the permit. Select the known Link values for Document Issuer, Carrier, Permitted Equipment, Dates, Acquisition Method, and each Permitted Route entry. Each must open the correct fictional target summary with its recorded Template and Prime Type.
14. Enter `Alpha Project` in Project and `Alpha Expense` in Transactions. Select each new value. It must open a page labelled **Provisional relationship target**, with Template and Prime Type shown as **Not yet known**. The application must not invent Project or Transaction classification from the source Field.
15. Press `Ctrl+K`. Search for a content Field, System Field, Field Role, Template, Base, Instance, and source File. Open each result and confirm the route lands on the matching object page.
16. Exercise Back and Forward through at least five mixed object pages. Confirm the buttons disable at the ends of the application's history and focus moves to each new page heading.
17. Edit Permit Number and Notes, close the application, reopen it, and confirm both persist.
18. With every required value non-blank, complete the permit. Edit Taxable Miles and confirm the completed record reopens automatically. This Alpha checks value presence and Field types; it does not yet certify Link target foreign keys.
19. Open **Sources**. Confirm the fictional source is clickable but explicitly marked **Fixture absent**; import is disabled and no checksum or verification claim is shown.
20. Open **Governance**. Run the audit. Review every returned check and its measured count. Confirm the sidebar changes only after the run.
21. Tab through Field-row edit buttons and open a modal. Confirm keyboard focus is visible, remains inside the modal, and returns to the invoking control after closing it.

## Local data, upgrade, and reset

The application stores its Alpha database under the Windows roaming application-data directory:

```text
%APPDATA%\com.bodeeangus.metadataknowledgesystem\metadata-knowledge-system.sqlite3
```

SQLite may also create `-wal` and `-shm` companion files while the application is open.

Before installing a later Alpha, close the application and copy the entire `com.bodeeangus.metadataknowledgesystem` folder somewhere safe. Installing an upgrade is expected to preserve the database and apply versioned migrations once.

For a clean reset, close the application and rename the folder rather than deleting it:

```powershell
$workspace = Join-Path $env:APPDATA 'com.bodeeangus.metadataknowledgesystem'
Rename-Item $workspace "$($workspace)-backup-$(Get-Date -Format yyyyMMdd-HHmmss)"
```

Launching the application again creates a new fictional workspace. The renamed folder remains recoverable. Uninstalling the application should not be treated as a data-deletion operation; inspect and preserve the application-data folder separately.

## Intentional limits

- One fictional Template and one fictional Instance are complete local records. Ten additional fictional Instances are catalogue summaries for navigation testing.
- All 47 current Template definitions are catalogued, but only Temporary Trip Permit Template has its exact imported Field contract.
- The Field Registry exposes 22 loaded Fields: 16 content Fields and six canonical System Fields. It is not yet the complete 131-Field Registry from the Snapshot.
- Field usage pages report only exact Template contracts and Instances currently loaded.
- Editable Links still store text. Known fixture names navigate by explicit fixture IDs; unmatched names use provisional routes. Relational Link IDs, foreign-key validation, target selection, rename continuity, and import reconciliation remain the next data-workspace increment.
- Completion checks required-value presence and Field types. It does not prove referential Link integrity.
- Template structural actions show a plan but do not execute migrations.
- The source File is metadata only. Preview, source storage, checksum verification, and import are not implemented.
- The real Snapshot/vault importer, cloud synchronisation, multi-user access, automatic updater, code signing, and packaged install/launch/uninstall automation are not implemented.

Please record every surprising behaviour, unclear label, missing safeguard, visual defect, and unnecessary click. Product testing is most useful when it is slightly impolite.
