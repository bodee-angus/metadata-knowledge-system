import assert from "node:assert/strict";
import test from "node:test";
import {
  TEMPORAL_PRECISIONS,
  temporalEditorState,
  temporalValueFromEditor,
  locationEditorState,
  locationValueFromEditor,
} from "../src/intrinsic-values.js";

test("every supported temporal precision survives editing without adding unknown detail", () => {
  assert.deepEqual(TEMPORAL_PRECISIONS.map((item) => item.value), ["year", "quarter", "month", "date", "datetime"]);
  for (const [precision, value] of [["year", "2026"], ["quarter", "2026-Q3"], ["month", "2026-09"], ["date", "2026-09-04"], ["datetime", "2026-09-04T13:47:52.123456-06:00"]]) {
    const original = { value, precision, source: { name: "Imported record" } };
    const editor = temporalEditorState(original);
    assert.equal(editor.precision, precision);
    assert.deepEqual(temporalValueFromEditor(original, editor), original);
    assert.deepEqual(temporalValueFromEditor(value, temporalEditorState(value)), value);
  }
});

test("native input normalisation never discards stored seconds, fractions or UTC offsets", () => {
  const originals = [
    "2026-09-04T13:47:00.000Z",
    "2026-09-04T13:47:52.123456-06:00",
    "2026-09-04 13:47:52,123456+0530",
    "2026-09-04T13:47:00-06",
    "0001-01-01T00:00:00.000+00",
  ];
  for (const value of originals) {
    const original = { value, precision: "datetime", timezone: "kept as supplied", provenance: { source: "calendar" } };
    const editor = temporalEditorState(original);
    editor.dateTime = editor.dateTime.replace(/:00(?:\.000)?$/, "");
    assert.deepEqual(temporalValueFromEditor(original, editor), original, value);
  }
});

test("changing a date or UTC offset keeps full time precision and authoritative metadata", () => {
  const original = { value: "2026-09-04T13:47:52.123456-06:00", precision: "datetime", importedFrom: { file: "calendar.json" } };
  const dateEditor = temporalEditorState(original);
  dateEditor.dateTime = "2026-09-05T13:47:52.123";
  assert.deepEqual(temporalValueFromEditor(original, dateEditor), { ...original, value: "2026-09-05T13:47:52.123456-06:00" });
  const offsetEditor = temporalEditorState(original);
  offsetEditor.offset = "Z";
  assert.deepEqual(temporalValueFromEditor(original, offsetEditor), { ...original, value: "2026-09-04T13:47:52.123456Z" });
  offsetEditor.offset = "";
  assert.equal(temporalValueFromEditor(original, offsetEditor).value, "2026-09-04T13:47:52.123456");
  assert.deepEqual(original, { value: "2026-09-04T13:47:52.123456-06:00", precision: "datetime", importedFrom: { file: "calendar.json" } });
});

test("a deliberate change in temporal precision updates the canonical value", () => {
  const original = { value: "2026-09-04T13:47:52Z", precision: "datetime", provenance: "manual" };
  const editor = temporalEditorState(original);
  editor.precision = "quarter";
  assert.deepEqual(temporalValueFromEditor(original, editor), { ...original, value: "2026-Q3", precision: "quarter" });
  editor.precision = "month";
  assert.equal(temporalValueFromEditor(original, editor).value, "2026-09");
  editor.precision = "date";
  assert.equal(temporalValueFromEditor(original, editor).value, "2026-09-04");
});

test("new temporal values validate supplied years and offsets without requiring a date", () => {
  assert.deepEqual(temporalValueFromEditor(null, { precision: "year", year: "1" }), { value: "0001", precision: "year" });
  assert.deepEqual(temporalValueFromEditor(null, { precision: "quarter", quarterYear: "2026", quarter: "2" }), { value: "2026-Q2", precision: "quarter" });
  for (const year of ["0", "10000", "2026.5", "2e3"]) assert.throws(() => temporalValueFromEditor(null, { precision: "year", year }), /year between/);
  for (const offset of ["+25:00", "-06:99", "tomorrow"]) assert.throws(() => temporalValueFromEditor(null, { precision: "datetime", dateTime: "2026-09-04T12:00", offset }), /offset/);
  assert.equal(temporalValueFromEditor(null, { precision: "date", date: "" }), null);
});

test("coordinate-only and provider-only locations survive an untouched save", () => {
  for (const original of [
    { latitude: 40.7, longitude: -112.09 },
    { latitude: 0, longitude: 0 },
    { provider: "Map", providerId: "Place-123" },
    { providerId: "legacy-place" },
    { city: "Magna", provider: "legacy-provider" },
  ]) assert.deepEqual(locationValueFromEditor(original, locationEditorState(original)), original);
});

test("changing a location label preserves coordinates, provider identity and unknown metadata", () => {
  const original = { label: "Old office", addressLine: "123 Main", city: "Magna", countryCode: "US", latitude: 40.7, longitude: -112.09, provider: "Map", providerId: "Place-123", provenance: { document: "record.json" } };
  const editor = locationEditorState(original);
  editor.label = "New office name";
  const edited = locationValueFromEditor(original, editor);
  for (const key of ["latitude", "longitude", "provider", "providerId", "provenance"]) assert.deepEqual(edited[key], original[key]);
  assert.equal(edited.label, "New office name");
  assert.equal(original.label, "Old office");
});

test("existing partial provider identity never requires unavailable metadata after a label edit", () => {
  for (const original of [{ providerId: "legacy-id" }, { city: "Magna", provider: "legacy-source" }]) {
    const edited = locationValueFromEditor(original, { ...locationEditorState(original), label: "Known location" });
    assert.equal(edited.label, "Known location");
    assert.equal(edited.providerId, original.providerId);
    assert.equal(edited.provider, original.provider);
  }
});

test("coordinates can be edited or explicitly removed without affecting provider metadata", () => {
  const original = { label: "Office", latitude: 40.7, longitude: -112.09, provider: "Map", providerId: "Place-123" };
  const edited = locationValueFromEditor(original, { ...locationEditorState(original), latitude: "0", longitude: "180" });
  assert.equal(edited.latitude, 0);
  assert.equal(edited.longitude, 180);
  const removed = locationValueFromEditor(original, { ...locationEditorState(original), latitude: "", longitude: "" });
  assert.equal(Object.hasOwn(removed, "latitude"), false);
  assert.equal(Object.hasOwn(removed, "longitude"), false);
  assert.equal(removed.providerId, original.providerId);
});

test("location coordinate validation rejects partial, invalid and out-of-range pairs", () => {
  for (const [latitude, longitude, pattern] of [["40", "", /together/], ["", "-112", /together/], ["91", "0", /Latitude/], ["0", "181", /Longitude/], ["north", "west", /Latitude/], ["0x20", "0", /Latitude/], ["Infinity", "0", /Latitude/]]) {
    assert.throws(() => locationValueFromEditor(null, { label: "Location", latitude, longitude }), pattern);
  }
});

test("a blank location clears deliberately while minimal structured places remain editable", () => {
  const original = { label: "Office", latitude: 40.7, longitude: -112.09, provenance: "old" };
  assert.equal(locationValueFromEditor(original, locationEditorState(null)), null);
  assert.equal(locationValueFromEditor(null, { countryCode: "us" }).label, "US");
  assert.equal(locationValueFromEditor(null, { city: "Magna" }).city, "Magna");
  assert.equal(locationValueFromEditor("Magna", locationEditorState("Magna")).label, "Magna");
  assert.throws(() => locationValueFromEditor(null, { postalCode: "84044" }), /Add a place name/);
});
