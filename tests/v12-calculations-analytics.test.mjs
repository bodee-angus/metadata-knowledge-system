import assert from "node:assert/strict";
import test from "node:test";
import {
  FUNCTION_RESULT_TYPE_METADATA,
  evaluateAnalysis,
  evaluateFunctionFields,
  formatFunctionValue,
  formulaDependencies,
} from "../src/calculations.js";
import {
  WorkspaceError,
  applyLocalOperation,
  emptyWorkspaceState,
  fieldUsage,
  instanceCalculationError,
  instanceValue,
  normalizeWorkspaceState,
  objectByKind,
  searchWorkspace,
} from "../src/model.js";
import { OBJECT_KINDS, owningWorkspace, parseRouteHash, routeExists, routeHash, titleForRoute } from "../src/navigation.js";

const field = (fieldId) => ({ kind: "field", fieldId });
const literal = (value) => ({ kind: "literal", value });
const call = (name, ...args) => ({ kind: "call", name, args });
const formula = (expression) => ({ version: 1, expression });

function calculatedWorkspace() {
  let state = emptyWorkspaceState();
  state = applyLocalOperation(state, { kind: "createTemplate", id: "template-session", name: "Session" });
  state = applyLocalOperation(state, { kind: "createField", id: "field-start", name: "Start", type: "datetime", templateId: "template-session" });
  state = applyLocalOperation(state, { kind: "createField", id: "field-end", name: "End", type: "datetime", templateId: "template-session" });
  state = applyLocalOperation(state, {
    kind: "createFunctionField",
    id: "field-duration",
    name: "Duration",
    resultType: "duration",
    formula: formula(call("duration_between", field("field-start"), field("field-end"))),
    templateId: "template-session",
  });
  state = applyLocalOperation(state, { kind: "createInstance", id: "instance-session", name: "Morning", templateId: "template-session" });
  return state;
}

test("Function Fields use stable Field IDs, calculate read-only values, and govern completion", () => {
  let state = calculatedWorkspace();
  assert.equal(state.instances[0].completed, false);
  assert.match(instanceCalculationError(state, "instance-session", "field-duration"), /blank/i);

  state = applyLocalOperation(state, { kind: "setInstanceValue", instanceId: "instance-session", fieldId: "field-start", value: "2026-08-24T08:00:00" });
  state = applyLocalOperation(state, { kind: "setInstanceValue", instanceId: "instance-session", fieldId: "field-end", value: "2026-08-24T09:30:00" });
  assert.equal(instanceValue(state, "instance-session", "field-duration"), 5_400_000);
  assert.equal(state.instances[0].completed, true);
  assert.deepEqual(formulaDependencies(state.fields.find((entry) => entry.id === "field-duration").formula), ["field-start", "field-end"]);

  state = applyLocalOperation(state, { kind: "updateField", fieldId: "field-start", name: "Begins" });
  assert.equal(instanceValue(state, "instance-session", "field-duration"), 5_400_000);
  assert.throws(
    () => applyLocalOperation(state, { kind: "setInstanceValue", instanceId: "instance-session", fieldId: "field-duration", value: 1 }),
    /calculated and cannot be edited/i,
  );
});

test("Function Field cycles and contract-breaking dependency edits are rejected", () => {
  let state = calculatedWorkspace();
  assert.throws(
    () => applyLocalOperation(state, { kind: "removeTemplateField", templateId: "template-session", fieldId: "field-start" }),
    /outside this Template contract/i,
  );

  state = emptyWorkspaceState();
  state = applyLocalOperation(state, { kind: "createTemplate", id: "t", name: "Numbers" });
  state = applyLocalOperation(state, { kind: "createField", id: "input", name: "Input", type: "number", templateId: "t" });
  state = applyLocalOperation(state, {
    kind: "createFunctionField",
    id: "one",
    name: "One",
    resultType: "number",
    formula: formula(call("add", field("input"), literal(1))),
    templateId: "t",
  });
  state = applyLocalOperation(state, {
    kind: "createFunctionField",
    id: "two",
    name: "Two",
    resultType: "number",
    formula: formula(call("multiply", field("one"), literal(2))),
    templateId: "t",
  });
  assert.throws(() => applyLocalOperation(state, {
    kind: "updateFunctionField", fieldId: "one", resultType: "number", formula: formula(call("add", field("two"), literal(1))),
  }), /cycle/i);
});

test("the calculation engine implements the supported typed formula calls", () => {
  const fields = [
    { id: "a", type: "number" }, { id: "b", type: "number" },
    { id: "words", type: "textList" }, { id: "start", type: "datetime" }, { id: "end", type: "datetime" },
  ];
  const values = [
    { instanceId: "i", fieldId: "a", value: 8 }, { instanceId: "i", fieldId: "b", value: 2 },
    { instanceId: "i", fieldId: "words", value: ["Clade", "Metadata"] },
    { instanceId: "i", fieldId: "start", value: "2026-08-24T08:00:00" },
    { instanceId: "i", fieldId: "end", value: "2026-08-24T09:00:00" },
  ];
  const cases = [
    ["add", call("add", field("a"), field("b")), "number", 10],
    ["subtract", call("subtract", field("a"), field("b")), "number", 6],
    ["multiply", call("multiply", field("a"), field("b")), "number", 16],
    ["divide", call("divide", field("a"), field("b")), "number", 4],
    ["average", call("average", field("a"), field("b")), "number", 5],
    ["min", call("min", field("a"), field("b")), "number", 2],
    ["max", call("max", field("a"), field("b")), "number", 8],
    ["concat", call("concat", literal("A"), literal("B")), "text", "AB"],
    ["count", call("count", field("words")), "number", 2],
    ["duration_between", call("duration_between", field("start"), field("end")), "duration", 3_600_000],
    ["date_add", call("date_add", field("start"), literal(2), literal("hours")), "datetime", "2026-08-24T10:00:00"],
    ["equals", call("equals", field("a"), literal(8)), "checkbox", true],
    ["greater_than", call("greater_than", field("a"), field("b")), "checkbox", true],
    ["less_than", call("less_than", field("b"), field("a")), "checkbox", true],
  ];
  for (const [id, expression, resultType, expected] of cases) {
    const functionField = { id: `fn-${id}`, type: "function", resultType, formula: formula(expression) };
    const state = {
      templates: [{ id: "t", parentId: "" }],
      fields: [...fields, functionField],
      templateFields: [...fields, functionField].map((entry, position) => ({ templateId: "t", fieldId: entry.id, position })),
      instances: [{ id: "i", templateId: "t" }],
      values,
    };
    const derived = evaluateFunctionFields(state).values.find((entry) => entry.fieldId === functionField.id);
    assert.equal(derived.error, undefined, id);
    assert.equal(derived.value, expected, id);
  }
});

test("Temporal Fields are authoritative date-time inputs for Functions and Analytics", () => {
  const state = {
    templates: [{ id: "trip", parentId: "" }],
    fields: [
      { id: "start", type: "temporal" },
      { id: "end", type: "temporal" },
      { id: "duration", type: "function", resultType: "duration", formula: formula(call("duration_between", field("start"), field("end"))) },
    ],
    templateFields: ["start", "end", "duration"].map((fieldId, position) => ({ templateId: "trip", fieldId, position })),
    instances: [{ id: "movement", templateId: "trip", name: "Movement" }],
    values: [
      { instanceId: "movement", fieldId: "start", value: { value: "2026-08-25T08:00", precision: "datetime" } },
      { instanceId: "movement", fieldId: "end", value: { value: "2026-08-25T09:30", precision: "datetime" } },
    ],
  };
  const derived = evaluateFunctionFields(state).values.find((entry) => entry.fieldId === "duration");
  assert.equal(derived.error, undefined);
  assert.equal(derived.value, 5_400_000);

  const analysis = {
    id: "by-day",
    name: "Movements by day",
    sourceTemplateId: "trip",
    definition: {
      version: 1,
      filters: [],
      groupBy: { kind: "field", fieldId: "start", dateBucket: "day" },
      measures: [{ id: "count", label: "Count", operation: "count", fieldId: "" }],
      visualization: { type: "bar", measureId: "count" },
    },
  };
  assert.deepEqual(evaluateAnalysis(state, analysis).groups.map((group) => [group.key, group.count]), [["2026-08-25", 1]]);
});

test("Duration results remain milliseconds and carry human-readable display metadata", () => {
  assert.deepEqual(FUNCTION_RESULT_TYPE_METADATA.duration, {
    label: "Duration", storageType: "number", displayFormat: "duration", unit: "milliseconds",
  });
  assert.equal(formatFunctionValue(5_400_000, "duration"), "1h 30m");
  const state = calculatedWorkspace();
  const record = state.values.find((entry) => entry.fieldId === "field-duration");
  assert.equal(record.unit, "milliseconds");
  assert.equal(record.displayFormat, "duration");
});

test("saved Analyses aggregate descendants, calculated values, and stable Field IDs", () => {
  let state = emptyWorkspaceState();
  state = applyLocalOperation(state, { kind: "createTemplate", id: "template-work", name: "Work" });
  state = applyLocalOperation(state, { kind: "createTemplate", id: "template-trip", name: "Trip", parentTemplateId: "template-work" });
  state = applyLocalOperation(state, { kind: "createField", id: "field-team", name: "Team", type: "text", templateId: "template-work" });
  state = applyLocalOperation(state, { kind: "createField", id: "field-miles", name: "Miles", type: "number", templateId: "template-work" });
  for (const [id, name, templateId, team, miles] of [
    ["instance-a", "A", "template-work", "North", 10],
    ["instance-b", "B", "template-trip", "North", 30],
    ["instance-c", "C", "template-trip", "South", 20],
  ]) {
    state = applyLocalOperation(state, { kind: "createInstance", id, name, templateId });
    state = applyLocalOperation(state, { kind: "setInstanceValue", instanceId: id, fieldId: "field-team", value: team });
    state = applyLocalOperation(state, { kind: "setInstanceValue", instanceId: id, fieldId: "field-miles", value: miles });
  }
  state = applyLocalOperation(state, {
    kind: "createAnalysis",
    id: "analysis-distance",
    name: "Distance by Team",
    description: "Mileage across every kind of Work.",
    sourceTemplateId: "template-work",
    configuration: {
      version: 1,
      filters: [],
      groupBy: { kind: "field", fieldId: "field-team" },
      measures: [
        { id: "miles", label: "Miles", operation: "sum", fieldId: "field-miles" },
        { id: "records", label: "Records", operation: "count" },
      ],
      visualization: { type: "bar", measureId: "miles" },
    },
  });
  const result = evaluateAnalysis(state, state.analyses[0]);
  assert.equal(result.scopedCount, 3);
  assert.deepEqual(result.groups.map((group) => [group.label, group.measures.miles, group.measures.records]), [
    ["North", 40, 2], ["South", 20, 1],
  ]);
  assert.equal(result.totals.miles, 60);
  assert.equal(objectByKind(state, "analysis", "analysis-distance").name, "Distance by Team");
  assert.equal(searchWorkspace(state, "distance")[0].kind, "analysis");
  assert.deepEqual(fieldUsage(state, "field-miles").analyses.map((entry) => entry.id), ["analysis-distance"]);

  const route = parseRouteHash(routeHash(OBJECT_KINDS.ANALYSIS, "analysis-distance"));
  assert.deepEqual(route, { kind: OBJECT_KINDS.ANALYSIS, id: "analysis-distance" });
  assert.equal(routeExists(state, route), true);
  assert.equal(owningWorkspace(route.kind), "analytics");
  assert.equal(titleForRoute(state, route), "Distance by Team");

  assert.throws(() => applyLocalOperation(state, { kind: "deleteField", fieldId: "field-miles" }), WorkspaceError);
  state = applyLocalOperation(state, { kind: "updateAnalysis", analysisId: "analysis-distance", name: "Team Mileage" });
  assert.equal(state.analyses[0].name, "Team Mileage");
  assert.equal(evaluateAnalysis(state, state.analyses[0]).totals.miles, 60);
  state = applyLocalOperation(state, { kind: "deleteAnalysis", analysisId: "analysis-distance" });
  assert.equal(state.analyses.length, 0);
});

test("repository Analysis configuration and Function result field names normalize compatibly", () => {
  const state = normalizeWorkspaceState({
    templates: [{ id: "t", name: "Template" }],
    fields: [{ id: "f", name: "Function", fieldType: "function", functionResultType: "duration", formula: formula(literal(1)) }],
    templateFields: [{ templateId: "t", fieldId: "f" }],
    instances: [],
    analyses: [{ id: "a", name: "Analysis", sourceTemplateId: "t", configuration: { version: 1, measures: [{ operation: "count" }] } }],
  });
  assert.equal(state.fields[0].resultType, "duration");
  assert.equal(state.analyses[0].definition.measures[0].operation, "count");
});
