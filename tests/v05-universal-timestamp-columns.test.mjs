import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import { compareInstancesByCreation } from "../src/model.js";

const application = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");

function functionSource(name, nextName) {
  const start = application.indexOf(`function ${name}(`);
  const end = application.indexOf(`\nfunction ${nextName}(`, start + 1);
  assert.notEqual(start, -1, `${name} should exist`);
  assert.notEqual(end, -1, `${nextName} should follow ${name}`);
  return application.slice(start, end);
}

test("Created and Edited are one pair of universal system columns", () => {
  const headers = functionSource("systemTimeHeaders", "systemTimeCells");
  const cells = functionSource("systemTimeCells", "normalizeAccent");

  assert.match(headers, />Created<\/th><th class="system-time-column">Edited<\/th>/);
  assert.match(cells, /formatTime\(record\?\.createdAt\)/);
  assert.match(cells, /formatTime\(record\?\.updatedAt\)/);
  assert.doesNotMatch(cells, /updatedAt\s*\|\|\s*record\?\.createdAt/, "an absent edit timestamp stays explicitly unrecorded");
});

test("Field Registry rows expose both timestamps without changing creation ordering", () => {
  const fields = functionSource("renderFields", "renderFieldDetail");

  assert.match(fields, /\[\.\.\.state\.fields\]\.sort\(compareFieldsByCreation\)/);
  assert.match(fields, /systemTimeCells\(field\)/);
  assert.match(fields, /systemTimeHeaders\(\)/);
});

test("global, dedicated, and embedded Bases share timestamp columns", () => {
  const globalRow = functionSource("globalInstanceRow", "globalInstanceRows");
  const globalTable = functionSource("globalInstancesTable", "renderInstances");
  const baseRow = functionSource("baseInstanceRow", "groupedBaseRows");
  const baseTable = functionSource("groupedBaseTable", "renderEmbeddedBases");
  const embedded = functionSource("renderEmbeddedBases", "renderValue");

  assert.match(globalRow, /systemTimeCells\(instance\)/);
  assert.match(globalTable, /systemTimeHeaders\(\)/);
  assert.match(baseRow, /systemTimeCells\(instance\)/);
  assert.match(baseTable, /systemTimeHeaders\(\)/);
  assert.match(embedded, /groupedBaseTable\(scope, \{ compact: true \}\)/);
});

test("an edit timestamp never changes Created-newest-first Base ordering", () => {
  const createdLater = {
    id: "created-later",
    createdAt: "2026-08-21T10:00:00Z",
    updatedAt: "2026-08-21T10:00:00Z",
  };
  const editedLater = {
    id: "edited-later",
    createdAt: "2026-08-20T10:00:00Z",
    updatedAt: "2026-08-22T10:00:00Z",
  };

  assert.deepEqual(
    [editedLater, createdLater].sort(compareInstancesByCreation).map((instance) => instance.id),
    ["created-later", "edited-later"],
  );
});
