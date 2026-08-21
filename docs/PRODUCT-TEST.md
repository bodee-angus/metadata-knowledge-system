# Windows 0.3.0 product test

This test begins with a blank local database and builds a small disposable system entirely through the application. Do not enter sensitive or production information.

## 1. Verify the release

1. Download `Metadata-Knowledge-System-Windows-Product-Test-0.3.0` from a successful **Windows Product-Test Installer** workflow run.
2. Confirm the extracted artifact contains one setup executable plus:
   - `PRODUCT-TEST.md`
   - `ARCHITECTURE.md`
   - `RELEASE-MANIFEST.txt`
   - `SHA256SUMS.txt`
   - `BUILD-PROVENANCE.txt`
   - `Cargo.lock`
3. In PowerShell, run:

   ```powershell
   Get-FileHash '.\Metadata Knowledge System_0.3.0_x64-setup.exe' -Algorithm SHA256
   Get-Content '.\SHA256SUMS.txt'
   Get-Content '.\RELEASE-MANIFEST.txt'
   Get-Content '.\BUILD-PROVENANCE.txt'
   ```

4. Confirm the installer hash matches. Confirm the manifest says version `0.3.0`, database `metadata-knowledge-system-v3.sqlite3`, first-run counts `0 / 0 / 0`, and no Snapshot or demonstration data bundled.
5. Review the source commit, workflow URL, Node and Rust versions, and both lockfile hashes.

The installer is not code-signed. Windows may show SmartScreen; continue only when the checksum and provenance match the trusted workflow artifact.

## 2. Preserve earlier local data

Close every installed Metadata Knowledge System build. In PowerShell:

```powershell
$appData = Join-Path $env:APPDATA 'com.bodeeangus.metadataknowledgesystem'
if (Test-Path $appData) {
  Copy-Item $appData "$appData-backup-$(Get-Date -Format yyyyMMdd-HHmmss)" -Recurse
}
```

If Alpha 0.2.1 was installed, note the size and modified time of:

```text
metadata-knowledge-system.sqlite3
```

Version 0.3.0 must use a separate `metadata-knowledge-system-v3.sqlite3` file. It must not surface, migrate, or modify the former fictional Alpha workspace.

For a truly clean 0.3.0 test, move only the version 3 database and its `-wal` and `-shm` companions out of the application-data folder before launch. Do not delete them.

## 3. Prove the empty-first contract

1. Install and launch the application. Confirm no Command Prompt or blank console window opens.
2. Confirm the first screen is an empty-workspace introduction with a clear **Create Template** action.
3. Confirm visible totals are exactly:

   | Object | Expected |
   |---|---:|
   | Templates | 0 |
   | Fields | 0 |
   | Instances | 0 |

4. Open Templates, Field Registry, Instances, History, and search. Confirm every collection is genuinely empty. A Base is available only after you create a Template, so first launch must not invent one.
5. Confirm there is no Snapshot import control, demonstration-data command, fictional permit, default Template, implicit universal Field, or preclassified object.
6. Before running an integrity audit, confirm the application does not claim the workspace is healthy, verified, synchronised, or passed. Its audit state should be **Not run** or equivalent.
7. Close and relaunch. Confirm the workspace remains empty and persistent rather than being reseeded.

Stop and report a release-blocking failure if any Template, Field, Instance, or Snapshot-derived name appears before you create it.

## 4. Build a disposable hierarchy

Use the application's review and confirmation flow for structural operations.

1. Create a root Template:
   - Name: `Equipment Test Template`
   - Definition: `Disposable root used to test live metadata behaviour.`
2. Create an ordinary Text Field on that Template:
   - Name: `Unit Number Test`
   - Definition: `Records a disposable unit identifier.`
   - Required: Yes
3. Create a child Template:
   - Name: `Tractor Test Template`
   - Parent: `Equipment Test Template`
   - Definition: `Disposable child used to test inheritance.`
4. On the child, create an ordinary Number Field named `Axle Count Test`.
5. Open both Template detail pages. Confirm ancestry is clickable and the child contract shows `Unit Number Test` as inherited and `Axle Count Test` as direct, in deterministic order.
6. Create an Instance from `Tractor Test Template`:
   - Name: `Tractor Test 41`
   - Unit Number Test: `T-41`
   - Axle Count Test: `3`
7. Close and reopen the application. Confirm the hierarchy, contracts, Instance, and values persist.

## 5. Prove universal live Field renaming

1. Open `Tractor Test 41` and note the current Field route for `Unit Number Test`.
2. Rename `Unit Number Test` to `Fleet Unit Number Test` from its label on the Instance page using the pencil, double-click, or `F2` affordance.
3. Enter `Fleet Unit Number Test`, then select the checkmark or press Enter. Inline renames commit directly by stable Field ID and do not open a structural impact-review dialog.
4. Without restarting, confirm `Fleet Unit Number Test` appears in:
   - Field Registry;
   - Field detail;
   - `Equipment Test Template` contract;
   - `Tractor Test Template` inherited contract;
   - the Instance property label;
   - the applicable Base table column;
   - search results and any validation text.
5. Confirm the Field's stable route and ID are unchanged and the value is still `T-41`.
6. Rename the same Field back to `Unit Number Test` from a different surface, such as the Base column or Template contract. Confirm all surfaces update again.
7. Close and reopen. Confirm the canonical name and value persist.

Any surface that retains a stale name after the successful transaction is a release-blocking propagation failure.

## 6. Prove ID-backed Links and Instance rename propagation

1. Create a second root Template named `Project Test Template`.
2. Create an ordinary Link Field named `Driven Tractor Test` on it.
3. Create `Project Test One` and set `Driven Tractor Test` by selecting `Tractor Test 41`.
4. Follow the displayed Link. Confirm it opens the correct Instance page.
5. Rename `Tractor Test 41` to `Tractor Test 69` from any displayed canonical name.
6. Return to `Project Test One`. Confirm the Link now displays `Tractor Test 69` and still opens the same stable Instance ID.
7. Close and relaunch. Confirm the Link target and renamed display survive.

Reject any implementation that stores only the old target name or creates a second target during rename.

## 7. Prove Base projections

1. Open the Base for `Equipment Test Template`.
2. Confirm descendant Instances are included, so `Tractor Test 69` is a row.
3. Confirm the effective shared Field columns are derived from the selected branch and include `Unit Number Test`.
4. Open the Base for `Tractor Test Template`. Confirm its effective contract includes both the inherited Text Field and direct Number Field.
5. Follow the Template, Field, Instance, ancestry, and cell Links from the Base. Confirm each opens its stable-ID page.
6. Rename `Axle Count Test` to `Wheel-End Groups Test` from its Base column. Confirm the Registry, Template contract, Instance editor, and Base update immediately while the stored value remains `3`.
7. Select the edit pencil in the Base value cell containing `3`, change it to `4`, and save. Confirm the Base cell updates immediately and `Tractor Test 69` now shows `4` for `Wheel-End Groups Test`.

## 8. Prove CRUD persistence and constraints

1. Edit the test Template definition, the Field definition, the Instance's ordinary values, and Notes. Relaunch and confirm persistence.
2. Create a disposable Field attached to one Template, rename it, then remove its only Template membership. Confirm the impact review explains the last-use removal. After confirmation, verify the now-unused Field is pruned from the Registry automatically; do not run a separate Delete Field operation. Confirm History records both the membership removal and automatic pruning at the same workspace revision.
3. Attempt to create a second Field named `Unit Number Test`. Confirm the operation is rejected and the original Field remains unchanged.
4. Attempt to delete `Equipment Test Template` while it has a child Template. Confirm deletion is rejected without removing either Template.
5. Attempt to delete `Tractor Test 69` while `Project Test One` links to it. Confirm referential protection blocks the deletion or requires an explicit resolution plan; it must never leave a dangling Link.
6. Remove the Link value, then delete the now-unreferenced test Instance. Confirm the associated Template and Field definitions remain.

## 9. Prove transaction rollback

Before each rejected operation, note object counts and the latest History entry.

1. Try to rename `Wheel-End Groups Test` to the already-used `Unit Number Test`.
2. Confirm the operation reports the duplicate-name error.
3. Confirm both Fields retain their prior names, Template contracts and Instance values are unchanged, object counts are unchanged, and no success audit entry was appended.
4. Repeat with an invalid or cyclic parent change if that operation is exposed. Confirm no partial hierarchy change occurs.

This proves failure rollback. Version 0.3.0 does not promise an undo button for a transaction that already committed successfully.

## 10. Prove navigation and honest status

1. Use every canonical label encountered above as a Link. Confirm Field names, Template names, Instance names, parent and child names, Base names, Link targets, breadcrumbs, table headers, table cells, and search results navigate when the referenced object exists.
2. Press `Ctrl+K`, search by old and new names, and confirm only the current canonical name resolves.
3. Exercise Back and Forward through at least five mixed object pages. Confirm routes remain valid after renames and keyboard focus moves to the destination heading.
4. Run Governance or integrity audit only now. Confirm the result lists checks actually executed and measured counts. An empty or valid workspace may pass; the application must not display an invented claim before the run.
5. Tab through the application. Confirm focus is visible, inline rename is keyboard-accessible, modal focus is contained, Escape cancels without mutation, and focus returns to the invoking control.

## 11. Cleanup and recovery

Close the application. Preserve the test workspace by renaming its version 3 database and companions:

```powershell
$appData = Join-Path $env:APPDATA 'com.bodeeangus.metadataknowledgesystem'
$stamp = Get-Date -Format yyyyMMdd-HHmmss
Get-ChildItem $appData -Filter 'metadata-knowledge-system-v3.sqlite3*' |
  Rename-Item -NewName { "$($_.Name)-product-test-$stamp" }
```

Launch again and confirm a new workspace is empty. Restore a saved database only while the application is closed. Uninstalling the application is not a data-deletion or backup operation.

## Known product-test limits

- No Snapshot or Obsidian-vault importer is provided. This is intentional for the blank-first release.
- Source attachments and their UI are absent. Attachment commands, binary storage, preview, checksums, and recovery journalling are not implemented.
- The backend can serialise the workspace and complete audit history as JSON, but there is no export action in the interface yet. The History screen displays the latest 250 entries.
- Bases are derived from hierarchy and effective Fields. Custom embedded or contextual Base configurations are not implemented.
- There is no end-user undo for a successfully committed transaction.
- A committed change refreshes the active window. There is no external sync, multi-window change subscription, or multi-user editing.
- There is no automatic updater or code signing.
- Backup automation and recovery verification remain separate release work.

Record the exact route, operation, expected result, actual result, and whether a restart was required for every defect. A successful mutation that needs manual refresh or restart is a live-system failure, not a cosmetic inconvenience.
