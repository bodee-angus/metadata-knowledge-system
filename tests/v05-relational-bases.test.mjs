import assert from "node:assert/strict";
import test from "node:test";
import {
  applyLocalOperation,
  emptyWorkspaceState,
  eligibleLinkTargets,
  embeddedBaseScopes,
  fieldAllowsInstance,
  groupedBaseScope,
  normalizeWorkspaceState,
} from "../src/model.js";

function relationalWorkspace() {
  return normalizeWorkspaceState({
    workspace: { id: "workspace", name: "Relational", revision: 1 },
    templates: [
      { id: "document", name: "Document", namingConvention: "unique" },
      { id: "receipt", name: "Receipt Document", parentId: "document" },
      { id: "project-document", name: "Project Document", parentId: "document" },
      { id: "freight-document", name: "Freight Document", parentId: "project-document" },
      { id: "empty-document", name: "Empty Document Branch", parentId: "document" },
      { id: "project", name: "Project", namingConvention: "unique" },
      { id: "freight-project", name: "Freight Project", parentId: "project" },
      { id: "entity", name: "Entity", namingConvention: "unique" },
    ],
    fields: [
      { id: "document-date", name: "Document Date", fieldType: "date" },
      { id: "project-link", name: "Project", fieldType: "link", allowedTargetTemplateId: "project" },
      { id: "related-projects", name: "Related Projects", fieldType: "linkList", allowedTargetTemplateId: "project" },
      { id: "receipt-number", name: "Receipt Number", fieldType: "text" },
      { id: "freight-project-link", name: "Freight Project", fieldType: "link", allowedTargetTemplateId: "project" },
    ],
    templateFields: [
      { templateId: "document", fieldId: "document-date", position: 0, originTemplateId: "document" },
      { templateId: "document", fieldId: "project-link", position: 1, originTemplateId: "document" },
      { templateId: "document", fieldId: "related-projects", position: 2, originTemplateId: "document" },
      { templateId: "receipt", fieldId: "receipt-number", position: 0, originTemplateId: "receipt" },
      { templateId: "freight-document", fieldId: "freight-project-link", position: 0, originTemplateId: "freight-document" },
    ],
    instances: [
      { id: "document-old", name: "Root document old", templateId: "document", createdAt: "2026-01-01T10:00:00Z" },
      { id: "document-new", name: "Root document new", templateId: "document", createdAt: "2026-02-01T10:00:00Z" },
      { id: "receipt-new", name: "Receipt new", templateId: "receipt", createdAt: "2026-04-01T10:00:00Z" },
      { id: "receipt-old", name: "Receipt old", templateId: "receipt", createdAt: "2026-03-01T10:00:00Z" },
      { id: "freight-document-one", name: "Freight evidence", templateId: "freight-document", createdAt: "2026-05-01T10:00:00Z" },
      { id: "project-one", name: "Project one", templateId: "project", createdAt: "2026-01-01T10:00:00Z" },
      { id: "freight-project-one", name: "Freight project one", templateId: "freight-project", createdAt: "2026-01-02T10:00:00Z" },
      { id: "entity-one", name: "Entity one", templateId: "entity", createdAt: "2026-01-03T10:00:00Z" },
    ],
    values: [
      { instanceId: "receipt-new", fieldId: "project-link", value: "project-one" },
      { instanceId: "receipt-new", fieldId: "related-projects", value: ["project-one", "freight-project-one"] },
      { instanceId: "freight-document-one", fieldId: "project-link", value: "project-one" },
      { instanceId: "freight-document-one", fieldId: "freight-project-link", value: "project-one" },
    ],
  });
}

test("Bases form a pruned recursive Template tree with exact rows in each node", () => {
  const scope = groupedBaseScope(relationalWorkspace(), "document");
  assert.equal(scope.root.template.id, "document");
  assert.deepEqual(scope.root.instances.map((entry) => entry.id), ["document-new", "document-old"]);
  assert.deepEqual(scope.root.children.map((entry) => entry.template.id), ["project-document", "receipt"]);

  const projectDocuments = scope.root.children.find((entry) => entry.template.id === "project-document");
  assert.deepEqual(projectDocuments.instances, []);
  assert.deepEqual(projectDocuments.children.map((entry) => entry.template.id), ["freight-document"]);
  assert.deepEqual(projectDocuments.children[0].instances.map((entry) => entry.id), ["freight-document-one"]);

  const receipts = scope.root.children.find((entry) => entry.template.id === "receipt");
  assert.deepEqual(receipts.instances.map((entry) => entry.id), ["receipt-new", "receipt-old"]);
  assert.equal(scope.root.children.some((entry) => entry.template.id === "empty-document"), false);
});

test("Base columns are only the selected Template's complete effective contract", () => {
  const state = relationalWorkspace();
  assert.deepEqual(groupedBaseScope(state, "document").fields.map((entry) => entry.id), [
    "document-date",
    "project-link",
    "related-projects",
  ]);
  assert.deepEqual(groupedBaseScope(state, "receipt").fields.map((entry) => entry.id), [
    "document-date",
    "project-link",
    "related-projects",
    "receipt-number",
  ]);
});

test("Link constraints admit the target Template and all descendants only", () => {
  const state = relationalWorkspace();
  assert.equal(fieldAllowsInstance(state, "project-link", "project-one"), true);
  assert.equal(fieldAllowsInstance(state, "project-link", "freight-project-one"), true);
  assert.equal(fieldAllowsInstance(state, "project-link", "entity-one"), false);
  assert.deepEqual(eligibleLinkTargets(state, "project-link").map((entry) => entry.id), [
    "freight-project-one",
    "project-one",
  ]);
});

test("Embedded Bases split actual inbound links by exact source Template and deduplicate rows", () => {
  const state = relationalWorkspace();
  state.values.push({ instanceId: "receipt-old", fieldId: "project-link", value: "project-one" });
  state.values.push({ instanceId: "entity-one", fieldId: "project-link", value: "project-one" });
  const scopes = embeddedBaseScopes(state, "project-one");
  assert.equal(scopes.length, 2);
  assert.equal(scopes.some((entry) => entry.root.template.id === "entity"), false, "Stale values outside the source contract must not create a Base.");

  const receiptScope = scopes.find((entry) => entry.root.template.id === "receipt");
  assert.ok(receiptScope);
  assert.deepEqual(receiptScope.fieldIds.sort(), ["project-link", "related-projects"]);
  assert.deepEqual(receiptScope.instances.map((entry) => entry.id), ["receipt-new", "receipt-old"]);
  assert.deepEqual(receiptScope.root.children, []);
  assert.deepEqual(receiptScope.fields.map((entry) => entry.id), [
    "document-date",
    "project-link",
    "related-projects",
    "receipt-number",
  ]);
  assert.deepEqual(
    [...receiptScope.relationshipFieldIdsByInstance.get("receipt-new")].sort(),
    ["project-link", "related-projects"],
  );
  assert.deepEqual(receiptScope.relationshipFieldIdsByInstance.get("receipt-old"), ["project-link"]);

  const freightScope = scopes.find((entry) => entry.root.template.id === "freight-document");
  assert.ok(freightScope);
  assert.deepEqual(freightScope.instances.map((entry) => entry.id), ["freight-document-one"]);
  assert.deepEqual(freightScope.root.children, []);
  assert.deepEqual(freightScope.fieldIds.sort(), ["freight-project-link", "project-link"]);
  assert.deepEqual(
    [...freightScope.relationshipFieldIdsByInstance.get("freight-document-one")].sort(),
    ["freight-project-link", "project-link"],
  );
  assert.equal(scopes.flatMap((entry) => entry.instances).filter((entry) => entry.id === "freight-document-one").length, 1);
  assert.deepEqual(embeddedBaseScopes(relationalWorkspace(), "entity-one"), []);
});

test("the browser repository requires and enforces a target Template for Link Fields", () => {
  let state = emptyWorkspaceState();
  state = applyLocalOperation(state, { kind: "createTemplate", id: "source", name: "Source", namingConvention: "unique" });
  state = applyLocalOperation(state, { kind: "createTemplate", id: "target", name: "Target", namingConvention: "unique" });
  state = applyLocalOperation(state, { kind: "createTemplate", id: "target-child", name: "Target child", parentTemplateId: "target" });
  state = applyLocalOperation(state, { kind: "createTemplate", id: "other", name: "Other", namingConvention: "unique" });

  assert.throws(
    () => applyLocalOperation(state, { kind: "createField", name: "Invalid link", fieldType: "link", templateId: "source" }),
    /allowed target Template/i,
  );

  state = applyLocalOperation(state, {
    kind: "createField",
    id: "link-field",
    name: "Target link",
    fieldType: "link",
    allowedTargetTemplateId: "target",
    templateId: "source",
  });
  state = applyLocalOperation(state, { kind: "createInstance", id: "source-one", name: "Source one", templateId: "source" });
  state = applyLocalOperation(state, { kind: "createInstance", id: "target-child-one", name: "Target child one", templateId: "target-child" });
  state = applyLocalOperation(state, { kind: "createInstance", id: "other-one", name: "Other one", templateId: "other" });
  state = applyLocalOperation(state, { kind: "setInstanceValue", instanceId: "source-one", fieldId: "link-field", value: "target-child-one" });

  assert.throws(
    () => applyLocalOperation(state, { kind: "setInstanceValue", instanceId: "source-one", fieldId: "link-field", value: "other-one" }),
    /allowed target Template/i,
  );
});

test("a Field introduction can move through the hierarchy only when populated values stay governed", () => {
  let state = emptyWorkspaceState();
  state = applyLocalOperation(state, { kind: "createTemplate", id: "root", name: "Root", namingConvention: "unique" });
  state = applyLocalOperation(state, { kind: "createTemplate", id: "child", name: "Child", parentTemplateId: "root" });
  state = applyLocalOperation(state, { kind: "createTemplate", id: "sibling", name: "Sibling", parentTemplateId: "root" });
  state = applyLocalOperation(state, { kind: "createField", id: "movable", name: "Movable", fieldType: "text", templateId: "root" });
  state = applyLocalOperation(state, { kind: "createInstance", id: "child-value", name: "Child value", templateId: "child" });
  state = applyLocalOperation(state, { kind: "setInstanceValue", instanceId: "child-value", fieldId: "movable", value: "Preserve me" });

  state = applyLocalOperation(state, {
    kind: "moveFieldIntroduction",
    fieldId: "movable",
    fromTemplateId: "root",
    toTemplateId: "child",
  });
  assert.deepEqual(state.templateFields.filter((entry) => entry.fieldId === "movable").map((entry) => entry.templateId), ["child"]);
  assert.equal(state.values.find((entry) => entry.fieldId === "movable").value, "Preserve me");

  assert.throws(
    () => applyLocalOperation(state, {
      kind: "moveFieldIntroduction",
      fieldId: "movable",
      fromTemplateId: "child",
      toTemplateId: "sibling",
    }),
    /strand 1 populated Field value/i,
  );

  state = applyLocalOperation(state, {
    kind: "moveFieldIntroduction",
    fieldId: "movable",
    fromTemplateId: "child",
    toTemplateId: "root",
  });
  assert.deepEqual(state.templateFields.filter((entry) => entry.fieldId === "movable").map((entry) => entry.templateId), ["root"]);
  assert.equal(state.values.find((entry) => entry.fieldId === "movable").value, "Preserve me");
});

test("Instance completion follows every effective Field value and reverses when the contract becomes incomplete", () => {
  let state = emptyWorkspaceState();
  state = applyLocalOperation(state, { kind: "createTemplate", id: "root", name: "Root", namingConvention: "unique" });
  state = applyLocalOperation(state, { kind: "createField", id: "text", name: "Text", fieldType: "text", templateId: "root" });
  state = applyLocalOperation(state, { kind: "createField", id: "check", name: "Check", fieldType: "checkbox", templateId: "root" });
  state = applyLocalOperation(state, { kind: "createInstance", id: "record", name: "Record", templateId: "root" });
  assert.equal(state.instances[0].completed, false);

  state = applyLocalOperation(state, { kind: "setInstanceValue", instanceId: "record", fieldId: "text", value: "Filled" });
  assert.equal(state.instances[0].completed, false);
  state = applyLocalOperation(state, { kind: "setInstanceValue", instanceId: "record", fieldId: "check", value: false });
  assert.equal(state.instances[0].completed, true, "false is a populated checkbox value");

  state = applyLocalOperation(state, { kind: "clearInstanceValue", instanceId: "record", fieldId: "text" });
  assert.equal(state.instances[0].completed, false);
  state = applyLocalOperation(state, { kind: "setInstanceValue", instanceId: "record", fieldId: "text", value: "Filled again" });
  assert.equal(state.instances[0].completed, true);

  state = applyLocalOperation(state, { kind: "createField", id: "new-field", name: "New Field", fieldType: "number", templateId: "root" });
  assert.equal(state.instances[0].completed, false, "a newly introduced blank Field reopens the Instance");
  state = applyLocalOperation(state, { kind: "setInstanceValue", instanceId: "record", fieldId: "new-field", value: 0 });
  assert.equal(state.instances[0].completed, true, "zero is a populated numeric value");
});

test("an Instance with an empty effective Field contract is complete", () => {
  let state = emptyWorkspaceState();
  state = applyLocalOperation(state, { kind: "createTemplate", id: "empty", name: "Empty", namingConvention: "unique" });
  state = applyLocalOperation(state, { kind: "createInstance", id: "record", name: "Record", templateId: "empty" });
  assert.equal(state.instances[0].completed, true);
});

test("managed attachment records normalize without becoming shareable source objects", () => {
  const state = normalizeWorkspaceState({
    workspace: { id: "workspace", name: "Files", revision: 3 },
    attachments: [{
      id: "attachment-one",
      instanceId: "instance-one",
      originalName: "evidence.pdf",
      mimeType: "application/pdf",
      sizeBytes: 2048,
      checksumSha256: "abc123",
      ordinal: 2,
      status: "archived",
      createdAt: "2026-08-21T12:00:00Z",
    }],
  });
  assert.deepEqual(state.attachments[0], {
    id: "attachment-one",
    instanceId: "instance-one",
    originalName: "evidence.pdf",
    mimeType: "application/pdf",
    sizeBytes: 2048,
    checksumSha256: "abc123",
    ordinal: 2,
    status: "archived",
    createdAt: "2026-08-21T12:00:00Z",
    updatedAt: "",
  });
  assert.deepEqual(state.sources, []);
});
