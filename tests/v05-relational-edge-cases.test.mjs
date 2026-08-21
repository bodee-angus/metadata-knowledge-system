import assert from "node:assert/strict";
import test from "node:test";
import {
  applyLocalOperation,
  emptyWorkspaceState,
  groupedBaseScope,
  normalizeWorkspaceState,
} from "../src/model.js";

test("Base rows are newest-first inside their exact Template group with a stable ID tie-breaker", () => {
  const state = normalizeWorkspaceState({
    workspace: { id: "w", name: "Order", revision: 0 },
    templates: [{ id: "root", name: "Root" }],
    instances: [
      { id: "same-z", name: "Same z", templateId: "root", createdAt: "2026-03-01T00:00:00Z" },
      { id: "old", name: "Old", templateId: "root", createdAt: "2026-01-01T00:00:00Z" },
      { id: "unknown", name: "Unknown", templateId: "root", createdAt: "" },
      { id: "new", name: "New", templateId: "root", createdAt: "2026-04-01T00:00:00Z" },
      { id: "same-a", name: "Same a", templateId: "root", createdAt: "2026-03-01T00:00:00Z" },
    ],
  });
  assert.deepEqual(groupedBaseScope(state, "root").root.instances.map((entry) => entry.id), [
    "new",
    "same-a",
    "same-z",
    "old",
    "unknown",
  ]);
});

test("retargeting a Link Field is rejected when it would invalidate any existing value", () => {
  let state = emptyWorkspaceState();
  state = applyLocalOperation(state, { kind: "createTemplate", id: "source", name: "Source" });
  state = applyLocalOperation(state, { kind: "createTemplate", id: "allowed", name: "Allowed" });
  state = applyLocalOperation(state, { kind: "createTemplate", id: "allowed-child", name: "Allowed child", parentTemplateId: "allowed" });
  state = applyLocalOperation(state, { kind: "createTemplate", id: "other", name: "Other" });
  state = applyLocalOperation(state, {
    kind: "createField",
    id: "link",
    name: "Link",
    fieldType: "link",
    allowedTargetTemplateId: "allowed",
    templateId: "source",
  });
  state = applyLocalOperation(state, { kind: "createInstance", id: "source-one", name: "Source one", templateId: "source" });
  state = applyLocalOperation(state, { kind: "createInstance", id: "allowed-one", name: "Allowed one", templateId: "allowed-child" });
  state = applyLocalOperation(state, { kind: "setInstanceValue", instanceId: "source-one", fieldId: "link", value: "allowed-one" });

  assert.throws(
    () => applyLocalOperation(state, { kind: "updateField", fieldId: "link", allowedTargetTemplateId: "other" }),
    /invalidate an existing linked value/i,
  );
  assert.equal(state.fields.find((entry) => entry.id === "link").allowedTargetTemplateId, "allowed");
  assert.equal(state.values.find((entry) => entry.fieldId === "link").value, "allowed-one");
});

test("moving an introduction downward ignores blank records but blocks populated records outside the destination branch", () => {
  let state = emptyWorkspaceState();
  state = applyLocalOperation(state, { kind: "createTemplate", id: "root", name: "Root" });
  state = applyLocalOperation(state, { kind: "createTemplate", id: "child", name: "Child", parentTemplateId: "root" });
  state = applyLocalOperation(state, { kind: "createField", id: "field", name: "Field", fieldType: "text", templateId: "root" });
  state = applyLocalOperation(state, { kind: "createInstance", id: "root-blank", name: "Root blank", templateId: "root" });
  state = applyLocalOperation(state, { kind: "createInstance", id: "child-filled", name: "Child filled", templateId: "child" });
  state = applyLocalOperation(state, { kind: "setInstanceValue", instanceId: "child-filled", fieldId: "field", value: "Keep" });

  const moved = applyLocalOperation(state, {
    kind: "moveFieldIntroduction",
    fieldId: "field",
    fromTemplateId: "root",
    toTemplateId: "child",
  });
  assert.equal(moved.values.find((entry) => entry.instanceId === "child-filled").value, "Keep");
  assert.equal(moved.templateFields.find((entry) => entry.fieldId === "field").templateId, "child");

  state = applyLocalOperation(state, { kind: "setInstanceValue", instanceId: "root-blank", fieldId: "field", value: "Outside" });
  assert.throws(
    () => applyLocalOperation(state, {
      kind: "moveFieldIntroduction",
      fieldId: "field",
      fromTemplateId: "root",
      toTemplateId: "child",
    }),
    /strand 1 populated Field value/i,
  );
});

test("moving a child introduction upward expands the contract and recomputes completion", () => {
  let state = emptyWorkspaceState();
  state = applyLocalOperation(state, { kind: "createTemplate", id: "root", name: "Root" });
  state = applyLocalOperation(state, { kind: "createTemplate", id: "child", name: "Child", parentTemplateId: "root" });
  state = applyLocalOperation(state, { kind: "createField", id: "child-field", name: "Child Field", fieldType: "text", templateId: "child" });
  state = applyLocalOperation(state, { kind: "createInstance", id: "root-instance", name: "Root instance", templateId: "root" });
  state = applyLocalOperation(state, { kind: "createInstance", id: "child-instance", name: "Child instance", templateId: "child" });
  state = applyLocalOperation(state, { kind: "setInstanceValue", instanceId: "child-instance", fieldId: "child-field", value: "Preserved" });
  assert.equal(state.instances.find((entry) => entry.id === "child-instance").completed, true);

  state = applyLocalOperation(state, {
    kind: "moveFieldIntroduction",
    fieldId: "child-field",
    fromTemplateId: "child",
    toTemplateId: "root",
  });
  assert.equal(state.values.find((entry) => entry.instanceId === "child-instance").value, "Preserved");
  assert.equal(state.instances.find((entry) => entry.id === "child-instance").completed, true);
  assert.equal(state.instances.find((entry) => entry.id === "root-instance").completed, false);
});

