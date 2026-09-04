import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const source = (relativePath) => readFile(`${root}/${relativePath}`, "utf8");

test("every searchable picker opts its containing modal into the shared adaptive layout", async () => {
  const application = await source("src/app.js");

  assert.match(application, /const pickerCapable = content\.includes\("data-searchable-picker"\)/);
  assert.match(application, /pickerCapable \? "picker-capable"/);
  assert.match(application, /function scheduleAdaptivePickerLayout\s*\(picker\)/);
  assert.match(application, /function openPicker[\s\S]*scheduleAdaptivePickerLayout\(picker\)/);
  assert.match(application, /function filterPicker[\s\S]*scheduleAdaptivePickerLayout\(picker\)/);
  assert.match(application, /window\.addEventListener\("resize"[\s\S]*scheduleAdaptivePickerLayout/);
});

test("an open picker expands its dialog only within safe viewport bounds and gives overflow to results", async () => {
  const [application, styles] = await Promise.all([source("src/app.js"), source("src/styles.css")]);

  assert.match(application, /PICKER_DIALOG_MAX_HEIGHT = 820/);
  assert.match(application, /window\.innerHeight - MODAL_VIEWPORT_GUTTER/);
  assert.match(application, /availableResultsHeight = Math\.max\(0, safeHeight - nonResultsHeight\)/);
  assert.match(application, /allocatedResultsHeight = needsViewportFallback \? minimumResultsHeight : naturalResultsHeight/);
  assert.match(application, /PICKER_RESULTS_MIN_HEIGHT = 126/);
  assert.match(application, /--adaptive-picker-results-height/);
  assert.match(application, /--adaptive-modal-height/);
  assert.match(styles, /\.modal\.picker-capable\.picker-expanded[^}]*width:\s*min\(760px, calc\(100vw - 48px\)\)[^}]*height:\s*var\(--adaptive-modal-height\)[^}]*overflow:\s*hidden/);
  assert.match(styles, /\.modal\.picker-expanded \.picker-popover[^}]*position:\s*relative[^}]*max-width:\s*none/);
  assert.match(styles, /\.modal\.picker-expanded \.picker-options[^}]*max-height:\s*var\(--adaptive-picker-results-height[^}]*overflow-y:\s*auto/);
});

test("closing a picker restores the dialog's natural size without changing focus behavior", async () => {
  const application = await source("src/app.js");

  assert.match(application, /function resetAdaptivePickerDialog\s*\(dialog\)/);
  assert.match(application, /classList\.remove\("picker-expanded", "picker-overflow-fallback"\)/);
  assert.match(application, /removeProperty\("--adaptive-modal-height"\)/);
  assert.match(application, /removeProperty\("--adaptive-picker-results-height"\)/);
  assert.match(application, /function closePicker[\s\S]*resetAdaptivePickerDialog\(dialog\)[\s\S]*if \(restoreFocus\) trigger\?\.focus\(\)/);
});
