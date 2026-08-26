import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { emptyWorkspaceState } from "../src/model.js";
import { OBJECT_KINDS, parseRouteHash, routeExists, titleForRoute } from "../src/navigation.js";

const app = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const index = fs.readFileSync(new URL("../src/index.html", import.meta.url), "utf8");
const styles = fs.readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

test("Intrinsic Templates have a dedicated workspace route", () => {
  const route = parseRouteHash("#/intrinsics");
  assert.deepEqual(route, { kind: OBJECT_KINDS.WORKSPACE, id: "intrinsics" });
  assert.equal(routeExists(emptyWorkspaceState(), route), true);
  assert.equal(titleForRoute(emptyWorkspaceState(), route), "Intrinsic Templates");
  assert.match(app, /intrinsics: renderIntrinsicTemplates/);
  assert.match(index, /href="#\/intrinsics"[^>]*data-view="intrinsics"/);
  assert.match(index, /id="intrinsic-template-count"/);
});

test("ordinary Instance navigation stays user-only while Intrinsic Bases remain reachable", () => {
  assert.match(app, /document\.querySelector\("#instance-count"\)\.textContent = userInstances\(\)\.length/);
  assert.match(app, /function renderInstances\(\)[\s\S]*const instances = userInstances\(\)/);
  assert.match(app, /function renderBases\(\)[\s\S]*<h2>Intrinsic Bases<\/h2>[\s\S]*routeHash\("base", template\.id\)/);
  assert.match(app, /function renderIntrinsicTemplateDetail\(template\)[\s\S]*routeHash\("base", template\.id\)/);
});

test("ordinary hierarchy and manual creation flows exclude Intrinsic Templates", () => {
  assert.match(app, /function isIntrinsicTemplate\(template\)/);
  assert.match(app, /function userTemplates\(\)[\s\S]*!isIntrinsicTemplate\(template\)/);
  assert.match(app, /function userTemplateRoots\(\)/);
  assert.match(app, /function renderTreeNode\(template[\s\S]*userTemplateChildren\(template\.id\)/);
  assert.match(app, /function openInstanceForm\(instance[\s\S]*const templates = userTemplates\(\)/);
  assert.match(app, /Intrinsic Instances are created and maintained automatically/);
  assert.match(app, /Intrinsic Templates are system-managed and read-only/);
  assert.doesNotMatch(app, /intrinsicKey\s*===\s*["'](?:Time|Location|Date|Address)["']/);
});

test("Intrinsic Templates are presented as independent conceptual chains", () => {
  assert.match(app, /function intrinsicConceptRank\(template\)/);
  assert.match(app, /Year → Quarter → Month → Date/);
  assert.match(app, /Country → State \/ Province → City → Address/);
  assert.match(app, /derived containment, not Template inheritance/);
  assert.match(styles, /\.intrinsic-concept-chain/);
  assert.match(styles, /\.system-managed-badge/);
});

test("Temporal and Location values use guided authoritative editors", () => {
  assert.match(app, /field\.type === "temporal"[\s\S]*data-temporal-editor/);
  assert.match(app, /name="temporalDateValue" type="date"/);
  assert.match(app, /name="temporalDateTimeValue" type="datetime-local"/);
  assert.match(app, /value = canonical \? \{ value: canonical, precision \} : null/);
  assert.match(app, /field\.type === "location"[\s\S]*name="locationAddressLine"[\s\S]*name="locationCity"[\s\S]*name="locationRegion"[\s\S]*name="locationCountry"/);
  assert.match(app, /No mapping provider is configured/);
  assert.match(app, /value = \{ label, addressLine, city, region, postalCode, country/);
  assert.match(app, /if \(valueType === "temporal"\)/);
  assert.match(app, /if \(valueType === "location"\)/);
});

test("Embedded Bases expose arbitrary depth and explain shortest paths", () => {
  assert.match(app, /data-relationship-depth="\$\{Number\(scope\.depth \?\? 1\)\}"/);
  assert.match(app, /shortestRelationshipPathsByInstance/);
  assert.match(app, /relationshipPathsByInstance/);
  assert.match(app, /Direct relationships/);
  assert.match(app, /relationship steps away/);
  assert.match(app, /Why \$\{paths\.length === 1 \? "this Instance appears" : "these Instances appear"\}/);
  assert.match(styles, /\.embedded-depth-group/);
  assert.match(styles, /\.relationship-path-arrow/);
});
