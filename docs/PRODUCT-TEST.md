# Windows Alpha 1 product test

This build is a deliberately narrow vertical slice. It proves that the approved interface can operate as an installed Windows application while the governing rules live behind a Rust command boundary and the data survives in SQLite.

All included records are fictional. Do not enter sensitive or production information into this alpha.

## Installation

1. Download the `Metadata-Knowledge-System-Windows-Alpha` artifact from the GitHub Actions run.
2. Extract the artifact ZIP.
3. Run the enclosed `Metadata Knowledge System_0.1.0_x64-setup.exe` installer.
4. Windows may show a SmartScreen warning because this first alpha is unsigned. Review the publisher information, then continue only if the installer came from this repository's successful workflow run.

## Product-test sequence

1. Open the seeded `Northland Temporary Trip Permit TP 10482` Instance.
2. Edit `Permit Number`, close the application, reopen it, and confirm the value persists.
3. Confirm that `Template`, `Template Version`, `Completed Note`, and all subtype Fields have no edit control.
4. Enter `Alpha Project` in `Project` and `Alpha Expense` in `Transactions`.
5. Complete the record and confirm its completion badge changes.
6. Edit `Taxable Miles` and confirm the completed record reopens automatically.
7. Open Governance, run the integrity audit, and confirm all four governed checks pass.
8. Edit Notes, restart the application, and confirm the Notes persist.

## Intentional limits

- One fictional Template and one fictional Instance are seeded.
- Links accept text in this slice. Selecting a target by stable Instance identifier is scheduled for the next data-workspace increment.
- Template structural actions display their immutable impact plan but do not yet execute migrations.
- Source preview, source import, search indexing, and Obsidian migration are presentation-only.
- There is no cloud synchronisation, multi-user access, automatic updater, or code signing yet.

Please record every surprising behaviour, unclear label, missing safeguard, and unnecessary click. Product testing is most useful when it is slightly impolite.
