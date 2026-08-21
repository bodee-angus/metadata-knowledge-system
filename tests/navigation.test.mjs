import assert from "node:assert/strict";
import test from "node:test";
import { permitInstance, permitTemplate, recentRecords } from "../src/model.js";
import {
  OBJECT_KINDS,
  baseScope,
  createNavigationCatalog,
  fieldRoleConceptId,
  fieldTypeConceptId,
  findCatalogObject,
  parseRouteHash,
  primeBaseForTemplate,
  referenceKindForField,
  resolveFieldValueReference,
  routeHash,
} from "../src/navigation.js";

const catalog = createNavigationCatalog(permitTemplate, permitInstance, recentRecords);

test("every Field in the active contract has a dedicated navigation target", () => {
  const contentFields = permitTemplate.fields.filter((field) => field.role !== "System Field");
  assert.equal(catalog.fields.length, contentFields.length);
  assert.equal(catalog.systemFields.length, 6);
  for (const definition of contentFields) {
    assert.equal(findCatalogObject(catalog, OBJECT_KINDS.FIELD, definition.key)?.name, definition.name);
  }
  for (const definition of catalog.systemFields) {
    assert.equal(findCatalogObject(catalog, OBJECT_KINDS.FIELD, definition.id)?.name, definition.name);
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
      assert.equal(findCatalogObject(catalog, target.kind, target.id)?.id, target.id);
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
  const hash = routeHash(OBJECT_KINDS.FIELD, "field-permitNumber");
  assert.deepEqual(parseRouteHash(hash), { kind: OBJECT_KINDS.FIELD, id: "field-permitNumber" });
  assert.deepEqual(parseRouteHash("#/templates"), { kind: OBJECT_KINDS.WORKSPACE, id: "templates" });
  assert.deepEqual(parseRouteHash(""), { kind: OBJECT_KINDS.WORKSPACE, id: "instances" });
});

test("the current schema catalogue exposes every Template definition from the Snapshot", () => {
  assert.equal(catalog.templates.length, 47);
  assert.equal(new Set(catalog.templates.map((template) => template.id)).size, 47);
  for (const template of catalog.templates.filter((entry) => entry.parent)) {
    assert.ok(findCatalogObject(catalog, OBJECT_KINDS.TEMPLATE, template.parent));
  }
  assert.equal(
    findCatalogObject(catalog, OBJECT_KINDS.TEMPLATE, "Base Template")?.definition,
    "Defines the universal System Fields and metadata structure inherited by every Template and Instance in the system.",
  );
});

test("System Fields remain separate, governed, and navigable", () => {
  assert.equal(catalog.fields.some((field) => field.role === "System Field"), false);
  assert.equal(catalog.concepts.some((concept) => concept.name === "System Field"), true);
  assert.equal(catalog.systemFields.every((field) => field.role === "System Field"), true);
  assert.equal(catalog.systemFields.every((field) => findCatalogObject(catalog, OBJECT_KINDS.FIELD, field.id)), true);
});

test("Bases expose descendant Template and matching Instance scope", () => {
  const documentScope = baseScope(catalog, "Document");
  assert.ok(documentScope.templates.some((template) => template.name === "Temporary Trip Permit Template"));
  assert.ok(documentScope.instances.some((instance) => instance.id === permitInstance.id));
  assert.deepEqual(
    documentScope.fields.map((field) => field.name),
    ["Document Date", "Document Issuer", "Acquisition Method", "Document Type"],
  );

  const permitScope = baseScope(catalog, "Temporary Trip Permit");
  assert.equal(permitScope.fields.length, catalog.fields.length);

  const equipmentScope = baseScope(catalog, "Equipment");
  assert.ok(equipmentScope.templates.some((template) => template.name === "Tractor Template"));
  assert.ok(equipmentScope.instances.some((instance) => instance.name === "Tractor 12 4581"));
});

test("an Instance Template resolves to its Prime Base", () => {
  assert.equal(primeBaseForTemplate(catalog, permitTemplate.id)?.name, "Document");
  assert.equal(primeBaseForTemplate(catalog, "Tractor Template")?.name, "Equipment");
});

test("every catalogued domain object has a stable round-trippable route", () => {
  for (const collection of [catalog.templates, catalog.fields, catalog.systemFields, catalog.instances, catalog.bases, catalog.sources, catalog.concepts]) {
    for (const entry of collection) {
      assert.deepEqual(parseRouteHash(routeHash(entry.kind, entry.id)), { kind: entry.kind, id: entry.id });
    }
  }
});

test("unresolved names remain unclassified and receive collision-resistant provisional routes", () => {
  const values = {
    ...permitInstance.values,
    project: "東京",
    transactions: ["東京"],
  };
  const unresolvedCatalog = createNavigationCatalog(permitTemplate, { ...permitInstance, values }, recentRecords);
  const project = permitTemplate.fields.find((field) => field.key === "project");
  const transactions = permitTemplate.fields.find((field) => field.key === "transactions");
  const projectTarget = resolveFieldValueReference(unresolvedCatalog, project, "東京");
  const transactionTarget = resolveFieldValueReference(unresolvedCatalog, transactions, "東京");
  assert.notEqual(projectTarget.id, transactionTarget.id);
  assert.equal(projectTarget.templateName, "Unresolved reference");
  assert.equal(projectTarget.element, "");
  assert.match(projectTarget.id, /^instance-provisional-/);
  assert.doesNotThrow(() => resolveFieldValueReference(unresolvedCatalog, project, "100% Complete"));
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
