import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("native file selection uses the Tauri dialog plugin without PowerShell", async () => {
  const [cargo, library, manager] = await Promise.all([
    source("src-tauri/Cargo.toml"),
    source("src-tauri/src/lib.rs"),
    source("src-tauri/src/workspace_manager.rs"),
  ]);
  assert.match(cargo, /tauri-plugin-dialog\s*=/);
  assert.match(library, /tauri_plugin_dialog::DialogExt/);
  assert.match(library, /blocking_pick_files/);
  assert.match(library, /plugin\(tauri_plugin_dialog::init\(\)\)/);
  assert.doesNotMatch(`${library}\n${manager}`, /powershell\.exe|System\.Windows\.Forms|OpenFileDialog/);
});

test("schema v5 preserves a separate unowned Inbox and immutable owned attachments", async () => {
  const repository = await source("src-tauri/src/repository.rs");
  assert.match(repository, /CURRENT_SCHEMA_VERSION:\s*i64\s*=\s*5/);
  assert.match(repository, /CREATE TABLE inbox_files/);
  assert.match(repository, /status IN \('inbox','archived'\)/);
  assert.match(repository, /CREATE TRIGGER attachments_owner_immutable/);
  assert.match(repository, /pub inbox_files:\s*Vec<InboxFileRecord>/);
  assert.match(repository, /attach_inbox_files[\s\S]*INSERT INTO attachments[\s\S]*DELETE FROM inbox_files/);
});

test("the native command surface carries workspace identity and revision", async () => {
  const library = await source("src-tauri/src/lib.rs");
  for (const command of [
    "import_inbox_files",
    "attach_inbox_file",
    "attach_inbox_files",
    "archive_inbox_file",
    "restore_inbox_file",
    "permanently_delete_inbox_file",
    "inbox_file_path",
    "open_inbox_file",
    "reveal_inbox_file",
  ]) {
    assert.match(library, new RegExp(`fn\\s+${command}\\s*\\(`));
    assert.match(library, new RegExp(`generate_handler!\\[[\\s\\S]*\\b${command}\\b`));
  }
  assert.match(library, /import_inbox_files[\s\S]*expected_workspace_id[\s\S]*expected_revision/);
  assert.match(library, /attach_inbox_file[\s\S]*expected_workspace_id[\s\S]*expected_revision/);
  assert.match(library, /attach_inbox_files[\s\S]*file_ids:\s*Vec<String>[\s\S]*expected_workspace_id[\s\S]*expected_revision/);
});

test("batch Inbox claiming validates the complete selection and commits one ordered ownership transaction", async () => {
  const [repository, storage, manager] = await Promise.all([
    source("src-tauri/src/repository.rs"),
    source("src-tauri/src/attachment_storage.rs"),
    source("src-tauri/src/workspace_manager.rs"),
  ]);
  assert.match(repository, /validate_inbox_file_claims/);
  assert.match(repository, /attach_inbox_files[\s\S]*for \(index,record\)[\s\S]*first_ordinal\.checked_add/);
  assert.match(repository, /attachInboxFiles/);
  assert.match(storage, /claim_inbox_files[\s\S]*rollback_inbox_claims/);
  assert.match(manager, /attach_inbox_files[\s\S]*validate_inbox_file_claims[\s\S]*claim_inbox_files[\s\S]*repository\.attach_inbox_files/);
  assert.match(repository, /inbox_batch_claim_is_ordered_atomic_and_validates_every_identity_before_mutation/);
  assert.match(storage, /batch_claim_preflights_every_destination_and_moves_none_when_one_is_blocked/);
  assert.match(manager, /batch_inbox_claim_is_end_to_end_atomic_and_keeps_the_requested_order/);
});

test("managed storage reconciles Inbox, Inbox Archive, claim, and deletion boundaries", async () => {
  const storage = await source("src-tauri/src/attachment_storage.rs");
  for (const directory of ["inbox", "inbox-archive", ".importing", ".deleting", ".recovery"]) {
    assert.match(storage, new RegExp(directory.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(storage, /claim_inbox_file/);
  assert.match(storage, /claim_inbox_files/);
  assert.match(storage, /ACTIVE_DIRECTORY/);
  assert.match(storage, /inbox_reconciliation_repairs_claim_and_permanent_delete_crash_boundaries/);
});
