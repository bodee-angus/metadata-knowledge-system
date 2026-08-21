import {
  FIELD_TYPES,
  SchemaBoundaryError,
  createRecordStore,
  recentRecords,
  workspaceSummary,
} from "./model.js";
import {
  OBJECT_KINDS,
  createNavigationCatalog,
  fieldRoleConceptId,
  fieldTypeConceptId,
  findCatalogObject,
  parseRouteHash,
  resolveFieldValueReference,
  routeHash,
} from "./navigation.js";
import {
  isDesktopRuntime,
  loadDesktopWorkspace,
  persistCompletion,
  persistInstanceNotes,
  persistInstanceValue,
  requestIntegrityAudit,
} from "./desktop.js";

const iconPaths = {
  alert: '<path d="M16 3 2.8 26h26.4L16 3Z"/><path d="M16 11v7"/><path d="M16 22h.01"/>',
  arrowLeft: '<path d="m20 7-9 9 9 9"/>',
  arrowRight: '<path d="m12 7 9 9-9 9"/>',
  bell: '<path d="M18 25H6l2-3v-7a4 4 0 0 1 8 0v7l2 3Z" transform="translate(4 -2)"/><path d="M14 26a2 2 0 0 0 4 0"/>',
  check: '<path d="m6 16 6 6L26 8"/>',
  chevron: '<path d="m12 8 8 8-8 8"/>',
  database: '<ellipse cx="16" cy="7" rx="10" ry="4"/><path d="M6 7v9c0 2.2 4.5 4 10 4s10-1.8 10-4V7"/><path d="M6 16v9c0 2.2 4.5 4 10 4s10-1.8 10-4v-9"/>',
  edit: '<path d="m5 23-1 5 5-1L25 11l-4-4L5 23Z"/><path d="m18 10 4 4"/>',
  external: '<path d="M18 5h9v9"/><path d="m27 5-13 13"/><path d="M24 18v8H6V8h8"/>',
  fields: '<path d="M9 7h18M9 16h18M9 25h18"/><path d="M4.5 7h.01M4.5 16h.01M4.5 25h.01"/>',
  file: '<path d="M8 3h11l6 6v20H8V3Z"/><path d="M19 3v7h6"/><path d="M12 17h9M12 22h9"/>',
  filter: '<path d="M4 6h24L19 16v9l-6 3V16L4 6Z"/>',
  folder: '<path d="M3 8h10l3 3h13v15H3V8Z"/>',
  home: '<path d="m4 15 12-10 12 10"/><path d="M7 13v15h18V13M13 28v-9h6v9"/>',
  link: '<path d="M13 19 9 23a5 5 0 0 1-7-7l5-5a5 5 0 0 1 7 0" transform="translate(6 -1)"/><path d="m13 13 6 6"/><path d="m19 13 4-4a5 5 0 0 1 7 7l-5 5a5 5 0 0 1-7 0" transform="translate(-6 -1)"/>',
  lock: '<rect x="7" y="14" width="18" height="14" rx="3"/><path d="M11 14V9a5 5 0 0 1 10 0v5"/><path d="M16 20v3"/>',
  more: '<path d="M7 16h.01M16 16h.01M25 16h.01"/>',
  plus: '<path d="M16 6v20M6 16h20"/>',
  refresh: '<path d="M26 10V4l-3 3a12 12 0 1 0 3.7 12"/>',
  search: '<circle cx="14" cy="14" r="9"/><path d="m21 21 7 7"/>',
  shield: '<path d="M16 3 27 7v8c0 7-4.6 11.4-11 14-6.4-2.6-11-7-11-14V7l11-4Z"/><path d="m10 16 4 4 8-9"/>',
  sun: '<circle cx="16" cy="16" r="5"/><path d="M16 2v4M16 26v4M2 16h4M26 16h4M6 6l3 3M23 23l3 3M26 6l-3 3M9 23l-3 3"/>',
  template: '<rect x="4" y="5" width="10" height="10" rx="2"/><rect x="18" y="5" width="10" height="10" rx="2"/><rect x="4" y="19" width="10" height="10" rx="2"/><path d="M18 24h10M23 19v10"/>',
  timeline: '<path d="M8 4v24M8 9h11M8 22h15"/><circle cx="8" cy="9" r="2"/><circle cx="8" cy="22" r="2"/>',
  x: '<path d="m8 8 16 16M24 8 8 24"/>',
};

const icon = (name, label = "") => `<span class="icon"${label ? ` aria-label="${label}"` : ""}><svg viewBox="0 0 32 32" aria-hidden="true">${iconPaths[name] || iconPaths.more}</svg></span>`;
const escapeHtml = (value) => String(value ?? "").replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);

const contentPanel = document.querySelector("#content-panel");
const contextPanel = document.querySelector("#context-panel");
const modalLayer = document.querySelector("#modal-layer");
const toastStack = document.querySelector("#toast-stack");
let store = createRecordStore();
let activeTemplate = store.template;
let activeWorkspaceSummary = workspaceSummary;
let navigationCatalog = createNavigationCatalog(activeTemplate, store.instance, recentRecords);
let desktopSession = {
  active: false,
  databasePath: "",
  persistent: false,
};

let currentRoute = parseRouteHash(window.location.hash);
let currentView = currentRoute.kind === OBJECT_KINDS.WORKSPACE ? currentRoute.id : "record";
let auditRunning = false;

function applyDesktopBootstrap(bootstrap) {
  if (!bootstrap) return;
  store = createRecordStore(bootstrap.template, bootstrap.instance);
  activeTemplate = bootstrap.template;
  activeWorkspaceSummary = bootstrap.summary;
  navigationCatalog = createNavigationCatalog(activeTemplate, store.instance, recentRecords);
  desktopSession = {
    active: true,
    databasePath: bootstrap.databasePath,
    persistent: bootstrap.persistent,
  };
}

function databaseFilename() {
  if (!desktopSession.databasePath) return "Browser demonstration state";
  return desktopSession.databasePath.split(/[\\/]/).pop();
}

function hydrateStaticIcons(root = document) {
  root.querySelectorAll("[data-icon]").forEach((node) => {
    node.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true">${iconPaths[node.dataset.icon] || iconPaths.more}</svg>`;
  });
}

function updateNavigationSelection() {
  const owningWorkspace = {
    [OBJECT_KINDS.BASE]: "templates",
    [OBJECT_KINDS.CONCEPT]: "fields",
    [OBJECT_KINDS.FIELD]: "fields",
    [OBJECT_KINDS.INSTANCE]: "record",
    [OBJECT_KINDS.SOURCE]: "sources",
    [OBJECT_KINDS.TEMPLATE]: "templates",
  }[currentRoute.kind] ?? currentView;
  document.querySelectorAll(".nav-item").forEach((button) => button.classList.toggle("active", button.dataset.view === owningWorkspace));
  document.querySelector("#navigate-back")?.toggleAttribute("disabled", window.history.length <= 1);
}

function refreshNavigationCatalog() {
  const state = store.read();
  navigationCatalog = createNavigationCatalog(activeTemplate, {
    ...store.instance,
    notes: state.notes,
    values: state.values,
  }, recentRecords);
}

function navigateTo(kind, id, { replace = false } = {}) {
  currentRoute = { kind, id };
  if (kind === OBJECT_KINDS.WORKSPACE) currentView = id;
  const nextHash = routeHash(kind, id);
  if (window.location.hash !== nextHash) {
    window.history[replace ? "replaceState" : "pushState"]({ kind, id }, "", nextHash);
  }
  updateNavigationSelection();
  render();
}

function setView(view) {
  navigateTo(OBJECT_KINDS.WORKSPACE, view);
}

function objectLink(target, label = target?.name, className = "object-link", iconName = "") {
  if (!target?.kind || !target?.id) return escapeHtml(label ?? "");
  return `<a class="${escapeHtml(className)}" href="${escapeHtml(routeHash(target.kind, target.id))}" data-object-kind="${escapeHtml(target.kind)}" data-object-id="${escapeHtml(target.id)}">${iconName ? icon(iconName) : ""}<span>${escapeHtml(label ?? target.name)}</span></a>`;
}

function pageHeader({ breadcrumb, title, badges = "", actions = "" }) {
  return `
    <div class="breadcrumb">${breadcrumb}</div>
    <div class="page-header">
      <div class="page-title-wrap">
        <h1>${escapeHtml(title)}</h1>
        ${badges ? `<div class="title-meta">${badges}</div>` : ""}
      </div>
      ${actions ? `<div class="header-actions">${actions}</div>` : ""}
    </div>`;
}

function valueIsBlank(value) {
  return value === "" || value === null || value === undefined || (Array.isArray(value) && value.length === 0);
}

function renderLink(value, definition) {
  const target = resolveFieldValueReference(navigationCatalog, definition, value);
  return objectLink(target, target?.name ?? value?.name ?? value, "link-chip", "link");
}

function renderFieldValue(definition, value) {
  if (valueIsBlank(value)) {
    return `<span class="add-value${definition.required ? " required" : ""}">${icon("plus")} ${definition.required ? "Required value missing" : "Add value"}</span>`;
  }
  if (definition.type === FIELD_TYPES.LINK) return renderLink(value, definition);
  if (definition.type === FIELD_TYPES.LINK_LIST) return `<span class="link-list">${value.map((entry) => renderLink(entry, definition)).join("")}</span>`;
  if (definition.type === FIELD_TYPES.CHECKBOX) return `<span class="badge ${value ? "success" : "incomplete"}">${icon(value ? "check" : "x")} ${value ? "Complete" : "Incomplete"}</span>`;
  if (definition.type === FIELD_TYPES.NUMBER) return `<span class="numeric">${Number(value).toLocaleString("en-US")}</span>`;
  return escapeHtml(value);
}

function renderFieldRow(definition, value) {
  const readonly =
    definition.readOnly ||
    definition.role === "System Field" ||
    definition.role === "Subtype Generating Field";
  const navigableValue = !valueIsBlank(value) && [FIELD_TYPES.LINK, FIELD_TYPES.LINK_LIST].includes(definition.type);
  return `
    <div class="field-row${readonly ? " readonly" : ""}" data-field-row="${escapeHtml(definition.key)}">
      <div class="field-label" title="Field identity is governed by ${escapeHtml(definition.origin)}">
        ${objectLink({ kind: OBJECT_KINDS.FIELD, id: definition.key, name: definition.name }, definition.name, "field-name-link")}
        ${definition.required ? '<span class="required-star" title="Required">●</span>' : ""}
        <span class="field-lock">${icon("lock", "Locked Field name")}</span>
      </div>
      <div class="field-value${valueIsBlank(value) ? " muted-value" : ""}">
        ${readonly || navigableValue
          ? renderFieldValue(definition, value)
          : `<button class="value-button" type="button" data-edit-field="${escapeHtml(definition.key)}">${renderFieldValue(definition, value)}</button>`}
      </div>
      ${readonly ? "" : `<button class="field-action" type="button" data-edit-field="${escapeHtml(definition.key)}" aria-label="Edit ${escapeHtml(definition.name)}">${icon("edit")}</button>`}
    </div>`;
}

function renderRecord() {
  const state = store.read();
  const validation = store.validate();
  const groupOrder = ["System", "Provenance", "Classification", "Relationships", "Permit"];
  const groupDescriptions = {
    System: "Governed identity",
    Provenance: "Source and origin",
    Classification: "Inherited classification",
    Relationships: "Linked records",
    Permit: "Credential-specific facts",
  };
  const groups = new Map(groupOrder.map((name) => [name, []]));
  activeTemplate.fields.forEach((definition) => groups.get(definition.group)?.push(definition));

  contentPanel.innerHTML = `
    ${pageHeader({
      breadcrumb: `<button data-view-link="record">Instances</button><span>/</span>${objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.BASE, "Document"), "Document", "breadcrumb-link")}<span>/</span>${objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.BASE, "Temporary Trip Permit"), "Temporary Trip Permit", "breadcrumb-link")}`,
      title: state.name,
      badges: `${objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.BASE, "Temporary Trip Permit"), "Temporary Trip Permit", "badge accent object-badge")}<span class="badge ${state.values.completedNote ? "complete" : "incomplete"}">${state.values.completedNote ? "Complete" : "Incomplete"}</span>${objectLink({ kind: OBJECT_KINDS.TEMPLATE, id: activeTemplate.id, name: activeTemplate.name }, `Template v${activeTemplate.version}`, "badge object-badge")}${desktopSession.persistent ? '<span class="badge success">Saved locally</span>' : '<span class="badge warning">Browser demonstration</span>'}`,
      actions: `<button class="button" id="open-source" type="button">${icon("file")} Open source</button><button class="button primary" id="complete-record" type="button">${icon(state.values.completedNote ? "refresh" : "check")} ${state.values.completedNote ? "Reopen record" : "Complete record"}</button><button class="button subtle" type="button" aria-label="More actions">${icon("more")}</button>`,
    })}
    <div class="governance-banner">
      <span class="icon-wrap">${icon("lock")}</span>
      <div><strong>Schema governed by ${objectLink({ kind: OBJECT_KINDS.TEMPLATE, id: activeTemplate.id, name: activeTemplate.name }, activeTemplate.name, "inline-object-link")}</strong><p>Field identity and order are locked. Edit values here or enter the Template workspace for a planned structural change.</p></div>
      <button class="button" id="view-template" type="button">${icon("template")} View Template</button>
    </div>
    ${groupOrder.map((group) => `
      <section class="section-card">
        <div class="section-heading"><h2>${escapeHtml(group)}</h2><span class="section-hint">${escapeHtml(groupDescriptions[group])}</span></div>
        ${groups.get(group).map((definition) => renderFieldRow(definition, state.values[definition.key])).join("")}
      </section>`).join("")}
    <section class="section-card notes-card">
      <div class="section-heading"><h2>Notes</h2><span class="section-hint">Explanation and commentary</span></div>
      <textarea class="notes-editor" id="notes-editor" spellcheck="true" placeholder="Add interpretation or context that does not belong in a reusable Field.">${escapeHtml(state.notes)}</textarea>
    </section>`;

  contextPanel.innerHTML = renderRecordContext(validation);
  bindRecordEvents();
}

function renderRecordContext(validation) {
  return `
    <section class="context-block">
      <h3>${icon("shield")} Record integrity</h3>
      <div class="context-card">
        <div class="integrity-summary">
          <div class="integrity-score">
            <div class="score-ring"><span>82%</span></div>
            <div class="integrity-copy"><strong>${validation.missing.length} completion blockers</strong><span>The schema is valid. Required relationships remain unresolved.</span></div>
          </div>
          <ul class="issue-list">${validation.missing.map((item) => `<li><span class="issue-dot"></span><span>${objectLink({ kind: OBJECT_KINDS.FIELD, id: item.key, name: item.name }, item.name, "quiet-object-link")} requires a linked Instance.</span></li>`).join("")}</ul>
        </div>
        <div class="context-card-footer"><button class="button" id="review-blockers" type="button">Review completion blockers</button></div>
      </div>
    </section>
    <section class="context-block">
      <h3>${icon("database")} Workspace storage</h3>
      <div class="context-card integrity-summary">
        <div class="storage-status"><span class="health-pulse"></span><div><strong>${desktopSession.persistent ? "Persistent local database" : "Temporary browser session"}</strong><span>${escapeHtml(databaseFilename())}</span></div></div>
        <p class="storage-copy">${desktopSession.persistent ? "Ordinary value edits, Notes, completion decisions, and audit entries survive application restarts." : "Install the Windows alpha to exercise governed persistence."}</p>
      </div>
    </section>
    <section class="context-block">
      <h3>${icon("file")} Source evidence</h3>
      <div class="context-card source-preview">
        <div class="source-icon">PDF</div>
        <div class="source-copy"><strong>${objectLink(navigationCatalog.sources[0], store.instance.source.name, "inline-object-link")}</strong><span>${escapeHtml(store.instance.source.kind)} · ${escapeHtml(store.instance.source.size)}</span></div>
        <button class="icon-button" id="source-external" type="button" aria-label="Open source">${icon("external")}</button>
      </div>
    </section>
    <section class="context-block">
      <h3>${icon("link")} Related records</h3>
      <div class="context-card"><ul class="relation-list">
        <li><span class="relation-avatar">NT</span><span class="relation-copy"><strong>${objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.INSTANCE, "Northland Transport Authority"), "Northland Transport Authority", "inline-object-link")}</strong><span>${objectLink({ kind: OBJECT_KINDS.FIELD, id: "documentIssuer", name: "Document Issuer" }, "Document Issuer", "quiet-object-link")}</span></span></li>
        <li><span class="relation-avatar">12</span><span class="relation-copy"><strong>${objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.INSTANCE, "Tractor 12 4581"), "Tractor 12 4581", "inline-object-link")}</strong><span>${objectLink({ kind: OBJECT_KINDS.FIELD, id: "permittedEquipment", name: "Permitted Equipment" }, "Permitted Equipment", "quiet-object-link")}</span></span></li>
        <li><span class="relation-avatar">AF</span><span class="relation-copy"><strong>${objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.INSTANCE, "Aster Freight Demonstration"), "Aster Freight Demonstration", "inline-object-link")}</strong><span>${objectLink({ kind: OBJECT_KINDS.FIELD, id: "carrier", name: "Carrier" }, "Carrier", "quiet-object-link")}</span></span></li>
      </ul></div>
    </section>
    <section class="context-block">
      <h3>${icon("timeline")} Activity</h3>
      <ul class="activity-list">
        <li><span class="activity-mark"></span><span class="activity-copy"><strong>Prototype values prepared</strong><time>Just now</time></span></li>
        <li><span class="activity-mark"></span><span class="activity-copy">Instance created from ${objectLink({ kind: OBJECT_KINDS.TEMPLATE, id: activeTemplate.id, name: activeTemplate.name }, activeTemplate.name, "inline-object-link")}<time>Today, 9:41 PM</time></span></li>
        <li><span class="activity-mark"></span><span class="activity-copy">Source PDF containerised<time>Today, 9:41 PM</time></span></li>
      </ul>
    </section>`;
}

function renderDetailRows(rows) {
  return `<dl class="detail-properties">${rows.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${value}</dd></div>`).join("")}</dl>`;
}

function renderFieldContract(fields) {
  return `<table class="template-fields"><thead><tr><th>Position</th><th>Field</th><th>Type</th><th>Role</th><th>Introduced by</th></tr></thead><tbody>
    ${fields.map((definition, index) => {
      const fieldTarget = { kind: OBJECT_KINDS.FIELD, id: definition.key, name: definition.name };
      const typeTarget = findCatalogObject(navigationCatalog, OBJECT_KINDS.CONCEPT, fieldTypeConceptId(definition.type));
      const roleTarget = findCatalogObject(navigationCatalog, OBJECT_KINDS.CONCEPT, fieldRoleConceptId(definition.role));
      const originTarget = findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, definition.origin);
      return `<tr><td>${index + 1}</td><td class="record-name">${objectLink(fieldTarget, definition.name, "table-object-link", "fields")}</td><td>${objectLink(typeTarget, typeTarget?.name ?? definition.type, "table-object-link")}</td><td>${objectLink(roleTarget, definition.role, "role-pill object-role-link")}</td><td>${objectLink(originTarget, definition.origin, "table-object-link")}</td></tr>`;
    }).join("")}
  </tbody></table>`;
}

function renderFieldDetail(fieldKey) {
  const definition = findCatalogObject(navigationCatalog, OBJECT_KINDS.FIELD, fieldKey);
  if (!definition) return renderMissingObject("Field", fieldKey);
  const state = store.read();
  const value = state.values[definition.key];
  const populated = !valueIsBlank(value);
  const origin = findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, definition.origin);
  const usedTemplate = findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, activeTemplate.id);
  const fieldType = findCatalogObject(navigationCatalog, OBJECT_KINDS.CONCEPT, fieldTypeConceptId(definition.type));
  const fieldRole = findCatalogObject(navigationCatalog, OBJECT_KINDS.CONCEPT, fieldRoleConceptId(definition.role));

  contentPanel.innerHTML = `
    ${pageHeader({
      breadcrumb: `<button data-view-link="fields">Field Registry</button><span>/</span><span>${escapeHtml(definition.name)}</span>`,
      title: definition.name,
      badges: `${objectLink(fieldType, fieldType?.name, "badge object-badge")}${objectLink(fieldRole, fieldRole?.name, "badge accent object-badge")}<span class="badge">Position ${definition.position}</span>`,
      actions: `<button class="button" data-object-kind="${OBJECT_KINDS.TEMPLATE}" data-object-id="${escapeHtml(activeTemplate.id)}">${icon("template")} View Template usage</button>`,
    })}
    <section class="definition-hero">
      <span class="definition-icon">${icon("fields")}</span>
      <div><span class="eyebrow">Canonical Field definition</span><p>${escapeHtml(definition.definition || "No definition has been supplied.")}</p></div>
    </section>
    <section class="section-card">
      <div class="section-heading"><h2>Registry properties</h2><span class="section-hint">Stable schema identity</span></div>
      ${renderDetailRows([
        ["Field Type", objectLink(fieldType, fieldType?.name ?? definition.type, "inline-object-link")],
        ["Field Role", objectLink(fieldRole, fieldRole?.name ?? definition.role, "inline-object-link")],
        ["Introduced By", objectLink(origin, definition.origin, "inline-object-link")],
        ["Required here", definition.required ? '<span class="badge warning">Required</span>' : '<span class="badge">Optional</span>'],
        ["Instance editing", definition.readOnly || definition.role !== "Ordinary Field" ? '<span class="badge incomplete">Governed</span>' : '<span class="badge success">Value editable</span>'],
      ])}
    </section>
    <section class="section-card">
      <div class="section-heading"><h2>Template usage</h2><span class="section-hint">Templates currently loaded in this Alpha</span></div>
      <div class="usage-row"><div>${objectLink(usedTemplate, activeTemplate.name, "usage-object-link", "template")}<span>Position ${definition.position} of ${activeTemplate.fields.length}</span></div><span class="badge ${populated ? "success" : "warning"}">${populated ? "Populated" : "Blank"}</span></div>
    </section>
    <section class="section-card">
      <div class="section-heading"><h2>Instance usage</h2><span class="section-hint">Current workspace</span></div>
      <div class="usage-row"><div>${objectLink({ kind: OBJECT_KINDS.INSTANCE, id: store.instance.id, name: store.instance.name }, store.instance.name, "usage-object-link", "database")}<span>${populated ? "Stores a value for this Field" : "Field is present but blank"}</span></div>${populated ? renderFieldValue(definition, value) : '<span class="add-value">Blank</span>'}</div>
    </section>`;

  contextPanel.innerHTML = `
    <section class="context-block"><h3>${icon("shield")} Authority</h3><div class="context-card integrity-summary"><p class="template-definition" style="margin:0">The Field Registry governs this name, type, role, introducer, and definition. Instance pages may alter permitted values only.</p></div></section>
    <section class="context-block"><h3>${icon("link")} Navigate</h3><div class="context-card"><ul class="relation-list">
      <li><span class="relation-avatar">T</span><span class="relation-copy"><strong>${objectLink(origin, definition.origin, "inline-object-link")}</strong><span>Introducing Template</span></span></li>
      <li><span class="relation-avatar">U</span><span class="relation-copy"><strong>${objectLink(usedTemplate, activeTemplate.name, "inline-object-link")}</strong><span>Uses this Field</span></span></li>
    </ul></div></section>`;
  bindViewLinks();
}

function renderTemplateDetail(templateId, workspaceMode = false) {
  const template = findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, templateId);
  if (!template) return renderMissingObject("Template", templateId);
  const loaded = template.id === activeTemplate.id;
  const parent = template.parent ? findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, template.parent) : null;
  const baseName = template.name === "Base Template" ? "" : template.name.replace(/ Template$/, "");
  const associatedBase = baseName ? findCatalogObject(navigationCatalog, OBJECT_KINDS.BASE, baseName) : null;
  const children = navigationCatalog.templates.filter((candidate) => candidate.parent === template.name);
  const introducedFields = activeTemplate.fields.filter((definition) => definition.origin === template.name);

  contentPanel.innerHTML = `
    ${pageHeader({
      breadcrumb: `<button data-view-link="templates">Templates</button><span>/</span><span>${escapeHtml(template.name)}</span>`,
      title: template.name,
      badges: `<span class="badge accent">Template</span><span class="badge ${loaded ? "success" : ""}">${loaded ? `Loaded contract · v${activeTemplate.version}` : "Definition catalog"}</span>`,
      actions: loaded ? `<button class="button" id="edit-definition" type="button">${icon("edit")} Edit definition</button><button class="button primary" id="plan-field" type="button">${icon("plus")} Plan Field addition</button>` : "",
    })}
    <section class="definition-hero">
      <span class="definition-icon">${icon("template")}</span>
      <div><span class="eyebrow">Template definition</span><p>${escapeHtml(template.definition)}</p></div>
    </section>
    <section class="section-card">
      <div class="section-heading"><h2>Template relationships</h2><span class="section-hint">Classification structure</span></div>
      ${renderDetailRows([
        ["Parent Template", parent ? objectLink(parent, parent.name, "inline-object-link") : "None"],
        ["Associated Base", associatedBase ? objectLink(associatedBase, associatedBase.name, "inline-object-link") : "None"],
        ["Child Templates", children.length ? children.map((child) => objectLink(child, child.name, "inline-object-link")).join('<span class="link-separator">, </span>') : "None loaded"],
        ["Instances", loaded ? objectLink({ kind: OBJECT_KINDS.INSTANCE, id: store.instance.id, name: store.instance.name }, store.instance.name, "inline-object-link") : "None loaded"],
      ])}
    </section>
    <section class="section-card">
      <div class="section-heading"><h2>${loaded ? "Exact ordered Field contract" : "Fields introduced here and reused by the loaded contract"}</h2><span class="section-hint">${loaded ? activeTemplate.fields.length : introducedFields.length} Fields</span></div>
      ${loaded ? renderFieldContract(activeTemplate.fields) : introducedFields.length ? renderFieldContract(introducedFields) : '<div class="empty-detail">No loaded Field currently identifies this Template as its introducer.</div>'}
    </section>`;

  contextPanel.innerHTML = `
    <section class="context-block"><h3>${icon("template")} Classification</h3><div class="context-card"><ul class="relation-list">
      ${parent ? `<li><span class="relation-avatar">P</span><span class="relation-copy"><strong>${objectLink(parent, parent.name, "inline-object-link")}</strong><span>Direct parent</span></span></li>` : ""}
      ${associatedBase ? `<li><span class="relation-avatar">B</span><span class="relation-copy"><strong>${objectLink(associatedBase, associatedBase.name, "inline-object-link")}</strong><span>Associated Base</span></span></li>` : ""}
      ${loaded ? `<li><span class="relation-avatar">1</span><span class="relation-copy"><strong>${objectLink({ kind: OBJECT_KINDS.INSTANCE, id: store.instance.id, name: store.instance.name }, store.instance.name, "inline-object-link")}</strong><span>Managed Instance</span></span></li>` : ""}
    </ul></div></section>
    <section class="context-block"><h3>${icon("shield")} Structural rule</h3><div class="context-card integrity-summary"><p class="template-definition" style="margin:0">Fields retain stable identities and exact order. Structural changes begin here as reviewed migration plans.</p></div></section>`;

  if (loaded) {
    contentPanel.querySelector("#plan-field")?.addEventListener("click", openFieldPlan);
    contentPanel.querySelector("#edit-definition")?.addEventListener("click", () => showToast("Definition editing will use the same plan and authorisation boundary."));
  }
  bindViewLinks();
}

function renderBaseDetail(baseId) {
  const base = findCatalogObject(navigationCatalog, OBJECT_KINDS.BASE, baseId);
  if (!base) return renderMissingObject("Base", baseId);
  const template = findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, base.templateName);
  const classificationFields = activeTemplate.fields.filter((definition) => {
    if (definition.key === "element") return store.read().values[definition.key] === base.name;
    if (definition.role !== "Subtype Generating Field") return false;
    return store.read().values[definition.key] === base.name;
  });

  contentPanel.innerHTML = `
    ${pageHeader({
      breadcrumb: `<button data-view-link="templates">Bases</button><span>/</span><span>${escapeHtml(base.name)}</span>`,
      title: `${base.name} Base`,
      badges: '<span class="badge accent">Classification and query view</span>',
    })}
    <section class="definition-hero"><span class="definition-icon">${icon("database")}</span><div><span class="eyebrow">Base purpose</span><p>Classifies records in the ${escapeHtml(base.name)} branch and provides a generated query view of matching Instances and relationships.</p></div></section>
    <section class="section-card"><div class="section-heading"><h2>Base relationships</h2><span class="section-hint">Generated from the Template hierarchy</span></div>${renderDetailRows([
      ["Associated Template", template ? objectLink(template, template.name, "inline-object-link") : escapeHtml(base.templateName)],
      ["Classification usage", classificationFields.length ? classificationFields.map((field) => objectLink({ kind: OBJECT_KINDS.FIELD, id: field.key, name: field.name }, field.name, "inline-object-link")).join('<span class="link-separator">, </span>') : "No loaded Instance currently stores this Base"],
    ])}</section>`;
  contextPanel.innerHTML = `<section class="context-block"><h3>${icon("shield")} Link rule</h3><div class="context-card integrity-summary"><p class="template-definition" style="margin:0">Ordinary Links target Instances. Only Element and Subtype Generating Fields may store a Base reference.</p></div></section>`;
  bindViewLinks();
}

function renderInstanceDetail(instanceId) {
  const instance = findCatalogObject(navigationCatalog, OBJECT_KINDS.INSTANCE, instanceId);
  if (!instance) return renderMissingObject("Instance", instanceId);
  if (instance.status === "loaded") {
    renderRecord();
    return;
  }
  contentPanel.innerHTML = `
    ${pageHeader({
      breadcrumb: `<button data-view-link="record">Instances</button><span>/</span><span>${escapeHtml(instance.name)}</span>`,
      title: instance.name,
      badges: `<span class="badge accent">${instance.status === "summary" ? "Catalogued" : "Referenced"} Instance</span><span class="badge warning">Summary only</span>`,
    })}
    <section class="definition-hero"><span class="definition-icon">${icon("database")}</span><div><span class="eyebrow">${instance.status === "summary" ? "Workspace catalogue entry" : "Relationship target"}</span><p>This Instance is known to the Alpha, but its complete Template contract and metadata have not yet been imported into the local workspace.</p></div></section>
    <section class="section-card"><div class="section-heading"><h2>Known classification</h2><span class="section-hint">Current Alpha catalogue</span></div>${renderDetailRows([
      ["Template", instance.templateName && instance.templateName !== "Referenced Instance" ? objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, instance.templateName), instance.templateName, "inline-object-link") : "Not yet known"],
      ["Prime Type", instance.element ? objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.BASE, instance.element), `${instance.element} Base`, "inline-object-link") : "Not yet known"],
    ])}</section>
    <section class="section-card"><div class="section-heading"><h2>Known incoming relationships</h2><span class="section-hint">From the loaded Instance</span></div>
      ${instance.referencedBy.map((field) => `<div class="usage-row"><div>${objectLink({ kind: OBJECT_KINDS.FIELD, id: field.key, name: field.name }, field.name, "usage-object-link", "fields")}<span>Incoming relationship from the loaded Instance</span></div>${objectLink({ kind: OBJECT_KINDS.INSTANCE, id: store.instance.id, name: store.instance.name }, store.instance.name, "inline-object-link")}</div>`).join("") || '<div class="empty-detail">No incoming relationship is loaded in this Alpha slice.</div>'}
    </section>`;
  contextPanel.innerHTML = `<section class="context-block"><h3>${icon("alert")} Alpha boundary</h3><div class="context-card integrity-summary"><p class="template-definition" style="margin:0">Navigation remains honest about incomplete data. The future importer will replace this summary with the canonical Instance, preserving the same stable route.</p></div></section>`;
  bindViewLinks();
}

function renderSourceDetail(sourceId) {
  const source = findCatalogObject(navigationCatalog, OBJECT_KINDS.SOURCE, sourceId);
  if (!source) return renderMissingObject("Source", sourceId);
  contentPanel.innerHTML = `
    ${pageHeader({ breadcrumb: `<button data-view-link="sources">Sources</button><span>/</span><span>${escapeHtml(source.name)}</span>`, title: source.name, badges: '<span class="badge accent">Source evidence</span><span class="badge warning">Fictional fixture</span>' })}
    <section class="definition-hero"><span class="definition-icon">${icon("file")}</span><div><span class="eyebrow">Source File</span><p>This fictional source demonstrates the Container relationship between an ordinary File and its governed wrapper Instance.</p></div></section>
    <section class="section-card"><div class="section-heading"><h2>Source properties</h2><span class="section-hint">Evidence relationship</span></div>${renderDetailRows([
      ["Format", escapeHtml(source.sourceKind)],
      ["Size", escapeHtml(source.size)],
      ["Wrapper Instance", objectLink({ kind: OBJECT_KINDS.INSTANCE, id: source.ownerInstanceId, name: source.ownerInstanceName }, source.ownerInstanceName, "inline-object-link")],
      ["Stored File", '<span class="badge warning">Fixture is not included</span>'],
    ])}</section>`;
  contextPanel.innerHTML = `<section class="context-block"><h3>${icon("file")} Source policy</h3><div class="context-card integrity-summary"><p class="template-definition" style="margin:0">The File remains ordinary source material. Its wrapper Instance supplies identity, metadata, relationships, and Notes.</p></div></section>`;
  bindViewLinks();
}

function renderConceptDetail(conceptId) {
  const concept = findCatalogObject(navigationCatalog, OBJECT_KINDS.CONCEPT, conceptId);
  if (!concept) return renderMissingObject("Schema concept", conceptId);
  const matchingFields = activeTemplate.fields.filter((field) => concept.category === "Field Type" ? fieldTypeConceptId(field.type) === concept.id : fieldRoleConceptId(field.role) === concept.id);
  contentPanel.innerHTML = `
    ${pageHeader({ breadcrumb: `<button data-view-link="fields">Field Registry</button><span>/</span><span>${escapeHtml(concept.category)}</span><span>/</span><span>${escapeHtml(concept.name)}</span>`, title: concept.name, badges: `<span class="badge accent">${escapeHtml(concept.category)}</span>` })}
    <section class="definition-hero"><span class="definition-icon">${icon("fields")}</span><div><span class="eyebrow">${escapeHtml(concept.category)} definition</span><p>${escapeHtml(concept.definition)}</p></div></section>
    <section class="section-card"><div class="section-heading"><h2>Fields using this ${escapeHtml(concept.category)}</h2><span class="section-hint">Loaded contract</span></div>
      ${matchingFields.map((field) => `<div class="usage-row"><div>${objectLink({ kind: OBJECT_KINDS.FIELD, id: field.key, name: field.name }, field.name, "usage-object-link", "fields")}${objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, field.origin), field.origin, "quiet-object-link usage-secondary-link")}</div>${objectLink({ kind: OBJECT_KINDS.TEMPLATE, id: activeTemplate.id, name: activeTemplate.name }, activeTemplate.name, "inline-object-link")}</div>`).join("") || '<div class="empty-detail">No loaded Field uses this concept.</div>'}
    </section>`;
  contextPanel.innerHTML = `<section class="context-block"><h3>${icon("shield")} Registry rule</h3><div class="context-card integrity-summary"><p class="template-definition" style="margin:0">Field Types govern storage contracts. Field Roles govern structural behaviour.</p></div></section>`;
  bindViewLinks();
}

function renderMissingObject(kind, identifier) {
  contentPanel.innerHTML = `${pageHeader({ breadcrumb: '<button data-view-link="home">Workspace</button><span>/</span><span>Missing target</span>', title: `${kind} unavailable`, badges: '<span class="badge incomplete">Unresolved</span>' })}<section class="definition-hero"><span class="definition-icon">${icon("alert")}</span><div><span class="eyebrow">Navigation target</span><p>The target ${escapeHtml(identifier)} is not present in the current Alpha catalog.</p></div></section>`;
  contextPanel.innerHTML = "";
  bindViewLinks();
}

function bindRecordEvents() {
  contentPanel.querySelectorAll("[data-edit-field]").forEach((button) => button.addEventListener("click", () => openFieldEditor(button.dataset.editField)));
  contentPanel.querySelector("#view-template")?.addEventListener("click", () => navigateTo(OBJECT_KINDS.TEMPLATE, activeTemplate.id));
  contentPanel.querySelector("#open-source")?.addEventListener("click", () => navigateTo(OBJECT_KINDS.SOURCE, navigationCatalog.sources[0].id));
  contextPanel.querySelector("#source-external")?.addEventListener("click", () => navigateTo(OBJECT_KINDS.SOURCE, navigationCatalog.sources[0].id));
  contentPanel.querySelector("#complete-record")?.addEventListener("click", () => {
    if (store.read().values.completedNote) void commitCompletion(false);
    else openCompletionReview();
  });
  contextPanel.querySelector("#review-blockers")?.addEventListener("click", openCompletionReview);
  contentPanel.querySelector("#notes-editor")?.addEventListener("change", async (event) => {
    const notes = event.target.value;
    try {
      const bootstrap = await persistInstanceNotes(store.instance.id, notes);
      if (bootstrap) applyDesktopBootstrap(bootstrap);
      else {
        store.updateNotes(notes);
        refreshNavigationCatalog();
      }
      renderRecord();
      showToast(desktopSession.persistent ? "Notes committed to the local workspace." : "Notes saved to the demonstration record.");
    } catch (error) {
      showToast(`Notes were not saved: ${error?.message || String(error)}`);
    }
  });
  bindViewLinks();
}

function openFieldEditor(key) {
  const definition = activeTemplate.fields.find((entry) => entry.key === key);
  const state = store.read();
  if (!definition) return;
  if (
    definition.readOnly ||
    definition.role === "System Field" ||
    definition.role === "Subtype Generating Field"
  ) {
    showToast(`${definition.name} is governed by the Template.`);
    return;
  }
  const raw = state.values[key];
  const value = Array.isArray(raw) ? raw.join("\n") : raw ?? "";
  const inputType = definition.type === FIELD_TYPES.NUMBER ? "number" : "text";
  const editor = definition.type === FIELD_TYPES.LINK_LIST || definition.type === FIELD_TYPES.TEXT_LIST
    ? `<textarea class="form-control" id="field-value" rows="5">${escapeHtml(value)}</textarea><small class="input-hint">Enter one value per line. Relationship targets must resolve before completion.</small>`
    : `<input class="form-control" id="field-value" type="${inputType}" value="${escapeHtml(value)}" />`;

  showModal(`
    <div class="modal-header">
      <div class="modal-heading"><h2>Edit Field value</h2><p>Instance editing changes the value only. Field identity remains governed by the Template.</p></div>
      <button class="modal-close" type="button" data-close-modal>×</button>
    </div>
    <form id="field-editor-form">
      <div class="modal-body">
        <div class="field-identity-box"><span class="icon-wrap">${icon("lock")}</span><div><strong>${objectLink({ kind: OBJECT_KINDS.FIELD, id: definition.key, name: definition.name }, definition.name, "inline-object-link")}</strong><span>Locked Field name · ${objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.CONCEPT, fieldRoleConceptId(definition.role)), definition.role, "quiet-object-link")} · Introduced by ${objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, definition.origin), definition.origin, "quiet-object-link")}</span></div></div>
        <div class="form-group"><label for="field-value">${definition.type === FIELD_TYPES.LINK || definition.type === FIELD_TYPES.LINK_LIST ? "Linked record" : "Value"}</label>${editor}</div>
      </div>
      <div class="modal-footer"><button class="button" type="button" data-close-modal>Cancel</button><button class="button primary" type="submit">Save value</button></div>
    </form>`);

  modalLayer.querySelector("#field-editor-form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const entered = modalLayer.querySelector("#field-value").value;
    let nextValue = entered.trim();
    if (definition.type === FIELD_TYPES.NUMBER) nextValue = nextValue === "" ? "" : Number(nextValue);
    if (definition.type === FIELD_TYPES.LINK_LIST || definition.type === FIELD_TYPES.TEXT_LIST) {
      nextValue = entered.split(/\r?\n/).map((entry) => entry.trim()).filter(Boolean);
    }
    try {
      const bootstrap = await persistInstanceValue(store.instance.id, key, nextValue);
      if (bootstrap) applyDesktopBootstrap(bootstrap);
      else {
        store.updateValue(key, nextValue);
        refreshNavigationCatalog();
      }
      closeModal();
      renderRecord();
      showToast(`${definition.name} committed. Schema unchanged.`);
    } catch (error) {
      showToast(error?.message || String(error));
    }
  });
}

function openCompletionReview() {
  const result = store.validate();
  if (result.valid) {
    showModal(`
      <div class="modal-header"><div class="modal-heading"><h2>Complete this record</h2><p>All required Fields and relationships resolve successfully.</p></div><button class="modal-close" data-close-modal>×</button></div>
      <div class="modal-body"><div class="warning-box">${icon("check")} Final completion would run the full record validator and write a governed completion event.</div></div>
      <div class="modal-footer"><button class="button" data-close-modal>Cancel</button><button class="button primary" id="confirm-completion">Complete record</button></div>`);
    modalLayer.querySelector("#confirm-completion")?.addEventListener("click", () => void commitCompletion(true));
    return;
  }
  showModal(`
    <div class="modal-header"><div class="modal-heading"><h2>Completion is blocked</h2><p>The record remains valid but cannot be marked complete until its required dependencies resolve.</p></div><button class="modal-close" data-close-modal>×</button></div>
    <div class="modal-body">
      <div class="warning-box">${icon("alert")} Completion is governed. The application will not permit an invalid completion state.</div>
      <ul class="issue-list">${result.missing.map((item) => `<li><span class="issue-dot"></span><span>${objectLink({ kind: OBJECT_KINDS.FIELD, id: item.key, name: item.name }, item.name, "inline-object-link")} requires a value.</span></li>`).join("")}</ul>
    </div>
    <div class="modal-footer"><button class="button primary" data-close-modal>Return to record</button></div>`);
}

async function commitCompletion(completed) {
  try {
    const bootstrap = await persistCompletion(store.instance.id, completed);
    if (bootstrap) applyDesktopBootstrap(bootstrap);
    else {
      store.setCompletion(completed);
      refreshNavigationCatalog();
    }
    closeModal();
    renderRecord();
    showToast(completed ? "Record completion committed." : "Record reopened for review.");
  } catch (error) {
    showToast(error?.message || String(error));
  }
}

function renderHome() {
  contentPanel.innerHTML = `
    ${pageHeader({
      breadcrumb: "<span>Workspace</span><span>/</span><span>Overview</span>",
      title: "Good evening, Administrator",
      badges: '<span class="badge success">System healthy</span><span class="badge">Local workspace</span>',
      actions: `<button class="button primary" data-view-link="record">${icon("plus")} Create Instance</button>`,
    })}
    <div class="metric-grid">
      <button class="metric-card metric-link" type="button" data-view-link="templates"><span>Templates</span><strong>${activeWorkspaceSummary.templates}</strong><small>${activeWorkspaceSummary.primeTypes} Prime type</small></button>
      <button class="metric-card metric-link" type="button" data-view-link="record"><span>Instances</span><strong>${activeWorkspaceSummary.instances}</strong><small>Fictional alpha record</small></button>
      <button class="metric-card metric-link" type="button" data-view-link="fields"><span>Registered Fields</span><strong>${activeWorkspaceSummary.fields}</strong><small>Exact ordered contract</small></button>
      <div class="metric-card"><span>Completion</span><strong>97.9%</strong><small>2 records need review</small></div>
    </div>
    <section class="section-card" style="margin-top:18px">
      <div class="section-heading"><h2>Recent records</h2><span class="section-hint">Workspace activity</span></div>
      <table class="record-table"><thead><tr><th>Name</th><th>Template</th><th>Prime type</th><th>Status</th><th>Modified</th></tr></thead><tbody>
        ${recentRecords.map((record) => {
          const instanceTarget = findCatalogObject(navigationCatalog, OBJECT_KINDS.INSTANCE, record.id) ?? findCatalogObject(navigationCatalog, OBJECT_KINDS.INSTANCE, record.name);
          const templateTarget = findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, `${record.type} Template`);
          const baseTarget = findCatalogObject(navigationCatalog, OBJECT_KINDS.BASE, record.element);
          return `<tr><td class="record-name">${objectLink(instanceTarget, record.name, "table-object-link", "database")}</td><td>${objectLink(templateTarget, `${record.type} Template`, "table-object-link")}</td><td>${objectLink(baseTarget, `${record.element} Base`, "table-object-link")}</td><td><span class="badge ${record.status === "Complete" ? "success" : "warning"}">${escapeHtml(record.status)}</span></td><td>${escapeHtml(record.modified)}</td></tr>`;
        }).join("")}
      </tbody></table>
    </section>
    <div class="governance-checks">
      <div class="governance-check"><span class="check-icon">${icon("check")}</span><div><strong>Schema contract valid</strong><span>Every Instance matches its exact ordered Template Fields.</span></div></div>
      <div class="governance-check"><span class="check-icon">${icon("check")}</span><div><strong>Relationships resolve</strong><span>No broken links or orphaned records were found.</span></div></div>
    </div>`;
  contextPanel.innerHTML = `
    <section class="context-block"><h3>${icon("timeline")} Today</h3><ul class="activity-list">
      <li><span class="activity-mark"></span><span class="activity-copy"><strong>Snapshot verified</strong><time>9:50 PM</time></span></li>
      <li><span class="activity-mark"></span><span class="activity-copy">${objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, "Vehicle Template"), "Vehicle Template", "inline-object-link")} updated<time>8:27 PM</time></span></li>
      <li><span class="activity-mark"></span><span class="activity-copy">Permit dependency records created<time>7:58 PM</time></span></li>
    </ul></section>`;
  bindViewLinks();
}

function openFieldPlan() {
  showModal(`
    <div class="modal-header"><div class="modal-heading"><h2>Plan Field addition</h2><p>Define the proposed Field. The application will calculate the affected branch before any write is authorised.</p></div><button class="modal-close" data-close-modal>×</button></div>
    <form id="field-plan-form">
      <div class="modal-body">
        <div class="field-identity-box"><span class="icon-wrap">${icon("template")}</span><div><strong>${objectLink({ kind: OBJECT_KINDS.TEMPLATE, id: activeTemplate.id, name: activeTemplate.name }, activeTemplate.name, "inline-object-link")}</strong><span>New local Ordinary Field · Inserted before Temporary Trip Permit Type</span></div></div>
        <div class="form-group"><label for="new-field-name">Field name</label><input class="form-control" id="new-field-name" value="Issuing Office" required /></div>
        <div class="form-group"><label for="new-field-type">Field Type</label><select class="form-control" id="new-field-type"><option>Link</option><option>Text</option><option>Number</option><option>Checkbox</option><option>Date</option><option>Date &amp; Time</option><option>List of Links</option><option>List of Text</option></select></div>
        <div class="form-group"><label for="new-field-description">Definition</label><textarea class="form-control" id="new-field-description" required>Identifies the office that issued a credential.</textarea></div>
      </div>
      <div class="modal-footer"><button class="button" type="button" data-close-modal>Cancel</button><button class="button primary" type="submit">Review impact</button></div>
    </form>`);
  modalLayer.querySelector("#field-plan-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      const plan = store.planFieldAddition({
        name: modalLayer.querySelector("#new-field-name").value,
        type: modalLayer.querySelector("#new-field-type").value,
        description: modalLayer.querySelector("#new-field-description").value,
      });
      openImpactReview(plan);
    } catch (error) {
      showToast(error.message);
    }
  });
}

function openImpactReview(plan) {
  showModal(`
    <div class="modal-header"><div class="modal-heading"><h2>Review structural impact</h2><p>This immutable plan is the complete write boundary for the proposed schema change.</p></div><button class="modal-close" data-close-modal>×</button></div>
    <div class="modal-body">
      <div class="field-identity-box"><span class="icon-wrap">${icon("fields")}</span><div><strong>${escapeHtml(plan.field.name)}</strong><span>${escapeHtml(plan.field.type)} · Ordinary Field · ${escapeHtml(plan.field.description)}</span></div></div>
      <div class="impact-grid">
        <div class="impact-item"><strong>${plan.impact.templates}</strong><span>Template</span></div>
        <div class="impact-item"><strong>${plan.impact.instances}</strong><span>Instance</span></div>
        <div class="impact-item"><strong>${plan.impact.bases}</strong><span>View</span></div>
        <div class="impact-item"><strong>${plan.impact.completionResets}</strong><span>Reset</span></div>
      </div>
      <div class="warning-box">${icon("alert")} Proceeding would add the Field to the Template, migrate its Instance, regenerate the associated view, reset Completed Note, create an audit entry, and validate the resulting workspace before commit.</div>
    </div>
    <div class="modal-footer"><button class="button" id="back-to-plan" type="button">Back</button><button class="button primary" id="authorise-plan" type="button">Authorise plan</button></div>`);
  modalLayer.querySelector("#back-to-plan")?.addEventListener("click", openFieldPlan);
  modalLayer.querySelector("#authorise-plan")?.addEventListener("click", () => {
    closeModal();
    showToast("Prototype plan authorised. No production data was written.");
  });
}

function renderFields() {
  contentPanel.innerHTML = `
    ${pageHeader({
      breadcrumb: "<span>Workspace</span><span>/</span><span>Field Registry</span>",
      title: "Field Registry",
      badges: `<span class="badge success">${activeWorkspaceSummary.fields} registered</span><span class="badge">No unused Fields</span>`,
      actions: `<button class="button">${icon("filter")} Filter</button><button class="button primary" id="field-from-template">${icon("plus")} Define through Template</button>`,
    })}
    <div class="governance-banner"><span class="icon-wrap">${icon("lock")}</span><div><strong>Fields are governed schema objects</strong><p>Definitions are browsed here. Creation, migration, promotion, removal, and reordering begin from the Template whose branch they affect.</p></div><button class="button" id="browse-template">Browse Templates</button></div>
    <section class="section-card"><div class="section-heading"><h2>Fields used by ${objectLink({ kind: OBJECT_KINDS.TEMPLATE, id: activeTemplate.id, name: activeTemplate.name }, activeTemplate.name, "heading-object-link")}</h2><span class="section-hint">Showing ${activeTemplate.fields.length} of ${activeWorkspaceSummary.fields}</span></div>
      ${renderFieldContract(activeTemplate.fields)}
    </section>`;
  contextPanel.innerHTML = `<section class="context-block"><h3>${icon("shield")} Registry integrity</h3><div class="context-card integrity-summary"><div class="integrity-score"><div class="score-ring" style="background:conic-gradient(var(--green) 0 100%, var(--border) 0)"><span style="color:var(--green)">100%</span></div><div class="integrity-copy"><strong>Registry valid</strong><span>Every Field is used and has one valid introducing Template.</span></div></div></div></section>`;
  contentPanel.querySelector("#browse-template")?.addEventListener("click", () => setView("templates"));
  contentPanel.querySelector("#field-from-template")?.addEventListener("click", () => setView("templates"));
  bindViewLinks();
}

function renderSources() {
  const source = navigationCatalog.sources[0];
  contentPanel.innerHTML = `
    ${pageHeader({
      breadcrumb: "<span>Workspace</span><span>/</span><span>Sources</span>",
      title: "Source Files",
      badges: '<span class="badge success">All sources accounted for</span>',
      actions: `<button class="button primary">${icon("plus")} Import source</button>`,
    })}
    <section class="section-card"><div class="section-heading"><h2>Recent source evidence</h2><span class="section-hint">Ordinary Files with stable identities</span></div>
      <table class="record-table"><thead><tr><th>File</th><th>Evidences</th><th>Format</th><th>Integrity</th></tr></thead><tbody>
        <tr><td class="record-name">${objectLink(source, source.name, "table-object-link", "file")}</td><td>${objectLink({ kind: OBJECT_KINDS.INSTANCE, id: store.instance.id, name: store.instance.name }, store.instance.name, "table-object-link")}</td><td>${escapeHtml(source.sourceKind)} · ${escapeHtml(source.size)}</td><td><span class="badge success">Verified</span></td></tr>
      </tbody></table>
    </section>`;
  contextPanel.innerHTML = `<section class="context-block"><h3>${icon("file")} Storage policy</h3><div class="context-card integrity-summary"><p class="template-definition" style="margin:0">Files remain ordinary, accessible Files. Stable identifiers and checksums preserve their relationships when names or folders change.</p></div></section>`;
  bindViewLinks();
}

function renderGovernance() {
  contentPanel.innerHTML = `
    ${pageHeader({
      breadcrumb: "<span>Workspace</span><span>/</span><span>Governance</span>",
      title: "System Governance",
      badges: '<span class="badge success">Integrity contract satisfied</span><span class="badge">Snapshot current</span>',
      actions: `<button class="button primary" id="run-audit" ${auditRunning ? "disabled" : ""}>${icon("refresh")} ${auditRunning ? "Auditing..." : "Run integrity audit"}</button>`,
    })}
    <div class="metric-grid">
      <button class="metric-card metric-link" type="button" data-view-link="templates"><span>Templates</span><strong>${activeWorkspaceSummary.templates}</strong><small>All parent relationships valid</small></button>
      <button class="metric-card metric-link" type="button" data-view-link="record"><span>Instances</span><strong>${activeWorkspaceSummary.instances}</strong><small>Exact Field contracts</small></button>
      <button class="metric-card metric-link" type="button" data-view-link="fields"><span>Fields</span><strong>${activeWorkspaceSummary.fields}</strong><small>One valid introducer each</small></button>
      <button class="metric-card metric-link" type="button" data-object-kind="${OBJECT_KINDS.BASE}" data-object-id="base-document"><span>Prime types</span><strong>${activeWorkspaceSummary.primeTypes}</strong><small>Browse the Document branch</small></button>
    </div>
    <div class="governance-checks" style="margin-top:18px">
      ${[
        ["Relational integrity", "SQLite reports no foreign-key violations."],
        ["Instance Field contract", "The Instance has one value slot for every exact ordered Template Field."],
        ["Governed edit boundary", "Instance commands expose only permitted values, Notes, and controlled completion."],
        ["Completion validation", "Every unresolved required Field is reported before completion."],
        ["Navigable Field metadata", "Every Field has a name, Type, Role, introducing Template, definition, and stable route."],
      ].map(([title, copy]) => `<div class="governance-check"><span class="check-icon">${icon("check")}</span><div><strong>${title}</strong><span>${copy}</span></div></div>`).join("")}
    </div>
    <section class="section-card" style="margin-top:18px"><div class="section-heading"><h2>Authority boundary</h2><span class="section-hint">Enforced by the application</span></div>
      ${[
        ["Instance workspace", "Values, relationships, Notes, and controlled completion"],
        ["Template workspace", "Fields, inheritance, definitions, ordering, and schema migrations"],
        ["Transaction planner", "Impact calculation, confirmation, execution, rollback, and audit history"],
        ["Export service", "Human-readable Snapshot, Markdown, and JSON representations"],
      ].map(([name, copy]) => `<div class="field-row readonly"><div class="field-label"><span>${name}</span><span class="field-lock">${icon("lock")}</span></div><div class="field-value">${copy}</div></div>`).join("")}
    </section>`;
  contextPanel.innerHTML = `<section class="context-block"><h3>${icon("timeline")} Last audit</h3><div class="context-card integrity-summary"><div class="integrity-score"><div class="score-ring" style="background:conic-gradient(var(--green) 0 100%, var(--border) 0)"><span style="color:var(--green)">100%</span></div><div class="integrity-copy"><strong>Valid workspace</strong><span>${escapeHtml(activeWorkspaceSummary.generatedAt)}</span></div></div></div></section>`;
  contentPanel.querySelector("#run-audit")?.addEventListener("click", runAudit);
  bindViewLinks();
}

async function runAudit() {
  if (auditRunning) return;
  auditRunning = true;
  renderGovernance();
  try {
    const report = await requestIntegrityAudit();
    if (report && !report.valid) {
      throw new Error(report.checks.filter((check) => !check.valid).map((check) => check.name).join(", "));
    }
    if (!report) await new Promise((resolve) => setTimeout(resolve, 700));
    auditRunning = false;
    renderGovernance();
    showToast(report ? `Integrity audit complete. ${report.checks.length} governed checks passed.` : "Demonstration integrity audit complete.");
  } catch (error) {
    auditRunning = false;
    renderGovernance();
    showToast(`Integrity audit failed: ${error?.message || String(error)}`);
  }
}

function render() {
  if (currentRoute.kind === OBJECT_KINDS.FIELD) return renderFieldDetail(currentRoute.id);
  if (currentRoute.kind === OBJECT_KINDS.TEMPLATE) return renderTemplateDetail(currentRoute.id);
  if (currentRoute.kind === OBJECT_KINDS.BASE) return renderBaseDetail(currentRoute.id);
  if (currentRoute.kind === OBJECT_KINDS.INSTANCE) return renderInstanceDetail(currentRoute.id);
  if (currentRoute.kind === OBJECT_KINDS.SOURCE) return renderSourceDetail(currentRoute.id);
  if (currentRoute.kind === OBJECT_KINDS.CONCEPT) return renderConceptDetail(currentRoute.id);
  if (currentView === "home") renderHome();
  else if (currentView === "templates") renderTemplateDetail(activeTemplate.id, true);
  else if (currentView === "fields") renderFields();
  else if (currentView === "sources") renderSources();
  else if (currentView === "governance") renderGovernance();
  else renderRecord();
}

function bindViewLinks() {
  document.querySelectorAll("[data-view-link]").forEach((node) => node.addEventListener("click", () => setView(node.dataset.viewLink)));
}

function showModal(content, extraClass = "") {
  modalLayer.hidden = false;
  modalLayer.innerHTML = `<section class="modal ${extraClass}" role="dialog" aria-modal="true">${content}</section>`;
  modalLayer.querySelectorAll("[data-close-modal]").forEach((button) => button.addEventListener("click", closeModal));
  modalLayer.addEventListener("mousedown", handleModalBackdrop, { once: true });
  requestAnimationFrame(() => modalLayer.querySelector("input, textarea, select, button")?.focus());
}

function handleModalBackdrop(event) {
  if (event.target === modalLayer) closeModal();
  else modalLayer.addEventListener("mousedown", handleModalBackdrop, { once: true });
}

function closeModal() {
  modalLayer.hidden = true;
  modalLayer.innerHTML = "";
}

function showToast(message) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.innerHTML = `<span class="toast-icon">${icon("check")}</span><span>${escapeHtml(message)}</span>`;
  toastStack.append(toast);
  setTimeout(() => toast.remove(), 3100);
}

function openSearch() {
  const items = [
    ...navigationCatalog.instances.map((entry) => ({ title: entry.name, subtitle: `${entry.templateName} · ${entry.status === "loaded" ? "Loaded" : "Referenced"}`, label: "Instance", kind: OBJECT_KINDS.INSTANCE, id: entry.id })),
    ...navigationCatalog.templates.map((entry) => ({ title: entry.name, subtitle: `${entry.parent || "Hierarchy root"} · Template`, label: "Template", kind: OBJECT_KINDS.TEMPLATE, id: entry.id })),
    ...navigationCatalog.fields.map((entry) => ({ title: entry.name, subtitle: `${entry.type} · ${entry.origin}`, label: "Field", kind: OBJECT_KINDS.FIELD, id: entry.id })),
    ...navigationCatalog.bases.map((entry) => ({ title: `${entry.name} Base`, subtitle: `${entry.templateName} · Classification`, label: "Base", kind: OBJECT_KINDS.BASE, id: entry.id })),
    ...navigationCatalog.sources.map((entry) => ({ title: entry.name, subtitle: `${entry.sourceKind} · Source evidence`, label: "Source", kind: OBJECT_KINDS.SOURCE, id: entry.id })),
    ...navigationCatalog.concepts.map((entry) => ({ title: entry.name, subtitle: `${entry.category} · Schema concept`, label: entry.category, kind: OBJECT_KINDS.CONCEPT, id: entry.id })),
  ];
  const resultsMarkup = (query = "") => items
    .filter((item) => `${item.title} ${item.subtitle}`.toLowerCase().includes(query.toLowerCase()))
    .map((item, index) => `<button class="search-result${index === 0 ? " selected" : ""}" type="button" data-object-kind="${escapeHtml(item.kind)}" data-object-id="${escapeHtml(item.id)}"><span class="search-result-icon">${icon(item.kind === OBJECT_KINDS.TEMPLATE ? "template" : item.kind === OBJECT_KINDS.FIELD ? "fields" : item.kind === OBJECT_KINDS.SOURCE ? "file" : "database")}</span><span><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.subtitle)}</small></span><span>${escapeHtml(item.label)}</span></button>`).join("");
  showModal(`
    <div class="modal-body">
      <div class="search-input-wrap">${icon("search")}<input id="search-input" autocomplete="off" placeholder="Search the knowledge system" /><kbd>Esc</kbd></div>
      <div class="search-results" id="search-results">${resultsMarkup()}</div>
    </div>`, "search-modal");
  const input = modalLayer.querySelector("#search-input");
  const results = modalLayer.querySelector("#search-results");
  input.addEventListener("input", () => { results.innerHTML = resultsMarkup(input.value); });
  input.focus();
}

function updateRuntimeChrome() {
  const runtimeLabel = document.querySelector("#runtime-label");
  if (runtimeLabel) runtimeLabel.textContent = desktopSession.persistent ? "Windows alpha · local SQLite" : "Browser demonstration";
  const instanceCount = document.querySelector("#instance-count");
  const templateCount = document.querySelector("#template-count");
  const fieldCount = document.querySelector("#field-count");
  if (instanceCount) instanceCount.textContent = activeWorkspaceSummary.instances;
  if (templateCount) templateCount.textContent = activeWorkspaceSummary.templates;
  if (fieldCount) fieldCount.textContent = activeWorkspaceSummary.fields;
}

async function initialiseApplication() {
  if (isDesktopRuntime()) {
    contentPanel.innerHTML = `<div class="startup-state"><span class="health-pulse"></span><div><strong>Opening the governed workspace</strong><span>Initialising the local database and validating the Instance contract.</span></div></div>`;
    contextPanel.innerHTML = "";
    try {
      applyDesktopBootstrap(await loadDesktopWorkspace());
    } catch (error) {
      contentPanel.innerHTML = `<div class="startup-error"><span class="icon-wrap">${icon("alert")}</span><div><h1>The local workspace could not be opened</h1><p>${escapeHtml(error?.message || String(error))}</p><p>No editable demonstration state has been substituted.</p></div></div>`;
      return;
    }
  }
  updateRuntimeChrome();
  updateNavigationSelection();
  render();
}

document.querySelectorAll("[data-view]").forEach((button) => button.addEventListener("click", () => setView(button.dataset.view)));
document.addEventListener("click", (event) => {
  const target = event.target.closest("[data-object-kind][data-object-id]");
  if (!target) return;
  event.preventDefault();
  closeModal();
  navigateTo(target.dataset.objectKind, target.dataset.objectId);
});
document.querySelector("#navigate-back")?.addEventListener("click", () => window.history.back());
document.querySelector("#navigate-forward")?.addEventListener("click", () => window.history.forward());
window.addEventListener("popstate", () => {
  currentRoute = parseRouteHash(window.location.hash);
  if (currentRoute.kind === OBJECT_KINDS.WORKSPACE) currentView = currentRoute.id;
  updateNavigationSelection();
  render();
});
document.querySelector("#global-search").addEventListener("click", openSearch);
document.querySelector("#theme-toggle").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("mks-prototype-theme", next);
});
document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    openSearch();
  }
  if (event.key === "Escape" && !modalLayer.hidden) closeModal();
});

const savedTheme = localStorage.getItem("mks-prototype-theme");
if (savedTheme) document.documentElement.dataset.theme = savedTheme;
hydrateStaticIcons();
void initialiseApplication();
