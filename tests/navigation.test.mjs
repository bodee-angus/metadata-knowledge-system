import assert from "node:assert/strict";
import test from "node:test";
import { permitInstance, permitTemplate, recentRecords } from "../src/model.js";
import {
  OBJECT_KINDS,
  createNavigationCatalog,
  fieldRoleConceptId,
  fieldTypeConceptId,
  findCatalogObject,
  parseRouteHash,
  referenceKindForField,
  resolveFieldValueReference,
  routeHash,
} from "../src/navigation.js";

const catalog = createNavigationCatalog(permitTemplate, permitInstance, recentRecords);

test("every Field in the active contract has a dedicated navigation target", () => {
  assert.equal(catalog.fields.length, permitTemplate.fields.length);
  for (const definition of permitTemplate.fields) {
    assert.equal(findCatalogObject(catalog, OBJECT_KINDS.FIELD, definition.key)?.name, definition.name);
  }
});

test("Template, Base, and Instance Links resolve to different object kinds", () => {
  const byKey = new Map(permitTemplate.fields.map((field) => [field.key, field]));
  assert.equal(referenceKindForField(byKey.get("template")), OBJECT_KINDS.TEMPLATE);
  assert.equal(referenceKindForField(byKey.get("element")), OBJECT_KINDS.BASE);
  assert.equal(referenceKindForField(byKey.get("documentIssuer")), OBJECT_KINDS.INSTANCE);
  assert.equal(referenceKindForField(byKey.get("freightDocumentType")), OBJECT_KINDS.BASE);
});

test("every populated Link value receives a navigable target", () => {
  for (const definition of permitTemplate.fields.filter((field) => ["link", "linkList"].includes(field.type))) {
    const values = Array.isArray(permitInstance.values[definition.key]) ? permitInstance.values[definition.key] : [permitInstance.values[definition.key]];
    for (const value of values.filter(Boolean)) {
      const target = resolveFieldValueReference(catalog, definition, value);
      assert.ok(target?.kind);
      assert.ok(target?.id);
      assert.ok(target?.name);
    }
  }
});

test("Field Types and Field Roles have dedicated concept pages", () => {
  for (const definition of permitTemplate.fields) {
    assert.ok(fieldTypeConceptId(definition.type));
    assert.ok(fieldRoleConceptId(definition.role));
  }
});

test("object routes survive hash serialisation", () => {
  const hash = routeHash(OBJECT_KINDS.FIELD, "permitNumber");
  assert.deepEqual(parseRouteHash(hash), { kind: OBJECT_KINDS.FIELD, id: "permitNumber" });
  assert.deepEqual(parseRouteHash("#/templates"), { kind: OBJECT_KINDS.WORKSPACE, id: "templates" });
});

test("every catalogued domain object has a stable round-trippable route", () => {
  for (const collection of [catalog.templates, catalog.fields, catalog.instances, catalog.bases, catalog.sources, catalog.concepts]) {
    for (const entry of collection) {
      assert.deepEqual(parseRouteHash(routeHash(entry.kind, entry.id)), { kind: entry.kind, id: entry.id });
    }
  }
});

test("dashboard Instance summaries resolve to their Template and Prime Base", () => {
  for (const record of recentRecords) {
    const instance = findCatalogObject(catalog, OBJECT_KINDS.INSTANCE, record.id);
    const template = findCatalogObject(catalog, OBJECT_KINDS.TEMPLATE, `${record.type} Template`);
    const base = findCatalogObject(catalog, OBJECT_KINDS.BASE, record.element);
    assert.equal(instance?.name, record.name);
    assert.equal(template?.name, `${record.type} Template`);
    assert.equal(base?.name, record.element);
  }
});
