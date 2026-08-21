import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  WorkspaceError,
  applyLocalOperation,
  baseScope,
  effectiveTemplateFields,
  emptyWorkspaceState,
  fieldUsage,
  instanceValue,
  searchWorkspace,
} from "../src/model.js";
import { OBJECT_KINDS, parseRouteHash, routeHash, routeExists } from "../src/navigation.js";

function buildDisposableWorkspace() {
  let state = emptyWorkspaceState();
  state = applyLocalOperation(state, {
    kind: "createTemplate",
    id: "template-equipment",
    name: "Equipment Test Template",
    definition: "Disposable root.",
  });
  state = applyLocalOperation(state, {
    kind: "createField",
    id: "field-unit-number",
    name: "Unit Number Test",
    definition: "Disposable unit number.",
    fieldType: "text",
    role: "ordinary",
  });
  state = applyLocalOperation(state, {
    kind: "addTemplateField",
    templateId: "template-equipment",
    fieldId: "field-unit-number",
    position: 0,
  });
  state = applyLocalOperation(state, {
    kind: "createTemplate",
    id: "template-tractor",
    name: "Tractor Test Template",
    parentTemplateId: "template-equipment",
  });
  state = applyLocalOperation(state, {
    kind: "createInstance",
    id: "instance-tractor-41",
    templateId: "template-tractor",
    name: "Tractor Test 41",
  });
  state = applyLocalOperation(state, {
    kind: "setInstanceValue",
    instanceId: "instance-tractor-41",
    fieldId: "field-unit-number",
    value: "T-41",
  });
  return state;
}

test("a first-run workspace contains no domain objects or invented audit status", () => {
  const state = emptyWorkspaceState();
  assert.deepEqual(
    { templates: state.templates.length, fields: state.fields.length, instances: state.instances.length },
    { templates: 0, fields: 0, instances: 0 },
  );
  assert.deepEqual(state.sources, []);
  assert.deepEqual(state.history, []);
  assert.equal(Object.hasOwn(state.workspace, "health"), false);
  assert.equal(Object.hasOwn(state.workspace, "auditPassed"), false);
});

test("renaming a canonical Field preserves its ID, route, usage, Base column, and value", () => {
  const before = buildDisposableWorkspace();
  const route = routeHash(OBJECT_KINDS.FIELD, "field-unit-number");
  const after = applyLocalOperation(before, {
    kind: "updateField",
    fieldId: "field-unit-number",
    name: "Fleet Unit Number Test",
  });

  assert.equal(after.fields.find((field) => field.id === "field-unit-number")?.name, "Fleet Unit Number Test");
  assert.equal(routeHash(OBJECT_KINDS.FIELD, "field-unit-number"), route);
  assert.deepEqual(parseRouteHash(route), { kind: OBJECT_KINDS.FIELD, id: "field-unit-number" });
  assert.equal(routeExists(after, parseRouteHash(route)), true);
  assert.equal(effectiveTemplateFields(after, "template-tractor")[0]?.name, "Fleet Unit Number Test");
  assert.equal(baseScope(after, "template-equipment").fields[0]?.name, "Fleet Unit Number Test");
  assert.equal(fieldUsage(after, "field-unit-number").instances[0]?.id, "instance-tractor-41");
  assert.equal(instanceValue(after, "instance-tractor-41", "field-unit-number"), "T-41");
  assert.equal(searchWorkspace(after, "Unit Number Test")[0]?.id, "field-unit-number");
});

test("a Base includes descendant Instances and the selected Template's effective columns", () => {
  const state = buildDisposableWorkspace();
  const rootBase = baseScope(state, "template-equipment");
  const childBase = baseScope(state, "template-tractor");
  assert.deepEqual(rootBase.instances.map((entry) => entry.id), ["instance-tractor-41"]);
  assert.deepEqual(rootBase.fields.map((entry) => entry.id), ["field-unit-number"]);
  assert.deepEqual(childBase.instances.map((entry) => entry.id), ["instance-tractor-41"]);
  assert.deepEqual(childBase.fields.map((entry) => entry.id), ["field-unit-number"]);
  assert.equal(childBase.fields[0]?.inherited, true);
});

test("a rejected duplicate rename leaves the input state and history unchanged", () => {
  let state = buildDisposableWorkspace();
  state = applyLocalOperation(state, {
    kind: "createField",
    id: "field-fleet-number",
    name: "Fleet Number Test",
    fieldType: "text",
  });
  const snapshot = structuredClone(state);
  assert.throws(
    () => applyLocalOperation(state, {
      kind: "updateField",
      fieldId: "field-fleet-number",
      name: "Unit Number Test",
    }),
    WorkspaceError,
  );
  assert.deepEqual(state, snapshot);
});

test("object routes use immutable IDs rather than mutable display names", () => {
  const before = buildDisposableWorkspace();
  const route = routeHash(OBJECT_KINDS.INSTANCE, "instance-tractor-41");
  const after = applyLocalOperation(before, {
    kind: "updateInstance",
    instanceId: "instance-tractor-41",
    name: "Tractor Test 69",
  });
  assert.equal(after.instances[0]?.name, "Tractor Test 69");
  assert.deepEqual(parseRouteHash(route), { kind: OBJECT_KINDS.INSTANCE, id: "instance-tractor-41" });
  assert.equal(routeExists(after, parseRouteHash(route)), true);
});

test("Base cells expose the same stable-ID typed value editor as Instance pages", async () => {
  const application = await readFile(new URL("../src/app.js", import.meta.url), "utf8");
  assert.match(application, /function baseValueCell\(instance, field\)/);
  assert.match(application, /data-action="edit-value"[^>]*data-id="\$\{escapeAttr\(field\.id\)\}"[^>]*data-instance-id="\$\{escapeAttr\(instance\.id\)\}"/);
  assert.match(application, /columns\.map\(\(field\) => `<td>\$\{baseValueCell\(instance, field\)\}<\/td>`\)/);
});
