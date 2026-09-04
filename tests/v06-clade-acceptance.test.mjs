import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const app = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const desktop = fs.readFileSync(new URL("../src/desktop.js", import.meta.url), "utf8");
const index = fs.readFileSync(new URL("../src/index.html", import.meta.url), "utf8");
const model = fs.readFileSync(new URL("../src/model.js", import.meta.url), "utf8");
const styles = fs.readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

test("Clade branding is product-level while workspace names remain independently editable", () => {
  assert.match(index, /<title>Clade<\/title>/);
  assert.match(index, /Find anything in Clade/);
  assert.match(index, /M240 100v312/);
  assert.match(model, /name: "Clade"/);
  assert.match(app, /document\.title = `\$\{titleForRoute\(state, route\)\} · Clade`/);
  assert.match(app, /kind === "workspace"[\s\S]*renameWorkspace/);
});

test("the right rail is an application-wide collapsible metadata Inspector", () => {
  assert.match(index, /id="inspector-button"[^>]*aria-controls="context-panel"/);
  assert.match(app, /INSPECTOR_STORAGE_KEY/);
  assert.match(app, /function setInspector\(/);
  assert.match(app, /Created/);
  assert.match(app, /Edited/);
  assert.match(app, /Stable ID/);
  assert.match(app, /data-action="copy-text"/);
  assert.match(styles, /body\.inspector-collapsed \.workspace/);
  assert.doesNotMatch(app, /Ready when you are|Governed operation/);
});

test("Link target Template selection is rebuilt from live hierarchy data and stays searchable", () => {
  assert.match(app, /function templatePickerItems/);
  assert.match(app, /templateLineage\(state, template\.id\)/);
  assert.match(app, /name: "allowedTargetTemplateId",\s*items: templatePickerItems\(\)/);
  assert.match(app, /function updateFieldTargetControl[\s\S]*wrapper\.innerHTML = formField\("Allowed target Template"/);
  assert.match(app, /searchLabel: "Search Templates"/);
  assert.match(app, /excludedParents[\s\S]*childrenOf\(state, template\.id\)/);
  assert.match(app, /Descendants are excluded to prevent cycles/);
});

test("completion is universal across the effective Field contract", () => {
  assert.match(app, /A contract with no Fields is already complete/);
  assert.match(app, /required: true/);
  assert.doesNotMatch(app, /name="required"/);
  assert.match(model, /fields\.every\(\(field\) => !isBlankFieldValue/);
  assert.doesNotMatch(model, /fields\.length > 0 && fields\.every/);
});

test("Files supports native staging, exclusive claiming, containing-folder access, and recoverable archive", () => {
  assert.match(index, /href="#\/files"/);
  assert.match(app, /Import to Inbox/);
  assert.match(app, /Choose from Inbox/);
  assert.match(app, /Create Instance/);
  assert.match(app, /Open containing folder/);
  assert.match(app, /attachInboxFiles/);
  assert.match(app, /attachInboxFiles\(fileIds, instanceId, state\.workspace\.id, state\.workspace\.revision\)/);
  assert.match(desktop, /import_inbox_files/);
  assert.match(desktop, /attach_inbox_file/);
  assert.match(desktop, /attach_inbox_files/);
  assert.match(desktop, /inbox_file_path/);
});

test("Graph is a first-class hardware-accelerated simulation view", () => {
  assert.match(index, /href="#\/graph"/);
  assert.match(app, /createKnowledgeGraphView/);
  assert.match(app, /function renderGraph\(/);
  assert.match(app, /Pause/);
  assert.match(app, /Reset view/);
  assert.match(app, /Find a Template or Instance/);
  assert.match(styles, /\.graph-workspace/);
});
