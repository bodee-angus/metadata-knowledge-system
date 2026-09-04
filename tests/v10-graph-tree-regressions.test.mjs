import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const application = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");

test("Template deletion prunes stale left-tree expansion state before rerendering", () => {
  assert.match(application, /liveTemplateIds = new Set\(state\.templates\.map/);
  assert.match(application, /if \(!liveTemplateIds\.has\(templateId\)\) expandedTemplates\.delete\(templateId\)/);
  assert.match(application, /operation\.kind === "deleteTemplate"\) expandedTemplates\.delete\(operation\.templateId\)/);
});
