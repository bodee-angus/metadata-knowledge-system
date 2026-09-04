import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const application = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const desktop = fs.readFileSync(new URL("../src/desktop.js", import.meta.url), "utf8");
const styles = fs.readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

test("the desktop bridge exposes user-selected portable Workspace Folder configuration", () => {
  assert.match(desktop, /export function chooseWorkspaceFilesDirectory\(expectedWorkspaceId\)[\s\S]*invoke\("choose_workspace_files_directory", \{ expectedWorkspaceId \}\)/);
  assert.match(application, /Object\.hasOwn\(descriptor, "filesDirectory"\)/);
  assert.match(application, /descriptor\.filesDirectory \?\? ""/);
  assert.match(application, /button\("Move Folder", "choose-workspace-files-directory"/);
  assert.match(application, /button\("Copy Path", "copy-text"/);
  assert.match(application, /button\("Open Folder", "open-workspace-files"/);
});

test("an unconfigured workspace explains safe whole-workspace migration before asking for a folder", () => {
  assert.match(application, />Connect a Workspace Folder</);
  assert.match(application, /migrate this local workspace’s database, history, and attachments/);
  assert.match(application, /current data remains in place until the new copy is complete and verified/);
  assert.match(application, /function maybePromptWorkspaceFilesSetup\(\)/);
  assert.match(application, /workspaceFilesSetupPrompted\.has\(workspaceId\)/);
  assert.match(application, />Not Now</);
  assert.match(application, /"Choose New Folder and Migrate"[\s\S]*"choose-workspace-files-directory"/);
  assert.match(application, /button\("Open Existing Folder", "open-existing-workspace-vault"/);
});

test("imports stay blocked until the active workspace has a portable folder", () => {
  assert.match(application, /function managedImportDisabledAttribute\(\)[\s\S]*disabled title="Connect a Workspace Folder before importing\./);
  assert.match(application, /button\("Import to Inbox", "import-inbox-files", \{ primary: true, extra: importDisabled \}\)/);
  assert.match(application, /button\("Import from Computer", "import-attachments", \{ id: instance\.id, primary: true, extra: managedImportDisabledAttribute\(\) \}\)/);
  assert.match(application, /if \(action === "import-inbox-files"\) \{\s*if \(!workspaceFilesReady\(\)\) \{ openWorkspaceFilesSetupPrompt\(\); return; \}/);
  assert.match(application, /if \(action === "import-attachments"\) \{\s*if \(!workspaceFilesReady\(\)\) \{ openWorkspaceFilesSetupPrompt\(\); return; \}/);
});

test("workspace and folder chooser cancellation leave no partial frontend state", () => {
  assert.match(application, /const result = await action\(\);\s*if \(result == null \|\| result\.cancelled === true\)/);
  assert.match(application, /const result = await chooseWorkspaceFilesDirectory\(workspaceId\);\s*if \(result == null \|\| result\.cancelled === true\)/);
  assert.match(application, /Closing the folder chooser cancels creation without leaving a partial workspace\./);
  assert.match(application, />Choose Folder and Create</);
});

test("table and nearby collection shells share one clipped rounded surface token", () => {
  assert.match(styles, /--collection-radius:\s*14px/);
  assert.match(styles, /\.table-shell, \.base-table-shell \{[^}]*overflow: auto[^}]*border: 1px solid var\(--line\)[^}]*border-radius: var\(--collection-radius\)/);
  for (const selector of ["stat-grid", "card-grid", "hierarchy-canvas", "detail-facts", "contract-list", "simple-list", "managed-file-list", "workspace-card-list", "inspector-section"]) {
    assert.match(styles, new RegExp(`\\.${selector} \\{[^}]*border: 1px solid var\\(--line\\)[^}]*border-radius: var\\(--collection-radius\\)`));
  }
  assert.match(styles, /\.embedded-base-panel \.base-table-shell \{ border: 0; border-radius: 0; \}/);
});
