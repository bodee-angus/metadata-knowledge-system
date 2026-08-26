import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const application = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");

function functionBody(name) {
  const start = application.indexOf(`function ${name}`);
  assert.notEqual(start, -1, `${name} must exist.`);
  const next = application.indexOf("\nfunction ", start + 10);
  return application.slice(start, next === -1 ? application.length : next);
}

test("every user Template page can create an Instance of that exact Template, while Intrinsic Templates remain guarded", () => {
  const detail = functionBody("renderTemplateDetail");
  const form = functionBody("openInstanceForm");

  assert.match(
    detail,
    /actions:[\s\S]*button\("Create Instance", "create-instance", \{ id: template\.id, primary: true/,
    "The persistent Template-page header must expose Create Instance with the viewed Template ID.",
  );
  assert.ok(
    detail.indexOf('button("Create Instance", "create-instance", { id: template.id, primary: true')
      < detail.indexOf("(childTemplates.length || instances.length)"),
    "The primary action must not depend on existing child Templates or Instances.",
  );
  assert.match(
    application,
    /if \(action === "create-instance"\) return openInstanceForm\(null, id\)/,
    "Clicking the Template action must pass its exact stable ID into the creation form.",
  );
  assert.match(form, /const selectedTemplateId = instance\?\.templateId \?\? templateId/);
  assert.match(
    form,
    /const templates = userTemplates\(\)/,
    "Manual Instance creation must offer only user-defined Templates.",
  );
  assert.match(
    form,
    /\(instance && isIntrinsicInstance\(instance\)\)[\s\S]*isIntrinsicTemplate\(state\.templates\.find/,
    "Intrinsic Templates and Instances must remain protected from manual creation or editing.",
  );
  assert.match(
    form,
    /searchablePicker\(\{ name: "templateId", items: templates, selected: selectedTemplateId/,
    "The Instance form must open with the viewed user Template selected rather than a generic default.",
  );
});

test("full and embedded Bases share the recursive, newest-first grouped renderer", () => {
  assert.match(application, /groupedBaseScope/);
  assert.match(application, /function groupedBaseRows\(node, columns, depth = 0, root = true\)/);
  assert.match(application, /node\.instances\.map\(\(instance\) => baseInstanceRow\(instance, columns, depth\)\)/);
  assert.match(application, /node\.children\.map\(\(child\) => groupedBaseRows\(child, columns, depth \+ 1, false\)\)/);
  assert.match(application, /function groupedBaseTable\(scope/);
  assert.match(application, /renderBase[\s\S]*groupedBaseTable\(scope\)/);
  assert.match(application, /renderEmbeddedBases[\s\S]*groupedBaseTable\(scope, \{ compact: true \}\)/);
  assert.match(application, /groupedBaseTable\(scope, \{ compact: true \}\)/, "Embedded Bases must keep the same grouped ordering path as full Bases.");
});

test("Instance pages derive only nonempty embedded Bases from authoritative inbound links", () => {
  assert.match(application, /function renderEmbeddedBases\(instance\) \{\s*const scopes = embeddedBaseScopes\(state, instance\.id\);\s*if \(!scopes\.length\) return "";/);
  assert.match(application, /renderInstanceDetail[\s\S]*\$\{renderEmbeddedBases\(instance\)\}/);
  assert.match(application, /relationshipFields\.map\(\(field\) => semanticName\("field", field/);
  assert.doesNotMatch(application, /prospective embedded|empty embedded Base/i);
});

test("Link definitions and value editors use searchable, descendant-aware target contracts", () => {
  assert.match(application, /Allowed target Template[\s\S]*searchablePicker\(\{ name: "allowedTargetTemplateId"/);
  assert.match(application, /required: linkType/);
  assert.match(application, /allowedTargetTemplateId: String\(data\.get\("allowedTargetTemplateId"\)/);
  assert.ok((application.match(/eligibleLinkTargets\(state, field\)/g) ?? []).length >= 2, "Link and List of links must both use constrained candidates");
  assert.match(application, /searchLabel: `Search \$\{targetTemplate\.name\} Instances`/);
  assert.match(application, /Choose an allowed target Template first/);
  assert.match(application, /canSave = Boolean\(targetTemplate\)/);
});

test("the dedicated Field view can move each direct introduction through governed preview", () => {
  assert.match(application, /Direct introductions/);
  assert.match(application, /button\("Move introduction", "move-field-introduction"/);
  assert.match(application, /fieldIntroductionDestinations\(state, fieldId, fromTemplateId\)/);
  assert.match(application, /name: "toTemplateId"[\s\S]*required: true[\s\S]*searchLabel: "Search Templates"/);
  assert.match(application, /kind: "moveFieldIntroduction"[\s\S]*fieldId: form\.dataset\.fieldId[\s\S]*fromTemplateId: form\.dataset\.fromTemplateId[\s\S]*toTemplateId:/);
  assert.match(application, /reviewOperation\(operation, \{ success: "Field introduction moved without losing values\." \}\)/);
});

test("completion is displayed as a live contract result and is not manually editable", () => {
  assert.match(application, /Every Field in an Instance contract contributes to automatic completion\./);
  assert.match(application, /Every Field contributes to automatic Instance completion\./);
  assert.match(application, /missing\.length \? `\$\{collectionLabel\(missing\.length, "Field value"\)\} remaining` : "Every Field has a value"/);
  assert.doesNotMatch(application, /name=["']completed["']/i);
  assert.doesNotMatch(application, /data-action=["'](?:mark|set)-(?:complete|incomplete)["']/i);
});
