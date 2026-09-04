# Clade 0.9.1 Windows product test

Use disposable names, values, and files throughout this test. Do not enter sensitive or production information. Back up existing application data before installing the product-test build.

## 1. Verify the release

1. Download `Clade-Windows-Product-Test-0.9.1` from a successful **Windows Product-Test Installer** workflow run.
2. Confirm the extracted artifact contains one setup executable plus:
   - `PRODUCT-TEST.md`
   - `ARCHITECTURE.md`
   - `RELEASE-MANIFEST.txt`
   - `SHA256SUMS.txt`
   - `BUILD-PROVENANCE.txt`
   - `Cargo.lock`
3. In PowerShell, run:

   ```powershell
   Get-FileHash '.\Clade_0.9.1_x64-setup.exe' -Algorithm SHA256
   Get-Content '.\SHA256SUMS.txt'
   Get-Content '.\RELEASE-MANIFEST.txt'
   Get-Content '.\BUILD-PROVENANCE.txt'
   ```

4. Confirm the installer hash matches.
5. Confirm the manifest states:
   - product `Clade` and version `0.9.1`;
   - catalog `workspace-catalog.json`;
   - managed databases under `workspaces/<opaque-workspace-id>.sqlite3`;
   - one user-selected portable Workspace Folder per workspace, containing verified database revisions, history, and attachments;
   - the readable `Inbox`, `Attachments/<Template lineage>/<Instance>`, and `Archive` hierarchy plus private `.clade/revisions` history;
   - removing or disconnecting a workspace does not remove its portable Workspace Folder;
   - cohesive 14px rounded collection shells;
   - separate protected Intrinsic Templates, authoritative Temporal and Location Fields, and shortest-depth Embedded Bases with provenance;
   - guided Function Fields and saved Analytics with charts and exact-value tables;
   - a removable generic Example Workspace plus a separate blank workspace only on genuinely fresh installation;
   - every user-created workspace begins with counts `0 / 0 / 0`;
   - no data shared between workspaces;
   - no Snapshot or user data bundled; example records are generic and authored for Clade;
   - attachment ownership is not shared between Instances;
   - an existing populated 0.7 workspace is published into its already selected folder without replacing local data, and an existing 0.3 workspace is copied into one isolated catalog workspace with the original `metadata-knowledge-system-v3.sqlite3` retained.
6. Review the source commit, workflow URL, Node and Rust versions, architecture, and both lockfile hashes.

The installer is unsigned. Windows may show SmartScreen; continue only when the checksum and provenance match the trusted workflow artifact.

At both 1560×980 and the supported 1080×700 minimum, confirm that the Inspector button remains available, the Inspector opens as a drawer when space is constrained, the sidebar cannot crowd out the main content, table headings remain visible while scrolling, and no primary page requires horizontal scrolling outside its deliberate table area.

## 2. Back up prior application data

Close every Clade window. In PowerShell:

```powershell
$appData = Join-Path $env:APPDATA 'com.bodeeangus.metadataknowledgesystem'
if (Test-Path $appData) {
  $backup = "$appData-backup-$(Get-Date -Format yyyyMMdd-HHmmss)"
  Copy-Item $appData $backup -Recurse
  Write-Host "Backup: $backup"
}
```

Before installing 0.9.1, note which of these files exist:

```text
metadata-knowledge-system.sqlite3      Alpha 0.2.1; must remain untouched
metadata-knowledge-system-v3.sqlite3   Version 0.3 workspace; must be preserved
workspace-catalog.json                 Version 0.4 catalog, if previously installed
```

Do not delete or rename them for the upgrade test.

Prepare these disposable directories outside Clade's application-data directory:

- empty `Clade Upgrade Files A` and `Clade Upgrade Files B` directories for legacy workspaces;
- an empty `Clade Acceptance Files` directory;
- an empty `Clade Acceptance Files Changed` directory on a different local path;
- an empty `Clade Isolation Files` directory;
- if available, an empty directory inside iCloud Drive for Windows or another test cloud-synchronised location.

Also prepare a small set of same-named files in different source directories, plus filenames containing spaces and Windows-sensitive punctuation. Do not select a production folder or a folder shared by another application.

## 3. Prove migration and preservation

### Existing populated 0.7 catalog and chosen folder

If `workspace-catalog.json` exists:

1. Before installation, record recognizable Templates, Fields, Functions, Analyses, Instances, values, Links, workspace names, revisions, Inbox files, attachments, and the hashes of managed bytes in two workspaces. Record the configured chosen folder and any existing `workspace_<id>.attachments` directories. Copy the complete application-data directory and chosen folder as test backups.
2. Install and launch Clade 0.9.1.
3. Confirm the already populated local database remains authoritative during the one-time upgrade. The active workspace must not become blank and must not receive Example Workspace records.
4. Inspect the already chosen folder. Confirm it now contains `About This Clade Vault.txt`, `Inbox`, `Attachments`, `Archive`, `.clade/workspace.json`, and at least one verified immutable snapshot plus revision record under `.clade/revisions`.
5. Confirm every recorded object, value, Link, Analysis, audit entry, Inbox file, and attachment remains intact. Verify managed file hashes. Confirm the old local database family and prior attachment hierarchy still exist as recovery material and were not destructively moved.
6. Close and relaunch. Confirm the vault migration is not repeated, no duplicate records or history entries appear, and the observed portable head remains stable until the next real edit.
7. Make one disposable metadata edit. Confirm the workspace revision advances and a new immutable child revision is published. Relaunch and confirm the edit remains.
8. If another workspace had no configured folder, connect `Clade Upgrade Files B` and confirm the copy/checkpoint/verify process completes before the catalog path changes.

Stop immediately on an empty replacement, missing object, changed attachment hash, deleted backup, rewritten older vault snapshot, or a marker published before its referenced snapshot verifies.

### Uncataloged 0.3 database

If `metadata-knowledge-system-v3.sqlite3` exists and `workspace-catalog.json` does not:

1. Record recognizable 0.3 objects and values.
2. Install and launch Clade 0.9.1.
3. Confirm the recognizable objects appear in the active workspace with values and Links intact.
4. If prompted for a Workspace Folder, choose **Not Now** and confirm the recognizable metadata remains usable. Then connect `Clade Upgrade Files A` from Files.
5. Confirm legacy managed files and a complete verified database revision are published while the original root database and any private internal `.attachments` directory remain as backups.
6. Close the application and confirm these now exist:

   ```text
   workspace-catalog.json
   workspaces\workspace_<32-hex-character-id>.sqlite3
   <selected Workspace Folder>\Inbox\
   <selected Workspace Folder>\Attachments\
   <selected Workspace Folder>\Archive\
   <selected Workspace Folder>\.clade\revisions\
   metadata-knowledge-system-v3.sqlite3
   ```

7. Confirm the original root-level `metadata-knowledge-system-v3.sqlite3` and any original sidecars retain their bytes and modification times.
8. Relaunch. Confirm no duplicate objects or audit entries were created.
9. If `metadata-knowledge-system.sqlite3` exists, confirm it remains untouched and does not appear as a workspace.

Stop on any missing backup, merged record set, duplicate record, broken Link, or unexpected empty replacement.

## 4. Prove fresh-install example and blank-workspace contracts

1. In a disposable environment with no catalog, managed workspace database, or legacy v3 database, launch Clade. Confirm **Example Workspace** is active and a separate blank **My Workspace** exists.
2. Explore the example. Confirm it demonstrates Person and Activity Templates, Meeting and Focus Session inheritance, reusable Fields, links between people and activities, a calculated Duration, populated Bases, Graph relationships, Notes, History, and a saved **Time by Activity Type** Analytics bar chart. Confirm all Date and Date & time values are human-readable.
3. Confirm the example contains no Snapshot-derived, personal, trucking, or tester data and no bundled attachment. Restart and confirm the example is not duplicated.
4. Switch to **My Workspace**, preview removal of Example Workspace, type its exact ID, and remove it. Confirm removal succeeds and My Workspace remains. Restart and confirm the example does not reappear.
5. Confirm an unconfigured workspace explains the difference between creating/migrating into a folder and **Open Existing Folder** before any native picker. Choose **Not Now** and confirm imports remain blocked while metadata navigation works.
6. Start **New Workspace**, enter `Cancelled Root Test`, then cancel the native folder picker. Confirm no partial workspace, database, catalog entry, or folder is created.
7. Start **New Workspace** again with name `0.9 Blank Acceptance`, choose `Clade Acceptance Files`, and confirm it activates only after a complete portable vault is published and verified.
8. Confirm Files displays the selected folder and enables imports. Confirm the new workspace totals are exactly:

   | Object | Expected |
   |---|---:|
   | Templates | 0 |
   | Fields | 0 |
   | Instances | 0 |
   | Inbox files | 0 |
   | Attachments | 0 |

9. Open Templates, Bases, Fields, Instances, Analytics, Graph, Files, History, and `Ctrl+K` search. Confirm every collection is genuinely empty.
10. Confirm no Example or Snapshot record appears in this user-created workspace and no implicit universal Field exists.
11. Confirm the application does not claim the workspace passed an integrity audit before one is run.
12. Close and relaunch. Confirm the blank workspace remains configured, empty, and persistent rather than being seeded.

## 5. Review appearance, readability, and the connector tree

1. Review Overview, Templates, Bases, Fields, Instances, Graph, Files, and History in both light and dark themes.
2. Confirm primary and secondary text are comfortably readable, controls have consistent sizing, and no random diamond symbols are used as decoration.
3. Open **Appearance**. Choose a markedly different accent with the colour well, then enter a valid hexadecimal colour manually.
4. Confirm Links, selections, focus rings, and primary controls update immediately while warning, success, and danger colours retain their semantic meaning.
5. Enter an invalid hex value. Confirm it is rejected clearly without corrupting the saved accent. Select **Reset**, then choose a nondefault accent for later persistence testing.
6. Create the hierarchy from section 7, then return here. Confirm the sidebar tree shows continuous vertical spines and horizontal branch connectors rather than caret-shaped disclosure marks. Expand and collapse a branch with its quiet circular junction control and the Left/Right arrow keys.
7. Open the full Templates page and confirm the same parent/child connector grammar remains visible through roots, siblings, and grandchildren.
8. Double-click several Template, Field, and Instance names. Confirm no pencil buttons appear, the inline editor has no Done button, and a valid rename saves once when you click away. Confirm F2 and Escape remain usable from the keyboard.
9. Review the Bases directory, one populated Base, Files, a Field detail page, and an Instance detail page. Confirm Base-directory rows align as compact units, subtype groups use quiet section labels rather than tinted full-width banners, and every section heading stands alone without small helper, caption, or exponent-like text beside it.
10. Review Field Registry, global Instances, full and embedded Bases, summary grids, card grids, hierarchy canvases, contract and simple lists, managed-file lists, workspace cards, and Inspector collections. Confirm every major collection shell uses the same approximately 14-pixel rounded outer boundary, clips its header and rows cleanly at every corner, and never exposes sharp outer table corners. Confirm a nested table does not add a doubled frame inside an already rounded parent.
11. Drag the sidebar's right edge. Then focus the separator and use Arrow Left, Arrow Right, Home, and End. Confirm bounded resizing works with pointer and keyboard.
12. Restart. Confirm theme, accent, and sidebar width persist.
13. Enable Windows reduced motion and confirm decorative transitions are suppressed without removing information.

Treat tiny metadata, clipped actions, broken connectors, invisible focus, insufficient accent contrast, or an unusable sidebar as release-blocking defects.

14. Collapse the right-side Inspector, navigate through several routes, and restart Clade. Confirm the Inspector stays collapsed application-wide. Expand it and confirm it shows only concise secondary metadata; it should disappear on a route with nothing useful to inspect.

## 6. Prove searchable selection everywhere

Exercise every list selector encountered during the remaining test, including:

- workspace;
- parent Template;
- naming convention;
- Field Type and Field Role;
- allowed target Template;
- Field-introduction destination Template;
- Instance Template;
- existing Field;
- Link and List of Links targets;
- finite value choices.

For each representative picker:

1. Type part of an option's name. Confirm immediate case-insensitive filtering.
2. Type a value that matches nothing. Confirm a clear no-results state and no arbitrary submission.
3. Use Arrow Up, Arrow Down, Home, End, Enter, and Escape.
4. Click outside. Confirm the picker closes without changing the stored value.
5. Leave a required picker empty. Confirm focus returns to it and no mutation commits.
6. In a List of Links picker, confirm selected targets retain their explicit order and can be reordered before commit.
7. Use a picker with enough options to exceed its natural result height. Before opening it, note the dialog's natural width and height.
8. Open the picker. Confirm the dialog enlarges smoothly in both dimensions, remains inside a 24-pixel viewport gutter, and never exceeds the 820-pixel height ceiling.
9. Confirm the picker is laid out inside the enlarged dialog rather than floating beyond its edge. With ordinary forms, only the results region scrolls. When a tall form leaves insufficient space, the dialog may scroll but must reserve at least 126 pixels for visible results.
10. Filter the results and resize the application window. Confirm the dialog recalculates its available height without clipping the search input, results, or form actions.
11. Close the picker with Escape or by choosing an option. Confirm the dialog returns to its natural form size and focus returns according to the same picker rules.
12. Repeat with at least two different searchable dialogs, for example **Add existing Field** and **Create Instance**, to confirm the behavior is shared rather than form-specific.
13. Edit an existing Link Field near the bottom of a tall form. Open **Allowed target Template**, type part of a known Template name, and confirm matching candidates remain visible and selectable.

## 7. Build a disposable Template system

Use impact review and confirmation for structural operations.

1. Create root `Project Test Template`, definition `Disposable project root.`, naming **Entered names**.
2. On its detail page, confirm these actions are present:
   - **Edit Template**
   - **Define Child Template**
   - **Open Base**
   - **Create Instance**
3. Select **Create Instance** there. Confirm `Project Test Template` is preselected, create `Project Test One`, and confirm it opens under that Template.
4. Return to the Template and define required Text Field `Project Code Test`.
5. Use **Define Child Template** to create `Freight Project Test Template` with the parent preselected.
6. Create root `Document Test Template`, definition `Disposable document root.`, naming **Entered names**.
7. Define direct Date Field `Document Date Test`.
8. Define direct Link Field `Project Link Test`; choose `Project Test Template` as its allowed target Template.
9. Define direct List of Links Field `Related Projects Test`; choose `Project Test Template` as its allowed target Template.
10. Under Document, create `Receipt Document Test Template` and direct Text Field `Receipt Number Test`.
11. Under Document, create `Project Document Test Template`; under it create `Freight Document Test Template` and direct Text Field `Permit Number Test`.
12. Create root `Equipment Test Template`, direct Text Field `Unit Number Test`, child `Tractor Test Template`, and direct child Text Field `Movable Detail Test`.
13. Confirm every inherited/direct contract label, parent, child, and Base reference is clickable and reaches the correct stable-ID page.
14. On a Template with several direct Fields, drag the six-dot handle on one row to a new position and release. Confirm the order saves immediately without arrow buttons or a confirmation dialog. Relaunch and confirm persistence. Repeat with the handle's Arrow Up, Arrow Down, Home, and End keyboard controls.

## 8. Prove live Field identity and safe introduction movement

1. Open **Fields**. Confirm every row displays **Created** and **Edited**, and the Registry follows creation time newest first: `Movable Detail Test`, which was created after `Unit Number Test`, appears above it. Confirm the ordering is not alphabetical. Add enough disposable Fields to exceed the former short-box height, then confirm the collection continues through the available content area and the page scrolls vertically without a separate vertical scrollbar trapped inside the Registry.
2. Create `Tractor Test 69` from the Tractor Template and enter:
   - Unit Number Test: `T-69`
   - Movable Detail Test: `Preserve me`
3. Rename `Unit Number Test` to `Fleet Unit Number Test` from its Instance label.
4. Confirm the new name appears immediately in Field Registry/detail, both Template contracts, the Instance label, applicable Base columns, search, and validation text; confirm `T-69` remains stored.
5. Return to **Fields**. Confirm the renamed Field retained its original **Created** value and creation-order position, did not jump above newer Fields, and now shows a later **Edited** value.
6. Open `Movable Detail Test` in its dedicated Field view. Under **Direct introductions**, choose **Move introduction** for `Tractor Test Template` and move it to parent `Equipment Test Template`.
7. Confirm the impact preview reports the affected branch, the move succeeds, the value `Preserve me` remains, and Tractor now inherits the Field from Equipment.
8. Create exact Instance `Equipment Test One`, fill `Fleet Unit Number Test` and `Movable Detail Test`, then try moving `Movable Detail Test` downward to Tractor.
9. Confirm the move is blocked because the populated Equipment value would lose Field coverage. Confirm no declaration or value changed.
10. Clear only `Equipment Test One`'s `Movable Detail Test`, preview again, and move the introduction to Tractor. Confirm Tractor's populated value remains.
11. Try a destination that would duplicate a surviving direct or inherited introduction if one is available. Confirm the redundant structure is blocked.
12. Rename `Fleet Unit Number Test` back to `Unit Number Test` from a Base header. Confirm every surface refreshes without a manual reload.

## 9. Prove automatic completion

1. Open `Project Test One`. Confirm it became incomplete when `Project Code Test` entered its effective contract.
2. Set Project Code Test to `P-001`. Confirm the Instance becomes complete automatically; there must be no manual completion checkbox or button.
3. Add Text Field `Project Description Test` to `Project Test Template`. Confirm `Project Test One` and applicable descendant Instances become incomplete immediately.
4. Fill Project Description Test. Confirm `Project Test One` becomes complete.
5. Clear Project Code Test. Confirm it becomes incomplete; restore the value and confirm it completes again.
6. Create a Checkbox Field on Project, set it explicitly to **No**, and confirm `false` counts as populated. Create a Number Field, set it to `0`, and confirm zero counts as populated.
7. Create an Instance from a Template with no Fields, if available. Confirm it is complete because every Field in its empty contract is already satisfied.
8. Relaunch. Confirm all displayed completion states are rederived and remain correct.

## 10. Prove constrained ID-backed Links

1. Create `Freight Project Test One` from the Freight Project child and populate every effective Project Field.
2. Create `Tractor Test 70` from the Equipment branch.
3. Create `Document Test Root One` from Document.
4. Edit Project Link Test on that Document. Confirm the searchable target picker contains `Project Test One` and `Freight Project Test One` because both satisfy the Project branch.
5. Confirm `Tractor Test 69` and `Tractor Test 70` do not appear, even when searched by exact name.
6. Link Project Link Test to `Project Test One`; link Related Projects Test to both Project Instances in an explicit order.
7. Rename `Project Test One`. Confirm both Link displays update while still navigating to the same Instance ID.
8. Edit the Field definition for Project Link Test and try changing its allowed target to Equipment. Confirm the operation is blocked because it would invalidate the existing Project Link.
9. Try reclassifying the linked target to an ineligible Template. Confirm incoming Link constraints block that operation.
10. Relaunch and confirm target constraints, ordered Links, and navigation persist.

Reject any implementation that offers unrelated targets, stores only target names, silently clears invalid Links, or allows a crafted mutation to bypass the target branch.

## 11. Prove recursive grouped Bases and newest-first order

Create these Instances in the listed order, pausing briefly if necessary so creation times differ:

1. `Document Root Older` from Document.
2. `Receipt Older` from Receipt Document.
3. `Project Document Exact` from Project Document.
4. `Freight Document Exact` from Freight Document.
5. `Receipt Newer` from Receipt Document.
6. Create an empty child Template `Unused Document Branch Test Template` under Document, with no Instances.

Then open Document Base and confirm:

1. Exact Document Instances appear at the root rather than in a child group.
2. Receipt Document is a subgroup containing only Receipt exact Instances.
3. `Receipt Newer` precedes `Receipt Older`; creation time is newest first, not alphabetical.
4. Project Document is a subgroup containing its exact Instance.
5. Freight Document appears as a nested subgroup beneath Project Document and contains only its exact Instance.
6. The empty Unused branch does not appear.
7. If Project Document's exact Instance is removed, its group remains as the necessary intermediate parent for Freight Document.
8. Columns are exactly Document's complete effective contract: Document Date Test, Project Link Test, and Related Projects Test. Receipt Number Test and Permit Number Test do not leak into this ancestor Base.
9. Open Receipt Base. Confirm its columns add Receipt Number Test because that Field is in Receipt's effective contract.
10. Edit a Base cell and rename a Field header. Confirm the corresponding Instance and Field pages update immediately.
11. Open the global **Instances** destination. Confirm it is a workspace-wide grouped view, not the former flat Instance table.
12. Confirm each populated root Template appears as a top-level group and descendant Templates nest recursively beneath the correct root.
13. Confirm every group contains only Instances created from that exact Template. An Instance must never be flattened into an ancestor group merely because it inherits that ancestor's contract.
14. Confirm the empty Unused Document branch and any entirely empty root branch are omitted, while an empty Project Document group remains when needed to connect its populated Freight Document descendant.
15. Confirm the global Instances view and every dedicated Base display **Created** and **Edited** for each Instance. Confirm rows inside each exact Template group are newest first and use creation time rather than last-modified time. Edit an older Instance, then confirm **Edited** advances but the row does not move ahead of a newer Instance.
16. Confirm the global columns are exactly **Instance**, **Exact Template**, **Completion**, **Created**, and **Edited**.
17. Follow an Instance name and Exact Template name from the table. Confirm both navigate to their stable-ID detail pages.
18. Confirm descendant-specific Fields do not appear as global columns. Return to a dedicated Template Base and confirm its effective Field columns and typed cell editing remain unchanged, with **Created** and **Edited** appended only as universal system metadata.
19. Confirm each descendant group is a restrained indented section label with its count beside it, rather than a full-width accent-coloured data row. With enough rows to exceed the former short-box height, confirm the global Instances collection fills the available content area and uses page scrolling rather than its own arbitrarily capped vertical scrollbar.

## 12. Prove automatic exact-Template embedded Bases

1. Populate `Receipt Newer` so both Project Link Test and Related Projects Test link to the renamed `Project Test One`.
2. Populate `Freight Document Exact` so Project Link Test also links to that same Project.
3. Open the target Project Instance.
4. Confirm separate **Receipt Document Test Template** and **Freight Document Test Template** embedded Bases appear under inbound relationships without manual configuration.
5. Confirm each panel contains only Instances created from that exact source Template. There must be no combined Document panel and no ancestor-to-descendant pseudo-hierarchy inside either embedded Base.
6. Confirm `Receipt Newer` appears only once even though two Fields on it link to the target.
7. Confirm the Receipt panel identifies both relationship Fields and uses Receipt Document's effective user-Field columns plus the universal **Created** and **Edited** columns. Confirm the Freight panel independently uses Freight Document's effective contract.
8. Open an Equipment Instance with no inbound Links. Confirm no empty prospective embedded Base appears.
9. Remove every Link to the Project target. Confirm the embedded Base disappears after the committed refresh.
10. Restore at least one Link. Confirm the embedded Base returns automatically.

The outbound Link values are authoritative. There must be no separately editable backlink list on the target.

## 13. Prove the hardware-accelerated 3D Graph

1. Open **Graph** with the disposable hierarchy and Instances created above. Confirm there is one node per current Template and Instance and no demonstration nodes.
2. Confirm inheritance, Template-to-Instance governance, and populated Link relationships use visibly distinct edge styles or legend entries.
3. Confirm every visible node has a readable nearby name label and labels track their nodes while the camera or graph moves.
4. Drag empty space to orbit, use Shift-drag or middle-drag to pan, and scroll to zoom. Confirm interaction remains fluid and the force-directed layout keeps rendering independently from the camera.
5. Drag a node directly. Confirm it follows the pointer while linked and nearby nodes visibly respond, then continues participating in the simulation after release.
6. Pause the simulation. Confirm node motion and continuous rendering stop while selection and camera controls remain coherent. Resume and then reset the layout.
7. Click a node that is visibly away from the centre. Confirm the view reorients so the selected node becomes the centre of the 3D viewport. Scroll immediately to zoom in and out around that centered selection. Click a second distant node and confirm it becomes the new centre without pinning either node or resetting the force layout.
8. Search for a Template and an Instance, focus each result, select the node, and navigate directly to its canonical detail page.
9. Select overlapping or nearby nodes and confirm hit testing chooses a visible node rather than navigating arbitrarily.
10. Run Clade with GPU/WebGL2 disabled if practical. Confirm the Graph shows a clear hardware-support fallback and every non-Graph feature remains functional.
11. Switch to a blank workspace. Confirm the Graph shows an honest empty state rather than fixture nodes.

Treat a 2D canvas masquerading as 3D, CPU-only DOM-node animation, fixture data, broken direct navigation, or an unrecoverable WebGL failure as release-blocking.

## 14. Prove the Files Inbox and native picker

Prepare disposable files outside Clade and record their hashes. Include two different files with the same original filename and one filename containing spaces and Windows-sensitive punctuation.

1. Open **Files**. Confirm **Workspace Folder** displays the exact user-selected portable folder for the active workspace, not a private `.attachments` directory under application data.
2. Choose **Copy Path**, paste it into a disposable text field, and confirm it matches the displayed path. Choose **Open Folder** and confirm Explorer opens that exact root.
3. Choose **Import to Inbox**. Confirm the ordinary native Windows file picker appears promptly and no PowerShell or command window flashes.
4. Select the prepared files. Confirm Clade copies them into `Inbox` while the originals remain byte-for-byte unchanged.
5. Inspect the physical names. Confirm each uses a sanitized readable stem and original extension. Confirm equal names remain distinct through a bounded stable suffix without exposing full IDs throughout every path segment. Test `CON`, `AUX`, `NUL`, `COM1`, `LPT1`, case-only duplicates, long names, and deep Template lineage; no path may escape, collide, or exceed the supported Windows budget.
6. Open and reveal one Inbox file. Confirm File Explorer highlights the managed copy under `<root>\Inbox`, including when the selected root or filename contains spaces.
7. Attach that file to an existing Instance. Confirm it disappears from Inbox, appears once on that Instance, retains its stable file identity, and is not offered to another Instance.
8. In Explorer, confirm the claimed file now lives at `Attachments\<root Template>\<child Template>\<Instance>\<file>.ext` for the owner's actual lineage. Every segment must remain understandable while collision suffixes appear only where required.
9. For a second Inbox file, choose **Create Instance**, select a Template, and complete creation. Confirm the new Instance exclusively owns the file and receives its own readable Instance directory.
10. Import another disposable file, archive it while unassigned, and confirm it moves to `Archive\Inbox`. Restore it to Inbox, archive it again, cancel permanent deletion, then confirm deliberate permanent deletion removes only the managed copy.
11. Place an unrelated `user-note.txt` and an unrelated folder directly in the selected root using Explorer. Refresh and relaunch. Confirm Clade does not import, adopt, move, rename, archive, or delete either entry.
12. Copy one Clade-managed file to a disposable folder with Explorer. Confirm the managed original continues to open and the copied-out file is ordinary independent data.
13. For one fully disposable managed file, rename it in place with Explorer. Confirm Clade reports the expected managed file as missing and does not adopt the renamed path as a new record. Restore its exact Clade-managed name before continuing. This verifies why users should copy files freely but should not rename, move, or delete managed entries in place.
14. Record every managed file's size and SHA-256 in the current folder. Choose **Move Folder** and select `Clade Acceptance Files Changed`. Confirm Clade copies every file, publishes a verified database revision, and displays the new path only after the complete vault succeeds.
15. Confirm the prior Workspace Folder still exists with its prior bytes unchanged. Folder moves are copy-first and do not delete the previous folder.
16. Close Clade, temporarily rename the newly configured folder so its catalog path is unavailable, and relaunch. Confirm the local recovery metadata remains readable and edits or file commands clearly report that synchronization is unavailable. Restore the exact folder path, refresh, and confirm normal operation recovers without a blank replacement.
17. If an iCloud Drive for Windows or other test cloud-synchronized directory is available, create a disposable workspace there. Import a small file, make a metadata edit, and confirm both the readable hierarchy and a new immutable `.clade/revisions` child appear after the provider syncs.
18. Switch workspaces and confirm the displayed root changes and neither Inbox names nor managed bytes appear in the other workspace.

Stop on a console flash, delayed intermediary picker, modified external original, path collision, duplicate ownership, silent adoption of unknown files, deletion of a prior folder, an empty replacement caused by an unavailable folder, cross-workspace visibility, or permanent deletion without confirmation.

## 15. Prove managed multi-attachments

Prepare disposable valid files outside the application: one PNG or JPEG, one PDF, one MP3 or WAV, one MP4 or WebM, and one unsupported small file such as `.txt`. Record their names, sizes, and hashes.

1. Open an Instance and select **Add attachments**.
2. Use the native multi-file picker to choose all five files in one action.
3. Confirm all five appear on that one Instance in upload order with original filenames and sizes.
4. Confirm the external originals still exist with unchanged bytes and timestamps.
5. Confirm image, PDF, audio, and video receive inline viewers or players; confirm the unsupported file receives a usable fallback card.
6. Select **Open** for two types. Confirm Windows opens each managed copy in its default application.
7. Select **Open containing folder**. On Windows, confirm File Explorer highlights the exact managed file under the owning Instance's readable Template lineage in the selected Workspace Folder, not the original source path. On Linux, confirm the desktop file manager opens that containing folder. Repeat with a duplicate original filename, spaces, Unicode, and a long canonical path.
8. Reorder attachments with the available ordering controls. Relaunch and confirm the new order persists.
9. Confirm there is no “attach existing” or owner-reassignment picker. A managed attachment object must never appear as attachable to another Instance.
10. Switch workspace. Confirm no attachment names, previews, archive rows, or target paths leak into the other workspace.

## 16. Prove Archive, restore, and permanent deletion

1. Archive the disposable PDF from its Instance. Confirm it disappears from active attachments and appears in the **Archive** section of Files.
2. From Files → Archive, confirm it can still be opened and shown in Explorer under `Archive\Attachments\<lineage>\<owner>`.
3. Restore it. Confirm it returns to its original owning Instance and is not offered to another owner.
4. Archive it again. Choose **Delete permanently** but cancel the confirmation. Confirm metadata and bytes remain recoverable.
5. Confirm permanent deletion. Verify it disappears from Archive and its managed file no longer exists.
6. Try to delete an Instance that owns an active attachment. Confirm deletion is blocked.
7. Archive all its attachments and try again. Confirm deletion remains blocked because archived files retain that owner.
8. Permanently delete all of that Instance's archived attachments, then confirm governed Instance deletion can proceed if no other dependency blocks it.
9. Run an integrity audit. Confirm it explicitly verifies managed file presence, size, and SHA-256, rather than merely checking attachment rows.

Stop on missing bytes after import, cross-Instance attachment sharing, an Archive action that deletes immediately, restore to the wrong owner, or File Explorer resolving outside managed storage.

## 17. Prove discrete workspace isolation and global appearance

1. Open the workspace manager. Confirm every workspace displays its own name, counts, revision, and active status.
2. In the current acceptance workspace, create `Workspace Boundary Test` with definition `First workspace only.`
3. Create and activate `Isolation Second`.
4. Choose the separate `Clade Isolation Files` root during creation. Confirm it begins with 0 Templates, 0 Fields, 0 Instances, no attachments, empty History, and revision zero.
5. Confirm nothing from the first workspace appears in navigation, search, Graph, Bases, embedded Bases, Files, or Link targets.
6. Create `Workspace Boundary Test` with definition `Second workspace only.` The same name may exist because uniqueness is workspace-local.
7. Switch back with the searchable workspace picker. Confirm only the first definition and records appear.
8. Confirm the accent colour, theme, sidebar width, and Inspector state remain as chosen; these are application-wide presentation preferences.
9. Rename `Isolation Second` to `Operations / West .. 2026`. Confirm its stable ID and storage paths do not change.
10. Try to change its root to the first workspace's exact root, a child of that root, and a parent containing that root. Confirm all three overlap attempts are rejected without changing either workspace.
11. Try to select Clade's private application-data directory, a parent containing it, and a child beneath its `workspaces` directory. Confirm all three are rejected.
12. Relaunch. Confirm the last active workspace and its data are restored.

Any shared domain object, value, Link, attachment, History entry, revision, or search result is a release-blocking isolation failure.

## 18. Prove governed workspace deletion

1. While `Operations / West .. 2026` is active, confirm its Delete action is blocked.
2. Create `Deletion Test` with its own disposable empty external root, attach a disposable file to one of its disposable Instances, then switch away.
3. Record the exact portable Workspace Folder and attachment hash. Preview removal. Confirm the measured counts include attachments and total attachment bytes and the warning clearly states that the portable folder will be retained.
4. Enter an incorrect workspace ID. Confirm deletion fails without changing the catalog or files.
5. Enter the exact ID and confirm. Confirm that workspace's local metadata database and catalog entry disappear while all other workspaces remain unchanged.
6. Confirm the portable Workspace Folder, readable hierarchy, database revisions, and attachment bytes still exist with the recorded hash. Local workspace removal must never delete the portable folder.
7. Confirm deletion of the final workspace is blocked.
8. Relaunch. Confirm the deleted workspace does not reappear and the active workspace remains valid.

Do not delete the preserved 0.3 workspace during product testing.

## 19. Prove CRUD constraints and rollback

1. Edit a test Template definition, Field definition, Instance values, Notes, and attachment order. Relaunch and confirm persistence.
2. Create a disposable Field attached to one Template, then remove its only membership. Confirm impact review explains automatic Registry pruning.
3. Attempt a duplicate Field name. Confirm rejection and no partial change.
4. Attempt to delete a Template with a child. Confirm rejection without removing either.
5. Create a disposable leaf Template with no Instances, expand its parent in the sidebar, then delete the leaf. Confirm the detail route falls back safely and the sidebar immediately rebuilds without the deleted row, a broken branch rail, duplicated ancestors, or unusable expand controls. Continue navigating and expanding the remaining tree without refreshing the application.
6. Attempt to delete an Instance with an incoming Link. Confirm referential protection.
7. Attempt to change a populated Field's Type. Confirm the destructive value impact is disclosed before commit; cancel and confirm nothing changed.
8. Attempt a cyclic Template parent change. Confirm no partial hierarchy mutation.
9. Attempt a stale-revision operation by leaving a confirmation open while committing another change, if practical. Confirm the stale operation is rejected and can be retried only after refresh.

This proves transaction rollback. Version 0.9.1 does not provide end-user undo for an operation that already committed successfully.

## 20. Prove navigation, accessibility, and honest status

1. Follow Template, Field, Instance, parent, child, Base, Link-target, breadcrumb, table-header, allowed-target, embedded-Base, and search-result labels. Confirm each navigates by stable identity.
2. Press `Ctrl+K`, search by old and new names, and confirm only current canonical names resolve.
3. Exercise Back and Forward through at least five mixed pages. Confirm routes remain valid after renames and switching workspaces never leaves a route from the former workspace.
4. Tab through the application. Confirm modal focus is contained, Escape cancels without mutation, and focus returns to the invoking control.
5. Use searchable pickers, inline rename, Field-introduction movement, attachment controls, workspace manager, sidebar separator, and Base value editor entirely by keyboard where the native Windows file dialog permits.
6. Run the integrity audit only now. Confirm it lists checks actually executed, including attachment verification, and reports measured counts. It must not display invented success before the run.

## 21. Prove Function Fields and Analytics

1. On a disposable Template, create `Start Time` and `End Time` Date and time Fields and populate both on at least three Instances. Confirm Instance rows, full Bases, embedded Bases, and Analytics surfaces show localized human-readable dates and times rather than raw strings such as `2026-08-01T00:02`. Confirm date-only values never shift by a day because of timezone conversion.
2. Define a Function Field named `Duration`. Choose **Duration between**, then select `Start Time` and `End Time` in the guided Field pickers. Confirm the inferred result is Duration and the formula preview uses the canonical Field names.
3. Commit. Confirm every matching Instance and Base shows a read-only **Calculated** value, changing an input recalculates immediately, and no ordinary value editor is offered for `Duration`. Resize to the supported minimum width and confirm the value, error text, and Calculated badge wrap inside the rounded row without clipping. Confirm the Instance header exposes a clear **Open Base** button.
4. Clear one input. Confirm the Function Field honestly reports that it is waiting for inputs and the Instance becomes incomplete. Restore the input and confirm completion returns automatically.
5. Attempt to make a Function depend on itself, create a dependency cycle, or reference a Field outside one of its Template contracts. Confirm preview or commit rejects the entire change without partial formula or derived-value writes.
6. Open **Analytics** and create `Average Duration by Exact Template` using the disposable root Template, Exact Template grouping, Average of `Duration`, and a bar chart.
7. Confirm descendant Instances are included, each exact Template receives its own group, the headline result matches a manual calculation, bars extend in the correct direction for signed data, and the exact-value table matches the chart.
8. Edit the Analysis to use a line chart, rename it inline, navigate away and back, and relaunch Clade. Confirm the saved definition and chart preference persist by stable ID.
9. Delete the disposable Analysis. Confirm impact review names the Analysis and no Instance value or Function definition changes.

## 22. Prove Intrinsic Templates, authoritative values, and relationship depth

1. Before upgrade, create or retain disposable user-defined Templates named `Time`, `Location`, `Date`, `Address`, `City`, and `State`, with recognizable Fields, Instances, Links, and values. Install 0.9.1. Confirm every one remains a normal editable Template with the same stable ID and data.
2. Open **Templates** and the sidebar tree. Confirm only user-defined Templates appear. Open **Intrinsic Templates** and confirm separate protected Year, Quarter, Month, Date, Country, State / Province, City, and Address concepts. Confirm same-named user and intrinsic Templates coexist and navigate independently.
3. Confirm ordinary create, edit, reparent, Field-membership, Instance-create, rename, reclassify, value-write, and delete controls are unavailable for Intrinsic Templates and Instances. Try a crafted or stale action if practical and confirm the backend rejects it.
4. On a disposable user Template, define one Temporal Field named `Starting Date/Time`. Enter `August 25, 2026` with a time. Confirm the authoritative value remains one human-readable Field while Clade creates exactly one canonical `2026`, `Q3 2026`, `August 2026`, and `August 25, 2026` intrinsic chain.
5. Enter the same date on a second Instance. Confirm the intrinsic counts do not duplicate those four entities. Change it to another day in August; confirm only the new Date is added and the existing Month, Quarter, and Year are reused. Clear the value and confirm its source relationship disappears without deleting shared canonical structure.
6. Define a Location Field and enter a structured Salt Lake City, Utah, United States address. Confirm available Country → State / Province → City → Address Instances and relationships appear. Enter the same normalized location on another Instance and confirm canonical reuse. Enter only a city/region/country on a third Instance and confirm a street address is not required.
7. Confirm the Location editor explains that details are resolved offline. Coordinates and stored provider identity are optional; no location data should leave the workspace in this release.
8. Open an intrinsic State / Province Instance such as Utah. Confirm direct inbound relationships appear first, then indirect results are grouped by increasing relationship depth with no three-level cap. A user Instance that resolves through Address and City must remain discoverable at the correct depth.
9. Expand **Why this Instance appears**. Confirm the displayed path identifies each Instance and relationship from the source to the selected target. Create a disposable cycle or converging paths through Links if practical; confirm no recursion, no duplicate Instance row, the shortest depth wins, and equally short provenance remains stable after relaunch.
10. Open Graph. Confirm intrinsic Templates, canonical Instances, governance edges, and derived Temporal/Location edges are first-class graph data and remain navigable.
11. Put the workspace in its portable folder, open it on a second Clade installation, and confirm canonical identities, intrinsic relationships, and user/intrinsic name collisions reproduce exactly.

Stop on any converted, renamed, merged, deleted, or orphaned user-defined temporal/geographic data; duplicate canonical entity; unexplained indirect row; recursive loop; or mutation of an immutable older vault revision.

### 0.9.1 intrinsic value editing regressions

1. Enter separate Temporal values at Year, Quarter, Month, Calendar date, and Date and time precision. Save, reopen, and save each without changing it. Confirm the selected precision and value remain intact. A year or month must not acquire an invented day.
2. Enter a Date and time with seconds, fractional seconds, and a UTC offset. Reopen and save unchanged, then change only the date. Confirm the time precision and offset remain intact. Confirm switching to Calendar date removes clock precision only when explicitly selected.
3. Enter a Location with only latitude and longitude, save, reopen, and save unchanged. Confirm it is retained rather than cleared. Add City, State / Province, and Country, then confirm the same precise Address/place identity remains the source's target and points to the broader geography.
4. On another source, use the same precise location. Confirm the place is reused. Remove precision from only the first source and confirm it now resolves to the City while the second remains linked to the shared place.
5. Edit a Location label while retaining stored provider identity. Confirm the provider fields and canonical place identity survive. Clear both coordinates deliberately and confirm no stale coordinate is silently restored. Supply one coordinate only or an out-of-range coordinate and confirm the form refuses it.
6. Through a disposable native operation test, submit malformed calendar, clock, offset, trailing-text, and Unicode Temporal values. Confirm each returns an error, the prior value and relationships remain intact, and no history or revision is committed.
7. At the supported minimum window size, verify that each precision's active inputs and save action remain accessible, inactive precision inputs do not block submission, and optional Location details do not crowd the main address form.

## 23. Prove cross-install portable synchronization and conflict refusal

Use two disposable Windows installations or two disposable user profiles, called A and B, and one provider-synchronized test folder. Do not use production data.

1. On A, create a portable workspace in the synchronized folder. Add a recognizable Template, Field, Instance value, Note, Analysis, Inbox file, and attachment. Close Clade and wait until the provider reports the complete folder synchronized.
2. On B, choose **Open Existing Folder** and select the same folder. Confirm the imported workspace has the identical workspace ID, revision, objects, history, file hashes, and Analytics result. Open an attachment in its default application and reveal the managed copy in Explorer.
3. On B, make one disposable metadata edit, close Clade, and wait for synchronization. Confirm a new immutable revision whose parent is A's former head exists.
4. On A, choose **Refresh**. Confirm B's edit appears and A's local cache advances to the same revision without duplicate records or history entries.
5. Keep A open at the current head. On B, make and synchronize another edit. Before refreshing A, attempt a different edit on A. Confirm Clade refuses the stale write, preserves A's attempted input for retry where practical, and does not replace B's newer vault head. Refresh A and confirm B's edit, then retry A's edit successfully.
6. Temporarily take the synchronized folder offline on A. Confirm local recovery data is not erased and Clade does not publish a parallel head. Restore the folder and refresh.
7. If practical in a disposable copy, create two valid child revision records from the same parent and then let the provider combine them. Confirm Clade reports divergent synchronized revisions, preserves both immutable branches, and refuses automatic overwrite or merge.
8. Disconnect the folder on B. Confirm the portable folder remains intact and A can continue to refresh it. Reopen it on B and confirm the same workspace identity returns.

Stop on a checksum that is not verified, a live SQLite WAL copied into the vault, a stale writer that overwrites a newer head, silent divergent-branch selection, a missing attachment, or any change to the portable folder during local removal/disconnect.

## 24. Cleanup and recovery

Archive and permanently delete only disposable attachment copies. Use the workspace manager to switch away from and remove only disposable workspaces created for this test. Confirm their portable Workspace Folders remain, then remove those disposable folders manually only after verifying that they contain no needed files. Preserve the original application-data backup, every legacy migration backup, and the root-level 0.3 rollback database.

Uninstalling the application is not a data-deletion or backup operation. Restore filesystem backups only while every application window is closed.

## Known product-test limits

- No Snapshot or Obsidian-vault importer.
- Backend JSON export has no interface.
- Bases do not support saved custom filters, user-defined grouping, or custom layouts beyond the canonical recursive hierarchy.
- Location Fields do not yet provide provider-backed search, geocoding, or automatic reconciliation with an existing user-designed geographic ontology.
- No end-user undo for successful committed operations.
- No simultaneous multi-user editing, semantic merge of divergent vault branches, or multi-window live subscription. Transport is performed by the user's filesystem or cloud provider; Clade verifies portable revisions and refuses unsafe overwrite.
- No workspace duplicate, archive, export, or restore interface.
- No automatic backup scheduler or recovery-verification UI.
- No automatic updater or code signing.
- Browser preview has one temporary in-memory workspace and no native managed-file operations; persistent product testing requires the installed application.

Record the exact workspace ID, route, operation, expected result, actual result, and whether a restart was required for every defect. A successful mutation that needs manual refresh or restart is a live-system failure, not a cosmetic inconvenience.
