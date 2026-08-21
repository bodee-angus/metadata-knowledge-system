import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  groupedWorkspaceInstances,
  normalizeWorkspaceState,
} from "../src/model.js";

function workspaceWithSeveralBranches() {
  return normalizeWorkspaceState({
    workspace: { id: "workspace", name: "Grouped Instances", revision: 1 },
    templates: [
      { id: "document", name: "Document", namingConvention: "unique" },
      { id: "project-document", name: "Project Document", parentId: "document" },
      { id: "freight-document", name: "Freight Document", parentId: "project-document" },
      { id: "empty-document", name: "Empty Document", parentId: "document" },
      { id: "entity", name: "Entity", namingConvention: "unique" },
      { id: "empty-root", name: "Unused", namingConvention: "unique" },
    ],
    instances: [
      { id: "document-b", name: "Document B", templateId: "document", createdAt: "2026-04-01T08:00:00Z" },
      { id: "document-a", name: "Document A", templateId: "document", createdAt: "2026-04-01T08:00:00Z" },
      { id: "freight-new", name: "Freight new", templateId: "freight-document", createdAt: "2026-06-01T08:00:00Z" },
      { id: "freight-old", name: "Freight old", templateId: "freight-document", createdAt: "2026-05-01T08:00:00Z" },
      { id: "entity-one", name: "Entity one", templateId: "entity", createdAt: "2026-03-01T08:00:00Z" },
    ],
  });
}

test("the workspace Instance index is a pruned recursive forest with exact-Template rows", () => {
  const groups = groupedWorkspaceInstances(workspaceWithSeveralBranches());

  assert.deepEqual(groups.map((node) => node.template.id), ["document", "entity"]);
  assert.deepEqual(groups[0].instances.map((instance) => instance.id), ["document-a", "document-b"], "equal creation times use stable ID order");
  assert.deepEqual(groups[0].children.map((node) => node.template.id), ["project-document"]);
  assert.deepEqual(groups[0].children[0].instances, [], "a populated descendant retains its empty ancestor group");
  assert.deepEqual(groups[0].children[0].children.map((node) => node.template.id), ["freight-document"]);
  assert.deepEqual(groups[0].children[0].children[0].instances.map((instance) => instance.id), ["freight-new", "freight-old"]);
  assert.equal(groups[0].children.some((node) => node.template.id === "empty-document"), false);
  assert.equal(groups.some((node) => node.template.id === "empty-root"), false);
});

test("the global Instances page uses Base grouping with universal clickable identity columns", () => {
  const application = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  const renderStart = application.indexOf("function renderInstances()");
  const renderEnd = application.indexOf("\nfunction ", renderStart + 10);
  const renderInstances = application.slice(renderStart, renderEnd);
  const rowsStart = application.indexOf("function globalInstanceRows(");
  const rowsEnd = application.indexOf("\nfunction globalInstancesTable", rowsStart);
  const globalRows = application.slice(rowsStart, rowsEnd);
  const tableStart = application.indexOf("function globalInstancesTable(");
  const tableEnd = application.indexOf("\nfunction renderInstances", tableStart);
  const globalTable = application.slice(tableStart, tableEnd);

  assert.match(renderInstances, /groupedWorkspaceInstances\(state\)/);
  assert.match(renderInstances, /globalInstancesTable\(groups\)/);
  assert.match(globalRows, /semanticName\("template", node\.template, \{ editable: false \}\)/);
  assert.match(globalRows, /node\.instances\.map\(\(instance\) => globalInstanceRow\(instance, depth\)\)/);
  assert.match(globalRows, /node\.children\.map\(\(child\) => globalInstanceRows\(child, depth \+ 1\)\)/);
  assert.match(globalTable, />Instance<\/th><th>Exact Template<\/th><th>Completion<\/th>\$\{systemTimeHeaders\(\)\}/);
  assert.match(application, /semanticName\("instance", instance\)/);
  assert.match(application, /semanticName\("template", template\)/);
  assert.match(application, /systemTimeCells\(instance\)/);
  assert.doesNotMatch(renderInstances, /Last changed/);
});
