import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const application = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const graph = fs.readFileSync(new URL("../src/graph.js", import.meta.url), "utf8");
const styles = fs.readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

test("graph motion has one callback-driven visual and accessibility state", () => {
  assert.match(graph, /this\.options\.onRunningChange\?\.\(true\)/);
  assert.match(graph, /this\.options\.onRunningChange\?\.\(false\)/);
  assert.match(application, /onRunningChange:\s*syncGraphMotionUi/);
  assert.match(application, /function syncGraphMotionUi\(running\)[\s\S]*aria-pressed[\s\S]*aria-label/);
  const action = application.slice(
    application.indexOf('if (action === "toggle-graph-motion")'),
    application.indexOf('if (action === "reset-graph-camera")'),
  );
  assert.match(action, /graphView\.running[\s\S]*graphView\.pause\(\)[\s\S]*graphView\.resume\(\)/);
  assert.doesNotMatch(action, /textContent|aria-pressed|aria-label/,
    "The engine callback, not only mouse clicks, must synchronize the control.");
});

test("theme and accent changes update a mounted graph with contrast-safe colors", () => {
  assert.match(application, /function applyAccent[\s\S]*graphView\?\.setColors\?\.\(graphColors\(\)\)/);
  assert.match(application, /function graphColors\(\)[\s\S]*readableAccent\(accentRgb\(currentAccent\)/);
  assert.match(graph, /function mergeGraphColors\(/);
  assert.match(graph, /candidate\.length === 4 && candidate\.every\(Number\.isFinite\)/);
  assert.match(graph, /setColors\(colors = \{\}\)[\s\S]*uploadGraph\(\)/);
  assert.match(graph, /setColors:\s*\(colors\) => view\.setColors\(colors\)/);
});

test("unsupported WebGL removes dead controls and moves focus to an accessible fallback", () => {
  assert.match(application, /const toolbar = document\.querySelector\("#graph-toolbar"\)/);
  assert.match(application, /toolbar\.hidden = true/);
  assert.match(application, /querySelectorAll\("button, input"\)[\s\S]*control\.disabled = true/);
  assert.match(application, /id="graph-fallback" role="status" tabindex="-1"/);
  assert.match(application, /requestAnimationFrame\(\(\) => \{ if \(fallback\.isConnected\) fallback\.focus/,
    "Fallback focus must be deferred beyond the page-heading focus frame.");
  assert.match(styles, /\.graph-toolbar\[hidden\]\s*\{\s*display:\s*none/);
});

test("reduced-motion preference starts with a static graph but retains manual Resume", () => {
  assert.match(application, /matchMedia\("\(prefers-reduced-motion: reduce\)"\)\.matches/);
  assert.match(application, /startPaused:\s*graphPrefersReducedMotion\(\)/);
  assert.match(application, /startsPaused \? "Resume" : "Pause"/);
  assert.match(graph, /if \(options\.startPaused\)[\s\S]*renderOnce\(\)/);
  assert.match(graph, /resume:\s*\(\) => view\.resume\(\)/);
});

test("graph search is an ARIA combobox with complete keyboard and dismissal behavior", () => {
  for (const attribute of [
    'role="combobox"',
    'aria-autocomplete="list"',
    'aria-controls="graph-search-results"',
    'role="listbox"',
    'role="option"',
    'aria-selected="false"',
  ]) assert.match(application, new RegExp(attribute));
  assert.match(application, /aria-activedescendant/);
  assert.match(application, /function handleGraphSearchKeydown\(event\)/);
  for (const key of ["ArrowDown", "ArrowUp", "Home", "End", "Enter", "Escape"]) {
    assert.match(application, new RegExp(`"${key}"`));
  }
  assert.match(application, /if \(!event\.target\.closest\("\.graph-search"\)[\s\S]*dismissGraphSearch\(\)/);
  assert.match(styles, /\.graph-search:focus-within[^{]*\{[^}]*box-shadow/);
  assert.match(styles, /\.graph-search-results button:focus-visible[^{]*\{[^}]*box-shadow/);
});

test("Archive ordering uses lifecycle update time while retaining deterministic ties", () => {
  const match = application.match(/function archivedFileSort\(left, right\) \{([\s\S]*?)\n\}/);
  assert.ok(match, "The Archive must have a dedicated lifecycle comparator.");
  const archivedFileSort = new Function("left", "right", match[1]);
  const files = [
    { id: "a", createdAt: "2024-01-01", updatedAt: "2026-01-01" },
    { id: "b", createdAt: "2025-01-01", updatedAt: "2025-06-01" },
    { id: "c", createdAt: "2023-01-01", updatedAt: "" },
  ];
  assert.deepEqual([...files].sort(archivedFileSort).map((file) => file.id), ["a", "b", "c"]);
  assert.match(application, /archivedFileSort\(left\.file, right\.file\)/);
});
