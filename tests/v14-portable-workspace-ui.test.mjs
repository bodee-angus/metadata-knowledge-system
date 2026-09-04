import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const application = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const desktop = fs.readFileSync(new URL("../src/desktop.js", import.meta.url), "utf8");
const styles = fs.readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const tauri = fs.readFileSync(new URL("../src-tauri/src/lib.rs", import.meta.url), "utf8");

test("the desktop bridge can connect, refresh, and safely disconnect a portable workspace", () => {
  assert.match(desktop, /export function openWorkspaceVault\(\) \{\s*return invoke\("open_workspace_vault"\);/);
  assert.match(desktop, /export function refreshWorkspaceVault\(expectedWorkspaceId\)[\s\S]*invoke\("refresh_workspace_vault", \{ expectedWorkspaceId \}\)/);
  assert.match(desktop, /export function disconnectWorkspaceVault\(expectedWorkspaceId, expectedRevision\)[\s\S]*invoke\("disconnect_workspace_vault", \{ expectedWorkspaceId, expectedRevision \}\)/);
  assert.match(application, /button\("Open Existing Folder", "open-existing-workspace-vault"\)/);
  assert.match(application, /button\("Refresh", "refresh-workspace-vault"/);
  assert.match(application, /button\("Disconnect", "review-disconnect-workspace-vault"/);
});

test("portable workspace bridge names and camelCase arguments match registered Tauri commands", () => {
  assert.match(tauri, /async fn open_workspace_vault\([\s\S]*pick_workspace_files_directory\(&window\)/);
  assert.match(tauri, /fn refresh_workspace_vault\([\s\S]*expected_workspace_id: String[\s\S]*refresh_workspace_vault\(&expected_workspace_id\)/);
  assert.match(tauri, /fn disconnect_workspace_vault\([\s\S]*expected_workspace_id: String,[\s\S]*expected_revision: i64[\s\S]*disconnect_workspace_vault\([\s\S]*&expected_workspace_id,[\s\S]*expected_revision/);
  assert.match(tauri, /generate_handler!\[[\s\S]*open_workspace_vault,[\s\S]*refresh_workspace_vault,[\s\S]*disconnect_workspace_vault,/);
});

test("Workspace Folder copy describes complete portability and safe legacy migration", () => {
  assert.match(application, /database, history, and attachments into it/);
  assert.match(application, /current local data remains until migration succeeds|current data remains in place until the new copy is complete and verified/);
  assert.match(application, /database and attachments together/);
  assert.match(application, /iCloud Drive, OneDrive, Dropbox/);
  assert.match(application, /use Open Existing Folder on another computer/);
  assert.match(application, /Nothing is discarded if migration cannot complete/);
  assert.match(application, /Already have a Clade Workspace Folder\?/);
  assert.match(application, /Open Existing Folder connects the identity and data stored there/);
  assert.match(application, /It does not merge with or replace this local workspace/);
  assert.match(application, /"Choose New Folder and Migrate"/);
});

test("disconnecting and removing a connected workspace preserve the portable folder", () => {
  assert.match(application, /No data or files will be deleted/);
  assert.match(application, /Both the folder and this installation’s local cache were preserved/);
  assert.match(application, /The Workspace Folder will be preserved/);
  assert.match(application, /Nothing inside the selected folder is deleted/);
  assert.match(application, /"Remove from This Computer"/);
  assert.match(application, /data-preserves-vault="\$\{portable\}"/);
});

test("portable folder status is visible without crowding the responsive workspace manager", () => {
  assert.match(application, /vault-status connected/);
  assert.match(application, /Saved to Workspace Folder/);
  assert.match(styles, /\.vault-status\.connected/);
  assert.match(styles, /\.workspace-manager-actions/);
  assert.match(styles, /\.workspace-card-path/);
});
