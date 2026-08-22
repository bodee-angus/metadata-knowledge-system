import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const app = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const styles = fs.readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

test("names edit by double-click and save on blur without pencil or Done controls", () => {
  assert.match(app, /Double-click to rename everywhere/);
  assert.match(app, /event\.detail >= 2[^\n]*inlineRename\(editableLink\)/);
  assert.match(app, /document\.addEventListener\("focusout"[\s\S]*form\.requestSubmit\(\)/);
  assert.match(app, /form\.dataset\.submitting === "true"/);
  assert.doesNotMatch(`${app}\n${styles}`, /rename-hint|inline-name-done|inline-name-actions|>✎</);
});

test("the Templates page renders a nested tree with visible connector rails", () => {
  assert.match(app, /class="hierarchy-canvas" role="tree"/);
  assert.match(app, /class="hierarchy-branch/);
  assert.match(app, /class="hierarchy-children" role="group"/);
  assert.match(styles, /\.hierarchy-canvas > \.hierarchy-branch::before/);
  assert.match(styles, /\.hierarchy-children > \.hierarchy-branch::after/);
});

test("Bases use compact aligned directory rows and restrained subtype headings", () => {
  assert.match(app, /class="base-directory-row"/);
  assert.match(app, /class="base-directory-metrics"/);
  assert.match(app, /class="base-directory-action"/);
  assert.doesNotMatch(`${app}\n${styles}`, /base-suffix/);
  assert.match(styles, /\.base-group-row th \{[^}]*background: var\(--panel-2\)/);
  assert.match(styles, /\.base-group-count \{[^}]*border-radius: 999px/);
});

test("Files section headings no longer carry corner-note subtitles", () => {
  assert.doesNotMatch(app, /Staged managed copies that are not yet part of an Instance/);
  assert.doesNotMatch(app, /Every active file and its exclusive owner/);
  assert.doesNotMatch(app, /Recoverable files, whether staged or owned/);
});
