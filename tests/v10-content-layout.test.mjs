import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const application = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const styles = fs.readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

test("section headings do not append helper copy as exponent text", () => {
  const sectionHeadingMarkup = application.split("\n").filter((line) => line.includes('class="section-heading"')).join("\n");
  assert.doesNotMatch(sectionHeadingMarkup, /<\/h2><p>/);
  assert.doesNotMatch(styles, /\.section-heading\s*>\s*div:last-child/);
  assert.doesNotMatch(styles, /\.section-heading\s+p\s*\{/);
  assert.match(styles, /\.section-heading\s*>\s*div\s*\+\s*div\s*\{[^}]*display:\s*flex/);
});

test("Field Registry and global Instances use the page height instead of nested vertical scrollers", () => {
  assert.match(application, /class="table-shell"><table/);
  assert.match(application, /class="base-table-shell grouped-base-shell global-instances-shell"/);
  assert.match(styles, /\.table-shell, \.global-instances-shell\s*\{[^}]*max-height:\s*none/);
});
