# Windows 0.4.0 product test

Use disposable names and values throughout this test. Do not enter sensitive or production information. Back up existing application data before installing the product-test build.

## 1. Verify the release

1. Download `Metadata-Knowledge-System-Windows-Product-Test-0.4.0` from a successful **Windows Product-Test Installer** workflow run.
2. Confirm the extracted artifact contains one setup executable plus:
   - `PRODUCT-TEST.md`
   - `ARCHITECTURE.md`
   - `RELEASE-MANIFEST.txt`
   - `SHA256SUMS.txt`
   - `BUILD-PROVENANCE.txt`
   - `Cargo.lock`
3. In PowerShell, run:

   ```powershell
   Get-FileHash '.\Metadata Knowledge System_0.4.0_x64-setup.exe' -Algorithm SHA256
   Get-Content '.\SHA256SUMS.txt'
   Get-Content '.\RELEASE-MANIFEST.txt'
   Get-Content '.\BUILD-PROVENANCE.txt'
   ```

4. Confirm the installer hash matches.
5. Confirm the manifest states:
   - version `0.4.0`;
   - catalog `workspace-catalog.json`;
   - managed databases under `workspaces/<opaque-workspace-id>.sqlite3`;
   - fresh and newly created workspace counts `0 / 0 / 0`;
   - no data shared between workspaces;
   - no Snapshot or demonstration data bundled;
   - an existing 0.3 workspace is copied into one isolated catalog workspace and the original `metadata-knowledge-system-v3.sqlite3` is retained.
6. Review the source commit, workflow URL, Node and Rust versions, and both lockfile hashes.

The installer is unsigned. Windows may show SmartScreen; continue only when the checksum and provenance match the trusted workflow artifact.

## 2. Back up prior application data

Close every Metadata Knowledge System window. In PowerShell:

```powershell
$appData = Join-Path $env:APPDATA 'com.bodeeangus.metadataknowledgesystem'
if (Test-Path $appData) {
  $backup = "$appData-backup-$(Get-Date -Format yyyyMMdd-HHmmss)"
  Copy-Item $appData $backup -Recurse
  Write-Host "Backup: $backup"
}
```

Before installing 0.4.0, note which of these files exist:

```text
metadata-knowledge-system.sqlite3      Alpha 0.2.1; must remain untouched
metadata-knowledge-system-v3.sqlite3   Version 0.3 workspace; must be preserved
```

Do not delete or rename either file for the upgrade test.

## 3. Prove 0.3 preservation and catalog migration

Perform this section only when `metadata-knowledge-system-v3.sqlite3` exists and `workspace-catalog.json` does not yet exist.

1. Before installation, record a few recognizable 0.3 objects and values.
2. Install and launch 0.4.0.
3. Confirm the recognizable 0.3 objects appear in the active workspace with their values and Links intact.
4. Close the application and confirm these now exist:

   ```text
   workspace-catalog.json
   workspaces\workspace_<32-hex-character-id>.sqlite3
   metadata-knowledge-system-v3.sqlite3
   ```

5. Confirm the original root-level `metadata-knowledge-system-v3.sqlite3` still exists as a rollback backup. Its bytes and modification time must not change during migration. If `-wal` or `-shm` companions existed, confirm they also remain unchanged while the managed copy represents the complete database state.
6. Relaunch. Confirm the same workspace is still active and no duplicate Templates, Fields, Instances, or audit entries were created.
7. If the Alpha `metadata-knowledge-system.sqlite3` file existed, confirm it still exists and was not surfaced as a workspace.

Stop on any missing original file, merged record set, duplicate record, broken Link, or unexpected empty replacement. Existing 0.3 data is not “seed data”; preserving it is the upgrade contract.

## 4. Prove the exact blank-workspace contract

On a fresh installation, the initial workspace should already be blank. On an upgrade, open the workspace manager from the control next to the workspace name, choose **New Workspace**, and create `0.4 Blank Acceptance`.

1. Confirm the workspace becomes active immediately.
2. Confirm visible totals are exactly:

   | Object | Expected |
   |---|---:|
   | Templates | 0 |
   | Fields | 0 |
   | Instances | 0 |

3. Open Templates, Bases, Fields, Instances, History, and `Ctrl+K` search. Confirm every collection is genuinely empty. Bases may explain that every Template creates a Base, but no Base record or Template may be invented.
4. Confirm there is no Snapshot import control, demonstration-data command, fictional permit, default Template, implicit universal Field, or preclassified object.
5. Before running an integrity audit, confirm the application does not claim the workspace is healthy, verified, synchronized, or passed.
6. Close and relaunch. Confirm `0.4 Blank Acceptance` remains active, empty, and persistent rather than being reseeded.

Stop if any Template, Field, Instance, or Snapshot-derived name appears before you create it.

## 5. Review the visual system and sidebar

1. Review Overview, Templates, Bases, Fields, Instances, and History in both light and dark themes.
2. Confirm the interface uses a restrained native system typeface, clear information hierarchy, readable contrast, consistent spacing, and uncluttered controls.
3. Confirm keyboard focus is always visible.
4. Drag the right edge of the left navigation panel horizontally. Confirm its width follows smoothly but remains within sensible minimum and maximum bounds.
5. Focus the resize separator and use Arrow Left, Arrow Right, Home, and End. Confirm the same bounded resizing works by keyboard.
6. Restart the application. Confirm the chosen sidebar width persists.
7. Enable the Windows reduced-motion preference, relaunch, and confirm decorative transitions are effectively suppressed without removing information.

Treat illegible text, clipped primary actions, invisible focus, or a sidebar that covers or abandons the workspace as release-blocking defects.

## 6. Prove searchable selection everywhere

Every interaction that chooses from a list must use the same searchable picker.

1. Open each available list selector during the remaining test, including:
   - workspace;
   - parent Template;
   - naming convention;
   - Field Type;
   - Field Role;
   - Instance Template;
   - existing Field;
   - Link and List of Links targets;
   - finite choices such as Yes and No.
2. Type part of an option's name. Confirm filtering is immediate and case-insensitive.
3. Type a value that matches nothing. Confirm a clear no-results state appears and no arbitrary option is submitted.
4. Use Arrow Down and Arrow Up from both the trigger and search box. Confirm focus enters the first or last visible option as appropriate.
5. Use Arrow Up, Arrow Down, Home, End, Enter, and Escape within the list. Confirm selection and cancellation work without a mouse.
6. Click outside an open picker. Confirm it closes without changing the stored selection.
7. In a required picker, attempt to continue without a selection. Confirm the form stays open, focus returns to the picker, and no mutation commits.

## 7. Build a disposable hierarchy from a Template page

Use the application's review and confirmation flow for structural operations.

1. Create a root Template:
   - Name: `Equipment Test Template`
   - Definition: `Disposable root used to test live metadata behavior.`
   - Naming: Entered names
2. Create an ordinary required Text Field on that Template:
   - Name: `Unit Number Test`
   - Definition: `Records a disposable unit identifier.`
3. From the Field Registry, define an unattached ordinary Number Field named `Axle Count Test`.
4. Open `Equipment Test Template`. Confirm **Define Child Template** is visible even though no child exists.
5. Select **Define Child Template**. Confirm the parent is already `Equipment Test Template`, then create:
   - Name: `Tractor Test Template`
   - Definition: `Disposable child used to test inheritance.`
6. On the child, select **Add existing Field**, search for `Axle`, and add `Axle Count Test`.
7. Confirm the child contract shows `Unit Number Test` as inherited and `Axle Count Test` as direct, in deterministic order.
8. Confirm Template ancestry and Field labels are clickable.
9. Create `Tractor Test 41` from the child Template and enter:
   - Unit Number Test: `T-41`
   - Axle Count Test: `3`
10. Relaunch and confirm the hierarchy, contracts, Instance, and values persist.

## 8. Prove universal live Field renaming

1. Open `Tractor Test 41` and note the route and stable ID for `Unit Number Test`.
2. Rename it to `Fleet Unit Number Test` from the Instance label using the pencil, double-click, or `F2`.
3. Confirm the new name appears immediately in:
   - Field Registry and Field detail;
   - root and child Template contracts;
   - the Instance property label;
   - applicable Base headers;
   - search and validation text.
4. Confirm the stable ID and route are unchanged and the value remains `T-41`.
5. Rename it back to `Unit Number Test` from a Base header or Template contract. Confirm every surface updates again.
6. Relaunch and confirm the canonical name and value persist.

Any stale label after a successful commit is a live-system failure.

## 9. Prove ID-backed Links

1. Create a root Template named `Project Test Template`.
2. Create an ordinary Link Field named `Driven Tractor Test` on it.
3. Create `Project Test One` and use the searchable Link picker to select `Tractor Test 41`.
4. Follow the displayed Link. Confirm it opens the correct Instance.
5. Rename `Tractor Test 41` to `Tractor Test 69`.
6. Return to `Project Test One`. Confirm the Link now displays `Tractor Test 69` and opens the same stable Instance ID.
7. Relaunch and confirm the relationship and renamed display persist.

Reject any implementation that stores only the old target name or creates a second target during rename.

## 10. Prove global and Template-level Bases

1. Select **Bases** in the primary navigation. Confirm one Base card appears for every Template and each card opens a stable `#/base/<template-id>` route.
2. Open `Equipment Test Template` and confirm **Open Base** remains available there.
3. Open that Base. Confirm descendant Instances are included, including `Tractor Test 69`.
4. Open the `Tractor Test Template` Base. Confirm its effective columns include the inherited Text Field and direct Number Field.
5. Follow Template, Field, Instance, ancestry, and value Links from the Bases.
6. Rename `Axle Count Test` to `Wheel-End Groups Test` from its Base column. Confirm the Registry, Template, Instance, and both applicable Bases update immediately while the stored value remains `3`.
7. Edit the Base cell from `3` to `4`. Confirm the cell updates and the Instance page now shows `4`.

## 11. Prove discrete workspace isolation

1. Open the workspace manager. Confirm every workspace displays its own name, counts, revision, and active status.
2. In the current acceptance workspace, create a Template named `Workspace Boundary Test` with definition `First workspace only.`
3. Create and activate another workspace named `Isolation Second`.
4. Confirm it begins with `0 Templates / 0 Fields / 0 Instances`, empty History, and revision zero. Nothing from the first workspace may appear in navigation, search, Bases, or Link targets.
5. Create a Template also named `Workspace Boundary Test`, but use definition `Second workspace only.` The same domain name may exist because uniqueness is workspace-local.
6. Switch back using the searchable workspace picker. Confirm only the first definition and first workspace records appear.
7. Switch to `Isolation Second`. Confirm only the second definition appears.
8. Rename `Isolation Second` to `Operations / West .. 2026`. Confirm the rename succeeds, the stable workspace ID does not change, the data remains intact, and the active descriptor updates immediately.
9. Relaunch. Confirm the last active workspace is restored.
10. Confirm workspace records cannot be selected as Link targets from another workspace.

Any shared Template, Field, Instance, value, Link, History entry, revision, or search result is a release-blocking isolation failure.

## 12. Prove governed workspace deletion

1. While `Operations / West .. 2026` is active, confirm its Delete action is disabled or its preview is blocked.
2. Create a third empty workspace named `Deletion Test`, then switch to another workspace.
3. Preview deletion of `Deletion Test`. Confirm counts are measured and the dialog requires the exact workspace ID, not its display name.
4. Enter an incorrect ID. Confirm deletion remains disabled or fails without changing the catalog.
5. Enter the exact ID and confirm deletion. Confirm other workspaces and their data are unchanged.
6. When only one workspace remains in any disposable test setup, confirm deletion of that final workspace is blocked.
7. Relaunch and confirm the deleted workspace does not reappear and the active workspace remains valid.

Do not delete the preserved 0.3 workspace during product testing.

## 13. Prove CRUD constraints and rollback

1. Edit a test Template definition, Field definition, Instance values, and Notes. Relaunch and confirm persistence.
2. Create a disposable Field attached to one Template, then remove its only Template membership. Confirm the impact preview explains last-use removal and the Field is pruned automatically in the same revision.
3. Attempt to create a second Field named `Unit Number Test`. Confirm rejection and no partial change.
4. Attempt to delete `Equipment Test Template` while it has a child. Confirm rejection without removing either Template.
5. Attempt to delete `Tractor Test 69` while `Project Test One` links to it. Confirm referential protection blocks deletion.
6. Try to rename `Wheel-End Groups Test` to the already-used `Unit Number Test`. Confirm both Fields, contracts, values, counts, and History remain unchanged.
7. Repeat with a cyclic parent change if exposed. Confirm no partial hierarchy change occurs.

This proves transaction rollback. Version 0.4.0 does not provide end-user undo for a transaction that already committed successfully.

## 14. Prove navigation, accessibility, and honest status

1. Use every canonical label encountered above as a Link. Confirm Template, Field, Instance, parent, child, Base, Link-target, breadcrumb, table-header, and search-result references navigate when the target exists.
2. Press `Ctrl+K`, search by old and new names, and confirm only the current canonical name resolves.
3. Exercise Back and Forward through at least five mixed pages. Confirm stable routes remain valid after renames and workspace switching never leaves a route from the former workspace.
4. Run the integrity audit only now. Confirm it lists checks actually executed and measured counts. The application must not display invented success before the run.
5. Tab through the application. Confirm modal focus is contained, Escape cancels without mutation, and focus returns to the invoking control.
6. Use the picker, inline rename, workspace manager, sidebar resize separator, and Base value editor entirely by keyboard.

## 15. Cleanup and recovery

Use the workspace manager to switch away from and delete only the disposable workspaces you created. Preserve the original application-data backup and root-level 0.3 rollback database.

Uninstalling the application is not a data-deletion or backup operation. Restore filesystem backups only while every application window is closed.

## Known product-test limits

- No Snapshot or Obsidian-vault importer.
- No source-attachment storage or interface.
- Backend JSON export has no interface.
- Bases do not yet support saved custom filters, grouping, sorting, or contextual definitions.
- No end-user undo for successful committed operations.
- No cloud sync, external sync, multi-user editing, or multi-window live subscription.
- No workspace duplicate, archive, export, or restore interface.
- No automatic backup scheduling or recovery-verification UI.
- No automatic updater or code signing.
- Browser preview has one temporary in-memory workspace; persistent multi-workspace testing requires the installed application.

Record the exact workspace ID, route, operation, expected result, actual result, and whether a restart was required for every defect. A successful mutation that needs manual refresh or restart is a live-system failure, not a cosmetic inconvenience.
