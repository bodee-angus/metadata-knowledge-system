import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const application = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const index = fs.readFileSync(new URL("../src/index.html", import.meta.url), "utf8");
const styles = fs.readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

test("appearance is application-wide, immediate, validated, and contrast-aware", () => {
  assert.match(index, /id="appearance-button"[^>]*aria-haspopup="dialog"/);
  assert.match(application, /const ACCENT_STORAGE_KEY = ["']mks-accent-color["']/);
  assert.match(application, /localStorage\.setItem\(ACCENT_STORAGE_KEY, normalized\)/);
  assert.match(application, /function normalizeAccent\(/);
  assert.match(application, /function contrastRatio\(/);
  assert.match(application, /function readableAccent\(/);
  assert.match(application, /data-accent-color/);
  assert.match(application, /data-accent-hex/);
  assert.match(application, /data-action="reset-accent"/);
  assert.match(application, /input[^\n]*data-accent-hex[^\n]*aria-describedby="accent-validation"/);
  assert.match(styles, /--accent-foreground:/);
  assert.match(styles, /\.button\.primary[^}]*var\(--accent-foreground\)/);
  assert.doesNotMatch(application, /workspace[^\n]{0,80}ACCENT_STORAGE_KEY|ACCENT_STORAGE_KEY[^\n]{0,80}workspace/i);
});

test("Template navigation uses connector rails and quiet independent junction controls", () => {
  assert.match(index, /id="template-tree"[^>]*role="tree"/);
  assert.match(application, /tree-branch \$\{isLast \? "is-last"/);
  assert.match(application, /class="tree-node" role="treeitem"/);
  assert.match(application, /data-action="toggle-tree"[^>]*aria-expanded/);
  assert.match(application, /class="tree-toggle"[^>]*data-action="toggle-tree"/);
  assert.doesNotMatch(application, /\$\{open \? "-" : "\+"\}/);
  assert.match(application, /semanticName\("template", template, \{ className: `tree-link/);
  assert.match(styles, /\.tree-children > \.tree-branch::before/);
  assert.match(styles, /\.tree-children > \.tree-branch::after/);
  assert.match(styles, /\.tree-branch\.is-last::before[^}]*height:/);
  assert.match(styles, /\.tree-children::before/);
  assert.match(styles, /\.tree-toggle > span[^}]*border-radius:\s*50%/);
  assert.match(styles, /\.tree-toggle\[aria-expanded="true"\] > span/);
});

test("decorative object glyphs are removed from navigable names and chrome", () => {
  const source = `${application}\n${index}\n${styles}`;
  assert.doesNotMatch(source, /[◇◆◌◎▦≡⌂⌕◐]/);
  assert.doesNotMatch(source, /objectIcon|object-glyph|kind-glyph|empty-glyph|nav-icon/);
  assert.match(application, /<span class="name-text">\$\{escapeHtml\(object\.name\)\}<\/span>/);
  assert.match(index, /class="icon-button"[^>]*><svg/);
});

test("all visible type has a twelve-pixel floor and form controls remain comfortably sized", () => {
  const fixedPixelSizes = [...styles.matchAll(/font-size:\s*(\d+)px/g)].map((match) => Number(match[1]));
  assert.ok(fixedPixelSizes.length > 20);
  assert.equal(fixedPixelSizes.filter((size) => size < 12).length, 0);
  assert.match(styles, /\.detail-facts small[^}]*font-size:\s*12px/);
  assert.match(styles, /\.contract-identity small[^}]*font-size:\s*12px/);
  assert.match(styles, /\.form-field input[^}]*font-size:\s*14px/);
  assert.match(styles, /\.form-field input, \.form-field select \{ height:\s*44px/);
  assert.match(styles, /\.picker-trigger[^}]*height:\s*44px[^}]*font-size:\s*14px/);
});

test("status colours remain semantic and independent from the chosen accent", () => {
  assert.match(styles, /--success-bg:/);
  assert.match(styles, /\.badge\.direct, \.badge\.complete[^}]*var\(--success\)[^}]*var\(--success-bg\)/);
  assert.match(styles, /\.badge\.incomplete[^}]*var\(--amber\)[^}]*var\(--amber-bg\)/);
  assert.match(styles, /\.button\.danger[^}]*var\(--danger\)[^}]*var\(--danger-bg\)/);
});
