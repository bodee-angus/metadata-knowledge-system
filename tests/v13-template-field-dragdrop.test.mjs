import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const application = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const styles = fs.readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

test("direct Template Fields expose an accessible drag handle instead of arrow controls", () => {
  assert.match(application, /data-field-drag-handle/);
  assert.match(application, /aria-keyshortcuts="ArrowUp ArrowDown Home End"/);
  assert.match(application, /Drag a direct Field by its handle to reorder it/);
  assert.doesNotMatch(application, /data-action="move-field"/);
  assert.doesNotMatch(application, /if \(action === "move-field"\)/);
});

test("pointer and keyboard reordering save immediately without an impact-review modal", () => {
  assert.match(application, /document\.addEventListener\("pointerdown", beginTemplateFieldDrag\)/);
  assert.match(application, /document\.addEventListener\("pointermove", moveTemplateFieldDrag/);
  assert.match(application, /function handleTemplateFieldReorderKeydown\(event\)/);
  assert.match(application, /saveTemplateFieldOrder[\s\S]*commitOperation\(\{ kind: "reorderTemplateField"/);
  assert.match(application, /closeDialog: false/);
  assert.doesNotMatch(application, /reviewOperation\(\{ kind: "reorderTemplateField"/);
});

test("the drag handle has a visible grab state and touch-safe pointer behavior", () => {
  assert.match(styles, /\.field-drag-handle \{[^}]*cursor: grab;[^}]*touch-action: none;/);
  assert.match(styles, /\.contract-row\.is-dragging \{/);
  assert.match(styles, /body\.reordering-template-fields/);
});
