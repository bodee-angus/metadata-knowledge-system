export const TEMPORAL_PRECISIONS = [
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

export function temporalEditorState(value) {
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

export function temporalValueFromEditor(original, editor) {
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

export const LOCATION_EDITOR_KEYS = ["label", "addressLine", "city", "region", "postalCode", "country", "countryCode", "latitude", "longitude", "provider", "providerId"];

export function locationEditorState(value) {
  const original = typeof value === "string" ? { label: value } : intrinsicObject(value);
  return Object.fromEntries(LOCATION_EDITOR_KEYS.map((key) => [key, intrinsicText(original[key])]));
}

export function locationValueFromEditor(original, editor) {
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
