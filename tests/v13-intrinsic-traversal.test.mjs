import assert from "node:assert/strict";
import test from "node:test";
import {
  FIELD_TYPES,
  applyLocalOperation,
  childrenOf,
  embeddedBaseScopes,
  hierarchyRoots,
  intrinsicChildrenOf,
  intrinsicHierarchyRoots,
  intrinsicTemplates,
  normalizeWorkspaceState,
  templateDescendantIds,
  userTemplates,
} from "../src/model.js";

function intrinsicRelationshipWorkspace() {
  return normalizeWorkspaceState({
    workspace: { id: "workspace", name: "Intrinsic traversal" },
    templates: [
      { id: "user-location", name: "Location", kind: "user" },
      { id: "movement", name: "Tractor Movement", kind: "user" },
      { id: "report", name: "Report", kind: "user" },
      { id: "country", name: "Country", templateKind: "intrinsic", intrinsicKey: "geo.country" },
      { id: "region", name: "State / Province", templateKind: "intrinsic", intrinsicKey: "geo.region", parentId: "country" },
      { id: "city", name: "City", templateKind: "intrinsic", intrinsicKey: "geo.city", parentId: "region" },
      { id: "address", name: "Address", templateKind: "intrinsic", intrinsicKey: "geo.address", parentId: "city" },
    ],
    fields: [
      { id: "movement-address", name: "Starting Address", fieldType: "link", allowedTargetTemplateId: "address" },
      { id: "report-movement", name: "Movement", fieldType: "link", allowedTargetTemplateId: "movement" },
    ],
    templateFields: [
      { templateId: "movement", fieldId: "movement-address", position: 0 },
      { templateId: "report", fieldId: "report-movement", position: 0 },
    ],
    instances: [
      { id: "utah", name: "Utah", templateId: "region", canonicalKey: "US:UT" },
      { id: "city-a", name: "Provo", templateId: "city", canonicalKey: "US:UT:provo" },
      { id: "city-z", name: "Salt Lake City", templateId: "city", canonicalKey: "US:UT:salt-lake-city" },
      { id: "address-one", name: "372 American Ave", templateId: "address", canonicalKey: "US:UT:SLC:372-american" },
      { id: "movement-a", name: "Movement A", templateId: "movement" },
      { id: "movement-b", name: "Movement B", templateId: "movement" },
      { id: "movement-converging", name: "Movement Converging", templateId: "movement" },
      { id: "report-a", name: "Report A", templateId: "report" },
    ],
    values: [
      { instanceId: "movement-a", fieldId: "movement-address", value: "address-one" },
      { instanceId: "movement-b", fieldId: "movement-address", value: "address-one" },
      { instanceId: "report-a", fieldId: "report-movement", value: "movement-a" },
    ],
    derivedRelationships: [
      { id: "slc-utah", sourceInstanceId: "city-z", targetInstanceId: "utah", relationKind: "city.region", label: "State / Province", provenance: { resolver: "location" } },
      { id: "provo-utah", sourceInstanceId: "city-a", targetInstanceId: "utah", relationKind: "city.region" },
      { id: "address-slc", sourceInstanceId: "address-one", targetInstanceId: "city-z", relationKind: "address.city" },
      { id: "movement-shortcut", sourceInstanceId: "movement-a", targetInstanceId: "city-z", relationKind: "temporal-or-location-resolution" },
      { id: "converge-a", sourceInstanceId: "movement-converging", targetInstanceId: "city-a", relationKind: "resolved.location" },
      { id: "converge-z", sourceInstanceId: "movement-converging", targetInstanceId: "city-z", relationKind: "resolved.location" },
      { id: "cycle", sourceInstanceId: "utah", targetInstanceId: "address-one", relationKind: "test.cycle" },
    ],
  });
}

test("normalization keeps intrinsic identity separate from display names and old payloads remain user-defined", () => {
  const state = normalizeWorkspaceState({
    templates: [
      { id: "legacy-date", name: "Date" },
      { id: "year", name: "Year", template_kind: "system_managed", intrinsic_id: "temporal.year" },
      { id: "intrinsic-date", name: "Date", intrinsic: true, system_key: "temporal.date", parent_id: "year" },
    ],
    fields: [
      { id: "when", name: "When", field_type: "temporal_field" },
      { id: "where", name: "Where", field_type: "location_field" },
    ],
    instances: [
      { id: "august", name: "August 2026", template_id: "intrinsic-date", intrinsic_key: "2026-08" },
    ],
    derivedRelationships: [
      { sourceInstanceId: "august", targetInstanceId: "august", relationKind: "temporal", fieldId: null, provenance: { kind: "intrinsicHierarchy" } },
    ],
  });

  assert.equal(state.templates.find((entry) => entry.id === "legacy-date").kind, "user");
  assert.equal(state.templates.find((entry) => entry.id === "year").kind, "intrinsic");
  assert.equal(state.templates.find((entry) => entry.id === "year").intrinsicKey, "temporal.year");
  assert.equal(state.templates.find((entry) => entry.id === "intrinsic-date").parentId, "", "Intrinsic concepts never enter the Template inheritance hierarchy");
  assert.equal(state.instances[0].canonicalKey, "2026-08");
  assert.equal(state.instances[0].systemManaged, true);
  assert.deepEqual(state.fields.map((field) => field.type), ["temporal", "location"]);
  assert.equal(state.derivedRelationships[0].sourceInstanceId, "august");
  assert.match(state.derivedRelationships[0].id, /^derived-relationship-/);
  assert.deepEqual(state.derivedRelationships[0].provenance, { kind: "intrinsicHierarchy" });
  assert.ok(FIELD_TYPES.some((field) => field.value === "temporal"));
  assert.ok(FIELD_TYPES.some((field) => field.value === "location"));

  const snakePayload = normalizeWorkspaceState({
    templates: [{ id: "source-template", name: "Source" }],
    instances: [{ id: "source", name: "Source", template_id: "source-template" }],
    derived_relationships: [{ from_instance_id: "source", to_instance_id: "source", relationship_kind: "legacy" }],
  });
  assert.equal(snakePayload.derivedRelationships[0].relationKind, "legacy");
});

test("normal hierarchy helpers exclude Intrinsic Templates and dedicated helpers expose them", () => {
  const state = intrinsicRelationshipWorkspace();
  assert.deepEqual(userTemplates(state).map((template) => template.id), ["user-location", "movement", "report"]);
  assert.deepEqual(intrinsicTemplates(state).map((template) => template.id), ["country", "region", "city", "address"]);
  assert.deepEqual(hierarchyRoots(state).map((template) => template.id), ["user-location", "report", "movement"]);
  assert.deepEqual(intrinsicHierarchyRoots(state).map((template) => template.id), ["address", "city", "country", "region"]);
  assert.deepEqual(childrenOf(state, "country"), []);
  assert.deepEqual(intrinsicChildrenOf(state, "country"), []);
  assert.deepEqual([...templateDescendantIds(state, "country")], ["country"]);

  const legacyUnnormalized = { templates: [
    { id: "legacy-root", name: "Legacy root", parentId: "" },
    { id: "legacy-child", name: "Legacy child", parentId: "legacy-root" },
    { id: "legacy-intrinsic", name: "Year", intrinsicKey: "temporal.year", parentId: "" },
  ] };
  assert.deepEqual(hierarchyRoots(legacyUnnormalized).map((template) => template.id), ["legacy-root"]);
  assert.deepEqual(childrenOf(legacyUnnormalized, "legacy-root").map((template) => template.id), ["legacy-child"]);
});

test("Embedded Bases traverse unlimited incoming depth, survive cycles, and retain source-to-target provenance", () => {
  const scopes = embeddedBaseScopes(intrinsicRelationshipWorkspace(), "utah");
  assert.deepEqual(scopes.map((scope) => [scope.depth, scope.root.template.id]), [
    [1, "city"],
    [2, "address"],
    [2, "movement"],
    [3, "report"],
    [3, "movement"],
  ]);

  const directCities = scopes[0];
  assert.equal(directCities.direct, true);
  assert.deepEqual(directCities.instances.map((instance) => instance.id).sort(), ["city-a", "city-z"]);
  assert.equal(scopes.flatMap((scope) => scope.instances).some((instance) => instance.id === "utah"), false, "the cycle must not re-add the traversal target");

  const movementAtTwo = scopes.find((scope) => scope.depth === 2 && scope.root.template.id === "movement");
  assert.deepEqual(movementAtTwo.instances.map((instance) => instance.id).sort(), ["movement-a", "movement-converging"]);
  const shortest = movementAtTwo.relationshipPathsByInstance.get("movement-a");
  assert.deepEqual(shortest.instanceIds, ["movement-a", "city-z", "utah"], "the shorter route wins over Movement → Address → City → Utah");
  assert.deepEqual(shortest.steps.map((step) => step.relationKind), ["temporal-or-location-resolution", "city.region"]);
  assert.deepEqual(shortest.steps[1].provenance, { resolver: "location" });

  const converging = movementAtTwo.relationshipPathsByInstance.get("movement-converging");
  assert.deepEqual(converging.instanceIds, ["movement-converging", "city-a", "utah"], "equal-depth converging paths use a deterministic lexical tie-break");
  assert.deepEqual(
    movementAtTwo.shortestRelationshipPathsByInstance.get("movement-converging").map((path) => path.instanceIds),
    [
      ["movement-converging", "city-a", "utah"],
      ["movement-converging", "city-z", "utah"],
    ],
    "all equally short converging paths retain their independent provenance",
  );

  const movementAtThree = scopes.find((scope) => scope.depth === 3 && scope.root.template.id === "movement");
  assert.deepEqual(movementAtThree.instances.map((instance) => instance.id), ["movement-b"]);
  assert.deepEqual(movementAtThree.relationshipFieldIdsByInstance.get("movement-b"), ["movement-address"]);
  assert.deepEqual(movementAtThree.relationshipPathsByInstance.get("movement-b").instanceIds, ["movement-b", "address-one", "city-z", "utah"]);

  const report = scopes.find((scope) => scope.root.template.id === "report");
  assert.equal(report.depth, 3);
  assert.deepEqual(report.relationshipPathsByInstance.get("report-a").instanceIds, ["report-a", "movement-a", "city-z", "utah"]);
  assert.deepEqual(report.relationshipFieldIdsByInstance.get("report-a"), ["report-movement"]);
});

test("parallel direct Link fields keep legacy Embedded Base field provenance while deduplicating the Instance", () => {
  const state = normalizeWorkspaceState({
    templates: [{ id: "source", name: "Source" }, { id: "target", name: "Target" }],
    fields: [
      { id: "first", name: "First", type: "link", allowedTargetTemplateId: "target" },
      { id: "second", name: "Second", type: "linkList", allowedTargetTemplateId: "target" },
    ],
    templateFields: [
      { templateId: "source", fieldId: "first", position: 0 },
      { templateId: "source", fieldId: "second", position: 1 },
    ],
    instances: [
      { id: "source-one", name: "Source one", templateId: "source" },
      { id: "target-one", name: "Target one", templateId: "target" },
    ],
    values: [
      { instanceId: "source-one", fieldId: "first", value: "target-one" },
      { instanceId: "source-one", fieldId: "second", value: ["target-one"] },
    ],
  });
  const [scope] = embeddedBaseScopes(state, "target-one");
  assert.equal(scope.depth, 1);
  assert.deepEqual(scope.instances.map((instance) => instance.id), ["source-one"]);
  assert.deepEqual(scope.fieldIds, ["first", "second"]);
  assert.deepEqual(scope.relationshipFieldIdsByInstance.get("source-one"), ["first", "second"]);
  assert.deepEqual(scope.paths[0].steps[0].fieldIds, ["first", "second"]);
  assert.equal(scope.paths[0].steps[0].relationships.length, 2, "parallel relationship provenance remains available on the shared shortest step");
});

test("browser operations allow same-name user records beside Intrinsics but reject Intrinsic mutation", () => {
  let state = normalizeWorkspaceState({
    templates: [{ id: "intrinsic-date", name: "Date", kind: "intrinsic", intrinsicKey: "temporal.date" }],
    instances: [{ id: "intrinsic-day", name: "August 25, 2026", templateId: "intrinsic-date", canonicalKey: "2026-08-25" }],
  });
  state = applyLocalOperation(state, { kind: "createTemplate", id: "user-date", name: "Date" });
  state = applyLocalOperation(state, { kind: "createInstance", id: "user-day", templateId: "user-date", name: "August 25, 2026" });
  assert.equal(state.templates.filter((template) => template.name === "Date").length, 2);
  assert.equal(state.instances.filter((instance) => instance.name === "August 25, 2026").length, 2);
  assert.throws(() => applyLocalOperation(state, { kind: "updateTemplate", templateId: "intrinsic-date", name: "Changed" }), /managed automatically/i);
  assert.throws(() => applyLocalOperation(state, { kind: "deleteInstance", instanceId: "intrinsic-day" }), /managed automatically/i);
  assert.throws(() => applyLocalOperation(state, { kind: "createInstance", templateId: "intrinsic-date", name: "Manual intrinsic" }), /managed automatically/i);
});
