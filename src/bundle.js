/*
 * Generated browser bundle for Clade.
 * Edit the modules in src/, then run npm run build:preview.
 */
const cloneCalculationValue = (value) => structuredClone(value);
const list = (value) => Array.isArray(value) ? value : [];
const string = (value, fallback = "") => typeof value === "string" ? value : fallback;

const FORMULA_VERSION = 1;

const FUNCTION_RESULT_TYPES = Object.freeze([
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "duration", label: "Duration" },
  { value: "checkbox", label: "Checkbox" },
  { value: "date", label: "Date" },
  { value: "datetime", label: "Date and time" },
]);

const FUNCTION_RESULT_TYPE_METADATA = Object.freeze({
  text: Object.freeze({ label: "Text", storageType: "text", displayFormat: "text", unit: "" }),
  number: Object.freeze({ label: "Number", storageType: "number", displayFormat: "number", unit: "" }),
  duration: Object.freeze({ label: "Duration", storageType: "number", displayFormat: "duration", unit: "milliseconds" }),
  checkbox: Object.freeze({ label: "Checkbox", storageType: "checkbox", displayFormat: "checkbox", unit: "" }),
  date: Object.freeze({ label: "Date", storageType: "date", displayFormat: "date", unit: "" }),
  datetime: Object.freeze({ label: "Date and time", storageType: "datetime", displayFormat: "datetime", unit: "" }),
});

const ANALYSIS_MEASURE_OPERATIONS = Object.freeze([
  { value: "count", label: "Count" },
  { value: "distinct_count", label: "Distinct count" },
  { value: "sum", label: "Sum" },
  { value: "average", label: "Average" },
  { value: "min", label: "Minimum" },
  { value: "max", label: "Maximum" },
  { value: "earliest", label: "Earliest" },
  { value: "latest", label: "Latest" },
]);

class CalculationError extends Error {
  constructor(message, code = "calculation_error") {
    super(message);
    this.name = "CalculationError";
    this.code = code;
  }
}

function isBlankCalculationValue(value) {
  return value === null
    || value === undefined
    || (typeof value === "string" && value.trim() === "")
    || (Array.isArray(value) && value.length === 0);
}

function normalizeFunctionResultType(value, fallback = "number") {
  const normalized = string(value, fallback).replaceAll("_", "").replaceAll("-", "").replaceAll(" ", "").toLowerCase();
  return {
    boolean: "checkbox",
    bool: "checkbox",
    checkbox: "checkbox",
    date: "date",
    datetime: "datetime",
    duration: "duration",
    number: "number",
    text: "text",
  }[normalized] ?? fallback;
}

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const FLOATING_DATETIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?$/;

function authoritativeTemporalValue(value) {
  if (value && typeof value === "object" && !(value instanceof Date) && !Array.isArray(value)) {
    return value.value ?? value.iso ?? "";
  }
  return value;
}

function floatingDisplayDate(match) {
  const [, yearText, monthText, dayText, hourText = "0", minuteText = "0", secondText = "0", fractionText = ""] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  const millisecond = Number(fractionText.padEnd(3, "0").slice(0, 3) || 0);
  const date = new Date(0);
  date.setUTCHours(hour, minute, second, millisecond);
  date.setUTCFullYear(year, month - 1, day);
  if (date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
    || date.getUTCHours() !== hour
    || date.getUTCMinutes() !== minute
    || date.getUTCSeconds() !== second) return null;
  return date;
}

function displayDate(value) {
  value = authoritativeTemporalValue(value);
  if (value instanceof Date) return Number.isFinite(value.valueOf()) ? { date: value, floating: false } : null;
  const source = string(value).trim();
  if (!source) return null;
  const floatingMatch = source.match(DATE_ONLY_PATTERN) ?? source.match(FLOATING_DATETIME_PATTERN);
  if (floatingMatch) {
    const date = floatingDisplayDate(floatingMatch);
    return date ? { date, floating: true } : null;
  }
  const date = new Date(source);
  return Number.isFinite(date.valueOf()) ? { date, floating: false } : null;
}

function formatDisplayDate(value, options, locale) {
  const parsed = displayDate(value);
  if (!parsed) return value === null || value === undefined ? "" : String(value);
  const formatOptions = parsed.floating ? { ...options, timeZone: "UTC" } : options;
  try {
    return new Intl.DateTimeFormat(locale, formatOptions).format(parsed.date);
  } catch {
    try {
      return new Intl.DateTimeFormat(undefined, formatOptions).format(parsed.date);
    } catch {
      return String(value);
    }
  }
}

function formatDateValue(value, locale = undefined) {
  return formatDisplayDate(value, { dateStyle: "medium" }, locale);
}

function formatDateTimeValue(value, locale = undefined) {
  return formatDisplayDate(value, { dateStyle: "medium", timeStyle: "short" }, locale);
}

function formatTemporalValue(value, valueType, locale = undefined) {
  const type = normalizeFunctionResultType(valueType, string(valueType).trim());
  if (type === "date") return formatDateValue(value, locale);
  if (type === "datetime") return formatDateTimeValue(value, locale);
  return value === null || value === undefined ? "" : String(value);
}

function formatFunctionValue(value, resultType) {
  const type = normalizeFunctionResultType(resultType, "number");
  if (isBlankCalculationValue(value)) return "";
  if (["date", "datetime"].includes(type)) return formatTemporalValue(value, type);
  if (type !== "duration") return type === "checkbox" ? (value ? "Yes" : "No") : String(value);
  const number = finiteNumber(value, "duration");
  const sign = number < 0 ? "−" : "";
  let remaining = Math.abs(Math.round(number));
  const units = [
    [86_400_000, "d"],
    [3_600_000, "h"],
    [60_000, "m"],
    [1_000, "s"],
  ];
  const parts = [];
  for (const [size, label] of units) {
    const amount = Math.floor(remaining / size);
    if (amount) parts.push(`${amount}${label}`);
    remaining %= size;
  }
  if (remaining || !parts.length) parts.push(`${remaining}ms`);
  return `${sign}${parts.slice(0, 3).join(" ")}`;
}

function canonicalCallName(value) {
  const normalized = string(value).trim().replace(/([a-z])([A-Z])/g, "$1_$2").replace(/[\s-]+/g, "_").toLowerCase();
  return {
    avg: "average",
    durationbetween: "duration_between",
    dateadd: "date_add",
    eq: "equals",
    equal: "equals",
    greaterthan: "greater_than",
    gt: "greater_than",
    lessthan: "less_than",
    lt: "less_than",
  }[normalized.replaceAll("_", "")] ?? normalized;
}

function normalizeExpression(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const rawKind = string(input.kind ?? input.type).trim().toLowerCase();
  if (rawKind === "field" || input.fieldId !== undefined || input.field_id !== undefined) {
    const fieldId = string(input.fieldId ?? input.field_id ?? input.id).trim();
    return fieldId ? { kind: "field", fieldId } : null;
  }
  if (rawKind === "literal" || Object.hasOwn(input, "value")) {
    return { kind: "literal", value: cloneCalculationValue(input.value ?? null) };
  }
  if (rawKind === "call" || input.name !== undefined || input.function !== undefined || input.operator !== undefined) {
    const name = canonicalCallName(input.name ?? input.function ?? input.operator);
    if (!name) return null;
    const rawArguments = input.args ?? input.arguments ?? input.operands ?? [];
    const args = list(rawArguments).map(normalizeExpression);
    if (args.some((entry) => !entry)) return null;
    return { kind: "call", name, args };
  }
  return null;
}

function normalizeFormula(input) {
  if (!input || typeof input !== "object") return null;
  const expression = normalizeExpression(input.expression ?? input.root ?? input.ast ?? input);
  if (!expression) return null;
  return { version: Number(input.version ?? FORMULA_VERSION), expression };
}

function formulaDependencies(input) {
  const formula = normalizeFormula(input);
  if (!formula) return [];
  const dependencies = [];
  const seen = new Set();
  const visit = (node) => {
    if (node.kind === "field") {
      if (!seen.has(node.fieldId)) dependencies.push(node.fieldId);
      seen.add(node.fieldId);
    }
    if (node.kind === "call") node.args.forEach(visit);
  };
  visit(formula.expression);
  return dependencies;
}

function fieldValueType(field) {
  const type = field?.type === "function"
    ? normalizeFunctionResultType(field.resultType, "number")
    : string(field?.type, "text");
  return type === "temporal" ? "datetime" : type;
}

function literalType(value) {
  if (typeof value === "number") return "number";
  if (typeof value === "boolean") return "checkbox";
  if (typeof value === "string") return "text";
  if (value === null || value === undefined) return "blank";
  return Array.isArray(value) ? "list" : "unknown";
}

function numericType(type) {
  return type === "number" || type === "duration";
}

const CALL_SIGNATURES = Object.freeze({
  add: { min: 2, type: "number" },
  subtract: { min: 2, max: 2, type: "number" },
  multiply: { min: 2, type: "number" },
  divide: { min: 2, max: 2, type: "number" },
  average: { min: 2, type: "number" },
  min: { min: 2, type: "number" },
  max: { min: 2, type: "number" },
  concat: { min: 2, type: "text" },
  count: { min: 1, max: 1, type: "number" },
  duration_between: { min: 2, max: 2, type: "duration" },
  date_add: { min: 3, max: 3, type: "temporal" },
  equals: { min: 2, max: 2, type: "checkbox" },
  greater_than: { min: 2, max: 2, type: "checkbox" },
  less_than: { min: 2, max: 2, type: "checkbox" },
  if: { min: 3, max: 3, type: "conditional" },
  round: { min: 1, max: 2, type: "number" },
  and: { min: 2, type: "checkbox" },
  or: { min: 2, type: "checkbox" },
  not: { min: 1, max: 1, type: "checkbox" },
});

function inferExpressionType(node, fieldsById, errors) {
  if (node.kind === "literal") return literalType(node.value);
  if (node.kind === "field") {
    const field = fieldsById.get(node.fieldId);
    if (!field) {
      errors.push(`Formula dependency ${node.fieldId} does not exist.`);
      return "unknown";
    }
    return fieldValueType(field);
  }
  const signature = CALL_SIGNATURES[node.name];
  if (!signature) {
    errors.push(`Formula function ${node.name} is not supported.`);
    return "unknown";
  }
  if (node.args.length < signature.min || (signature.max !== undefined && node.args.length > signature.max)) {
    errors.push(`Formula function ${node.name} has the wrong number of arguments.`);
  }
  const argumentTypes = node.args.map((argument) => inferExpressionType(argument, fieldsById, errors));
  if (["add", "subtract", "multiply", "divide", "average", "min", "max", "round"].includes(node.name)) {
    if (argumentTypes.some((type) => type !== "number" && type !== "blank")) {
      errors.push(`Formula function ${node.name} accepts only Number values.`);
    }
  }
  if (node.name === "count" && !["list", "linkList", "textList", "numberList"].includes(argumentTypes[0])) {
    errors.push("count requires a List Field.");
  }
  if (node.name === "duration_between" && argumentTypes.some((type) => !["date", "datetime"].includes(type))) {
    errors.push("duration_between requires Date or Date and time Fields.");
  }
  if (node.name === "date_add") {
    if (!["date", "datetime"].includes(argumentTypes[0])) errors.push("date_add requires a Date or Date and time first argument.");
    if (argumentTypes[1] !== "number") errors.push("date_add requires a Number amount second argument.");
    if (argumentTypes[2] !== "text") errors.push("date_add requires a text time unit third argument.");
    return "datetime";
  }
  if (["equals", "greater_than", "less_than"].includes(node.name) && argumentTypes.length === 2 && argumentTypes[0] !== argumentTypes[1]) {
    errors.push(`${node.name} requires two values of the same type.`);
  }
  if (node.name === "if") {
    if (argumentTypes[0] !== "checkbox") errors.push("if requires a Checkbox condition.");
    return argumentTypes[1] === argumentTypes[2] ? argumentTypes[1] : "unknown";
  }
  if (["and", "or", "not"].includes(node.name) && argumentTypes.some((type) => type !== "checkbox")) {
    errors.push(`${node.name} requires Checkbox values.`);
  }
  return signature.type;
}

function validateFormula(input, fields = [], resultType = "number", functionFieldId = "") {
  const formula = normalizeFormula(input);
  const errors = [];
  if (!formula) return { valid: false, errors: ["A valid formula is required."], dependencies: [], inferredType: "unknown", formula: null };
  if (formula.version !== FORMULA_VERSION) errors.push(`Formula version ${formula.version} is not supported.`);
  const dependencies = formulaDependencies(formula);
  if (functionFieldId && dependencies.includes(functionFieldId)) errors.push("A Function Field cannot directly reference itself.");
  const inferredType = inferExpressionType(formula.expression, new Map(fields.map((field) => [field.id, field])), errors);
  const expected = normalizeFunctionResultType(resultType, "number");
  const compatible = inferredType === expected || (expected === "date" && inferredType === "datetime");
  if (!compatible && !["unknown", "blank"].includes(inferredType)) {
    errors.push(`The formula returns ${inferredType}, but this Function Field returns ${expected}.`);
  }
  return { valid: errors.length === 0, errors, dependencies, inferredType, formula };
}

function temporalMilliseconds(value) {
  value = authoritativeTemporalValue(value);
  if (value instanceof Date && Number.isFinite(value.valueOf())) return value.valueOf();
  const source = string(value).trim();
  if (!source) throw new CalculationError("A date input is blank.", "blank_dependency");
  let timestamp;
  if (/^\d{4}-\d{2}-\d{2}$/.test(source)) timestamp = Date.parse(`${source}T00:00:00.000Z`);
  else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(source)) timestamp = Date.parse(`${source}Z`);
  else timestamp = Date.parse(source);
  if (!Number.isFinite(timestamp)) throw new CalculationError(`“${source}” is not a valid date or date and time.`, "invalid_date");
  return timestamp;
}

function finiteNumber(value, label = "value") {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) throw new CalculationError(`The ${label} is not a finite number.`, "invalid_number");
  return number;
}

function flattenValues(values) {
  return values.flatMap((value) => Array.isArray(value) ? value : [value]);
}

function formulaText(value) {
  if (Array.isArray(value)) return value.map(formulaText).join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (value && typeof value === "object") return JSON.stringify(value);
  return value === null || value === undefined ? "" : String(value);
}

function evaluateCall(name, args) {
  if (name !== "count" && args.some(isBlankCalculationValue)) {
    throw new CalculationError("A required formula input is blank.", "blank_dependency");
  }
  if (name === "add") return args.reduce((total, value) => total + finiteNumber(value), 0);
  if (name === "subtract") return finiteNumber(args[0]) - finiteNumber(args[1]);
  if (name === "multiply") return args.reduce((total, value) => total * finiteNumber(value), 1);
  if (name === "divide") {
    const divisor = finiteNumber(args[1], "divisor");
    if (divisor === 0) throw new CalculationError("A formula cannot divide by zero.", "division_by_zero");
    return finiteNumber(args[0]) / divisor;
  }
  if (["average", "min", "max"].includes(name)) {
    const numbers = flattenValues(args).filter((value) => !isBlankCalculationValue(value)).map((value) => finiteNumber(value));
    if (!numbers.length) throw new CalculationError(`The ${name} function has no populated values.`, "blank_dependency");
    if (name === "average") return numbers.reduce((total, value) => total + value, 0) / numbers.length;
    return name === "min" ? Math.min(...numbers) : Math.max(...numbers);
  }
  if (name === "concat") return args.map(formulaText).join("");
  if (name === "count") return Array.isArray(args[0]) ? args[0].length : isBlankCalculationValue(args[0]) ? 0 : 1;
  if (name === "duration_between") return temporalMilliseconds(args[1]) - temporalMilliseconds(args[0]);
  if (name === "date_add") {
    const source = authoritativeTemporalValue(args[0]);
    const units = {
      millisecond: 1, milliseconds: 1,
      second: 1_000, seconds: 1_000,
      minute: 60_000, minutes: 60_000,
      hour: 3_600_000, hours: 3_600_000,
      day: 86_400_000, days: 86_400_000,
      week: 604_800_000, weeks: 604_800_000,
    };
    const unit = args.length < 3 ? 1 : units[string(args[2]).toLowerCase()];
    if (!unit) throw new CalculationError("date_add requires milliseconds, seconds, minutes, hours, days, or weeks.", "invalid_date_unit");
    const date = new Date(temporalMilliseconds(source) + finiteNumber(args[1], "amount") * unit);
    return date.toISOString().replace(/\.000Z$/, "").replace(/Z$/, "");
  }
  if (name === "equals") return Object.is(args[0], args[1]) || String(args[0]) === String(args[1]);
  if (name === "greater_than" || name === "less_than") {
    const compare = (typeof args[0] === "number" || typeof args[1] === "number")
      ? [finiteNumber(args[0]), finiteNumber(args[1])]
      : [String(args[0]), String(args[1])];
    return name === "greater_than" ? compare[0] > compare[1] : compare[0] < compare[1];
  }
  if (name === "if") return Boolean(args[0]) ? args[1] : args[2];
  if (name === "round") {
    const digits = Math.max(0, Math.min(12, Math.trunc(finiteNumber(args[1] ?? 0, "digits"))));
    const factor = 10 ** digits;
    return Math.round(finiteNumber(args[0]) * factor) / factor;
  }
  if (name === "and") return args.every(Boolean);
  if (name === "or") return args.some(Boolean);
  if (name === "not") return !Boolean(args[0]);
  throw new CalculationError(`Formula function ${name} is not supported.`, "unsupported_function");
}

function validateResultValue(value, resultType) {
  const type = normalizeFunctionResultType(resultType, "number");
  if (isBlankCalculationValue(value)) throw new CalculationError("The formula returned a blank value.", "blank_result");
  const valid = type === "text" ? typeof value === "string"
    : type === "checkbox" ? typeof value === "boolean"
      : ["number", "duration"].includes(type) ? typeof value === "number" && Number.isFinite(value)
        : ["date", "datetime"].includes(type) ? typeof value === "string" && Number.isFinite(temporalMilliseconds(value))
          : false;
  if (!valid) throw new CalculationError(`The calculated value does not match result type ${type}.`, "result_type_mismatch");
  return value;
}

function templateLineageIds(state, templateId) {
  const templates = new Map(list(state.templates).map((template) => [template.id, template]));
  const result = [];
  const seen = new Set();
  let current = templates.get(templateId);
  while (current) {
    if (seen.has(current.id)) throw new CalculationError("Template inheritance contains a cycle.", "template_cycle");
    seen.add(current.id);
    result.unshift(current.id);
    current = current.parentId ? templates.get(current.parentId) : null;
  }
  return result;
}

function effectiveFieldIds(state, templateId) {
  const ids = [];
  const seen = new Set();
  for (const lineageId of templateLineageIds(state, templateId)) {
    const assignments = list(state.templateFields).filter((entry) => entry.templateId === lineageId)
      .sort((left, right) => Number(left.position ?? 0) - Number(right.position ?? 0));
    for (const assignment of assignments) {
      if (!seen.has(assignment.fieldId)) ids.push(assignment.fieldId);
      seen.add(assignment.fieldId);
    }
  }
  return ids;
}

function validateFunctionFieldDefinitions(state) {
  const fields = list(state.fields);
  const functions = fields.filter((field) => field.type === "function");
  const errors = [];
  const dependencies = new Map();
  for (const field of functions) {
    const validation = validateFormula(field.formula, fields, field.resultType, field.id);
    dependencies.set(field.id, validation.dependencies);
    for (const error of validation.errors) errors.push({ fieldId: field.id, message: error });
  }
  const visiting = new Set();
  const visited = new Set();
  const visit = (fieldId, path = []) => {
    if (visiting.has(fieldId)) {
      errors.push({ fieldId, message: `Function Field dependency cycle: ${[...path, fieldId].join(" → ")}.` });
      return;
    }
    if (visited.has(fieldId)) return;
    visiting.add(fieldId);
    for (const dependencyId of dependencies.get(fieldId) ?? []) {
      if (dependencies.has(dependencyId)) visit(dependencyId, [...path, fieldId]);
    }
    visiting.delete(fieldId);
    visited.add(fieldId);
  };
  functions.forEach((field) => visit(field.id));

  for (const template of list(state.templates)) {
    const effective = new Set(effectiveFieldIds(state, template.id));
    for (const field of functions.filter((candidate) => effective.has(candidate.id))) {
      const missing = (dependencies.get(field.id) ?? []).filter((dependencyId) => !effective.has(dependencyId));
      if (missing.length) errors.push({ fieldId: field.id, templateId: template.id, message: `Function Field dependencies ${missing.join(", ")} are outside this Template contract.` });
    }
  }
  return { valid: errors.length === 0, errors, dependencies };
}

function evaluateFunctionFields(state) {
  const fieldsById = new Map(list(state.fields).map((field) => [field.id, field]));
  const rawValues = new Map(list(state.values).filter((entry) => !entry.derived)
    .map((entry) => [`${entry.instanceId}\u0000${entry.fieldId}`, entry.value]));
  const values = [];
  const errors = [];

  for (const instance of list(state.instances)) {
    const effective = new Set(effectiveFieldIds(state, instance.templateId));
    const memo = new Map();
    const visiting = new Set();
    const resolveField = (fieldId) => {
      if (!effective.has(fieldId)) throw new CalculationError(`Field ${fieldId} is outside this Instance contract.`, "missing_dependency");
      if (memo.has(fieldId)) {
        const result = memo.get(fieldId);
        if (result.error) throw result.error;
        return result.value;
      }
      const field = fieldsById.get(fieldId);
      if (!field) throw new CalculationError(`Field ${fieldId} does not exist.`, "missing_dependency");
      if (field.type !== "function") return rawValues.get(`${instance.id}\u0000${fieldId}`) ?? null;
      if (visiting.has(fieldId)) throw new CalculationError("Function Field dependency cycle detected.", "formula_cycle");
      visiting.add(fieldId);
      try {
        const formula = normalizeFormula(field.formula);
        if (!formula) throw new CalculationError("This Function Field has no valid formula.", "invalid_formula");
        const evaluateNode = (node) => {
          if (node.kind === "literal") return cloneCalculationValue(node.value);
          if (node.kind === "field") return resolveField(node.fieldId);
          return evaluateCall(node.name, node.args.map(evaluateNode));
        };
        const value = validateResultValue(evaluateNode(formula.expression), field.resultType);
        memo.set(fieldId, { value });
        return value;
      } catch (error) {
        const calculationError = error instanceof CalculationError ? error : new CalculationError(error.message ?? String(error));
        memo.set(fieldId, { error: calculationError });
        throw calculationError;
      } finally {
        visiting.delete(fieldId);
      }
    };

    for (const fieldId of effective) {
      const field = fieldsById.get(fieldId);
      if (field?.type !== "function") continue;
      try {
        const resultType = normalizeFunctionResultType(field.resultType);
        const metadata = FUNCTION_RESULT_TYPE_METADATA[resultType];
        values.push({ instanceId: instance.id, fieldId, value: resolveField(fieldId), derived: true, resultType, displayFormat: field.displayFormat || metadata.displayFormat, unit: metadata.unit });
      } catch (error) {
        const calculationError = error instanceof CalculationError ? error : new CalculationError(error.message ?? String(error));
        const resultType = normalizeFunctionResultType(field.resultType);
        const metadata = FUNCTION_RESULT_TYPE_METADATA[resultType];
        const record = { instanceId: instance.id, fieldId, value: null, derived: true, resultType, displayFormat: field.displayFormat || metadata.displayFormat, unit: metadata.unit, error: calculationError.message, errorCode: calculationError.code };
        values.push(record);
        errors.push(record);
      }
    }
  }
  return { values, errors };
}

function formatFormula(input, fields = []) {
  const formula = normalizeFormula(input);
  if (!formula) return "";
  const names = new Map(fields.map((field) => [field.id, field.name]));
  const format = (node) => {
    if (node.kind === "field") return `{${names.get(node.fieldId) ?? node.fieldId}}`;
    if (node.kind === "literal") return typeof node.value === "string" ? JSON.stringify(node.value) : String(node.value);
    return `${node.name}(${node.args.map(format).join(", ")})`;
  };
  return format(formula.expression);
}

function normalizeAnalysisFilter(filter, index) {
  if (!filter || typeof filter !== "object") return null;
  const fieldId = string(filter.fieldId ?? filter.field_id).trim();
  const systemField = string(filter.systemField ?? filter.system_field).trim();
  const operator = string(filter.operator, "equals").trim().replace(/[\s-]+/g, "_").toLowerCase();
  if (!fieldId && !systemField) return null;
  return { id: string(filter.id, `filter-${index + 1}`), fieldId, systemField, operator, value: cloneCalculationValue(filter.value ?? null), secondValue: cloneCalculationValue(filter.secondValue ?? filter.second_value ?? null) };
}

function normalizeAnalysisGroup(group) {
  if (!group || typeof group !== "object") return null;
  const kind = string(group.kind, group.fieldId || group.field_id ? "field" : "template").trim();
  const fieldId = string(group.fieldId ?? group.field_id).trim();
  const systemField = string(group.systemField ?? group.system_field).trim();
  if (kind === "field" && !fieldId) return null;
  return { kind, fieldId, systemField, dateBucket: string(group.dateBucket ?? group.date_bucket).trim().toLowerCase() };
}

function normalizeAnalysisMeasure(measure, index) {
  if (!measure || typeof measure !== "object") return null;
  const operation = string(measure.operation ?? measure.aggregate, "count").trim().replace(/[\s-]+/g, "_").toLowerCase();
  const supported = new Set(ANALYSIS_MEASURE_OPERATIONS.map((entry) => entry.value));
  if (!supported.has(operation)) return null;
  const fieldId = string(measure.fieldId ?? measure.field_id).trim();
  if (operation !== "count" && !fieldId) return null;
  return { id: string(measure.id, `measure-${index + 1}`), label: string(measure.label, operation.replaceAll("_", " ")), operation, fieldId };
}

function normalizeAnalysisDefinition(input) {
  const root = input && typeof input === "object" ? input : {};
  const filters = list(root.filters).map(normalizeAnalysisFilter).filter(Boolean);
  const measures = list(root.measures).map(normalizeAnalysisMeasure).filter(Boolean);
  const visualizationRoot = root.visualization && typeof root.visualization === "object" ? root.visualization : {};
  const chartType = string(visualizationRoot.type ?? root.chartType ?? root.chart_type, "auto").toLowerCase();
  const normalizedMeasures = measures.length ? measures : [{ id: "measure-1", label: "Count", operation: "count", fieldId: "" }];
  return {
    version: Number(root.version ?? 1),
    filters,
    groupBy: normalizeAnalysisGroup(root.groupBy ?? root.group_by),
    measures: normalizedMeasures,
    visualization: {
      type: ["auto", "bar", "line", "none"].includes(chartType) ? chartType : "auto",
      measureId: string(visualizationRoot.measureId ?? visualizationRoot.measure_id ?? root.chartMeasureId ?? root.chart_measure_id) || normalizedMeasures[0].id,
    },
  };
}

function normalizeAnalysis(input) {
  if (!input || typeof input !== "object") return null;
  const id = string(input.id).trim();
  const name = string(input.name).trim();
  const sourceTemplateId = string(input.sourceTemplateId ?? input.source_template_id ?? input.templateId ?? input.template_id).trim();
  if (!id || !name || !sourceTemplateId) return null;
  return {
    id,
    name,
    description: string(input.description ?? input.definition),
    sourceTemplateId,
    definition: normalizeAnalysisDefinition(input.configuration ?? input.definition ?? input.definitionJson ?? input.definition_json ?? input),
    createdAt: string(input.createdAt ?? input.created_at),
    updatedAt: string(input.updatedAt ?? input.updated_at),
  };
}

function analysisFieldDependencies(input) {
  const definition = normalizeAnalysisDefinition(input?.definition ?? input);
  const ids = [];
  const seen = new Set();
  const add = (fieldId) => {
    if (fieldId && !seen.has(fieldId)) ids.push(fieldId);
    if (fieldId) seen.add(fieldId);
  };
  definition.filters.forEach((filter) => add(filter.fieldId));
  add(definition.groupBy?.fieldId);
  definition.measures.forEach((measure) => add(measure.fieldId));
  return ids;
}

function descendantTemplateIds(state, templateId) {
  const ids = new Set([templateId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const template of list(state.templates)) {
      if (ids.has(template.parentId) && !ids.has(template.id)) {
        ids.add(template.id);
        changed = true;
      }
    }
  }
  return ids;
}

function validateAnalysis(state, input) {
  const analysis = normalizeAnalysis(input);
  const errors = [];
  if (!analysis) return { valid: false, errors: ["A named Analysis with a source Template is required."], analysis: null };
  if (analysis.definition.version !== 1) errors.push(`Analysis version ${analysis.definition.version} is not supported.`);
  const source = list(state.templates).find((template) => template.id === analysis.sourceTemplateId);
  if (!source) errors.push("The Analysis source Template does not exist.");
  const fieldsById = new Map(list(state.fields).map((field) => [field.id, field]));
  const effective = source ? new Set(effectiveFieldIds(state, source.id)) : new Set();
  const filterOperators = new Set(["equals", "not_equals", "contains", "greater_than", "greater_or_equal", "less_than", "less_or_equal", "between", "is_blank", "is_not_blank"]);
  for (const filter of analysis.definition.filters) if (!filterOperators.has(filter.operator)) errors.push(`Analysis filter ${filter.operator} is not supported.`);
  for (const fieldId of analysisFieldDependencies(analysis)) {
    if (!fieldsById.has(fieldId)) errors.push(`Analysis Field ${fieldId} does not exist.`);
    else if (!effective.has(fieldId)) errors.push(`Analysis Field ${fieldId} is outside the source Template contract.`);
  }
  for (const measure of analysis.definition.measures) {
    const field = fieldsById.get(measure.fieldId);
    const type = fieldValueType(field);
    if (["sum", "average"].includes(measure.operation) && !numericType(type)) {
      errors.push(`${measure.operation} requires a Number or Duration Field.`);
    }
    if (["earliest", "latest"].includes(measure.operation) && !["date", "datetime"].includes(type)) {
      errors.push(`${measure.operation} requires a Date or Date and time Field.`);
    }
  }
  if (!analysis.definition.measures.some((measure) => measure.id === analysis.definition.visualization.measureId)) {
    errors.push("The Analysis chart references a measure that does not exist.");
  }
  return { valid: errors.length === 0, errors, analysis };
}

function stableValueKey(value) {
  if (Array.isArray(value)) return JSON.stringify(value.map(String));
  if (value && typeof value === "object") return JSON.stringify(value);
  return `${typeof value}:${String(value)}`;
}

function valueForInstance(state, instance, fieldId, systemField = "") {
  if (systemField === "template") return instance.templateId;
  if (systemField === "createdAt") return instance.createdAt;
  if (systemField === "updatedAt") return instance.updatedAt;
  return list(state.values).find((entry) => entry.instanceId === instance.id && entry.fieldId === fieldId)?.value ?? null;
}

function compareAnalysisValues(left, right) {
  if (typeof left === "number" || typeof right === "number") return finiteNumber(left) - finiteNumber(right);
  try {
    const leftTime = temporalMilliseconds(left);
    const rightTime = temporalMilliseconds(right);
    return leftTime - rightTime;
  } catch {
    return String(left).localeCompare(String(right));
  }
}

function filterMatches(value, filter) {
  const operator = filter.operator;
  if (operator === "is_blank") return isBlankCalculationValue(value);
  if (operator === "is_not_blank") return !isBlankCalculationValue(value);
  if (isBlankCalculationValue(value)) return false;
  const expected = filter.value;
  if (operator === "equals") return stableValueKey(value) === stableValueKey(expected) || String(value) === String(expected);
  if (operator === "not_equals") return !filterMatches(value, { ...filter, operator: "equals" });
  if (operator === "contains") return Array.isArray(value) ? value.map(String).includes(String(expected)) : String(value).toLocaleLowerCase().includes(String(expected).toLocaleLowerCase());
  if (["greater_than", "greater_or_equal", "less_than", "less_or_equal"].includes(operator)) {
    const comparison = compareAnalysisValues(value, expected);
    return operator === "greater_than" ? comparison > 0 : operator === "greater_or_equal" ? comparison >= 0 : operator === "less_than" ? comparison < 0 : comparison <= 0;
  }
  if (operator === "between") return compareAnalysisValues(value, expected) >= 0 && compareAnalysisValues(value, filter.secondValue) <= 0;
  return false;
}

function bucketDate(value, bucket) {
  const date = new Date(temporalMilliseconds(value));
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  if (bucket === "year") return String(year);
  if (bucket === "month") return `${year}-${month}`;
  if (bucket === "week") {
    const start = new Date(Date.UTC(year, date.getUTCMonth(), date.getUTCDate()));
    const weekday = (start.getUTCDay() + 6) % 7;
    start.setUTCDate(start.getUTCDate() - weekday);
    return start.toISOString().slice(0, 10);
  }
  return `${year}-${month}-${day}`;
}

function analysisGroupValueType(state, groupBy) {
  if (["createdAt", "updatedAt"].includes(groupBy?.systemField)) return "datetime";
  if (groupBy?.kind !== "field") return "";
  return fieldValueType(list(state.fields).find((field) => field.id === groupBy.fieldId));
}

function displayAnalysisValue(state, value, valueType = "") {
  if (Array.isArray(value)) return value.map((entry) => displayAnalysisValue(state, entry, valueType)).join(", ");
  if (value && typeof value === "object" && typeof value.label === "string" && value.label.trim()) return value.label.trim();
  const instance = list(state.instances).find((entry) => entry.id === String(value));
  if (instance) return instance.name;
  const template = list(state.templates).find((entry) => entry.id === String(value));
  if (template) return template.name;
  return ["date", "datetime"].includes(valueType) ? formatTemporalValue(value, valueType) : String(value);
}

function displayDateBucket(key, bucket) {
  if (bucket === "year") return key;
  if (bucket === "week") return `Week of ${formatDateValue(key)}`;
  if (bucket === "month") return formatDisplayDate(`${key}-01`, { month: "long", year: "numeric" });
  return formatDateValue(key);
}

function groupForInstance(state, instance, groupBy) {
  if (!groupBy) return { key: "all", label: "All Instances" };
  const value = groupBy.kind === "template"
    ? instance.templateId
    : valueForInstance(state, instance, groupBy.fieldId, groupBy.systemField);
  if (isBlankCalculationValue(value)) return { key: "blank", label: "Blank" };
  if (groupBy.dateBucket) {
    try {
      const key = bucketDate(value, groupBy.dateBucket);
      return { key, label: displayDateBucket(key, groupBy.dateBucket) };
    } catch {
      return { key: "invalid", label: "Invalid date" };
    }
  }
  return { key: stableValueKey(value), label: displayAnalysisValue(state, value, analysisGroupValueType(state, groupBy)) };
}

function measureValue(state, instances, measure) {
  const values = measure.fieldId
    ? instances.map((instance) => valueForInstance(state, instance, measure.fieldId)).filter((value) => !isBlankCalculationValue(value))
    : [];
  if (measure.operation === "count") return measure.fieldId ? values.length : instances.length;
  if (measure.operation === "distinct_count") return new Set(values.map(stableValueKey)).size;
  if (["sum", "average"].includes(measure.operation)) {
    const numbers = values.map((value) => finiteNumber(value));
    if (!numbers.length) return null;
    const sum = numbers.reduce((total, value) => total + value, 0);
    return measure.operation === "sum" ? sum : sum / numbers.length;
  }
  if (["min", "max", "earliest", "latest"].includes(measure.operation)) {
    if (!values.length) return null;
    const temporal = ["earliest", "latest"].includes(measure.operation);
    return values.reduce((selected, value) => {
      const comparison = temporal ? temporalMilliseconds(value) - temporalMilliseconds(selected) : compareAnalysisValues(value, selected);
      const choose = ["min", "earliest"].includes(measure.operation) ? comparison < 0 : comparison > 0;
      return choose ? value : selected;
    });
  }
  return null;
}

function evaluateAnalysis(state, input) {
  const validation = validateAnalysis(state, input);
  if (!validation.valid) throw new CalculationError(validation.errors.join(" "), "invalid_analysis");
  const analysis = validation.analysis;
  const allowedTemplates = descendantTemplateIds(state, analysis.sourceTemplateId);
  const scoped = list(state.instances).filter((instance) => allowedTemplates.has(instance.templateId));
  const filtered = scoped.filter((instance) => analysis.definition.filters.every((filter) => filterMatches(valueForInstance(state, instance, filter.fieldId, filter.systemField), filter)));
  const grouped = new Map();
  for (const instance of filtered) {
    const group = groupForInstance(state, instance, analysis.definition.groupBy);
    const entry = grouped.get(group.key) ?? { ...group, instances: [] };
    entry.instances.push(instance);
    grouped.set(group.key, entry);
  }
  if (!grouped.size && !analysis.definition.groupBy) grouped.set("all", { key: "all", label: "All Instances", instances: [] });
  const groups = [...grouped.values()].sort((left, right) => left.label.localeCompare(right.label) || left.key.localeCompare(right.key)).map((group) => ({
    key: group.key,
    label: group.label,
    count: group.instances.length,
    measures: Object.fromEntries(analysis.definition.measures.map((measure) => [measure.id, measureValue(state, group.instances, measure)])),
    instanceIds: group.instances.map((instance) => instance.id),
  }));
  const calculationErrorCount = list(state.values).filter((record) => record.derived && record.error && filtered.some((instance) => instance.id === record.instanceId)).length;
  return {
    analysis,
    sourceTemplate: list(state.templates).find((template) => template.id === analysis.sourceTemplateId),
    scopedCount: scoped.length,
    filteredCount: filtered.length,
    groups,
    totals: Object.fromEntries(analysis.definition.measures.map((measure) => [measure.id, measureValue(state, filtered, measure)])),
    warnings: calculationErrorCount ? [`${calculationErrorCount} calculated value${calculationErrorCount === 1 ? "" : "s"} could not be evaluated and were treated as blank.`] : [],
  };
}

const FIELD_TYPES = Object.freeze([
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "checkbox", label: "Checkbox" },
  { value: "date", label: "Date" },
  { value: "datetime", label: "Date and time" },
  { value: "temporal", label: "Temporal" },
  { value: "location", label: "Location" },
  { value: "link", label: "Link" },
  { value: "linkList", label: "List of links" },
  { value: "textList", label: "List of text" },
  { value: "numberList", label: "List of numbers" },
  { value: "function", label: "Function" },
]);

const TEMPLATE_KINDS = Object.freeze([
  { value: "user", label: "User-defined Template" },
  { value: "intrinsic", label: "Intrinsic Template" },
]);

const FIELD_ROLES = Object.freeze([
  { value: "ordinary", label: "Ordinary Field" },
  { value: "system", label: "System Field" },
  { value: "subtype", label: "Subtype-generating Field" },
]);

const NAMING_CONVENTIONS = Object.freeze([
  { value: "unique", label: "Entered names" },
  { value: "generated", label: "Generated names" },
]);

/** Toggle one value while preserving the established order of every other selection. */
function toggleOrderedSelection(values, value) {
  const ordered = [...new Set((Array.isArray(values) ? values : []).map(String).filter(Boolean))];
  const target = String(value ?? "");
  if (!target) return ordered;
  const index = ordered.indexOf(target);
  if (index >= 0) ordered.splice(index, 1);
  else ordered.push(target);
  return ordered;
}

/** Move an existing selection by one position without sorting or changing its identity. */
function moveOrderedSelection(values, value, direction) {
  const ordered = [...new Set((Array.isArray(values) ? values : []).map(String).filter(Boolean))];
  const index = ordered.indexOf(String(value ?? ""));
  if (index < 0) return ordered;
  const offset = direction === "up" || Number(direction) < 0 ? -1 : 1;
  const destination = Math.min(ordered.length - 1, Math.max(0, index + offset));
  if (destination === index) return ordered;
  [ordered[index], ordered[destination]] = [ordered[destination], ordered[index]];
  return ordered;
}

class WorkspaceError extends Error {
  constructor(message) {
    super(message);
    this.name = "WorkspaceError";
  }
}

const clone = (value) => structuredClone(value);
const array = (value) => Array.isArray(value) ? value : [];
const text = (value, fallback = "") => typeof value === "string" ? value : fallback;
const bool = (value, fallback = false) => typeof value === "boolean" ? value : fallback;
const byPosition = (left, right) => (left.position ?? 0) - (right.position ?? 0);

function creationTimestamp(value) {
  const timestamp = Date.parse(String(value ?? ""));
  return Number.isFinite(timestamp) ? timestamp : Number.NEGATIVE_INFINITY;
}

function compareInstancesByCreation(left, right) {
  return creationTimestamp(right?.createdAt) - creationTimestamp(left?.createdAt)
    || String(left?.id ?? "").localeCompare(String(right?.id ?? ""));
}

/** Keep the canonical Field Registry deterministic while presenting the newest definitions first. */
function compareFieldsByCreation(left, right) {
  return creationTimestamp(right?.createdAt) - creationTimestamp(left?.createdAt)
    || String(left?.id ?? "").localeCompare(String(right?.id ?? ""));
}

function emptyWorkspaceState(overrides = {}) {
  const { workspace: workspaceOverrides = {}, ...collectionOverrides } = overrides ?? {};
  return {
    templates: [],
    fields: [],
    templateFields: [],
    instances: [],
    values: [],
    attachments: [],
    inboxFiles: [],
    sources: [],
    derivedRelationships: [],
    analyses: [],
    calculationErrors: [],
    history: [],
    ...collectionOverrides,
    workspace: {
      id: "workspace-local",
      name: "Clade",
      revision: 0,
      databasePath: "",
      persistent: false,
      ...workspaceOverrides,
    },
  };
}

function normaliseRole(role) {
  const value = text(role).toLowerCase();
  if (value.includes("system")) return "system";
  if (value.includes("subtype")) return "subtype";
  if (value.includes("ordinary")) return "ordinary";
  return value || "ordinary";
}

function normaliseFieldType(type) {
  const value = text(type).replaceAll("_", "").replaceAll(" ", "").toLowerCase();
  const aliases = {
    checkbox: "checkbox",
    date: "date",
    datetime: "datetime",
    function: "function",
    location: "location",
    link: "link",
    linklist: "linkList",
    listoflinks: "linkList",
    number: "number",
    numberlist: "numberList",
    listofnumbers: "numberList",
    text: "text",
    textlist: "textList",
    listoftext: "textList",
    temporal: "temporal",
    temporalfield: "temporal",
    locationfield: "location",
  };
  return aliases[value] ?? "text";
}

function normaliseTemplateKind(template) {
  const value = text(template?.templateKind ?? template?.template_kind ?? template?.kind)
    .replaceAll("_", "")
    .replaceAll("-", "")
    .toLowerCase();
  if (["intrinsic", "system", "systemmanaged", "builtin"].includes(value)) return "intrinsic";
  if (bool(template?.intrinsic) || bool(template?.systemManaged ?? template?.system_managed)) return "intrinsic";
  if (text(template?.intrinsicKey ?? template?.intrinsic_key ?? template?.systemKey ?? template?.system_key).trim()) return "intrinsic";
  return "user";
}

function isIntrinsicTemplate(template) {
  return Boolean(template && (
    template.kind === "intrinsic"
    || template.templateKind === "intrinsic"
    || template.template_kind === "intrinsic"
    || template.intrinsic === true
    || template.systemManaged === true
    || template.system_managed === true
    || template.intrinsicKey
    || template.intrinsic_key
  ));
}

const templateKindOf = (template) => isIntrinsicTemplate(template) ? "intrinsic" : "user";

function userTemplates(state) {
  return array(state?.templates).filter((template) => !isIntrinsicTemplate(template));
}

function intrinsicTemplates(state) {
  return array(state?.templates).filter(isIntrinsicTemplate);
}

/** Convert the repository response into the single shape consumed by every view. */
function normalizeWorkspaceState(input) {
  if (!input || typeof input !== "object") return emptyWorkspaceState();
  const root = input.state && typeof input.state === "object" ? input.state : input;
  const rawWorkspace = root.workspace ?? root.summary ?? {};
  const rawTemplates = array(root.templates);
  const templates = rawTemplates.map((template) => {
    const kind = normaliseTemplateKind(template);
    return {
      id: text(template.id),
      name: text(template.name),
      definition: text(template.definition),
      kind,
      intrinsicKey: text(
        template.intrinsicKey
        ?? template.intrinsic_key
        ?? template.intrinsicId
        ?? template.intrinsic_id
        ?? template.systemKey
        ?? template.system_key,
      ),
      // Intrinsic containment is represented by derived Instance relationships,
      // never by user-ontology Template inheritance.
      parentId: kind === "intrinsic"
        ? ""
        : text(template.parentTemplateId ?? template.parentId ?? template.parent_id ?? template.parent?.id),
      namingConvention: text(template.namingConvention ?? template.naming_convention, "unique").toLowerCase(),
      version: Number(template.version ?? 1),
      directFieldIds: array(template.directFieldIds ?? template.direct_field_ids),
      effectiveFieldIds: array(template.effectiveFieldIds ?? template.effective_field_ids),
      createdAt: text(template.createdAt ?? template.created_at),
      updatedAt: text(template.updatedAt ?? template.updated_at),
    };
  }).filter((entry) => entry.id && entry.name);

  const fields = array(root.fields).map((field) => {
    const type = normaliseFieldType(field.fieldType ?? field.type ?? field.field_type);
    const resultType = type === "function"
      ? normalizeFunctionResultType(field.functionResultType ?? field.function_result_type ?? field.resultType ?? field.result_type, "number")
      : type;
    return {
      id: text(field.id),
      name: text(field.name),
      definition: text(field.definition ?? field.description),
      type,
      resultType,
      formula: type === "function"
        ? normalizeFormula(field.formula ?? field.formulaJson ?? field.formula_json)
        : null,
      displayFormat: text(
        field.displayFormat ?? field.display_format,
        type === "function" && resultType === "duration" ? "duration" : "",
      ),
      role: normaliseRole(field.role),
      required: bool(field.required),
      intrinsicTemplateKey: text(
        field.intrinsicTemplateKey
        ?? field.intrinsic_template_key
        ?? field.intrinsicKind
        ?? field.intrinsic_kind,
      ),
      configuration: clone(field.configuration ?? field.config ?? field.options ?? null),
      allowedTargetTemplateId: text(
        field.allowedTargetTemplateId
        ?? field.allowed_target_template_id
        ?? field.targetTemplateId
        ?? field.target_template_id,
      ),
      introducerTemplateId: text(field.introducerTemplateId ?? field.introducer_template_id ?? field.originTemplateId),
      createdAt: text(field.createdAt ?? field.created_at),
      updatedAt: text(field.updatedAt ?? field.updated_at),
    };
  }).filter((entry) => entry.id && entry.name);

  const declaredAssignments = array(root.templateFields ?? root.template_fields).map((link, index) => ({
    templateId: text(link.templateId ?? link.template_id),
    fieldId: text(link.fieldId ?? link.field_id),
    position: Number(link.position ?? index),
    required: bool(link.required),
    originTemplateId: text(link.originTemplateId ?? link.origin_template_id),
  }));
  const nestedAssignments = templates.flatMap((template) => template.directFieldIds.map((fieldId, position) => ({
    templateId: template.id,
    fieldId,
    position,
    required: fields.find((field) => field.id === fieldId)?.required ?? false,
    originTemplateId: template.id,
  })));
  const templateFields = [...declaredAssignments, ...nestedAssignments]
    .filter((entry, index, all) => entry.templateId && entry.fieldId && all.findIndex((candidate) => candidate.templateId === entry.templateId && candidate.fieldId === entry.fieldId) === index)
    .sort(byPosition);

  const rawInstances = array(root.instances);
  const templateKindById = new Map(templates.map((template) => [template.id, template.kind]));
  const instances = rawInstances.map((instance) => ({
    id: text(instance.id),
    name: text(instance.name),
    templateId: text(instance.templateId ?? instance.template_id ?? instance.template?.id),
    notes: text(instance.notes),
    completed: bool(instance.completed ?? instance.completedNote ?? instance.completed_note),
    canonicalKey: text(
      instance.canonicalKey
      ?? instance.canonical_key
      ?? instance.intrinsicKey
      ?? instance.intrinsic_key,
    ),
    storageKind: text(
      instance.storageKind ?? instance.storage_kind,
      templateKindById.get(text(instance.templateId ?? instance.template_id ?? instance.template?.id)) === "intrinsic"
        ? "intrinsic"
        : "standard",
    ),
    systemManaged: bool(
      instance.systemManaged ?? instance.system_managed,
      templateKindById.get(text(instance.templateId ?? instance.template_id ?? instance.template?.id)) === "intrinsic",
    ),
    createdAt: text(instance.createdAt ?? instance.created_at),
    updatedAt: text(instance.updatedAt ?? instance.updated_at),
  })).filter((entry) => entry.id && entry.name);

  const nestedValues = rawInstances.flatMap((instance) => {
    if (Array.isArray(instance?.values)) return instance.values.map((entry) => ({ ...entry, instanceId: instance.id }));
    if (!instance?.values || typeof instance.values !== "object") return [];
    return Object.entries(instance.values).map(([fieldId, value]) => ({ instanceId: instance.id, fieldId, value }));
  });
  const values = [...array(root.values ?? root.instanceValues ?? root.instance_values), ...nestedValues]
    .map((entry) => ({
      instanceId: text(entry.instanceId ?? entry.instance_id),
      fieldId: text(entry.fieldId ?? entry.field_id),
      value: clone(entry.value ?? entry.valueJson ?? entry.value_json ?? null),
      derived: bool(entry.derived),
      resultType: text(entry.resultType ?? entry.result_type),
      error: text(entry.error),
      errorCode: text(entry.errorCode ?? entry.error_code),
    }))
    .filter((entry) => !entry.derived)
    .filter((entry, index, all) => entry.instanceId && entry.fieldId && all.findIndex((candidate) => candidate.instanceId === entry.instanceId && candidate.fieldId === entry.fieldId) === index);

  const sources = array(root.sources).map((source) => ({
    id: text(source.id),
    instanceId: text(source.instanceId ?? source.instance_id ?? source.ownerInstanceId),
    name: text(source.name ?? source.originalName),
    path: text(source.path ?? source.storedPath),
    mime: text(source.mime ?? source.mimeType),
    checksum: text(source.checksum),
    size: Number(source.size ?? 0),
  })).filter((entry) => entry.id && entry.name);

  const rawDerivedRelationships = array(
    root.derivedRelationships
    ?? root.derived_relationships
    ?? root.intrinsicRelationships
    ?? root.intrinsic_relationships
    ?? root.instanceRelationships
    ?? root.instance_relationships,
  );
  const derivedRelationships = rawDerivedRelationships.map((relationship, index) => ({
    id: text(relationship.id, `derived-relationship-${index}`),
    sourceInstanceId: text(
      relationship.sourceInstanceId
      ?? relationship.source_instance_id
      ?? relationship.fromInstanceId
      ?? relationship.from_instance_id
      ?? relationship.sourceId
      ?? relationship.source_id,
    ),
    targetInstanceId: text(
      relationship.targetInstanceId
      ?? relationship.target_instance_id
      ?? relationship.toInstanceId
      ?? relationship.to_instance_id
      ?? relationship.targetId
      ?? relationship.target_id,
    ),
    relationKind: text(
      relationship.relationKind
      ?? relationship.relation_kind
      ?? relationship.relationshipKind
      ?? relationship.relationship_kind
      ?? relationship.kind,
      "intrinsic",
    ),
    fieldId: text(relationship.fieldId ?? relationship.field_id),
    label: text(relationship.label ?? relationship.displayLabel ?? relationship.display_label),
    provenance: clone(
      relationship.provenance
      ?? relationship.metadata
      ?? relationship.pathMetadata
      ?? relationship.path_metadata
      ?? null,
    ),
    createdAt: text(relationship.createdAt ?? relationship.created_at),
  })).filter((relationship) => relationship.sourceInstanceId && relationship.targetInstanceId)
    .filter((relationship, index, all) => all.findIndex((candidate) => (
      candidate.sourceInstanceId === relationship.sourceInstanceId
      && candidate.targetInstanceId === relationship.targetInstanceId
      && candidate.relationKind === relationship.relationKind
      && candidate.fieldId === relationship.fieldId
    )) === index)
    .sort((left, right) => left.sourceInstanceId.localeCompare(right.sourceInstanceId)
      || left.targetInstanceId.localeCompare(right.targetInstanceId)
      || left.relationKind.localeCompare(right.relationKind)
      || left.fieldId.localeCompare(right.fieldId));

  const attachments = array(root.attachments).map((attachment) => ({
    id: text(attachment.id),
    instanceId: text(attachment.instanceId ?? attachment.instance_id ?? attachment.ownerInstanceId),
    originalName: text(attachment.originalName ?? attachment.original_name ?? attachment.name),
    mimeType: text(attachment.mimeType ?? attachment.mime_type ?? attachment.mime),
    sizeBytes: Number(attachment.sizeBytes ?? attachment.size_bytes ?? attachment.size ?? 0),
    checksumSha256: text(attachment.checksumSha256 ?? attachment.checksum_sha256 ?? attachment.checksum),
    ordinal: Number(attachment.ordinal ?? attachment.position ?? 0),
    status: text(attachment.status, "active").toLowerCase(),
    createdAt: text(attachment.createdAt ?? attachment.created_at),
    updatedAt: text(attachment.updatedAt ?? attachment.updated_at),
  })).filter((entry) => entry.id && entry.originalName && ["active", "archived"].includes(entry.status));

  const inboxFiles = array(root.inboxFiles ?? root.inbox_files).map((file) => ({
    id: text(file.id),
    originalName: text(file.originalName ?? file.original_name ?? file.name),
    mimeType: text(file.mimeType ?? file.mime_type ?? file.mime),
    sizeBytes: Number(file.sizeBytes ?? file.size_bytes ?? file.size ?? 0),
    checksumSha256: text(file.checksumSha256 ?? file.checksum_sha256 ?? file.checksum),
    ordinal: Number(file.ordinal ?? file.position ?? 0),
    status: text(file.status, "inbox").toLowerCase(),
    createdAt: text(file.createdAt ?? file.created_at),
    updatedAt: text(file.updatedAt ?? file.updated_at),
  })).filter((entry) => entry.id && entry.originalName && ["inbox", "archived"].includes(entry.status));

  const history = array(root.auditEntries ?? root.history ?? root.auditLog ?? root.audit_log).map((entry, index) => ({
    id: String(entry.id ?? `history-${index}`),
    action: text(entry.action ?? entry.operation, "Change"),
    summary: text(entry.summary ?? entry.detail),
    objectKind: text(entry.objectKind ?? entry.object_kind),
    objectId: text(entry.objectId ?? entry.object_id),
    createdAt: text(entry.createdAt ?? entry.created_at),
  }));

  const analyses = array(root.analyses ?? root.analytics)
    .map(normalizeAnalysis)
    .filter(Boolean);

  const normalized = emptyWorkspaceState({
    workspace: {
      id: text(rawWorkspace.id, "workspace-local"),
      name: text(rawWorkspace.name, "Clade"),
      revision: Number(rawWorkspace.revision ?? root.revision ?? 0),
      databasePath: text(rawWorkspace.databasePath ?? rawWorkspace.database_path ?? root.databasePath),
      persistent: bool(rawWorkspace.persistent ?? root.persistent),
      createdAt: text(rawWorkspace.createdAt ?? rawWorkspace.created_at),
      updatedAt: text(rawWorkspace.updatedAt ?? rawWorkspace.updated_at),
    },
    templates,
    fields,
    templateFields,
    instances,
    values,
    attachments,
    inboxFiles,
    sources,
    derivedRelationships,
    analyses,
    history,
  });
  const calculated = evaluateFunctionFields(normalized);
  normalized.values.push(...calculated.values);
  normalized.calculationErrors = calculated.errors;
  for (const instance of normalized.instances) instance.completed = instanceContractComplete(normalized, instance);
  return normalized;
}

const fieldTypeLabel = (type) => FIELD_TYPES.find((entry) => entry.value === type)?.label ?? type;
const fieldRoleLabel = (role) => FIELD_ROLES.find((entry) => entry.value === role)?.label ?? role;
const namingConventionLabel = (value) => NAMING_CONVENTIONS.find((entry) => entry.value === value)?.label ?? value;

const indexWorkspace = (state) => ({
  templates: new Map(state.templates.map((entry) => [entry.id, entry])),
  fields: new Map(state.fields.map((entry) => [entry.id, entry])),
  instances: new Map(state.instances.map((entry) => [entry.id, entry])),
  attachments: new Map(state.attachments.map((entry) => [entry.id, entry])),
  inboxFiles: new Map(state.inboxFiles.map((entry) => [entry.id, entry])),
  sources: new Map(state.sources.map((entry) => [entry.id, entry])),
  analyses: new Map(state.analyses.map((entry) => [entry.id, entry])),
});

function templateLineage(state, templateId) {
  const templates = indexWorkspace(state).templates;
  const lineage = [];
  const seen = new Set();
  let current = templates.get(templateId);
  while (current) {
    if (seen.has(current.id)) throw new WorkspaceError(`Template inheritance contains a cycle at ${current.name}.`);
    seen.add(current.id);
    lineage.unshift(current);
    current = current.parentId ? templates.get(current.parentId) : null;
  }
  return lineage;
}

function templateDescendantIds(state, templateId, includeSelf = true, options = {}) {
  const root = state.templates.find((template) => template.id === templateId);
  const kind = options.kind ?? templateKindOf(root);
  const includesKind = (template) => kind === "all" || templateKindOf(template) === kind;
  const ids = new Set([templateId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const template of state.templates) {
      if (includesKind(template) && ids.has(template.parentId) && !ids.has(template.id)) {
        ids.add(template.id);
        changed = true;
      }
    }
  }
  if (!includeSelf) ids.delete(templateId);
  return ids;
}

function effectiveTemplateFields(state, templateId) {
  const fields = indexWorkspace(state).fields;
  const lineage = templateLineage(state, templateId);
  const result = [];
  const seen = new Set();
  for (const template of lineage) {
    for (const assignment of state.templateFields.filter((entry) => entry.templateId === template.id).sort(byPosition)) {
      if (seen.has(assignment.fieldId)) continue;
      const definition = fields.get(assignment.fieldId);
      if (!definition) continue;
      seen.add(assignment.fieldId);
      result.push({ ...definition, required: assignment.required || definition.required, inherited: template.id !== templateId, originTemplateId: assignment.originTemplateId || template.id, contractTemplateId: template.id, position: result.length });
    }
  }
  return result;
}

function directTemplateFields(state, templateId) {
  const fields = indexWorkspace(state).fields;
  return state.templateFields.filter((entry) => entry.templateId === templateId).sort(byPosition)
    .map((assignment) => ({ ...fields.get(assignment.fieldId), ...assignment }))
    .filter((entry) => entry.id);
}

/** Templates that can become the direct introduction point for one assignment. */
function fieldIntroductionDestinations(state, fieldId, fromTemplateId) {
  const hasSource = state.templateFields.some((entry) => entry.templateId === fromTemplateId && entry.fieldId === fieldId);
  if (!hasSource) return [];
  const remainingIntroductions = new Set(state.templateFields
    .filter((entry) => entry.fieldId === fieldId && entry.templateId !== fromTemplateId)
    .map((entry) => entry.templateId));
  return userTemplates(state).filter((template) => {
    if (template.id === fromTemplateId) return false;
    return !templateLineage(state, template.id).some((ancestor) => remainingIntroductions.has(ancestor.id));
  }).sort((left, right) => left.name.localeCompare(right.name) || left.id.localeCompare(right.id));
}

function fieldUsage(state, fieldId) {
  const directIds = new Set(state.templateFields.filter((entry) => entry.fieldId === fieldId).map((entry) => entry.templateId));
  const inheritedIds = new Set();
  for (const templateId of directIds) for (const id of templateDescendantIds(state, templateId)) inheritedIds.add(id);
  const populatedIds = new Set(state.values
    .filter((entry) => entry.fieldId === fieldId && !entry.error && !isBlankFieldValue(entry.value))
    .map((entry) => entry.instanceId));
  return {
    directTemplates: state.templates.filter((entry) => directIds.has(entry.id)),
    templates: state.templates.filter((entry) => inheritedIds.has(entry.id)),
    instances: state.instances.filter((entry) => inheritedIds.has(entry.templateId)),
    populatedInstances: state.instances.filter((entry) => populatedIds.has(entry.id)),
    dependentFunctions: state.fields.filter((entry) => entry.type === "function" && formulaDependencies(entry.formula).includes(fieldId)),
    analyses: state.analyses.filter((entry) => analysisFieldDependencies(entry).includes(fieldId)),
  };
}

function instanceValue(state, instanceId, fieldId) {
  return state.values.find((entry) => entry.instanceId === instanceId && entry.fieldId === fieldId)?.value ?? null;
}

function instanceValueRecord(state, instanceId, fieldId) {
  return state.values.find((entry) => entry.instanceId === instanceId && entry.fieldId === fieldId) ?? null;
}

function instanceCalculationError(state, instanceId, fieldId) {
  return instanceValueRecord(state, instanceId, fieldId)?.error ?? "";
}

function isBlankFieldValue(value) {
  return value === null
    || value === undefined
    || (typeof value === "string" && value.trim() === "")
    || (Array.isArray(value) && value.length === 0);
}

/** Completion is a live consequence of the entire effective Field contract. */
function instanceContractComplete(state, instanceOrId) {
  const instance = typeof instanceOrId === "string"
    ? state.instances.find((entry) => entry.id === instanceOrId)
    : instanceOrId;
  if (!instance) return false;
  const fields = effectiveTemplateFields(state, instance.templateId);
  return fields.every((field) => !isBlankFieldValue(instanceValue(state, instance.id, field.id))
    && !instanceCalculationError(state, instance.id, field.id));
}

function baseScope(state, templateId) {
  const templateIds = templateDescendantIds(state, templateId);
  return {
    templates: state.templates.filter((entry) => templateIds.has(entry.id)),
    fields: effectiveTemplateFields(state, templateId),
    instances: state.instances.filter((entry) => templateIds.has(entry.templateId)).sort(compareInstancesByCreation),
  };
}

/**
 * Build the recursive row groups for a Base. A node contains only Instances whose
 * exact Template is that node; descendants are represented only by child nodes.
 */
function groupedBaseScope(state, templateId, matchingInstanceIds = null) {
  const scope = baseScope(state, templateId);
  const allowed = matchingInstanceIds instanceof Set
    ? matchingInstanceIds
    : matchingInstanceIds
      ? new Set(matchingInstanceIds)
      : null;
  const scopedInstances = allowed
    ? scope.instances.filter((instance) => allowed.has(instance.id))
    : scope.instances;
  const byTemplate = new Map();
  for (const instance of scopedInstances) {
    const exact = byTemplate.get(instance.templateId) ?? [];
    exact.push(instance);
    byTemplate.set(instance.templateId, exact);
  }

  const buildNode = (template, keepRoot = false) => {
    const children = childrenOf(state, template.id, { kind: templateKindOf(template) })
      .map((child) => buildNode(child))
      .filter(Boolean);
    const instances = [...(byTemplate.get(template.id) ?? [])].sort(compareInstancesByCreation);
    if (!keepRoot && !instances.length && !children.length) return null;
    return {
      template,
      instances,
      children,
      totalInstances: instances.length + children.reduce((total, child) => total + child.totalInstances, 0),
    };
  };

  const rootTemplate = state.templates.find((template) => template.id === templateId);
  return {
    ...scope,
    instances: scopedInstances,
    root: rootTemplate ? buildNode(rootTemplate, true) : null,
  };
}

/**
 * Build the workspace-wide Instance index as one pruned group for each populated
 * root Template branch. Each node keeps only its exact-Template Instances; the
 * shared Base grouping rules retain populated ancestors and sort rows newest
 * first with a stable ID tie-breaker.
 */
function groupedWorkspaceInstances(state) {
  return hierarchyRoots(state)
    .map((template) => groupedBaseScope(state, template.id).root)
    .filter((node) => node && node.totalInstances > 0);
}

/** Intrinsic records use the same Base grouping rules without entering the user ontology tree. */
function groupedIntrinsicWorkspaceInstances(state) {
  return intrinsicHierarchyRoots(state)
    .map((template) => groupedBaseScope(state, template.id).root)
    .filter((node) => node && node.totalInstances > 0);
}

function fieldAllowsInstance(state, fieldOrId, instanceOrId) {
  const field = typeof fieldOrId === "string"
    ? state.fields.find((entry) => entry.id === fieldOrId)
    : fieldOrId;
  const instance = typeof instanceOrId === "string"
    ? state.instances.find((entry) => entry.id === instanceOrId)
    : instanceOrId;
  if (!field || !instance || !["link", "linkList"].includes(field.type)) return false;
  if (!field.allowedTargetTemplateId) return false;
  return templateDescendantIds(state, field.allowedTargetTemplateId).has(instance.templateId);
}

function eligibleLinkTargets(state, fieldOrId) {
  const field = typeof fieldOrId === "string"
    ? state.fields.find((entry) => entry.id === fieldOrId)
    : fieldOrId;
  if (!field?.allowedTargetTemplateId || !["link", "linkList"].includes(field.type)) return [];
  const templateIds = templateDescendantIds(state, field.allowedTargetTemplateId);
  return state.instances
    .filter((instance) => templateIds.has(instance.templateId))
    .sort((left, right) => left.name.localeCompare(right.name) || left.id.localeCompare(right.id));
}

function linkedInstanceIds(value) {
  return (Array.isArray(value) ? value : [value]).map((candidate) => {
    if (candidate && typeof candidate === "object") {
      return text(candidate.instanceId ?? candidate.instance_id ?? candidate.id);
    }
    return String(candidate ?? "");
  }).filter(Boolean);
}

function relationshipConnections(state) {
  const fields = new Map(state.fields.map((field) => [field.id, field]));
  const instances = new Map(state.instances.map((instance) => [instance.id, instance]));
  const effectiveFieldIds = new Map();
  const edges = [];

  for (const valueRecord of state.values) {
    const field = fields.get(valueRecord.fieldId);
    const source = instances.get(valueRecord.instanceId);
    if (!field || !source || !["link", "linkList"].includes(field.type)) continue;
    if (!effectiveFieldIds.has(source.templateId)) {
      effectiveFieldIds.set(source.templateId, new Set(
        effectiveTemplateFields(state, source.templateId).map((candidate) => candidate.id),
      ));
    }
    if (!effectiveFieldIds.get(source.templateId).has(field.id)) continue;
    for (const targetInstanceId of linkedInstanceIds(valueRecord.value)) {
      if (!instances.has(targetInstanceId)) continue;
      edges.push({
        id: `field:${source.id}:${targetInstanceId}:${field.id}`,
        sourceInstanceId: source.id,
        targetInstanceId,
        kind: "field",
        fieldId: field.id,
        relationKind: field.type,
        label: field.name,
        provenance: { fieldId: field.id, fieldName: field.name },
      });
    }
  }

  for (const relationship of array(state.derivedRelationships)) {
    if (!instances.has(relationship.sourceInstanceId) || !instances.has(relationship.targetInstanceId)) continue;
    edges.push({
      id: relationship.id,
      sourceInstanceId: relationship.sourceInstanceId,
      targetInstanceId: relationship.targetInstanceId,
      kind: "derived",
      fieldId: relationship.fieldId,
      relationKind: relationship.relationKind || "intrinsic",
      label: relationship.label,
      provenance: clone(relationship.provenance),
    });
  }

  const edgeKey = (edge) => [
    edge.sourceInstanceId,
    edge.targetInstanceId,
    edge.kind === "field" ? "0" : "1",
    edge.fieldId,
    edge.relationKind,
    edge.id,
  ].join("\u0000");
  edges.sort((left, right) => edgeKey(left).localeCompare(edgeKey(right)));

  const byPair = new Map();
  for (const edge of edges) {
    const pairKey = `${edge.sourceInstanceId}\u0000${edge.targetInstanceId}`;
    const pair = byPair.get(pairKey) ?? [];
    if (!pair.some((candidate) => edgeKey(candidate) === edgeKey(edge))) pair.push(edge);
    byPair.set(pairKey, pair);
  }

  return [...byPair.values()].map((relationships) => {
    const primary = relationships[0];
    const fieldIds = [...new Set(relationships.map((edge) => edge.fieldId).filter(Boolean))].sort();
    return {
      sourceInstanceId: primary.sourceInstanceId,
      targetInstanceId: primary.targetInstanceId,
      kind: primary.kind,
      fieldId: fieldIds[0] ?? "",
      fieldIds,
      relationKind: primary.relationKind,
      label: primary.label,
      provenance: clone(primary.provenance),
      relationships: relationships.map((edge) => ({ ...edge, provenance: clone(edge.provenance) })),
    };
  }).sort((left, right) => left.sourceInstanceId.localeCompare(right.sourceInstanceId)
    || left.targetInstanceId.localeCompare(right.targetInstanceId)
    || left.kind.localeCompare(right.kind)
    || left.fieldId.localeCompare(right.fieldId));
}

function relationshipPathKey(path) {
  return `${path.instanceIds.join("\u0000")}\u0001${path.steps.map((step) => (
    `${step.kind}:${step.fieldIds.join(",")}:${step.relationKind}:${step.label}`
  )).join("\u0000")}`;
}

/**
 * Traverse every incoming explicit and derived relationship with breadth-first
 * search. Each Instance appears at its shortest depth only; every equal-length
 * provenance path is retained in deterministic order, cycles cannot re-enter
 * an already shorter path, and a stable first path remains available to legacy UI.
 */
function embeddedBaseScopes(state, targetInstanceId) {
  const target = state.instances.find((instance) => instance.id === targetInstanceId);
  if (!target) return [];
  const instances = new Map(state.instances.map((instance) => [instance.id, instance]));
  const incoming = new Map();
  for (const connection of relationshipConnections(state)) {
    const relationships = incoming.get(connection.targetInstanceId) ?? [];
    relationships.push(connection);
    incoming.set(connection.targetInstanceId, relationships);
  }
  for (const relationships of incoming.values()) {
    relationships.sort((left, right) => left.sourceInstanceId.localeCompare(right.sourceInstanceId)
      || left.kind.localeCompare(right.kind)
      || left.fieldId.localeCompare(right.fieldId));
  }

  const bestDepths = new Map([[target.id, 0]]);
  const queue = [target.id];
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const currentId = queue[cursor];
    const currentDepth = bestDepths.get(currentId);
    for (const connection of incoming.get(currentId) ?? []) {
      const sourceId = connection.sourceInstanceId;
      if (!instances.has(sourceId)) continue;
      const candidateDepth = currentDepth + 1;
      const existingDepth = bestDepths.get(sourceId);
      if (existingDepth !== undefined && existingDepth <= candidateDepth) continue;
      bestDepths.set(sourceId, candidateDepth);
      queue.push(sourceId);
    }
  }

  // Once shortest depths are known, every edge from depth N to N-1 forms a
  // finite acyclic shortest-path graph even when the source relationships cycle.
  // Materialize every path through that graph so converging provenance is not
  // lost while each Instance itself remains globally deduplicated.
  const outgoing = new Map();
  for (const relationships of incoming.values()) {
    for (const connection of relationships) {
      const connections = outgoing.get(connection.sourceInstanceId) ?? [];
      connections.push(connection);
      outgoing.set(connection.sourceInstanceId, connections);
    }
  }
  for (const connections of outgoing.values()) {
    connections.sort((left, right) => left.targetInstanceId.localeCompare(right.targetInstanceId)
      || left.kind.localeCompare(right.kind)
      || left.fieldId.localeCompare(right.fieldId));
  }
  const shortestPathsByInstance = new Map([[
    target.id,
    [{ depth: 0, sourceInstanceId: target.id, targetInstanceId: target.id, instanceIds: [target.id], steps: [] }],
  ]]);
  const orderedInstances = [...bestDepths]
    .filter(([instanceId]) => instanceId !== target.id)
    .sort((left, right) => left[1] - right[1] || left[0].localeCompare(right[0]));
  for (const [sourceId, depth] of orderedInstances) {
    const candidates = new Map();
    for (const connection of outgoing.get(sourceId) ?? []) {
      if (bestDepths.get(connection.targetInstanceId) !== depth - 1) continue;
      for (const tail of shortestPathsByInstance.get(connection.targetInstanceId) ?? []) {
        const candidate = {
          depth,
          sourceInstanceId: sourceId,
          targetInstanceId: target.id,
          instanceIds: [sourceId, ...tail.instanceIds],
          steps: [{
            ...connection,
            relationships: connection.relationships.map((edge) => ({ ...edge, provenance: clone(edge.provenance) })),
          }, ...tail.steps],
        };
        candidates.set(relationshipPathKey(candidate), candidate);
      }
    }
    shortestPathsByInstance.set(sourceId, [...candidates.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([, path]) => path));
  }
  bestDepths.delete(target.id);

  const groups = new Map();
  for (const [instanceId, depth] of bestDepths) {
    const source = instances.get(instanceId);
    if (!source || !state.templates.some((template) => template.id === source.templateId)) continue;
    const paths = shortestPathsByInstance.get(instanceId) ?? [];
    const path = paths[0];
    if (!path) continue;
    const key = `${depth}\u0000${source.templateId}`;
    const group = groups.get(key) ?? {
      templateId: source.templateId,
      depth,
      instanceIds: new Set(),
      fieldIds: new Set(),
      relationshipFieldIdsByInstance: new Map(),
      relationshipDepthByInstance: new Map(),
      relationshipPathsByInstance: new Map(),
      shortestRelationshipPathsByInstance: new Map(),
    };
    group.instanceIds.add(source.id);
    const sourceFieldIds = [...new Set(paths.flatMap((candidate) => candidate.steps[0]?.fieldIds ?? []))].sort();
    for (const fieldId of sourceFieldIds) group.fieldIds.add(fieldId);
    group.relationshipFieldIdsByInstance.set(source.id, sourceFieldIds);
    group.relationshipDepthByInstance.set(source.id, depth);
    group.relationshipPathsByInstance.set(source.id, path);
    group.shortestRelationshipPathsByInstance.set(source.id, paths);
    groups.set(key, group);
  }

  return [...groups.values()].map((group) => {
    const scope = groupedBaseScope(state, group.templateId, group.instanceIds);
    const paths = [...group.shortestRelationshipPathsByInstance.values()].flat()
      .sort((left, right) => left.sourceInstanceId.localeCompare(right.sourceInstanceId)
        || relationshipPathKey(left).localeCompare(relationshipPathKey(right)));
    return {
      ...scope,
      targetInstance: target,
      depth: group.depth,
      direct: group.depth === 1,
      fieldIds: [...group.fieldIds].sort(),
      relationshipFieldIdsByInstance: group.relationshipFieldIdsByInstance,
      relationshipDepthByInstance: group.relationshipDepthByInstance,
      relationshipPathsByInstance: group.relationshipPathsByInstance,
      shortestRelationshipPathsByInstance: group.shortestRelationshipPathsByInstance,
      paths,
    };
  }).filter((group) => group.instances.length)
    .sort((left, right) => left.depth - right.depth
      || left.root.template.name.localeCompare(right.root.template.name)
      || left.root.template.id.localeCompare(right.root.template.id));
}

function hierarchyKind(options, fallback = "user") {
  if (typeof options === "string") return options;
  if (options?.includeIntrinsic) return "all";
  return options?.kind ?? fallback;
}

/** User ontology roots by default. Intrinsic roots are intentionally separate. */
function hierarchyRoots(state, options = {}) {
  const kind = hierarchyKind(options);
  const templates = state.templates.filter((entry) => kind === "all" || templateKindOf(entry) === kind);
  const existing = new Set(templates.map((entry) => entry.id));
  return templates.filter((entry) => !entry.parentId || !existing.has(entry.parentId))
    .sort((left, right) => left.name.localeCompare(right.name) || left.id.localeCompare(right.id));
}

function intrinsicHierarchyRoots(state) {
  return hierarchyRoots(state, { kind: "intrinsic" });
}

/** User ontology children by default. */
function childrenOf(state, templateId, options = {}) {
  const kind = hierarchyKind(options);
  return state.templates.filter((entry) => entry.parentId === templateId && (kind === "all" || templateKindOf(entry) === kind))
    .sort((left, right) => left.name.localeCompare(right.name) || left.id.localeCompare(right.id));
}

function intrinsicChildrenOf(state, templateId) {
  return childrenOf(state, templateId, { kind: "intrinsic" });
}

function searchWorkspace(state, query) {
  const needle = text(query).trim().toLocaleLowerCase();
  if (!needle) return [];
  const rank = (name, definition = "") => {
    const title = name.toLocaleLowerCase();
    const body = definition.toLocaleLowerCase();
    if (title === needle) return 0;
    if (title.startsWith(needle)) return 1;
    if (title.includes(needle)) return 2;
    if (body.includes(needle)) return 3;
    return 99;
  };
  return [
    ...state.templates.map((entry) => ({ ...entry, templateKind: entry.kind, kind: "template", score: rank(entry.name, entry.definition) })),
    ...state.fields.map((entry) => ({ ...entry, kind: "field", score: rank(entry.name, entry.definition) })),
    ...state.instances.map((entry) => ({ ...entry, kind: "instance", score: rank(entry.name, entry.notes) })),
    ...state.analyses.map((entry) => ({ ...entry, kind: "analysis", score: rank(entry.name, entry.description) })),
  ].filter((entry) => entry.score < 99)
    .sort((left, right) => left.score - right.score || left.name.localeCompare(right.name)).slice(0, 60);
}

function objectByKind(state, kind, id) {
  const collection = { template: state.templates, intrinsicTemplate: state.templates, field: state.fields, instance: state.instances, attachment: state.attachments, source: state.sources, analysis: state.analyses }[kind];
  return collection?.find((entry) => entry.id === id) ?? null;
}

function newId(prefix) {
  const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${id}`;
}

/** Browser preview only. The desktop always commits through the SQLite repository. */
function applyLocalOperation(inputState, operation) {
  const next = clone(normalizeWorkspaceState(inputState));
  const completionBefore = new Map(next.instances.map((instance) => [instance.id, instance.completed]));
  next.values = next.values.filter((entry) => !entry.derived);
  next.calculationErrors = [];
  const now = new Date().toISOString();
  const op = operation ?? {};
  const unique = (collection, name, exceptId = "") => {
    if (collection.some((entry) => entry.id !== exceptId && entry.name.toLocaleLowerCase() === name.toLocaleLowerCase())) throw new WorkspaceError(`The name “${name}” is already in use.`);
  };
  const templateById = (templateId) => next.templates.find((entry) => entry.id === templateId);
  const intrinsicInstance = (instance) => Boolean(instance?.systemManaged || isIntrinsicTemplate(templateById(instance?.templateId)));
  const requireUserTemplate = (templateId) => {
    const template = templateById(templateId);
    if (!template) throw new WorkspaceError("Template not found.");
    if (isIntrinsicTemplate(template)) throw new WorkspaceError("Intrinsic Templates are managed automatically by Clade.");
    return template;
  };
  const requireUserInstance = (instanceId) => {
    const instance = next.instances.find((entry) => entry.id === instanceId);
    if (!instance) throw new WorkspaceError("Instance not found.");
    if (intrinsicInstance(instance)) throw new WorkspaceError("Intrinsic Instances are managed automatically by Clade.");
    return instance;
  };
  const name = () => {
    const value = text(op.name).trim();
    if (!value) throw new WorkspaceError("A name is required.");
    return value;
  };
  let objectKind = "";
  let objectId = "";
  let summary = "";
  switch (op.kind) {
    case "renameWorkspace": {
      const value = name();
      next.workspace.name = value;
      next.workspace.updatedAt = now;
      objectKind = "workspace"; objectId = next.workspace.id; summary = `Renamed workspace to “${value}”.`; break;
    }
    case "createTemplate": {
      const value = name(); unique(userTemplates(next), value); objectKind = "template"; objectId = op.id || newId("template");
      const parentId = text(op.parentTemplateId ?? op.parentId);
      if (parentId) requireUserTemplate(parentId);
      next.templates.push({ id: objectId, name: value, definition: text(op.definition), kind: "user", intrinsicKey: "", parentId, namingConvention: text(op.namingConvention, "unique"), version: 1, createdAt: now, updatedAt: now });
      summary = `Created Template “${value}”.`; break;
    }
    case "updateTemplate":
    case "setTemplateParent": {
      const entry = requireUserTemplate(op.templateId);
      if (op.name !== undefined) { const value = name(); unique(userTemplates(next), value, entry.id); entry.name = value; }
      if (op.definition !== undefined) entry.definition = text(op.definition);
      if (op.parentTemplateId !== undefined || op.parentId !== undefined) {
        const parentId = text(op.parentTemplateId ?? op.parentId);
        if (parentId === entry.id || templateDescendantIds(next, entry.id, false).has(parentId)) throw new WorkspaceError("A Template cannot inherit from itself or one of its descendants.");
        if (parentId) requireUserTemplate(parentId);
        entry.parentId = parentId;
      }
      if (op.namingConvention !== undefined) entry.namingConvention = text(op.namingConvention);
      entry.version += 1; entry.updatedAt = now; objectKind = "template"; objectId = entry.id; summary = `Updated Template “${entry.name}”.`; break;
    }
    case "deleteTemplate": {
      const entry = requireUserTemplate(op.templateId);
      if (next.templates.some((item) => item.parentId === entry.id) || next.instances.some((item) => item.templateId === entry.id)) throw new WorkspaceError("This Template still has descendants or Instances.");
      if (next.analyses.some((analysis) => analysis.sourceTemplateId === entry.id)) throw new WorkspaceError("This Template is still used as an Analysis source.");
      next.templates = next.templates.filter((item) => item.id !== entry.id); next.templateFields = next.templateFields.filter((item) => item.templateId !== entry.id);
      objectKind = "template"; objectId = entry.id; summary = `Deleted Template “${entry.name}”.`; break;
    }
    case "createFunctionField":
    case "createField": {
      const value = name(); unique(next.fields, value); objectKind = "field"; objectId = op.id || newId("field");
      if (op.templateId) requireUserTemplate(op.templateId);
      const type = op.kind === "createFunctionField" ? "function" : normaliseFieldType(op.fieldType ?? op.type);
      const allowedTargetTemplateId = ["link", "linkList"].includes(type)
        ? text(op.allowedTargetTemplateId ?? op.allowed_target_template_id)
        : "";
      if (["link", "linkList"].includes(type) && !next.templates.some((entry) => entry.id === allowedTargetTemplateId)) {
        throw new WorkspaceError("Link Fields require an allowed target Template.");
      }
      const resultType = type === "function" ? normalizeFunctionResultType(op.functionResultType ?? op.function_result_type ?? op.resultType ?? op.result_type, "number") : type;
      next.fields.push({
        id: objectId,
        name: value,
        definition: text(op.definition),
        type,
        resultType,
        formula: type === "function" ? normalizeFormula(op.formula ?? op.formulaJson ?? op.formula_json) : null,
        displayFormat: text(op.displayFormat ?? op.display_format, type === "function" && resultType === "duration" ? "duration" : ""),
        role: normaliseRole(op.role),
        required: Boolean(op.required),
        allowedTargetTemplateId,
        createdAt: now,
        updatedAt: now,
      });
      if (op.templateId) next.templateFields.push({ templateId: op.templateId, fieldId: objectId, position: Number(op.position ?? next.templateFields.filter((entry) => entry.templateId === op.templateId).length), required: Boolean(op.required), originTemplateId: op.templateId });
      summary = `Created Field “${value}”.`; break;
    }
    case "updateFunctionField":
    case "updateField": {
      const entry = next.fields.find((item) => item.id === op.fieldId); if (!entry) throw new WorkspaceError("Field not found.");
      if (op.name !== undefined) { const value = name(); unique(next.fields, value, entry.id); entry.name = value; }
      if (op.definition !== undefined) entry.definition = text(op.definition);
      if (op.kind === "updateFunctionField") entry.type = "function";
      else if (op.fieldType !== undefined || op.type !== undefined) entry.type = normaliseFieldType(op.fieldType ?? op.type);
      if (op.role !== undefined) entry.role = normaliseRole(op.role);
      if (op.required !== undefined) entry.required = Boolean(op.required);
      if (entry.type === "function") {
        entry.resultType = normalizeFunctionResultType(op.functionResultType ?? op.function_result_type ?? op.resultType ?? op.result_type ?? entry.resultType, "number");
        if (op.formula !== undefined || op.formulaJson !== undefined || op.formula_json !== undefined) {
          entry.formula = normalizeFormula(op.formula ?? op.formulaJson ?? op.formula_json);
        }
        if (op.displayFormat !== undefined || op.display_format !== undefined) entry.displayFormat = text(op.displayFormat ?? op.display_format);
        if (!entry.displayFormat && entry.resultType === "duration") entry.displayFormat = "duration";
        entry.allowedTargetTemplateId = "";
        next.values = next.values.filter((record) => record.fieldId !== entry.id);
      } else if (["link", "linkList"].includes(entry.type)) {
        entry.resultType = entry.type;
        entry.formula = null;
        entry.displayFormat = "";
        if (op.allowedTargetTemplateId !== undefined || op.allowed_target_template_id !== undefined) {
          entry.allowedTargetTemplateId = text(op.allowedTargetTemplateId ?? op.allowed_target_template_id);
        }
        if (!next.templates.some((template) => template.id === entry.allowedTargetTemplateId)) {
          throw new WorkspaceError("Link Fields require an allowed target Template.");
        }
        for (const record of next.values.filter((candidate) => candidate.fieldId === entry.id)) {
          const ids = Array.isArray(record.value) ? record.value : [record.value];
          if (ids.some((id) => !fieldAllowsInstance(next, entry, String(id)))) {
            throw new WorkspaceError("The new target Template would invalidate an existing linked value.");
          }
        }
      } else {
        entry.resultType = entry.type;
        entry.formula = null;
        entry.displayFormat = "";
        entry.allowedTargetTemplateId = "";
      }
      entry.updatedAt = now; objectKind = "field"; objectId = entry.id; summary = `Updated Field “${entry.name}” everywhere.`; break;
    }
    case "addTemplateField": {
      requireUserTemplate(op.templateId);
      if (!next.fields.some((entry) => entry.id === op.fieldId)) throw new WorkspaceError("Template or Field not found.");
      if (!next.templateFields.some((entry) => entry.templateId === op.templateId && entry.fieldId === op.fieldId)) {
        const direct = next.templateFields.filter((entry) => entry.templateId === op.templateId);
        next.templateFields.push({ templateId: op.templateId, fieldId: op.fieldId, position: Number(op.position ?? direct.length), required: Boolean(op.required), originTemplateId: op.templateId });
      }
      objectKind = "field"; objectId = op.fieldId; summary = "Added Field to Template contract."; break;
    }
    case "removeTemplateField": {
      requireUserTemplate(op.templateId);
      next.templateFields = next.templateFields.filter((entry) => !(entry.templateId === op.templateId && entry.fieldId === op.fieldId));
      objectKind = "field"; objectId = op.fieldId; summary = "Removed Field from Template contract."; break;
    }
    case "reorderTemplateField": {
      requireUserTemplate(op.templateId);
      const direct = next.templateFields.filter((entry) => entry.templateId === op.templateId).sort(byPosition);
      const index = direct.findIndex((entry) => entry.fieldId === op.fieldId); const target = Math.max(0, Math.min(direct.length - 1, Number(op.position)));
      if (index >= 0) { const [moved] = direct.splice(index, 1); direct.splice(target, 0, moved); direct.forEach((entry, position) => { entry.position = position; }); }
      objectKind = "template"; objectId = op.templateId; summary = "Reordered the Template Field contract."; break;
    }
    case "moveFieldIntroduction": {
      const field = next.fields.find((entry) => entry.id === op.fieldId);
      const fromTemplate = requireUserTemplate(op.fromTemplateId);
      const toTemplate = requireUserTemplate(op.toTemplateId);
      if (!field) throw new WorkspaceError("Field or Template not found.");
      if (fromTemplate.id === toTemplate.id) throw new WorkspaceError("Choose a different destination Template.");
      const assignmentIndex = next.templateFields.findIndex((entry) => entry.templateId === fromTemplate.id && entry.fieldId === field.id);
      if (assignmentIndex < 0) throw new WorkspaceError("The selected Template does not directly introduce this Field.");
      if (next.templateFields.some((entry) => entry.templateId === toTemplate.id && entry.fieldId === field.id)) {
        throw new WorkspaceError("The destination Template already directly introduces this Field.");
      }
      const [assignment] = next.templateFields.splice(assignmentIndex, 1);
      if (effectiveTemplateFields(next, toTemplate.id).some((entry) => entry.id === field.id)) {
        throw new WorkspaceError("The destination Template already inherits this Field through another introduction.");
      }
      const destinationAssignments = next.templateFields.filter((entry) => entry.templateId === toTemplate.id).sort(byPosition);
      const position = Number.isFinite(Number(op.position))
        ? Math.max(0, Math.min(destinationAssignments.length, Number(op.position)))
        : destinationAssignments.length;
      for (const entry of destinationAssignments) if (entry.position >= position) entry.position += 1;
      next.templateFields.push({ ...assignment, templateId: toTemplate.id, originTemplateId: toTemplate.id, position });
      const orphaned = next.values.filter((record) => record.fieldId === field.id).filter((record) => {
        const instance = next.instances.find((entry) => entry.id === record.instanceId);
        return instance && !effectiveTemplateFields(next, instance.templateId).some((entry) => entry.id === field.id);
      });
      if (orphaned.length) {
        throw new WorkspaceError(`This move would strand ${orphaned.length} populated Field ${orphaned.length === 1 ? "value" : "values"}.`);
      }
      fromTemplate.version += 1;
      fromTemplate.updatedAt = now;
      toTemplate.version += 1;
      toTemplate.updatedAt = now;
      objectKind = "field"; objectId = field.id; summary = `Moved “${field.name}” from “${fromTemplate.name}” to “${toTemplate.name}”.`; break;
    }
    case "deleteField": {
      const entry = next.fields.find((item) => item.id === op.fieldId); if (!entry) throw new WorkspaceError("Field not found.");
      next.fields = next.fields.filter((item) => item.id !== entry.id); next.templateFields = next.templateFields.filter((item) => item.fieldId !== entry.id); next.values = next.values.filter((item) => item.fieldId !== entry.id);
      objectKind = "field"; objectId = entry.id; summary = `Deleted Field “${entry.name}”.`; break;
    }
    case "createInstance": {
      requireUserTemplate(op.templateId);
      let value = text(op.name).trim();
      if (!value) {
        const root = templateLineage(next, op.templateId)[0];
        if (root?.namingConvention !== "generated") throw new WorkspaceError("A name is required.");
        let sequence = next.instances.length + 1;
        value = `Generated Instance ${sequence}`;
        while (next.instances.some((entry) => entry.name === value)) value = `Generated Instance ${++sequence}`;
      }
      unique(next.instances.filter((entry) => !intrinsicInstance(entry)), value);
      objectKind = "instance"; objectId = op.id || newId("instance"); next.instances.push({ id: objectId, name: value, templateId: op.templateId, notes: text(op.notes), completed: false, storageKind: "standard", createdAt: now, updatedAt: now });
      summary = `Created Instance “${value}”.`; break;
    }
    case "updateInstance":
    case "reclassifyInstance": {
      const entry = requireUserInstance(op.instanceId);
      if (op.name !== undefined) { const value = name(); unique(next.instances.filter((candidate) => !intrinsicInstance(candidate)), value, entry.id); entry.name = value; }
      if (op.notes !== undefined) entry.notes = text(op.notes);
      if (op.templateId !== undefined) { requireUserTemplate(op.templateId); entry.templateId = text(op.templateId); }
      if (op.completed !== undefined) entry.completed = Boolean(op.completed);
      entry.updatedAt = now; objectKind = "instance"; objectId = entry.id; summary = `Updated Instance “${entry.name}”.`; break;
    }
    case "setInstanceValue": {
      const source = requireUserInstance(op.instanceId);
      const field = next.fields.find((entry) => entry.id === op.fieldId);
      if (!field) throw new WorkspaceError("Instance or Field not found.");
      if (field.type === "function") throw new WorkspaceError("Function Fields are calculated and cannot be edited directly.");
      if (!effectiveTemplateFields(next, source.templateId).some((entry) => entry.id === field.id)) {
        throw new WorkspaceError("This Field is not part of the Instance's effective Template contract.");
      }
      if (["link", "linkList"].includes(field.type)) {
        const ids = field.type === "linkList" ? array(op.value).map(String) : [String(op.value ?? "")];
        if (!ids.length || ids.some((id) => !fieldAllowsInstance(next, field, id))) {
          throw new WorkspaceError(`Every linked value must be an Instance of the allowed target Template or one of its descendants.`);
        }
      }
      const existing = next.values.find((entry) => entry.instanceId === op.instanceId && entry.fieldId === op.fieldId);
      if (existing) existing.value = clone(op.value); else next.values.push({ instanceId: op.instanceId, fieldId: op.fieldId, value: clone(op.value) });
      objectKind = "instance"; objectId = op.instanceId; summary = "Updated an Instance value."; break;
    }
    case "clearInstanceValue": {
      requireUserInstance(op.instanceId);
      const field = next.fields.find((entry) => entry.id === op.fieldId);
      if (field?.type === "function") throw new WorkspaceError("Function Fields are calculated and cannot be edited directly.");
      next.values = next.values.filter((entry) => !(entry.instanceId === op.instanceId && entry.fieldId === op.fieldId)); objectKind = "instance"; objectId = op.instanceId; summary = "Cleared an Instance value."; break;
    }
    case "deleteInstance": {
      const entry = requireUserInstance(op.instanceId);
      next.instances = next.instances.filter((item) => item.id !== entry.id); next.values = next.values.filter((item) => item.instanceId !== entry.id); next.sources = next.sources.filter((item) => item.instanceId !== entry.id);
      next.derivedRelationships = next.derivedRelationships.filter((relationship) => relationship.sourceInstanceId !== entry.id && relationship.targetInstanceId !== entry.id);
      objectKind = "instance"; objectId = entry.id; summary = `Deleted Instance “${entry.name}”.`; break;
    }
    case "createAnalysis": {
      const value = name(); unique(next.analyses, value); objectKind = "analysis"; objectId = op.id || newId("analysis");
      const candidate = normalizeAnalysis({
        id: objectId,
        name: value,
        description: text(op.description ?? op.definition),
        sourceTemplateId: text(op.sourceTemplateId ?? op.source_template_id ?? op.templateId),
        definition: op.configuration ?? op.analysisDefinition ?? op.definitionJson ?? op.definition_json ?? op.analysis ?? op.definition,
        createdAt: now,
        updatedAt: now,
      });
      if (!candidate) throw new WorkspaceError("An Analysis requires a source Template and definition.");
      next.analyses.push(candidate);
      summary = `Created Analysis “${value}”.`; break;
    }
    case "updateAnalysis": {
      const entry = next.analyses.find((item) => item.id === op.analysisId); if (!entry) throw new WorkspaceError("Analysis not found.");
      const updatedName = op.name === undefined ? entry.name : name();
      unique(next.analyses, updatedName, entry.id);
      const candidate = normalizeAnalysis({
        ...entry,
        name: updatedName,
        description: op.description === undefined ? entry.description : text(op.description),
        sourceTemplateId: text(op.sourceTemplateId ?? op.source_template_id ?? op.templateId, entry.sourceTemplateId),
        definition: op.configuration ?? op.analysisDefinition ?? op.definitionJson ?? op.definition_json ?? op.definition ?? entry.definition,
        updatedAt: now,
      });
      if (!candidate) throw new WorkspaceError("An Analysis requires a source Template and definition.");
      Object.assign(entry, candidate);
      objectKind = "analysis"; objectId = entry.id; summary = `Updated Analysis “${entry.name}”.`; break;
    }
    case "deleteAnalysis": {
      const entry = next.analyses.find((item) => item.id === op.analysisId); if (!entry) throw new WorkspaceError("Analysis not found.");
      next.analyses = next.analyses.filter((item) => item.id !== entry.id);
      objectKind = "analysis"; objectId = entry.id; summary = `Deleted Analysis “${entry.name}”.`; break;
    }
    default: throw new WorkspaceError(`Unsupported operation: ${op.kind || "unknown"}.`);
  }
  const functionValidation = validateFunctionFieldDefinitions(next);
  if (!functionValidation.valid) throw new WorkspaceError(functionValidation.errors[0].message);
  for (const analysis of next.analyses) {
    const validation = validateAnalysis(next, analysis);
    if (!validation.valid) throw new WorkspaceError(validation.errors[0]);
  }
  next.workspace.revision += 1;
  next.history.unshift({ id: newId("history"), action: op.kind, summary, objectKind, objectId, createdAt: now });
  const materialized = normalizeWorkspaceState(next);
  for (const instance of materialized.instances) {
    if (completionBefore.get(instance.id) !== instance.completed) instance.updatedAt = now;
  }
  return materialized;
}

function previewLocalOperation(state, operation) {
  const before = normalizeWorkspaceState(state);
  const usage = operation?.fieldId ? fieldUsage(before, operation.fieldId) : null;
  const descendants = operation?.templateId ? templateDescendantIds(before, operation.templateId).size : 0;
  const next = applyLocalOperation(before, operation);
  return {
    title: {
      renameWorkspace: "Rename workspace",
      createTemplate: "Create Template", updateTemplate: "Edit Template", deleteTemplate: "Delete Template",
      createField: "Create Field", createFunctionField: "Create Function Field",
      updateField: "Edit Field everywhere", updateFunctionField: "Edit Function Field everywhere", deleteField: "Delete Field",
      addTemplateField: "Add Field to Template", removeTemplateField: "Remove Field from Template",
      moveFieldIntroduction: "Move Field introduction",
      createInstance: "Create Instance", updateInstance: "Edit Instance", deleteInstance: "Delete Instance",
      reclassifyInstance: "Reclassify Instance", setInstanceValue: "Update value", clearInstanceValue: "Clear value",
      createAnalysis: "Create Analysis", updateAnalysis: "Edit Analysis", deleteAnalysis: "Delete Analysis",
    }[operation.kind] ?? "Apply change",
    summary: next.history[0]?.summary ?? "Apply this change.",
    impact: {
      templates: usage?.templates.length ?? descendants,
      fields: operation?.fieldId || ["createField", "createFunctionField"].includes(operation?.kind) ? 1 : 0,
      instances: usage?.instances.length ?? (operation?.instanceId ? 1 : 0),
      populatedValues: usage?.populatedInstances.length ?? 0,
      analyses: usage?.analyses.length ?? (operation?.analysisId || operation?.kind === "createAnalysis" ? 1 : 0),
      incomingLinks: 0,
    },
    destructive: operation.kind.startsWith("delete") || operation.kind === "removeTemplateField",
    operation,
  };
}

const OBJECT_KINDS = Object.freeze({
  WORKSPACE: "workspace",
  TEMPLATE: "template",
  BASE: "base",
  FIELD: "field",
  INSTANCE: "instance",
  ANALYSIS: "analysis",
  CONCEPT: "concept",
});

const workspaceViews = new Set(["home", "templates", "intrinsics", "bases", "fields", "instances", "analytics", "graph", "files", "history"]);

function routeHash(kind, id = "") {
  if (kind === OBJECT_KINDS.WORKSPACE) return `#/${workspaceViews.has(id) ? id : "home"}`;
  return `#/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`;
}

function parseRouteHash(hash) {
  const parts = String(hash ?? "").replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  if (parts.length === 1 && workspaceViews.has(parts[0])) return { kind: OBJECT_KINDS.WORKSPACE, id: parts[0] };
  if (parts.length >= 2 && Object.values(OBJECT_KINDS).includes(parts[0]) && parts[0] !== OBJECT_KINDS.WORKSPACE) return { kind: parts[0], id: parts.slice(1).join("/") };
  return { kind: OBJECT_KINDS.WORKSPACE, id: "home" };
}

function owningWorkspace(kind) {
  return {
    [OBJECT_KINDS.TEMPLATE]: "templates",
    [OBJECT_KINDS.BASE]: "bases",
    [OBJECT_KINDS.FIELD]: "fields",
    [OBJECT_KINDS.INSTANCE]: "instances",
    [OBJECT_KINDS.ANALYSIS]: "analytics",
    [OBJECT_KINDS.CONCEPT]: "fields",
  }[kind] ?? "home";
}

function titleForRoute(state, route) {
  if (route.kind === OBJECT_KINDS.WORKSPACE) return {
    home: state.workspace.name,
    templates: "Templates",
    intrinsics: "Intrinsic Templates",
    bases: "Bases",
    fields: "Field Registry",
    instances: "Instances",
    analytics: "Analytics",
    graph: "Graph",
    files: "Files",
    history: "History",
  }[route.id] ?? state.workspace.name;
  if (route.kind === OBJECT_KINDS.BASE) return `${state.templates.find((entry) => entry.id === route.id)?.name ?? "Template"} Base`;
  if (route.kind === OBJECT_KINDS.CONCEPT) return route.id
    .replace(/^field-type:/, "")
    .replace(/^field-role:/, "")
    .replace(/^naming:/, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2");
  const collection = { template: state.templates, field: state.fields, instance: state.instances, analysis: state.analyses }[route.kind] ?? [];
  return collection.find((entry) => entry.id === route.id)?.name ?? "Not found";
}

function routeExists(state, route) {
  if (route.kind === OBJECT_KINDS.WORKSPACE) return workspaceViews.has(route.id);
  if (route.kind === OBJECT_KINDS.BASE || route.kind === OBJECT_KINDS.TEMPLATE) return state.templates.some((entry) => entry.id === route.id);
  if (route.kind === OBJECT_KINDS.CONCEPT) return /^(field-type|field-role|naming):[^:]+$/.test(route.id);
  return ({ field: state.fields, instance: state.instances, analysis: state.analyses }[route.kind] ?? []).some((entry) => entry.id === route.id);
}

const tauriInvoke = () => window.__TAURI__?.core?.invoke;

function isDesktopRuntime() {
  return typeof tauriInvoke() === "function";
}

async function invoke(command, payload = {}) {
  const call = tauriInvoke();
  if (!call) throw new Error("The persistent desktop repository is not available in this browser preview.");
  return call(command, payload);
}

/** Complete, canonical WorkspaceState. */
function loadWorkspace() {
  return invoke("get_workspace_state");
}

/** Lists all discrete local workspaces and identifies the active one. */
function listWorkspaces() {
  return invoke("list_workspaces");
}

/** Creates and activates an exactly blank portable workspace in a user-selected folder. */
function createWorkspace(name) {
  return invoke("create_workspace", { name });
}

/** Moves the complete active workspace, including its database and attachments, to a selected folder. */
function chooseWorkspaceFilesDirectory(expectedWorkspaceId) {
  return invoke("choose_workspace_files_directory", { expectedWorkspaceId });
}

/** Connects an existing portable workspace folder and makes it active. */
function openWorkspaceVault() {
  return invoke("open_workspace_vault");
}

/** Reloads the active workspace from its portable folder after cloud synchronization. */
function refreshWorkspaceVault(expectedWorkspaceId) {
  return invoke("refresh_workspace_vault", { expectedWorkspaceId });
}

/** Removes this installation's folder association without deleting either copy of the workspace. */
function disconnectWorkspaceVault(expectedWorkspaceId, expectedRevision) {
  return invoke("disconnect_workspace_vault", { expectedWorkspaceId, expectedRevision });
}

/** Opens a workspace by stable ID and persists it as the active workspace. */
function openWorkspace(workspaceId) {
  return invoke("open_workspace", { workspaceId });
}

/** Renames any registered workspace without deriving or changing its database path. */
function renameWorkspace(workspaceId, name, expectedRevision) {
  return invoke("rename_workspace", { workspaceId, name, expectedRevision });
}

/** Read-only destructive impact calculation for deleting one entire workspace. */
function previewDeleteWorkspace(workspaceId) {
  return invoke("preview_delete_workspace", { workspaceId });
}

/** Deletes a non-active, non-final workspace after explicit ID and revision confirmation. */
function deleteWorkspace(workspaceId, expectedRevision, confirmationWorkspaceId) {
  return invoke("delete_workspace", { workspaceId, expectedRevision, confirmationWorkspaceId });
}

/** Read-only impact calculation. No repository state changes. */
function previewWorkspaceOperation(operation) {
  return invoke("preview_operation", { operation });
}

/** Optimistic transactional commit. Returns the complete refreshed WorkspaceState. */
function commitWorkspaceOperation(operation, expectedRevision) {
  return invoke("commit_operation", { operation, expectedRevision });
}

function requestIntegrityAudit() {
  return invoke("run_integrity_audit");
}

/** Opens the native Windows multi-file picker and imports the entire batch atomically. */
function importAttachments(instanceId, expectedRevision) {
  return invoke("import_attachments", { instanceId, expectedRevision });
}

/** Copies one or more computer files into the active workspace Inbox without assigning an owner. */
function importInboxFiles(expectedWorkspaceId, expectedRevision) {
  return invoke("import_inbox_files", { expectedWorkspaceId, expectedRevision });
}

/** Returns the active workspace's validated managed-files directory. */
function workspaceFilesPath(expectedWorkspaceId) {
  return invoke("workspace_files_path", { expectedWorkspaceId });
}

/** Opens the active workspace's managed-files directory in the native file browser. */
function openWorkspaceFiles(expectedWorkspaceId) {
  return invoke("open_workspace_files", { expectedWorkspaceId });
}

/** Claims an Inbox file for exactly one Instance while preserving the managed file's stable ID. */
function attachInboxFile(fileId, instanceId, expectedWorkspaceId, expectedRevision) {
  return invoke("attach_inbox_file", { fileId, instanceId, expectedWorkspaceId, expectedRevision });
}

/** Claims a selected batch atomically; either every file receives the owner or none do. */
function attachInboxFiles(fileIds, instanceId, expectedWorkspaceId, expectedRevision) {
  return invoke("attach_inbox_files", { fileIds, instanceId, expectedWorkspaceId, expectedRevision });
}

function archiveInboxFile(fileId, expectedWorkspaceId, expectedRevision) {
  return invoke("archive_inbox_file", { fileId, expectedWorkspaceId, expectedRevision });
}

function restoreInboxFile(fileId, expectedWorkspaceId, expectedRevision) {
  return invoke("restore_inbox_file", { fileId, expectedWorkspaceId, expectedRevision });
}

function permanentlyDeleteInboxFile(fileId, expectedWorkspaceId, expectedRevision) {
  return invoke("permanently_delete_inbox_file", { fileId, expectedWorkspaceId, expectedRevision });
}

function openInboxFile(fileId, expectedWorkspaceId) {
  return invoke("open_inbox_file", { fileId, expectedWorkspaceId });
}

function revealInboxFile(fileId, expectedWorkspaceId) {
  return invoke("reveal_inbox_file", { fileId, expectedWorkspaceId });
}

async function inboxFileUrl(fileId, expectedWorkspaceId) {
  const path = await invoke("inbox_file_path", { fileId, expectedWorkspaceId });
  const convert = window.__TAURI__?.core?.convertFileSrc;
  if (typeof convert !== "function") throw new Error("The managed file renderer is unavailable.");
  return convert(path);
}

/** Reorders the complete active or archived attachment list for one Instance. */
function reorderAttachments(instanceId, attachmentIds, status, expectedRevision) {
  return invoke("reorder_attachments", { instanceId, attachmentIds, status, expectedRevision });
}

function archiveAttachment(attachmentId, expectedRevision) {
  return invoke("archive_attachment", { attachmentId, expectedRevision });
}

function restoreAttachment(attachmentId, expectedRevision) {
  return invoke("restore_attachment", { attachmentId, expectedRevision });
}

function permanentlyDeleteAttachment(attachmentId, expectedRevision) {
  return invoke("permanently_delete_attachment", { attachmentId, expectedRevision });
}

function openAttachment(attachmentId) {
  return invoke("open_attachment", { attachmentId });
}

function revealAttachment(attachmentId) {
  return invoke("reveal_attachment", { attachmentId });
}

/** Returns a scoped asset URL suitable for image, audio, video, and PDF rendering. */
async function attachmentFileUrl(attachmentId) {
  const path = await invoke("attachment_file_path", { attachmentId });
  const convert = window.__TAURI__?.core?.convertFileSrc;
  if (typeof convert !== "function") throw new Error("The managed attachment renderer is unavailable.");
  return convert(path);
}

/**
 * Hardware-accelerated knowledge-graph view.
 *
 * This module deliberately owns no application state and performs no routing.
 * Callers provide a workspace-shaped value and receive stable Template/Instance
 * identities in selection and navigation callbacks.
 */

const TEMPLATE = "template";
const INSTANCE = "instance";
const LINK_TYPES = new Set(["link", "linklist", "listoflinks"]);
const TWO_PI = Math.PI * 2;

const graphList = (value) => Array.isArray(value) ? value : [];
const graphText = (value) => typeof value === "string" ? value : "";
const objectId = (value) => graphText(value?.id);
const templateParentId = (value) => graphText(value?.parentId ?? value?.parentTemplateId ?? value?.parent_id ?? value?.parent_template_id);
const instanceTemplateId = (value) => graphText(value?.templateId ?? value?.template_id ?? value?.template?.id);
const valueInstanceId = (value) => graphText(value?.instanceId ?? value?.instance_id);
const valueFieldId = (value) => graphText(value?.fieldId ?? value?.field_id);

function normalizedFieldType(field) {
  return graphText(field?.type ?? field?.fieldType ?? field?.field_type)
    .replaceAll("_", "")
    .replaceAll(" ", "")
    .toLocaleLowerCase();
}

function stableHash(value) {
  let hash = 2166136261;
  for (const character of String(value ?? "")) {
    hash ^= character.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function stableCompare(left, right) {
  return String(left).localeCompare(String(right), "en", { numeric: true, sensitivity: "base" })
    || String(left).localeCompare(String(right));
}

function graphKey(kind, id) {
  return `${kind}:${id}`;
}

function edgeKey(type, source, target, fieldId = "") {
  return `${type}:${source}>${target}${fieldId ? `:${fieldId}` : ""}`;
}

function derivedRelationshipSource(value) {
  return graphText(value?.sourceInstanceId ?? value?.source_instance_id ?? value?.sourceId ?? value?.source_id);
}

function derivedRelationshipTarget(value) {
  return graphText(value?.targetInstanceId ?? value?.target_instance_id ?? value?.targetId ?? value?.target_id);
}

function fieldValueTargets(value) {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (value === null || value === undefined || value === "") return [];
  return [String(value)];
}

function templateDepths(templates) {
  const byId = new Map(templates.map((template) => [template.id, template]));
  const cache = new Map();
  const visit = (template, path = new Set()) => {
    if (cache.has(template.id)) return cache.get(template.id);
    if (path.has(template.id)) return 0;
    const parent = byId.get(template.parentId);
    if (!parent) {
      cache.set(template.id, 0);
      return 0;
    }
    const nextPath = new Set(path).add(template.id);
    const depth = visit(parent, nextPath) + 1;
    cache.set(template.id, depth);
    return depth;
  };
  for (const template of templates) visit(template);
  return cache;
}

function deterministicLayout(nodes, templates, instances) {
  const nodeByKey = new Map(nodes.map((node) => [node.key, node]));
  const depths = templateDepths(templates);
  const depthGroups = new Map();
  for (const template of templates) {
    const depth = depths.get(template.id) ?? 0;
    const group = depthGroups.get(depth) ?? [];
    group.push(template);
    depthGroups.set(depth, group);
  }
  const maxDepth = Math.max(0, ...depthGroups.keys());
  for (const [depth, group] of [...depthGroups].sort(([left], [right]) => left - right)) {
    group.sort((left, right) => stableCompare(left.id, right.id));
    const radius = group.length <= 1 ? 0 : Math.max(3.4, group.length * 1.15);
    const phase = (stableHash(`template-depth:${depth}`) / 0xffffffff) * TWO_PI;
    group.forEach((template, index) => {
      const angle = phase + ((index / Math.max(1, group.length)) * TWO_PI);
      const node = nodeByKey.get(graphKey(TEMPLATE, template.id));
      node.position = [
        Number((Math.cos(angle) * radius).toFixed(6)),
        Number((((maxDepth - depth) * 3.8) - (maxDepth * 1.9)).toFixed(6)),
        Number((Math.sin(angle) * radius).toFixed(6)),
      ];
      node.depth = depth;
    });
  }

  const instancesByTemplate = new Map();
  const ungoverned = [];
  for (const instance of instances) {
    if (!nodeByKey.has(graphKey(TEMPLATE, instance.templateId))) {
      ungoverned.push(instance);
      continue;
    }
    const group = instancesByTemplate.get(instance.templateId) ?? [];
    group.push(instance);
    instancesByTemplate.set(instance.templateId, group);
  }
  for (const [templateId, group] of [...instancesByTemplate].sort(([left], [right]) => stableCompare(left, right))) {
    group.sort((left, right) => stableCompare(left.id, right.id));
    const anchor = nodeByKey.get(graphKey(TEMPLATE, templateId)).position;
    const phase = (stableHash(`instances:${templateId}`) / 0xffffffff) * TWO_PI;
    group.forEach((instance, index) => {
      const tier = Math.floor(index / 10);
      const slot = index % 10;
      const slots = Math.min(10, group.length - (tier * 10));
      const angle = phase + ((slot / Math.max(1, slots)) * TWO_PI);
      const radius = 1.65 + (tier * 0.95);
      const node = nodeByKey.get(graphKey(INSTANCE, instance.id));
      node.position = [
        Number((anchor[0] + (Math.cos(angle) * radius)).toFixed(6)),
        Number((anchor[1] - 1.65 - (tier * 0.45)).toFixed(6)),
        Number((anchor[2] + (Math.sin(angle) * radius)).toFixed(6)),
      ];
      node.depth = (depths.get(templateId) ?? 0) + 1;
    });
  }
  ungoverned.sort((left, right) => stableCompare(left.id, right.id));
  ungoverned.forEach((instance, index) => {
    const angle = (index / Math.max(1, ungoverned.length)) * TWO_PI;
    const node = nodeByKey.get(graphKey(INSTANCE, instance.id));
    node.position = [
      Number((Math.cos(angle) * 4.5).toFixed(6)),
      Number((-(maxDepth + 2) * 3.8).toFixed(6)),
      Number((Math.sin(angle) * 4.5).toFixed(6)),
    ];
    node.depth = maxDepth + 2;
  });

  if (!nodes.length) return;
  const center = nodes.reduce((sum, node) => [
    sum[0] + node.position[0],
    sum[1] + node.position[1],
    sum[2] + node.position[2],
  ], [0, 0, 0]).map((axis) => axis / nodes.length);
  for (const node of nodes) {
    node.position = node.position.map((axis, index) => Number((axis - center[index]).toFixed(6)));
  }
}

/**
 * Build the canonical graph projection without touching the input workspace.
 * Display names are labels only; all node and edge identities use stable IDs.
 */
function buildKnowledgeGraph(workspace = {}) {
  const templates = graphList(workspace.templates).map((template) => ({
    id: objectId(template),
    name: graphText(template?.name) || objectId(template),
    parentId: templateParentId(template),
    intrinsic: graphText(template?.kind).toLocaleLowerCase() === "intrinsic" || Boolean(template?.intrinsicKey ?? template?.intrinsic_key),
  })).filter((template) => template.id)
    .sort((left, right) => stableCompare(left.id, right.id));
  const templateIds = new Set(templates.map((template) => template.id));
  const instances = graphList(workspace.instances).map((instance) => ({
    id: objectId(instance),
    name: graphText(instance?.name) || objectId(instance),
    templateId: instanceTemplateId(instance),
    completed: Boolean(instance?.completed ?? instance?.completedNote ?? instance?.completed_note),
    intrinsic: Boolean(instance?.canonicalKey ?? instance?.canonical_key),
  })).filter((instance) => instance.id)
    .sort((left, right) => stableCompare(left.id, right.id));
  const instanceIds = new Set(instances.map((instance) => instance.id));
  const fields = new Map(graphList(workspace.fields).map((field) => [objectId(field), {
    id: objectId(field),
    name: graphText(field?.name) || objectId(field),
    type: normalizedFieldType(field),
  }]).filter(([id]) => id));

  const nodes = [
    ...templates.map((template) => ({
      key: graphKey(TEMPLATE, template.id),
      kind: TEMPLATE,
      id: template.id,
      name: template.name,
      parentId: template.parentId,
      intrinsic: template.intrinsic,
      position: [0, 0, 0],
      depth: 0,
      degree: 0,
    })),
    ...instances.map((instance) => ({
      key: graphKey(INSTANCE, instance.id),
      kind: INSTANCE,
      id: instance.id,
      name: instance.name,
      templateId: instance.templateId,
      completed: instance.completed,
      intrinsic: instance.intrinsic,
      position: [0, 0, 0],
      depth: 0,
      degree: 0,
    })),
  ];
  deterministicLayout(nodes, templates, instances);

  const edges = [];
  const seenEdges = new Set();
  const addEdge = (type, source, target, extra = {}) => {
    const key = edgeKey(type, source, target, extra.edgeIdentity ?? extra.fieldId);
    if (seenEdges.has(key)) return;
    seenEdges.add(key);
    const { edgeIdentity: _edgeIdentity, ...metadata } = extra;
    edges.push({ key, type, source, target, directed: true, ...metadata });
  };

  for (const template of templates) {
    if (template.parentId && templateIds.has(template.parentId)) {
      addEdge(
        "inheritance",
        graphKey(TEMPLATE, template.parentId),
        graphKey(TEMPLATE, template.id),
      );
    }
  }
  for (const instance of instances) {
    if (templateIds.has(instance.templateId)) {
      addEdge(
        "governance",
        graphKey(TEMPLATE, instance.templateId),
        graphKey(INSTANCE, instance.id),
      );
    }
  }
  for (const record of graphList(workspace.values ?? workspace.instanceValues ?? workspace.instance_values)) {
    const sourceId = valueInstanceId(record);
    const fieldId = valueFieldId(record);
    const field = fields.get(fieldId);
    if (!instanceIds.has(sourceId) || !field || !LINK_TYPES.has(field.type)) continue;
    const rawValue = record?.value ?? record?.valueJson ?? record?.value_json;
    for (const targetId of fieldValueTargets(rawValue)) {
      if (!instanceIds.has(targetId)) continue;
      addEdge(
        "link",
        graphKey(INSTANCE, sourceId),
        graphKey(INSTANCE, targetId),
        { fieldId, fieldName: field.name },
      );
    }
  }
  for (const relationship of graphList(workspace.derivedRelationships ?? workspace.derived_relationships)) {
    const sourceId = derivedRelationshipSource(relationship);
    const targetId = derivedRelationshipTarget(relationship);
    if (!instanceIds.has(sourceId) || !instanceIds.has(targetId)) continue;
    const fieldId = graphText(relationship?.fieldId ?? relationship?.field_id);
    const relationKind = graphText(relationship?.relationKind ?? relationship?.relation_kind) || "derived";
    addEdge(
      "derived",
      graphKey(INSTANCE, sourceId),
      graphKey(INSTANCE, targetId),
      {
        fieldId,
        relationKind,
        provenance: relationship?.provenance ?? null,
        edgeIdentity: fieldId || relationKind,
      },
    );
  }

  edges.sort((left, right) => stableCompare(left.key, right.key));
  const nodeByKey = new Map(nodes.map((node) => [node.key, node]));
  for (const edge of edges) {
    const source = nodeByKey.get(edge.source);
    const target = nodeByKey.get(edge.target);
    if (source) source.degree += 1;
    if (target && target !== source) target.degree += 1;
  }
  const orderedNodes = nodes.sort((left, right) => stableCompare(left.key, right.key));
  return {
    nodes: orderedNodes,
    edges,
    counts: {
      templates: templates.length,
      instances: instances.length,
      inheritanceEdges: edges.filter((edge) => edge.type === "inheritance").length,
      governanceEdges: edges.filter((edge) => edge.type === "governance").length,
      linkEdges: edges.filter((edge) => edge.type === "link").length,
      derivedEdges: edges.filter((edge) => edge.type === "derived").length,
    },
  };
}

const GRAPH_SIMULATION_DEFAULTS = Object.freeze({
  fixedStep: 1 / 60,
  springStrength: 18,
  repulsionStrength: 48,
  centeringStrength: 0.035,
  damping: 0.82,
  cooling: 1,
  minimumTemperature: 0,
  maximumVelocity: 7.5,
  maximumRepulsionForce: 42,
  repulsionCellSize: 5.5,
});

const EDGE_SPRINGS = Object.freeze({
  inheritance: Object.freeze({ length: 1.15, strength: 1 }),
  governance: Object.freeze({ length: 0.85, strength: 1 }),
  link: Object.freeze({ length: 1, strength: 1 }),
  derived: Object.freeze({ length: 0.9, strength: 1 }),
});

function deterministicUnitVector(key) {
  const first = (stableHash(`${key}:x`) / 0xffffffff) - 0.5;
  const second = (stableHash(`${key}:y`) / 0xffffffff) - 0.5;
  const third = (stableHash(`${key}:z`) / 0xffffffff) - 0.5;
  return normalizeVector([first, second, third]);
}

function simulationVelocity(state, key) {
  const existing = state.velocities.get(key);
  if (existing) return existing;
  const velocity = [0, 0, 0];
  state.velocities.set(key, velocity);
  return velocity;
}

function maximumSimulationSpeed(graph, state) {
  return graph.nodes.reduce((maximum, node) => Math.max(maximum, Math.hypot(...simulationVelocity(state, node.key))), 0);
}

/**
 * Advance one deterministic, bounded force-simulation step. The graph's node
 * positions and the supplied simulation state are intentionally mutated; the
 * canonical workspace and buildKnowledgeGraph inputs remain untouched.
 */
function stepKnowledgeGraphSimulation(graph, simulationState = {}, options = {}) {
  const settings = { ...GRAPH_SIMULATION_DEFAULTS, ...options };
  const state = simulationState;
  if (!(state.velocities instanceof Map)) state.velocities = new Map();
  if (!Number.isFinite(state.temperature)) state.temperature = 1;
  if (!Number.isFinite(state.tick)) state.tick = 0;
  const nodes = Array.isArray(graph?.nodes) ? graph.nodes : [];
  const edges = Array.isArray(graph?.edges) ? graph.edges : [];
  const fixedNodeKeys = options.fixedNodeKeys instanceof Set
    ? options.fixedNodeKeys
    : new Set(Array.isArray(options.fixedNodeKeys) ? options.fixedNodeKeys : []);
  if (!nodes.length) {
    state.temperature = 0;
    return { moved: false, temperature: 0, maximumSpeed: 0 };
  }
  const temperature = Math.max(0, Math.min(1.5, state.temperature));
  const priorMaximumSpeed = maximumSimulationSpeed(graph, state);
  if (temperature <= settings.minimumTemperature && priorMaximumSpeed < 0.0005) {
    state.temperature = 0;
    return { moved: false, temperature: 0, maximumSpeed: priorMaximumSpeed };
  }

  const forces = nodes.map(() => [0, 0, 0]);
  const nodeIndex = new Map(nodes.map((node, index) => [node.key, index]));
  const addForce = (index, x, y, z) => {
    forces[index][0] += x;
    forces[index][1] += y;
    forces[index][2] += z;
  };

  // Short, high-strength springs let connectivity determine the shape. They
  // attract stretched endpoints but never push already-close endpoints apart.
  for (const edge of edges) {
    const sourceIndex = nodeIndex.get(edge.source);
    const targetIndex = nodeIndex.get(edge.target);
    if (sourceIndex === undefined || targetIndex === undefined || sourceIndex === targetIndex) continue;
    const source = nodes[sourceIndex].position;
    const target = nodes[targetIndex].position;
    let delta = target.map((axis, index) => axis - source[index]);
    let distance = Math.hypot(...delta);
    if (distance < 0.0001) {
      delta = deterministicUnitVector(edge.key);
      distance = 0.0001;
    } else {
      delta = delta.map((axis) => axis / distance);
    }
    const spring = EDGE_SPRINGS[edge.type] ?? EDGE_SPRINGS.link;
    const magnitude = Math.max(0, distance - spring.length) * settings.springStrength * spring.strength * temperature;
    const force = delta.map((axis) => axis * magnitude);
    addForce(sourceIndex, force[0], force[1], force[2]);
    addForce(targetIndex, -force[0], -force[1], -force[2]);
  }

  // Every node repels every other node. Exact pairwise repulsion is deliberately
  // quadratic: it preserves global force behaviour and remains practical for
  // the workspace-scale interactive graphs this view targets. Capping the
  // singularity prevents coincident nodes from destabilizing a frame.
  for (let sourceIndex = 0; sourceIndex < nodes.length; sourceIndex += 1) {
    for (let targetIndex = sourceIndex + 1; targetIndex < nodes.length; targetIndex += 1) {
      const source = nodes[sourceIndex].position;
      const target = nodes[targetIndex].position;
      let delta = source.map((axis, index) => axis - target[index]);
      let distanceSquared = delta.reduce((total, axis) => total + (axis * axis), 0);
      if (distanceSquared < 0.0001) {
        delta = deterministicUnitVector(`${nodes[sourceIndex].key}:${nodes[targetIndex].key}`);
        distanceSquared = 0.0001;
      } else {
        const distance = Math.sqrt(distanceSquared);
        delta = delta.map((axis) => axis / distance);
      }
      const magnitude = Math.min(
        Math.max(0, Number(settings.maximumRepulsionForce) || 0),
        (settings.repulsionStrength * temperature) / (distanceSquared + 0.18),
      );
      const force = delta.map((axis) => axis * magnitude);
      addForce(sourceIndex, force[0], force[1], force[2]);
      addForce(targetIndex, -force[0], -force[1], -force[2]);
    }
  }

  const step = Math.max(1 / 240, Math.min(1 / 20, Number(options.dt) || settings.fixedStep));
  const damping = Math.pow(Math.max(0, Math.min(0.9999, settings.damping)), step * 60);
  const velocityLimit = Math.max(0.1, settings.maximumVelocity);
  let maximumSpeed = 0;
  let moved = false;
  nodes.forEach((node, index) => {
    const velocity = simulationVelocity(state, node.key);
    if (fixedNodeKeys.has(node.key)) {
      velocity.fill(0);
      return;
    }
    for (let axis = 0; axis < 3; axis += 1) {
      const centering = -node.position[axis] * settings.centeringStrength * temperature;
      velocity[axis] = (velocity[axis] + ((forces[index][axis] + centering) * step)) * damping;
    }
    const speed = Math.hypot(...velocity);
    if (speed > velocityLimit) {
      const scale = velocityLimit / speed;
      for (let axis = 0; axis < 3; axis += 1) velocity[axis] *= scale;
    }
    const boundedSpeed = Math.hypot(...velocity);
    maximumSpeed = Math.max(maximumSpeed, boundedSpeed);
    if (boundedSpeed > 0.00001) {
      for (let axis = 0; axis < 3; axis += 1) node.position[axis] += velocity[axis] * step;
      moved = true;
    }
  });
  state.temperature = temperature <= settings.minimumTemperature
    ? 0
    : temperature * Math.pow(Math.max(0, Math.min(1, settings.cooling)), step * 60);
  state.tick += 1;
  return { moved, temperature: state.temperature, maximumSpeed };
}

function identityMatrix() {
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

function perspectiveMatrix(fieldOfView, aspect, near, far) {
  const result = new Float32Array(16);
  const scale = 1 / Math.tan(fieldOfView / 2);
  result[0] = scale / aspect;
  result[5] = scale;
  result[10] = (far + near) / (near - far);
  result[11] = -1;
  result[14] = (2 * far * near) / (near - far);
  return result;
}

function normalizeVector(vector) {
  const length = Math.hypot(...vector) || 1;
  return vector.map((component) => component / length);
}

function cross(left, right) {
  return [
    (left[1] * right[2]) - (left[2] * right[1]),
    (left[2] * right[0]) - (left[0] * right[2]),
    (left[0] * right[1]) - (left[1] * right[0]),
  ];
}

function lookAtMatrix(eye, target, up = [0, 1, 0]) {
  const z = normalizeVector(eye.map((axis, index) => axis - target[index]));
  const x = normalizeVector(cross(up, z));
  const y = cross(z, x);
  const result = identityMatrix();
  result[0] = x[0]; result[1] = y[0]; result[2] = z[0];
  result[4] = x[1]; result[5] = y[1]; result[6] = z[1];
  result[8] = x[2]; result[9] = y[2]; result[10] = z[2];
  result[12] = -((x[0] * eye[0]) + (x[1] * eye[1]) + (x[2] * eye[2]));
  result[13] = -((y[0] * eye[0]) + (y[1] * eye[1]) + (y[2] * eye[2]));
  result[14] = -((z[0] * eye[0]) + (z[1] * eye[1]) + (z[2] * eye[2]));
  return result;
}

function multiplyMatrices(left, right) {
  const result = new Float32Array(16);
  for (let column = 0; column < 4; column += 1) {
    for (let row = 0; row < 4; row += 1) {
      let value = 0;
      for (let index = 0; index < 4; index += 1) value += left[(index * 4) + row] * right[(column * 4) + index];
      result[(column * 4) + row] = value;
    }
  }
  return result;
}

function transformPoint(matrix, position) {
  const [x, y, z] = position;
  return [
    (matrix[0] * x) + (matrix[4] * y) + (matrix[8] * z) + matrix[12],
    (matrix[1] * x) + (matrix[5] * y) + (matrix[9] * z) + matrix[13],
    (matrix[2] * x) + (matrix[6] * y) + (matrix[10] * z) + matrix[14],
    (matrix[3] * x) + (matrix[7] * y) + (matrix[11] * z) + matrix[15],
  ];
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader) || "WebGL shader compilation failed.";
    gl.deleteShader(shader);
    throw new Error(message);
  }
  return shader;
}

function createProgram(gl, vertexSource, fragmentSource) {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const message = gl.getProgramInfoLog(program) || "WebGL program linking failed.";
    gl.deleteProgram(program);
    throw new Error(message);
  }
  return program;
}

const NODE_VERTEX_SHADER = `#version 300 es
precision highp float;
layout(location = 0) in vec3 a_position;
layout(location = 1) in vec4 a_color;
uniform mat4 u_mvp;
uniform float u_point_size;
out vec4 v_color;
void main() {
  gl_Position = u_mvp * vec4(a_position, 1.0);
  gl_PointSize = u_point_size;
  v_color = a_color;
}`;

const NODE_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec4 v_color;
out vec4 out_color;
void main() {
  vec2 offset = (gl_PointCoord * 2.0) - 1.0;
  float radius = dot(offset, offset);
  if (radius > 1.0) discard;
  float edge = 1.0 - smoothstep(0.72, 1.0, radius);
  out_color = vec4(v_color.rgb, v_color.a * edge);
}`;

const EDGE_VERTEX_SHADER = `#version 300 es
precision highp float;
layout(location = 0) in vec3 a_position;
layout(location = 1) in vec4 a_color;
uniform mat4 u_mvp;
out vec4 v_color;
void main() {
  gl_Position = u_mvp * vec4(a_position, 1.0);
  v_color = a_color;
}`;

const EDGE_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec4 v_color;
out vec4 out_color;
void main() { out_color = v_color; }`;

function colorBytes(color) {
  return color.map((component, index) => index < 3
    ? Math.max(0, Math.min(255, Math.round(component * 255)))
    : Math.max(0, Math.min(255, Math.round(component * 255))));
}

const DEFAULT_COLORS = Object.freeze({
  background: [0.035, 0.039, 0.05, 1],
  template: [0.35, 0.68, 1, 1],
  instance: [0.72, 0.76, 0.84, 0.95],
  selected: [1, 0.72, 0.2, 1],
  inheritance: [0.35, 0.68, 1, 0.5],
  governance: [0.48, 0.52, 0.62, 0.32],
  link: [0.45, 0.92, 0.7, 0.58],
  derived: [0.74, 0.5, 0.96, 0.62],
});

function mergeGraphColors(current, updates = {}) {
  const merged = {};
  for (const key of Object.keys(DEFAULT_COLORS)) {
    const fallback = current?.[key] ?? DEFAULT_COLORS[key];
    const candidate = updates?.[key];
    const valid = Array.isArray(candidate) && candidate.length === 4 && candidate.every(Number.isFinite);
    merged[key] = (valid ? candidate : fallback).map((component) => Math.max(0, Math.min(1, component)));
  }
  return merged;
}

function animationApi() {
  const request = globalThis.requestAnimationFrame?.bind(globalThis)
    ?? ((callback) => globalThis.setTimeout(() => callback(performance.now()), 16));
  const cancel = globalThis.cancelAnimationFrame?.bind(globalThis) ?? globalThis.clearTimeout.bind(globalThis);
  return { request, cancel };
}

class WebGLKnowledgeGraph {
  constructor(canvas, workspace, options = {}) {
    this.canvas = canvas;
    this.options = options;
    this.graph = buildKnowledgeGraph(workspace);
    this.nodeByKey = new Map(this.graph.nodes.map((node) => [node.key, node]));
    this.colors = mergeGraphColors(DEFAULT_COLORS, options.colors);
    this.camera = { yaw: 0.72, pitch: 0.38, distance: 22, target: [0, 0, 0] };
    this.cameraFocus = null;
    this.selectedKey = null;
    this.hoveredKey = null;
    this.running = false;
    this.destroyed = false;
    this.frame = 0;
    this.pointer = null;
    this.draggedKey = null;
    this.moved = false;
    this.labelLayer = null;
    this.labelElements = new Map();
    this.lastMvp = identityMatrix();
    this.animation = animationApi();
    this.simulationOptions = { ...GRAPH_SIMULATION_DEFAULTS, ...(options.simulation ?? {}) };
    this.simulation = { velocities: new Map(), temperature: 1, tick: 0 };
    this.physicsAccumulator = 0;
    this.lastPhysicsTime = null;
    this.gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: true,
      depth: true,
      desynchronized: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    });
    if (!this.gl) throw new Error("WebGL2 is unavailable. Update the graphics driver or enable hardware acceleration.");
    this.initializeGraphics();
    this.installInteraction();
    this.initializeLabels();
    this.resize();
    this.resetCamera({ render: false });
    if (options.startPaused) {
      this.renderOnce();
      this.options.onRunningChange?.(false);
    } else this.resume();
  }

  initializeGraphics() {
    const gl = this.gl;
    this.nodeProgram = createProgram(gl, NODE_VERTEX_SHADER, NODE_FRAGMENT_SHADER);
    this.edgeProgram = createProgram(gl, EDGE_VERTEX_SHADER, EDGE_FRAGMENT_SHADER);
    this.nodeMvp = gl.getUniformLocation(this.nodeProgram, "u_mvp");
    this.edgeMvp = gl.getUniformLocation(this.edgeProgram, "u_mvp");
    this.nodePointSize = gl.getUniformLocation(this.nodeProgram, "u_point_size");
    this.nodeVao = gl.createVertexArray();
    this.nodePositionBuffer = gl.createBuffer();
    this.nodeColorBuffer = gl.createBuffer();
    this.edgeVao = gl.createVertexArray();
    this.edgePositionBuffer = gl.createBuffer();
    this.edgeColorBuffer = gl.createBuffer();
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this.uploadGraph();
  }

  initializeLabels() {
    this.destroyLabels();
    const documentObject = this.canvas.ownerDocument ?? globalThis.document;
    const parent = this.canvas.parentElement;
    if (!parent || typeof documentObject?.createElement !== "function") return;
    const layer = documentObject.createElement("div");
    layer.className = "knowledge-graph-labels";
    layer.setAttribute?.("aria-hidden", "true");
    Object.assign(layer.style, {
      position: "absolute",
      inset: "0",
      zIndex: "0",
      overflow: "hidden",
      pointerEvents: "none",
      contain: "layout style paint",
    });
    for (const node of this.graph.nodes) {
      const label = documentObject.createElement("span");
      label.className = `knowledge-graph-label knowledge-graph-label-${node.kind}`;
      label.textContent = node.name;
      label.title = node.name;
      label.setAttribute?.("data-graph-node-label", node.key);
      Object.assign(label.style, {
        position: "absolute",
        left: "0",
        top: "0",
        display: "none",
        maxWidth: "190px",
        overflow: "hidden",
        padding: "2px 5px",
        border: "1px solid color-mix(in srgb, var(--line, #667085) 52%, transparent)",
        borderRadius: "4px",
        background: "color-mix(in srgb, var(--bg, #11151d) 78%, transparent)",
        boxShadow: "0 1px 4px rgba(0, 0, 0, .42)",
        color: "var(--text, #f3f4f6)",
        fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
        fontSize: "12px",
        fontWeight: node.kind === TEMPLATE ? "650" : "500",
        lineHeight: "1.25",
        textOverflow: "ellipsis",
        textShadow: "0 1px 2px rgba(0, 0, 0, .8)",
        whiteSpace: "nowrap",
        willChange: "transform",
      });
      layer.appendChild(label);
      this.labelElements.set(node.key, label);
    }
    if (this.canvas.nextSibling && typeof parent.insertBefore === "function") parent.insertBefore(layer, this.canvas.nextSibling);
    else parent.appendChild(layer);
    this.labelLayer = layer;
  }

  updateLabels(mvp = this.lastMvp) {
    if (!this.labelLayer) return;
    const rect = this.canvas.getBoundingClientRect();
    for (const node of this.graph.nodes) {
      const label = this.labelElements.get(node.key);
      if (!label) continue;
      const clip = transformPoint(mvp, node.position);
      const x = clip[0] / clip[3];
      const y = clip[1] / clip[3];
      const z = clip[2] / clip[3];
      const visible = clip[3] > 0 && Math.abs(x) <= 1.08 && Math.abs(y) <= 1.08 && z >= -1 && z <= 1;
      if (!visible) {
        label.style.display = "none";
        continue;
      }
      const screenX = ((x + 1) * 0.5 * rect.width) + 10;
      const screenY = (1 - ((y + 1) * 0.5)) * rect.height;
      label.style.display = "block";
      label.style.opacity = node.key === this.selectedKey || node.key === this.hoveredKey ? "1" : "0.9";
      label.style.transform = `translate3d(${screenX.toFixed(2)}px, calc(${screenY.toFixed(2)}px - 50%), 0)`;
    }
  }

  destroyLabels() {
    this.labelLayer?.remove?.();
    if (this.labelLayer?.parentElement && typeof this.labelLayer.parentElement.removeChild === "function") {
      this.labelLayer.parentElement.removeChild(this.labelLayer);
    }
    this.labelLayer = null;
    this.labelElements?.clear?.();
  }

  uploadGraph() {
    const gl = this.gl;
    this.dynamicNodePositions = new Float32Array(this.graph.nodes.length * 3);
    this.graph.nodes.forEach((node, index) => this.dynamicNodePositions.set(node.position, index * 3));
    const nodeColors = new Uint8Array(this.graph.nodes.flatMap((node) => colorBytes(this.nodeDisplayColor(node))));
    gl.bindVertexArray(this.nodeVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.nodePositionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.dynamicNodePositions, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.nodeColorBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, nodeColors, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 0, 0);

    this.dynamicEdgePositions = new Float32Array(this.graph.edges.length * 6);
    const colors = [];
    let edgeOffset = 0;
    for (const edge of this.graph.edges) {
      const source = this.nodeByKey.get(edge.source);
      const target = this.nodeByKey.get(edge.target);
      if (!source || !target) continue;
      this.dynamicEdgePositions.set(source.position, edgeOffset);
      this.dynamicEdgePositions.set(target.position, edgeOffset + 3);
      edgeOffset += 6;
      const color = colorBytes(this.colors[edge.type] ?? this.colors.governance);
      colors.push(...color, ...color);
    }
    this.edgeVertexCount = edgeOffset / 3;
    if (edgeOffset !== this.dynamicEdgePositions.length) this.dynamicEdgePositions = this.dynamicEdgePositions.slice(0, edgeOffset);
    gl.bindVertexArray(this.edgeVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.edgePositionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.dynamicEdgePositions, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.edgeColorBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(colors), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.bindVertexArray(null);
  }

  updateDynamicGeometry() {
    const gl = this.gl;
    this.graph.nodes.forEach((node, index) => this.dynamicNodePositions.set(node.position, index * 3));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.nodePositionBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.dynamicNodePositions);
    let edgeOffset = 0;
    for (const edge of this.graph.edges) {
      const source = this.nodeByKey.get(edge.source);
      const target = this.nodeByKey.get(edge.target);
      if (!source || !target) continue;
      this.dynamicEdgePositions.set(source.position, edgeOffset);
      this.dynamicEdgePositions.set(target.position, edgeOffset + 3);
      edgeOffset += 6;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.edgePositionBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.dynamicEdgePositions);
  }

  updateNodeColors() {
    const colors = new Uint8Array(this.graph.nodes.flatMap((node) => colorBytes(this.nodeDisplayColor(node))));
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.nodeColorBuffer);
    this.gl.bufferSubData(this.gl.ARRAY_BUFFER, 0, colors);
  }

  nodeDisplayColor(node) {
    if (node.key === this.selectedKey) return this.colors.selected;
    if (node.key !== this.hoveredKey) return this.colors[node.kind];
    return this.colors.selected.map((value, index) => index < 3 ? (value + this.colors[node.kind][index]) / 2 : value);
  }

  setColors(colors = {}) {
    this.colors = mergeGraphColors(this.colors, colors);
    this.uploadGraph();
    if (!this.running) this.renderOnce();
    return { ...this.colors };
  }

  cameraEye() {
    const { yaw, pitch, distance, target } = this.camera;
    const horizontal = Math.cos(pitch) * distance;
    return [
      target[0] + (Math.sin(yaw) * horizontal),
      target[1] + (Math.sin(pitch) * distance),
      target[2] + (Math.cos(yaw) * horizontal),
    ];
  }

  projectionView() {
    const aspect = Math.max(0.001, this.canvas.width / Math.max(1, this.canvas.height));
    const projection = perspectiveMatrix(Math.PI / 4, aspect, 0.05, 2000);
    const view = lookAtMatrix(this.cameraEye(), this.camera.target);
    return multiplyMatrices(projection, view);
  }

  advanceSimulation(timestamp) {
    const now = Number.isFinite(timestamp)
      ? timestamp
      : (globalThis.performance?.now?.() ?? Date.now());
    if (this.lastPhysicsTime === null) {
      this.lastPhysicsTime = now;
      return false;
    }
    const elapsed = Math.max(0, Math.min(0.05, (now - this.lastPhysicsTime) / 1000));
    this.lastPhysicsTime = now;
    this.physicsAccumulator += elapsed;
    const fixedStep = Math.max(
      1 / 240,
      Math.min(1 / 20, Number(this.simulationOptions.fixedStep) || GRAPH_SIMULATION_DEFAULTS.fixedStep),
    );
    let moved = false;
    let substeps = 0;
    const fixedNodeKeys = new Set(this.simulationOptions.fixedNodeKeys ?? []);
    if (this.draggedKey) fixedNodeKeys.add(this.draggedKey);
    while (this.physicsAccumulator >= fixedStep && substeps < 4) {
      const result = stepKnowledgeGraphSimulation(this.graph, this.simulation, {
        ...this.simulationOptions,
        dt: fixedStep,
        fixedNodeKeys,
      });
      moved ||= result.moved;
      this.physicsAccumulator -= fixedStep;
      substeps += 1;
    }
    if (substeps === 4) this.physicsAccumulator = Math.min(this.physicsAccumulator, fixedStep);
    if (moved) this.updateDynamicGeometry();
    return moved;
  }

  advanceCameraFocus(timestamp) {
    const focus = this.cameraFocus;
    if (!focus) return false;
    const node = this.nodeByKey.get(focus.key);
    if (!node) {
      this.cameraFocus = null;
      return false;
    }
    const now = Number.isFinite(timestamp)
      ? timestamp
      : (globalThis.performance?.now?.() ?? Date.now());
    if (focus.startedAt === null) focus.startedAt = now;
    const progress = focus.duration <= 0
      ? 1
      : Math.max(0, Math.min(1, (now - focus.startedAt) / focus.duration));
    const eased = 1 - ((1 - progress) ** 3);
    this.camera.target = focus.startTarget.map((value, axis) => value + ((node.position[axis] - value) * eased));
    this.camera.distance = focus.startDistance + ((focus.endDistance - focus.startDistance) * eased);
    return true;
  }

  render = (timestamp) => {
    if (!this.running || this.destroyed) return;
    this.resize();
    this.advanceSimulation(timestamp);
    this.advanceCameraFocus(timestamp);
    const gl = this.gl;
    const background = this.colors.background;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(background[0], background[1], background[2], background[3]);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.lastMvp = this.projectionView();

    gl.useProgram(this.edgeProgram);
    gl.uniformMatrix4fv(this.edgeMvp, false, this.lastMvp);
    gl.bindVertexArray(this.edgeVao);
    gl.drawArrays(gl.LINES, 0, this.edgeVertexCount);

    gl.useProgram(this.nodeProgram);
    gl.uniformMatrix4fv(this.nodeMvp, false, this.lastMvp);
    gl.uniform1f(this.nodePointSize, Math.max(9, Math.min(24, 15 * this.pixelRatio())));
    gl.bindVertexArray(this.nodeVao);
    gl.drawArrays(gl.POINTS, 0, this.graph.nodes.length);
    gl.bindVertexArray(null);
    this.updateLabels(this.lastMvp);
    this.frame = this.animation.request(this.render);
  };

  pixelRatio() {
    return Math.max(1, Math.min(2.5, Number(globalThis.devicePixelRatio) || 1));
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const ratio = this.pixelRatio();
    const width = Math.max(1, Math.round(rect.width * ratio));
    const height = Math.max(1, Math.round(rect.height * ratio));
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
  }

  pause({ notify = true } = {}) {
    if (!this.running) return;
    this.running = false;
    if (this.frame) this.animation.cancel(this.frame);
    this.frame = 0;
    this.lastPhysicsTime = null;
    if (notify) this.options.onRunningChange?.(false);
  }

  resume() {
    if (this.running || this.destroyed) return;
    this.running = true;
    this.lastPhysicsTime = null;
    this.frame = this.animation.request(this.render);
    this.options.onRunningChange?.(true);
  }

  reheat(temperature = 1) {
    this.simulation.temperature = Math.max(this.simulation.temperature, Math.max(0, Math.min(1.5, Number(temperature) || 0)));
    this.lastPhysicsTime = null;
    this.physicsAccumulator = 0;
    return this.simulation.temperature;
  }

  resetCamera({ render = true } = {}) {
    const radius = this.graph.nodes.reduce((largest, node) => Math.max(largest, Math.hypot(...node.position)), 1);
    this.cameraFocus = null;
    this.camera = { yaw: 0.72, pitch: 0.38, distance: Math.max(10, radius * 2.55), target: [0, 0, 0] };
    if (render && !this.running) this.renderOnce();
  }

  renderOnce() {
    if (this.destroyed || this.running) return;
    this.running = true;
    this.render(globalThis.performance?.now?.() ?? Date.now());
    this.pause({ notify: false });
  }

  setWorkspace(workspace) {
    this.graph = buildKnowledgeGraph(workspace);
    this.nodeByKey = new Map(this.graph.nodes.map((node) => [node.key, node]));
    this.draggedKey = null;
    this.simulation = { velocities: new Map(), temperature: 1, tick: 0 };
    this.physicsAccumulator = 0;
    this.lastPhysicsTime = null;
    if (!this.nodeByKey.has(this.selectedKey)) this.selectedKey = null;
    if (!this.nodeByKey.has(this.cameraFocus?.key)) this.cameraFocus = null;
    this.uploadGraph();
    this.initializeLabels();
    if (!this.running) this.renderOnce();
    return this.graph;
  }

  node(kind, id) {
    return this.nodeByKey.get(graphKey(kind, id)) ?? null;
  }

  search(query, { kinds = [TEMPLATE, INSTANCE], limit = 50 } = {}) {
    const needle = String(query ?? "").trim().toLocaleLowerCase();
    if (!needle) return [];
    const allowed = new Set(kinds);
    const rank = (node) => {
      const name = node.name.toLocaleLowerCase();
      if (name === needle) return 0;
      if (name.startsWith(needle)) return 1;
      if (name.includes(needle)) return 2;
      return 99;
    };
    const results = this.graph.nodes.filter((node) => allowed.has(node.kind) && rank(node) < 99)
      .sort((left, right) => rank(left) - rank(right) || stableCompare(left.name, right.name) || stableCompare(left.key, right.key))
      .slice(0, Math.max(0, limit));
    this.options.onSearchResults?.(results, String(query ?? ""));
    return results;
  }

  focusNode(kind, id, { select = true, duration = 420 } = {}) {
    const node = this.node(kind, id);
    if (!node) return false;
    const animatedDuration = this.running ? Math.max(0, Number(duration) || 0) : 0;
    this.cameraFocus = {
      key: node.key,
      startTarget: [...this.camera.target],
      startDistance: this.camera.distance,
      endDistance: Math.min(this.camera.distance, 12),
      startedAt: null,
      duration: animatedDuration,
    };
    if (select && this.selectedKey !== node.key) this.selectNode(node);
    if (!this.running) this.renderOnce();
    return true;
  }

  selectNode(nodeOrKey, { notify = true } = {}) {
    const node = typeof nodeOrKey === "string" ? this.nodeByKey.get(nodeOrKey) : nodeOrKey;
    if (!node || (this.cameraFocus && this.cameraFocus.key !== node.key)) this.cameraFocus = null;
    this.selectedKey = node?.key ?? null;
    this.updateNodeColors();
    if (notify) this.options.onSelect?.(node ?? null);
    if (!this.running) this.renderOnce();
    return node ?? null;
  }

  navigateSelection() {
    const node = this.nodeByKey.get(this.selectedKey);
    if (node) this.options.onNavigate?.(node);
    return node ?? null;
  }

  hitTest(clientX, clientY, radius = 18) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const mvp = this.projectionView();
    let closest = null;
    let closestDistance = radius;
    let closestDepth = Infinity;
    for (const node of this.graph.nodes) {
      const clip = transformPoint(mvp, node.position);
      if (clip[3] <= 0) continue;
      const x = rect.left + (((clip[0] / clip[3]) + 1) * 0.5 * rect.width);
      const y = rect.top + ((1 - ((clip[1] / clip[3]) + 1) * 0.5) * rect.height);
      const distance = Math.hypot(clientX - x, clientY - y);
      const depth = clip[2] / clip[3];
      if (distance <= closestDistance && (distance < closestDistance || depth < closestDepth)) {
        closest = node;
        closestDistance = distance;
        closestDepth = depth;
      }
    }
    return closest;
  }

  dragNodeByScreenDelta(nodeKey, deltaX, deltaY) {
    const node = this.nodeByKey.get(nodeKey);
    const rect = this.canvas.getBoundingClientRect();
    if (!node || !rect.height || (!deltaX && !deltaY)) return false;
    const eye = this.cameraEye();
    const cameraZ = normalizeVector(eye.map((axis, index) => axis - this.camera.target[index]));
    const right = normalizeVector(cross([0, 1, 0], cameraZ));
    const up = normalizeVector(cross(cameraZ, right));
    const forward = cameraZ.map((axis) => -axis);
    const depth = Math.max(0.1, node.position.reduce(
      (total, axis, index) => total + ((axis - eye[index]) * forward[index]),
      0,
    ));
    const worldPerPixel = (2 * depth * Math.tan(Math.PI / 8)) / rect.height;
    for (let axis = 0; axis < 3; axis += 1) {
      node.position[axis] += ((right[axis] * deltaX) - (up[axis] * deltaY)) * worldPerPixel;
    }
    simulationVelocity(this.simulation, node.key).fill(0);
    this.simulation.temperature = Math.max(this.simulation.temperature, 1.25);
    this.updateDynamicGeometry();
    return true;
  }

  installInteraction() {
    const canvas = this.canvas;
    if (!canvas.hasAttribute?.("tabindex")) canvas.setAttribute?.("tabindex", "0");
    canvas.setAttribute?.("role", "application");
    canvas.setAttribute?.("aria-label", this.options.ariaLabel ?? "Interactive three-dimensional knowledge graph");
    if (canvas.style) canvas.style.touchAction = "none";
    this.handlers = {
      pointerdown: (event) => {
        const button = Number.isInteger(event.button) ? event.button : 0;
        const pan = button === 1 || button === 2 || event.shiftKey;
        const draggedNode = button === 0 && !pan ? this.hitTest(event.clientX, event.clientY) : null;
        if (pan) this.cameraFocus = null;
        this.pointer = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          button,
          pan,
          draggedKey: draggedNode?.key ?? null,
        };
        this.draggedKey = draggedNode?.key ?? null;
        this.moved = false;
        if (draggedNode) {
          this.selectNode(draggedNode);
          this.reheat(1.25);
        }
        canvas.setPointerCapture?.(event.pointerId);
        event.preventDefault();
      },
      pointermove: (event) => {
        if (!this.pointer || this.pointer.id !== event.pointerId) {
          const hovered = this.hitTest(event.clientX, event.clientY);
          const key = hovered?.key ?? null;
          if (key !== this.hoveredKey) {
            this.hoveredKey = key;
            this.updateNodeColors();
            this.options.onHover?.(hovered ?? null);
            if (!this.running) this.renderOnce();
          }
          return;
        }
        const dx = event.clientX - this.pointer.x;
        const dy = event.clientY - this.pointer.y;
        if (Math.hypot(dx, dy) > 2) this.moved = true;
        this.pointer.x = event.clientX;
        this.pointer.y = event.clientY;
        if (this.pointer.draggedKey) {
          this.dragNodeByScreenDelta(this.pointer.draggedKey, dx, dy);
        } else if (this.pointer.pan) {
          const scale = this.camera.distance * 0.0017;
          const right = [Math.cos(this.camera.yaw), 0, -Math.sin(this.camera.yaw)];
          const up = [0, 1, 0];
          this.camera.target = this.camera.target.map((value, index) => value - (right[index] * dx * scale) + (up[index] * dy * scale));
        } else {
          this.camera.yaw -= dx * 0.006;
          this.camera.pitch = Math.max(-1.45, Math.min(1.45, this.camera.pitch + (dy * 0.006)));
        }
        if (!this.running) this.renderOnce();
        event.preventDefault();
      },
      pointerup: (event) => {
        if (!this.pointer || this.pointer.id !== event.pointerId) return;
        const releasedDraggedNode = Boolean(this.pointer.draggedKey);
        const clickedNode = !this.moved && this.pointer.button === 0
          ? (releasedDraggedNode ? this.nodeByKey.get(this.pointer.draggedKey) : this.hitTest(event.clientX, event.clientY))
          : null;
        if (clickedNode) this.focusNode(clickedNode.kind, clickedNode.id);
        else if (!this.moved && this.pointer.button === 0) {
          this.cameraFocus = null;
          this.selectNode(null);
        }
        canvas.releasePointerCapture?.(event.pointerId);
        this.pointer = null;
        this.draggedKey = null;
        if (releasedDraggedNode) this.reheat(1.25);
      },
      pointercancel: () => {
        const releasedDraggedNode = Boolean(this.draggedKey);
        this.pointer = null;
        this.draggedKey = null;
        if (releasedDraggedNode) this.reheat(1.25);
      },
      wheel: (event) => {
        const distance = Math.max(2.5, Math.min(500, this.camera.distance * Math.exp(event.deltaY * 0.0012)));
        this.camera.distance = distance;
        if (this.cameraFocus) {
          this.cameraFocus.startDistance = distance;
          this.cameraFocus.endDistance = distance;
        }
        if (!this.running) this.renderOnce();
        event.preventDefault();
      },
      dblclick: (event) => {
        const node = this.hitTest(event.clientX, event.clientY);
        if (node) {
          this.focusNode(node.kind, node.id);
          this.options.onNavigate?.(node);
        }
      },
      keydown: (event) => {
        if (event.key === "Enter") { this.navigateSelection(); event.preventDefault(); }
        else if (event.key === "Escape") { this.selectNode(null); event.preventDefault(); }
        else if (event.key === " " || event.key.toLocaleLowerCase() === "p") { this.running ? this.pause() : this.resume(); event.preventDefault(); }
        else if (event.key === "0" || event.key.toLocaleLowerCase() === "r") { this.resetCamera(); event.preventDefault(); }
        else if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
          const direction = event.key === "ArrowLeft" ? [-1, 0] : event.key === "ArrowRight" ? [1, 0] : event.key === "ArrowUp" ? [0, -1] : [0, 1];
          this.camera.yaw += direction[0] * 0.08;
          this.camera.pitch = Math.max(-1.45, Math.min(1.45, this.camera.pitch + (direction[1] * 0.08)));
          if (!this.running) this.renderOnce();
          event.preventDefault();
        }
      },
      contextmenu: (event) => event.preventDefault(),
    };
    for (const [name, handler] of Object.entries(this.handlers)) canvas.addEventListener(name, handler, name === "wheel" ? { passive: false } : undefined);
    this.resizeObserver = typeof ResizeObserver === "function" ? new ResizeObserver(() => this.resize()) : null;
    this.resizeObserver?.observe(canvas);
  }

  destroy() {
    if (this.destroyed) return;
    this.pause();
    this.destroyed = true;
    this.resizeObserver?.disconnect();
    for (const [name, handler] of Object.entries(this.handlers ?? {})) this.canvas.removeEventListener(name, handler);
    const gl = this.gl;
    for (const buffer of [this.nodePositionBuffer, this.nodeColorBuffer, this.edgePositionBuffer, this.edgeColorBuffer]) if (buffer) gl.deleteBuffer(buffer);
    for (const vertexArray of [this.nodeVao, this.edgeVao]) if (vertexArray) gl.deleteVertexArray(vertexArray);
    for (const program of [this.nodeProgram, this.edgeProgram]) if (program) gl.deleteProgram(program);
    this.destroyLabels();
    this.nodeByKey.clear();
    this.options.onDestroy?.();
  }
}

/**
 * Mount a WebGL2 graph on a canvas. Unsupported hardware is a normal result,
 * not an exception, so the caller can render a useful fallback view.
 */
function createKnowledgeGraphView(canvas, workspace = {}, options = {}) {
  if (!canvas || typeof canvas.getContext !== "function") {
    return { supported: false, reason: "A canvas element is required.", destroy() {} };
  }
  let view;
  try {
    view = new WebGLKnowledgeGraph(canvas, workspace, options);
  } catch (error) {
    return {
      supported: false,
      reason: error?.message || "WebGL2 initialization failed.",
      error,
      destroy() {},
    };
  }
  return {
    supported: true,
    get graph() { return view.graph; },
    get running() { return view.running; },
    get selected() { return view.nodeByKey.get(view.selectedKey) ?? null; },
    get camera() { return { ...view.camera, target: [...view.camera.target] }; },
    pause: () => view.pause(),
    resume: () => view.resume(),
    reheat: (temperature) => view.reheat(temperature),
    setColors: (colors) => view.setColors(colors),
    reset: () => view.resetCamera(),
    resize: () => view.resize(),
    search: (query, searchOptions) => view.search(query, searchOptions),
    focus: (kind, id, focusOptions) => view.focusNode(kind, id, focusOptions),
    select: (kind, id) => view.selectNode(view.node(kind, id)),
    navigate: () => view.navigateSelection(),
    hitTest: (clientX, clientY, radius) => view.hitTest(clientX, clientY, radius),
    setWorkspace: (nextWorkspace) => view.setWorkspace(nextWorkspace),
    destroy: () => view.destroy(),
  };
}

const TEMPORAL_PRECISIONS = [
  { value: "year", label: "Year" },
  { value: "quarter", label: "Quarter" },
  { value: "month", label: "Month" },
  { value: "date", label: "Calendar date" },
  { value: "datetime", label: "Date and time" },
];

const intrinsicObject = (value) => value && typeof value === "object" && !Array.isArray(value) ? value : {};
const intrinsicText = (value) => String(value ?? "").trim();

function temporalParts(value) {
  const object = intrinsicObject(value);
  const canonical = intrinsicText(typeof value === "string" ? value : object.value ?? object.iso);
  const detected = /^\d{4}$/.test(canonical) ? "year" : /^\d{4}-Q[1-4]$/.test(canonical) ? "quarter" : /^\d{4}-\d{2}$/.test(canonical) ? "month" : /[T ]/.test(canonical) ? "datetime" : "date";
  const precision = object.precision || detected;
  const rawOffset = detected === "datetime" ? canonical.match(/(Z|[+-]\d{2}(?::?\d{2})?)$/i)?.[1] ?? "" : "";
  const offset = !rawOffset ? "" : rawOffset.toUpperCase() === "Z" ? "Z" : `${rawOffset.slice(0, 3)}:${rawOffset.replace(":", "").slice(3) || "00"}`;
  const local = (rawOffset ? canonical.slice(0, -rawOffset.length) : canonical).replace(" ", "T").replace(",", ".");
  return { canonical, precision, offset, local };
}

function temporalEditorState(value) {
  const { canonical, precision, offset, local } = temporalParts(value);
  const year = canonical.slice(0, 4);
  const quarter = precision === "quarter" ? canonical.slice(6, 7) : canonical.length >= 7 ? String(Math.ceil(Number(canonical.slice(5, 7)) / 3)) : "1";
  const month = precision === "quarter" ? `${year}-${String((Number(quarter) - 1) * 3 + 1).padStart(2, "0")}` : canonical.length >= 7 ? canonical.slice(0, 7) : year ? `${year}-01` : "";
  const date = canonical.length >= 10 ? canonical.slice(0, 10) : month ? `${month}-01` : "";
  // Native date/time inputs retain milliseconds. Keep the original value separately
  // so their normalisation cannot discard finer precision on an unchanged save.
  const dateTime = local.includes("T") ? local.replace(/(\.\d{3})\d+$/, "$1") : date ? `${date}T00:00` : "";
  return { precision, year, quarterYear: year, quarter, month, date, dateTime, offset };
}

function comparableLocalDateTime(value) {
  const match = intrinsicText(value).match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::(\d{2})(?:\.(\d+))?)?$/);
  if (!match) return intrinsicText(value);
  return `${match[1]}T${match[2]}:${match[3] || "00"}.${(match[4] || "").replace(/0+$/, "")}`;
}

function temporalValueFromEditor(original, editor) {
  const precision = intrinsicText(editor.precision);
  if (!TEMPORAL_PRECISIONS.some((item) => item.value === precision)) throw new Error("Choose a temporal precision.");
  let canonical = intrinsicText(precision === "quarter" ? editor.quarterYear : editor[precision === "datetime" ? "dateTime" : precision]);
  if (!canonical) return null;
  if (precision === "year" || precision === "quarter") {
    if (!/^\d{1,4}$/.test(canonical) || Number(canonical) < 1) throw new Error("Enter a year between 1 and 9999.");
    canonical = canonical.padStart(4, "0");
    if (precision === "quarter") {
      const quarter = intrinsicText(editor.quarter);
      if (!/^[1-4]$/.test(quarter)) throw new Error("Choose a quarter from 1 to 4.");
      canonical += `-Q${quarter}`;
    }
  }
  const before = temporalEditorState(original);
  if (precision === "datetime") {
    const offset = intrinsicText(editor.offset).toUpperCase();
    if (offset && !/^(?:Z|[+-](?:0\d|1\d|2[0-3]):[0-5]\d)$/.test(offset)) throw new Error("Use Z or an offset such as -06:00. Leave it blank for local time.");
    const unchangedLocal = comparableLocalDateTime(canonical) === comparableLocalDateTime(before.dateTime);
    if (precision === before.precision && unchangedLocal && offset === before.offset.toUpperCase()) return original;
    const originalParts = temporalParts(original);
    // When only the date or offset changes, preserve sub-millisecond seconds too.
    if (comparableLocalDateTime(canonical).split("T")[1] === comparableLocalDateTime(before.dateTime).split("T")[1]
      && originalParts.local.includes("T")) canonical = `${canonical.slice(0, 10)}T${originalParts.local.split("T")[1]}`;
    canonical += offset;
  } else if (precision === before.precision && canonical === temporalParts(original).canonical) return original;
  const result = { ...intrinsicObject(original), value: canonical, precision };
  // Keep an existing compatibility alias consistent with the authoritative value.
  if (Object.hasOwn(result, "iso")) result.iso = canonical;
  return result;
}

const LOCATION_EDITOR_KEYS = ["label", "addressLine", "city", "region", "postalCode", "country", "countryCode", "latitude", "longitude", "provider", "providerId"];

function locationEditorState(value) {
  const original = typeof value === "string" ? { label: value } : intrinsicObject(value);
  return Object.fromEntries(LOCATION_EDITOR_KEYS.map((key) => [key, intrinsicText(original[key])]));
}

function locationValueFromEditor(original, editor) {
  const entries = Object.fromEntries(LOCATION_EDITOR_KEYS.map((key) => [key, intrinsicText(editor[key])]));
  entries.countryCode = entries.countryCode.toUpperCase();
  if (!Object.values(entries).some(Boolean)) return null;
  if (Boolean(entries.latitude) !== Boolean(entries.longitude)) throw new Error("Enter latitude and longitude together.");
  for (const [key, limit] of [["latitude", 90], ["longitude", 180]]) {
    if (!entries[key]) continue;
    const numeric = Number(entries[key]);
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(entries[key]) || !Number.isFinite(numeric) || Math.abs(numeric) > limit) {
      throw new Error(`${key === "latitude" ? "Latitude" : "Longitude"} must be a number between -${limit} and ${limit}.`);
    }
  }
  if (!entries.label && !entries.addressLine && !entries.city && !entries.region && !entries.country && !entries.countryCode && !entries.latitude && !entries.providerId) {
    throw new Error("Add a place name, geographic detail, or coordinates for this location.");
  }
  const before = locationEditorState(original);
  if (typeof original === "object" && original !== null && LOCATION_EDITOR_KEYS.every((key) => entries[key] === before[key])) return original;
  const result = { ...intrinsicObject(original), ...entries };
  for (const key of ["countryCode", "latitude", "longitude", "provider", "providerId"]) {
    if (!entries[key]) delete result[key];
    else if (key === "latitude" || key === "longitude") result[key] = Number(entries[key]);
  }
  if (!result.label) result.label = [result.addressLine, result.city, result.region, result.country || result.countryCode].filter(Boolean).join(", ");
  return result;
}

const contentPanel = document.querySelector("#content-panel");
const contextPanel = document.querySelector("#context-panel");
const modalLayer = document.querySelector("#modal-layer");
const toastStack = document.querySelector("#toast-stack");
const sidebarResizer = document.querySelector("#sidebar-resizer");
const inspectorButton = document.querySelector("#inspector-button");
const inspectorScrim = document.querySelector("#inspector-scrim");
const activityIndicator = document.querySelector("#activity-indicator");
const treeDisclosureButton = document.querySelector("#toggle-template-tree");

let state = emptyWorkspaceState();
let workspaceCatalog = { activeWorkspaceId: state.workspace.id, workspaces: [] };
let route = parseRouteHash(window.location.hash);
let runtime = { desktop: isDesktopRuntime(), ready: false, persistent: false, error: "" };
let pendingCommit = null;
let auditReport = null;
let busy = false;
let modalReturnFocus = null;
const expandedTemplates = new Set();
let treeRouteRevealKey = "";
let pickerSequence = 0;
let adaptivePickerFrame = 0;
let graphView = null;
let renderedGraphProjection = null;
let semanticNavigationTimer = 0;
let templateFieldDrag = null;
const workspaceFilesConfigurationCache = new Map();
const workspaceFilesSetupPrompted = new Set();
const workspaceFilesHydrationPending = new Set();
const SIDEBAR_MIN = 220;
const SIDEBAR_MAX = 520;
const CONTENT_MIN = 700;
const INSPECTOR_INLINE_WIDTH = 292;
const SIDEBAR_STORAGE_KEY = "mks-sidebar-width";
const THEME_STORAGE_KEY = "mks-theme";
const ACCENT_STORAGE_KEY = "mks-accent-color";
const INSPECTOR_STORAGE_KEY = "clade-inspector-expanded";
const DEFAULT_ACCENT = "#0A84FF";
const PICKER_DIALOG_MAX_HEIGHT = 820;
const PICKER_RESULTS_MAX_HEIGHT = 420;
const PICKER_RESULTS_MIN_HEIGHT = 126;
const MODAL_VIEWPORT_GUTTER = 48;
let currentAccent = DEFAULT_ACCENT;

function compactInspectorMode() {
  return matchMedia("(max-width: 1280px)").matches;
}

const storedInspectorPreference = localStorage.getItem(INSPECTOR_STORAGE_KEY);
let inspectorExpanded = !compactInspectorMode() && storedInspectorPreference !== "false";
let inspectorCompact = compactInspectorMode();

const escapeHtml = (value) => String(value ?? "").replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
const escapeAttr = escapeHtml;
const isBlank = (value) => value === null || value === undefined || (typeof value === "string" && value.trim() === "") || (Array.isArray(value) && value.length === 0);
const collectionLabel = (count, singular, plural = `${singular}s`) => `${count.toLocaleString()} ${count === 1 ? singular : plural}`;
const resultTypeLabel = (type) => ({ text: "Text", number: "Number", duration: "Duration", checkbox: "Checkbox", date: "Date", datetime: "Date and time" }[type] ?? fieldTypeLabel(type));

function isIntrinsicTemplate(template) {
  return Boolean(template && (template.kind === "intrinsic" || template.isIntrinsic === true || template.templateKind === "intrinsic" || template.intrinsicKey));
}

function isIntrinsicInstance(instance) {
  if (!instance) return false;
  const template = state.templates.find((entry) => entry.id === instance.templateId);
  return Boolean(instance.canonicalKey || instance.isIntrinsic === true || isIntrinsicTemplate(template));
}

function userTemplates() {
  return state.templates.filter((template) => !isIntrinsicTemplate(template));
}

function intrinsicTemplates() {
  return state.templates.filter(isIntrinsicTemplate);
}

function userInstances() {
  return state.instances.filter((instance) => !isIntrinsicInstance(instance));
}

function userTemplateChildren(templateId) {
  return childrenOf(state, templateId).filter((template) => !isIntrinsicTemplate(template));
}

function userTemplateRoots() {
  const users = userTemplates();
  const userIds = new Set(users.map((template) => template.id));
  return users.filter((template) => !template.parentId || !userIds.has(template.parentId))
    .sort((left, right) => left.name.localeCompare(right.name));
}

function ensureIntrinsicNavigation() {
  const templatesLink = document.querySelector('.nav-item[data-view="templates"]');
  if (!templatesLink || document.querySelector('.nav-item[data-view="intrinsics"]')) return;
  const link = document.createElement("a");
  link.className = "nav-item";
  link.href = "#/intrinsics";
  link.dataset.route = "";
  link.dataset.view = "intrinsics";
  link.innerHTML = '<span>Intrinsic Templates</span><span class="count" id="intrinsic-template-count">0</span>';
  templatesLink.after(link);
}

function setSidebarWidth(value, { persist = true } = {}) {
  const inlineInspectorWidth = compactInspectorMode() ? 0 : INSPECTOR_INLINE_WIDTH;
  const viewportMaximum = Math.max(SIDEBAR_MIN, window.innerWidth - CONTENT_MIN - inlineInspectorWidth);
  const effectiveMaximum = Math.min(SIDEBAR_MAX, viewportMaximum);
  const width = Math.min(effectiveMaximum, Math.max(SIDEBAR_MIN, Math.round(Number(value) || 268)));
  document.documentElement.style.setProperty("--sidebar-width", `${width}px`);
  sidebarResizer?.setAttribute("aria-valuenow", String(width));
  sidebarResizer?.setAttribute("aria-valuemax", String(effectiveMaximum));
  if (persist) localStorage.setItem(SIDEBAR_STORAGE_KEY, String(width));
  return width;
}

function beginSidebarResize(event) {
  if (event.button !== 0) return;
  event.preventDefault();
  sidebarResizer.setPointerCapture?.(event.pointerId);
  document.body.classList.add("resizing-sidebar");
  const move = (moveEvent) => setSidebarWidth(moveEvent.clientX);
  const finish = () => {
    document.body.classList.remove("resizing-sidebar");
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", finish);
    window.removeEventListener("pointercancel", finish);
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", finish);
  window.addEventListener("pointercancel", finish);
}

function formatTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function systemTimeHeaders() {
  return '<th class="system-time-column">Created</th><th class="system-time-column">Edited</th>';
}

function systemTimeCells(record) {
  return `<td class="system-time-cell">${escapeHtml(formatTime(record?.createdAt) || "Not recorded")}</td><td class="system-time-cell">${escapeHtml(formatTime(record?.updatedAt) || "Not recorded")}</td>`;
}

function inspectorRow(label, value, options = {}) {
  return `<div class="inspector-row"><span>${escapeHtml(label)}</span><div>${value || '<span class="quiet-copy">None</span>'}${options.copy ? `<button class="inspector-copy" type="button" data-action="copy-text" data-copy-value="${escapeAttr(options.copy)}">Copy</button>` : ""}</div></div>`;
}

function setInspector(content = "") {
  const hasContent = Boolean(String(content).trim());
  const compactOpen = hasContent && inspectorExpanded && compactInspectorMode();
  inspectorButton.hidden = !hasContent;
  inspectorButton.setAttribute("aria-expanded", String(hasContent && inspectorExpanded));
  document.body.classList.toggle("inspector-collapsed", !hasContent || !inspectorExpanded);
  contextPanel.hidden = !hasContent || !inspectorExpanded;
  contextPanel.setAttribute("aria-hidden", String(!hasContent || !inspectorExpanded));
  contextPanel.setAttribute("role", compactOpen ? "dialog" : "complementary");
  if (compactOpen) contextPanel.setAttribute("aria-modal", "true");
  else contextPanel.removeAttribute("aria-modal");
  contentPanel.inert = compactOpen;
  const sidebar = document.querySelector(".sidebar");
  if (sidebar) sidebar.inert = compactOpen;
  if (inspectorScrim) inspectorScrim.hidden = !compactOpen;
  contextPanel.innerHTML = hasContent
    ? `<header class="inspector-header"><h2>Inspector</h2><button class="icon-button" type="button" data-action="toggle-inspector" aria-label="Close Inspector"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m6 6 8 8M14 6l-8 8"/></svg></button></header><div class="inspector-content">${content}</div>`
    : "";
}

function toggleInspector({ restoreFocus = false } = {}) {
  const opening = !inspectorExpanded;
  inspectorExpanded = !inspectorExpanded;
  localStorage.setItem(INSPECTOR_STORAGE_KEY, String(inspectorExpanded));
  renderInspectorForRoute();
  requestAnimationFrame(() => {
    if (opening && compactInspectorMode()) contextPanel.querySelector("button, a[href]")?.focus();
    else if ((restoreFocus || compactInspectorMode()) && !inspectorExpanded) inspectorButton?.focus();
  });
}

function trapInspectorFocus(event) {
  if (event.key !== "Tab" || !compactInspectorMode() || !inspectorExpanded || !modalLayer.hidden || contextPanel.hidden) return false;
  const focusable = [...contextPanel.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')]
    .filter((node) => !node.closest("[hidden]") && node.getAttribute("aria-hidden") !== "true");
  if (!focusable.length) return false;
  const first = focusable[0];
  const last = focusable.at(-1);
  const active = document.activeElement;
  if (event.shiftKey && (active === first || !contextPanel.contains(active))) {
    event.preventDefault();
    last.focus();
    return true;
  }
  if (!event.shiftKey && (active === last || !contextPanel.contains(active))) {
    event.preventDefault();
    first.focus();
    return true;
  }
  return false;
}

function inboundRelationshipCount(instanceId) {
  const explicit = state.values.reduce((count, record) => {
    const field = state.fields.find((entry) => entry.id === record.fieldId);
    if (!field || !["link", "linkList"].includes(field.type)) return count;
    const values = Array.isArray(record.value) ? record.value : [record.value];
    return count + (values.map(String).includes(String(instanceId)) ? 1 : 0);
  }, 0);
  return explicit + derivedRelationships().filter((entry) => String(entry.targetInstanceId ?? entry.target_instance_id) === String(instanceId)).length;
}

function renderInspectorForRoute() {
  if (route.kind === OBJECT_KINDS.WORKSPACE && route.id === "home") {
    setInspector(`<section class="inspector-section">${inspectorRow("Created", escapeHtml(formatTime(state.workspace.createdAt) || "Not recorded"))}${inspectorRow("Edited", escapeHtml(formatTime(state.workspace.updatedAt) || "Not recorded"))}${inspectorRow("Revision", escapeHtml(state.workspace.revision))}${inspectorRow("Stable ID", `<code>${escapeHtml(state.workspace.id)}</code>`, { copy: state.workspace.id })}</section>`);
    return;
  }
  if (route.kind === OBJECT_KINDS.TEMPLATE || route.kind === OBJECT_KINDS.BASE) {
    const template = state.templates.find((entry) => entry.id === route.id);
    if (!template) return setInspector();
    const scope = baseScope(state, template.id);
    const parent = state.templates.find((entry) => entry.id === template.parentId);
    setInspector(`<section class="inspector-section">${isIntrinsicTemplate(template) ? inspectorRow("Management", '<span class="system-managed-badge">Intrinsic</span>') : ""}${inspectorRow("Created", escapeHtml(formatTime(template.createdAt) || "Not recorded"))}${inspectorRow("Edited", escapeHtml(formatTime(template.updatedAt) || "Not recorded"))}${inspectorRow("Stable ID", `<code>${escapeHtml(template.id)}</code>`, { copy: template.id })}${isIntrinsicTemplate(template) ? inspectorRow("Intrinsic identity", `<code>${escapeHtml(template.intrinsicKey || template.id)}</code>`) : inspectorRow("Parent", parent ? semanticName("template", parent, { editable: false }) : "Root Template")}${inspectorRow("Branch", `${scope.templates.length.toLocaleString()} Templates · ${scope.instances.length.toLocaleString()} Instances`)}</section>`);
    return;
  }
  if (route.kind === OBJECT_KINDS.FIELD) {
    const field = state.fields.find((entry) => entry.id === route.id);
    if (!field) return setInspector();
    const usage = fieldUsage(state, field.id);
    setInspector(`<section class="inspector-section">${inspectorRow("Created", escapeHtml(formatTime(field.createdAt) || "Not recorded"))}${inspectorRow("Edited", escapeHtml(formatTime(field.updatedAt) || "Not recorded"))}${inspectorRow("Stable ID", `<code>${escapeHtml(field.id)}</code>`, { copy: field.id })}${inspectorRow("Introduced on", usage.directTemplates.map((entry) => semanticName("template", entry, { editable: false })).join(" ") || "None")}${inspectorRow("Reach", `${usage.templates.length.toLocaleString()} Templates · ${usage.instances.length.toLocaleString()} Instances`)}</section>`);
    return;
  }
  if (route.kind === OBJECT_KINDS.INSTANCE) {
    const instance = state.instances.find((entry) => entry.id === route.id);
    if (!instance) return setInspector();
    const template = state.templates.find((entry) => entry.id === instance.templateId);
    const outbound = state.values.filter((record) => record.instanceId === instance.id && !isBlank(record.value) && ["link", "linkList"].includes(state.fields.find((field) => field.id === record.fieldId)?.type)).length
      + derivedRelationships().filter((entry) => String(entry.sourceInstanceId ?? entry.source_instance_id) === String(instance.id)).length;
    const inbound = inboundRelationshipCount(instance.id);
    const attachments = state.attachments.filter((entry) => entry.instanceId === instance.id && entry.status === "active").length;
    setInspector(`<section class="inspector-section">${isIntrinsicInstance(instance) ? inspectorRow("Management", '<span class="system-managed-badge">Canonical</span>') : ""}${inspectorRow("Created", escapeHtml(formatTime(instance.createdAt) || "Not recorded"))}${inspectorRow("Edited", escapeHtml(formatTime(instance.updatedAt) || "Not recorded"))}${inspectorRow("Stable ID", `<code>${escapeHtml(instance.id)}</code>`, { copy: instance.id })}${isIntrinsicInstance(instance) ? inspectorRow("Canonical identity", `<code>${escapeHtml(instance.canonicalKey || instance.id)}</code>`) : ""}${inspectorRow("Template", template ? semanticName("template", template, { editable: false }) : "Missing")}${!isIntrinsicInstance(instance) ? inspectorRow("Completion", instance.completed ? '<span class="badge complete">Complete</span>' : '<span class="badge incomplete">Incomplete</span>') : ""}${inspectorRow("Relationships", `${inbound.toLocaleString()} inbound · ${outbound.toLocaleString()} outbound`)}${!isIntrinsicInstance(instance) ? inspectorRow("Attachments", attachments.toLocaleString()) : ""}</section>`);
    return;
  }
  if (route.kind === OBJECT_KINDS.ANALYSIS) {
    const analysis = state.analyses.find((entry) => entry.id === route.id);
    if (!analysis) return setInspector();
    const source = state.templates.find((entry) => entry.id === analysis.sourceTemplateId);
    let result = null;
    try { result = evaluateAnalysis(state, analysis); } catch { /* The detail view presents the validation error. */ }
    setInspector(`<section class="inspector-section">${inspectorRow("Created", escapeHtml(formatTime(analysis.createdAt) || "Not recorded"))}${inspectorRow("Edited", escapeHtml(formatTime(analysis.updatedAt) || "Not recorded"))}${inspectorRow("Stable ID", `<code>${escapeHtml(analysis.id)}</code>`, { copy: analysis.id })}${inspectorRow("Source", source ? semanticName("template", source, { editable: false }) : "Missing Template")}${inspectorRow("Scope", result ? `${result.scopedCount.toLocaleString()} Instances` : "Unavailable")}</section>`);
    return;
  }
  if (route.kind === OBJECT_KINDS.WORKSPACE && route.id === "graph") {
    const graph = renderedGraphProjection ?? buildKnowledgeGraph(state);
    setInspector(`<section class="inspector-section">${inspectorRow("Templates", graph.counts.templates.toLocaleString())}${inspectorRow("Instances", graph.counts.instances.toLocaleString())}${inspectorRow("Inheritance", graph.counts.inheritanceEdges.toLocaleString())}${inspectorRow("Governance", graph.counts.governanceEdges.toLocaleString())}${inspectorRow("Instance links", graph.counts.linkEdges.toLocaleString())}</section>`);
    return;
  }
  setInspector();
}

function setBusy(nextBusy, label = "Working") {
  busy = Boolean(nextBusy);
  document.body.classList.toggle("app-busy", busy);
  document.querySelector("#workspace")?.setAttribute("aria-busy", String(busy));
  if (activityIndicator) {
    activityIndicator.hidden = !busy;
    activityIndicator.setAttribute("aria-label", busy ? label : "Idle");
  }
}

function normalizeAccent(value) {
  const candidate = String(value ?? "").trim();
  const prefixed = candidate.startsWith("#") ? candidate : `#${candidate}`;
  if (/^#[0-9a-f]{3}$/i.test(prefixed)) {
    return `#${[...prefixed.slice(1)].map((character) => character.repeat(2)).join("")}`.toUpperCase();
  }
  return /^#[0-9a-f]{6}$/i.test(prefixed) ? prefixed.toUpperCase() : null;
}

function accentRgb(value) {
  const color = normalizeAccent(value) ?? DEFAULT_ACCENT;
  return [1, 3, 5].map((offset) => Number.parseInt(color.slice(offset, offset + 2), 16));
}

function rgbHex(rgb) {
  return `#${rgb.map((channel) => Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

function mixRgb(from, to, amount) {
  return from.map((channel, index) => channel + ((to[index] - channel) * amount));
}

function relativeLuminance(rgb) {
  const linear = rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return (0.2126 * linear[0]) + (0.7152 * linear[1]) + (0.0722 * linear[2]);
}

function contrastRatio(first, second) {
  const light = Math.max(relativeLuminance(first), relativeLuminance(second));
  const dark = Math.min(relativeLuminance(first), relativeLuminance(second));
  return (light + 0.05) / (dark + 0.05);
}

function readableAccent(rgb, theme) {
  const surface = theme === "light" ? [245, 245, 247] : [10, 10, 12];
  if (contrastRatio(rgb, surface) >= 4.5) return rgb;
  const target = theme === "light" ? [0, 0, 0] : [255, 255, 255];
  for (let step = 1; step <= 20; step += 1) {
    const candidate = mixRgb(rgb, target, step / 20);
    if (contrastRatio(candidate, surface) >= 4.5) return candidate;
  }
  return target;
}

function accentForeground(rgb) {
  return contrastRatio(rgb, [0, 0, 0]) >= contrastRatio(rgb, [255, 255, 255]) ? "#000000" : "#FFFFFF";
}

function syncAppearanceControls() {
  const colorInput = modalLayer.querySelector("[data-accent-color]");
  const hexInput = modalLayer.querySelector("[data-accent-hex]");
  if (colorInput) colorInput.value = currentAccent.toLowerCase();
  if (hexInput && document.activeElement !== hexInput) hexInput.value = currentAccent;
  modalLayer.querySelectorAll("[data-theme-choice]").forEach((control) => {
    const active = control.dataset.themeChoice === document.documentElement.dataset.theme;
    control.classList.toggle("active", active);
    control.setAttribute("aria-pressed", String(active));
  });
}

function applyAccent(value, { persist = true } = {}) {
  const normalized = normalizeAccent(value);
  if (!normalized) return false;
  currentAccent = normalized;
  const rgb = accentRgb(normalized);
  const theme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
  const strong = readableAccent(rgb, theme);
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty("--accent", normalized);
  rootStyle.setProperty("--accent-strong", rgbHex(strong));
  rootStyle.setProperty("--accent-bg", `rgba(${rgb.join(", ")}, ${theme === "light" ? "0.10" : "0.16"})`);
  rootStyle.setProperty("--accent-foreground", accentForeground(strong));
  document.documentElement.dataset.accent = normalized;
  if (persist) localStorage.setItem(ACCENT_STORAGE_KEY, normalized);
  syncAppearanceControls();
  graphView?.setColors?.(graphColors());
  return true;
}

function applyTheme(theme, { persist = true } = {}) {
  const normalized = theme === "light" ? "light" : "dark";
  document.documentElement.dataset.theme = normalized;
  if (persist) localStorage.setItem(THEME_STORAGE_KEY, normalized);
  applyAccent(currentAccent, { persist: false });
  syncAppearanceControls();
}

const conceptDefinitions = Object.freeze({
  "field-type:text": "Stores a single textual value.",
  "field-type:number": "Stores a numeric value without adding display text to the underlying data.",
  "field-type:checkbox": "Stores a true or false value.",
  "field-type:date": "Stores a calendar date.",
  "field-type:datetime": "Stores a date and time.",
  "field-type:temporal": "Stores one authoritative temporal value, from a year to a date and time, and derives its canonical calendar structure.",
  "field-type:location": "Stores one authoritative structured location and derives its canonical geographic structure without requiring duplicate Fields.",
  "field-type:link": "Stores the stable ID of one linked Instance.",
  "field-type:linkList": "Stores an ordered list of stable linked Instance IDs.",
  "field-type:textList": "Stores an ordered list of textual values.",
  "field-type:numberList": "Stores an ordered list of numeric values.",
  "field-type:function": "Calculates a read-only value from other Fields in the same Instance.",
  "field-role:ordinary": "An editable property whose values describe an Instance.",
  "field-role:system": "A property maintained by the application as part of system governance.",
  "field-role:subtype": "A terminal classification property used by a Template branch.",
  "naming:unique": "People enter Instance names and the workspace enforces uniqueness.",
  "naming:generated": "The application generates unique Instance names for a root Template branch.",
});

function conceptName(id) {
  if (id.startsWith("field-type:")) return fieldTypeLabel(id.slice(11));
  if (id.startsWith("field-role:")) return fieldRoleLabel(id.slice(11));
  if (id.startsWith("naming:")) return namingConventionLabel(id.slice(7));
  return id;
}

function conceptLink(prefix, value) {
  const id = `${prefix}:${value}`;
  return `<a class="concept-link" href="${escapeAttr(routeHash("concept", id))}" data-route>${escapeHtml(conceptName(id))}</a>`;
}

function semanticName(kind, object, options = {}) {
  if (!object) return '<span class="missing-object">Missing object</span>';
  const id = object.id;
  const systemManaged = (kind === "template" && isIntrinsicTemplate(object)) || (kind === "instance" && isIntrinsicInstance(object));
  const editable = options.editable !== false && !systemManaged && ["workspace", "template", "field", "instance", "analysis"].includes(kind);
  const href = kind === "workspace" ? routeHash("workspace", "home") : routeHash(kind, id);
  const classes = ["semantic-name", editable ? "renameable" : "", options.className ?? ""].filter(Boolean).join(" ");
  return `<a class="${classes}" href="${escapeAttr(href)}" data-route data-kind="${escapeAttr(kind)}" data-id="${escapeAttr(id)}"${options.current ? ' aria-current="page"' : ""}${editable ? ` data-inline-rename="${escapeAttr(kind)}" title="Double-click to rename everywhere. Press F2 for keyboard editing."` : ""}><span class="name-text">${escapeHtml(object.name)}</span></a>`;
}

function pageHeader(title, options = {}) {
  return `<header class="page-header">
    ${options.breadcrumb ? `<div class="breadcrumb">${options.breadcrumb}</div>` : ""}
    <div class="page-heading-row"><div class="page-heading"><h1 tabindex="-1">${title}</h1>${options.subtitle ? `<p>${escapeHtml(options.subtitle)}</p>` : ""}</div>${options.actions ? `<div class="header-actions">${options.actions}</div>` : ""}</div>
  </header>`;
}

function button(label, action, options = {}) {
  return `<button class="button ${options.primary ? "primary" : ""} ${options.danger ? "danger" : ""} ${options.quiet ? "quiet" : ""}" type="button" data-action="${escapeAttr(action)}"${options.id ? ` data-id="${escapeAttr(options.id)}"` : ""}${options.extra ?? ""}>${options.icon ? `<span aria-hidden="true">${options.icon}</span>` : ""}${escapeHtml(label)}</button>`;
}

function emptyState({ title, body, action = "", compact = false }) {
  return `<section class="empty-state ${compact ? "compact" : ""}"><h2>${escapeHtml(title)}</h2><p>${escapeHtml(body)}</p>${action ? `<div class="empty-actions">${action}</div>` : ""}</section>`;
}

function toast(message, tone = "success") {
  const node = document.createElement("div");
  node.className = `toast ${tone}`;
  node.setAttribute("role", tone === "error" ? "alert" : "status");
  node.setAttribute("aria-atomic", "true");
  const copy = document.createElement("span");
  copy.textContent = message;
  const dismiss = document.createElement("button");
  dismiss.className = "toast-dismiss";
  dismiss.type = "button";
  dismiss.setAttribute("aria-label", "Dismiss notification");
  dismiss.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8"/></svg>';
  const remove = () => {
    node.classList.add("toast-exit");
    window.setTimeout(() => node.remove(), 160);
  };
  dismiss.addEventListener("click", remove);
  node.append(copy, dismiss);
  toastStack.append(node);
  window.setTimeout(remove, tone === "error" ? 8000 : 4800);
}

function showModal(content, { label = "Dialog", wide = false } = {}) {
  if (modalLayer.hidden) {
    modalReturnFocus = document.activeElement instanceof HTMLElement && document.activeElement !== document.body
      ? document.activeElement
      : null;
  }
  modalLayer.hidden = false;
  const pickerCapable = content.includes("data-searchable-picker");
  modalLayer.innerHTML = `<div class="modal-backdrop" data-action="close-modal"></div><section class="modal ${wide ? "wide" : ""} ${pickerCapable ? "picker-capable" : ""}" role="dialog" aria-modal="true" aria-label="${escapeAttr(label)}">${content}</section>`;
  requestAnimationFrame(() => (modalLayer.querySelector("[autofocus]") ?? modalLayer.querySelector("input:not([type='hidden']), textarea, button, a[href]"))?.focus());
}

function closeModal({ restoreFocus = true } = {}) {
  const returnFocus = modalReturnFocus;
  if (adaptivePickerFrame) cancelAnimationFrame(adaptivePickerFrame);
  adaptivePickerFrame = 0;
  modalLayer.hidden = true;
  modalLayer.innerHTML = "";
  pendingCommit = null;
  modalReturnFocus = null;
  if (restoreFocus && returnFocus?.isConnected) requestAnimationFrame(() => returnFocus.focus({ preventScroll: true }));
}

function openAppearance() {
  const theme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
  showModal(`${modalHeader("Appearance", "Choose a comfortable theme and an accent used throughout the application.")}
    <div class="appearance-settings">
      <section class="appearance-section" aria-labelledby="appearance-theme-label">
        <div><h3 id="appearance-theme-label">Theme</h3><p>Use a light or dark system surface.</p></div>
        <div class="appearance-theme-options" role="group" aria-label="Colour theme">
          <button class="appearance-theme-choice ${theme === "light" ? "active" : ""}" type="button" data-action="set-appearance-theme" data-theme-choice="light" aria-pressed="${theme === "light"}"><span class="theme-preview light" aria-hidden="true"><i></i><i></i></span><strong>Light</strong></button>
          <button class="appearance-theme-choice ${theme === "dark" ? "active" : ""}" type="button" data-action="set-appearance-theme" data-theme-choice="dark" aria-pressed="${theme === "dark"}"><span class="theme-preview dark" aria-hidden="true"><i></i><i></i></span><strong>Dark</strong></button>
        </div>
      </section>
      <section class="appearance-section" aria-labelledby="appearance-accent-label">
        <div><h3 id="appearance-accent-label">Accent colour</h3><p>Links, selections, focus rings, and primary actions update immediately.</p></div>
        <div class="accent-editor">
          <label class="accent-color-well"><span class="visually-hidden">Choose accent colour</span><input type="color" value="${escapeAttr(currentAccent.toLowerCase())}" data-accent-color></label>
          <label class="accent-hex-field"><span class="visually-hidden">Accent hexadecimal value</span><input type="text" value="${escapeAttr(currentAccent)}" data-accent-hex inputmode="text" maxlength="7" autocomplete="off" spellcheck="false" aria-describedby="accent-validation"></label>
          <button class="button quiet" type="button" data-action="reset-accent">Reset</button>
        </div>
        <p class="accent-validation" id="accent-validation" data-accent-error aria-live="polite">Enter a three- or six-digit hexadecimal colour.</p>
      </section>
      <div class="appearance-preview" aria-label="Accent preview"><span></span><strong>Live preview</strong><small>Appearance is shared across workspaces; workspace data remains discrete.</small></div>
      <div class="modal-actions"><button class="button primary" type="button" data-action="close-modal">Done</button></div>
    </div>`, { label: "Appearance settings" });
  syncAppearanceControls();
}

function handleAccentControl(control) {
  const isColorWell = control.matches("[data-accent-color]");
  const normalized = normalizeAccent(control.value);
  const error = modalLayer.querySelector("[data-accent-error]");
  const hex = modalLayer.querySelector("[data-accent-hex]");
  if (!normalized) {
    control.setAttribute("aria-invalid", "true");
    if (error) error.textContent = "Enter a valid hexadecimal colour, such as #7C3AED.";
    return;
  }
  control.removeAttribute("aria-invalid");
  if (hex) hex.removeAttribute("aria-invalid");
  if (error) error.textContent = "Accent changes are saved automatically for this application.";
  applyAccent(normalized);
  if (isColorWell && hex) hex.value = normalized;
}

function trapModalFocus(event) {
  if (event.key !== "Tab" || modalLayer.hidden) return false;
  const dialog = modalLayer.querySelector(".modal");
  if (!dialog) return false;
  const focusable = [...dialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
    .filter((node) => !node.closest("[hidden]") && node.getAttribute("aria-hidden") !== "true");
  if (!focusable.length) {
    event.preventDefault();
    dialog.focus();
    return true;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const active = document.activeElement;
  if (event.shiftKey && (active === first || !dialog.contains(active))) {
    event.preventDefault();
    last.focus();
    return true;
  }
  if (!event.shiftKey && (active === last || !dialog.contains(active))) {
    event.preventDefault();
    first.focus();
    return true;
  }
  return false;
}

function resetAdaptivePickerDialog(dialog) {
  if (!dialog) return;
  if (adaptivePickerFrame) cancelAnimationFrame(adaptivePickerFrame);
  adaptivePickerFrame = 0;
  dialog.classList.remove("picker-expanded", "picker-overflow-fallback");
  dialog.style.removeProperty("--adaptive-modal-height");
  dialog.style.removeProperty("--adaptive-picker-results-height");
}

function scheduleAdaptivePickerLayout(picker) {
  const dialog = picker?.closest(".modal.picker-capable");
  const popover = picker?.querySelector("[data-picker-popover]");
  const results = picker?.querySelector("[data-picker-options]");
  if (!dialog || !popover || popover.hidden || !results) return;

  dialog.classList.add("picker-expanded");
  if (adaptivePickerFrame) cancelAnimationFrame(adaptivePickerFrame);
  adaptivePickerFrame = requestAnimationFrame(() => {
    adaptivePickerFrame = 0;
    if (!dialog.isConnected || popover.hidden) return;

    dialog.style.removeProperty("--adaptive-modal-height");
    dialog.style.removeProperty("--adaptive-picker-results-height");

    const safeHeight = Math.max(0, Math.min(PICKER_DIALOG_MAX_HEIGHT, window.innerHeight - MODAL_VIEWPORT_GUTTER));
    const currentResultsHeight = results.getBoundingClientRect().height;
    const nonResultsHeight = Math.max(0, dialog.scrollHeight - currentResultsHeight);
    const desiredResultsHeight = Math.min(PICKER_RESULTS_MAX_HEIGHT, results.scrollHeight);
    const availableResultsHeight = Math.max(0, safeHeight - nonResultsHeight);
    const minimumResultsHeight = Math.min(PICKER_RESULTS_MIN_HEIGHT, desiredResultsHeight);
    const naturalResultsHeight = Math.min(desiredResultsHeight, availableResultsHeight);
    const needsViewportFallback = desiredResultsHeight > 0 && naturalResultsHeight < minimumResultsHeight;
    const allocatedResultsHeight = needsViewportFallback ? minimumResultsHeight : naturalResultsHeight;

    dialog.classList.toggle("picker-overflow-fallback", needsViewportFallback);
    dialog.style.setProperty("--adaptive-picker-results-height", `${Math.floor(allocatedResultsHeight)}px`);
    dialog.style.setProperty("--adaptive-modal-height", `${Math.floor(Math.min(safeHeight, nonResultsHeight + allocatedResultsHeight))}px`);
  });
}

function closePicker(picker, { restoreFocus = false } = {}) {
  if (!picker) return;
  const popover = picker.querySelector("[data-picker-popover]");
  const trigger = picker.querySelector("[data-action='toggle-picker']");
  if (popover) popover.hidden = true;
  trigger?.setAttribute("aria-expanded", "false");
  const dialog = picker.closest(".modal.picker-capable");
  if (dialog && !dialog.querySelector("[data-picker-popover]:not([hidden])")) resetAdaptivePickerDialog(dialog);
  if (restoreFocus) trigger?.focus();
}

function closeAllPickers(except = null) {
  document.querySelectorAll("[data-searchable-picker]").forEach((picker) => {
    if (picker !== except) closePicker(picker);
  });
}

function filterPicker(picker, query = "") {
  const normalized = query.trim().toLocaleLowerCase();
  const options = [...picker.querySelectorAll("[data-picker-option]")];
  let visible = 0;
  options.forEach((option) => {
    const matches = !normalized || option.dataset.searchText.includes(normalized);
    option.hidden = !matches;
    if (matches) visible += 1;
  });
  const empty = picker.querySelector("[data-picker-empty]");
  if (empty) empty.hidden = visible > 0;
  if (!picker.querySelector("[data-picker-popover]")?.hidden) scheduleAdaptivePickerLayout(picker);
  return options.filter((option) => !option.hidden);
}

function openPicker(picker) {
  if (!picker) return;
  closeAllPickers(picker);
  const popover = picker.querySelector("[data-picker-popover]");
  const trigger = picker.querySelector("[data-action='toggle-picker']");
  const search = picker.querySelector("[data-picker-search]");
  if (!popover || !trigger || !search) return;
  popover.hidden = false;
  trigger.setAttribute("aria-expanded", "true");
  search.value = "";
  filterPicker(picker);
  scheduleAdaptivePickerLayout(picker);
  requestAnimationFrame(() => search.focus());
}

function pickerSelectionValues(picker) {
  return [...picker.querySelectorAll("[data-picker-hidden] [data-picker-value]")].map((input) => input.value).filter(Boolean);
}

function pickerOptionLabel(picker, value) {
  const option = [...picker.querySelectorAll("[data-picker-option]")].find((entry) => entry.dataset.value === value);
  return option?.dataset.label ?? `Unavailable · ${value}`;
}

function orderedPickerSelectionMarkup(values, labelForValue) {
  if (!values.length) return '<div class="picker-selected-items" data-picker-selected-items hidden></div>';
  return `<div class="picker-selected-items" data-picker-selected-items role="group" aria-label="Selected items in order" aria-live="polite"><div class="picker-selected-heading"><span>Selected order</span><small>Use the arrows to reorder</small></div><ol>${values.map((value, index) => {
    const label = labelForValue(value);
    return `<li data-picker-selected-value="${escapeAttr(value)}"><span class="picker-order-number" aria-hidden="true">${index + 1}</span><span class="picker-selected-label">${escapeHtml(label)}</span><span class="picker-order-actions"><button type="button" data-action="move-picker-selection" data-value="${escapeAttr(value)}" data-direction="up" aria-label="Move ${escapeAttr(label)} up"${index === 0 ? " disabled" : ""}>↑</button><button type="button" data-action="move-picker-selection" data-value="${escapeAttr(value)}" data-direction="down" aria-label="Move ${escapeAttr(label)} down"${index === values.length - 1 ? " disabled" : ""}>↓</button><button type="button" data-action="remove-picker-selection" data-value="${escapeAttr(value)}" aria-label="Remove ${escapeAttr(label)}">×</button></span></li>`;
  }).join("")}</ol></div>`;
}

function writeOrderedPickerSelection(picker, values) {
  const hidden = picker.querySelector("[data-picker-hidden]");
  hidden.innerHTML = values.map((entry) => `<input type="hidden" name="${escapeAttr(picker.dataset.pickerName)}" value="${escapeAttr(entry)}" data-picker-value>`).join("");
  const selectedSet = new Set(values);
  picker.querySelectorAll("[data-picker-option]").forEach((option) => option.setAttribute("aria-selected", String(selectedSet.has(option.dataset.value))));
}

function updatePickerPresentation(picker) {
  const selectedValues = pickerSelectionValues(picker);
  const label = picker.querySelector("[data-picker-label]");
  if (!label) return;
  if (picker.dataset.multiple === "true") {
    label.textContent = !selectedValues.length ? "Choose one or more" : selectedValues.length === 1 ? pickerOptionLabel(picker, selectedValues[0]) : `${selectedValues.length} selected`;
    const current = picker.querySelector("[data-picker-selected-items]");
    current?.replaceWith(document.createRange().createContextualFragment(orderedPickerSelectionMarkup(selectedValues, (value) => pickerOptionLabel(picker, value))));
  } else {
    const selected = picker.querySelector("[data-picker-option][aria-selected='true']");
    label.textContent = selected?.querySelector("strong")?.textContent ?? "Choose an option";
  }
  if (!picker.querySelector("[data-picker-popover]")?.hidden) scheduleAdaptivePickerLayout(picker);
}

function choosePickerOption(option) {
  const picker = option.closest("[data-searchable-picker]");
  if (!picker) return;
  const multiple = picker.dataset.multiple === "true";
  const value = option.dataset.value ?? "";
  const hidden = picker.querySelector("[data-picker-hidden]");
  if (multiple) {
    const selectedValues = toggleOrderedSelection(pickerSelectionValues(picker), value);
    writeOrderedPickerSelection(picker, selectedValues);
  } else {
    picker.querySelectorAll("[data-picker-option]").forEach((entry) => entry.setAttribute("aria-selected", String(entry === option)));
    const input = hidden.querySelector("[data-picker-value]");
    if (input) {
      input.value = value;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }
  updatePickerPresentation(picker);
  if (!multiple) closePicker(picker, { restoreFocus: true });
}

function movePickerSelection(control) {
  const picker = control.closest("[data-searchable-picker]");
  if (!picker) return;
  const values = moveOrderedSelection(pickerSelectionValues(picker), control.dataset.value, control.dataset.direction);
  writeOrderedPickerSelection(picker, values);
  updatePickerPresentation(picker);
  requestAnimationFrame(() => {
    const row = [...picker.querySelectorAll("[data-picker-selected-value]")].find((entry) => entry.dataset.pickerSelectedValue === control.dataset.value);
    row?.querySelector(`[data-direction="${control.dataset.direction}"]`)?.focus();
  });
}

function removePickerSelection(control) {
  const picker = control.closest("[data-searchable-picker]");
  if (!picker) return;
  const values = toggleOrderedSelection(pickerSelectionValues(picker), control.dataset.value);
  writeOrderedPickerSelection(picker, values);
  updatePickerPresentation(picker);
  requestAnimationFrame(() => picker.querySelector("[data-action='toggle-picker']")?.focus());
}

function handlePickerKeydown(event) {
  const picker = event.target.closest?.("[data-searchable-picker]");
  if (!picker) return false;
  const trigger = event.target.closest("[data-action='toggle-picker']");
  if (trigger && ["ArrowDown", "ArrowUp"].includes(event.key)) {
    event.preventDefault();
    openPicker(picker);
    requestAnimationFrame(() => {
      const options = [...picker.querySelectorAll("[data-picker-option]")].filter((entry) => !entry.hidden);
      (event.key === "ArrowUp" ? options.at(-1) : options[0])?.focus();
    });
    return true;
  }
  const search = event.target.closest("[data-picker-search]");
  const option = event.target.closest("[data-picker-option]");
  const visible = [...picker.querySelectorAll("[data-picker-option]")].filter((entry) => !entry.hidden);
  if (search && event.key === "ArrowDown" && visible.length) {
    event.preventDefault();
    visible[0].focus();
    return true;
  }
  if (search && event.key === "ArrowUp" && visible.length) {
    event.preventDefault();
    visible.at(-1).focus();
    return true;
  }
  if (search && event.key === "Enter" && visible.length) {
    event.preventDefault();
    choosePickerOption(visible[0]);
    return true;
  }
  if (option && ["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
    event.preventDefault();
    const current = visible.indexOf(option);
    const next = event.key === "Home" ? 0 : event.key === "End" ? visible.length - 1 : event.key === "ArrowDown" ? Math.min(current + 1, visible.length - 1) : Math.max(current - 1, 0);
    visible[next]?.focus();
    return true;
  }
  if (event.key === "Escape" && !picker.querySelector("[data-picker-popover]")?.hidden) {
    event.preventDefault();
    closePicker(picker, { restoreFocus: true });
    return true;
  }
  return false;
}

function modalHeader(title, body = "") {
  return `<header class="modal-header"><div><h2>${escapeHtml(title)}</h2>${body ? `<p>${escapeHtml(body)}</p>` : ""}</div><button class="icon-button" type="button" data-action="close-modal" aria-label="Close"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m6 6 8 8M14 6l-8 8"/></svg></button></header>`;
}

function formField(label, control, hint = "") {
  if (control.includes("data-searchable-picker")) return `<fieldset class="form-field picker-form-field"><legend>${escapeHtml(label)}</legend>${control}${hint ? `<small>${escapeHtml(hint)}</small>` : ""}</fieldset>`;
  return `<label class="form-field"><span>${escapeHtml(label)}</span>${control}${hint ? `<small>${escapeHtml(hint)}</small>` : ""}</label>`;
}

function searchablePicker({ name, items = [], selected = "", blankLabel = "None", required = false, multiple = false, dataAttributes = "", searchLabel = "Search options" }) {
  const id = `picker-${++pickerSequence}`;
  const normalized = items.map((entry) => ({
    value: String(entry.value ?? entry.id),
    label: String(entry.label ?? entry.name),
    detail: String(entry.detail ?? ""),
  }));
  const orderedSelectedValues = [...new Set((multiple ? (Array.isArray(selected) ? selected : []) : [selected]).map(String).filter((value) => multiple ? Boolean(value) : true))];
  const selectedValues = new Set(orderedSelectedValues);
  const options = blankLabel !== null && !multiple ? [{ value: "", label: blankLabel, detail: "" }, ...normalized] : normalized;
  const selectedLabels = orderedSelectedValues.map((value) => normalized.find((entry) => entry.value === value)?.label ?? `Unavailable · ${value}`);
  const display = multiple
    ? selectedLabels.length ? selectedLabels.length === 1 ? selectedLabels[0] : `${selectedLabels.length} selected` : "Choose one or more"
    : options.find((entry) => selectedValues.has(entry.value))?.label ?? blankLabel ?? "Choose an option";
  const hiddenControls = multiple
    ? orderedSelectedValues.map((value) => `<input type="hidden" name="${escapeAttr(name)}" value="${escapeAttr(value)}" data-picker-value>`).join("")
    : `<input type="hidden" name="${escapeAttr(name)}" value="${escapeAttr(String(selected ?? ""))}" data-picker-value ${dataAttributes}>`;
  return `<div class="searchable-picker" data-searchable-picker data-picker-name="${escapeAttr(name)}" data-multiple="${multiple}" data-required="${required}">
    <span data-picker-hidden>${hiddenControls}</span>
    <button class="picker-trigger" type="button" data-action="toggle-picker" aria-haspopup="listbox" aria-expanded="false" aria-controls="${id}-list"><span data-picker-label>${escapeHtml(display)}</span><span class="picker-chevron" aria-hidden="true"></span></button>
    <div class="picker-popover" data-picker-popover hidden>
      <label class="picker-search"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="4.75"/><path d="m12 12 4 4"/></svg><span class="visually-hidden">${escapeHtml(searchLabel)}</span><input type="search" data-picker-search role="combobox" aria-label="${escapeAttr(searchLabel)}" aria-autocomplete="list" aria-expanded="true" aria-controls="${id}-list" autocomplete="off" placeholder="${escapeAttr(searchLabel)}…"></label>
      ${multiple ? orderedPickerSelectionMarkup(orderedSelectedValues, (value) => normalized.find((entry) => entry.value === value)?.label ?? `Unavailable · ${value}`) : ""}
      <div class="picker-options" id="${id}-list" role="listbox" data-picker-options${multiple ? ' aria-multiselectable="true"' : ""}>
        ${options.map((entry) => `<button class="picker-option" type="button" role="option" tabindex="-1" data-action="select-picker-option" data-picker-option data-value="${escapeAttr(entry.value)}" data-label="${escapeAttr(entry.label)}" data-search-text="${escapeAttr(`${entry.label} ${entry.detail}`.toLocaleLowerCase())}" aria-selected="${selectedValues.has(entry.value)}"><span class="picker-check" aria-hidden="true">✓</span><span><strong>${escapeHtml(entry.label)}</strong>${entry.detail ? `<small>${escapeHtml(entry.detail)}</small>` : ""}</span></button>`).join("")}
      </div>
      <p class="picker-empty" data-picker-empty hidden>No matching options</p>
    </div>
  </div>`;
}

function templatePickerItems({ excludeIds = new Set(), includeIntrinsic = true } = {}) {
  return state.templates
    .filter((template) => !excludeIds.has(template.id) && (includeIntrinsic || !isIntrinsicTemplate(template)))
    .map((template) => {
      const lineage = templateLineage(state, template.id);
      return {
        value: template.id,
        label: template.name,
        detail: `${isIntrinsicTemplate(template) ? "Intrinsic · " : ""}${lineage.map((entry) => entry.name).join(" › ")}`,
      };
    })
    .sort((left, right) => left.detail.localeCompare(right.detail) || left.label.localeCompare(right.label));
}

function updateChrome() {
  ensureIntrinsicNavigation();
  document.querySelector("#workspace-name").textContent = state.workspace.name;
  document.querySelector("#template-count").textContent = userTemplates().length;
  const intrinsicCount = document.querySelector("#intrinsic-template-count");
  if (intrinsicCount) intrinsicCount.textContent = intrinsicTemplates().length;
  document.querySelector("#base-count").textContent = userTemplates().length;
  document.querySelector("#field-count").textContent = state.fields.length;
  document.querySelector("#instance-count").textContent = userInstances().length;
  document.querySelector("#analysis-count").textContent = state.analyses.length;
  const managedFiles = state.attachments.length + (state.inboxFiles?.length ?? 0);
  document.querySelector("#file-count").textContent = managedFiles;
  const folderConnected = workspaceFilesConfiguration().status === "configured";
  const vaultWarning = String(activeWorkspaceDescriptor()?.vaultWarning ?? "").trim();
  const vaultNeedsAttention = runtime.ready && !runtime.error && Boolean(vaultWarning);
  const repositoryStatus = runtime.error ? "Repository error" : vaultNeedsAttention ? "Workspace Folder needs attention" : runtime.ready ? runtime.persistent ? folderConnected ? "Saved to Workspace Folder" : "Saved on this computer" : "Preview session" : "Connecting";
  const revisionLabel = runtime.ready ? `Revision ${state.workspace.revision}${vaultNeedsAttention ? " · Refresh available" : ""}` : "Opening workspace";
  const statusCopy = document.querySelector(".sidebar-status-copy");
  const refreshButton = document.querySelector("#vault-refresh-button");
  document.querySelector("#runtime-label").textContent = runtime.error ? "Workspace unavailable" : runtime.persistent ? folderConnected ? "Portable workspace" : "Clade workspace" : "Browser preview";
  document.querySelector("#repository-status").textContent = repositoryStatus;
  document.querySelector("#revision-label").textContent = revisionLabel;
  document.querySelector("#status-dot").className = `status-dot ${runtime.error ? "error" : vaultNeedsAttention ? "warning" : runtime.ready ? "ready" : ""}`;
  statusCopy.title = vaultNeedsAttention ? vaultWarning : "";
  statusCopy.setAttribute("aria-label", vaultNeedsAttention ? `${repositoryStatus}. ${vaultWarning}` : `${repositoryStatus}. ${revisionLabel}`);
  refreshButton.hidden = !vaultNeedsAttention;
  refreshButton.title = vaultNeedsAttention ? `Refresh Workspace Folder. ${vaultWarning}` : "";
  refreshButton.setAttribute("aria-label", vaultNeedsAttention ? `Refresh Workspace Folder. ${vaultWarning}` : "Refresh Workspace Folder");
  const routedTemplate = route.kind === OBJECT_KINDS.TEMPLATE ? state.templates.find((entry) => entry.id === route.id) : null;
  const activeWorkspaceView = route.kind === OBJECT_KINDS.WORKSPACE
    ? route.id
    : routedTemplate && isIntrinsicTemplate(routedTemplate)
      ? "intrinsics"
      : owningWorkspace(route.kind);
  document.querySelectorAll(".nav-item").forEach((node) => {
    const active = node.dataset.view === activeWorkspaceView;
    node.classList.toggle("active", active);
    if (active) node.setAttribute("aria-current", "page");
    else node.removeAttribute("aria-current");
  });
  document.title = `${titleForRoute(state, route)} · Clade`;
  renderTree();
}

function renderTreeNode(template, depth = 0, isLast = false) {
  const children = userTemplateChildren(template.id);
  const open = expandedTemplates.has(template.id);
  return `<div class="tree-branch ${isLast ? "is-last" : ""}">
    <div class="tree-node" role="treeitem" aria-level="${depth + 1}"${children.length ? ` aria-expanded="${open}"` : ""}>
      ${children.length ? `<button class="tree-toggle" type="button" tabindex="-1" data-action="toggle-tree" data-id="${escapeAttr(template.id)}" aria-expanded="${open}" aria-label="${open ? "Collapse" : "Expand"} ${escapeAttr(template.name)}"><span aria-hidden="true"></span></button>` : '<span class="tree-spacer" aria-hidden="true"></span>'}
      ${semanticName("template", template, { className: `tree-link ${route.id === template.id && route.kind === "template" ? "active" : ""}`, current: route.id === template.id && route.kind === "template" })}
      <a class="tree-base ${route.id === template.id && route.kind === "base" ? "active" : ""}" href="${escapeAttr(routeHash("base", template.id))}" data-route data-id="${escapeAttr(template.id)}"${route.id === template.id && route.kind === "base" ? ' aria-current="page"' : ""} aria-label="Open ${escapeAttr(template.name)} Base" title="Open Base">Base</a>
    </div>
    ${open ? `<div class="tree-children" role="group">${children.map((child, index) => renderTreeNode(child, depth + 1, index === children.length - 1)).join("")}</div>` : ""}
  </div>`;
}

function renderTree() {
  const container = document.querySelector("#template-tree");
  const focusedTemplateId = document.activeElement?.closest?.(".tree-link")?.dataset.id;
  const liveTemplateIds = new Set(state.templates.map((template) => template.id));
  for (const templateId of expandedTemplates) {
    if (!liveTemplateIds.has(templateId)) expandedTemplates.delete(templateId);
  }
  if (!userTemplates().length) {
    container.innerHTML = '<p class="tree-empty">No Templates yet</p>';
    updateTreeDisclosureControl();
    return;
  }
  const routeRevealKey = `${route.kind}:${route.id}`;
  const routedTemplate = state.templates.find((template) => template.id === route.id);
  if (treeRouteRevealKey !== routeRevealKey && [OBJECT_KINDS.TEMPLATE, OBJECT_KINDS.BASE].includes(route.kind) && !isIntrinsicTemplate(routedTemplate)) {
    for (const ancestor of templateLineage(state, route.id).slice(0, -1)) expandedTemplates.add(ancestor.id);
  }
  treeRouteRevealKey = routeRevealKey;
  const roots = userTemplateRoots();
  container.innerHTML = roots.map((template, index) => renderTreeNode(template, 0, index === roots.length - 1)).join("");
  const links = [...container.querySelectorAll(".tree-link")];
  links.forEach((link) => { link.tabIndex = -1; });
  const roving = links.find((link) => link.dataset.id === focusedTemplateId)
    ?? links.find((link) => link.classList.contains("active"))
    ?? links[0];
  if (roving) roving.tabIndex = 0;
  updateTreeDisclosureControl();
}

function expandableTemplateIds() {
  return userTemplates().filter((template) => userTemplateChildren(template.id).length).map((template) => template.id);
}

function updateTreeDisclosureControl() {
  if (!treeDisclosureButton) return;
  const expandable = expandableTemplateIds();
  const allExpanded = expandable.length > 0 && expandable.every((id) => expandedTemplates.has(id));
  const label = allExpanded ? "Collapse all Templates" : "Expand all Templates";
  treeDisclosureButton.disabled = expandable.length === 0;
  treeDisclosureButton.dataset.mode = allExpanded ? "collapse" : "expand";
  treeDisclosureButton.setAttribute("aria-label", label);
  treeDisclosureButton.setAttribute("title", label);
  treeDisclosureButton.setAttribute("aria-pressed", String(allExpanded));
}

function toggleAllTemplateBranches() {
  const expandable = expandableTemplateIds();
  const collapse = expandable.length > 0 && expandable.every((id) => expandedTemplates.has(id));
  if (collapse) expandable.forEach((id) => expandedTemplates.delete(id));
  else expandable.forEach((id) => expandedTemplates.add(id));
  renderTree();
}

function handleTreeKeydown(event) {
  const control = event.target.closest?.(".tree-link, .tree-toggle");
  if (!control || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return false;
  const node = control.closest(".tree-node");
  const toggle = node?.querySelector(":scope > .tree-toggle");
  const links = [...document.querySelectorAll("#template-tree .tree-link")];
  const currentLink = control.classList.contains("tree-link") ? control : node?.querySelector(":scope > .tree-link");
  if (["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key) && currentLink) {
    event.preventDefault();
    const current = links.indexOf(currentLink);
    const next = event.key === "Home" ? 0 : event.key === "End" ? links.length - 1 : event.key === "ArrowDown" ? Math.min(current + 1, links.length - 1) : Math.max(current - 1, 0);
    links.forEach((link, index) => { link.tabIndex = index === next ? 0 : -1; });
    links[next]?.focus();
    return true;
  }
  if (event.key === "ArrowRight") {
    if (toggle?.getAttribute("aria-expanded") === "false") {
      event.preventDefault();
      toggle.click();
      requestAnimationFrame(() => node.querySelector(".tree-link")?.focus());
      return true;
    }
    const child = node?.parentElement?.querySelector(":scope > .tree-children > .tree-branch > .tree-node .tree-link");
    if (child) { event.preventDefault(); child.focus(); return true; }
  }
  if (event.key === "ArrowLeft") {
    if (toggle?.getAttribute("aria-expanded") === "true") {
      event.preventDefault();
      toggle.click();
      requestAnimationFrame(() => node.querySelector(".tree-link")?.focus());
      return true;
    }
    const parent = node?.parentElement?.parentElement?.closest(".tree-branch")?.querySelector(":scope > .tree-node .tree-link");
    if (parent) { event.preventDefault(); parent.focus(); return true; }
  }
  return false;
}

function renderOverview() {
  const templates = userTemplates();
  const intrinsics = intrinsicTemplates();
  if (!templates.length) {
    contentPanel.innerHTML = `${pageHeader(semanticName("workspace", state.workspace, { className: "heading-link" }), { subtitle: "A dedicated, live metadata workspace" })}
      ${emptyState({
        title: "Begin with your first Template",
        body: "Templates define the structure of every Instance. Create a root Template now, then add Fields and descendants as your system takes shape.",
        action: button("Create Template", "create-template", { primary: true, icon: "+" }),
      })}`;
    return;
  }
  const latest = [...state.history].slice(0, 5);
  contentPanel.innerHTML = `${pageHeader(semanticName("workspace", state.workspace, { className: "heading-link" }), { subtitle: "Your live metadata workspace", actions: button("Create Template", "create-template", { primary: true, icon: "+" }) })}
    <section class="stat-grid">
      <a href="#/templates" data-route class="stat-card"><span>Templates</span><strong>${templates.length}</strong><small>Structure and inheritance</small></a>
      <a href="#/intrinsics" data-route class="stat-card"><span>Intrinsic Templates</span><strong>${intrinsics.length}</strong><small>Structure Clade derives</small></a>
      <a href="#/bases" data-route class="stat-card"><span>Bases</span><strong>${templates.length}</strong><small>Your live Template branches</small></a>
      <a href="#/fields" data-route class="stat-card"><span>Fields</span><strong>${state.fields.length}</strong><small>Canonical definitions</small></a>
      <a href="#/instances" data-route class="stat-card"><span>Instances</span><strong>${userInstances().length}</strong><small>Structured records</small></a>
    </section>
    <section class="section-block"><div class="section-heading"><div><h2>Root Templates</h2></div></div><div class="card-grid">${userTemplateRoots().map((template) => templateCard(template)).join("")}</div></section>
    <section class="section-block"><div class="section-heading"><div><h2>Recent changes</h2></div><a href="#/history" data-route>View history</a></div>${latest.length ? historyList(latest) : '<p class="quiet-copy">No changes have been recorded yet.</p>'}</section>`;
}

function templateCard(template) {
  const scope = baseScope(state, template.id);
  return `<article class="object-card"><div class="card-top">${semanticName("template", template)}<span class="version">v${template.version}</span></div><p>${escapeHtml(template.definition || "No definition yet.")}</p><div class="card-meta"><span>${collectionLabel(scope.templates.length - 1, "descendant")}</span><span>${collectionLabel(scope.instances.length, "Instance")}</span></div><a class="card-action" href="${escapeAttr(routeHash("base", template.id))}" data-route>Open Base <span>→</span></a></article>`;
}

function renderTemplates() {
  const templates = userTemplates();
  contentPanel.innerHTML = `${pageHeader("Templates", { subtitle: "Inheritance, Field contracts, and naming", actions: button("Create Template", "create-template", { primary: true, icon: "+" }) })}
    ${templates.length ? `<section class="hierarchy-canvas" role="tree" aria-label="Template hierarchy">${userTemplateRoots().map((template, index, roots) => hierarchyCard(template, 0, index === roots.length - 1)).join("")}</section>` : emptyState({ title: "No Templates have been defined", body: "Create a root Template to establish the first branch of your system.", action: button("Create Template", "create-template", { primary: true, icon: "+" }) })}`;
}

function hierarchyCard(template, depth, isLast = false) {
  const children = userTemplateChildren(template.id);
  const direct = directTemplateFields(state, template.id).length;
  return `<div class="hierarchy-branch ${isLast ? "is-last" : ""}">
    <div class="hierarchy-row" role="treeitem" aria-level="${depth + 1}"${children.length ? ' aria-expanded="true"' : ""}><article class="hierarchy-card"><div>${semanticName("template", template)}</div><div class="hierarchy-facts"><span>${collectionLabel(direct, "direct Field")}</span><span>${collectionLabel(state.instances.filter((entry) => entry.templateId === template.id).length, "Instance")}</span><a href="${escapeAttr(routeHash("base", template.id))}" data-route>Open Base</a></div></article></div>
    ${children.length ? `<div class="hierarchy-children" role="group">${children.map((child, index) => hierarchyCard(child, depth + 1, index === children.length - 1)).join("")}</div>` : ""}
  </div>`;
}

function intrinsicFamily(template) {
  const key = String(template.intrinsicKey ?? template.intrinsic_key ?? "").toLocaleLowerCase();
  if (/year|quarter|month|date|temporal|time/.test(key)) return "Temporal";
  if (/country|state|province|region|city|address|location|geograph/.test(key)) return "Location";
  return "Other";
}

function intrinsicChildren(templateId) {
  return intrinsicTemplates().filter((template) => template.parentId === templateId)
    .sort((left, right) => left.name.localeCompare(right.name));
}

function intrinsicConceptRank(template) {
  const identity = `${template.intrinsicKey ?? ""} ${template.name}`.toLocaleLowerCase();
  const order = ["year", "quarter", "month", "date", "country", "state", "province", "region", "city", "address"];
  const rank = order.findIndex((token) => identity.includes(token));
  return rank < 0 ? order.length : rank;
}

function intrinsicConceptChain(templates) {
  const ordered = [...templates].sort((left, right) => intrinsicConceptRank(left) - intrinsicConceptRank(right) || left.name.localeCompare(right.name));
  return `<div class="intrinsic-concept-chain" role="list">${ordered.map((template, index) => {
    const instances = state.instances.filter((entry) => entry.templateId === template.id).length;
    return `<div class="intrinsic-concept-step" role="listitem">${index ? '<span class="intrinsic-chain-arrow" aria-hidden="true">↓</span>' : ""}<article><div><span class="intrinsic-step-number">${index + 1}</span><div>${semanticName("template", template, { editable: false })}<p>${escapeHtml(template.definition || "Canonical structure maintained by Clade.")}</p></div></div><div><span>${collectionLabel(instances, "canonical Instance")}</span><a href="${escapeAttr(routeHash("base", template.id))}" data-route>Open Base</a></div></article></div>`;
  }).join("")}</div>`;
}

function intrinsicHierarchyCard(template, depth = 0, isLast = false) {
  const children = intrinsicChildren(template.id);
  const instances = state.instances.filter((entry) => entry.templateId === template.id).length;
  return `<div class="hierarchy-branch intrinsic-hierarchy-branch ${isLast ? "is-last" : ""}">
    <div class="hierarchy-row" role="treeitem" aria-level="${depth + 1}"${children.length ? ' aria-expanded="true"' : ""}><article class="hierarchy-card intrinsic-template-row"><div>${semanticName("template", template, { editable: false })}<span class="system-managed-badge">System-managed</span></div><div class="hierarchy-facts"><span>${collectionLabel(instances, "canonical Instance")}</span><a href="${escapeAttr(routeHash("base", template.id))}" data-route>Open Base</a></div></article></div>
    ${children.length ? `<div class="hierarchy-children" role="group">${children.map((child, index) => intrinsicHierarchyCard(child, depth + 1, index === children.length - 1)).join("")}</div>` : ""}
  </div>`;
}

function renderIntrinsicTemplates() {
  const templates = intrinsicTemplates();
  const groups = ["Temporal", "Location", "Other"].map((family) => {
    const familyTemplates = templates.filter((template) => intrinsicFamily(template) === family);
    return { family, templates: familyTemplates };
  }).filter((group) => group.templates.length);
  contentPanel.innerHTML = `${pageHeader("Intrinsic Templates", { subtitle: "Canonical structure Clade derives from authoritative values" })}
    <section class="intrinsic-principle"><div><h2>Enter the fact once</h2><p>Temporal and Location Fields remain authoritative. Clade creates and reuses the canonical structure that logically follows, without altering similarly named Templates you created.</p></div></section>
    ${groups.length ? `<div class="intrinsic-template-groups">${groups.map((group) => `<section class="section-block intrinsic-template-group"><div class="section-heading"><div><h2>${escapeHtml(group.family)}</h2></div></div><p class="section-lead">${group.family === "Temporal" ? "Year → Quarter → Month → Date" : group.family === "Location" ? "Country → State / Province → City → Address" : "Additional system-derived concepts"}</p>${intrinsicConceptChain(group.templates)}<p class="intrinsic-containment-note">This sequence describes derived containment, not Template inheritance.</p></section>`).join("")}</div>` : emptyState({ title: "Intrinsic Templates are being prepared", body: "Clade will place its system-managed temporal and location structure here without changing your Templates." })}`;
}

function renderTemplateDetail(template) {
  if (isIntrinsicTemplate(template)) return renderIntrinsicTemplateDetail(template);
  const indexes = indexWorkspace(state);
  const lineage = templateLineage(state, template.id);
  const contract = effectiveTemplateFields(state, template.id);
  const direct = directTemplateFields(state, template.id);
  const childTemplates = childrenOf(state, template.id);
  const instances = state.instances.filter((entry) => entry.templateId === template.id);
  const root = lineage[0];
  const breadcrumb = `<a href="#/templates" data-route>Templates</a>${lineage.slice(0, -1).map((entry) => `<span>›</span>${semanticName("template", entry, { editable: false })}`).join("")}`;
  contentPanel.innerHTML = `${pageHeader(semanticName("template", template, { className: "heading-link" }), {
    breadcrumb,
    subtitle: template.definition || "No definition yet.",
    actions: `${button("Edit Template", "edit-template", { id: template.id })}${button("Define Child Template", "create-child-template", { id: template.id, icon: "+" })}${button("Open Base", "open-base", { id: template.id })}${button("Create Instance", "create-instance", { id: template.id, primary: true, icon: "+" })}`,
  })}
    <section class="detail-facts">
      <div><span>Parent</span><strong>${template.parentId ? semanticName("template", indexes.templates.get(template.parentId)) : "None · root Template"}</strong></div>
      <div><span>Naming convention</span><strong>${conceptLink("naming", root.namingConvention)}</strong><small>${root.id === template.id ? "Defined here" : `Inherited from ${semanticName("template", root)}`}</small></div>
      <div><span>Version</span><strong>${template.version}</strong></div>
      <div><span>Instances</span><strong>${instances.length}</strong></div>
    </section>
    <section class="section-block">
      <div class="section-heading"><div><h2>Fields</h2></div><div>${button("Add existing Field", "add-field-to-template", { id: template.id })}${button("Define new Field", "create-field", { id: template.id, primary: true, icon: "+" })}</div></div>
      ${contract.length ? `<p id="field-order-help" class="visually-hidden">Drag a direct Field by its handle to reorder it. With a handle focused, use the Arrow keys, Home, or End. The new order saves automatically.</p><div class="contract-list" data-template-field-list data-template-id="${escapeAttr(template.id)}" aria-describedby="field-order-help">${contract.map((field, index) => contractRow(template, field, index, direct.findIndex((entry) => entry.id === field.id))).join("")}</div>` : emptyState({ compact: true, title: "Add the first Field", body: "Choose an existing Field or define a new one for this Template.", action: button("Define new Field", "create-field", { id: template.id, primary: true }) })}
    </section>
    ${(childTemplates.length || instances.length) ? `<section class="two-column-section"><div><div class="section-heading"><h2>Direct descendants</h2>${button("Define Child Template", "create-child-template", { id: template.id, quiet: true })}</div>${childTemplates.length ? `<div class="simple-list">${childTemplates.map((entry) => semanticListItem("template", entry, "Child Template")).join("")}</div>` : '<p class="quiet-copy">No child Templates.</p>'}</div><div><div class="section-heading"><h2>Direct Instances</h2>${button("Create Instance", "create-instance", { id: template.id, quiet: true })}</div>${instances.length ? `<div class="simple-list">${instances.slice(0, 8).map((entry) => semanticListItem("instance", entry, entry.completed ? "Complete" : "Incomplete")).join("")}</div>` : '<p class="quiet-copy">No Instances.</p>'}</div></section>` : ""}
    <section class="danger-zone"><div><h2>Delete this Template</h2><p>Deletion is blocked while child Templates or Instances depend on it.</p></div>${button("Delete Template", "delete-template", { id: template.id, danger: true })}</section>`;
}

function renderIntrinsicTemplateDetail(template) {
  const instances = state.instances.filter((entry) => entry.templateId === template.id);
  const familyTemplates = intrinsicTemplates().filter((entry) => intrinsicFamily(entry) === intrinsicFamily(template)).sort((left, right) => intrinsicConceptRank(left) - intrinsicConceptRank(right));
  const containmentIndex = familyTemplates.findIndex((entry) => entry.id === template.id);
  contentPanel.innerHTML = `${pageHeader(semanticName("template", template, { className: "heading-link", editable: false }), {
    breadcrumb: '<a href="#/intrinsics" data-route>Intrinsic Templates</a>',
    subtitle: template.definition || "Canonical structure maintained by Clade.",
    actions: `<span class="system-managed-badge prominent">System-managed</span><a class="button" href="${escapeAttr(routeHash("base", template.id))}" data-route>Open Base</a>`,
  })}
    <section class="detail-facts intrinsic-detail-facts">
      <div><span>Category</span><strong>${escapeHtml(intrinsicFamily(template))}</strong></div>
      <div><span>Intrinsic identity</span><strong><code>${escapeHtml(template.intrinsicKey || template.id)}</code></strong><small>Separate from its display name</small></div>
      <div><span>Containment order</span><strong>${containmentIndex >= 0 ? `${containmentIndex + 1} of ${familyTemplates.length}` : "Independent concept"}</strong><small>Not Template inheritance</small></div>
      <div><span>Canonical Instances</span><strong>${instances.length.toLocaleString()}</strong></div>
    </section>
    <section class="system-managed-note"><strong>Protected system structure</strong><p>Clade creates, resolves, and reuses these Instances automatically. A user-defined Template with the same name remains an entirely separate object.</p></section>
    <section class="section-block"><div class="section-heading"><div><h2>Canonical Instances</h2></div></div><p class="section-lead">Each intrinsic identity exists at most once in this workspace.</p>${instances.length ? `<div class="simple-list">${instances.slice(0, 24).map((entry) => semanticListItem("instance", entry, entry.canonicalKey || "Canonical")).join("")}</div>` : '<p class="quiet-copy">Instances appear automatically when an authoritative value requires them.</p>'}</section>`;
}

function contractRow(template, field, index, directIndex) {
  const origin = state.templates.find((entry) => entry.id === field.originTemplateId);
  const direct = !field.inherited;
  const handle = direct ? `<button class="field-drag-handle" type="button" data-field-drag-handle data-field-id="${escapeAttr(field.id)}" data-template-id="${escapeAttr(template.id)}" data-direct-index="${directIndex}" aria-label="Reorder ${escapeAttr(field.name)}" aria-describedby="field-order-help" aria-keyshortcuts="ArrowUp ArrowDown Home End"><svg viewBox="0 0 12 18" aria-hidden="true"><circle cx="3" cy="3" r="1.25"/><circle cx="9" cy="3" r="1.25"/><circle cx="3" cy="9" r="1.25"/><circle cx="9" cy="9" r="1.25"/><circle cx="3" cy="15" r="1.25"/><circle cx="9" cy="15" r="1.25"/></svg></button>` : '<span class="field-drag-spacer" aria-hidden="true"></span>';
  return `<div class="contract-row ${direct ? "direct-field-row" : "inherited-field-row"}" data-contract-row data-field-id="${escapeAttr(field.id)}" data-template-id="${escapeAttr(template.id)}"${direct ? ` data-direct-index="${directIndex}"` : ""}>
    ${handle}
    <span class="order-number">${index + 1}</span>
    <div class="contract-identity">${semanticName("field", field)}<small>${conceptLink("field-type", field.type)} · ${conceptLink("field-role", field.role)}</small></div>
    <div class="contract-origin">${field.inherited ? `<span class="badge inherited">Inherited</span>${origin ? semanticName("template", origin, { editable: false }) : ""}` : '<span class="badge direct">Defined here</span>'}</div>
    <div class="row-actions">${direct ? `<button class="mini-action danger-text" type="button" data-action="remove-field-from-template" data-id="${escapeAttr(field.id)}" data-template-id="${escapeAttr(template.id)}">Remove</button>` : ""}</div>
  </div>`;
}

function semanticListItem(kind, object, meta) {
  return `<div class="simple-list-item">${semanticName(kind, object)}<span>${escapeHtml(meta)}</span></div>`;
}

function renderFields() {
  const orderedFields = [...state.fields].sort(compareFieldsByCreation);
  const rows = orderedFields.map((field) => {
    const usage = fieldUsage(state, field.id);
    return `<tr><td>${semanticName("field", field)}</td><td>${conceptLink("field-type", field.type)}</td><td>${conceptLink("field-role", field.role)}</td><td>${usage.templates.length}</td><td>${usage.instances.length}</td>${systemTimeCells(field)}<td>${escapeHtml(field.definition || "No definition yet.")}</td></tr>`;
  }).join("");
  contentPanel.innerHTML = `${pageHeader("Field Registry", { subtitle: "One canonical definition for every reusable property", actions: button("Create Field", "create-field", { primary: true, icon: "+" }) })}
    ${state.fields.length ? `<div class="table-shell"><table><thead><tr><th>Field</th><th>Type</th><th>Role</th><th>Templates</th><th>Instances</th>${systemTimeHeaders()}<th>Definition</th></tr></thead><tbody>${rows}</tbody></table></div>` : emptyState({ title: "The Field Registry is empty", body: "Define a Field once. You can then reuse the same canonical Field on any compatible Template.", action: button("Create Field", "create-field", { primary: true, icon: "+" }) })}`;
}

function renderFieldDetail(field) {
  const usage = fieldUsage(state, field.id);
  const allowedTarget = field.allowedTargetTemplateId
    ? state.templates.find((entry) => entry.id === field.allowedTargetTemplateId)
    : null;
  const introductions = usage.directTemplates.map((template) => `<div class="simple-list-item introduction-item"><div>${semanticName("template", template)}<small>Direct introduction point for this branch</small></div>${button("Move introduction", "move-field-introduction", { id: field.id, quiet: true, extra: ` data-template-id="${escapeAttr(template.id)}"` })}</div>`).join("");
  const functionDependencies = field.type === "function" ? formulaDependencies(field.formula).map((fieldId) => state.fields.find((entry) => entry.id === fieldId)).filter(Boolean) : [];
  const functionSection = field.type === "function" ? `<section class="section-block"><div class="section-heading"><div><h2>Calculation</h2></div></div><div class="function-definition"><div><span>Formula</span><code>${escapeHtml(formatFormula(field.formula, state.fields) || "Formula unavailable")}</code></div><div><span>Returns</span><strong>${escapeHtml(resultTypeLabel(field.resultType))}</strong></div></div>${functionDependencies.length ? `<div class="simple-list function-dependency-list">${functionDependencies.map((dependency) => semanticListItem("field", dependency, calculatedFieldType(dependency) === "duration" ? "Duration" : resultTypeLabel(calculatedFieldType(dependency)))).join("")}</div>` : ""}</section>` : "";
  const derivedSection = ["temporal", "location"].includes(field.type) ? `<section class="section-block"><div class="section-heading"><div><h2>Automatically Derived Structure</h2></div><a href="#/intrinsics" data-route>Explore Intrinsic Templates</a></div><p class="section-lead">The entered Field value remains authoritative.</p>${derivedFieldExplanationMarkup(field.type)}</section>` : "";
  contentPanel.innerHTML = `${pageHeader(semanticName("field", field, { className: "heading-link" }), {
    breadcrumb: '<a href="#/fields" data-route>Field Registry</a>',
    subtitle: field.definition || "No definition yet.",
    actions: button("Edit Field", "edit-field", { id: field.id, primary: true }),
  })}
    <section class="detail-facts"><div><span>Field type</span><strong>${conceptLink("field-type", field.type)}</strong>${field.type === "function" ? `<small>Returns ${escapeHtml(resultTypeLabel(field.resultType))}</small>` : ""}</div><div><span>Role</span><strong>${conceptLink("field-role", field.role)}</strong></div><div><span>Completion</span><strong>${field.type === "function" ? "Calculated value required" : "Value required"}</strong><small>${field.type === "function" ? "The value updates whenever one of its inputs changes." : "Every Field in an Instance contract contributes to automatic completion."}</small></div><div><span>Populated values</span><strong>${usage.populatedInstances.length}</strong></div>${["link", "linkList"].includes(field.type) ? `<div><span>Allowed link target</span><strong>${allowedTarget ? semanticName("template", allowedTarget) : "Not configured"}</strong><small>${allowedTarget ? "Includes every descendant Template" : "Edit this Field before entering links"}</small></div>` : ""}</section>
    ${functionSection}
    ${derivedSection}
    <section class="section-block"><div class="section-heading"><div><h2>Direct introductions</h2></div></div>${introductions ? `<div class="simple-list introduction-list">${introductions}</div>` : '<p class="quiet-copy">This Field currently exists only in the Registry and is not introduced by any Template.</p>'}</section>
    <section class="two-column-section"><div><div class="section-heading"><div><h2>Templates</h2></div></div>${usage.templates.length ? `<div class="simple-list">${usage.templates.map((entry) => semanticListItem("template", entry, usage.directTemplates.some((direct) => direct.id === entry.id) ? "Direct" : "Inherited")).join("")}</div>` : '<p class="quiet-copy">This Field is not used on a Template.</p>'}</div><div><div class="section-heading"><div><h2>Instances</h2></div></div>${usage.instances.length ? `<div class="simple-list">${usage.instances.slice(0, 12).map((entry) => semanticListItem("instance", entry, usage.populatedInstances.some((populated) => populated.id === entry.id) ? "Populated" : "Blank")).join("")}</div>` : '<p class="quiet-copy">No Instance inherits this Field.</p>'}</div></section>
    <section class="section-block"><div class="section-heading"><div><h2>Governed meaning</h2></div></div><div class="definition-panel">${escapeHtml(field.definition || "No definition has been recorded.")}</div></section>
    <section class="danger-zone"><div><h2>Delete this Field</h2><p>The impact preview will show every Template and Instance affected.</p></div>${button("Delete Field", "delete-field", { id: field.id, danger: true })}</section>`;
}

function globalInstanceRow(instance, depth = 0) {
  const template = state.templates.find((entry) => entry.id === instance.templateId);
  return `<tr class="base-instance-row global-instance-row" style="--group-depth:${depth}"><td class="sticky-column"><div class="grouped-instance-name">${semanticName("instance", instance)}</div></td><td>${semanticName("template", template)}</td><td><span class="badge ${instance.completed ? "complete" : "incomplete"}">${instance.completed ? "Complete" : "Incomplete"}</span></td>${systemTimeCells(instance)}</tr>`;
}

function globalInstanceRows(node, depth = 0) {
  if (!node) return "";
  const count = node.children.length
    ? `${collectionLabel(node.instances.length, "direct Instance")} · ${collectionLabel(node.totalInstances, "Instance")} in branch`
    : collectionLabel(node.instances.length, "direct Instance");
  const heading = `<tr class="base-group-row global-instance-group-row" style="--group-depth:${depth}"><th colspan="5" scope="rowgroup"><div class="base-group-heading"><span class="base-group-connector" aria-hidden="true"></span>${semanticName("template", node.template, { editable: false })}<span class="base-group-count">${count}</span></div></th></tr>`;
  return `${heading}${node.instances.map((instance) => globalInstanceRow(instance, depth)).join("")}${node.children.map((child) => globalInstanceRows(child, depth + 1)).join("")}`;
}

function globalInstancesTable(groups) {
  return `<div class="base-table-shell grouped-base-shell global-instances-shell"><table class="base-table grouped-base-table global-instances-table" aria-label="All Instances grouped by Template hierarchy"><thead><tr><th class="sticky-column">Instance</th><th>Exact Template</th><th>Completion</th>${systemTimeHeaders()}</tr></thead><tbody>${groups.map((group) => globalInstanceRows(group)).join("")}</tbody></table></div>`;
}

function renderInstances() {
  const groups = groupedWorkspaceInstances(state);
  const canCreate = userTemplates().length > 0;
  const instances = userInstances();
  contentPanel.innerHTML = `${pageHeader("Instances", { subtitle: "A workspace-wide Base grouped by exact Template lineage", actions: canCreate ? button("Create Instance", "create-instance", { primary: true, icon: "+" }) : button("Create Template first", "create-template", { primary: true, icon: "+" }) })}
    ${instances.length ? globalInstancesTable(groups) : emptyState({ title: canCreate ? "No Instances have been created" : "Instances need a Template", body: canCreate ? "Create an Instance from one of your Templates and its effective Field contract will appear automatically." : "Begin by creating a Template, then return here to create structured Instances.", action: canCreate ? button("Create Instance", "create-instance", { primary: true, icon: "+" }) : button("Create Template", "create-template", { primary: true, icon: "+" }) })}`;
}

function analysisPrimaryMeasure(analysis) {
  const measures = analysis?.definition?.measures ?? [];
  return measures.find((measure) => measure.id === analysis?.definition?.visualization?.measureId) ?? measures[0] ?? { id: "measure-1", label: "Count", operation: "count", fieldId: "" };
}

function formatAnalysisValue(value, measure) {
  if (value === null || value === undefined) return "No value";
  const field = state.fields.find((entry) => entry.id === measure?.fieldId);
  const type = calculatedFieldType(field);
  if (type === "duration") return formatDuration(value);
  if (type === "date") return formatDateValue(value) || String(value);
  if (type === "datetime") return formatDateTimeValue(value) || String(value);
  if (typeof value === "number") return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
  return String(value);
}

function analysisChart(result) {
  const measure = analysisPrimaryMeasure(result.analysis);
  const points = result.groups.map((group) => ({ label: group.label, value: Number(group.measures[measure.id]) })).filter((point) => Number.isFinite(point.value));
  let type = result.analysis.definition.visualization.type;
  if (type === "auto") type = points.length > 1 ? "bar" : "none";
  if (type === "none" || !points.length) return "";
  const width = 920;
  if (type === "line") {
    const height = 330;
    const left = 72;
    const right = 34;
    const top = 30;
    const bottom = 72;
    const minimum = Math.min(0, ...points.map((point) => point.value));
    const maximum = Math.max(0, ...points.map((point) => point.value));
    const span = maximum - minimum || 1;
    const x = (index) => left + ((width - left - right) * (points.length === 1 ? 0.5 : index / (points.length - 1)));
    const y = (value) => top + ((height - top - bottom) * (maximum - value) / span);
    const coordinates = points.map((point, index) => `${x(index)},${y(point.value)}`).join(" ");
    return `<figure class="analysis-chart"><svg viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="analysis-chart-title"><title id="analysis-chart-title">${escapeHtml(measure.label)} by group</title><line class="chart-axis" x1="${left}" y1="${y(0)}" x2="${width - right}" y2="${y(0)}"/><line class="chart-axis" x1="${left}" y1="${top}" x2="${left}" y2="${height - bottom}"/><polyline class="chart-line" points="${coordinates}"/>${points.map((point, index) => `<g><circle class="chart-point" cx="${x(index)}" cy="${y(point.value)}" r="6"><title>${escapeHtml(`${point.label}: ${formatAnalysisValue(point.value, measure)}`)}</title></circle><text class="chart-label" x="${x(index)}" y="${height - 39}" text-anchor="middle">${escapeHtml(point.label.length > 14 ? `${point.label.slice(0, 13)}…` : point.label)}</text></g>`).join("")}</svg><figcaption>${escapeHtml(measure.label)}</figcaption></figure>`;
  }
  const rowHeight = 44;
  const height = Math.max(220, (points.length * rowHeight) + 50);
  const labelWidth = 210;
  const plotLeft = labelWidth;
  const plotRight = width - 100;
  const minimum = Math.min(0, ...points.map((point) => point.value));
  const maximum = Math.max(0, ...points.map((point) => point.value));
  const span = maximum - minimum || 1;
  const valueX = (value) => plotLeft + ((value - minimum) / span * (plotRight - plotLeft));
  const zeroX = valueX(0);
  return `<figure class="analysis-chart"><svg viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="analysis-chart-title"><title id="analysis-chart-title">${escapeHtml(measure.label)} by group</title><line class="chart-axis" x1="${zeroX}" y1="12" x2="${zeroX}" y2="${height - 16}"/>${points.map((point, index) => { const y = 24 + (index * rowHeight); const endX = valueX(point.value); const barX = Math.min(zeroX, endX); const barWidth = Math.max(2, Math.abs(endX - zeroX)); const positive = point.value >= 0; return `<g><text class="chart-label" x="${labelWidth - 14}" y="${y + 18}" text-anchor="end">${escapeHtml(point.label.length > 26 ? `${point.label.slice(0, 25)}…` : point.label)}</text><rect class="chart-bar ${positive ? "positive" : "negative"}" x="${barX}" y="${y}" width="${barWidth}" height="26" rx="7"><title>${escapeHtml(`${point.label}: ${formatAnalysisValue(point.value, measure)}`)}</title></rect><text class="chart-value" x="${positive ? endX + 12 : endX - 12}" y="${y + 18}" text-anchor="${positive ? "start" : "end"}">${escapeHtml(formatAnalysisValue(point.value, measure))}</text></g>`; }).join("")}</svg><figcaption>${escapeHtml(measure.label)}</figcaption></figure>`;
}

function analysisTable(result) {
  const measures = result.analysis.definition.measures;
  return `<div class="table-shell analytics-table"><table><thead><tr><th>Group</th><th>Instances</th>${measures.map((measure) => `<th>${escapeHtml(measure.label)}</th>`).join("")}</tr></thead><tbody>${result.groups.map((group) => `<tr><th scope="row">${escapeHtml(group.label)}</th><td>${group.count.toLocaleString()}</td>${measures.map((measure) => `<td>${escapeHtml(formatAnalysisValue(group.measures[measure.id], measure))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

function analysisDirectoryCard(analysis) {
  const source = state.templates.find((entry) => entry.id === analysis.sourceTemplateId);
  let result;
  try { result = evaluateAnalysis(state, analysis); } catch { result = null; }
  const measure = analysisPrimaryMeasure(analysis);
  return `<article class="analysis-card"><div><span class="analysis-card-kicker">${source ? escapeHtml(source.name) : "Missing source"}</span><h2>${semanticName("analysis", analysis)}</h2><p>${escapeHtml(analysis.description || "A saved view of aggregate workspace data.")}</p></div><div class="analysis-card-result"><strong>${result ? escapeHtml(formatAnalysisValue(result.totals[measure.id], measure)) : "Unavailable"}</strong><span>${escapeHtml(measure.label)}</span></div><a class="card-action" href="${escapeAttr(routeHash("analysis", analysis.id))}" data-route>Open Analysis <span>→</span></a></article>`;
}

function renderAnalytics() {
  const canCreate = userTemplates().length > 0;
  contentPanel.innerHTML = `${pageHeader("Analytics", { subtitle: "Saved calculations across groups of Instances", actions: canCreate ? button("Create Analysis", "create-analysis", { primary: true, icon: "+" }) : button("Create Template first", "create-template", { primary: true, icon: "+" }) })}${state.analyses.length ? `<section class="analysis-directory">${state.analyses.map(analysisDirectoryCard).join("")}</section>` : emptyState({ title: canCreate ? "Create your first Analysis" : "Analytics needs a Template", body: canCreate ? "Choose a Template branch, group its Instances, and calculate a count, sum, average, range, or date." : "Create a Template and some Instances before building aggregate views.", action: canCreate ? button("Create Analysis", "create-analysis", { primary: true, icon: "+" }) : button("Create Template", "create-template", { primary: true, icon: "+" }) })}`;
}

function renderAnalysisDetail(analysis) {
  const source = state.templates.find((entry) => entry.id === analysis.sourceTemplateId);
  let result;
  try {
    result = evaluateAnalysis(state, analysis);
  } catch (error) {
    contentPanel.innerHTML = `${pageHeader(semanticName("analysis", analysis, { className: "heading-link" }), { breadcrumb: '<a href="#/analytics" data-route>Analytics</a>', subtitle: analysis.description || "Saved aggregate view", actions: button("Edit Analysis", "edit-analysis", { id: analysis.id, primary: true }) })}<section class="empty-state compact calculation-failure"><h2>Analysis unavailable</h2><p>${escapeHtml(error.message ?? String(error))}</p></section>`;
    return;
  }
  const measure = analysisPrimaryMeasure(analysis);
  contentPanel.innerHTML = `${pageHeader(semanticName("analysis", analysis, { className: "heading-link" }), { breadcrumb: '<a href="#/analytics" data-route>Analytics</a>', subtitle: analysis.description || "Saved aggregate view", actions: button("Edit Analysis", "edit-analysis", { id: analysis.id, primary: true }) })}
    <section class="analytics-summary"><div><span>Source</span><strong>${source ? semanticName("template", source, { editable: false }) : "Missing Template"}</strong></div><div><span>Matching Instances</span><strong>${result.filteredCount.toLocaleString()}</strong><small>${result.scopedCount.toLocaleString()} in branch</small></div><div><span>${escapeHtml(measure.label)}</span><strong>${escapeHtml(formatAnalysisValue(result.totals[measure.id], measure))}</strong></div><div><span>Groups</span><strong>${result.groups.length.toLocaleString()}</strong></div></section>
    ${result.warnings.map((warning) => `<p class="analysis-warning">${escapeHtml(warning)}</p>`).join("")}
    ${analysisChart(result)}
    <section class="section-block"><div class="section-heading"><div><h2>Data</h2></div></div>${analysisTable(result)}</section>
    <section class="danger-zone"><div><h2>Delete this Analysis</h2><p>The source Instances and Fields are not changed.</p></div>${button("Delete Analysis", "delete-analysis", { id: analysis.id, danger: true })}</section>`;
}

function graphSelectionMarkup(node) {
  if (!node) return '<p>Select a node to inspect it. Double-click a node to open its record.</p>';
  const object = objectByKind(state, node.kind, node.id);
  if (!object) return '<p>The selected node is no longer available.</p>';
  return `<div><span>${escapeHtml(node.kind === "template" ? "Template" : "Instance")}</span><strong>${escapeHtml(object.name)}</strong></div><a class="button" href="${escapeAttr(routeHash(node.kind, node.id))}" data-route>Open record</a>`;
}

function updateGraphSelection(node) {
  const panel = document.querySelector("#graph-selection");
  if (panel) panel.innerHTML = graphSelectionMarkup(node);
}

function renderGraphSearchResults(query) {
  const results = document.querySelector("#graph-search-results");
  const input = document.querySelector("[data-graph-search]");
  if (!results || !input || !graphView?.supported) return;
  const hasQuery = Boolean(query.trim());
  const matches = graphView.search(query, { limit: 12 });
  results.hidden = !hasQuery;
  input.setAttribute("aria-expanded", String(hasQuery));
  input.removeAttribute("aria-activedescendant");
  results.innerHTML = matches.length
    ? matches.map((node, index) => `<button id="graph-search-result-${index}" type="button" role="option" tabindex="-1" aria-selected="false" data-graph-search-option data-action="focus-graph-node" data-kind="${escapeAttr(node.kind)}" data-id="${escapeAttr(node.id)}"><span>${escapeHtml(node.name)}</span><small>${escapeHtml(node.kind === "template" ? "Template" : "Instance")}</small></button>`).join("")
    : '<p role="option" aria-disabled="true">No matching nodes</p>';
}

function dismissGraphSearch({ restoreFocus = false } = {}) {
  const results = document.querySelector("#graph-search-results");
  const input = document.querySelector("[data-graph-search]");
  if (results) {
    results.hidden = true;
    results.querySelectorAll("[data-graph-search-option]").forEach((option) => option.setAttribute("aria-selected", "false"));
  }
  if (input) {
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    if (restoreFocus) input.focus();
  }
}

function activateGraphSearchOption(options, index) {
  if (!options.length) return;
  const next = ((index % options.length) + options.length) % options.length;
  options.forEach((option, optionIndex) => option.setAttribute("aria-selected", String(optionIndex === next)));
  const input = document.querySelector("[data-graph-search]");
  input?.setAttribute("aria-activedescendant", options[next].id);
  options[next].scrollIntoView({ block: "nearest" });
}

function handleGraphSearchKeydown(event) {
  const input = event.target.closest?.("[data-graph-search]");
  if (!input) return false;
  const results = document.querySelector("#graph-search-results");
  if (!results || results.hidden) {
    if (event.key === "Escape") { dismissGraphSearch(); event.preventDefault(); return true; }
    return false;
  }
  const options = [...results.querySelectorAll("[data-graph-search-option]")];
  const active = options.findIndex((option) => option.getAttribute("aria-selected") === "true");
  if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) && options.length) {
    event.preventDefault();
    const next = event.key === "Home" ? 0
      : event.key === "End" ? options.length - 1
        : event.key === "ArrowDown" ? active + 1
          : active < 0 ? options.length - 1 : active - 1;
    activateGraphSearchOption(options, next);
    return true;
  }
  if (event.key === "Enter" && options.length) {
    event.preventDefault();
    options[active < 0 ? 0 : active].click();
    return true;
  }
  if (event.key === "Escape") {
    event.preventDefault();
    dismissGraphSearch({ restoreFocus: true });
    return true;
  }
  return false;
}

function graphPrefersReducedMotion() {
  return typeof globalThis.matchMedia === "function" && globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function syncGraphMotionUi(running) {
  const control = document.querySelector("[data-action='toggle-graph-motion']");
  if (!control) return;
  const paused = !running;
  control.textContent = paused ? "Resume" : "Pause";
  control.setAttribute("aria-pressed", String(paused));
  control.setAttribute("aria-label", `${paused ? "Resume" : "Pause"} graph motion`);
}

function graphColors() {
  const light = document.documentElement.dataset.theme === "light";
  const accent = readableAccent(accentRgb(currentAccent), light ? "light" : "dark").map((channel) => channel / 255);
  return {
    background: light ? [0.965, 0.968, 0.975, 1] : [0.028, 0.03, 0.038, 1],
    template: [...accent, 1],
    instance: light ? [0.22, 0.24, 0.29, 0.92] : [0.78, 0.8, 0.86, 0.94],
    selected: light ? [0.96, 0.51, 0.08, 1] : [1, 0.72, 0.2, 1],
    inheritance: [...accent, 0.56],
    governance: light ? [0.25, 0.27, 0.32, 0.28] : [0.64, 0.67, 0.74, 0.3],
    link: light ? [0.08, 0.58, 0.4, 0.66] : [0.35, 0.9, 0.64, 0.68],
    derived: light ? [0.56, 0.32, 0.88, 0.7] : [0.72, 0.53, 1, 0.74],
  };
}

function mountGraphView() {
  const canvas = document.querySelector("#knowledge-graph-canvas");
  if (!canvas) return;
  graphView = createKnowledgeGraphView(canvas, state, {
    colors: graphColors(),
    startPaused: graphPrefersReducedMotion(),
    onSelect: updateGraphSelection,
    onNavigate: (node) => { window.location.hash = routeHash(node.kind, node.id); },
    onRunningChange: syncGraphMotionUi,
  });
  if (!graphView.supported) {
    const fallback = document.querySelector("#graph-fallback");
    const toolbar = document.querySelector("#graph-toolbar");
    if (toolbar) {
      toolbar.hidden = true;
      toolbar.querySelectorAll("button, input").forEach((control) => { control.disabled = true; });
    }
    if (fallback) {
      fallback.hidden = false;
      fallback.innerHTML = `<strong>3D graph unavailable</strong><p>${escapeHtml(graphView.reason)}</p><p>Clade requires WebGL2 and hardware acceleration for this view. Your records remain fully available elsewhere.</p>`;
      requestAnimationFrame(() => { if (fallback.isConnected) fallback.focus({ preventScroll: true }); });
    }
    canvas.hidden = true;
    canvas.setAttribute("aria-hidden", "true");
  }
}

function renderGraph() {
  const graph = buildKnowledgeGraph(state);
  renderedGraphProjection = graph;
  const hasNodes = graph.nodes.length > 0;
  const startsPaused = graphPrefersReducedMotion();
  contentPanel.innerHTML = `${pageHeader("Graph", { subtitle: "A hardware-accelerated 3D view of this workspace" })}
    ${hasNodes ? `<section class="graph-workspace">
      <div class="graph-toolbar" id="graph-toolbar">
        <label class="graph-search"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="4.75"/><path d="m12 12 4 4"/></svg><span class="visually-hidden">Find a graph node</span><input type="search" role="combobox" aria-autocomplete="list" aria-haspopup="listbox" aria-expanded="false" aria-controls="graph-search-results" data-graph-search placeholder="Find a Template or Instance…" autocomplete="off"></label>
        <div class="graph-toolbar-actions"><button class="button" type="button" data-action="toggle-graph-motion" aria-pressed="${startsPaused}" aria-label="${startsPaused ? "Resume" : "Pause"} graph motion">${startsPaused ? "Resume" : "Pause"}</button><button class="button" type="button" data-action="reset-graph-camera">Reset view</button></div>
        <div class="graph-search-results" id="graph-search-results" role="listbox" aria-label="Graph search results" hidden></div>
      </div>
      <div class="graph-stage"><canvas id="knowledge-graph-canvas" aria-label="Interactive knowledge graph" aria-describedby="graph-instructions"></canvas><div class="graph-fallback" id="graph-fallback" role="status" tabindex="-1" hidden></div><div class="graph-selection" id="graph-selection" aria-live="polite" aria-atomic="true">${graphSelectionMarkup(null)}</div></div>
      <footer class="graph-footer"><div class="graph-legend"><span class="template-node">Template</span><span class="instance-node">Instance</span><span class="inheritance-edge">Inheritance</span><span class="governance-edge">Governance</span><span class="link-edge">Instance link</span><span class="derived-edge">Derived structure</span></div><p id="graph-instructions">Drag a node to move it · Drag empty space to orbit · Shift-drag or middle-drag to pan · Scroll to zoom · Double-click or Enter opens a selection</p></footer>
    </section>` : emptyState({ title: "Nothing to graph yet", body: "Templates and Instances will appear here automatically as you build this workspace.", action: button("Create Template", "create-template", { primary: true }) })}`;
  if (hasNodes) requestAnimationFrame(mountGraphView);
}

function formatFileSize(bytes) {
  const size = Math.max(0, Number(bytes) || 0);
  if (size < 1024) return `${size.toLocaleString()} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = size / 1024;
  let unit = units[0];
  for (let index = 1; index < units.length && value >= 1024; index += 1) {
    value /= 1024;
    unit = units[index];
  }
  return `${value >= 10 ? value.toFixed(1) : value.toFixed(2)} ${unit}`;
}

function attachmentsForInstance(instanceId, status = "active") {
  return state.attachments.filter((entry) => entry.instanceId === instanceId && entry.status === status)
    .sort((left, right) => left.ordinal - right.ordinal || left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id));
}

function attachmentPreviewKind(attachment) {
  const mime = attachment.mimeType.toLowerCase();
  if (mime.startsWith("image/")) return "image";
  if (mime === "application/pdf" || attachment.originalName.toLowerCase().endsWith(".pdf")) return "pdf";
  if (mime.startsWith("audio/")) return "audio";
  if (mime.startsWith("video/")) return "video";
  return "file";
}

function activeWorkspaceDescriptor(workspaceId = state.workspace.id) {
  return normalizedWorkspaceCatalog().workspaces.find((entry) => entry.id === workspaceId) ?? null;
}

function workspaceFilesConfiguration(workspaceId = state.workspace.id) {
  if (!runtime.desktop) return { status: "unavailable", path: "" };
  const descriptor = activeWorkspaceDescriptor(workspaceId);
  if (descriptor && Object.hasOwn(descriptor, "filesDirectory")) {
    const path = String(descriptor.filesDirectory ?? "").trim();
    return path ? { status: "configured", path } : { status: "unconfigured", path: "" };
  }
  return workspaceFilesConfigurationCache.get(workspaceId) ?? { status: "loading", path: "" };
}

function workspaceFilesReady() {
  return workspaceFilesConfiguration().status === "configured";
}

function managedImportDisabledAttribute() {
  return workspaceFilesReady() ? "" : ' disabled title="Connect a Workspace Folder before importing."';
}

function attachmentCard(attachment, index, total) {
  const kind = attachmentPreviewKind(attachment);
  return `<article class="attachment-card ${kind === "pdf" ? "pdf-attachment" : ""}"><div class="attachment-preview ${kind}" data-attachment-preview data-id="${escapeAttr(attachment.id)}" data-kind="${kind}" data-name="${escapeAttr(attachment.originalName)}"><div class="attachment-preview-loading">Preparing preview…</div></div><header><div><h3>${escapeHtml(attachment.originalName)}</h3><p>${escapeHtml(attachment.mimeType || "File")} · ${formatFileSize(attachment.sizeBytes)}</p></div><span class="attachment-position">${index + 1} of ${total}</span></header><div class="attachment-actions">${button("Open", "open-attachment", { id: attachment.id, quiet: true })}${button("Open containing folder", "reveal-attachment", { id: attachment.id, quiet: true })}${button("Move up", "move-attachment", { id: attachment.id, quiet: true, extra: ` data-instance-id="${escapeAttr(attachment.instanceId)}" data-direction="up"${index === 0 ? " disabled" : ""}` })}${button("Move down", "move-attachment", { id: attachment.id, quiet: true, extra: ` data-instance-id="${escapeAttr(attachment.instanceId)}" data-direction="down"${index === total - 1 ? " disabled" : ""}` })}${button("Archive", "archive-attachment", { id: attachment.id, quiet: true })}</div></article>`;
}

function renderAttachments(instance) {
  const attachments = attachmentsForInstance(instance.id);
  const inbox = state.inboxFiles.filter((entry) => entry.status === "inbox");
  const actions = `${inbox.length ? button("Choose from Inbox", "choose-inbox-files", { id: instance.id }) : ""}${button("Import from Computer", "import-attachments", { id: instance.id, primary: true, extra: managedImportDisabledAttribute() })}`;
  return `<section class="section-block instance-attachments"><div class="section-heading"><div><h2>Attachments</h2></div><div>${actions}</div></div>${attachments.length ? `<div class="attachment-gallery">${attachments.map((attachment, index) => attachmentCard(attachment, index, attachments.length)).join("")}</div>` : '<div class="attachment-empty"><strong>No attachments</strong><p>Choose staged files from the Inbox or import files directly from your computer.</p></div>'}</section>`;
}

function managedFileSort(left, right) {
  return String(right.createdAt || right.updatedAt).localeCompare(String(left.createdAt || left.updatedAt)) || left.id.localeCompare(right.id);
}

function archivedFileSort(left, right) {
  return String(right.updatedAt || right.createdAt).localeCompare(String(left.updatedAt || left.createdAt)) || left.id.localeCompare(right.id);
}

function inboxFileCard(file) {
  const kind = attachmentPreviewKind(file);
  return `<article class="file-card"><div class="file-card-preview ${kind}" data-attachment-preview data-source="inbox" data-id="${escapeAttr(file.id)}" data-kind="${kind}" data-name="${escapeAttr(file.originalName)}"><div class="attachment-preview-loading">Preparing preview…</div></div><div class="file-card-body"><h3>${escapeHtml(file.originalName)}</h3><p>${escapeHtml(file.mimeType || "File")} · ${formatFileSize(file.sizeBytes)}</p><small>Added ${escapeHtml(formatTime(file.createdAt) || "time not recorded")}</small></div><div class="file-card-actions">${button("Open", "open-inbox-file", { id: file.id, quiet: true })}${button("Open containing folder", "reveal-inbox-file", { id: file.id, quiet: true })}${state.instances.some((entry) => !isIntrinsicInstance(entry)) ? button("Attach to Instance", "attach-inbox-file", { id: file.id, primary: true }) : ""}${userTemplates().length ? button("Create Instance", "create-instance-from-inbox", { id: file.id }) : ""}${button("Archive", "archive-inbox-file", { id: file.id, quiet: true })}</div></article>`;
}

function attachedFileRow(attachment) {
  const owner = state.instances.find((entry) => entry.id === attachment.instanceId);
  return `<article class="managed-file-row"><div class="managed-file-kind">${escapeHtml(attachmentPreviewKind(attachment))}</div><div><h3>${escapeHtml(attachment.originalName)}</h3><p>${formatFileSize(attachment.sizeBytes)} · ${owner ? semanticName("instance", owner, { editable: false }) : '<span class="missing-object">Missing owner</span>'}</p><small>Attached ${escapeHtml(formatTime(attachment.createdAt) || "time not recorded")}</small></div><div class="managed-file-actions">${button("Open", "open-attachment", { id: attachment.id, quiet: true })}${button("Open containing folder", "reveal-attachment", { id: attachment.id, quiet: true })}${button("Archive", "archive-attachment", { id: attachment.id, quiet: true })}</div></article>`;
}

function archivedFileRow(file, owned) {
  const owner = owned ? state.instances.find((entry) => entry.id === file.instanceId) : null;
  return `<article class="managed-file-row archived"><div class="managed-file-kind">${escapeHtml(attachmentPreviewKind(file))}</div><div><h3>${escapeHtml(file.originalName)}</h3><p>${formatFileSize(file.sizeBytes)}${owned ? ` · ${owner ? semanticName("instance", owner, { editable: false }) : "Missing owner"}` : " · Unassigned"}</p><small>Archived ${escapeHtml(formatTime(file.updatedAt) || "time not recorded")}</small></div><div class="managed-file-actions">${button("Open", owned ? "open-attachment" : "open-inbox-file", { id: file.id, quiet: true })}${button("Open containing folder", owned ? "reveal-attachment" : "reveal-inbox-file", { id: file.id, quiet: true })}${button("Restore", owned ? "restore-attachment" : "restore-inbox-file", { id: file.id })}${button("Delete permanently", owned ? "review-permanent-attachment-delete" : "review-permanent-inbox-delete", { id: file.id, danger: true })}</div></article>`;
}

function managedStoragePanel() {
  const configuration = workspaceFilesConfiguration();
  if (configuration.status === "unconfigured") {
    const hasExistingData = state.workspace.revision > 0 || state.templates.length > 0 || state.fields.length > 0 || state.instances.length > 0 || state.attachments.length > 0 || state.inboxFiles.length > 0;
    return `<section class="managed-storage setup" aria-labelledby="managed-storage-title">
      <div class="managed-storage-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3.5 7.5h6l1.6 2h9.4v8.25a2.25 2.25 0 0 1-2.25 2.25H5.75a2.25 2.25 0 0 1-2.25-2.25V7.5Z"/><path d="M5 7.5V6.25A2.25 2.25 0 0 1 7.25 4h3.1l1.65 2h4.75A2.25 2.25 0 0 1 19 8.25V9"/></svg></div>
      <div class="managed-storage-body"><h2 id="managed-storage-title">Connect a Workspace Folder</h2><p>${hasExistingData ? "Choose a new folder to migrate this local workspace’s database, history, and attachments into it. Your current data remains in place until the new copy is complete and verified." : "Choose a new folder to make it the complete portable home for this local workspace, including its database, history, and attachments."} If the folder already contains a Clade workspace, open it with its existing identity instead.</p><div class="managed-storage-location unconfigured"><span>Workspace Folder</span><code data-workspace-files-path>No folder connected</code></div></div>
      <div class="managed-storage-action">${button("Open Existing Folder", "open-existing-workspace-vault", { quiet: true })}${button(hasExistingData ? "Choose New Folder and Migrate" : "Choose New Folder", "choose-workspace-files-directory", { primary: true })}</div>
    </section>`;
  }
  const configured = configuration.status === "configured";
  const pathLabel = configured ? configuration.path : configuration.status === "loading" ? "Checking configuration…" : configuration.status === "error" ? "Location unavailable" : "Available in the installed application";
  const disabled = configured ? "" : ' disabled title="Connect a Workspace Folder first."';
  return `<section class="managed-storage ${configuration.status}" aria-labelledby="managed-storage-title">
    <div class="managed-storage-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3.5 7.5h6l1.6 2h9.4v8.25a2.25 2.25 0 0 1-2.25 2.25H5.75a2.25 2.25 0 0 1-2.25-2.25V7.5Z"/><path d="M5 7.5V6.25A2.25 2.25 0 0 1 7.25 4h3.1l1.65 2h4.75A2.25 2.25 0 0 1 19 8.25V9"/></svg></div>
    <div class="managed-storage-body"><div class="managed-storage-title-line"><h2 id="managed-storage-title">Workspace Folder</h2>${configured ? '<span class="vault-status connected"><span aria-hidden="true"></span>Connected</span>' : ""}</div><p>This folder contains the complete portable workspace: Templates, Fields, Instances, history, and attachments. Let your cloud provider finish syncing before opening or refreshing it on another computer.</p><div class="managed-storage-location"><span>Workspace Folder</span><code data-workspace-files-path aria-live="polite" title="${escapeAttr(configuration.path || configuration.error || "")}">${escapeHtml(pathLabel)}</code>${button("Copy Path", "copy-text", { quiet: true, extra: ` data-storage-path-copy data-copy-value="${escapeAttr(configuration.path)}"${disabled}` })}</div></div>
    <div class="managed-storage-action">${configured ? button("Refresh", "refresh-workspace-vault", { quiet: true }) : ""}${button("Open Folder", "open-workspace-files", { extra: disabled })}${configured ? button("Move Folder", "choose-workspace-files-directory", { quiet: true }) : configuration.status === "error" ? button("Choose Folder", "choose-workspace-files-directory", { quiet: true }) : ""}${configured ? button("Disconnect", "review-disconnect-workspace-vault", { quiet: true }) : ""}</div>
  </section>`;
}

function renderFiles() {
  const inbox = state.inboxFiles.filter((entry) => entry.status === "inbox").sort(managedFileSort);
  const attached = state.attachments.filter((entry) => entry.status === "active").sort(managedFileSort);
  const archivedInbox = state.inboxFiles.filter((entry) => entry.status === "archived").sort(archivedFileSort);
  const archivedOwned = state.attachments.filter((entry) => entry.status === "archived").sort(archivedFileSort);
  const archived = [...archivedInbox.map((file) => ({ file, owned: false })), ...archivedOwned.map((file) => ({ file, owned: true }))]
    .sort((left, right) => archivedFileSort(left.file, right.file));
  const importDisabled = managedImportDisabledAttribute();
  contentPanel.innerHTML = `${pageHeader("Files", { subtitle: "Attachments stored inside this portable workspace", actions: button("Import to Inbox", "import-inbox-files", { primary: true, extra: importDisabled }) })}
    ${managedStoragePanel()}
    <section class="file-lifecycle-summary"><div><strong>${inbox.length}</strong><span>Inbox</span></div><div><strong>${attached.length}</strong><span>Attached</span></div><div><strong>${archived.length}</strong><span>Archived</span></div></section>
    <section class="files-section"><div class="section-heading"><h2>Inbox</h2></div>${inbox.length ? `<div class="file-card-grid">${inbox.map(inboxFileCard).join("")}</div>` : emptyState({ compact: true, title: "Inbox empty", body: "Import files here before deciding which Instance should own them.", action: button("Import to Inbox", "import-inbox-files", { primary: true, extra: importDisabled }) })}</section>
    <section class="files-section"><div class="section-heading"><h2>Attached</h2></div>${attached.length ? `<div class="managed-file-list">${attached.map(attachedFileRow).join("")}</div>` : '<p class="quiet-copy">No files are attached to an Instance.</p>'}</section>
    <section class="files-section"><div class="section-heading"><h2>Archive</h2></div>${archived.length ? `<div class="managed-file-list">${archived.map(({ file, owned }) => archivedFileRow(file, owned)).join("")}</div>` : '<p class="quiet-copy">The Archive is empty.</p>'}</section>`;
}

async function hydrateWorkspaceFilesLocation() {
  if (!runtime.desktop) return;
  const workspaceId = state.workspace.id;
  const descriptor = activeWorkspaceDescriptor(workspaceId);
  if (descriptor && Object.hasOwn(descriptor, "filesDirectory")) return;
  if (workspaceFilesConfigurationCache.has(workspaceId) || workspaceFilesHydrationPending.has(workspaceId)) return;
  workspaceFilesHydrationPending.add(workspaceId);
  try {
    const path = String(await workspaceFilesPath(workspaceId) ?? "").trim();
    workspaceFilesConfigurationCache.set(workspaceId, path ? { status: "configured", path } : { status: "unconfigured", path: "" });
  } catch (error) {
    workspaceFilesConfigurationCache.set(workspaceId, { status: "error", path: "", error: error.message ?? String(error) });
  } finally {
    workspaceFilesHydrationPending.delete(workspaceId);
  }
  if (state.workspace.id === workspaceId) render();
}

function openWorkspaceFilesSetupPrompt() {
  if (!runtime.desktop || workspaceFilesReady()) return;
  const hasExistingData = state.workspace.revision > 0 || state.templates.length > 0 || state.fields.length > 0 || state.instances.length > 0 || state.attachments.length > 0 || state.inboxFiles.length > 0;
  showModal(`${modalHeader("Connect a Workspace Folder", "Choose whether to create a portable home for this local workspace or connect one that already exists.")}<div class="workspace-files-prompt"><div class="managed-storage-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3.5 7.5h6l1.6 2h9.4v8.25a2.25 2.25 0 0 1-2.25 2.25H5.75a2.25 2.25 0 0 1-2.25-2.25V7.5Z"/><path d="M5 7.5V6.25A2.25 2.25 0 0 1 7.25 4h3.1l1.65 2h4.75A2.25 2.25 0 0 1 19 8.25V9"/></svg></div><div><h3>${hasExistingData ? "Migrate this local workspace to a new folder" : "Create a new Workspace Folder for this local workspace"}</h3><p>${hasExistingData ? "Clade copies the current database, history, and attachments into a new selected folder, verifies the result, and only then switches to it. Nothing is discarded if migration cannot complete." : "Choose a new local or cloud-synced folder. Clade will store this workspace’s database and attachments together there."}</p><p class="workspace-folder-choice-note"><strong>Already have a Clade Workspace Folder?</strong> Open Existing Folder connects the identity and data stored there. It does not merge with or replace this local workspace.</p></div></div><div class="modal-actions"><button class="button" type="button" data-action="close-modal">Not Now</button>${button("Open Existing Folder", "open-existing-workspace-vault")}${button(hasExistingData ? "Choose New Folder and Migrate" : "Choose New Folder", "choose-workspace-files-directory", { primary: true })}</div>`, { label: "Connect a Workspace Folder" });
}

function maybePromptWorkspaceFilesSetup() {
  const workspaceId = state.workspace.id;
  if (!runtime.desktop || !runtime.ready || runtime.error || !modalLayer.hidden || workspaceFilesConfiguration().status !== "unconfigured" || workspaceFilesSetupPrompted.has(workspaceId)) return;
  workspaceFilesSetupPrompted.add(workspaceId);
  openWorkspaceFilesSetupPrompt();
}

async function hydrateAttachmentPreviews() {
  const queue = [...document.querySelectorAll("[data-attachment-preview]:not([data-hydrated])")];
  const hydrate = async (preview) => {
    preview.dataset.hydrated = "true";
    const kind = preview.dataset.kind;
    if (kind === "file" || !runtime.desktop) {
      preview.innerHTML = `<div class="attachment-file-fallback"><strong>${escapeHtml(kind === "file" ? "FILE" : kind.toUpperCase())}</strong><span>${runtime.desktop ? "Open in the default application" : "Preview available in the installed application"}</span></div>`;
      return;
    }
    try {
      const url = preview.dataset.source === "inbox"
        ? await inboxFileUrl(preview.dataset.id, state.workspace.id)
        : await attachmentFileUrl(preview.dataset.id);
      let media;
      if (kind === "image") {
        media = document.createElement("img");
        media.alt = preview.dataset.name;
        media.loading = "lazy";
      } else if (kind === "pdf") {
        media = document.createElement("iframe");
        media.title = `Preview of ${preview.dataset.name}`;
      } else {
        media = document.createElement(kind);
        media.controls = true;
        media.preload = "metadata";
      }
      media.src = url;
      preview.replaceChildren(media);
    } catch (error) {
      preview.innerHTML = `<div class="attachment-file-fallback error"><strong>Preview unavailable</strong><span>${escapeHtml(error.message ?? String(error))}</span></div>`;
    }
  };
  const workers = Array.from({ length: Math.min(4, queue.length) }, async () => {
    while (queue.length) await hydrate(queue.shift());
  });
  await Promise.all(workers);
}

function renderBases() {
  const baseRows = (templates) => templates.map((template) => {
    const scope = baseScope(state, template.id);
    return `<article class="base-directory-row">
      <div class="base-directory-identity"><h2>${semanticName("template", template)}${isIntrinsicTemplate(template) ? '<span class="system-managed-badge">Intrinsic</span>' : ""}</h2><p>${escapeHtml(template.definition || "A live view of this Template branch.")}</p></div>
      <div class="base-directory-metrics" aria-label="${escapeAttr(`${collectionLabel(scope.instances.length, "row")}, ${collectionLabel(scope.fields.length, "Field")}, ${collectionLabel(scope.templates.length - 1, "descendant")}`)}"><span><strong>${scope.instances.length}</strong>${scope.instances.length === 1 ? "Row" : "Rows"}</span><span><strong>${scope.fields.length}</strong>${scope.fields.length === 1 ? "Field" : "Fields"}</span><span><strong>${scope.templates.length - 1}</strong>${scope.templates.length - 1 === 1 ? "Descendant" : "Descendants"}</span></div>
      <a class="base-directory-action" href="${escapeAttr(routeHash("base", template.id))}" data-route aria-label="Open ${escapeAttr(template.name)} Base"><span>Open Base</span><span aria-hidden="true">›</span></a>
    </article>`;
  }).join("");
  const users = userTemplates();
  const intrinsics = intrinsicTemplates();
  contentPanel.innerHTML = `${pageHeader("Bases", { subtitle: "Live tabular views of every Template branch", actions: users.length ? button("Create Instance", "create-instance", { primary: true, icon: "+" }) : button("Create Template", "create-template", { primary: true, icon: "+" }) })}
    ${users.length ? `<section class="section-block base-directory-section"><div class="section-heading"><div><h2>Your Bases</h2></div></div><section class="base-directory">${baseRows(users)}</section></section>` : emptyState({ title: "Every Template creates a Base", body: "Define your first Template and its live Base will appear here automatically.", action: button("Create Template", "create-template", { primary: true, icon: "+" }) })}
    ${intrinsics.length ? `<section class="section-block base-directory-section intrinsic-base-directory"><div class="section-heading"><div><h2>Intrinsic Bases</h2></div><a href="#/intrinsics" data-route>Explore Intrinsic Templates</a></div><p class="section-lead">Canonical Instances created from Temporal and Location values.</p><section class="base-directory">${baseRows(intrinsics)}</section></section>` : ""}`;
}

function renderInstanceDetail(instance) {
  const indexes = indexWorkspace(state);
  const template = indexes.templates.get(instance.templateId);
  if (!template) return renderNotFound();
  const fields = effectiveTemplateFields(state, template.id);
  if (isIntrinsicInstance(instance)) return renderIntrinsicInstanceDetail(instance, template, fields);
  const missing = fields.filter((field) => isBlank(instanceValue(state, instance.id, field.id)));
  const baseHref = routeHash("base", template.id);
  const baseAction = `<a class="button" href="${escapeAttr(baseHref)}" data-route aria-label="Open ${escapeAttr(template.name)} Base" title="Open ${escapeAttr(template.name)} Base">Open Base</a>`;
  contentPanel.innerHTML = `${pageHeader(semanticName("instance", instance, { className: "heading-link" }), {
    breadcrumb: `<a href="#/instances" data-route>Instances</a><span>›</span>${semanticName("template", template, { editable: false })}`,
    actions: `${baseAction}${button("Edit Instance", "edit-instance", { id: instance.id, primary: true })}`,
  })}
    <section class="record-status"><div><span class="badge ${instance.completed ? "complete" : "incomplete"}">${instance.completed ? "Complete" : "Incomplete"}</span><span>${!fields.length ? "This Template has no Fields" : missing.length ? `${collectionLabel(missing.length, "Field value")} remaining` : "Every Field has a value"}</span></div></section>
    <section class="record-sheet">${fields.length ? fields.map((field) => instanceFieldRow(instance, field)).join("") : emptyState({ compact: true, title: "This Template has no Fields", body: "Add Fields to its Template contract before entering structured values.", action: `<a class="button primary" href="${escapeAttr(routeHash("template", template.id))}" data-route>Open Template</a>` })}</section>
    ${renderAttachments(instance)}
    ${renderEmbeddedBases(instance)}
    <section class="notes-panel"><div class="section-heading"><div><h2>Notes</h2></div>${button("Edit notes", "edit-instance", { id: instance.id, quiet: true })}</div><p>${escapeHtml(instance.notes || "No notes have been recorded.")}</p></section>
    <section class="danger-zone"><div><h2>Delete this Instance</h2><p>Its Field values will be removed transactionally. Active or archived attachments must be removed first.</p></div>${button("Delete Instance", "delete-instance", { id: instance.id, danger: true })}</section>`;
}

function derivedRelationships() {
  return Array.isArray(state.derivedRelationships) ? state.derivedRelationships
    : Array.isArray(state.derived_relationships) ? state.derived_relationships
      : [];
}

function derivedRelationshipLabel(relationship) {
  return String(relationship.label || relationship.relationKind || relationship.relation_kind || "Derived relationship")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function renderIntrinsicStructure(instance) {
  const outgoing = derivedRelationships().filter((entry) => String(entry.sourceInstanceId ?? entry.source_instance_id) === String(instance.id));
  const incoming = derivedRelationships().filter((entry) => String(entry.targetInstanceId ?? entry.target_instance_id) === String(instance.id));
  const row = (relationship, direction) => {
    const relatedId = direction === "outgoing" ? relationship.targetInstanceId ?? relationship.target_instance_id : relationship.sourceInstanceId ?? relationship.source_instance_id;
    const related = state.instances.find((entry) => String(entry.id) === String(relatedId));
    return `<div class="intrinsic-relationship-row"><span>${escapeHtml(derivedRelationshipLabel(relationship))}</span>${related ? semanticName("instance", related, { editable: false }) : `<span class="missing-object">Unavailable Instance</span>`}</div>`;
  };
  if (!outgoing.length && !incoming.length) return "";
  return `<section class="section-block intrinsic-structure"><div class="section-heading"><div><h2>Intrinsic Structure</h2></div></div><p class="section-lead">Relationships derived from authoritative values.</p><div class="intrinsic-relationship-grid">${outgoing.length ? `<div><h3>Belongs to</h3>${outgoing.map((entry) => row(entry, "outgoing")).join("")}</div>` : ""}${incoming.length ? `<div><h3>Directly contains</h3>${incoming.map((entry) => row(entry, "incoming")).join("")}</div>` : ""}</div></section>`;
}

function renderIntrinsicInstanceDetail(instance, template, fields) {
  contentPanel.innerHTML = `${pageHeader(semanticName("instance", instance, { className: "heading-link", editable: false }), {
    breadcrumb: `<a href="#/intrinsics" data-route>Intrinsic Templates</a><span>›</span>${semanticName("template", template, { editable: false })}`,
    subtitle: "A canonical Instance resolved and maintained by Clade.",
    actions: `<span class="system-managed-badge prominent">System-managed</span><a class="button" href="${escapeAttr(routeHash("base", template.id))}" data-route>Open Base</a>`,
  })}
    <section class="detail-facts intrinsic-detail-facts"><div><span>Intrinsic Template</span><strong>${semanticName("template", template, { editable: false })}</strong></div><div><span>Canonical identity</span><strong><code>${escapeHtml(instance.canonicalKey || instance.id)}</code></strong></div><div><span>Created</span><strong>${escapeHtml(formatTime(instance.createdAt) || "Not recorded")}</strong></div><div><span>Edited</span><strong>${escapeHtml(formatTime(instance.updatedAt) || "Not recorded")}</strong></div></section>
    ${fields.length ? `<section class="record-sheet intrinsic-record-sheet">${fields.map((field) => instanceFieldRow(instance, field)).join("")}</section>` : ""}
    ${renderIntrinsicStructure(instance)}
    ${renderEmbeddedBases(instance)}
    <section class="system-managed-note"><strong>Canonical and protected</strong><p>Clade reuses this Instance whenever another authoritative value resolves to the same intrinsic entity. It cannot be renamed, reclassified, or deleted manually.</p></section>`;
}

function instanceFieldRow(instance, field) {
  const record = state.values.find((entry) => entry.instanceId === instance.id && entry.fieldId === field.id);
  const value = record?.value ?? null;
  const readOnly = isIntrinsicInstance(instance);
  const calculated = field.type === "function" || readOnly;
  return `<div class="instance-field-row ${isBlank(value) ? "blank" : ""} ${calculated ? "calculated" : ""}"><div class="instance-field-label">${semanticName("field", field)}<small>${conceptLink("field-type", field.type)}${field.type === "function" ? ` · ${escapeHtml(resultTypeLabel(field.resultType))}` : ""}</small></div><div class="instance-value"><div class="instance-value-content">${renderValue(field, value, record?.error)}</div>${calculated ? '<span class="calculated-badge">Calculated</span>' : `<button class="value-edit-button" type="button" data-action="edit-value" data-id="${escapeAttr(field.id)}" data-instance-id="${escapeAttr(instance.id)}" aria-label="Edit ${escapeAttr(field.name)}">Edit</button>`}</div></div>`;
}

function baseValueCell(instance, field) {
  const record = state.values.find((entry) => entry.instanceId === instance.id && entry.fieldId === field.id);
  const calculated = field.type === "function" || isIntrinsicInstance(instance);
  return `<div class="base-value-cell ${calculated ? "calculated" : ""}"><div class="base-value-content">${renderValue(field, record?.value ?? null, record?.error)}</div>${calculated ? "" : `<button class="value-edit-button" type="button" data-action="edit-value" data-id="${escapeAttr(field.id)}" data-instance-id="${escapeAttr(instance.id)}" aria-label="Edit ${escapeAttr(field.name)} for ${escapeAttr(instance.name)}">Edit</button>`}</div>`;
}

function baseInstanceRow(instance, columns, depth = 0) {
  const template = state.templates.find((entry) => entry.id === instance.templateId);
  return `<tr class="base-instance-row" style="--group-depth:${depth}"><td class="sticky-column"><div class="grouped-instance-name">${semanticName("instance", instance)}</div></td><td>${semanticName("template", template)}</td>${systemTimeCells(instance)}${columns.map((field) => `<td>${baseValueCell(instance, field)}</td>`).join("")}</tr>`;
}

function groupedBaseRows(node, columns, depth = 0, root = true) {
  if (!node) return "";
  const heading = root ? "" : `<tr class="base-group-row" style="--group-depth:${depth}"><th colspan="${columns.length + 4}" scope="rowgroup"><div class="base-group-heading"><span class="base-group-connector" aria-hidden="true"></span>${semanticName("template", node.template, { editable: false })}<span class="base-group-count">${collectionLabel(node.instances.length, "direct Instance")}</span></div></th></tr>`;
  return `${heading}${node.instances.map((instance) => baseInstanceRow(instance, columns, depth)).join("")}${node.children.map((child) => groupedBaseRows(child, columns, depth + 1, false)).join("")}`;
}

function groupedBaseTable(scope, { compact = false } = {}) {
  const columns = scope.fields;
  return `<div class="base-table-shell grouped-base-shell ${compact ? "embedded" : ""}"><table class="base-table grouped-base-table"><thead><tr><th class="sticky-column">Instance</th><th>Template</th>${systemTimeHeaders()}${columns.map((field) => `<th>${semanticName("field", field)}<small>${conceptLink("field-type", field.type)}</small></th>`).join("")}</tr></thead><tbody>${groupedBaseRows(scope.root, columns)}</tbody></table></div>`;
}

function renderEmbeddedBases(instance) {
  const scopes = embeddedBaseScopes(state, instance.id);
  if (!scopes.length) return "";
  const valueForInstance = (collection, instanceId) => collection instanceof Map
    ? collection.get(instanceId)
    : collection && typeof collection === "object"
      ? collection[instanceId]
      : null;
  const pathMarkup = (scope) => {
    const paths = scope.instances.flatMap((source) => {
      const allShortest = valueForInstance(scope.shortestRelationshipPathsByInstance, source.id);
      const canonical = valueForInstance(scope.relationshipPathsByInstance, source.id);
      const sourcePaths = Array.isArray(allShortest) && allShortest.length ? allShortest : canonical ? [canonical] : [];
      return sourcePaths.map((path) => ({ source, path }));
    });
    if (!paths.length) return "";
    return `<details class="embedded-relationship-paths"><summary>Why ${paths.length === 1 ? "this Instance appears" : "these Instances appear"}</summary><div>${paths.map(({ source, path }) => {
      const ids = Array.isArray(path.instanceIds) && path.instanceIds.length ? path.instanceIds : [source.id, instance.id];
      const chain = ids.map((id) => state.instances.find((entry) => String(entry.id) === String(id))).filter(Boolean);
      const steps = Array.isArray(path.steps) ? path.steps : [];
      return `<div class="relationship-path"><span class="visually-hidden">Shortest relationship path: </span>${chain.map((node, index) => `${semanticName("instance", node, { editable: false })}${index < chain.length - 1 ? `<span class="relationship-path-arrow" aria-label="${escapeAttr(steps[index]?.label || steps[index]?.relationKind || "links to")}" title="${escapeAttr(steps[index]?.label || steps[index]?.relationKind || "Relationship")}">→</span>` : ""}`).join("")}</div>`;
    }).join("")}</div></details>`;
  };
  const panel = (scope) => {
    const template = scope.root?.template ?? state.templates.find((entry) => entry.id === scope.templateId);
    if (!template) return "";
    const relationshipFields = (scope.fieldIds ?? []).map((fieldId) => state.fields.find((field) => field.id === fieldId)).filter(Boolean);
    return `<section class="embedded-base-panel" data-relationship-depth="${Number(scope.depth ?? 1)}"><header><div><h3>${semanticName("template", template, { editable: false })}</h3><p>${collectionLabel(scope.instances.length, "linked Instance")} · shortest path · <a href="${escapeAttr(routeHash("base", template.id))}" data-route>Open Base</a></p></div>${relationshipFields.length ? `<div class="embedded-relationship-fields"><span>Through</span>${relationshipFields.map((field) => semanticName("field", field)).join("")}</div>` : '<span class="system-managed-badge">Derived path</span>'}</header>${pathMarkup(scope)}${groupedBaseTable(scope, { compact: true })}</section>`;
  };
  const byDepth = new Map();
  for (const scope of scopes) {
    const depth = Math.max(1, Number(scope.depth ?? 1));
    const group = byDepth.get(depth) ?? [];
    group.push(scope);
    byDepth.set(depth, group);
  }
  const depthGroups = [...byDepth].sort(([left], [right]) => left - right).map(([depth, groupedScopes]) => `<section class="embedded-depth-group"><div class="embedded-depth-heading"><span>${depth}</span><div><h3>${depth === 1 ? "Direct relationships" : `${depth} relationship steps away`}</h3><p>${depth === 1 ? "Instances that link directly to this record." : "Indirect Instances reached through the shortest cycle-safe path."}</p></div></div><div class="embedded-base-list">${groupedScopes.map(panel).join("")}</div></section>`).join("");
  return `<section class="section-block embedded-bases"><div class="section-heading"><div><h2>Embedded Bases</h2></div></div><p class="section-lead">Related Instances grouped by shortest incoming relationship depth.</p><div class="embedded-depth-list">${depthGroups}</div></section>`;
}

function formatDuration(value) {
  const milliseconds = Math.abs(Number(value));
  if (!Number.isFinite(milliseconds)) return String(value ?? "");
  const sign = Number(value) < 0 ? "−" : "";
  const days = Math.floor(milliseconds / 86_400_000);
  const hours = Math.floor((milliseconds % 86_400_000) / 3_600_000);
  const minutes = Math.floor((milliseconds % 3_600_000) / 60_000);
  const seconds = Math.floor((milliseconds % 60_000) / 1_000);
  const parts = [[days, "d"], [hours, "h"], [minutes, "m"], [seconds, "s"]].filter(([amount]) => amount).slice(0, 2);
  return `${sign}${parts.length ? parts.map(([amount, unit]) => `${amount}${unit}`).join(" ") : `${Math.round(milliseconds)} ms`}`;
}

function renderValue(field, value, error = "") {
  if (error) return `<span class="calculation-error" title="${escapeAttr(error)}">Calculation unavailable</span>`;
  if (isBlank(value)) return `<span class="empty-value">${field.type === "function" ? "Waiting for inputs" : "Add value"}</span>`;
  const valueType = field.type === "function" ? field.resultType : field.type;
  if (valueType === "temporal") {
    const canonical = value && typeof value === "object" ? String(value.value ?? value.iso ?? "") : String(value);
    const editor = temporalEditorState(value);
    const readable = editor.precision === "year" ? canonical
      : editor.precision === "quarter" ? `Q${editor.quarter} ${editor.year}`
      : editor.precision === "month" ? new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${canonical}-01T00:00:00Z`))
      : editor.precision === "date" ? formatDateValue(canonical)
      : `${formatDateTimeValue(editor.dateTime)}${editor.offset ? ` UTC${editor.offset === "Z" ? "" : editor.offset}` : ""}`;
    return `<time class="temporal-value" datetime="${escapeAttr(canonical)}" title="${escapeAttr(canonical)}">${escapeHtml(readable || canonical)}</time>`;
  }
  if (valueType === "location") {
    if (typeof value !== "object") return `<span class="location-value"><strong>${escapeHtml(value)}</strong></span>`;
    const label = String(value.label || value.addressLine || value.city || value.region || value.country || "Location");
    const details = [value.addressLine, value.city, value.region, value.postalCode, value.country].map((part) => String(part ?? "").trim()).filter((part, index, all) => part && part !== label && all.indexOf(part) === index);
    return `<span class="location-value"><strong>${escapeHtml(label)}</strong>${details.length ? `<small>${escapeHtml(details.join(", "))}</small>` : ""}</span>`;
  }
  if (valueType === "checkbox") return `<span class="badge ${value ? "complete" : "incomplete"}">${value ? "Yes" : "No"}</span>`;
  if (["link", "linkList"].includes(field.type)) {
    const ids = Array.isArray(value) ? value : [value];
    return `<span class="value-links">${ids.map((id) => {
      const target = state.instances.find((entry) => entry.id === id);
      return target ? semanticName("instance", target, { editable: false }) : `<span class="unresolved-link">Unresolved · ${escapeHtml(id)}</span>`;
    }).join("")}</span>`;
  }
  if (Array.isArray(value)) return `<span class="value-tags">${value.map((entry) => `<span>${escapeHtml(entry)}</span>`).join("")}</span>`;
  if (valueType === "duration") return `<span class="duration-value" title="${escapeAttr(`${Number(value).toLocaleString()} milliseconds`)}">${escapeHtml(formatDuration(value))}</span>`;
  if (valueType === "number" && Number.isFinite(Number(value))) return Number(value).toLocaleString();
  if (valueType === "date") return `<time datetime="${escapeAttr(String(value))}">${escapeHtml(formatDateValue(value))}</time>`;
  if (valueType === "datetime") return `<time datetime="${escapeAttr(String(value))}">${escapeHtml(formatDateTimeValue(value))}</time>`;
  return escapeHtml(value);
}

function renderBase(template) {
  const scope = groupedBaseScope(state, template.id);
  const intrinsic = isIntrinsicTemplate(template);
  contentPanel.innerHTML = `${pageHeader(semanticName("template", template, { className: "heading-link" }), {
    breadcrumb: `<a href="#/bases" data-route>Bases</a><span>›</span>${intrinsic ? '<a href="#/intrinsics" data-route>Intrinsic</a><span>›</span>' : ""}${semanticName("template", template, { editable: false })}`,
    subtitle: `${collectionLabel(scope.instances.length, "matching Instance")} across ${collectionLabel(scope.templates.length, "Template")}`,
    actions: intrinsic ? '<span class="system-managed-badge prominent">System-managed Base</span>' : `${button("Create Instance", "create-instance", { id: template.id, primary: true, icon: "+" })}`,
  })}
    ${scope.instances.length ? groupedBaseTable(scope) : emptyState({ title: "This Base has no rows", body: intrinsic ? "Canonical Instances will appear here automatically when an authoritative Field value requires them." : "Instances created from this Template or any descendant will appear here automatically.", action: intrinsic ? '<a class="button" href="#/intrinsics" data-route>About Intrinsic Templates</a>' : button("Create Instance", "create-instance", { id: template.id, primary: true, icon: "+" }) })}`;
}

function historyList(entries) {
  return `<div class="history-list">${entries.map((entry) => `<div class="history-entry"><span class="history-dot"></span><div><strong>${escapeHtml(entry.summary || entry.action)}</strong><small>${escapeHtml(formatTime(entry.createdAt) || "Time not recorded")}</small></div>${entry.objectKind && objectByKind(state, entry.objectKind, entry.objectId) ? semanticName(entry.objectKind, objectByKind(state, entry.objectKind, entry.objectId)) : ""}</div>`).join("")}</div>`;
}

function renderHistory() {
  contentPanel.innerHTML = `${pageHeader("History", { subtitle: "Committed operations in this workspace", actions: button("Run integrity audit", "run-audit", { primary: true, icon: "✓" }) })}${auditReport ? renderAuditReport(auditReport) : ""}${state.history.length ? historyList(state.history) : emptyState({ glyph: "↺", title: "No history yet", body: "Committed changes will appear here with their affected object and time." })}`;
}

function renderConcept(id) {
  const name = conceptName(id);
  const definition = conceptDefinitions[id] ?? "A built-in concept used by the workspace engine.";
  let objects = [];
  let objectKind = "field";
  if (id.startsWith("field-type:")) objects = state.fields.filter((entry) => entry.type === id.slice(11));
  else if (id.startsWith("field-role:")) objects = state.fields.filter((entry) => entry.role === id.slice(11));
  else if (id.startsWith("naming:")) {
    objects = hierarchyRoots(state).filter((entry) => entry.namingConvention === id.slice(7));
    objectKind = "template";
  }
  contentPanel.innerHTML = `${pageHeader(`<span class="concept-heading">${escapeHtml(name)}</span>`, {
    breadcrumb: id.startsWith("naming:") ? '<a href="#/templates" data-route>Templates</a><span>›</span>Built-in concept' : '<a href="#/fields" data-route>Field Registry</a><span>›</span>Built-in concept',
    subtitle: definition,
  })}
    <section class="detail-facts"><div><span>Concept kind</span><strong>${id.startsWith("field-type:") ? "Field Type" : id.startsWith("field-role:") ? "Field Role" : "Naming Convention"}</strong></div><div><span>Canonical records using it</span><strong>${objects.length}</strong></div></section>
    <section class="section-block"><div class="section-heading"><div><h2>${objectKind === "field" ? "Fields" : "Root Templates"}</h2></div></div>${objects.length ? `<div class="simple-list">${objects.map((entry) => semanticListItem(objectKind, entry, objectKind === "field" ? entry.definition || "No definition" : `${baseScope(state, entry.id).templates.length} Templates in branch`)).join("")}</div>` : '<p class="quiet-copy">No canonical records use this concept yet.</p>'}</section>`;
}

function renderAuditReport(report) {
  const checks = Array.isArray(report.checks) ? report.checks : [];
  return `<section class="audit-report ${report.valid ? "valid" : "invalid"}"><div><span class="audit-icon">${report.valid ? "✓" : "!"}</span><div><h2>${report.valid ? "All measured checks passed" : "Review required"}</h2></div></div>${checks.length ? `<div class="audit-checks">${checks.map((check) => `<div><span>${check.valid ? "✓" : "×"}</span><strong>${escapeHtml(check.name)}</strong><small>${escapeHtml(check.detail)}</small></div>`).join("")}</div>` : ""}</section>`;
}

function renderNotFound() {
  contentPanel.innerHTML = `${pageHeader("Object not found", { breadcrumb: '<a href="#/home" data-route>Overview</a>' })}${emptyState({ glyph: "?", title: "That object is no longer available", body: "It may have been removed by another committed operation.", action: '<a class="button primary" href="#/home" data-route>Return to overview</a>' })}`;
}

function normalizedWorkspaceCatalog(value = workspaceCatalog) {
  const workspaces = Array.isArray(value?.workspaces) ? value.workspaces : [];
  if (workspaces.length) {
    const activeWorkspaceId = value.activeWorkspaceId ?? state.workspace.id;
    return {
      activeWorkspaceId,
      workspaces: workspaces.map((entry) => entry.id === activeWorkspaceId ? {
        ...entry,
        name: state.workspace.name,
        active: true,
        revision: state.workspace.revision,
        vaultWarning: String(entry.vaultWarning ?? "").trim() || null,
        summary: { templates: state.templates.length, fields: state.fields.length, instances: state.instances.length },
      } : { ...entry, active: false, vaultWarning: String(entry.vaultWarning ?? "").trim() || null }),
    };
  }
  return {
    activeWorkspaceId: state.workspace.id,
    workspaces: [{
      id: state.workspace.id,
      name: state.workspace.name,
      active: true,
      revision: state.workspace.revision,
      vaultWarning: null,
      summary: { templates: state.templates.length, fields: state.fields.length, instances: state.instances.length },
    }],
  };
}

function workspaceSummary(descriptor) {
  const summary = descriptor.summary ?? {};
  return `${Number(summary.templates ?? 0)} Templates · ${Number(summary.fields ?? 0)} Fields · ${Number(summary.instances ?? 0)} Instances`;
}

function openWorkspaceManager() {
  const catalog = normalizedWorkspaceCatalog();
  const options = catalog.workspaces.map((entry) => ({ id: entry.id, name: entry.name, detail: `${workspaceSummary(entry)}${entry.id === catalog.activeWorkspaceId ? " · Active" : ""}` }));
  const cards = catalog.workspaces.map((entry) => {
    const active = entry.id === catalog.activeWorkspaceId;
    const folder = String(entry.filesDirectory ?? "").trim();
    const vaultWarning = String(entry.vaultWarning ?? "").trim();
    const warningDetail = vaultWarning.replace(/^Portable vault needs attention:\s*/i, "").trim() || "The Workspace Folder needs attention.";
    const folderStatus = vaultWarning
      ? `<span class="vault-status warning" title="${escapeAttr(vaultWarning)}"><span aria-hidden="true">!</span>Needs attention</span>`
      : folder
        ? '<span class="vault-status connected"><span aria-hidden="true"></span>Folder connected</span>'
        : '<span class="vault-status local">This computer only</span>';
    const refreshAction = active && vaultWarning
      ? button("Refresh Folder", "refresh-workspace-vault", { quiet: true, extra: ' data-workspace-manager-refresh="true"' })
      : "";
    return `<article class="workspace-card ${active ? "active" : ""} ${vaultWarning ? "has-warning" : ""}">
      <span class="workspace-card-mark" aria-hidden="true"></span>
      <div>
        <div class="workspace-card-title"><strong>${escapeHtml(entry.name)}</strong>${active ? '<span class="badge complete">Active</span>' : ""}${folderStatus}</div>
        <small>${escapeHtml(workspaceSummary(entry))} · Revision ${Number(entry.revision ?? 0)}</small>
        ${folder ? `<code class="workspace-card-path" title="${escapeAttr(folder)}">${escapeHtml(folder)}</code>` : ""}
        ${vaultWarning ? `<p class="workspace-card-warning"><span aria-hidden="true">!</span><span>${escapeHtml(warningDetail)}</span></p>` : ""}
      </div>
      <div class="workspace-card-actions">${refreshAction}${button("Rename", "rename-catalog-workspace", { id: entry.id, quiet: true })}${button(folder ? "Remove" : "Delete", "delete-catalog-workspace", { id: entry.id, danger: true, quiet: true, extra: active ? ' disabled title="Switch to another workspace before removing it from this installation."' : "" })}</div>
    </article>`;
  }).join("");
  showModal(`${modalHeader("Workspaces", "A Workspace Folder contains the complete system and can be opened by another Clade installation after the folder finishes syncing.")}
    <div class="workspace-manager">
      <form class="workspace-open-form" data-form="open-workspace">
        ${formField("Switch workspace", searchablePicker({ name: "workspaceId", items: options, selected: catalog.activeWorkspaceId, blankLabel: null, required: true, searchLabel: "Search workspaces" }), "Switching does not merge data between workspaces.")}
        <button class="button primary" type="submit">Open</button>
      </form>
      <div class="workspace-manager-actions"><div><strong>Use a Workspace Folder</strong><small>Create a blank workspace or connect one that already exists in a local or cloud-synced folder.</small></div><div>${button("Open Existing Folder", "open-existing-workspace-vault")}${button("New Workspace", "create-catalog-workspace", { icon: "+", primary: true })}</div></div>
      <div class="workspace-manager-heading"><div><h3>${collectionLabel(catalog.workspaces.length, "workspace")}</h3></div></div>
      <div class="workspace-card-list">${cards}</div>
    </div>`, { label: "Manage workspaces", wide: true });
}

function openCreateWorkspaceForm() {
  showModal(`${modalHeader("New Workspace", "Create a blank portable workspace in a folder you choose.")}<form class="modal-form" data-form="create-workspace">${formField("Workspace name", '<input name="name" required autocomplete="off" autofocus placeholder="Name this workspace">', "The new workspace starts with 0 Templates, 0 Fields, and 0 Instances.")}<div class="isolation-note"><p><strong>Complete and portable</strong><small>Its database, history, and attachments live together without merging with another workspace.</small></p></div><div class="workspace-files-form-note"><strong>Choose its Workspace Folder next</strong><p>You can select a folder in iCloud Drive, OneDrive, Dropbox, or another location. After it finishes syncing, use Open Existing Folder on another computer to continue with the same data. Closing the folder chooser cancels creation without leaving a partial workspace.</p></div><div class="modal-actions"><button class="button" type="button" data-action="manage-workspaces">Back</button><button class="button primary" type="submit">Choose Folder and Create</button></div></form>`, { label: "Create workspace" });
}

function openRenameWorkspaceForm(workspaceId) {
  const descriptor = normalizedWorkspaceCatalog().workspaces.find((entry) => entry.id === workspaceId);
  if (!descriptor) return;
  showModal(`${modalHeader("Rename Workspace", "The display name changes throughout the workspace and in its portable metadata without moving the folder.")}<form class="modal-form" data-form="rename-catalog-workspace" data-workspace-id="${escapeAttr(workspaceId)}" data-revision="${Number(descriptor.revision ?? 0)}">${formField("Workspace name", `<input name="name" required autocomplete="off" autofocus value="${escapeAttr(descriptor.name)}">`)}<div class="modal-actions"><button class="button" type="button" data-action="manage-workspaces">Back</button><button class="button primary" type="submit">Rename Workspace</button></div></form>`, { label: "Rename workspace" });
}

async function applyWorkspaceLifecycle(action, success, { closeDialog = true, resetRoute = true } = {}) {
  if (busy) return;
  setBusy(true, "Updating workspace");
  try {
    const result = await action();
    if (result == null || result.cancelled === true) {
      toast("No workspace changes were made.", "warning");
      return;
    }
    if (!result.state || !result.catalog) throw new WorkspaceError("Clade received an incomplete workspace response.");
    state = normalizeWorkspaceState(result.state);
    workspaceCatalog = normalizedWorkspaceCatalog(result.catalog);
    auditReport = null;
    workspaceFilesConfigurationCache.delete(state.workspace.id);
    if (closeDialog && !modalLayer.hidden) closeModal({ restoreFocus: false });
    if (resetRoute) {
      window.history.replaceState({}, "", "#/home");
      route = parseRouteHash(window.location.hash);
    }
    render();
    toast(success);
    for (const warning of result.warnings ?? []) {
      toast(typeof warning === "string" ? warning : warning.message ?? String(warning), "warning");
    }
  } catch (error) {
    toast(error.message ?? String(error), "error");
  } finally {
    setBusy(false);
  }
}

async function configureWorkspaceFilesDirectory() {
  if (busy) return;
  if (!runtime.desktop) {
    toast("Workspace Files setup is available in the installed desktop application.", "error");
    return;
  }
  const workspaceId = state.workspace.id;
  const movingExistingFolder = workspaceFilesReady();
  const migratingExistingData = !movingExistingFolder && (state.workspace.revision > 0 || state.templates.length > 0 || state.fields.length > 0 || state.instances.length > 0 || state.attachments.length > 0 || state.inboxFiles.length > 0);
  setBusy(true, movingExistingFolder ? "Moving Workspace Folder" : migratingExistingData ? "Migrating workspace" : "Creating Workspace Folder");
  try {
    const result = await chooseWorkspaceFilesDirectory(workspaceId);
    if (result == null || result.cancelled === true) {
      toast("Folder selection cancelled. Nothing was changed.", "warning");
      return;
    }
    if (!result.state || !result.catalog) throw new WorkspaceError("Clade received an incomplete Workspace Folder response.");
    state = normalizeWorkspaceState(result.state);
    workspaceCatalog = normalizedWorkspaceCatalog(result.catalog);
    workspaceFilesConfigurationCache.delete(workspaceId);
    if (!modalLayer.hidden) closeModal({ restoreFocus: false });
    render();
    toast(movingExistingFolder ? "Workspace Folder moved and verified." : migratingExistingData ? "Existing workspace migrated and verified." : "Workspace Folder connected.");
    for (const warning of result.warnings ?? []) {
      toast(typeof warning === "string" ? warning : warning.message ?? String(warning), "warning");
    }
  } catch (error) {
    toast(error.message ?? String(error), "error");
    if (/revision|conflict|workspace|changed/i.test(error.message ?? "")) await refreshFromRepository();
  } finally {
    setBusy(false);
  }
}

async function openCatalogWorkspace(workspaceId) {
  if (!runtime.desktop) throw new WorkspaceError("Multiple persistent workspaces are available in the installed desktop application.");
  if (workspaceId === normalizedWorkspaceCatalog().activeWorkspaceId) return closeModal();
  return applyWorkspaceLifecycle(() => openWorkspace(workspaceId), "Workspace opened.");
}

async function openExistingWorkspaceVault() {
  if (!runtime.desktop) throw new WorkspaceError("Portable Workspace Folders are available in the installed desktop application.");
  return applyWorkspaceLifecycle(
    () => openWorkspaceVault(),
    "Workspace Folder connected. This installation now uses the workspace stored there.",
  );
}

async function refreshActiveWorkspaceVault() {
  if (!runtime.desktop || busy) return;
  if (!workspaceFilesReady()) {
    openWorkspaceFilesSetupPrompt();
    return;
  }
  return applyWorkspaceLifecycle(
    () => refreshWorkspaceVault(state.workspace.id),
    "Workspace refreshed from its folder.",
    { closeDialog: false, resetRoute: false },
  );
}

function reviewDisconnectWorkspaceVault() {
  const configuration = workspaceFilesConfiguration();
  if (configuration.status !== "configured") return;
  showModal(`${modalHeader("Disconnect Workspace Folder", "Stop this Clade installation from synchronizing with the selected folder.")}<div class="impact-review disconnect-vault-review"><div class="workspace-files-form-note"><strong>No data or files will be deleted</strong><p>The Workspace Folder remains intact and can be opened again here or on another computer. This installation also preserves its local workspace cache. File imports remain paused until a Workspace Folder is connected.</p></div><div class="managed-storage-location"><span>Folder to preserve</span><code title="${escapeAttr(configuration.path)}">${escapeHtml(configuration.path)}</code></div></div><div class="modal-actions"><button class="button" type="button" data-action="close-modal">Cancel</button>${button("Disconnect Folder", "confirm-disconnect-workspace-vault", { danger: true })}</div>`, { label: "Disconnect Workspace Folder" });
}

async function reviewWorkspaceDeletion(workspaceId) {
  if (!runtime.desktop || busy) return;
  setBusy(true, "Reviewing workspace deletion");
  try {
    const preview = await previewDeleteWorkspace(workspaceId);
    const descriptor = preview.workspace ?? normalizedWorkspaceCatalog().workspaces.find((entry) => entry.id === workspaceId);
    const counts = preview.counts ?? {};
    const portable = Boolean(String(descriptor?.filesDirectory ?? "").trim());
    const title = portable ? `Remove ${descriptor?.name ?? "Workspace"}` : `Delete ${descriptor?.name ?? "Workspace"}`;
    const summary = portable ? "Remove this installation’s connection and local cache. The portable Workspace Folder remains untouched." : "This workspace exists only on this computer. Deleting its local database cannot be undone.";
    const preservedFolder = portable ? `<div class="workspace-files-form-note"><strong>The Workspace Folder will be preserved</strong><p>You can reconnect it at any time with Open Existing Folder. Nothing inside the selected folder is deleted.</p></div>` : "";
    showModal(`${modalHeader(title, summary)}<div class="impact-review">${preservedFolder}<div class="impact-grid workspace-impact"><div><strong>${Number(counts.templates ?? 0)}</strong><span>Templates</span></div><div><strong>${Number(counts.fields ?? 0)}</strong><span>Fields</span></div><div><strong>${Number(counts.instances ?? 0)}</strong><span>Instances</span></div><div><strong>${Number(counts.auditEntries ?? 0)}</strong><span>History</span></div></div>${(preview.warnings ?? []).map((warning) => `<div class="warning-list"><p>! ${escapeHtml(typeof warning === "string" ? warning : warning.message ?? String(warning))}</p></div>`).join("")}${(preview.blockers ?? []).length ? `<div class="blocker-list"><strong>This workspace cannot be ${portable ? "removed" : "deleted"}</strong>${preview.blockers.map((blocker) => `<p>${escapeHtml(typeof blocker === "string" ? blocker : blocker.message ?? String(blocker))}</p>`).join("")}</div>` : `<label class="confirmation-field"><span>Type the workspace ID to confirm</span><input data-workspace-delete-confirmation autocomplete="off" placeholder="${escapeAttr(workspaceId)}"><small>${escapeHtml(workspaceId)}</small></label>`}</div><div class="modal-actions"><button class="button" type="button" data-action="manage-workspaces">Cancel</button>${preview.allowed !== false ? `<button class="button danger" type="button" data-action="confirm-delete-catalog-workspace" data-id="${escapeAttr(workspaceId)}" data-revision="${Number(descriptor?.revision ?? 0)}" data-preserves-vault="${portable}" disabled>${portable ? "Remove from This Computer" : "Delete Local Workspace"}</button>` : ""}</div>`, { label: portable ? "Remove workspace" : "Delete local workspace" });
  } catch (error) {
    toast(error.message ?? String(error), "error");
  } finally {
    setBusy(false);
  }
}

function routeLayout() {
  if (route.kind === OBJECT_KINDS.BASE || route.kind === OBJECT_KINDS.INSTANCE) return "wide";
  if (route.kind === OBJECT_KINDS.WORKSPACE && ["fields", "instances", "files", "graph"].includes(route.id)) return "wide";
  return "standard";
}

function captureFocusTarget() {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || !contentPanel.contains(active)) return null;
  if (active.id) return { id: active.id };
  const inlineEditor = active.closest(".inline-name-editor");
  if (inlineEditor) return { kind: inlineEditor.dataset.kind, id: inlineEditor.dataset.id };
  const action = active.closest("[data-action]");
  if (action) return { action: action.dataset.action, id: action.dataset.id ?? "", instanceId: action.dataset.instanceId ?? "" };
  const semantic = active.closest("[data-kind][data-id]");
  if (semantic) return { kind: semantic.dataset.kind, id: semantic.dataset.id };
  const routeLink = active.closest("a[href]");
  return routeLink ? { href: routeLink.getAttribute("href") } : null;
}

function restoreFocusTarget(target) {
  if (!target) return false;
  let match = target.id ? document.getElementById(target.id) : null;
  if (!match && target.action) {
    match = [...contentPanel.querySelectorAll("[data-action]")].find((entry) => entry.dataset.action === target.action && (entry.dataset.id ?? "") === target.id && (entry.dataset.instanceId ?? "") === target.instanceId);
  }
  if (!match && target.kind) {
    match = [...contentPanel.querySelectorAll("[data-kind][data-id]")].find((entry) => entry.dataset.kind === target.kind && entry.dataset.id === target.id);
  }
  if (!match && target.href) match = [...contentPanel.querySelectorAll("a[href]")].find((entry) => entry.getAttribute("href") === target.href);
  if (!match) return false;
  match.focus({ preventScroll: true });
  return document.activeElement === match;
}

function renderWorkspaceError() {
  contentPanel.dataset.layout = "standard";
  contentPanel.innerHTML = `<section class="workspace-error" role="alert"><div><h1 tabindex="-1">Workspace could not be opened</h1><p>${escapeHtml(runtime.error || "Clade could not read the local workspace.")}</p><p>Your existing workspace has not been replaced or changed.</p><div class="workspace-error-actions">${button("Try again", "retry-bootstrap", { primary: true })}</div></div></section>`;
  setInspector();
}

function render({ focusHeading = false } = {}) {
  const focusTarget = focusHeading ? null : captureFocusTarget();
  graphView?.destroy?.();
  graphView = null;
  renderedGraphProjection = null;
  if (!routeExists(state, route)) route = { kind: OBJECT_KINDS.WORKSPACE, id: "home" };
  updateChrome();
  contentPanel.dataset.layout = routeLayout();
  if (runtime.error) {
    renderWorkspaceError();
    requestAnimationFrame(() => contentPanel.querySelector("h1")?.focus({ preventScroll: true }));
    return;
  }
  if (route.kind === OBJECT_KINDS.WORKSPACE) {
    ({ home: renderOverview, templates: renderTemplates, intrinsics: renderIntrinsicTemplates, bases: renderBases, fields: renderFields, instances: renderInstances, analytics: renderAnalytics, graph: renderGraph, files: renderFiles, history: renderHistory }[route.id] ?? renderOverview)();
  } else if (route.kind === OBJECT_KINDS.TEMPLATE) {
    const object = objectByKind(state, "template", route.id); object ? renderTemplateDetail(object) : renderNotFound();
  } else if (route.kind === OBJECT_KINDS.BASE) {
    const object = objectByKind(state, "template", route.id); object ? renderBase(object) : renderNotFound();
  } else if (route.kind === OBJECT_KINDS.FIELD) {
    const object = objectByKind(state, "field", route.id); object ? renderFieldDetail(object) : renderNotFound();
  } else if (route.kind === OBJECT_KINDS.INSTANCE) {
    const object = objectByKind(state, "instance", route.id); object ? renderInstanceDetail(object) : renderNotFound();
  } else if (route.kind === OBJECT_KINDS.ANALYSIS) {
    const object = objectByKind(state, "analysis", route.id); object ? renderAnalysisDetail(object) : renderNotFound();
  } else if (route.kind === OBJECT_KINDS.CONCEPT) {
    renderConcept(route.id);
  }
  renderInspectorForRoute();
  requestAnimationFrame(() => {
    if (focusHeading || !restoreFocusTarget(focusTarget)) (contentPanel.querySelector("h1") ?? contentPanel)?.focus({ preventScroll: true });
    void hydrateWorkspaceFilesLocation().finally(maybePromptWorkspaceFilesSetup);
    hydrateAttachmentPreviews();
  });
}

function openTemplateForm(template = null, parentId = "") {
  if (isIntrinsicTemplate(template) || isIntrinsicTemplate(state.templates.find((entry) => entry.id === parentId))) {
    toast("Intrinsic Templates are maintained by Clade and cannot be edited manually.", "warning");
    return;
  }
  const editing = Boolean(template);
  const selectedParent = template?.parentId ?? parentId;
  const root = editing ? templateLineage(state, template.id)[0] : selectedParent ? templateLineage(state, selectedParent)[0] : null;
  const showNaming = !selectedParent && (!editing || !template.parentId);
  const excludedParents = editing ? new Set([template.id, ...childrenOf(state, template.id).flatMap(function collect(child) { return [child.id, ...childrenOf(state, child.id).flatMap(collect)]; })]) : new Set();
  showModal(`${modalHeader(editing ? "Edit Template" : parentId ? "Create child Template" : "Create Template", editing ? "Change the canonical definition or hierarchy position." : "Define a structure for future Instances.")}
    <form class="modal-form" data-form="template" data-id="${escapeAttr(template?.id ?? "")}">
      ${formField("Name", `<input name="name" value="${escapeAttr(template?.name ?? "")}" required autocomplete="off" autofocus>`, "The visible name may be changed from any Template link later.")}
      ${formField("Definition", `<textarea name="definition" rows="4" required>${escapeHtml(template?.definition ?? "")}</textarea>`, "Describe what Instances of this Template represent.")}
      ${formField("Parent Template", searchablePicker({ name: "parentTemplateId", items: templatePickerItems({ excludeIds: excludedParents, includeIntrinsic: false }), selected: selectedParent, blankLabel: "None · create a root Template", dataAttributes: "data-template-parent", searchLabel: "Search Templates" }), "A child inherits its parent’s Field contract. Descendants are excluded to prevent cycles.")}
      <div data-naming-field ${showNaming ? "" : "hidden"}>${formField("Root naming convention", searchablePicker({ name: "namingConvention", items: NAMING_CONVENTIONS, selected: root?.namingConvention ?? template?.namingConvention ?? "unique", blankLabel: null, required: true, searchLabel: "Search naming conventions" }), "Descendants inherit this convention.")}</div>
      <div class="modal-actions"><button class="button" type="button" data-action="close-modal">Cancel</button><button class="button primary" type="submit">Review ${editing ? "changes" : "creation"}</button></div>
    </form>`, { label: editing ? "Edit Template" : "Create Template" });
}

const FUNCTION_OPERATIONS = Object.freeze([
  { value: "duration_between", label: "Duration between", resultType: "duration", arguments: ["Start", "End"], types: [["date", "datetime"], ["date", "datetime"]] },
  { value: "date_add", label: "Add time to date", resultType: "datetime", arguments: ["Date", "Amount"], types: [["date", "datetime"], ["number"]], unit: true },
  { value: "add", label: "Add", resultType: "number", arguments: ["First number", "Second number"], types: [["number"], ["number"]] },
  { value: "subtract", label: "Subtract", resultType: "number", arguments: ["Starting number", "Number to subtract"], types: [["number"], ["number"]] },
  { value: "multiply", label: "Multiply", resultType: "number", arguments: ["First number", "Second number"], types: [["number"], ["number"]] },
  { value: "divide", label: "Divide", resultType: "number", arguments: ["Dividend", "Divisor"], types: [["number"], ["number"]] },
  { value: "average", label: "Average", resultType: "number", arguments: ["First number", "Second number"], types: [["number"], ["number"]] },
  { value: "min", label: "Minimum", resultType: "number", arguments: ["First number", "Second number"], types: [["number"], ["number"]] },
  { value: "max", label: "Maximum", resultType: "number", arguments: ["First number", "Second number"], types: [["number"], ["number"]] },
  { value: "concat", label: "Combine text", resultType: "text", arguments: ["First value", "Second value"], types: [[], []] },
  { value: "count", label: "Count items", resultType: "number", arguments: ["List"], types: [["linkList", "textList", "numberList"]] },
  { value: "equals", label: "Equals", resultType: "checkbox", arguments: ["First value", "Second value"], types: [[], []] },
  { value: "greater_than", label: "Greater than", resultType: "checkbox", arguments: ["First value", "Second value"], types: [["number", "duration", "date", "datetime"], ["number", "duration", "date", "datetime"]] },
  { value: "less_than", label: "Less than", resultType: "checkbox", arguments: ["First value", "Second value"], types: [["number", "duration", "date", "datetime"], ["number", "duration", "date", "datetime"]] },
]);

function calculatedFieldType(field) {
  if (field?.type === "temporal") return "datetime";
  return field?.type === "function" ? field.resultType : field?.type;
}

function functionCandidateFields(field, attachTemplateId) {
  const exclude = field?.id ?? "";
  let candidates;
  if (attachTemplateId) {
    candidates = effectiveTemplateFields(state, attachTemplateId);
  } else if (field) {
    const usage = fieldUsage(state, field.id);
    const contracts = usage.templates.map((template) => new Set(effectiveTemplateFields(state, template.id).map((entry) => entry.id)));
    candidates = contracts.length
      ? state.fields.filter((candidate) => contracts.every((contract) => contract.has(candidate.id)))
      : state.fields;
  } else {
    candidates = state.fields;
  }
  return candidates.filter((candidate) => candidate.id !== exclude).map((candidate) => ({
    value: candidate.id,
    label: candidate.name,
    detail: candidate.type === "function" ? `Function · ${fieldTypeLabel(candidate.resultType)}` : fieldTypeLabel(candidate.type),
    calculationType: calculatedFieldType(candidate),
  }));
}

function simpleFormulaState(field) {
  const expression = field?.formula?.expression;
  if (!expression || expression.kind !== "call") return { operation: "duration_between", arguments: [] };
  const operation = FUNCTION_OPERATIONS.find((entry) => entry.value === expression.name);
  const fieldArguments = Array.isArray(expression.args) ? expression.args.filter((argument) => argument?.kind === "field").map((argument) => argument.fieldId) : [];
  const unit = operation?.unit && Array.isArray(expression.args)
    ? expression.args.find((argument) => argument?.kind === "literal" && typeof argument.value === "string")?.value
    : "days";
  return {
    operation: operation?.value ?? "duration_between",
    arguments: fieldArguments,
    unit,
  };
}

function functionFormulaMarkup(field = null, attachTemplateId = "", selection = null) {
  const saved = selection ?? simpleFormulaState(field);
  const operation = FUNCTION_OPERATIONS.find((entry) => entry.value === saved.operation) ?? FUNCTION_OPERATIONS[0];
  const candidates = functionCandidateFields(field, attachTemplateId);
  const argumentFields = operation.arguments.map((label, index) => {
    const allowed = operation.types[index] ?? [];
    const items = candidates.filter((candidate) => !allowed.length || allowed.includes(candidate.calculationType));
    return formField(label, searchablePicker({
      name: `formulaArg${index}`,
      items,
      selected: saved.arguments[index] ?? "",
      blankLabel: items.length ? "Choose a Field" : "No compatible Fields",
      required: true,
      searchLabel: `Search ${label} Fields`,
    }), items.length ? "Choose a Field from the same Instance contract." : "Create or add a compatible Field to this Template first.");
  }).join("");
  const formulaArguments = saved.arguments.map((fieldId) => ({ kind: "field", fieldId })).filter((argument) => argument.fieldId);
  if (operation.unit) formulaArguments.push({ kind: "literal", value: saved.unit ?? "days" });
  const unitControl = operation.unit ? formField("Unit", searchablePicker({
    name: "formulaUnit",
    items: ["milliseconds", "seconds", "minutes", "hours", "days", "weeks"].map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) })),
    selected: saved.unit ?? "days",
    blankLabel: null,
    required: true,
    searchLabel: "Search time units",
  }), "The selected unit is applied to the Amount Field.") : "";
  const formula = {
    version: 1,
    expression: { kind: "call", name: operation.value, args: formulaArguments },
  };
  const summary = formatFormula(formula, state.fields);
  return `<section class="function-builder" data-function-builder>
    <div class="function-builder-heading"><div><h3>Calculation</h3><p>Build a read-only value from Fields in the same Instance.</p></div><span class="calculated-badge">Calculated</span></div>
    ${formField("Operation", searchablePicker({ name: "formulaOperation", items: FUNCTION_OPERATIONS, selected: operation.value, blankLabel: null, required: true, dataAttributes: "data-function-operation", searchLabel: "Search calculations" }))}
    <div class="form-grid function-arguments">${argumentFields}${unitControl}</div>
    <input type="hidden" name="resultType" value="${escapeAttr(operation.resultType)}">
    <div class="function-result-preview"><span>Result</span><strong>${escapeHtml(fieldTypeLabel(operation.resultType))}</strong>${summary ? `<code>${escapeHtml(summary)}</code>` : ""}</div>
  </section>`;
}

function updateFunctionFormulaControl(form, fieldType, selection = null) {
  const wrapper = form.querySelector("[data-function-formula-field]");
  if (!wrapper) return;
  const isFunction = fieldType === "function";
  wrapper.hidden = !isFunction;
  if (!isFunction) {
    wrapper.innerHTML = "";
    return;
  }
  const field = state.fields.find((entry) => entry.id === form.dataset.id) ?? null;
  wrapper.innerHTML = functionFormulaMarkup(field, form.dataset.attachTemplateId ?? "", selection);
}

function derivedFieldExplanationMarkup(fieldType) {
  if (fieldType === "temporal") return `<section class="derived-field-explanation temporal"><span class="derived-field-icon" aria-hidden="true">◷</span><div><strong>One authoritative temporal value</strong><p>Clade derives and reuses the Year, Quarter, Month, and Date structure supported by this value’s precision. No duplicate Fields are created.</p></div></section>`;
  if (fieldType === "location") return `<section class="derived-field-explanation location"><span class="derived-field-icon" aria-hidden="true">⌖</span><div><strong>One authoritative location</strong><p>Enter as much precision as you know. Clade derives canonical Country, State / Province, City, and Address structure without requiring a mapping provider.</p></div></section>`;
  return "";
}

function updateDerivedFieldExplanation(form, fieldType) {
  const wrapper = form.querySelector("[data-derived-field-explanation]");
  if (wrapper) wrapper.innerHTML = derivedFieldExplanationMarkup(fieldType);
}

function openFieldForm(field = null, attachTemplateId = "") {
  if (attachTemplateId && isIntrinsicTemplate(state.templates.find((entry) => entry.id === attachTemplateId))) {
    toast("Intrinsic Templates do not accept manually defined Fields.", "warning");
    return;
  }
  const editing = Boolean(field);
  const linkType = ["link", "linkList"].includes(field?.type);
  const functionType = field?.type === "function";
  showModal(`${modalHeader(editing ? "Edit Field" : "Create Field", editing ? "One canonical edit will appear everywhere this Field is used." : "Define one reusable property for the Registry.")}
    <form class="modal-form" data-form="field" data-id="${escapeAttr(field?.id ?? "")}" data-attach-template-id="${escapeAttr(attachTemplateId)}">
      ${formField("Name", `<input name="name" value="${escapeAttr(field?.name ?? "")}" required autocomplete="off" autofocus>`, "Names remain globally synchronized by stable Field ID.")}
      <div class="form-grid">${formField("Field type", searchablePicker({ name: "fieldType", items: FIELD_TYPES, selected: field?.type ?? "text", blankLabel: null, required: true, dataAttributes: "data-field-type", searchLabel: "Search Field Types" }))}${formField("Role", searchablePicker({ name: "role", items: FIELD_ROLES, selected: field?.role ?? "ordinary", blankLabel: null, required: true, searchLabel: "Search Field Roles" }))}</div>
      <div data-derived-field-explanation>${derivedFieldExplanationMarkup(field?.type)}</div>
      <div data-link-target-field ${linkType ? "" : "hidden"}>${formField("Allowed target Template", searchablePicker({ name: "allowedTargetTemplateId", items: templatePickerItems(), selected: field?.allowedTargetTemplateId ?? "", blankLabel: "Choose a target Template", required: linkType, dataAttributes: "data-allowed-target-template", searchLabel: "Search Templates" }), "Only Instances governed by this Template or one of its descendants can be selected as values.")}</div>
      <div data-function-formula-field ${functionType ? "" : "hidden"}>${functionType ? functionFormulaMarkup(field, attachTemplateId) : ""}</div>
      ${formField("Definition", `<textarea name="definition" rows="4" required>${escapeHtml(field?.definition ?? "")}</textarea>`, "The definition governs meaning wherever the Field appears.")}
      <p class="form-note">An Instance is complete when every Field in its contract has a value. A contract with no Fields is already complete.</p>
      <div class="modal-actions"><button class="button" type="button" data-action="close-modal">Cancel</button><button class="button primary" type="submit">Review ${editing ? "changes" : "creation"}</button></div>
    </form>`, { label: editing ? "Edit Field" : "Create Field" });
}

function updateFieldTargetControl(form, fieldType) {
  const wrapper = form.querySelector("[data-link-target-field]");
  const isLink = ["link", "linkList"].includes(fieldType);
  if (wrapper) wrapper.hidden = !isLink;
  if (!wrapper || !isLink) return;
  const currentValue = wrapper.querySelector("[data-picker-value]")?.value ?? "";
  wrapper.innerHTML = formField("Allowed target Template", searchablePicker({
    name: "allowedTargetTemplateId",
    items: templatePickerItems(),
    selected: currentValue,
    blankLabel: "Choose a target Template",
    required: true,
    dataAttributes: "data-allowed-target-template",
    searchLabel: "Search Templates",
  }), "Only Instances governed by this Template or one of its descendants can be selected as values.");
}

function analysisFields(sourceTemplateId) {
  if (!sourceTemplateId) return [];
  return effectiveTemplateFields(state, sourceTemplateId).map((field) => ({
    value: field.id,
    label: field.name,
    detail: field.type === "function" ? `Function · ${resultTypeLabel(field.resultType)}` : fieldTypeLabel(field.type),
    calculationType: calculatedFieldType(field),
  }));
}

function analysisFormSelection(analysis = null) {
  const definition = normalizeAnalysisDefinition(analysis?.definition ?? {});
  const measure = definition.measures[0];
  return {
    groupMode: definition.groupBy?.kind ?? "none",
    groupFieldId: definition.groupBy?.fieldId ?? "",
    measureOperation: measure?.operation ?? "count",
    measureFieldId: measure?.fieldId ?? "",
    chartType: definition.visualization.type ?? "auto",
  };
}

function analysisFormSelectionFromForm(form) {
  const data = new FormData(form);
  return {
    groupMode: String(data.get("groupMode") ?? "none"),
    groupFieldId: String(data.get("groupFieldId") ?? ""),
    measureOperation: String(data.get("measureOperation") ?? "count"),
    measureFieldId: String(data.get("measureFieldId") ?? ""),
    chartType: String(data.get("chartType") ?? "auto"),
  };
}

function analysisDefinitionMarkup(sourceTemplateId, selection) {
  const fields = analysisFields(sourceTemplateId);
  const operation = ANALYSIS_MEASURE_OPERATIONS.find((entry) => entry.value === selection.measureOperation) ?? ANALYSIS_MEASURE_OPERATIONS[0];
  const allowedMeasureTypes = ["sum", "average"].includes(operation.value) ? ["number", "duration"]
    : ["earliest", "latest"].includes(operation.value) ? ["date", "datetime"]
      : ["min", "max"].includes(operation.value) ? ["number", "duration", "date", "datetime"]
        : [];
  const measureFields = fields.filter((field) => !allowedMeasureTypes.length || allowedMeasureTypes.includes(field.calculationType));
  const needsMeasureField = operation.value !== "count";
  return `<section class="analysis-builder" data-analysis-builder>
    <div class="analysis-builder-section"><div><h3>Group Instances</h3><p>Create one row and chart point per group.</p></div>${formField("Group by", searchablePicker({ name: "groupMode", items: [{ value: "none", label: "No grouping" }, { value: "template", label: "Exact Template" }, { value: "field", label: "A Field value" }], selected: selection.groupMode, blankLabel: null, required: true, dataAttributes: "data-analysis-group-mode", searchLabel: "Search grouping choices" }))}</div>
    <div data-analysis-group-field ${selection.groupMode === "field" ? "" : "hidden"}>${selection.groupMode === "field" ? formField("Grouping Field", searchablePicker({ name: "groupFieldId", items: fields, selected: selection.groupFieldId, blankLabel: fields.length ? "Choose a Field" : "No Fields available", required: true, searchLabel: "Search Fields" }), "Each distinct value becomes a group. Blank values remain visible as their own group.") : ""}</div>
    <div class="analysis-builder-section"><div><h3>Calculate</h3><p>Choose the aggregate shown for each group.</p></div><div class="form-grid">${formField("Operation", searchablePicker({ name: "measureOperation", items: ANALYSIS_MEASURE_OPERATIONS, selected: operation.value, blankLabel: null, required: true, dataAttributes: "data-analysis-measure-operation", searchLabel: "Search aggregate operations" }))}<div data-analysis-measure-field ${needsMeasureField ? "" : "hidden"}>${needsMeasureField ? formField("Value Field", searchablePicker({ name: "measureFieldId", items: measureFields, selected: selection.measureFieldId, blankLabel: measureFields.length ? "Choose a Field" : "No compatible Fields", required: true, searchLabel: "Search Fields" }), "This Field supplies the values used by the aggregate.") : ""}</div></div></div>
    <div class="analysis-builder-section"><div><h3>Visualise</h3><p>The exact values always remain available in the table.</p></div>${formField("Chart", searchablePicker({ name: "chartType", items: [{ value: "auto", label: "Choose automatically" }, { value: "bar", label: "Bar chart" }, { value: "line", label: "Line chart" }, { value: "none", label: "Table only" }], selected: selection.chartType, blankLabel: null, required: true, searchLabel: "Search chart types" }))}</div>
  </section>`;
}

function updateAnalysisDefinitionControls(form) {
  const wrapper = form.querySelector("[data-analysis-definition]");
  if (!wrapper) return;
  const sourceTemplateId = String(new FormData(form).get("sourceTemplateId") ?? "");
  wrapper.innerHTML = analysisDefinitionMarkup(sourceTemplateId, analysisFormSelectionFromForm(form));
}

function openAnalysisForm(analysis = null) {
  const templates = userTemplates();
  if (!templates.length) return openTemplateForm();
  const editing = Boolean(analysis);
  const sourceTemplateId = analysis?.sourceTemplateId ?? templates[0]?.id ?? "";
  const selection = analysisFormSelection(analysis);
  showModal(`${modalHeader(editing ? "Edit Analysis" : "Create Analysis", editing ? "Update this saved aggregate view without changing its source records." : "Summarise a Template branch with a guided aggregate and chart.")}
    <form class="modal-form analysis-form" data-form="analysis" data-id="${escapeAttr(analysis?.id ?? "")}">
      ${formField("Name", `<input name="name" value="${escapeAttr(analysis?.name ?? "")}" required autocomplete="off" autofocus>`, "Use a clear name that describes the question this Analysis answers.")}
      ${formField("Description", `<textarea name="description" rows="3" required>${escapeHtml(analysis?.description ?? "")}</textarea>`, "Explain how this result should be interpreted.")}
      ${formField("Source Template", searchablePicker({ name: "sourceTemplateId", items: templatePickerItems({ includeIntrinsic: false }), selected: sourceTemplateId, blankLabel: "Choose a Template", required: true, dataAttributes: "data-analysis-source", searchLabel: "Search Templates" }), "The Analysis includes Instances of this Template and every descendant Template.")}
      <div data-analysis-definition>${analysisDefinitionMarkup(sourceTemplateId, selection)}</div>
      <div class="modal-actions"><button class="button" type="button" data-action="close-modal">Cancel</button><button class="button primary" type="submit">Review ${editing ? "changes" : "creation"}</button></div>
    </form>`, { label: editing ? "Edit Analysis" : "Create Analysis", wide: true });
}

function openMoveFieldIntroductionForm(fieldId, fromTemplateId) {
  const field = state.fields.find((entry) => entry.id === fieldId);
  const fromTemplate = state.templates.find((entry) => entry.id === fromTemplateId);
  if (!field || !fromTemplate) return;
  const destinations = fieldIntroductionDestinations(state, fieldId, fromTemplateId).filter((template) => !isIntrinsicTemplate(template));
  if (!destinations.length) {
    toast("No other Template can receive this introduction without creating a redundant assignment.", "error");
    return;
  }
  showModal(`${modalHeader("Move Field introduction", `Move “${field.name}” from “${fromTemplate.name}”. Existing values will be checked before anything changes.`)}
    <form class="modal-form" data-form="move-field-introduction" data-field-id="${escapeAttr(field.id)}" data-from-template-id="${escapeAttr(fromTemplate.id)}">
      ${formField("Destination Template", searchablePicker({ name: "toTemplateId", items: destinations.map((template) => ({ ...template, detail: template.definition })), selected: "", blankLabel: "Choose a Template", required: true, searchLabel: "Search Templates" }), "Moving upward broadens inheritance. Moving downward or sideways is blocked if any populated value would fall outside the new contract.")}
      <div class="modal-actions"><button class="button" type="button" data-action="close-modal">Cancel</button><button class="button primary" type="submit">Review move</button></div>
    </form>`, { label: "Move Field introduction" });
}

function openInstanceForm(instance = null, templateId = "", inboxFileId = "") {
  const templates = userTemplates();
  if (!templates.length) return openTemplateForm();
  if ((instance && isIntrinsicInstance(instance)) || (templateId && isIntrinsicTemplate(state.templates.find((entry) => entry.id === templateId)))) {
    toast("Intrinsic Instances are created and maintained automatically from authoritative Field values.", "warning");
    return;
  }
  const editing = Boolean(instance);
  const selectedTemplateId = instance?.templateId ?? templateId;
  const selectedRoot = selectedTemplateId ? templateLineage(state, selectedTemplateId)[0] : null;
  const generated = !editing && selectedRoot?.namingConvention === "generated";
  showModal(`${modalHeader(editing ? "Edit Instance" : "Create Instance", editing ? "Rename, reclassify, or update its notes." : "Choose the Template contract this record will follow.")}
    <form class="modal-form" data-form="instance" data-id="${escapeAttr(instance?.id ?? "")}" data-inbox-file-id="${escapeAttr(inboxFileId)}">
      <div data-instance-name-field>${formField("Name", `<input name="name" value="${escapeAttr(instance?.name ?? "")}" ${generated ? "disabled" : "required"} autocomplete="off" autofocus placeholder="${generated ? "Generated when committed" : "Enter a unique name"}">`, generated ? "This Template branch generates names. You can rename the committed Instance later." : "The name can be edited from any Instance link later.")}</div>
      ${formField("Template", searchablePicker({ name: "templateId", items: templates, selected: selectedTemplateId, blankLabel: "Choose a Template", required: true, dataAttributes: "data-instance-template", searchLabel: "Search Templates" }), editing ? "Changing this reclassifies the Instance after impact review." : "Fields are inherited from this Template.")}
      ${formField("Notes", `<textarea name="notes" rows="5">${escapeHtml(instance?.notes ?? "")}</textarea>`, "Narrative context that does not belong in a structured Field.")}
      <div class="modal-actions"><button class="button" type="button" data-action="close-modal">Cancel</button><button class="button primary" type="submit">Review ${editing ? "changes" : "creation"}</button></div>
    </form>`, { label: editing ? "Edit Instance" : "Create Instance" });
}

function openAttachInboxFileForm(fileId) {
  const file = state.inboxFiles.find((entry) => entry.id === fileId && entry.status === "inbox");
  if (!file) return;
  if (!userInstances().length) {
    toast("Create an Instance before assigning this file.", "error");
    return;
  }
  const items = state.instances.filter((instance) => !isIntrinsicInstance(instance)).sort((left, right) => left.name.localeCompare(right.name)).map((instance) => ({
    ...instance,
    detail: state.templates.find((template) => template.id === instance.templateId)?.name ?? "Instance",
  }));
  showModal(`${modalHeader("Attach to Instance", `“${file.originalName}” will become exclusively owned by the selected Instance.`)}<form class="modal-form" data-form="attach-inbox-file" data-file-id="${escapeAttr(file.id)}">${formField("Instance", searchablePicker({ name: "instanceId", items, blankLabel: "Choose an Instance", required: true, searchLabel: "Search Instances" }))}<div class="modal-actions"><button class="button" type="button" data-action="close-modal">Cancel</button><button class="button primary" type="submit">Attach file</button></div></form>`, { label: "Attach Inbox file" });
}

function openChooseInboxFilesForm(instanceId) {
  const instance = state.instances.find((entry) => entry.id === instanceId);
  const files = state.inboxFiles.filter((entry) => entry.status === "inbox").sort(managedFileSort);
  if (!instance || isIntrinsicInstance(instance) || !files.length) return;
  showModal(`${modalHeader("Choose from Inbox", `Selected files will become exclusively owned by “${instance.name}”.`)}<form class="modal-form" data-form="attach-inbox-files" data-instance-id="${escapeAttr(instance.id)}">${formField("Files", searchablePicker({ name: "fileIds", items: files.map((file) => ({ id: file.id, name: file.originalName, detail: `${formatFileSize(file.sizeBytes)} · ${file.mimeType || "File"}` })), selected: [], blankLabel: null, required: true, multiple: true, searchLabel: "Search Inbox files" }))}<div class="modal-actions"><button class="button" type="button" data-action="close-modal">Cancel</button><button class="button primary" type="submit">Attach selected files</button></div></form>`, { label: "Choose Inbox files", wide: true });
}

function openAddFieldForm(templateId) {
  if (isIntrinsicTemplate(state.templates.find((entry) => entry.id === templateId))) {
    toast("Intrinsic Templates do not accept manually assigned Fields.", "warning");
    return;
  }
  const inheritedIds = new Set(effectiveTemplateFields(state, templateId).map((entry) => entry.id));
  const available = state.fields.filter((entry) => !inheritedIds.has(entry.id));
  if (!available.length) {
    openFieldForm(null, templateId);
    return;
  }
  showModal(`${modalHeader("Add Field to Template", "Reuse a canonical Field without duplicating its identity.")}<form class="modal-form" data-form="add-field" data-template-id="${escapeAttr(templateId)}">${formField("Field", searchablePicker({ name: "fieldId", items: available.map((entry) => ({ ...entry, detail: entry.definition })), selected: "", blankLabel: "Choose a Field", required: true, searchLabel: "Search Fields" }), "Inherited Fields are already part of the effective contract.")}<div class="modal-actions"><button class="button" type="button" data-action="close-modal">Cancel</button><button class="button primary" type="submit">Review addition</button></div></form>`, { label: "Add Field" });
}

function updateInstanceNaming(form, templateId) {
  if (form.dataset.id) return;
  const input = form.querySelector('[name="name"]');
  const hint = form.querySelector("[data-instance-name-field] small");
  if (!input) return;
  const root = templateId ? templateLineage(state, templateId)[0] : null;
  const generated = root?.namingConvention === "generated";
  input.disabled = generated;
  input.required = !generated;
  input.placeholder = generated ? "Generated when committed" : "Enter a unique name";
  if (generated) input.value = "";
  if (hint) hint.textContent = generated ? "This Template branch generates names. You can rename the committed Instance later." : "The name can be edited from any Instance link later.";
}

function openValueForm(instanceId, fieldId) {
  const field = state.fields.find((entry) => entry.id === fieldId);
  const value = instanceValue(state, instanceId, fieldId);
  if (!field) return;
  if (isIntrinsicInstance(state.instances.find((entry) => entry.id === instanceId))) {
    toast("Intrinsic Instances are maintained automatically from authoritative Field values.", "warning");
    return;
  }
  if (field.type === "function") {
    toast("Function Fields are calculated automatically from their input Fields.", "warning");
    return;
  }
  let control = "";
  let canSave = true;
  let hint = "Every Field contributes to automatic Instance completion.";
  if (field.type === "checkbox") {
    control = searchablePicker({ name: "value", items: [{ value: "false", label: "No" }, { value: "true", label: "Yes" }], selected: String(Boolean(value)), blankLabel: null, required: true, searchLabel: "Search choices" });
  } else if (field.type === "link") {
    const targetTemplate = state.templates.find((entry) => entry.id === field.allowedTargetTemplateId);
    const targets = eligibleLinkTargets(state, field).map((entry) => ({ ...entry, detail: state.templates.find((template) => template.id === entry.templateId)?.name ?? "Instance" }));
    canSave = Boolean(targetTemplate);
    control = targetTemplate
      ? searchablePicker({ name: "value", items: targets, selected: value ?? "", blankLabel: "No link", searchLabel: `Search ${targetTemplate.name} Instances` })
      : `<div class="unconfigured-link-field"><strong>Choose an allowed target Template first.</strong><p>This migrated Link Field cannot accept new values until its target contract is configured.</p><a class="button" href="${escapeAttr(routeHash("field", field.id))}" data-route>Open Field</a></div>`;
    hint = targetTemplate ? `Only ${targetTemplate.name} Instances and Instances of its descendant Templates are eligible.` : "The Field definition is incomplete.";
  } else if (field.type === "linkList") {
    const targetTemplate = state.templates.find((entry) => entry.id === field.allowedTargetTemplateId);
    const targets = eligibleLinkTargets(state, field).map((entry) => ({ ...entry, detail: state.templates.find((template) => template.id === entry.templateId)?.name ?? "Instance" }));
    canSave = Boolean(targetTemplate);
    control = !targetTemplate
      ? `<div class="unconfigured-link-field"><strong>Choose an allowed target Template first.</strong><p>This migrated List of links Field cannot accept new values until its target contract is configured.</p><a class="button" href="${escapeAttr(routeHash("field", field.id))}" data-route>Open Field</a></div>`
      : targets.length
        ? searchablePicker({ name: "links", items: targets, selected: Array.isArray(value) ? value : [], blankLabel: null, multiple: true, searchLabel: `Search ${targetTemplate.name} Instances` })
        : '<p class="quiet-copy">No eligible Instances exist yet.</p>';
    hint = targetTemplate ? `Only ${targetTemplate.name} Instances and Instances of its descendant Templates are eligible.` : "The Field definition is incomplete.";
  } else if (["textList", "numberList"].includes(field.type)) {
    control = `<textarea name="value" rows="5" placeholder="One item per line">${escapeHtml(Array.isArray(value) ? value.join("\n") : "")}</textarea>`;
  } else if (field.type === "number") {
    control = `<input name="value" type="number" step="any" value="${escapeAttr(value ?? "")}">`;
  } else if (field.type === "date") {
    control = `<input name="value" type="date" value="${escapeAttr(value ?? "")}">`;
  } else if (field.type === "datetime") {
    control = `<input name="value" type="datetime-local" value="${escapeAttr(value ?? "")}">`;
  } else if (field.type === "temporal") {
    const editor = temporalEditorState(value);
    const enabled = (precision) => editor.precision === precision ? " required" : " disabled";
    const yearInput = (name, current, precision) => `<input name="${name}" type="number" min="1" max="9999" step="1" value="${escapeAttr(current)}"${enabled(precision)}>`;
    control = `<section class="temporal-value-editor" data-temporal-editor data-current-precision="${escapeAttr(editor.precision)}">
      ${formField("Precision", searchablePicker({ name: "temporalPrecision", items: TEMPORAL_PRECISIONS, selected: editor.precision, blankLabel: null, required: true, dataAttributes: "data-temporal-precision", searchLabel: "Choose temporal precision" }))}
      <div data-temporal-panel="year" ${editor.precision === "year" ? "" : "hidden"}>${formField("Year", yearInput("temporalYearValue", editor.year, "year"))}</div>
      <div data-temporal-panel="quarter" ${editor.precision === "quarter" ? "" : "hidden"}><div class="form-grid">${formField("Year", yearInput("temporalQuarterYearValue", editor.quarterYear, "quarter"))}${formField("Quarter", searchablePicker({ name: "temporalQuarterValue", items: [1, 2, 3, 4].map((quarter) => ({ value: String(quarter), label: `Q${quarter}` })), selected: editor.quarter, blankLabel: null, required: editor.precision === "quarter", dataAttributes: editor.precision === "quarter" ? "" : "disabled", searchLabel: "Choose a quarter" }))}</div></div>
      <div data-temporal-panel="month" ${editor.precision === "month" ? "" : "hidden"}>${formField("Month", `<input name="temporalMonthValue" type="month" value="${escapeAttr(editor.month)}"${enabled("month")}>`)}</div>
      <div data-temporal-panel="date" ${editor.precision === "date" ? "" : "hidden"}>${formField("Date", `<input name="temporalDateValue" type="date" value="${escapeAttr(editor.date)}"${enabled("date")}>`)}</div>
      <div data-temporal-panel="datetime" ${editor.precision === "datetime" ? "" : "hidden"}>${formField("Date and time", `<input name="temporalDateTimeValue" type="datetime-local" step="any" value="${escapeAttr(editor.dateTime)}"${enabled("datetime")}>`)}${formField("UTC offset", `<input name="temporalOffset" value="${escapeAttr(editor.offset)}" placeholder="Local time, Z, or -06:00" autocomplete="off" data-temporal-optional${editor.precision === "datetime" ? "" : " disabled"}>`, "Optional. Leave blank to store the local time as entered.")}</div>
      <p class="derived-value-note">Clade derives only the Year, Quarter, Month, and Date structure supported by this value.</p>
    </section>`;
    hint = "Choose the precision that matches the fact you know.";
  } else if (field.type === "location") {
    const location = locationEditorState(value);
    const hasPlaceDetails = [location.latitude, location.longitude, location.provider, location.providerId].some(Boolean);
    control = `<section class="location-value-editor"><div class="location-editor-heading"><div><strong>Location details</strong><p>Enter only the precision you know. A street address is optional.</p></div><span class="system-managed-badge">Offline resolution</span></div>${formField("Display label", `<input name="locationLabel" value="${escapeAttr(location.label)}" autocomplete="street-address" placeholder="e.g. Downtown Salt Lake City">`, "A natural label for this place. Clade will create one from the structured details if left blank.")}<div class="form-grid">${formField("Street address", `<input name="locationAddressLine" value="${escapeAttr(location.addressLine)}" autocomplete="address-line1" placeholder="Optional">`)}${formField("City", `<input name="locationCity" value="${escapeAttr(location.city)}" autocomplete="address-level2" placeholder="Optional">`)}</div><div class="form-grid">${formField("State / Province", `<input name="locationRegion" value="${escapeAttr(location.region)}" autocomplete="address-level1" placeholder="Optional">`)}${formField("Postal code", `<input name="locationPostalCode" value="${escapeAttr(location.postalCode)}" autocomplete="postal-code" placeholder="Optional">`)}</div><div class="form-grid">${formField("Country", `<input name="locationCountry" value="${escapeAttr(location.country)}" autocomplete="country-name" placeholder="Optional">`)}${formField("Country code", `<input name="locationCountryCode" value="${escapeAttr(location.countryCode)}" autocomplete="country" maxlength="3" placeholder="e.g. US">`)}</div>
      <details class="location-place-details"${hasPlaceDetails ? " open" : ""}><summary>Coordinates and place identity</summary><div class="form-grid">${formField("Latitude", `<input name="locationLatitude" type="number" step="any" min="-90" max="90" value="${escapeAttr(location.latitude)}" placeholder="Optional">`)}${formField("Longitude", `<input name="locationLongitude" type="number" step="any" min="-180" max="180" value="${escapeAttr(location.longitude)}" placeholder="Optional">`)}</div><div class="form-grid">${formField("Place provider", `<input name="locationProvider" value="${escapeAttr(location.provider)}" placeholder="Optional">`)}${formField("Provider place ID", `<input name="locationProviderId" value="${escapeAttr(location.providerId)}" placeholder="Optional">`)}</div><p class="derived-value-note">Supply latitude and longitude together. Keep an existing place identity only while these details describe the same place.</p></details>
      <p class="derived-value-note">Clade resolves geographic structure from the details you enter without an online lookup.</p></section>`;
    hint = "Supports countries, regions, cities, and precise addresses without forcing unavailable detail.";
  } else {
    control = `<textarea name="value" rows="4">${escapeHtml(value ?? "")}</textarea>`;
  }
  showModal(`${modalHeader(`Edit ${field.name}`, field.definition)}<form class="modal-form" data-form="value" data-instance-id="${escapeAttr(instanceId)}" data-field-id="${escapeAttr(fieldId)}">${formField(fieldTypeLabel(field.type), control, hint)}<div class="modal-actions"><button class="button" type="button" data-action="close-modal">Cancel</button>${!isBlank(value) ? '<button class="button danger" type="button" data-action="clear-value">Clear</button>' : ""}${canSave ? '<button class="button primary" type="submit">Save value</button>' : ""}</div></form>`, { label: `Edit ${field.name}` });
}

function temporalFormEntries(form) {
  const input = (name) => form.querySelector(`[name="${name}"]`)?.value ?? "";
  return { precision: input("temporalPrecision"), year: input("temporalYearValue"), quarterYear: input("temporalQuarterYearValue"), quarter: input("temporalQuarterValue"), month: input("temporalMonthValue"), date: input("temporalDateValue"), dateTime: input("temporalDateTimeValue"), offset: input("temporalOffset") };
}

function updateTemporalPrecisionControl(form, precision) {
  const editor = form.querySelector("[data-temporal-editor]");
  if (!editor) return;
  const priorPrecision = editor.dataset.currentPrecision;
  const prior = { ...temporalFormEntries(form), precision: priorPrecision };
  let derived;
  try { derived = temporalEditorState(temporalValueFromEditor(null, prior)); } catch { derived = null; }
  if (derived) {
    const names = { year: "temporalYearValue", quarterYear: "temporalQuarterYearValue", quarter: "temporalQuarterValue", month: "temporalMonthValue", date: "temporalDateValue" };
    for (const [key, name] of Object.entries(names)) {
      const input = form.querySelector(`[name="${name}"]`);
      if (input && derived[key]) input.value = derived[key];
    }
    const dateTime = form.querySelector('[name="temporalDateTimeValue"]');
    if (dateTime && derived.date) dateTime.value = `${derived.date}T${dateTime.value.split("T")[1] || "00:00"}`;
  }
  for (const panel of form.querySelectorAll("[data-temporal-panel]")) {
    const active = panel.dataset.temporalPanel === precision;
    panel.hidden = !active;
    for (const picker of panel.querySelectorAll("[data-searchable-picker]")) {
      picker.dataset.required = String(active);
      const selected = picker.querySelector("[data-picker-value]")?.value;
      for (const option of picker.querySelectorAll("[data-picker-option]")) option.setAttribute("aria-selected", String(option.dataset.value === selected));
      updatePickerPresentation(picker);
    }
    for (const input of panel.querySelectorAll("input")) {
      input.disabled = !active;
      input.required = active && Boolean(input.name) && input.type !== "hidden" && !input.hasAttribute("data-temporal-optional");
    }
  }
  editor.dataset.currentPrecision = precision;
}

function openSearch() {
  if (!modalLayer.hidden && !modalLayer.querySelector("#search-query")) {
    toast("Finish or close the current dialog before opening search.", "warning");
    return;
  }
  showModal(`${modalHeader("Find anything", "Templates, Fields, and Instances share one navigable search.")}<div class="search-dialog"><label class="search-input"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="4.75"/><path d="m12 12 4 4"/></svg><span class="visually-hidden">Search Templates, Fields, and Instances</span><input id="search-query" autocomplete="off" placeholder="Type a name or definition…" autofocus></label><div id="search-results" class="search-results"><p class="quiet-copy" role="status" aria-live="polite">Begin typing to search this workspace.</p><div role="list" aria-label="Search results"></div></div></div>`, { label: "Search workspace", wide: true });
}

function renderSearchResults(query) {
  const container = document.querySelector("#search-results");
  if (!container) return;
  const results = searchWorkspace(state, query);
  const list = results.map((entry) => `<div class="search-result" role="listitem"><span class="search-result-kind">${escapeHtml(entry.kind)}</span><span>${semanticName(entry.kind, entry)}<small>${entry.definition ? escapeHtml(entry.definition) : "Open this record"}</small></span><span class="search-result-arrow" aria-hidden="true"></span></div>`).join("");
  const status = !query.trim() ? "Begin typing to search this workspace." : results.length ? `${collectionLabel(results.length, "result")}.` : "No matching objects.";
  container.innerHTML = `<p class="${results.length ? "visually-hidden" : "quiet-copy"}" role="status" aria-live="polite">${escapeHtml(status)}</p><div role="list" aria-label="Search results">${list}</div>`;
}

function inlineRename(link) {
  if (!link) return;
  if (link.closest(".inline-name-editor")) return;
  const kind = link.dataset.inlineRename;
  const id = link.dataset.id;
  const object = kind === "workspace" ? state.workspace : objectByKind(state, kind, id);
  if (!object) return;
  const form = document.createElement("form");
  form.className = "inline-name-editor";
  form.dataset.kind = kind;
  form.dataset.id = id;
  form.innerHTML = `<input name="name" aria-label="Rename ${escapeAttr(object.name)} everywhere" value="${escapeAttr(object.name)}" title="The new name saves when focus leaves this field.">`;
  link.replaceWith(form);
  const input = form.querySelector("input");
  input.focus(); input.select();
}

function renameOperation(kind, id, name) {
  if (kind === "workspace") return { kind: "renameWorkspace", name };
  if (kind === "template") return { kind: "updateTemplate", templateId: id, name };
  if (kind === "field") return { kind: "updateField", fieldId: id, name };
  if (kind === "instance") return { kind: "updateInstance", instanceId: id, name };
  if (kind === "analysis") return { kind: "updateAnalysis", analysisId: id, name };
  throw new WorkspaceError("This object cannot be renamed.");
}

function normalisePreview(value, operation) {
  let local = { title: "Apply change", summary: "Review this governed operation.", destructive: operation.kind.startsWith("delete") || operation.kind === "removeTemplateField", impact: { templates: 0, fields: 0, instances: 0, analyses: 0, populatedValues: 0, incomingLinks: 0 } };
  try { local = previewLocalOperation(state, operation); } catch { /* The repository preview supplies authoritative blockers. */ }
  if (!value || typeof value !== "object") return local;
  const impact = value.counts ?? value.impact ?? {};
  return {
    title: value.title ?? local.title,
    summary: value.summary ?? value.description ?? local.summary,
    destructive: Boolean(value.destructive ?? local.destructive),
    allowed: value.allowed !== false,
    warnings: Array.isArray(value.warnings) ? value.warnings : [],
    blockers: Array.isArray(value.blockers) ? value.blockers : [],
    affected: Array.isArray(value.affected) ? value.affected : [],
    impact: {
      templates: Number(impact.templates ?? impact.templateCount ?? local.impact.templates ?? 0),
      fields: Number(impact.fields ?? impact.fieldCount ?? local.impact.fields ?? 0),
      instances: Number(impact.instances ?? impact.instanceCount ?? local.impact.instances ?? 0),
      analyses: Number(impact.analyses ?? impact.analysisCount ?? local.impact.analyses ?? 0),
      populatedValues: Number(impact.values ?? impact.populatedValues ?? impact.valueCount ?? local.impact.populatedValues ?? 0),
      incomingLinks: Number(impact.incomingLinks ?? impact.incomingLinkCount ?? local.impact.incomingLinks ?? 0),
    },
    operation,
  };
}

async function reviewOperation(operation, options = {}) {
  if (busy) return;
  setBusy(true, "Reviewing change");
  try {
    let raw;
    if (runtime.desktop) raw = await previewWorkspaceOperation(operation);
    else {
      try { raw = { ...previewLocalOperation(state, operation), allowed: true }; }
      catch (error) { raw = { allowed: false, blockers: [error.message ?? String(error)], summary: "This operation cannot be applied.", destructive: operation.kind.startsWith("delete"), counts: {} }; }
    }
    const preview = normalisePreview(raw, operation);
    pendingCommit = preview.allowed ? { operation, options } : null;
    showModal(`${modalHeader(preview.title, preview.summary)}<div class="impact-review"><div class="impact-grid"><div><strong>${preview.impact.templates}</strong><span>Templates</span></div><div><strong>${preview.impact.fields}</strong><span>Fields</span></div><div><strong>${preview.impact.instances}</strong><span>Instances</span></div><div><strong>${preview.impact.analyses}</strong><span>Analyses</span></div><div><strong>${preview.impact.populatedValues}</strong><span>Values</span></div><div><strong>${preview.impact.incomingLinks}</strong><span>Incoming links</span></div></div>${preview.affected.length ? `<div class="affected-list"><span>Affected objects</span>${preview.affected.map((entry) => { const kind = String(entry.kind ?? entry.objectKind ?? "").toLowerCase(); const object = objectByKind(state, kind, entry.id); return object ? semanticName(kind, object) : `<span class="affected-chip">${escapeHtml(entry.name ?? entry.id ?? "Object")}</span>`; }).join("")}</div>` : ""}${preview.warnings.length ? `<div class="warning-list">${preview.warnings.map((warning) => `<p>! ${escapeHtml(typeof warning === "string" ? warning : warning.message ?? JSON.stringify(warning))}</p>`).join("")}</div>` : ""}${preview.blockers.length ? `<div class="blocker-list"><strong>This change is blocked</strong>${preview.blockers.map((blocker) => `<p>${escapeHtml(typeof blocker === "string" ? blocker : blocker.message ?? JSON.stringify(blocker))}</p>`).join("")}</div>` : ""}<p class="transaction-note">${preview.allowed ? `The change will commit atomically at workspace revision ${state.workspace.revision}. If any validation fails, nothing is written.` : "Nothing can be committed until every blocker is resolved."}</p></div><div class="modal-actions"><button class="button" type="button" data-action="close-modal">${preview.allowed ? "Cancel" : "Close"}</button>${preview.allowed ? `<button class="button ${preview.destructive ? "danger" : "primary"}" type="button" data-action="commit-operation">${preview.destructive ? "Confirm change" : "Apply change"}</button>` : ""}</div>`, { label: preview.title });
  } catch (error) {
    toast(error.message ?? String(error), "error");
  } finally {
    setBusy(false);
  }
}

async function commitOperation(operation, options = {}) {
  if (busy) return;
  setBusy(true, "Saving change");
  try {
    const result = runtime.desktop ? await commitWorkspaceOperation(operation, state.workspace.revision) : applyLocalOperation(state, operation);
    state = normalizeWorkspaceState(result);
    if (operation.kind === "deleteTemplate") expandedTemplates.delete(operation.templateId);
    if (runtime.desktop) workspaceCatalog = normalizedWorkspaceCatalog(await listWorkspaces());
    runtime.persistent = runtime.desktop;
    closeModal({ restoreFocus: false });
    render();
    toast(options.success ?? "Change committed.");
    if (typeof options.after === "function") await options.after(state);
  } catch (error) {
    toast(error.message ?? String(error), "error");
    if (/revision|conflict|changed/i.test(error.message ?? "") && runtime.desktop) await refreshFromRepository();
    else if (options.renderOnError) render();
  } finally {
    setBusy(false);
  }
}

function directFieldRows(list) {
  return [...list.querySelectorAll(":scope > [data-contract-row][data-direct-index]")];
}

function refreshContractOrderNumbers(list) {
  [...list.querySelectorAll(":scope > [data-contract-row]")].forEach((row, index) => {
    const number = row.querySelector(".order-number");
    if (number) number.textContent = String(index + 1);
  });
  directFieldRows(list).forEach((row, index) => {
    row.dataset.directIndex = String(index);
    const handle = row.querySelector("[data-field-drag-handle]");
    if (handle) handle.dataset.directIndex = String(index);
  });
}

function fieldDragHandle(fieldId, templateId) {
  return [...document.querySelectorAll("[data-field-drag-handle]")]
    .find((handle) => handle.dataset.fieldId === fieldId && handle.dataset.templateId === templateId);
}

async function saveTemplateFieldOrder(templateId, fieldId, position, { restoreFocus = false } = {}) {
  return commitOperation({ kind: "reorderTemplateField", templateId, fieldId, position }, {
    success: "Field order saved.",
    closeDialog: false,
    renderOnError: true,
    after: restoreFocus ? () => fieldDragHandle(fieldId, templateId)?.focus() : undefined,
  });
}

function beginTemplateFieldDrag(event) {
  const handle = event.target.closest?.("[data-field-drag-handle]");
  if (!handle || busy || event.button !== 0 || event.isPrimary === false) return;
  const row = handle.closest("[data-contract-row]");
  const list = handle.closest("[data-template-field-list]");
  if (!row || !list) return;
  event.preventDefault();
  handle.focus({ preventScroll: true });
  handle.setPointerCapture?.(event.pointerId);
  templateFieldDrag = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    startPosition: directFieldRows(list).indexOf(row),
    fieldId: handle.dataset.fieldId,
    templateId: handle.dataset.templateId,
    handle,
    row,
    list,
    moved: false,
  };
  handle.setAttribute("aria-grabbed", "true");
  row.classList.add("is-dragging");
  list.classList.add("field-drag-active");
  document.body.classList.add("reordering-template-fields");
}

function moveTemplateFieldDrag(event) {
  const drag = templateFieldDrag;
  if (!drag || drag.pointerId !== event.pointerId) return;
  if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 4) return;
  event.preventDefault();
  drag.moved = true;
  const siblings = directFieldRows(drag.list).filter((row) => row !== drag.row);
  const before = siblings.find((row) => {
    const bounds = row.getBoundingClientRect();
    return event.clientY < bounds.top + bounds.height / 2;
  });
  if (before) drag.list.insertBefore(drag.row, before);
  else drag.list.append(drag.row);
  refreshContractOrderNumbers(drag.list);
}

function endTemplateFieldDrag(event, { cancelled = false } = {}) {
  const drag = templateFieldDrag;
  if (!drag || (event?.pointerId !== undefined && drag.pointerId !== event.pointerId)) return;
  templateFieldDrag = null;
  try { drag.handle.releasePointerCapture?.(drag.pointerId); } catch { /* Pointer cancellation may release capture first. */ }
  drag.handle.removeAttribute("aria-grabbed");
  drag.row.classList.remove("is-dragging");
  drag.list.classList.remove("field-drag-active");
  document.body.classList.remove("reordering-template-fields");
  const position = directFieldRows(drag.list).indexOf(drag.row);
  if (cancelled || !drag.moved || position < 0 || position === drag.startPosition) {
    if (cancelled && drag.moved) render();
    return;
  }
  saveTemplateFieldOrder(drag.templateId, drag.fieldId, position);
}

function handleTemplateFieldReorderKeydown(event) {
  const handle = event.target.closest?.("[data-field-drag-handle]");
  if (!handle || busy || !["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return false;
  const list = handle.closest("[data-template-field-list]");
  const rows = list ? directFieldRows(list) : [];
  const row = handle.closest("[data-contract-row]");
  const current = rows.indexOf(row);
  if (current < 0) return false;
  const position = event.key === "Home" ? 0 : event.key === "End" ? rows.length - 1 : event.key === "ArrowUp" ? Math.max(0, current - 1) : Math.min(rows.length - 1, current + 1);
  event.preventDefault();
  if (position !== current) saveTemplateFieldOrder(handle.dataset.templateId, handle.dataset.fieldId, position, { restoreFocus: true });
  return true;
}

async function refreshFromRepository() {
  if (!runtime.desktop) return;
  state = normalizeWorkspaceState(await loadWorkspace());
  workspaceCatalog = normalizedWorkspaceCatalog(await listWorkspaces());
  render();
}

async function applyAttachmentChange(change, success, { closeDialog = false } = {}) {
  if (busy) return;
  if (!runtime.desktop) {
    toast("Managed attachments are available in the installed desktop application.", "error");
    return;
  }
  setBusy(true, "Updating attachment");
  const before = state;
  try {
    const result = normalizeWorkspaceState(await change(before.workspace.revision));
    state = result;
    if (closeDialog) closeModal({ restoreFocus: false });
    render();
    const message = typeof success === "function" ? success(before, result) : success;
    if (message) toast(message);
  } catch (error) {
    toast(error.message ?? String(error), "error");
    if (/revision|conflict|changed/i.test(error.message ?? "")) await refreshFromRepository();
  } finally {
    setBusy(false);
  }
}

async function applyInboxChange(change, success, { closeDialog = false } = {}) {
  if (busy) return;
  if (!runtime.desktop) {
    toast("The Files Inbox is available in the installed desktop application.", "error");
    return;
  }
  setBusy(true, "Updating Files Inbox");
  const before = state;
  try {
    state = normalizeWorkspaceState(await change(before.workspace.id, before.workspace.revision));
    if (closeDialog) closeModal({ restoreFocus: false });
    render();
    const message = typeof success === "function" ? success(before, state) : success;
    if (message) toast(message);
  } catch (error) {
    toast(error.message ?? String(error), "error");
    if (/revision|conflict|workspace|changed/i.test(error.message ?? "")) await refreshFromRepository();
  } finally {
    setBusy(false);
  }
}

async function attachInboxFilesToInstance(fileIds, instanceId, { closeDialog = true } = {}) {
  if (!runtime.desktop || busy) return;
  setBusy(true, "Attaching files");
  try {
    state = normalizeWorkspaceState(await attachInboxFiles(fileIds, instanceId, state.workspace.id, state.workspace.revision));
    if (closeDialog) closeModal({ restoreFocus: false });
    render();
    toast(`${fileIds.length} ${fileIds.length === 1 ? "file" : "files"} attached.`);
  } catch (error) {
    toast(error.message ?? String(error), "error");
    if (/revision|conflict|workspace|changed/i.test(error.message ?? "")) await refreshFromRepository();
  } finally {
    setBusy(false);
  }
}

function reviewPermanentAttachmentDelete(attachmentId) {
  const attachment = state.attachments.find((entry) => entry.id === attachmentId && entry.status === "archived");
  if (!attachment) return;
  showModal(`${modalHeader("Delete attachment permanently", "This is the only attachment operation that cannot be undone.")}<div class="permanent-delete-review"><h3>${escapeHtml(attachment.originalName)}</h3><p>The managed copy will be removed from this workspace. The application cannot restore it afterward.</p><dl><div><dt>Size</dt><dd>${formatFileSize(attachment.sizeBytes)}</dd></div><div><dt>Checksum</dt><dd><code>${escapeHtml(attachment.checksumSha256 || "Not recorded")}</code></dd></div></dl></div><div class="modal-actions"><button class="button" type="button" data-action="close-modal">Cancel</button>${button("Delete permanently", "confirm-permanent-attachment-delete", { id: attachment.id, danger: true })}</div>`, { label: "Delete attachment permanently" });
}

function reviewPermanentInboxDelete(fileId) {
  const file = state.inboxFiles.find((entry) => entry.id === fileId && entry.status === "archived");
  if (!file) return;
  showModal(`${modalHeader("Delete file permanently", "This is the only Inbox operation that cannot be undone.")}<div class="permanent-delete-review"><h3>${escapeHtml(file.originalName)}</h3><p>The managed copy will be removed from this workspace. The original file outside Clade is never changed.</p><dl><div><dt>Size</dt><dd>${formatFileSize(file.sizeBytes)}</dd></div><div><dt>Checksum</dt><dd><code>${escapeHtml(file.checksumSha256 || "Not recorded")}</code></dd></div></dl></div><div class="modal-actions"><button class="button" type="button" data-action="close-modal">Cancel</button>${button("Delete permanently", "confirm-permanent-inbox-delete", { id: file.id, danger: true })}</div>`, { label: "Delete staged file permanently" });
}

async function submitInlineRename(form) {
  if (form.dataset.submitting === "true") return;
  const value = new FormData(form).get("name")?.trim();
  const kind = form.dataset.kind;
  const id = form.dataset.id;
  const current = kind === "workspace" ? state.workspace : objectByKind(state, kind, id);
  if (!value || value === current?.name) return render();
  form.dataset.submitting = "true";
  try {
    await commitOperation(renameOperation(kind, id, value), { success: `Renamed to “${value}” everywhere.` });
  } finally {
    if (form.isConnected) delete form.dataset.submitting;
  }
}

function operationFromForm(form) {
  const data = new FormData(form);
  if (form.dataset.form === "template") {
    const existing = form.dataset.id;
    const parentTemplateId = String(data.get("parentTemplateId") ?? "");
    if (parentTemplateId && isIntrinsicTemplate(state.templates.find((entry) => entry.id === parentTemplateId))) throw new WorkspaceError("Intrinsic Templates cannot be used as parents of user-defined Templates.");
    return {
      kind: existing ? "updateTemplate" : "createTemplate",
      ...(existing ? { templateId: existing } : {}),
      name: String(data.get("name") ?? "").trim(),
      definition: String(data.get("definition") ?? "").trim(),
      ...(existing || parentTemplateId ? { parentTemplateId } : {}),
      ...(!parentTemplateId ? { namingConvention: String(data.get("namingConvention") ?? "unique") } : {}),
    };
  }
  if (form.dataset.form === "field") {
    const existing = form.dataset.id;
    const attachTemplateId = form.dataset.attachTemplateId;
    const fieldType = String(data.get("fieldType") ?? "text");
    const linkType = ["link", "linkList"].includes(fieldType);
    if (fieldType === "function") {
      const operationName = String(data.get("formulaOperation") ?? "");
      const formulaOperation = FUNCTION_OPERATIONS.find((entry) => entry.value === operationName);
      if (!formulaOperation) throw new WorkspaceError("Choose a calculation for this Function Field.");
      const args = formulaOperation.arguments.map((_label, index) => String(data.get(`formulaArg${index}`) ?? "")).filter(Boolean);
      if (args.length !== formulaOperation.arguments.length) throw new WorkspaceError("Choose every Field required by this calculation.");
      const formulaArgs = args.map((fieldId) => ({ kind: "field", fieldId }));
      if (formulaOperation.unit) formulaArgs.push({ kind: "literal", value: String(data.get("formulaUnit") ?? "days") });
      return {
        kind: existing ? "updateFunctionField" : "createFunctionField",
        ...(existing ? { fieldId: existing } : {}),
        name: String(data.get("name") ?? "").trim(),
        resultType: String(data.get("resultType") ?? formulaOperation.resultType),
        formula: { version: 1, expression: { kind: "call", name: formulaOperation.value, args: formulaArgs } },
        role: String(data.get("role") ?? "ordinary"),
        definition: String(data.get("definition") ?? "").trim(),
        required: true,
        ...(!existing && attachTemplateId ? { templateId: attachTemplateId } : {}),
      };
    }
    return {
      kind: existing ? "updateField" : "createField",
      ...(existing ? { fieldId: existing } : {}),
      name: String(data.get("name") ?? "").trim(),
      fieldType,
      ...(linkType ? { allowedTargetTemplateId: String(data.get("allowedTargetTemplateId") ?? "") } : existing ? { allowedTargetTemplateId: null } : {}),
      role: String(data.get("role") ?? "ordinary"),
      definition: String(data.get("definition") ?? "").trim(),
      required: true,
      ...(!existing && attachTemplateId ? { templateId: attachTemplateId } : {}),
    };
  }
  if (form.dataset.form === "move-field-introduction") return {
    kind: "moveFieldIntroduction",
    fieldId: form.dataset.fieldId,
    fromTemplateId: form.dataset.fromTemplateId,
    toTemplateId: String(data.get("toTemplateId") ?? ""),
  };
  if (form.dataset.form === "instance") {
    const existing = form.dataset.id;
    const enteredName = String(data.get("name") ?? "").trim();
    const templateId = String(data.get("templateId") ?? "");
    if (isIntrinsicTemplate(state.templates.find((entry) => entry.id === templateId))) throw new WorkspaceError("Intrinsic Instances are created and classified automatically.");
    return {
      kind: existing ? "updateInstance" : "createInstance",
      ...(existing ? { instanceId: existing } : {}),
      ...(enteredName ? { name: enteredName } : {}),
      templateId,
      notes: String(data.get("notes") ?? ""),
    };
  }
  if (form.dataset.form === "analysis") {
    const existing = form.dataset.id;
    const groupMode = String(data.get("groupMode") ?? "none");
    const measureOperation = String(data.get("measureOperation") ?? "count");
    const measureFieldId = String(data.get("measureFieldId") ?? "");
    const measureField = state.fields.find((entry) => entry.id === measureFieldId);
    const measureOperationLabel = ANALYSIS_MEASURE_OPERATIONS.find((entry) => entry.value === measureOperation)?.label ?? "Value";
    const definition = normalizeAnalysisDefinition({
      version: 1,
      filters: [],
      groupBy: groupMode === "template" ? { kind: "template" } : groupMode === "field" ? { kind: "field", fieldId: String(data.get("groupFieldId") ?? "") } : null,
      measures: [{ id: "measure-primary", label: measureField ? `${measureOperationLabel} of ${measureField.name}` : measureOperationLabel, operation: measureOperation, fieldId: measureFieldId }],
      visualization: { type: String(data.get("chartType") ?? "auto"), measureId: "measure-primary" },
    });
    return {
      kind: existing ? "updateAnalysis" : "createAnalysis",
      ...(existing ? { analysisId: existing } : {}),
      name: String(data.get("name") ?? "").trim(),
      description: String(data.get("description") ?? "").trim(),
      sourceTemplateId: String(data.get("sourceTemplateId") ?? ""),
      definition,
    };
  }
  if (form.dataset.form === "add-field") return { kind: "addTemplateField", templateId: form.dataset.templateId, fieldId: String(data.get("fieldId") ?? "") };
  if (form.dataset.form === "value") {
    const field = state.fields.find((entry) => entry.id === form.dataset.fieldId);
    let value = data.get("value");
    if (field.type === "checkbox") value = value === "true";
    else if (field.type === "number") value = value === "" ? null : Number(value);
    else if (field.type === "linkList") value = data.getAll("links");
    else if (field.type === "textList") value = String(value ?? "").split(/\r?\n/).map((entry) => entry.trim()).filter(Boolean);
    else if (field.type === "numberList") value = String(value ?? "").split(/\r?\n/).map((entry) => Number(entry.trim())).filter((entry) => Number.isFinite(entry));
    else if (field.type === "temporal") {
      value = temporalValueFromEditor(instanceValue(state, form.dataset.instanceId, field.id), temporalFormEntries(form));
    } else if (field.type === "location") {
      const entries = Object.fromEntries(LOCATION_EDITOR_KEYS.map((key) => [key, data.get(`location${key[0].toUpperCase()}${key.slice(1)}`)]));
      value = locationValueFromEditor(instanceValue(state, form.dataset.instanceId, field.id), entries);
    }
    return { kind: isBlank(value) ? "clearInstanceValue" : "setInstanceValue", instanceId: form.dataset.instanceId, fieldId: form.dataset.fieldId, ...(isBlank(value) ? {} : { value }) };
  }
  throw new WorkspaceError("Unknown form operation.");
}

async function handleForm(form) {
  if (form.classList.contains("inline-name-editor")) return submitInlineRename(form);
  const missingPicker = [...form.querySelectorAll("[data-searchable-picker][data-required='true']")].find((picker) => ![...picker.querySelectorAll("[data-picker-value]")].some((input) => input.value !== ""));
  if (missingPicker) {
    missingPicker.querySelector("[data-action='toggle-picker']")?.focus();
    throw new WorkspaceError("Choose an option before continuing.");
  }
  if (form.dataset.form === "open-workspace") return openCatalogWorkspace(String(new FormData(form).get("workspaceId") ?? ""));
  if (form.dataset.form === "create-workspace") {
    const name = String(new FormData(form).get("name") ?? "").trim();
    if (!name) throw new WorkspaceError("A workspace name is required.");
    if (!runtime.desktop) throw new WorkspaceError("Multiple persistent workspaces are available in the installed desktop application.");
    return applyWorkspaceLifecycle(() => createWorkspace(name), `Created “${name}” in its portable Workspace Folder.`);
  }
  if (form.dataset.form === "rename-catalog-workspace") {
    const name = String(new FormData(form).get("name") ?? "").trim();
    if (!name) throw new WorkspaceError("A workspace name is required.");
    if (!runtime.desktop) throw new WorkspaceError("Workspace catalogue changes require the installed desktop application.");
    return applyWorkspaceLifecycle(() => renameWorkspace(form.dataset.workspaceId, name, Number(form.dataset.revision)), `Renamed the workspace to “${name}”.`);
  }
  if (form.dataset.form === "attach-inbox-file") {
    const instanceId = String(new FormData(form).get("instanceId") ?? "");
    if (!instanceId) throw new WorkspaceError("Choose an Instance before continuing.");
    return attachInboxFilesToInstance([form.dataset.fileId], instanceId);
  }
  if (form.dataset.form === "attach-inbox-files") {
    const fileIds = new FormData(form).getAll("fileIds").map(String).filter(Boolean);
    if (!fileIds.length) throw new WorkspaceError("Choose at least one Inbox file.");
    return attachInboxFilesToInstance(fileIds, form.dataset.instanceId);
  }
  const operation = operationFromForm(form);
  if (!operation.name && ["createTemplate", "updateTemplate", "createField", "updateField", "createFunctionField", "updateFunctionField", "createAnalysis", "updateAnalysis"].includes(operation.kind)) throw new WorkspaceError("A name is required.");
  if (!operation.name && operation.kind === "createInstance") {
    const root = operation.templateId ? templateLineage(state, operation.templateId)[0] : null;
    if (root?.namingConvention !== "generated") throw new WorkspaceError("A name is required for this Template branch.");
  }
  if (form.dataset.form === "value") {
    await commitOperation(operation, { success: operation.kind === "clearInstanceValue" ? "Value cleared." : "Value saved." });
    return;
  }
  if (form.dataset.form === "move-field-introduction") {
    await reviewOperation(operation, { success: "Field introduction moved without losing values." });
    return;
  }
  const createdName = operation.name;
  const inboxFileId = form.dataset.inboxFileId ?? "";
  const existingInstanceIds = new Set(state.instances.map((entry) => entry.id));
  await reviewOperation(operation, {
    success: createdName ? `${operation.kind.startsWith("create") ? "Created" : "Updated"} “${createdName}”.` : "Instance created with a generated name.",
    after: operation.kind === "createTemplate" ? (nextState) => {
      const object = nextState.templates.find((entry) => entry.name === createdName);
      if (object) window.location.hash = routeHash("template", object.id);
    } : ["createField", "createFunctionField"].includes(operation.kind) && !operation.templateId ? (nextState) => {
      const object = nextState.fields.find((entry) => entry.name === createdName);
      if (object) window.location.hash = routeHash("field", object.id);
    } : operation.kind === "createAnalysis" ? (nextState) => {
      const object = nextState.analyses.find((entry) => entry.name === createdName);
      if (object) window.location.hash = routeHash("analysis", object.id);
    } : operation.kind === "createInstance" ? async (nextState) => {
      const object = nextState.instances.find((entry) => createdName ? entry.name === createdName : !existingInstanceIds.has(entry.id));
      if (!object) return;
      window.location.hash = routeHash("instance", object.id);
      if (inboxFileId && runtime.desktop) {
        state = normalizeWorkspaceState(await attachInboxFiles([inboxFileId], object.id, nextState.workspace.id, nextState.workspace.revision));
        render();
        toast("Inbox file attached to the new Instance.");
      }
    } : null,
  });
}

async function handleAction(target) {
  const action = target.dataset.action;
  const id = target.dataset.id;
  if (action === "retry-bootstrap") { bootstrap(); return; }
  if (action === "toggle-inspector") { toggleInspector({ restoreFocus: true }); return; }
  if (action === "copy-text") {
    try {
      await navigator.clipboard.writeText(target.dataset.copyValue ?? "");
      toast("Copied to the clipboard.");
    } catch {
      toast("Clade could not copy that value.", "error");
    }
    return;
  }
  if (action === "toggle-graph-motion") {
    if (!graphView?.supported) return;
    if (graphView.running) graphView.pause();
    else graphView.resume();
    return;
  }
  if (action === "reset-graph-camera") { graphView?.reset?.(); return; }
  if (action === "focus-graph-node") {
    graphView?.focus?.(target.dataset.kind, id);
    dismissGraphSearch();
    return;
  }
  if (action === "open-existing-workspace-vault") return openExistingWorkspaceVault();
  if (action === "refresh-workspace-vault") {
    if (target.dataset.workspaceManagerRefresh === "true" && !modalLayer.hidden) closeModal({ restoreFocus: false });
    return refreshActiveWorkspaceVault();
  }
  if (action === "review-disconnect-workspace-vault") return reviewDisconnectWorkspaceVault();
  if (action === "confirm-disconnect-workspace-vault") {
    workspaceFilesSetupPrompted.add(state.workspace.id);
    return applyWorkspaceLifecycle(
      () => disconnectWorkspaceVault(state.workspace.id, state.workspace.revision),
      "Workspace Folder disconnected. Both the folder and this installation’s local cache were preserved.",
      { resetRoute: false },
    );
  }
  if (action === "choose-workspace-files-directory") return configureWorkspaceFilesDirectory();
  if (action === "import-inbox-files") {
    if (!workspaceFilesReady()) { openWorkspaceFilesSetupPrompt(); return; }
    const beforeCount = state.inboxFiles.length;
    return applyInboxChange(
      (workspaceId, revision) => importInboxFiles(workspaceId, revision),
      (_before, after) => after.inboxFiles.length === beforeCount ? "No files were selected." : `${after.inboxFiles.length - beforeCount} ${after.inboxFiles.length - beforeCount === 1 ? "file" : "files"} added to the Inbox.`,
    );
  }
  if (action === "open-workspace-files") {
    if (!runtime.desktop) { toast("This file action is available in the installed desktop application.", "error"); return; }
    if (!workspaceFilesReady()) { openWorkspaceFilesSetupPrompt(); return; }
    try {
      await openWorkspaceFiles(state.workspace.id);
    } catch (error) {
      toast(error.message ?? String(error), "error");
    }
    return;
  }
  if (action === "choose-inbox-files") { openChooseInboxFilesForm(id); return; }
  if (action === "attach-inbox-file") { openAttachInboxFileForm(id); return; }
  if (action === "create-instance-from-inbox") { openInstanceForm(null, "", id); return; }
  if (action === "archive-inbox-file") return applyInboxChange((workspaceId, revision) => archiveInboxFile(id, workspaceId, revision), "File moved to the Archive.");
  if (action === "restore-inbox-file") return applyInboxChange((workspaceId, revision) => restoreInboxFile(id, workspaceId, revision), "File restored to the Inbox.");
  if (action === "review-permanent-inbox-delete") { reviewPermanentInboxDelete(id); return; }
  if (action === "confirm-permanent-inbox-delete") return applyInboxChange((workspaceId, revision) => permanentlyDeleteInboxFile(id, workspaceId, revision), "File permanently deleted from Clade.", { closeDialog: true });
  if (["open-inbox-file", "reveal-inbox-file"].includes(action)) {
    if (!runtime.desktop) { toast("This file action is available in the installed desktop application.", "error"); return; }
    try {
      await (action === "open-inbox-file" ? openInboxFile(id, state.workspace.id) : revealInboxFile(id, state.workspace.id));
    } catch (error) {
      toast(error.message ?? String(error), "error");
    }
    return;
  }
  if (action === "import-attachments") {
    if (!workspaceFilesReady()) { openWorkspaceFilesSetupPrompt(); return; }
    const beforeCount = state.attachments.length;
    return applyAttachmentChange(
      (revision) => importAttachments(id, revision),
      (_before, after) => after.attachments.length === beforeCount ? "No files were selected." : `${after.attachments.length - beforeCount} ${after.attachments.length - beforeCount === 1 ? "attachment" : "attachments"} added.`,
    );
  }
  if (action === "archive-attachment") return applyAttachmentChange((revision) => archiveAttachment(id, revision), "Attachment moved to the Archive.");
  if (action === "restore-attachment") return applyAttachmentChange((revision) => restoreAttachment(id, revision), "Attachment restored to its Instance.");
  if (action === "review-permanent-attachment-delete") return reviewPermanentAttachmentDelete(id);
  if (action === "confirm-permanent-attachment-delete") return applyAttachmentChange((revision) => permanentlyDeleteAttachment(id, revision), "Attachment permanently deleted.", { closeDialog: true });
  if (action === "move-attachment") {
    const items = attachmentsForInstance(target.dataset.instanceId);
    const index = items.findIndex((entry) => entry.id === id);
    const destination = target.dataset.direction === "up" ? index - 1 : index + 1;
    if (index < 0 || destination < 0 || destination >= items.length) return;
    [items[index], items[destination]] = [items[destination], items[index]];
    return applyAttachmentChange((revision) => reorderAttachments(target.dataset.instanceId, items.map((entry) => entry.id), "active", revision), "Attachment order updated.");
  }
  if (["open-attachment", "reveal-attachment"].includes(action)) {
    if (!runtime.desktop) {
      toast("This file action is available in the installed desktop application.", "error");
      return;
    }
    try {
      await (action === "open-attachment" ? openAttachment(id) : revealAttachment(id));
    } catch (error) {
      toast(error.message ?? String(error), "error");
    }
    return;
  }
  if (action === "toggle-picker") {
    const picker = target.closest("[data-searchable-picker]");
    const open = target.getAttribute("aria-expanded") === "true";
    open ? closePicker(picker, { restoreFocus: true }) : openPicker(picker);
    return;
  }
  if (action === "select-picker-option") return choosePickerOption(target);
  if (action === "move-picker-selection") return movePickerSelection(target);
  if (action === "remove-picker-selection") return removePickerSelection(target);
  if (action === "manage-workspaces") return openWorkspaceManager();
  if (action === "set-appearance-theme") { applyTheme(target.dataset.themeChoice); return; }
  if (action === "reset-accent") {
    applyAccent(DEFAULT_ACCENT);
    const error = modalLayer.querySelector("[data-accent-error]");
    if (error) error.textContent = "The default accent has been restored and saved.";
    return;
  }
  if (action === "create-catalog-workspace") return openCreateWorkspaceForm();
  if (action === "rename-catalog-workspace") return openRenameWorkspaceForm(id);
  if (action === "delete-catalog-workspace") return reviewWorkspaceDeletion(id);
  if (action === "confirm-delete-catalog-workspace") {
    const confirmation = modalLayer.querySelector("[data-workspace-delete-confirmation]")?.value ?? "";
    if (confirmation !== id) return;
    const preservesVault = target.dataset.preservesVault === "true";
    return applyWorkspaceLifecycle(
      () => deleteWorkspace(id, Number(target.dataset.revision), confirmation),
      preservesVault ? "Workspace removed from this computer. Its Workspace Folder was preserved." : "Local workspace deleted. Other workspaces were not changed.",
    );
  }
  if (action === "close-modal") return closeModal();
  if (action === "cancel-inline-rename") return render();
  if (action === "create-template") return openTemplateForm();
  if (action === "create-child-template") {
    if (isIntrinsicTemplate(state.templates.find((entry) => entry.id === id))) { toast("Intrinsic Templates cannot be changed manually.", "warning"); return; }
    return openTemplateForm(null, id);
  }
  if (action === "edit-template") {
    const template = state.templates.find((entry) => entry.id === id);
    if (isIntrinsicTemplate(template)) { toast("Intrinsic Templates are system-managed and read-only.", "warning"); return; }
    return openTemplateForm(template);
  }
  if (action === "open-base") { window.location.hash = routeHash("base", id); return; }
  if (action === "create-field") return openFieldForm(null, id);
  if (action === "edit-field") return openFieldForm(state.fields.find((entry) => entry.id === id));
  if (action === "move-field-introduction") return openMoveFieldIntroductionForm(id, target.dataset.templateId);
  if (action === "add-field-to-template") return openAddFieldForm(id);
  if (action === "create-instance") return openInstanceForm(null, id);
  if (action === "edit-instance") return openInstanceForm(state.instances.find((entry) => entry.id === id));
  if (action === "create-analysis") return openAnalysisForm();
  if (action === "edit-analysis") return openAnalysisForm(state.analyses.find((entry) => entry.id === id));
  if (action === "edit-value") return openValueForm(target.dataset.instanceId, id);
  if (action === "toggle-tree") { expandedTemplates.has(id) ? expandedTemplates.delete(id) : expandedTemplates.add(id); renderTree(); return; }
  if (action === "delete-template") {
    if (isIntrinsicTemplate(state.templates.find((entry) => entry.id === id))) { toast("Intrinsic Templates cannot be deleted manually.", "warning"); return; }
    return reviewOperation({ kind: "deleteTemplate", templateId: id }, { success: "Template deleted.", after: () => { window.location.hash = "#/templates"; } });
  }
  if (action === "delete-field") return reviewOperation({ kind: "deleteField", fieldId: id }, { success: "Field deleted.", after: () => { window.location.hash = "#/fields"; } });
  if (action === "delete-instance") {
    if (isIntrinsicInstance(state.instances.find((entry) => entry.id === id))) { toast("Intrinsic Instances are maintained automatically and cannot be deleted manually.", "warning"); return; }
    return reviewOperation({ kind: "deleteInstance", instanceId: id }, { success: "Instance deleted.", after: () => { window.location.hash = "#/instances"; } });
  }
  if (action === "delete-analysis") return reviewOperation({ kind: "deleteAnalysis", analysisId: id }, { success: "Analysis deleted.", after: () => { window.location.hash = "#/analytics"; } });
  if (action === "remove-field-from-template") return reviewOperation({ kind: "removeTemplateField", templateId: target.dataset.templateId, fieldId: id }, { success: "Field removed from Template." });
  if (action === "clear-value") {
    const form = target.closest("form");
    return commitOperation({ kind: "clearInstanceValue", instanceId: form.dataset.instanceId, fieldId: form.dataset.fieldId }, { success: "Value cleared." });
  }
  if (action === "commit-operation") {
    const current = pendingCommit;
    if (current) return commitOperation(current.operation, current.options);
  }
  if (action === "run-audit") {
    if (busy) return;
    setBusy(true, "Running integrity audit");
    try { auditReport = runtime.desktop ? await requestIntegrityAudit() : { valid: true, checks: [{ name: "Browser state", valid: true, detail: "The in-memory graph has valid references." }] }; renderHistory(); }
    catch (error) { toast(error.message ?? String(error), "error"); }
    finally { setBusy(false); }
  }
}

document.addEventListener("click", (event) => {
  const editableLink = event.target.closest("a[data-inline-rename]");
  if (!editableLink && semanticNavigationTimer) {
    window.clearTimeout(semanticNavigationTimer);
    semanticNavigationTimer = 0;
  }
  if (!event.target.closest("[data-searchable-picker]")) closeAllPickers();
  const graphSearchInput = event.target.closest("[data-graph-search]");
  if (graphSearchInput?.value.trim()) renderGraphSearchResults(graphSearchInput.value);
  if (!event.target.closest(".graph-search") && !event.target.closest("#graph-search-results")) dismissGraphSearch();
  const action = event.target.closest("[data-action]");
  if (action) { event.preventDefault(); handleAction(action); return; }
  if (editableLink && event.detail > 0 && event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    window.clearTimeout(semanticNavigationTimer);
    semanticNavigationTimer = 0;
    if (event.detail >= 2) { inlineRename(editableLink); return; }
    const href = editableLink.getAttribute("href");
    const insideModal = modalLayer.contains(editableLink);
    semanticNavigationTimer = window.setTimeout(() => {
      semanticNavigationTimer = 0;
      if (insideModal) closeModal({ restoreFocus: false });
      if (href) window.location.hash = href;
    }, 360);
    return;
  }
  const routeLink = event.target.closest("[data-route]");
  if (routeLink && modalLayer.contains(routeLink)) closeModal({ restoreFocus: false });
});

document.addEventListener("pointerdown", beginTemplateFieldDrag);
document.addEventListener("pointermove", moveTemplateFieldDrag, { passive: false });
document.addEventListener("pointerup", (event) => endTemplateFieldDrag(event));
document.addEventListener("pointercancel", (event) => endTemplateFieldDrag(event, { cancelled: true }));

document.addEventListener("submit", (event) => {
  event.preventDefault();
  handleForm(event.target).catch((error) => toast(error.message ?? String(error), "error"));
});

document.addEventListener("keydown", (event) => {
  if (handleTemplateFieldReorderKeydown(event)) return;
  if (event.key === "Escape" && templateFieldDrag) { event.preventDefault(); endTemplateFieldDrag(null, { cancelled: true }); return; }
  if (handleGraphSearchKeydown(event)) return;
  if (handleTreeKeydown(event)) return;
  if (handlePickerKeydown(event)) return;
  if (trapModalFocus(event)) return;
  if (trapInspectorFocus(event)) return;
  if (event.ctrlKey && event.key.toLowerCase() === "k") { event.preventDefault(); openSearch(); return; }
  if (event.key === "Escape" && document.activeElement?.closest?.(".inline-name-editor")) { event.preventDefault(); render(); return; }
  if (event.key === "Escape" && !modalLayer.hidden) { closeModal(); return; }
  if (event.key === "Escape" && compactInspectorMode() && inspectorExpanded) { event.preventDefault(); toggleInspector({ restoreFocus: true }); return; }
  if (event.key === "F2") {
    const link = document.activeElement?.closest?.("[data-inline-rename]");
    if (link) { event.preventDefault(); inlineRename(link); }
  }
});

document.addEventListener("focusout", (event) => {
  const form = event.target.closest?.(".inline-name-editor");
  if (!form || form.dataset.submitting === "true" || form.contains(event.relatedTarget)) return;
  form.requestSubmit();
});

document.addEventListener("input", (event) => {
  if (event.target.id === "search-query") renderSearchResults(event.target.value);
  if (event.target.matches("[data-picker-search]")) filterPicker(event.target.closest("[data-searchable-picker]"), event.target.value);
  if (event.target.matches("[data-accent-color], [data-accent-hex]")) handleAccentControl(event.target);
  if (event.target.matches("[data-graph-search]")) renderGraphSearchResults(event.target.value);
  if (event.target.matches("[data-workspace-delete-confirmation]")) {
    const confirm = modalLayer.querySelector("[data-action='confirm-delete-catalog-workspace']");
    if (confirm) confirm.disabled = event.target.value !== confirm.dataset.id;
  }
});

document.addEventListener("change", (event) => {
  if (event.target.matches("[data-field-type]")) {
    const form = event.target.closest("form");
    updateFieldTargetControl(form, event.target.value);
    updateFunctionFormulaControl(form, event.target.value);
    updateDerivedFieldExplanation(form, event.target.value);
  }
  if (event.target.matches("[data-function-operation]")) {
    const form = event.target.closest("form");
    updateFunctionFormulaControl(form, "function", { operation: event.target.value, arguments: [] });
  }
  if (event.target.matches("[data-temporal-precision]")) updateTemporalPrecisionControl(event.target.closest("form"), event.target.value);
  if (event.target.matches("[data-analysis-source], [data-analysis-group-mode], [data-analysis-measure-operation]")) {
    updateAnalysisDefinitionControls(event.target.closest("form"));
  }
  if (event.target.matches("[data-template-parent]")) {
    const field = event.target.closest("form").querySelector("[data-naming-field]");
    field.hidden = Boolean(event.target.value);
  }
  if (event.target.matches("[data-instance-template]")) updateInstanceNaming(event.target.closest("form"), event.target.value);
});

document.querySelector("#global-search").addEventListener("click", openSearch);
document.querySelector("[data-skip-link]")?.addEventListener("click", (event) => {
  event.preventDefault();
  contentPanel.focus({ preventScroll: true });
});
document.querySelector("#workspace-switcher").addEventListener("click", openWorkspaceManager);
document.querySelector("#new-root-template").addEventListener("click", () => openTemplateForm());
treeDisclosureButton?.addEventListener("click", toggleAllTemplateBranches);
document.querySelector("#navigate-back").addEventListener("click", () => window.history.back());
document.querySelector("#navigate-forward").addEventListener("click", () => window.history.forward());
document.querySelector("#appearance-button").addEventListener("click", openAppearance);
inspectorButton?.addEventListener("click", toggleInspector);
sidebarResizer?.addEventListener("pointerdown", beginSidebarResize);
sidebarResizer?.addEventListener("keydown", (event) => {
  const current = Number(sidebarResizer.getAttribute("aria-valuenow")) || 268;
  const step = event.shiftKey ? 32 : 12;
  const width = event.key === "Home" ? SIDEBAR_MIN : event.key === "End" ? SIDEBAR_MAX : event.key === "ArrowLeft" ? current - step : event.key === "ArrowRight" ? current + step : null;
  if (width === null) return;
  event.preventDefault();
  setSidebarWidth(width);
});
window.addEventListener("hashchange", () => {
  if (compactInspectorMode() && inspectorExpanded) inspectorExpanded = false;
  route = parseRouteHash(window.location.hash);
  render({ focusHeading: true });
});
window.addEventListener("resize", () => {
  const compact = compactInspectorMode();
  if (compact && !inspectorCompact && inspectorExpanded) {
    inspectorExpanded = false;
    renderInspectorForRoute();
  } else if (!compact && inspectorCompact && localStorage.getItem(INSPECTOR_STORAGE_KEY) !== "false") {
    inspectorExpanded = true;
    renderInspectorForRoute();
  }
  inspectorCompact = compact;
  setSidebarWidth(Number(sidebarResizer?.getAttribute("aria-valuenow")) || 268, { persist: false });
  const openPopover = modalLayer.querySelector("[data-picker-popover]:not([hidden])");
  if (openPopover) scheduleAdaptivePickerLayout(openPopover.closest("[data-searchable-picker]"));
});

async function bootstrap() {
  if (busy) return;
  runtime.error = "";
  runtime.ready = false;
  contentPanel.dataset.layout = "standard";
  contentPanel.innerHTML = '<section class="loading-state" role="status"><span class="loading-spinner" aria-hidden="true"></span><div><h1>Opening Clade</h1><p>Preparing your workspace…</p></div></section>';
  setBusy(true, "Opening workspace");
  setSidebarWidth(localStorage.getItem(SIDEBAR_STORAGE_KEY) || 268, { persist: false });
  currentAccent = normalizeAccent(localStorage.getItem(ACCENT_STORAGE_KEY)) ?? DEFAULT_ACCENT;
  applyTheme(localStorage.getItem(THEME_STORAGE_KEY) || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"), { persist: false });
  try {
    if (runtime.desktop) {
      state = normalizeWorkspaceState(await loadWorkspace());
      workspaceCatalog = normalizedWorkspaceCatalog(await listWorkspaces());
      runtime.persistent = true;
    } else {
      state = emptyWorkspaceState();
      workspaceCatalog = normalizedWorkspaceCatalog();
    }
    runtime.ready = true;
  } catch (error) {
    runtime.error = error.message ?? String(error);
    runtime.ready = true;
  }
  if (!window.location.hash) window.history.replaceState({}, "", "#/home");
  route = parseRouteHash(window.location.hash);
  setBusy(false);
  render({ focusHeading: true });
}

bootstrap();
