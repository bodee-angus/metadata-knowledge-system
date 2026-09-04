import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const app = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const index = fs.readFileSync(new URL("../src/index.html", import.meta.url), "utf8");
const styles = fs.readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

test("Function Fields expose a guided, contract-aware formula builder", () => {
  assert.match(app, /const FUNCTION_OPERATIONS = Object\.freeze\(\[/);
  assert.match(app, /value: "duration_between"[\s\S]*value: "date_add"[\s\S]*value: "add"[\s\S]*value: "count"/);
  assert.match(app, /functionCandidateFields\(field, attachTemplateId\)[\s\S]*effectiveTemplateFields\(state, attachTemplateId\)/);
  assert.match(app, /class="function-builder" data-function-builder/);
  assert.match(app, /Build a read-only value from Fields in the same Instance\./);
  assert.match(app, /name: "formulaOperation"[\s\S]*dataAttributes: "data-function-operation"[\s\S]*searchLabel: "Search calculations"/);
  assert.match(app, /name: `formulaArg\$\{index\}`[\s\S]*Choose a Field from the same Instance contract\./);
  assert.match(app, /type="hidden" name="resultType" value="\$\{escapeAttr\(operation\.resultType\)\}"/);
  assert.match(app, /event\.target\.matches\("\[data-field-type\]"\)[\s\S]*updateFunctionFormulaControl\(form, event\.target\.value\)/);
  assert.match(app, /event\.target\.matches\("\[data-function-operation\]"\)[\s\S]*updateFunctionFormulaControl\(form, "function", \{ operation: event\.target\.value, arguments: \[\] \}\)/);
  assert.match(app, /kind: existing \? "updateFunctionField" : "createFunctionField"/);
  assert.match(app, /name: "formulaUnit"[\s\S]*"milliseconds"[\s\S]*"weeks"/);
  assert.match(app, /const formulaArgs = args\.map\(\(fieldId\) => \(\{ kind: "field", fieldId \}\)\)/);
  assert.match(app, /formulaArgs\.push\(\{ kind: "literal", value: String\(data\.get\("formulaUnit"\)/);
});

test("calculated Instance and Base values are visibly read-only and retain calculation errors", () => {
  assert.match(app, /function instanceFieldRow\(instance, field\)[\s\S]*const calculated = field\.type === "function"/);
  assert.match(app, /renderValue\(field, value, record\?\.error\)/);
  assert.match(app, /calculated \? '<span class="calculated-badge">Calculated<\/span>' : `<button class="value-edit-button"/);
  assert.match(app, /function baseValueCell\(instance, field\)[\s\S]*renderValue\(field, record\?\.value \?\? null, record\?\.error\)/);
  assert.match(app, /\$\{calculated \? "" : `<button class="value-edit-button"/);
  assert.match(app, /if \(field\.type === "function"\) \{[\s\S]*Function Fields are calculated automatically from their input Fields\.[\s\S]*return;/);
});

test("Analytics is navigable and offers a guided source, grouping, measure, and chart form", () => {
  assert.match(index, /href="#\/analytics" data-route data-view="analytics"[^>]*><span>Analytics<\/span><span class="count" id="analysis-count">0<\/span>/);
  assert.match(app, /analytics: renderAnalytics/);
  assert.match(app, /route\.kind === OBJECT_KINDS\.ANALYSIS[\s\S]*renderAnalysisDetail\(object\)/);
  assert.match(app, /data-form="analysis"/);
  assert.match(app, /name: "sourceTemplateId"[\s\S]*dataAttributes: "data-analysis-source"/);
  assert.match(app, /includes Instances of this Template and every descendant Template/);
  assert.match(app, /class="analysis-builder" data-analysis-builder/);
  assert.match(app, /name: "groupMode"[\s\S]*dataAttributes: "data-analysis-group-mode"/);
  assert.match(app, /name: "measureOperation"[\s\S]*dataAttributes: "data-analysis-measure-operation"/);
  assert.match(app, /name: "chartType"[\s\S]*label: "Bar chart"[\s\S]*label: "Line chart"[\s\S]*label: "Table only"/);
  assert.match(app, /event\.target\.matches\("\[data-analysis-source\], \[data-analysis-group-mode\], \[data-analysis-measure-operation\]"\)[\s\S]*updateAnalysisDefinitionControls/);
  assert.match(app, /kind: existing \? "updateAnalysis" : "createAnalysis"/);
});

test("Analytics results provide charts, a data table, and complete detail actions", () => {
  assert.match(app, /function analysisChart\(result\)[\s\S]*role="img" aria-labelledby="analysis-chart-title"/);
  assert.match(app, /class="chart-bar \$\{positive \? "positive" : "negative"\}"/);
  assert.match(app, /const zeroX = valueX\(0\)/);
  assert.match(app, /class="chart-line"/);
  assert.match(app, /function analysisTable\(result\)[\s\S]*class="table-shell analytics-table"[\s\S]*<th>Group<\/th><th>Instances<\/th>/);
  assert.match(app, /Open Analysis <span>→<\/span>/);
  assert.match(app, /button\("Edit Analysis", "edit-analysis"/);
  assert.match(app, /button\("Delete Analysis", "delete-analysis"/);
  assert.match(app, /if \(action === "create-analysis"\) return openAnalysisForm\(\)/);
  assert.match(app, /if \(action === "edit-analysis"\) return openAnalysisForm/);
  assert.match(app, /if \(action === "delete-analysis"\) return reviewOperation/);
});

test("Template Hierarchy expand and collapse all is stateful and bound to its control", () => {
  assert.match(index, /id="toggle-template-tree"[^>]*aria-label="Expand all Templates"[^>]*aria-pressed="false"/);
  assert.match(app, /function expandableTemplateIds\(\)/);
  assert.match(app, /function updateTreeDisclosureControl\(\)[\s\S]*allExpanded[\s\S]*aria-pressed/);
  assert.match(app, /function toggleAllTemplateBranches\(\)[\s\S]*expandedTemplates\.delete\(id\)[\s\S]*expandedTemplates\.add\(id\)[\s\S]*renderTree\(\)/);
  assert.match(app, /treeDisclosureButton\?\.addEventListener\("click", toggleAllTemplateBranches\)/);
});

test("PDF attachment cards span the collection and retain a tall readable preview", () => {
  assert.match(app, /class="attachment-card \$\{kind === "pdf" \? "pdf-attachment" : ""\}"/);
  assert.match(styles, /\.attachment-card\.pdf-attachment \{ grid-column: 1 \/ -1; \}/);
  assert.match(styles, /\.attachment-preview\.pdf iframe \{[^}]*min-height:\s*680px;[^}]*height:\s*82vh;[^}]*max-height:\s*1100px/);
});
