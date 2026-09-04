import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import {
  compareFieldsByCreation,
  normalizeWorkspaceState,
} from "../src/model.js";

test("Field Registry ordering is newest-first with a stable Field ID tie-breaker", () => {
  const fields = [
    { id: "field-same-z", name: "Same Z", createdAt: "2026-08-20T12:00:00Z" },
    { id: "field-old", name: "Old", createdAt: "2026-01-01T12:00:00Z" },
    { id: "field-unknown", name: "Unknown", createdAt: "" },
    { id: "field-new", name: "New", createdAt: "2026-08-21T12:00:00Z" },
    { id: "field-same-a", name: "Same A", createdAt: "2026-08-20T12:00:00Z" },
  ];

  assert.deepEqual(
    [...fields].sort(compareFieldsByCreation).map((field) => field.id),
    ["field-new", "field-same-a", "field-same-z", "field-old", "field-unknown"],
  );
});

test("Field creation timestamps survive native and legacy state normalization without synthesis", () => {
  const state = normalizeWorkspaceState({
    fields: [
      { id: "field-native", name: "Native", fieldType: "text", createdAt: "2026-08-21 10:30:00" },
      { id: "field-legacy", name: "Legacy", field_type: "text", created_at: "2026-08-20T09:00:00Z" },
      { id: "field-undated", name: "Undated", fieldType: "text" },
    ],
  });

  assert.equal(state.fields.find((field) => field.id === "field-native").createdAt, "2026-08-21 10:30:00");
  assert.equal(state.fields.find((field) => field.id === "field-legacy").createdAt, "2026-08-20T09:00:00Z");
  assert.equal(state.fields.find((field) => field.id === "field-undated").createdAt, "");
});

test("Field Registry renders from the shared creation-order comparator without mutating workspace state", async () => {
  const application = await readFile(new URL("../src/app.js", import.meta.url), "utf8");

  assert.match(application, /const orderedFields = \[\.\.\.state\.fields\]\.sort\(compareFieldsByCreation\)/);
  assert.match(application, /orderedFields\.map\(\(field\) =>/);
});
