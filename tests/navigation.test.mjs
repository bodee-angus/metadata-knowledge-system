import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { applyLocalOperation, emptyWorkspaceState } from "../src/model.js";
import { OBJECT_KINDS, owningWorkspace, parseRouteHash, routeExists, routeHash, titleForRoute } from "../src/navigation.js";

test("blank workspaces route to the Overview without inventing objects", () => {
  const state = emptyWorkspaceState();
  assert.deepEqual(parseRouteHash(""), { kind: OBJECT_KINDS.WORKSPACE, id: "home" });
  assert.equal(routeExists(state, { kind: OBJECT_KINDS.WORKSPACE, id: "home" }), true);
  assert.equal(routeExists(state, { kind: OBJECT_KINDS.TEMPLATE, id: "anything" }), false);
});

test("stable-ID routes survive a canonical rename", () => {
  let state = emptyWorkspaceState();
  state = applyLocalOperation(state, { kind: "createField", id: "field-stable", name: "First Name", definition: "Definition", fieldType: "text" });
  const hashBefore = routeHash(OBJECT_KINDS.FIELD, "field-stable");
  state = applyLocalOperation(state, { kind: "updateField", fieldId: "field-stable", name: "Second Name" });
  const hashAfter = routeHash(OBJECT_KINDS.FIELD, state.fields[0].id);
  assert.equal(hashAfter, hashBefore);
  assert.deepEqual(parseRouteHash(hashAfter), { kind: OBJECT_KINDS.FIELD, id: "field-stable" });
  assert.equal(titleForRoute(state, parseRouteHash(hashAfter)), "Second Name");
});

test("Base routes are distinct from Template routes while sharing a stable Template ID", () => {
  const template = { kind: OBJECT_KINDS.TEMPLATE, id: "template-one" };
  const base = { kind: OBJECT_KINDS.BASE, id: "template-one" };
  assert.notEqual(routeHash(template.kind, template.id), routeHash(base.kind, base.id));
  assert.deepEqual(parseRouteHash(routeHash(base.kind, base.id)), base);
});

test("built-in Field Type and Role concepts have navigable routes without database rows", () => {
  const state = emptyWorkspaceState();
  for (const id of ["field-type:linkList", "field-role:ordinary", "naming:unique"]) {
    const route = parseRouteHash(routeHash(OBJECT_KINDS.CONCEPT, id));
    assert.deepEqual(route, { kind: OBJECT_KINDS.CONCEPT, id });
    assert.equal(routeExists(state, route), true);
    assert.equal(owningWorkspace(route.kind), "fields");
  }
});

test("object routes encode characters that are unsafe in a URL fragment", () => {
  const route = { kind: OBJECT_KINDS.INSTANCE, id: "instance/東京 100%" };
  assert.deepEqual(parseRouteHash(routeHash(route.kind, route.id)), route);
});

test("the shipped navigation does not advertise unimplemented source storage", async () => {
  const [index, app] = await Promise.all([
    readFile(new URL("../src/index.html", import.meta.url), "utf8"),
    readFile(new URL("../src/app.js", import.meta.url), "utf8"),
  ]);
  assert.doesNotMatch(index, /#\/sources|>Sources</);
  assert.doesNotMatch(app, /renderSources|renderSourceDetail|source documents|source evidence/i);
});

test("Base cells preserve link rendering and expose a stable-ID value editor", async () => {
  const app = await readFile(new URL("../src/app.js", import.meta.url), "utf8");
  assert.match(app, /function baseValueCell\(instance, field\)/);
  assert.match(app, /data-action="edit-value" data-id="\$\{escapeAttr\(field\.id\)\}" data-instance-id="\$\{escapeAttr\(instance\.id\)\}"/);
  assert.match(app, /base-value-content">\$\{renderValue\(field, record\?\.value \?\? null, record\?\.error\)\}/);
});

test("modal focus is trapped and restored to its invoking control", async () => {
  const app = await readFile(new URL("../src/app.js", import.meta.url), "utf8");
  assert.match(app, /function trapModalFocus\(event\)/);
  assert.match(app, /modalReturnFocus/);
  assert.match(app, /returnFocus\.focus\(\{ preventScroll: true \}\)/);
});
