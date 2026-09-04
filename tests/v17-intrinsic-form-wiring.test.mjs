import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import test from "node:test";
import * as intrinsicEditors from "../src/intrinsic-values.js";
import { instanceValue, fieldTypeLabel } from "../src/model.js";

const source = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const functionSource = (name) => {
  const start = source.indexOf(`function ${name}(`);
  assert.ok(start >= 0, name);
  const following = source.slice(start + 1).search(/\n(?:async )?function /);
  assert.ok(following >= 0, name);
  return source.slice(start, start + 1 + following);
};
const decode = (value) => value.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const attributes = (tag) => Object.fromEntries([...tag.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map((match) => [match[1], decode(match[2] ?? "")]));
const inputsFrom = (html) => [...html.matchAll(/<input\b[^>]*>/g)].map((match) => {
  const attrs = attributes(match[0]);
  return { name: attrs.name ?? "", value: attrs.value ?? "", type: attrs.type ?? "text", disabled: "disabled" in attrs, required: "required" in attrs, hasAttribute: (name) => name in attrs };
});

// Exercise the production markup and operation functions without a desktop or
// browser. This fixture models successful controls, not native layout/validation.
function editorForm(type, original) {
  let html;
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  const context = vm.createContext({
    ...intrinsicEditors, instanceValue, fieldTypeLabel, escapeHtml, escapeAttr: escapeHtml,
    pickerSequence: 0,
    state: { fields: [{ id: "field", name: "Fact", type }], instances: [{ id: "source" }], values: [{ instanceId: "source", fieldId: "field", value: original }] },
    isIntrinsicInstance: () => false,
    isBlank: (value) => value == null || value === "",
    showModal: (markup) => { html = markup; },
    updatePickerPresentation: () => {},
    FormData: class {
      constructor(form) { this.entries = form.inputs.filter((input) => input.name && !input.disabled); }
      get(name) { return this.entries.find((input) => input.name === name)?.value ?? null; }
      getAll(name) { return this.entries.filter((input) => input.name === name).map((input) => input.value); }
    },
  });
  for (const name of ["modalHeader", "formField", "searchablePicker", "openValueForm", "temporalFormEntries", "updateTemporalPrecisionControl", "operationFromForm"]) vm.runInContext(functionSource(name), context);
  context.openValueForm("source", "field");
  const inputs = inputsFrom(html);
  const input = (name) => inputs.find((entry) => entry.name === name);
  const editor = { dataset: { currentPrecision: html.match(/data-current-precision="([^"]+)"/)?.[1] } };
  const panelStarts = [...html.matchAll(/<div data-temporal-panel="([^"]+)"[^>]*>/g)];
  const panels = panelStarts.map((match, index) => {
    const section = html.slice(match.index, panelStarts[index + 1]?.index ?? html.length);
    const controls = inputsFrom(section).map((entry) => entry.name ? input(entry.name) : entry);
    const picker = /data-searchable-picker/.test(section) ? {
      dataset: { required: section.match(/data-required="([^"]+)"/)?.[1] },
      querySelector: () => controls.find((entry) => entry.type === "hidden"),
      querySelectorAll: () => [],
    } : null;
    return {
      dataset: { temporalPanel: match[1] }, hidden: /\bhidden/.test(match[0]), picker,
      querySelectorAll: (selector) => selector === "[data-searchable-picker]" ? picker ? [picker] : [] : controls,
      controls,
    };
  });
  const form = {
    dataset: { form: "value", instanceId: "source", fieldId: "field" }, inputs,
    querySelector: (selector) => selector === "[data-temporal-editor]" ? editor : input(selector.match(/name="([^"]+)"/)?.[1]),
    querySelectorAll: () => panels,
  };
  return { html, form, input, panels, operation: () => context.operationFromForm(form), precision: (next) => { input("temporalPrecision").value = next; context.updateTemporalPrecisionControl(form, next); } };
}

test("production Temporal forms round-trip every supported precision and preserve complete timestamps", () => {
  for (const original of [
    { value: "2026", precision: "year", source: "test" },
    { value: "2026-Q3", precision: "quarter" },
    { value: "2026-08", precision: "month" },
    { value: "2026-08-25", precision: "date" },
    { value: "2026-08-25T09:30:59.123456789-06:00", precision: "datetime", source: "clock" },
    "2026-08-25 09:30:59,12345+0530",
    "2026-08-25T09:30+05",
  ]) {
    const editor = editorForm("temporal", original);
    const operation = editor.operation();
    assert.equal(operation.kind, "setInstanceValue");
    assert.deepEqual(operation.value, original);
    for (const panel of editor.panels.filter((entry) => entry.hidden)) {
      assert.ok(panel.controls.filter((entry) => entry.name).every((entry) => entry.disabled && !entry.required));
      if (panel.picker) assert.equal(panel.picker.dataset.required, "false");
    }
  }
});

test("precision transitions activate only the selected controls and keep the quarter picker optional when hidden", () => {
  const editor = editorForm("temporal", { value: "2026-08-25T09:30:00-06:00", precision: "datetime" });
  for (const precision of ["quarter", "month", "year", "date", "datetime"]) {
    editor.precision(precision);
    for (const panel of editor.panels) {
      assert.equal(panel.hidden, panel.dataset.temporalPanel !== precision);
      for (const input of panel.controls) {
        assert.equal(input.disabled, panel.hidden);
        if (panel.hidden || input.type === "hidden" || !input.name || input.name === "temporalOffset") assert.equal(input.required, false);
      }
      if (panel.picker) assert.equal(panel.picker.dataset.required, String(!panel.hidden));
    }
    assert.equal(editor.operation().value.precision, precision);
  }
});

test("production Temporal form preserves fractional seconds and offset when only its date changes", () => {
  const editor = editorForm("temporal", { value: "2026-08-25T09:30:59.123456789-06:00", precision: "datetime", source: "clock" });
  editor.input("temporalDateTimeValue").value = "2026-08-26T09:30:59.123";
  const value = editor.operation().value;
  assert.equal(value.value, "2026-08-26T09:30:59.123456789-06:00");
  assert.equal(value.source, "clock");
});

test("production Location form saves coordinate-only values and retains identity during a label edit", () => {
  for (const original of [
    { latitude: 0, longitude: 0 },
    { label: "Depot", latitude: 40.5, longitude: -111.5, provider: "map", providerId: "AbC-42", extra: { source: "test" } },
    { city: "Test City", providerId: "legacy-partial-id" },
  ]) {
    const editor = editorForm("location", original);
    assert.equal(editor.operation().kind, "setInstanceValue");
    assert.deepEqual(editor.operation().value, original);
    editor.input("locationLabel").value = "Updated label";
    const value = editor.operation().value;
    assert.equal(value.label, "Updated label");
    for (const key of ["latitude", "longitude", "provider", "providerId", "extra"]) if (key in original) assert.deepEqual(value[key], original[key]);
  }
});

test("production Location form rejects a half-coordinate edit without emitting a destructive operation", () => {
  const editor = editorForm("location", { latitude: 40.5, longitude: -111.5 });
  editor.input("locationLongitude").value = "";
  assert.throws(editor.operation, /latitude and longitude together/i);
});
