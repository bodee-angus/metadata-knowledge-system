import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  evaluateAnalysis,
  formatDateTimeValue,
  formatDateValue,
  formatFunctionValue,
} from "../src/calculations.js";

const application = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const styles = fs.readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

test("calendar dates and floating local date-times format without timezone shifts", () => {
  assert.equal(formatDateValue("2026-01-01", "en-US"), "Jan 1, 2026");
  assert.equal(formatDateValue("2026-08-24", "en-US"), "Aug 24, 2026");
  assert.equal(formatDateTimeValue("2026-08-24T14:30", "en-US"), "Aug 24, 2026, 2:30 PM");
  assert.equal(formatFunctionValue("2026-08-24T14:30", "datetime"), formatDateTimeValue("2026-08-24T14:30"));
  assert.equal(formatDateValue("not-a-date", "en-US"), "not-a-date");
  assert.equal(formatDateValue("2026-02-30", "en-US"), "2026-02-30");
});

test("Analytics uses readable temporal group labels while retaining canonical keys", () => {
  const state = {
    templates: [{ id: "template-event", name: "Event", parentId: "" }],
    fields: [
      { id: "field-date", name: "Date", type: "date" },
      { id: "field-when", name: "When", type: "datetime" },
    ],
    templateFields: [
      { templateId: "template-event", fieldId: "field-date", position: 0 },
      { templateId: "template-event", fieldId: "field-when", position: 1 },
    ],
    instances: [{ id: "instance-event", name: "Conference", templateId: "template-event" }],
    values: [
      { instanceId: "instance-event", fieldId: "field-date", value: "2026-08-24" },
      { instanceId: "instance-event", fieldId: "field-when", value: "2026-08-24T14:30" },
    ],
  };
  const analysis = (fieldId, dateBucket = "") => ({
    id: `analysis-${fieldId}-${dateBucket}`,
    name: "Events",
    sourceTemplateId: "template-event",
    definition: {
      version: 1,
      filters: [],
      groupBy: { kind: "field", fieldId, dateBucket },
      measures: [{ id: "count", label: "Count", operation: "count", fieldId: "" }],
      visualization: { type: "none", measureId: "count" },
    },
  });

  const dateGroup = evaluateAnalysis(state, analysis("field-date")).groups[0];
  assert.equal(dateGroup.key, "string:2026-08-24");
  assert.equal(dateGroup.label, formatDateValue("2026-08-24"));

  const dateTimeGroup = evaluateAnalysis(state, analysis("field-when")).groups[0];
  assert.equal(dateTimeGroup.key, "string:2026-08-24T14:30");
  assert.equal(dateTimeGroup.label, formatDateTimeValue("2026-08-24T14:30"));

  const monthGroup = evaluateAnalysis(state, analysis("field-date", "month")).groups[0];
  assert.equal(monthGroup.key, "2026-08");
  assert.notEqual(monthGroup.label, monthGroup.key);
  assert.match(monthGroup.label, /2026/);
});

test("Instance and Base display paths use readable times but edit controls keep canonical native values", () => {
  assert.match(application, /if \(valueType === "date"\) return `<time datetime="\$\{escapeAttr\(String\(value\)\)\}">\$\{escapeHtml\(formatDateValue\(value\)\)\}<\/time>`/);
  assert.match(application, /if \(valueType === "datetime"\) return `<time datetime="\$\{escapeAttr\(String\(value\)\)\}">\$\{escapeHtml\(formatDateTimeValue\(value\)\)\}<\/time>`/);
  assert.match(application, /field\.type === "date"[\s\S]*type="date" value="\$\{escapeAttr\(value \?\? ""\)\}"/);
  assert.match(application, /field\.type === "datetime"[\s\S]*type="datetime-local" value="\$\{escapeAttr\(value \?\? ""\)\}"/);
});

test("calculated Instance values and their badge wrap inside the rounded record sheet", () => {
  assert.match(styles, /\.instance-value \{[^}]*min-width: 0;[^}]*display: flex;[^}]*flex-wrap: wrap;/s);
  assert.match(styles, /\.instance-value-content \{[^}]*flex: 1 1 180px;[^}]*overflow-wrap: anywhere;/s);
  assert.match(styles, /\.instance-value > \.value-edit-button, \.instance-value > \.calculated-badge \{[^}]*flex: 0 0 auto;/s);
  assert.match(styles, /@media \(max-width: 860px\) \{[\s\S]*\.instance-field-row \{ grid-template-columns: 1fr; \}/);
});

test("an Instance header provides one clear, named Base navigation control", () => {
  assert.match(application, /const baseAction = `<a class="button" href="\$\{escapeAttr\(baseHref\)\}" data-route aria-label="Open \$\{escapeAttr\(template\.name\)\} Base" title="Open \$\{escapeAttr\(template\.name\)\} Base">Open Base<\/a>`/);
  assert.match(application, /actions: `\$\{baseAction\}\$\{button\("Edit Instance"/);
  assert.doesNotMatch(application, /<section class="record-status">[^\n]*<a href=/);
});
