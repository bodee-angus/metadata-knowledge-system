/*
 * Generated browser bundle for the MKS desktop prototype.
 * Edit src/model.js, src/desktop.js, or src/app.js, then run npm run build:preview.
 */
class SchemaBoundaryError extends Error {
  constructor(message) {
    super(message);
    this.name = "SchemaBoundaryError";
  }
}

const FIELD_TYPES = Object.freeze({
  CHECKBOX: "checkbox",
  DATE: "date",
  DATETIME: "datetime",
  LINK: "link",
  LINK_LIST: "linkList",
  NUMBER: "number",
  TEXT: "text",
  TEXT_LIST: "textList",
});

const field = (key, options) => Object.freeze({ key, ...options });

const permitTemplate = Object.freeze({
  id: "tpl-temporary-trip-permit",
  name: "Temporary Trip Permit Template",
  version: 1,
  parent: "Freight Document Template",
  element: "Document",
  definition: "Represents a Freight Document issued by a transportation authority to temporarily identify or credential specified Equipment for a defined jurisdictional trip, route, weight, or validity period.",
  fields: Object.freeze([
    field("template", { name: "Template", type: FIELD_TYPES.LINK, role: "System Field", origin: "Base Template", readOnly: true, group: "System" }),
    field("templateVersion", { name: "Template Version", type: FIELD_TYPES.NUMBER, role: "System Field", origin: "Base Template", readOnly: true, group: "System" }),
    field("parentTemplate", { name: "Parent Template", type: FIELD_TYPES.LINK, role: "System Field", origin: "Base Template", readOnly: true, group: "System" }),
    field("element", { name: "Element", type: FIELD_TYPES.LINK, role: "System Field", origin: "Base Template", readOnly: true, group: "System" }),
    field("createdBy", { name: "Created By", type: FIELD_TYPES.LINK, role: "System Field", origin: "Base Template", readOnly: true, group: "System" }),
    field("completedNote", { name: "Completed Note", type: FIELD_TYPES.CHECKBOX, role: "System Field", origin: "Base Template", readOnly: true, group: "System" }),
    field("documentDate", { name: "Document Date", type: FIELD_TYPES.LINK, role: "Ordinary Field", origin: "Document Template", required: true, group: "Provenance" }),
    field("documentIssuer", { name: "Document Issuer", type: FIELD_TYPES.LINK, role: "Ordinary Field", origin: "Document Template", required: true, group: "Provenance" }),
    field("acquisitionMethod", { name: "Acquisition Method", type: FIELD_TYPES.LINK, role: "Ordinary Field", origin: "Document Template", group: "Provenance" }),
    field("documentType", { name: "Document Type", type: FIELD_TYPES.LINK, role: "Subtype Generating Field", origin: "Document Template", readOnly: true, group: "Classification" }),
    field("project", { name: "Project", type: FIELD_TYPES.LINK, role: "Ordinary Field", origin: "Freight Document Template", required: true, group: "Relationships" }),
    field("freightDocumentType", { name: "Freight Document Type", type: FIELD_TYPES.LINK, role: "Subtype Generating Field", origin: "Freight Document Template", readOnly: true, group: "Classification" }),
    field("permitNumber", { name: "Permit Number", type: FIELD_TYPES.TEXT, role: "Ordinary Field", origin: "Temporary Trip Permit Template", required: true, group: "Permit" }),
    field("effectiveDate", { name: "Effective Date", type: FIELD_TYPES.LINK, role: "Ordinary Field", origin: "Temporary Trip Permit Template", required: true, group: "Permit" }),
    field("expirationDate", { name: "Expiration Date", type: FIELD_TYPES.LINK, role: "Ordinary Field", origin: "Temporary Trip Permit Template", required: true, group: "Permit" }),
    field("carrier", { name: "Carrier", type: FIELD_TYPES.LINK, role: "Ordinary Field", origin: "Temporary Trip Permit Template", required: true, group: "Permit" }),
    field("permittedEquipment", { name: "Permitted Equipment", type: FIELD_TYPES.LINK, role: "Ordinary Field", origin: "Temporary Trip Permit Template", required: true, group: "Permit" }),
    field("permittedRoute", { name: "Permitted Route", type: FIELD_TYPES.LINK_LIST, role: "Ordinary Field", origin: "Temporary Trip Permit Template", required: true, group: "Permit" }),
    field("declaredWeightPounds", { name: "Declared Weight Pounds", type: FIELD_TYPES.NUMBER, role: "Ordinary Field", origin: "Temporary Trip Permit Template", required: true, group: "Permit" }),
    field("taxableMiles", { name: "Taxable Miles", type: FIELD_TYPES.NUMBER, role: "Ordinary Field", origin: "Temporary Trip Permit Template", required: true, group: "Permit" }),
    field("transactions", { name: "Transactions", type: FIELD_TYPES.LINK_LIST, role: "Ordinary Field", origin: "Temporary Trip Permit Template", required: true, group: "Relationships" }),
    field("temporaryTripPermitType", { name: "Temporary Trip Permit Type", type: FIELD_TYPES.LINK, role: "Subtype Generating Field", origin: "Temporary Trip Permit Template", group: "Classification" }),
  ]),
});

const permitInstance = Object.freeze({
  id: "ins-demo-permit-tp10482",
  name: "Northland Temporary Trip Permit TP 10482",
  templateId: permitTemplate.id,
  notes: "Fictional demonstration credential used to exercise governed Fields, source evidence, and completion checks.",
  source: Object.freeze({
    name: "Northland Temporary Trip Permit TP 10482.pdf",
    kind: "PDF document",
    size: "186 KB",
  }),
  values: Object.freeze({
    template: "Temporary Trip Permit Template",
    templateVersion: 1,
    parentTemplate: "Freight Document Template",
    element: "Document",
    createdBy: "Demonstration User",
    completedNote: false,
    documentDate: "03-14-2026",
    documentIssuer: "Northland Transport Authority",
    acquisitionMethod: "Website Download",
    documentType: "Freight Document",
    project: "",
    freightDocumentType: "Temporary Trip Permit",
    permitNumber: "TP 10482",
    effectiveDate: "03-14-2026",
    expirationDate: "03-21-2026",
    carrier: "Aster Freight Demonstration",
    permittedEquipment: "Tractor 12 4581",
    permittedRoute: Object.freeze(["East Border at Route 18", "North Border at Route 7"]),
    declaredWeightPounds: 76000,
    taxableMiles: 184,
    transactions: Object.freeze([]),
    temporaryTripPermitType: "",
  }),
});

const workspaceSummary = Object.freeze({
  name: "Metadata Knowledge System",
  generatedAt: "January 15, 2026 at 10:30 AM",
  templates: 24,
  instances: 64,
  fields: 79,
  primeTypes: 8,
});

const recentRecords = Object.freeze([
  { id: permitInstance.id, name: permitInstance.name, type: "Temporary Trip Permit", element: "Document", status: "Incomplete", modified: "Just now" },
  { id: "ins-demo-tractor-12", name: "Tractor 12 4581", type: "Tractor", element: "Equipment", status: "Complete", modified: "18 min ago" },
  { id: "ins-demo-authority", name: "Northland Transport Authority", type: "Government Agency", element: "Entity", status: "Complete", modified: "24 min ago" },
  { id: "ins-demo-loadboard", name: "Example Loadboard", type: "Loadboard Vendor", element: "Entity", status: "Complete", modified: "Yesterday" },
  { id: "ins-demo-carrier", name: "Aster Freight Demonstration", type: "Business Entity", element: "Entity", status: "Complete", modified: "Yesterday" },
]);

const clone = (value) => structuredClone(value);

function createRecordStore(template = permitTemplate, instance = permitInstance) {
  const definitions = new Map(template.fields.map((entry) => [entry.key, entry]));
  const state = {
    name: instance.name,
    notes: instance.notes,
    values: clone(instance.values),
  };

  const requireField = (key) => {
    const definition = definitions.get(key);
    if (!definition) throw new SchemaBoundaryError(`Unknown Field: ${key}`);
    return definition;
  };

  return {
    template,
    instance,
    read() {
      return clone(state);
    },
    updateValue(key, value) {
      const definition = requireField(key);
      if (
        definition.readOnly ||
        definition.role === "System Field" ||
        definition.role === "Subtype Generating Field"
      ) {
        throw new SchemaBoundaryError(`${definition.name} is governed by the Template and cannot be edited from an Instance.`);
      }
      state.values[key] = clone(value);
      return clone(state.values[key]);
    },
    updateNotes(value) {
      state.notes = String(value ?? "");
      return state.notes;
    },
    setCompletion(completed) {
      const next = Boolean(completed);
      const validation = this.validate();
      if (next && !validation.valid) {
        throw new SchemaBoundaryError(`Completion is blocked by required Fields: ${validation.missing.map((item) => item.name).join(", ")}.`);
      }
      state.values.completedNote = next;
      return next;
    },
    renameField() {
      throw new SchemaBoundaryError("Field identity can only be changed through a planned Template migration.");
    },
    removeField() {
      throw new SchemaBoundaryError("Fields can only be removed through a planned Template operation.");
    },
    reorderFields() {
      throw new SchemaBoundaryError("Field order is inherited from the Template and cannot be changed from an Instance.");
    },
    validate() {
      const missing = template.fields.filter((definition) => {
        if (!definition.required) return false;
        const value = state.values[definition.key];
        return value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0);
      });
      return {
        valid: missing.length === 0,
        missing: missing.map((definition) => ({ key: definition.key, name: definition.name })),
      };
    },
    planFieldAddition(input) {
      const name = String(input?.name ?? "").trim();
      const type = String(input?.type ?? "").trim();
      const description = String(input?.description ?? "").trim();
      if (!name || !type || !description) throw new SchemaBoundaryError("A Field plan requires a name, type, and definition.");
      if (template.fields.some((definition) => definition.name.toLowerCase() === name.toLowerCase())) {
        throw new SchemaBoundaryError(`Field already exists: ${name}`);
      }
      return Object.freeze({
        operation: "Add Field",
        template: template.name,
        field: Object.freeze({ name, type, description }),
        impact: Object.freeze({ templates: 1, instances: 1, bases: 1, completionResets: 1 }),
        authorised: false,
      });
    },
  };
}

const tauriInvoke = () => window.__TAURI__?.core?.invoke;

function isDesktopRuntime() {
  return typeof tauriInvoke() === "function";
}

async function invoke(command, payload = {}) {
  const invokeCommand = tauriInvoke();
  if (!invokeCommand) return null;
  return invokeCommand(command, payload);
}

function loadDesktopWorkspace() {
  return invoke("bootstrap_workspace");
}

function persistInstanceValue(instanceId, fieldKey, value) {
  return invoke("update_instance_value", { instanceId, fieldKey, value });
}

function persistInstanceNotes(instanceId, notes) {
  return invoke("update_instance_notes", { instanceId, notes });
}

function persistCompletion(instanceId, completed) {
  return invoke("set_instance_completion", { instanceId, completed });
}

function requestIntegrityAudit() {
  return invoke("run_integrity_audit");
}

const iconPaths = {
  alert: '<path d="M16 3 2.8 26h26.4L16 3Z"/><path d="M16 11v7"/><path d="M16 22h.01"/>',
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
let desktopSession = {
  active: false,
  databasePath: "",
  persistent: false,
};

let currentView = "record";
let auditRunning = false;

function applyDesktopBootstrap(bootstrap) {
  if (!bootstrap) return;
  store = createRecordStore(bootstrap.template, bootstrap.instance);
  activeTemplate = bootstrap.template;
  activeWorkspaceSummary = bootstrap.summary;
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

function setView(view) {
  currentView = view;
  document.querySelectorAll(".nav-item").forEach((button) => button.classList.toggle("active", button.dataset.view === view));
  render();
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

function renderLink(value) {
  return `<span class="link-chip">${icon("link")}<span>${escapeHtml(value)}</span></span>`;
}

function renderFieldValue(definition, value) {
  if (valueIsBlank(value)) {
    return `<span class="add-value${definition.required ? " required" : ""}">${icon("plus")} ${definition.required ? "Required value missing" : "Add value"}</span>`;
  }
  if (definition.type === FIELD_TYPES.LINK) return renderLink(value);
  if (definition.type === FIELD_TYPES.LINK_LIST) return `<span class="link-list">${value.map(renderLink).join("")}</span>`;
  if (definition.type === FIELD_TYPES.CHECKBOX) return `<span class="badge ${value ? "success" : "incomplete"}">${icon(value ? "check" : "x")} ${value ? "Complete" : "Incomplete"}</span>`;
  if (definition.type === FIELD_TYPES.NUMBER) return `<span class="numeric">${Number(value).toLocaleString("en-US")}</span>`;
  return escapeHtml(value);
}

function renderFieldRow(definition, value) {
  const readonly =
    definition.readOnly ||
    definition.role === "System Field" ||
    definition.role === "Subtype Generating Field";
  return `
    <div class="field-row${readonly ? " readonly" : ""}" data-field-row="${escapeHtml(definition.key)}">
      <div class="field-label" title="Field identity is governed by ${escapeHtml(definition.origin)}">
        <span>${escapeHtml(definition.name)}</span>
        ${definition.required ? '<span class="required-star" title="Required">●</span>' : ""}
        <span class="field-lock">${icon("lock", "Locked Field name")}</span>
      </div>
      <div class="field-value${valueIsBlank(value) ? " muted-value" : ""}">
        ${readonly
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
      breadcrumb: '<button data-view-link="record">Instances</button><span>/</span><span>Document</span><span>/</span><span>Temporary Trip Permit</span>',
      title: state.name,
      badges: `<span class="badge accent">Temporary Trip Permit</span><span class="badge ${state.values.completedNote ? "complete" : "incomplete"}">${state.values.completedNote ? "Complete" : "Incomplete"}</span><span class="badge">Template v${activeTemplate.version}</span>${desktopSession.persistent ? '<span class="badge success">Saved locally</span>' : '<span class="badge warning">Browser demonstration</span>'}`,
      actions: `<button class="button" id="open-source" type="button">${icon("file")} Open source</button><button class="button primary" id="complete-record" type="button">${icon(state.values.completedNote ? "refresh" : "check")} ${state.values.completedNote ? "Reopen record" : "Complete record"}</button><button class="button subtle" type="button" aria-label="More actions">${icon("more")}</button>`,
    })}
    <div class="governance-banner">
      <span class="icon-wrap">${icon("lock")}</span>
      <div><strong>Schema governed by ${escapeHtml(activeTemplate.name)}</strong><p>Field identity and order are locked. Edit values here or enter the Template workspace for a planned structural change.</p></div>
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
          <ul class="issue-list">${validation.missing.map((item) => `<li><span class="issue-dot"></span><span>${escapeHtml(item.name)} requires a linked Instance.</span></li>`).join("")}</ul>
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
        <div class="source-copy"><strong>${escapeHtml(store.instance.source.name)}</strong><span>${escapeHtml(store.instance.source.kind)} · ${escapeHtml(store.instance.source.size)}</span></div>
        <button class="icon-button" id="source-external" type="button" aria-label="Open source">${icon("external")}</button>
      </div>
    </section>
    <section class="context-block">
      <h3>${icon("link")} Related records</h3>
      <div class="context-card"><ul class="relation-list">
        <li><span class="relation-avatar">NT</span><span class="relation-copy"><strong>Northland Transport Authority</strong><span>Document Issuer</span></span></li>
        <li><span class="relation-avatar">12</span><span class="relation-copy"><strong>Tractor 12 4581</strong><span>Permitted Equipment</span></span></li>
        <li><span class="relation-avatar">AF</span><span class="relation-copy"><strong>Aster Freight Demonstration</strong><span>Carrier</span></span></li>
      </ul></div>
    </section>
    <section class="context-block">
      <h3>${icon("timeline")} Activity</h3>
      <ul class="activity-list">
        <li><span class="activity-mark"></span><span class="activity-copy"><strong>Prototype values prepared</strong><time>Just now</time></span></li>
        <li><span class="activity-mark"></span><span class="activity-copy">Instance created from Temporary Trip Permit Template<time>Today, 9:41 PM</time></span></li>
        <li><span class="activity-mark"></span><span class="activity-copy">Source PDF containerised<time>Today, 9:41 PM</time></span></li>
      </ul>
    </section>`;
}

function bindRecordEvents() {
  contentPanel.querySelectorAll("[data-edit-field]").forEach((button) => button.addEventListener("click", () => openFieldEditor(button.dataset.editField)));
  contentPanel.querySelector("#view-template")?.addEventListener("click", () => setView("templates"));
  contentPanel.querySelector("#open-source")?.addEventListener("click", () => showToast("Source preview would open beside the record."));
  contextPanel.querySelector("#source-external")?.addEventListener("click", () => showToast("Source preview would open beside the record."));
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
      else store.updateNotes(notes);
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
        <div class="field-identity-box"><span class="icon-wrap">${icon("lock")}</span><div><strong>${escapeHtml(definition.name)}</strong><span>Locked Field name · ${escapeHtml(definition.role)} · Introduced by ${escapeHtml(definition.origin)}</span></div></div>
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
      else store.updateValue(key, nextValue);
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
      <ul class="issue-list">${result.missing.map((item) => `<li><span class="issue-dot"></span><span><strong>${escapeHtml(item.name)}</strong> requires a value.</span></li>`).join("")}</ul>
    </div>
    <div class="modal-footer"><button class="button primary" data-close-modal>Return to record</button></div>`);
}

async function commitCompletion(completed) {
  try {
    const bootstrap = await persistCompletion(store.instance.id, completed);
    if (bootstrap) applyDesktopBootstrap(bootstrap);
    else store.setCompletion(completed);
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
      <div class="metric-card"><span>Templates</span><strong>${activeWorkspaceSummary.templates}</strong><small>${activeWorkspaceSummary.primeTypes} Prime type</small></div>
      <div class="metric-card"><span>Instances</span><strong>${activeWorkspaceSummary.instances}</strong><small>Fictional alpha record</small></div>
      <div class="metric-card"><span>Registered Fields</span><strong>${activeWorkspaceSummary.fields}</strong><small>Exact ordered contract</small></div>
      <div class="metric-card"><span>Completion</span><strong>97.9%</strong><small>2 records need review</small></div>
    </div>
    <section class="section-card" style="margin-top:18px">
      <div class="section-heading"><h2>Recent records</h2><span class="section-hint">Workspace activity</span></div>
      <table class="record-table"><thead><tr><th>Name</th><th>Template</th><th>Prime type</th><th>Status</th><th>Modified</th></tr></thead><tbody>
        ${recentRecords.map((record) => `<tr data-open-record="${escapeHtml(record.id)}"><td class="record-name">${escapeHtml(record.name)}</td><td>${escapeHtml(record.type)}</td><td>${escapeHtml(record.element)}</td><td><span class="badge ${record.status === "Complete" ? "success" : "warning"}">${escapeHtml(record.status)}</span></td><td>${escapeHtml(record.modified)}</td></tr>`).join("")}
      </tbody></table>
    </section>
    <div class="governance-checks">
      <div class="governance-check"><span class="check-icon">${icon("check")}</span><div><strong>Schema contract valid</strong><span>Every Instance matches its exact ordered Template Fields.</span></div></div>
      <div class="governance-check"><span class="check-icon">${icon("check")}</span><div><strong>Relationships resolve</strong><span>No broken links or orphaned records were found.</span></div></div>
    </div>`;
  contextPanel.innerHTML = `
    <section class="context-block"><h3>${icon("timeline")} Today</h3><ul class="activity-list">
      <li><span class="activity-mark"></span><span class="activity-copy"><strong>Snapshot verified</strong><time>9:50 PM</time></span></li>
      <li><span class="activity-mark"></span><span class="activity-copy">Vehicle Template updated<time>8:27 PM</time></span></li>
      <li><span class="activity-mark"></span><span class="activity-copy">Permit dependency records created<time>7:58 PM</time></span></li>
    </ul></section>`;
  contentPanel.querySelectorAll("[data-open-record]").forEach((row) => row.addEventListener("click", () => setView("record")));
  bindViewLinks();
}

function renderTemplates() {
  contentPanel.innerHTML = `
    ${pageHeader({
      breadcrumb: '<button data-view-link="templates">Templates</button><span>/</span><span>Document</span><span>/</span><span>Temporary Trip Permit</span>',
      title: activeTemplate.name,
      badges: '<span class="badge accent">Document branch</span><span class="badge">Version 1</span><span class="badge success">Contract valid</span>',
      actions: `<button class="button" id="edit-definition" type="button">${icon("edit")} Edit definition</button><button class="button primary" id="plan-field" type="button">${icon("plus")} Plan Field addition</button>`,
    })}
    <div class="template-layout">
      <div class="tree-card">
        <button class="tree-item">${icon("template")} Base Template</button>
        <button class="tree-item tree-depth-1">${icon("chevron")} Document Template</button>
        <button class="tree-item tree-depth-2">${icon("chevron")} Form Template</button>
        <button class="tree-item tree-depth-2">${icon("chevron")} Photograph Template</button>
        <button class="tree-item tree-depth-2">${icon("chevron")} Freight Document Template</button>
        <button class="tree-item tree-depth-3 active">${icon("template")} Temporary Trip Permit</button>
        <button class="tree-item tree-depth-3">${icon("template")} Bill Of Lading</button>
        <button class="tree-item tree-depth-3">${icon("template")} Carrier Confirmation</button>
      </div>
      <div>
        <p class="template-definition">${escapeHtml(activeTemplate.definition)}</p>
        <div class="governance-banner">
          <span class="icon-wrap">${icon("shield")}</span>
          <div><strong>Structural workspace</strong><p>Changes made here become migration plans. No Template, Instance, Base, or Registry is written before final authorisation.</p></div>
        </div>
        <section class="section-card">
          <div class="section-heading"><h2>Ordered Field contract</h2><span class="section-hint">${activeTemplate.fields.length} Fields</span></div>
          <table class="template-fields"><thead><tr><th>Field</th><th>Type</th><th>Role</th><th>Introduced by</th></tr></thead><tbody>
            ${activeTemplate.fields.map((definition) => {
              const local = definition.origin === activeTemplate.name;
              const roleClass = definition.role === "Subtype Generating Field" ? "subtype" : local ? "local" : "";
              return `<tr><td class="record-name">${icon("lock")} ${escapeHtml(definition.name)}</td><td>${escapeHtml(definition.type)}</td><td><span class="role-pill ${roleClass}">${escapeHtml(definition.role)}</span></td><td class="field-origin">${escapeHtml(definition.origin)}</td></tr>`;
            }).join("")}
          </tbody></table>
        </section>
      </div>
    </div>`;
  contextPanel.innerHTML = `
    <section class="context-block"><h3>${icon("template")} Template summary</h3><div class="context-card"><ul class="relation-list">
      <li><span class="relation-avatar">P</span><span class="relation-copy"><strong>Freight Document Template</strong><span>Direct parent</span></span></li>
      <li><span class="relation-avatar">1</span><span class="relation-copy"><strong>1 managed Instance</strong><span>Would receive structural changes</span></span></li>
      <li><span class="relation-avatar">B</span><span class="relation-copy"><strong>Temporary Trip Permit view</strong><span>Generated query view</span></span></li>
    </ul></div></section>
    <section class="context-block"><h3>${icon("shield")} Structural rules</h3><div class="context-card integrity-summary"><ul class="issue-list" style="margin-top:0;padding-top:0;border:0">
      <li><span class="health-pulse"></span><span>Inherited Fields precede local Fields.</span></li>
      <li><span class="health-pulse"></span><span>The subtype Field remains terminal.</span></li>
      <li><span class="health-pulse"></span><span>Instance values migrate by stable Field identity.</span></li>
    </ul></div></section>`;
  contentPanel.querySelector("#plan-field")?.addEventListener("click", openFieldPlan);
  contentPanel.querySelector("#edit-definition")?.addEventListener("click", () => showToast("Definition editing will use the same plan and authorisation boundary."));
  bindViewLinks();
}

function openFieldPlan() {
  showModal(`
    <div class="modal-header"><div class="modal-heading"><h2>Plan Field addition</h2><p>Define the proposed Field. The application will calculate the affected branch before any write is authorised.</p></div><button class="modal-close" data-close-modal>×</button></div>
    <form id="field-plan-form">
      <div class="modal-body">
        <div class="field-identity-box"><span class="icon-wrap">${icon("template")}</span><div><strong>${escapeHtml(activeTemplate.name)}</strong><span>New local Ordinary Field · Inserted before Temporary Trip Permit Type</span></div></div>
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
    <section class="section-card"><div class="section-heading"><h2>Fields used by Temporary Trip Permit</h2><span class="section-hint">Showing ${activeTemplate.fields.length} of ${activeWorkspaceSummary.fields}</span></div>
      <table class="template-fields"><thead><tr><th>Field</th><th>Field Type</th><th>Field Role</th><th>Introduced by</th></tr></thead><tbody>
      ${activeTemplate.fields.map((definition) => `<tr><td class="record-name">${escapeHtml(definition.name)}</td><td>${escapeHtml(definition.type)}</td><td>${escapeHtml(definition.role)}</td><td class="field-origin">${escapeHtml(definition.origin)}</td></tr>`).join("")}
      </tbody></table>
    </section>`;
  contextPanel.innerHTML = `<section class="context-block"><h3>${icon("shield")} Registry integrity</h3><div class="context-card integrity-summary"><div class="integrity-score"><div class="score-ring" style="background:conic-gradient(var(--green) 0 100%, var(--border) 0)"><span style="color:var(--green)">100%</span></div><div class="integrity-copy"><strong>Registry valid</strong><span>Every Field is used and has one valid introducing Template.</span></div></div></div></section>`;
  contentPanel.querySelector("#browse-template")?.addEventListener("click", () => setView("templates"));
  contentPanel.querySelector("#field-from-template")?.addEventListener("click", () => setView("templates"));
  bindViewLinks();
}

function renderSources() {
  contentPanel.innerHTML = `
    ${pageHeader({
      breadcrumb: "<span>Workspace</span><span>/</span><span>Sources</span>",
      title: "Source Files",
      badges: '<span class="badge success">All sources accounted for</span>',
      actions: `<button class="button primary">${icon("plus")} Import source</button>`,
    })}
    <section class="section-card"><div class="section-heading"><h2>Recent source evidence</h2><span class="section-hint">Ordinary Files with stable identities</span></div>
      <table class="record-table"><thead><tr><th>File</th><th>Evidences</th><th>Format</th><th>Integrity</th></tr></thead><tbody>
        <tr data-view-link="record"><td class="record-name">Northland Temporary Trip Permit TP 10482.pdf</td><td>Northland Temporary Trip Permit TP 10482</td><td>PDF · 186 KB</td><td><span class="badge success">Verified</span></td></tr>
        <tr><td class="record-name">Equipment inspection photograph.jpg</td><td>Equipment inspection photograph</td><td>JPEG · 2.4 MB</td><td><span class="badge success">Verified</span></td></tr>
        <tr><td class="record-name">Chase Business Checking Zelle QR Code.pdf</td><td>Chase Business Checking Zelle QR Code</td><td>PDF · 94 KB</td><td><span class="badge success">Verified</span></td></tr>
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
      <div class="metric-card"><span>Templates</span><strong>${activeWorkspaceSummary.templates}</strong><small>All parent relationships valid</small></div>
      <div class="metric-card"><span>Instances</span><strong>${activeWorkspaceSummary.instances}</strong><small>Exact Field contracts</small></div>
      <div class="metric-card"><span>Fields</span><strong>${activeWorkspaceSummary.fields}</strong><small>One valid introducer each</small></div>
      <div class="metric-card"><span>Prime types</span><strong>${activeWorkspaceSummary.primeTypes}</strong><small>All storage roots present</small></div>
    </div>
    <div class="governance-checks" style="margin-top:18px">
      ${[
        ["Schema graph", "No missing parents, cycles, or invalid subtype boundaries."],
        ["Instance contracts", "Every Instance matches its exact ordered Template Fields."],
        ["Field Registry", "Every registered Field is used and has a valid introducer."],
        ["Relationships", "All populated relationships resolve to existing records."],
        ["Source Files", "Every managed source resolves and matches its stored checksum."],
        ["Recovery journal", "No incomplete operation or rollback remains pending."],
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
  if (currentView === "home") renderHome();
  else if (currentView === "templates") renderTemplates();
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
    ...recentRecords.map((record) => ({ title: record.name, subtitle: `${record.type} · ${record.element}`, kind: "Instance", view: "record" })),
    { title: activeTemplate.name, subtitle: "Template · Document branch", kind: "Template", view: "templates" },
    ...activeTemplate.fields.slice(12, 18).map((definition) => ({ title: definition.name, subtitle: `${definition.type} · ${definition.origin}`, kind: "Field", view: "fields" })),
  ];
  const resultsMarkup = (query = "") => items
    .filter((item) => `${item.title} ${item.subtitle}`.toLowerCase().includes(query.toLowerCase()))
    .map((item, index) => `<button class="search-result${index === 0 ? " selected" : ""}" type="button" data-search-view="${item.view}"><span class="search-result-icon">${icon(item.kind === "Template" ? "template" : item.kind === "Field" ? "fields" : "database")}</span><span><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.subtitle)}</small></span><span>${escapeHtml(item.kind)}</span></button>`).join("");
  showModal(`
    <div class="modal-body">
      <div class="search-input-wrap">${icon("search")}<input id="search-input" autocomplete="off" placeholder="Search the knowledge system" /><kbd>Esc</kbd></div>
      <div class="search-results" id="search-results">${resultsMarkup()}</div>
    </div>`, "search-modal");
  const input = modalLayer.querySelector("#search-input");
  const results = modalLayer.querySelector("#search-results");
  const bindResults = () => results.querySelectorAll("[data-search-view]").forEach((button) => button.addEventListener("click", () => { closeModal(); setView(button.dataset.searchView); }));
  bindResults();
  input.addEventListener("input", () => { results.innerHTML = resultsMarkup(input.value); bindResults(); });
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
  render();
}

document.querySelectorAll("[data-view]").forEach((button) => button.addEventListener("click", () => setView(button.dataset.view)));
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
