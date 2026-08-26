import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const source = (relativePath) => readFile(path.join(root, relativePath), "utf8");

function functionBody(text, name) {
  const start = text.indexOf(`function ${name}`);
  assert.notEqual(start, -1, `${name} must exist.`);
  const next = text.indexOf("\nfunction ", start + 10);
  return text.slice(start, next === -1 ? text.length : next);
}

async function rustApplicationSource() {
  const directory = path.join(root, "src-tauri", "src");
  const files = (await readdir(directory)).filter((file) => file.endsWith(".rs")).sort();
  const entries = await Promise.all(files.map(async (file) => `\n// ${file}\n${await readFile(path.join(directory, file), "utf8")}`));
  return entries.join("\n");
}

test("the desktop boundary exposes the complete multi-workspace lifecycle", async () => {
  const [rust, desktop] = await Promise.all([rustApplicationSource(), source("src/desktop.js")]);
  const commands = [
    "list_workspaces",
    "create_workspace",
    "open_workspace",
    "rename_workspace",
    "preview_delete_workspace",
    "delete_workspace",
  ];

  for (const command of commands) {
    assert.match(rust, new RegExp(`fn\\s+${command}\\s*\\(`), `The native command ${command} is required.`);
    assert.match(rust, new RegExp(`generate_handler![\\s\\S]*\\b${command}\\b`), `${command} must be callable by the renderer.`);
    assert.match(desktop, new RegExp(`["']${command}["']`), `The renderer must have a desktop adapter for ${command}.`);
  }

  assert.match(rust, /active_workspace_id|activeWorkspaceId/);
  assert.match(rust, /WorkspaceDescriptor/);
  for (const property of ["id", "name", "revision", "summary", "created_at", "updated_at"]) {
    assert.match(rust, new RegExp(`\\b${property}\\b`));
  }
});

test("workspace identity and storage paths are opaque and independent of editable names", async () => {
  const rust = await rustApplicationSource();

  assert.match(rust, /workspace-catalog\.json/);
  assert.match(rust, /["']workspaces["']/);
  assert.match(rust, /\.sqlite3/);
  assert.match(rust, /(?:Uuid::new_v4|randomblob|opaque[_a-z]*id|new_workspace_id)/i, "Workspace IDs must be generated identities, not slugs of user-entered names.");
  assert.match(rust, /(?:validate|safe)[_a-z]*workspace[_a-z]*id/i, "Workspace IDs used in filesystem paths must be validated.");
  assert.doesNotMatch(
    rust,
    /(?:join|push|format!)\s*\([^\n]{0,180}\b(?:display_)?name\b[^\n]{0,180}(?:sqlite|\.db)/i,
    "Renaming a workspace must never change or select its database path.",
  );
});

test("workspace create/open/rename operations retain isolated repositories and persist the active choice", async () => {
  const rust = await rustApplicationSource();

  assert.match(rust, /pub\s+fn\s+create_workspace\s*\([\s\S]{0,1400}create_blank_database/);
  assert.match(rust, /pub\s+fn\s+open_workspace\s*\([\s\S]{0,1800}database_path_for[\s\S]{0,500}Repository::open/);
  assert.match(rust, /pub\s+fn\s+rename_workspace\s*\([\s\S]{0,2600}(?:expected_revision|expectedRevision)/);
  assert.match(rust, /active_workspace_id\s*=/);
  assert.match(rust, /persist_catalog/i);
  assert.match(rust, /(?:serde_json::from_slice|load[_a-z]*catalog|read[_a-z]*catalog)/i);

  assert.match(rust, /fresh_install_creates_example_plus_blank_once_and_new_workspaces_stay_blank[\s\S]{0,1800}Example Workspace[\s\S]{0,800}My Workspace[\s\S]{0,1000}\(0,\s*0,\s*0\)[\s\S]{0,600}audit_entries\.is_empty/i,
    "A genuinely fresh install must create separate removable example data and a demonstrably blank ordinary workspace.");
  assert.match(rust, /workspaces_have_separate_databases_domain_records_links_and_audits/i,
    "Native tests must prove that similarly named objects and revisions cannot leak between workspace databases.");
  assert.match(rust, /fresh_install_creates_example_plus_blank_once_and_new_workspaces_stay_blank[\s\S]{0,2800}WorkspaceManager::open/i,
    "Native tests must prove that the active workspace survives application restart.");
  assert.match(rust, /inactive_workspace_can_be_renamed_without_switching_or_cross_contamination/i);
});

test("workspace deletion is previewed, revision-checked, explicitly confirmed, and bounded", async () => {
  const rust = await rustApplicationSource();

  assert.match(rust, /preview_delete_workspace/);
  assert.match(rust, /delete_workspace[\s\S]{0,1500}expected_revision/);
  assert.match(rust, /delete_workspace[\s\S]{0,1800}confirmation_workspace_id/);
  assert.match(rust, /active workspace[^\n]{0,180}(?:cannot|must not|refus|block)/i);
  assert.match(rust, /(?:final|last|only) workspace[^\n]{0,180}(?:cannot|must not|refus|block)/i);
  assert.match(rust, /(?:canonicalize|starts_with|strip_prefix|safe_workspace_id)/i,
    "Deletion must prove that its target is inside the managed workspaces directory.");
  assert.match(rust, /(?:remove_file|trash)/);
  assert.match(rust, /startup_reconciles_both_sides_of_the_staged_deletion_boundary/,
    "A crash before or after the catalog commit must not orphan or accidentally erase a workspace.");
});

test("the previous 0.3 workspace is retained as one isolated catalog workspace", async () => {
  const rust = await rustApplicationSource();

  assert.match(rust, /metadata-knowledge-system-v3\.sqlite3/);
  assert.match(rust, /(?:legacy|version 3|v3)[\s\S]{0,1800}(?:catalog|workspace)/i);
  assert.match(rust, /(?:-wal|\.wal)/);
  assert.match(rust, /(?:-shm|\.shm)/);
  assert.doesNotMatch(
    rust,
    /(?:remove_file|delete)[^\n]{0,240}metadata-knowledge-system-v3\.sqlite3/i,
    "The old 0.3 database must be moved/retained, never deleted after migration.",
  );
  assert.match(rust, /legacy_v3_workspace_is_copied_intact_and_retained_as_a_rollback_backup[\s\S]{0,5200}workspaces\.len\(\),\s*1/i,
    "The legacy workspace must become one catalog entry with its records intact, never a merge into another workspace.");
  assert.match(rust, /(?:checkpoint|wal_checkpoint)/i);
  assert.match(rust, /legacy_v3_workspace_is_copied_intact_and_retained_as_a_rollback_backup[\s\S]{0,5200}legacy_path\.exists\(\)/i,
    "The original 0.3 database must remain available as a rollback backup.");
});

test("the renderer supports searchable switching plus create, rename, and governed deletion", async () => {
  const [application, index, styles] = await Promise.all([source("src/app.js"), source("src/index.html"), source("src/styles.css")]);
  const combined = `${index}\n${application}`;

  assert.match(combined, /workspace-switcher/);
  assert.match(application, /searchablePicker\s*\(\{[\s\S]{0,700}?name:\s*["']workspaceId["']/);
  for (const form of ["open-workspace", "create-workspace"]) {
    assert.match(application, new RegExp(`data-form=["']${form}["']`));
    assert.match(application, new RegExp(`form\\.dataset\\.form === ["']${form}["']`));
  }
  assert.match(application, /data-form=["']rename-(?:catalog-)?workspace["']/);
  assert.match(application, /form\.dataset\.form === ["']rename-(?:catalog-)?workspace["']/);
  for (const action of [
    "create-(?:catalog-)?workspace",
    "rename-(?:catalog-)?workspace",
    "delete-(?:catalog-)?workspace",
    "confirm-delete-(?:catalog-)?workspace",
  ]) {
    assert.match(combined, new RegExp(`["']${action}["']`));
    assert.match(application, new RegExp(`action === ["']${action}["']`));
  }
  assert.match(application, /previewDeleteWorkspace|previewWorkspaceDeletion/);
  assert.match(application, /activeWorkspaceId/);
  assert.match(application, /(?:openWorkspace|switchWorkspace)/);
  assert.match(application, /result\.warnings/,
    "Committed workspace lifecycle warnings must be shown rather than converted into failed operations.");
  assert.match(application, /for\s*\(const warning of result\.warnings[\s\S]{0,260}?toast\([\s\S]{0,180}?["']warning["']\s*\);/,
    "A committed lifecycle warning must be presented as a warning, not as failure or success.");
  assert.match(styles, /\.toast\.warning\s*\{[^}]*var\(--amber\)/,
    "Committed lifecycle warnings need a distinct amber presentation.");
  assert.match(application, /window\.location\.hash|history\.replaceState/,
    "Switching workspaces must leave the UI on a route that exists in the newly active workspace.");
});

test("the active workspace descriptor stays live after ordinary commits and inline renames", async () => {
  const application = await source("src/app.js");
  const normalizer = functionBody(application, "normalizedWorkspaceCatalog");

  assert.match(normalizer, /workspaces\.map\s*\(/,
    "The catalog view must refresh its active descriptor instead of returning a stale cached list.");
  assert.match(normalizer, /state\.workspace\.name/);
  assert.match(normalizer, /state\.workspace\.revision/);
  assert.match(normalizer, /state\.templates\.length/);
  assert.match(normalizer, /state\.fields\.length/);
  assert.match(normalizer, /state\.instances\.length/);
});

test("multi-workspace code contains no imported Snapshot-derived user model", async () => {
  const [rust, application, desktop] = await Promise.all([
    rustApplicationSource(),
    source("src/app.js"),
    source("src/desktop.js"),
  ]);
  const combined = `${rust}\n${application}\n${desktop}`;

  for (const forbidden of [
    /\bSnapshot\s*\(/i,
    /import[_ -]?snapshot/i,
    /seed[_ -]?(?:demo|field|instance|workspace)\b/i,
    /fixture[_ -]?(?:template|field|instance|workspace)/i,
  ]) {
    assert.doesNotMatch(combined, forbidden);
  }
  assert.match(rust, /intrinsics::seed_templates/,
    "Built-in Intrinsic Template identities may be seeded without importing user ontology or data.");
});
