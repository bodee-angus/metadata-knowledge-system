import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const backend = readFileSync(`${root}/src-tauri/src/workspace_manager.rs`, "utf8");
const desktop = readFileSync(`${root}/src-tauri/src/lib.rs`, "utf8");

test("the managed Files root is exposed only through the active workspace boundary", () => {
  assert.match(backend, /pub fn workspace_files_path\([\s\S]*require_active_workspace_id\(expected_workspace_id\)[\s\S]*attachment_storage\.ensure_workspace\(expected_workspace_id\)/);
  assert.match(backend, /pub fn open_workspace_files\([\s\S]*workspace_files_path\(expected_workspace_id\)[\s\S]*open_managed_directory/);
  assert.match(desktop, /fn workspace_files_path\([\s\S]*manager\.workspace_files_path\(&expected_workspace_id\)/);
  assert.match(desktop, /fn open_workspace_files\([\s\S]*manager\.open_workspace_files\(&expected_workspace_id\)/);
  assert.match(desktop, /generate_handler!\[[\s\S]*workspace_files_path,[\s\S]*open_workspace_files,/);
});

test("Windows reveals native paths through PIDLs without Explorer command-line parsing", () => {
  assert.match(backend, /fn reveal_managed_file\([\s\S]*ILCreateFromPathW[\s\S]*ILFindLastID[\s\S]*SHOpenFolderAndSelectItems/);
  assert.match(backend, /fn open_windows_shell_target\([\s\S]*ShellExecuteW/);
  assert.doesNotMatch(backend, /Command::new\("explorer\.exe"\)/);
});
