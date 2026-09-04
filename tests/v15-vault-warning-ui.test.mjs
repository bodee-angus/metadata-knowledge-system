import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const application = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const markup = fs.readFileSync(new URL("../src/index.html", import.meta.url), "utf8");
const styles = fs.readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

test("workspace descriptor normalization retains portable-folder warnings", () => {
  assert.match(application, /vaultWarning: String\(entry\.vaultWarning \?\? ""\)\.trim\(\) \|\| null/);
  assert.match(application, /vaultWarning: null/);
});

test("the active workspace warning is accessible in the sidebar with a Refresh action", () => {
  assert.match(markup, /class="sidebar-status-copy" role="status" aria-live="polite" aria-atomic="true"/);
  assert.match(markup, /id="vault-refresh-button"[\s\S]*data-action="refresh-workspace-vault" hidden/);
  assert.match(application, /vaultNeedsAttention \? "Workspace Folder needs attention"/);
  assert.match(application, /vaultNeedsAttention \? "warning" : runtime\.ready \? "ready"/);
  assert.match(application, /refreshButton\.hidden = !vaultNeedsAttention/);
  assert.match(styles, /\.status-dot\.warning/);
  assert.match(styles, /\.sidebar-refresh-button/);
});

test("Workspace Manager identifies affected folders and only refreshes the active warning", () => {
  assert.match(application, /class="vault-status warning"/);
  assert.match(application, /class="workspace-card-warning"/);
  assert.match(application, /active && vaultWarning[\s\S]*button\("Refresh Folder", "refresh-workspace-vault"/);
  assert.match(application, /data-workspace-manager-refresh="true"/);
  assert.match(styles, /\.vault-status\.warning/);
  assert.match(styles, /\.workspace-card\.has-warning/);
  assert.match(styles, /\.workspace-card-warning/);
});
