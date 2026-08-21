import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const source = (relativePath) => readFile(`${root}/${relativePath}`, "utf8");

function functionBody(text, name) {
  const start = text.indexOf(`function ${name}`);
  assert.notEqual(start, -1, `${name} must be a shared implementation, not repeated one-off markup.`);
  const next = text.indexOf("\nfunction ", start + 10);
  return text.slice(start, next === -1 ? text.length : next);
}

test("every list-selection workflow uses the shared searchable picker", async () => {
  const [application, index] = await Promise.all([source("src/app.js"), source("src/index.html")]);

  assert.match(application, /function searchablePicker\s*\(/);
  assert.doesNotMatch(application, /<select(?:\s|>)/i, "Native selects make only some lists searchable and must not be emitted by the application.");
  assert.doesNotMatch(index, /<select(?:\s|>)/i);

  const requiredNames = [
    "parentTemplateId",
    "namingConvention",
    "fieldType",
    "role",
    "templateId",
    "fieldId",
    "value",
    "links",
  ];
  for (const name of requiredNames) {
    assert.match(
      application,
      new RegExp(`searchablePicker\\s*\\(\\{[\\s\\S]{0,700}?name:\\s*["']${name}["']`),
      `${name} must use the same searchable picker as every other list-based editor.`,
    );
  }
});

test("the searchable picker exposes an accessible combobox/listbox contract", async () => {
  const application = await source("src/app.js");
  const picker = functionBody(application, "searchablePicker");

  assert.match(picker, /role=["']combobox["']/);
  assert.match(picker, /aria-(?:label|labelledby)=/);
  assert.match(picker, /aria-controls=/);
  assert.match(picker, /aria-expanded=/);
  assert.match(picker, /role=["']listbox["']/);
  assert.match(picker, /role=["']option["']/);
  assert.match(picker, /aria-selected=/);
  assert.match(picker, /data-picker-value/);
  assert.match(picker, /type=["']hidden["']/);

  for (const key of ["ArrowDown", "ArrowUp", "Home", "End", "Enter", "Escape"]) {
    assert.match(application, new RegExp(`["']${key}["']`), `The picker must handle ${key}.`);
  }
  assert.match(application, /data-picker-search/);
  assert.match(application, /data-picker-option/);
  assert.match(application, /No matching (?:items|options|results)/i);
  assert.match(application, /search[\s\S]{0,260}["']ArrowUp["'][\s\S]{0,340}(?:visible\.at\s*\(\s*-1\s*\)|visible\[visible\.length\s*-\s*1\])/,
    "ArrowUp from the search input must enter the last visible option.");
  assert.match(application, /!event\.target\.closest\s*\(\s*["']\[data-searchable-picker\]["']\s*\)[\s\S]{0,120}closeAllPickers\s*\(/,
    "Clicking outside a picker must close it.");
});

test("every Template detail page offers an unambiguous Define Child Template action", async () => {
  const application = await source("src/app.js");
  const detail = functionBody(application, "renderTemplateDetail");

  assert.match(detail, /Define Child Template/);
  assert.match(detail, /create-child-template/);
  assert.match(application, /action === ["']create-child-template["'][\s\S]{0,180}openTemplateForm\s*\(\s*null\s*,\s*id\s*\)/);
  assert.match(application, /Create child Template/);
});

test("the left sidebar is horizontally resizable, keyboard operable, bounded, and persistent", async () => {
  const [application, index, styles] = await Promise.all([
    source("src/app.js"),
    source("src/index.html"),
    source("src/styles.css"),
  ]);

  assert.match(index, /class=["'][^"']*sidebar-resizer[^"']*["']/);
  assert.match(index, /role=["']separator["']/);
  assert.match(index, /aria-orientation=["']vertical["']/);
  assert.match(index, /tabindex=["']0["']/);
  assert.match(styles, /--sidebar-width/);
  assert.match(application, /mks-sidebar-width/);
  assert.match(application, /pointerdown/);
  assert.match(application, /pointermove/);
  assert.match(application, /pointerup/);
  assert.match(application, /ArrowLeft/);
  assert.match(application, /ArrowRight/);
  assert.match(application, /Math\.(?:min|max)/, "Sidebar width must be clamped rather than allowed to cover or leave the application.");
  assert.match(application, /localStorage\.getItem\s*\(\s*(?:["']mks-sidebar-width["']|SIDEBAR_STORAGE_KEY)\s*\)/);
  assert.match(application, /localStorage\.setItem\s*\(\s*(?:["']mks-sidebar-width["']|SIDEBAR_STORAGE_KEY)\s*,/);
});

test("Bases have a global workspace destination while retaining Template-level access", async () => {
  const [application, index, navigation] = await Promise.all([
    source("src/app.js"),
    source("src/index.html"),
    source("src/navigation.js"),
  ]);

  assert.match(index, /href=["']#\/bases["']/);
  assert.match(index, /data-view=["']bases["']/);
  assert.match(navigation, /workspaceViews[^;]*["']bases["']/s);
  assert.match(navigation, /\[OBJECT_KINDS\.BASE\]\s*:\s*["']bases["']/);
  assert.match(application, /function renderBases\s*\(/);
  assert.match(application, /routeHash\s*\(\s*["']base["']\s*,\s*template\.id\s*\)/);

  const detail = functionBody(application, "renderTemplateDetail");
  assert.match(detail, /Open Base/);
  assert.match(detail, /open-base/);
  assert.match(application, /function renderBase(?:Detail)?\s*\(/);
});

test("the visual foundation follows a restrained native system UI without sacrificing accessibility", async () => {
  const [application, index, styles] = await Promise.all([
    source("src/app.js"),
    source("src/index.html"),
    source("src/styles.css"),
  ]);

  assert.match(styles, /(?:-apple-system|BlinkMacSystemFont)/);
  assert.match(styles, /(?:SF Pro|Segoe UI Variable)/);
  assert.match(styles, /:root\[data-theme=["']light["']\]/);
  assert.match(application, /prefers-color-scheme/);
  assert.match(styles, /:focus-visible/);
  assert.match(styles, /prefers-reduced-motion/);
  assert.match(index, /name=["']color-scheme["']/);
});

test("global search has a programmatic label and announces navigable results", async () => {
  const application = await source("src/app.js");
  const openSearch = functionBody(application, "openSearch");
  const renderResults = functionBody(application, "renderSearchResults");

  assert.match(openSearch, /visually-hidden[^>]*>Search Templates, Fields, and Instances/);
  assert.match(openSearch, /role="status" aria-live="polite"/);
  assert.match(openSearch, /role="list" aria-label="Search results"/);
  assert.match(renderResults, /class="search-result" role="listitem"/);
  assert.match(renderResults, /role="status" aria-live="polite"/);
  assert.match(renderResults, /No matching objects/);
  assert.match(renderResults, /semanticName\(entry\.kind, entry\)/,
    "Each result must remain a stable-ID navigable object link.");
});

test("the 0.4 interaction work does not introduce Snapshot imports or bundled domain records", async () => {
  const combined = (await Promise.all([
    source("src/app.js"),
    source("src/model.js"),
    source("src/desktop.js"),
    source("src/index.html"),
    source("src/navigation.js"),
  ])).join("\n");

  for (const forbidden of [
    /Snapshot\s*\(/i,
    /import[_ -]?snapshot/i,
    /seed[_ -]?(?:demo|template|field|instance|workspace)/i,
    /Temporary Trip Permit Template/i,
    /Amazon Relay/i,
    /Project Sagitta/i,
  ]) {
    assert.doesNotMatch(combined, forbidden);
  }
});
