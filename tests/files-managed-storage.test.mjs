import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const application = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const desktop = fs.readFileSync(new URL("../src/desktop.js", import.meta.url), "utf8");
const styles = fs.readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

test("Files makes its workspace-scoped managed directory visible and accessible", () => {
  assert.match(desktop, /export function workspaceFilesPath\(expectedWorkspaceId\)[\s\S]*invoke\("workspace_files_path", \{ expectedWorkspaceId \}\)/);
  assert.match(desktop, /export function openWorkspaceFiles\(expectedWorkspaceId\)[\s\S]*invoke\("open_workspace_files", \{ expectedWorkspaceId \}\)/);
  assert.match(application, /function managedStoragePanel\(\)/);
  assert.match(application, />Workspace Files</);
  assert.match(application, /Imported files enter this workspace’s Inbox\.[\s\S]*Template and Instance folders\.[\s\S]*copy the managed files\./);
  assert.match(application, /data-workspace-files-path/);
  assert.match(application, /button\("Open Folder", "open-workspace-files"/);
  assert.match(application, /await openWorkspaceFiles\(state\.workspace\.id\)/);
});

test("the managed location is hydrated, selectable, and copyable without exposing it as domain data", () => {
  assert.match(application, /function hydrateWorkspaceFilesLocation\(\)/);
  assert.match(application, /await workspaceFilesPath\(workspaceId\)/);
  assert.match(application, /data-storage-path-copy data-copy-value="\$\{escapeAttr\(configuration\.path\)\}"/);
  assert.match(styles, /\.managed-storage-location code \{[^}]*text-overflow: ellipsis[^}]*user-select: text[^}]*white-space: nowrap/);
  assert.match(styles, /\.managed-storage \{[^}]*grid-template-columns: 42px minmax\(0, 1fr\) auto/);
});

test("per-file Explorer reveal remains available alongside the workspace folder", () => {
  assert.match(application, /button\("Show in Explorer", "reveal-inbox-file"/);
  assert.match(application, /button\("Show in Explorer", "reveal-attachment"/);
});
