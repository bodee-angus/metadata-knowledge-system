import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const index = fs.readFileSync(new URL("../src/index.html", import.meta.url), "utf8");
const styles = fs.readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

test("collection rows share deliberate inset tokens instead of four-pixel edge padding", () => {
  assert.match(styles, /--collection-inline-padding:\s*18px/);
  assert.match(styles, /--collection-block-padding:\s*14px/);
  assert.match(styles, /\.object-card \{[^}]*padding:\s*16px var\(--collection-inline-padding\)/);
  assert.match(styles, /\.managed-file-row \{[^}]*padding:\s*12px var\(--collection-inline-padding\)/);
  assert.match(styles, /\.hierarchy-canvas \{[^}]*padding:[^;]*calc\(var\(--collection-inline-padding\) \+ var\(--hierarchy-rail-offset\)\)/);
  assert.doesNotMatch(styles, /\.(?:object-card|managed-file-row) \{[^}]*padding:[^;}]*4px/);
});

test("the sidebar exposes a capitalized and accessible expand-all Template Hierarchy control", () => {
  assert.match(index, /id="hierarchy-label">Template Hierarchy</);
  assert.match(index, /id="template-tree"[^>]*aria-label="Template Hierarchy"/);
  assert.match(index, /id="toggle-template-tree"[^>]*aria-label="Expand all Templates"[^>]*aria-pressed="false"/);
  assert.match(index, /class="nav-label-actions"/);
});

test("Base columns use intrinsic content widths without arbitrary fixed minimums or clipping", () => {
  assert.match(styles, /\.base-table th, \.base-table td \{[^}]*width:\s*1%[^}]*white-space:\s*nowrap/);
  assert.match(styles, /\.base-table \.sticky-column \{[^}]*min-width:\s*max-content/);
  assert.match(styles, /\.base-value-cell \{[^}]*min-width:\s*max-content[^}]*grid-template-columns:\s*max-content 32px/);
  assert.match(styles, /\.base-value-content \{[^}]*overflow:\s*visible/);
  assert.doesNotMatch(styles, /\.base-table th \{[^}]*min-width:\s*170px/);
  assert.doesNotMatch(styles, /\.base-value-cell \{[^}]*min-width:\s*190px/);
});

test("large interactive surfaces receive restrained visible hover feedback", () => {
  assert.match(styles, /\.stat-card:hover, \.stat-card:focus-visible \{ background: var\(--panel-3\); \}/);
  assert.match(styles, /\.object-card:hover, \.object-card:focus-within \{ background: var\(--panel-3\); \}/);
  assert.match(styles, /\.hierarchy-card:hover, \.hierarchy-card:focus-within \{ background: var\(--panel-3\); \}/);
  assert.match(styles, /\.managed-file-row:hover, \.managed-file-row:focus-within \{ background: var\(--panel-3\); \}/);
  assert.doesNotMatch(styles, /\.stat-card:hover[^}]*transform/);
  assert.doesNotMatch(styles, /\.object-card:hover[^}]*box-shadow/);
});

test("Instance PDF surfaces support readable fallback height and future continuous page stacks", () => {
  assert.match(styles, /\.attachment-preview\.pdf iframe \{[^}]*min-height:\s*680px[^}]*height:\s*82vh/);
  assert.match(styles, /\.attachment-card\.pdf-attachment \{ grid-column: 1 \/ -1; \}/);
  assert.match(styles, /\.attachment-preview\.pdf\.continuous \{[^}]*overflow:\s*visible/);
  assert.match(styles, /\.pdf-page-stack \{[^}]*display:\s*grid/);
  assert.match(styles, /\.pdf-page canvas \{[^}]*width:\s*100%[^}]*height:\s*auto/);
});
