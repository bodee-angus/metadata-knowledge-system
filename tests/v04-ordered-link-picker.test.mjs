import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { moveOrderedSelection, toggleOrderedSelection } from "../src/model.js";

test("ordered multi-selection preserves existing order and appends new choices in click order", () => {
  let values = ["instance-c", "instance-a"];
  values = toggleOrderedSelection(values, "instance-b");
  assert.deepEqual(values, ["instance-c", "instance-a", "instance-b"]);

  values = toggleOrderedSelection(values, "instance-a");
  assert.deepEqual(values, ["instance-c", "instance-b"]);

  values = toggleOrderedSelection(values, "instance-a");
  assert.deepEqual(values, ["instance-c", "instance-b", "instance-a"]);
});

test("ordered multi-selection moves one stable ID without sorting or duplicating values", () => {
  assert.deepEqual(
    moveOrderedSelection(["instance-c", "instance-b", "instance-a"], "instance-b", "up"),
    ["instance-b", "instance-c", "instance-a"],
  );
  assert.deepEqual(
    moveOrderedSelection(["instance-c", "instance-b", "instance-a"], "instance-b", "down"),
    ["instance-c", "instance-a", "instance-b"],
  );
  assert.deepEqual(
    moveOrderedSelection(["instance-c", "instance-c", "instance-a"], "instance-c", "up"),
    ["instance-c", "instance-a"],
  );
});

test("the link-list picker submits hidden values in explicit selected order and exposes accessible controls", async () => {
  const application = await readFile(new URL("../src/app.js", import.meta.url), "utf8");

  assert.match(application, /function pickerSelectionValues\s*\(/);
  assert.match(application, /toggleOrderedSelection\(pickerSelectionValues\(picker\), value\)/);
  assert.match(application, /writeOrderedPickerSelection\(picker, selectedValues\)/);
  assert.match(application, /values\.map\(\(entry\) => `<input type="hidden"[^>]*value="\$\{escapeAttr\(entry\)\}"[^>]*data-picker-value>/);
  assert.doesNotMatch(application, /querySelectorAll\("\[data-picker-option\]\[aria-selected='true'\]"\)\]\.map/);
  assert.match(application, /data-action="move-picker-selection"/);
  assert.match(application, /aria-label="Move \$\{escapeAttr\(label\)\} up"/);
  assert.match(application, /aria-label="Move \$\{escapeAttr\(label\)\} down"/);
  assert.match(application, /data-action="remove-picker-selection"/);
  assert.match(application, /aria-live="polite"/);
});
