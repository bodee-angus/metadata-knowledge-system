import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const app = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const index = fs.readFileSync(new URL("../src/index.html", import.meta.url), "utf8");
const styles = fs.readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

test("primary navigation follows the creation-to-exploration workflow", () => {
  const routes = ["home", "templates", "fields", "instances", "bases", "files", "graph", "history"];
  const positions = routes.map((route) => index.indexOf(`data-view="${route}"`));
  assert.ok(positions.every((position) => position >= 0));
  assert.deepEqual(positions, [...positions].sort((left, right) => left - right));
});

test("top-level pages do not reserve an empty breadcrumb row", () => {
  assert.match(app, /options\.breadcrumb \? `<div class="breadcrumb">\$\{options\.breadcrumb\}<\/div>` : ""/);
  assert.doesNotMatch(app, /<div class="breadcrumb">\$\{options\.breadcrumb \?\? ""\}<\/div>/);
});

test("the Inspector remains available as a responsive drawer", () => {
  const responsive = styles.slice(styles.indexOf("@media (max-width: 1280px)"), styles.indexOf("@media (max-width: 860px)"));
  assert.match(responsive, /\.context-panel \{ position: fixed;/);
  assert.match(responsive, /\.inspector-scrim:not\(\[hidden\]\)/);
  assert.doesNotMatch(responsive, /#inspector-button\s*\{[^}]*display:\s*none/);
  assert.match(app, /inspectorScrim\.hidden = !compactOpen/);
  assert.match(app, /contextPanel\.setAttribute\("role", compactOpen \? "dialog" : "complementary"\)/);
  assert.match(app, /contentPanel\.inert = compactOpen/);
  assert.match(app, /function trapInspectorFocus\(event\)/);
  assert.match(app, /event\.key === "Escape" && compactInspectorMode\(\) && inspectorExpanded/);
});

test("asynchronous work and startup failure have persistent accessible feedback", () => {
  assert.match(index, /id="activity-indicator"[^>]*role="progressbar"/);
  assert.match(app, /function setBusy\(nextBusy, label = "Working"\)/);
  assert.match(app, /setAttribute\("aria-busy", String\(busy\)\)/);
  assert.match(app, /Workspace could not be opened/);
  assert.match(app, /Your existing workspace has not been replaced or changed\./);
  assert.match(app, /button\("Try again", "retry-bootstrap"/);
  assert.match(app, /action === "retry-bootstrap"/);
  assert.doesNotMatch(app, /catch \(error\)[\s\S]{0,180}state = emptyWorkspaceState\(\)/);
});

test("route focus, skip navigation, tree orientation, and current-page state are explicit", () => {
  assert.match(index, /class="skip-link"[^>]*data-skip-link/);
  assert.match(app, /render\(\{ focusHeading: true \}\)/);
  assert.match(app, /focusHeading \|\| !restoreFocusTarget\(focusTarget\)/);
  assert.match(app, /\["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"\]/);
  assert.match(app, /aria-current="page"/);
  assert.match(app, /node\.setAttribute\("aria-current", "page"\)/);
  assert.match(app, /setAttribute\("aria-valuemax", String\(effectiveMaximum\)\)/);
  assert.match(app, /window\.innerWidth - CONTENT_MIN - inlineInspectorWidth/);
});

test("refined surfaces are readable, calm, and keep actions discoverable", () => {
  assert.match(styles, /body \{[^}]*font-size: 15px;[^}]*line-height: 1\.45/);
  assert.match(styles, /\.stat-grid \{[^}]*gap: 0;[^}]*border: 1px solid var\(--line\);[^}]*border-radius: var\(--collection-radius\)/);
  assert.doesNotMatch(styles, /\.stat-card:hover \{[^}]*transform:/);
  assert.doesNotMatch(styles, /\.object-card:hover \{[^}]*box-shadow:/);
  assert.match(styles, /\.value-edit-button \{[^}]*opacity: \.55/);
  assert.match(styles, /@media \(hover: none\), \(pointer: coarse\)/);
  assert.match(styles, /thead th \{[^}]*position: sticky;/);
  assert.match(styles, /\.base-group-row th \{[^}]*position: static;/);
  assert.match(styles, /@media \(forced-colors: active\)/);
});

test("dead presentation paths are removed and feedback is dismissible", () => {
  assert.equal((app.match(/contextPanel\.innerHTML/g) ?? []).length, 1);
  assert.doesNotMatch(`${app}\n${styles}`, /eyebrow/);
  assert.match(app, /node\.setAttribute\("role", tone === "error" \? "alert" : "status"\)/);
  assert.match(app, /aria-label", "Dismiss notification"/);
});
