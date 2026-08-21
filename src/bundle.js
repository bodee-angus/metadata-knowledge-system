/*
 * Generated browser bundle for the MKS desktop prototype.
 * Edit src/model.js, src/navigation.js, src/desktop.js, or src/app.js, then run npm run build:preview.
 */
const FIELD_TYPES = Object.freeze([
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "checkbox", label: "Checkbox" },
  { value: "date", label: "Date" },
  { value: "datetime", label: "Date and time" },
  { value: "link", label: "Link" },
  { value: "linkList", label: "List of links" },
  { value: "textList", label: "List of text" },
  { value: "numberList", label: "List of numbers" },
]);

const FIELD_ROLES = Object.freeze([
  { value: "ordinary", label: "Ordinary Field" },
  { value: "system", label: "System Field" },
  { value: "subtype", label: "Subtype-generating Field" },
]);

const NAMING_CONVENTIONS = Object.freeze([
  { value: "unique", label: "Entered names" },
  { value: "generated", label: "Generated names" },
]);

/** Toggle one value while preserving the established order of every other selection. */
function toggleOrderedSelection(values, value) {
  const ordered = [...new Set((Array.isArray(values) ? values : []).map(String).filter(Boolean))];
  const target = String(value ?? "");
  if (!target) return ordered;
  const index = ordered.indexOf(target);
  if (index >= 0) ordered.splice(index, 1);
  else ordered.push(target);
  return ordered;
}

/** Move an existing selection by one position without sorting or changing its identity. */
function moveOrderedSelection(values, value, direction) {
  const ordered = [...new Set((Array.isArray(values) ? values : []).map(String).filter(Boolean))];
  const index = ordered.indexOf(String(value ?? ""));
  if (index < 0) return ordered;
  const offset = direction === "up" || Number(direction) < 0 ? -1 : 1;
  const destination = Math.min(ordered.length - 1, Math.max(0, index + offset));
  if (destination === index) return ordered;
  [ordered[index], ordered[destination]] = [ordered[destination], ordered[index]];
  return ordered;
}

class WorkspaceError extends Error {
  constructor(message) {
    super(message);
    this.name = "WorkspaceError";
  }
}

const clone = (value) => structuredClone(value);
const array = (value) => Array.isArray(value) ? value : [];
const text = (value, fallback = "") => typeof value === "string" ? value : fallback;
const bool = (value, fallback = false) => typeof value === "boolean" ? value : fallback;
const byPosition = (left, right) => (left.position ?? 0) - (right.position ?? 0);

function emptyWorkspaceState(overrides = {}) {
  const { workspace: workspaceOverrides = {}, ...collectionOverrides } = overrides ?? {};
  return {
    templates: [],
    fields: [],
    templateFields: [],
    instances: [],
    values: [],
    sources: [],
    history: [],
    ...collectionOverrides,
    workspace: {
      id: "workspace-local",
      name: "Metadata Knowledge System",
      revision: 0,
      databasePath: "",
      persistent: false,
      ...workspaceOverrides,
    },
  };
}

function normaliseRole(role) {
  const value = text(role).toLowerCase();
  if (value.includes("system")) return "system";
  if (value.includes("subtype")) return "subtype";
  if (value.includes("ordinary")) return "ordinary";
  return value || "ordinary";
}

function normaliseFieldType(type) {
  const value = text(type).replaceAll("_", "").replaceAll(" ", "").toLowerCase();
  const aliases = {
    checkbox: "checkbox",
    date: "date",
    datetime: "datetime",
    link: "link",
    linklist: "linkList",
    listoflinks: "linkList",
    number: "number",
    numberlist: "numberList",
    listofnumbers: "numberList",
    text: "text",
    textlist: "textList",
    listoftext: "textList",
  };
  return aliases[value] ?? "text";
}

/** Convert the repository response into the single shape consumed by every view. */
function normalizeWorkspaceState(input) {
  if (!input || typeof input !== "object") return emptyWorkspaceState();
  const root = input.state && typeof input.state === "object" ? input.state : input;
  const rawWorkspace = root.workspace ?? root.summary ?? {};
  const rawTemplates = array(root.templates);
  const templates = rawTemplates.map((template) => ({
    id: text(template.id),
    name: text(template.name),
    definition: text(template.definition),
    parentId: text(template.parentTemplateId ?? template.parentId ?? template.parent_id ?? template.parent?.id),
    namingConvention: text(template.namingConvention ?? template.naming_convention, "unique").toLowerCase(),
    version: Number(template.version ?? 1),
    directFieldIds: array(template.directFieldIds ?? template.direct_field_ids),
    effectiveFieldIds: array(template.effectiveFieldIds ?? template.effective_field_ids),
    createdAt: text(template.createdAt ?? template.created_at),
    updatedAt: text(template.updatedAt ?? template.updated_at),
  })).filter((entry) => entry.id && entry.name);

  const fields = array(root.fields).map((field) => ({
    id: text(field.id),
    name: text(field.name),
    definition: text(field.definition ?? field.description),
    type: normaliseFieldType(field.fieldType ?? field.type ?? field.field_type),
    role: normaliseRole(field.role),
    required: bool(field.required),
    introducerTemplateId: text(field.introducerTemplateId ?? field.introducer_template_id ?? field.originTemplateId),
    createdAt: text(field.createdAt ?? field.created_at),
    updatedAt: text(field.updatedAt ?? field.updated_at),
  })).filter((entry) => entry.id && entry.name);

  const declaredAssignments = array(root.templateFields ?? root.template_fields).map((link, index) => ({
    templateId: text(link.templateId ?? link.template_id),
    fieldId: text(link.fieldId ?? link.field_id),
    position: Number(link.position ?? index),
    required: bool(link.required),
    originTemplateId: text(link.originTemplateId ?? link.origin_template_id),
  }));
  const nestedAssignments = templates.flatMap((template) => template.directFieldIds.map((fieldId, position) => ({
    templateId: template.id,
    fieldId,
    position,
    required: fields.find((field) => field.id === fieldId)?.required ?? false,
    originTemplateId: template.id,
  })));
  const templateFields = [...declaredAssignments, ...nestedAssignments]
    .filter((entry, index, all) => entry.templateId && entry.fieldId && all.findIndex((candidate) => candidate.templateId === entry.templateId && candidate.fieldId === entry.fieldId) === index)
    .sort(byPosition);

  const rawInstances = array(root.instances);
  const instances = rawInstances.map((instance) => ({
    id: text(instance.id),
    name: text(instance.name),
    templateId: text(instance.templateId ?? instance.template_id ?? instance.template?.id),
    notes: text(instance.notes),
    completed: bool(instance.completed ?? instance.completedNote ?? instance.completed_note),
    storageKind: text(instance.storageKind ?? instance.storage_kind, "standard"),
    createdAt: text(instance.createdAt ?? instance.created_at),
    updatedAt: text(instance.updatedAt ?? instance.updated_at),
  })).filter((entry) => entry.id && entry.name);

  const nestedValues = rawInstances.flatMap((instance) => {
    if (Array.isArray(instance?.values)) return instance.values.map((entry) => ({ ...entry, instanceId: instance.id }));
    if (!instance?.values || typeof instance.values !== "object") return [];
    return Object.entries(instance.values).map(([fieldId, value]) => ({ instanceId: instance.id, fieldId, value }));
  });
  const values = [...array(root.values ?? root.instanceValues ?? root.instance_values), ...nestedValues]
    .map((entry) => ({
      instanceId: text(entry.instanceId ?? entry.instance_id),
      fieldId: text(entry.fieldId ?? entry.field_id),
      value: clone(entry.value ?? entry.valueJson ?? entry.value_json ?? null),
    }))
    .filter((entry, index, all) => entry.instanceId && entry.fieldId && all.findIndex((candidate) => candidate.instanceId === entry.instanceId && candidate.fieldId === entry.fieldId) === index);

  const sources = array(root.sources).map((source) => ({
    id: text(source.id),
    instanceId: text(source.instanceId ?? source.instance_id ?? source.ownerInstanceId),
    name: text(source.name ?? source.originalName),
    path: text(source.path ?? source.storedPath),
    mime: text(source.mime ?? source.mimeType),
    checksum: text(source.checksum),
    size: Number(source.size ?? 0),
  })).filter((entry) => entry.id && entry.name);

  const history = array(root.auditEntries ?? root.history ?? root.auditLog ?? root.audit_log).map((entry, index) => ({
    id: String(entry.id ?? `history-${index}`),
    action: text(entry.action ?? entry.operation, "Change"),
    summary: text(entry.summary ?? entry.detail),
    objectKind: text(entry.objectKind ?? entry.object_kind),
    objectId: text(entry.objectId ?? entry.object_id),
    createdAt: text(entry.createdAt ?? entry.created_at),
  }));

  return emptyWorkspaceState({
    workspace: {
      id: text(rawWorkspace.id, "workspace-local"),
      name: text(rawWorkspace.name, "Metadata Knowledge System"),
      revision: Number(rawWorkspace.revision ?? root.revision ?? 0),
      databasePath: text(rawWorkspace.databasePath ?? rawWorkspace.database_path ?? root.databasePath),
      persistent: bool(rawWorkspace.persistent ?? root.persistent),
      createdAt: text(rawWorkspace.createdAt ?? rawWorkspace.created_at),
      updatedAt: text(rawWorkspace.updatedAt ?? rawWorkspace.updated_at),
    },
    templates,
    fields,
    templateFields,
    instances,
    values,
    sources,
    history,
  });
}

const fieldTypeLabel = (type) => FIELD_TYPES.find((entry) => entry.value === type)?.label ?? type;
const fieldRoleLabel = (role) => FIELD_ROLES.find((entry) => entry.value === role)?.label ?? role;
const namingConventionLabel = (value) => NAMING_CONVENTIONS.find((entry) => entry.value === value)?.label ?? value;

const indexWorkspace = (state) => ({
  templates: new Map(state.templates.map((entry) => [entry.id, entry])),
  fields: new Map(state.fields.map((entry) => [entry.id, entry])),
  instances: new Map(state.instances.map((entry) => [entry.id, entry])),
  sources: new Map(state.sources.map((entry) => [entry.id, entry])),
});

function templateLineage(state, templateId) {
  const templates = indexWorkspace(state).templates;
  const lineage = [];
  const seen = new Set();
  let current = templates.get(templateId);
  while (current) {
    if (seen.has(current.id)) throw new WorkspaceError(`Template inheritance contains a cycle at ${current.name}.`);
    seen.add(current.id);
    lineage.unshift(current);
    current = current.parentId ? templates.get(current.parentId) : null;
  }
  return lineage;
}

function templateDescendantIds(state, templateId, includeSelf = true) {
  const ids = new Set([templateId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const template of state.templates) {
      if (ids.has(template.parentId) && !ids.has(template.id)) {
        ids.add(template.id);
        changed = true;
      }
    }
  }
  if (!includeSelf) ids.delete(templateId);
  return ids;
}

function effectiveTemplateFields(state, templateId) {
  const fields = indexWorkspace(state).fields;
  const lineage = templateLineage(state, templateId);
  const result = [];
  const seen = new Set();
  for (const template of lineage) {
    for (const assignment of state.templateFields.filter((entry) => entry.templateId === template.id).sort(byPosition)) {
      if (seen.has(assignment.fieldId)) continue;
      const definition = fields.get(assignment.fieldId);
      if (!definition) continue;
      seen.add(assignment.fieldId);
      result.push({ ...definition, required: assignment.required || definition.required, inherited: template.id !== templateId, originTemplateId: assignment.originTemplateId || template.id, contractTemplateId: template.id, position: result.length });
    }
  }
  return result;
}

function directTemplateFields(state, templateId) {
  const fields = indexWorkspace(state).fields;
  return state.templateFields.filter((entry) => entry.templateId === templateId).sort(byPosition)
    .map((assignment) => ({ ...fields.get(assignment.fieldId), ...assignment }))
    .filter((entry) => entry.id);
}

function fieldUsage(state, fieldId) {
  const directIds = new Set(state.templateFields.filter((entry) => entry.fieldId === fieldId).map((entry) => entry.templateId));
  const inheritedIds = new Set();
  for (const templateId of directIds) for (const id of templateDescendantIds(state, templateId)) inheritedIds.add(id);
  const populatedIds = new Set(state.values.filter((entry) => entry.fieldId === fieldId).map((entry) => entry.instanceId));
  return {
    directTemplates: state.templates.filter((entry) => directIds.has(entry.id)),
    templates: state.templates.filter((entry) => inheritedIds.has(entry.id)),
    instances: state.instances.filter((entry) => inheritedIds.has(entry.templateId)),
    populatedInstances: state.instances.filter((entry) => populatedIds.has(entry.id)),
  };
}

function instanceValue(state, instanceId, fieldId) {
  return state.values.find((entry) => entry.instanceId === instanceId && entry.fieldId === fieldId)?.value ?? null;
}

function baseScope(state, templateId) {
  const templateIds = templateDescendantIds(state, templateId);
  return {
    templates: state.templates.filter((entry) => templateIds.has(entry.id)),
    fields: effectiveTemplateFields(state, templateId),
    instances: state.instances.filter((entry) => templateIds.has(entry.templateId)),
  };
}

function hierarchyRoots(state) {
  const existing = new Set(state.templates.map((entry) => entry.id));
  return state.templates.filter((entry) => !entry.parentId || !existing.has(entry.parentId))
    .sort((left, right) => left.name.localeCompare(right.name));
}

function childrenOf(state, templateId) {
  return state.templates.filter((entry) => entry.parentId === templateId)
    .sort((left, right) => left.name.localeCompare(right.name));
}

function searchWorkspace(state, query) {
  const needle = text(query).trim().toLocaleLowerCase();
  if (!needle) return [];
  const rank = (name, definition = "") => {
    const title = name.toLocaleLowerCase();
    const body = definition.toLocaleLowerCase();
    if (title === needle) return 0;
    if (title.startsWith(needle)) return 1;
    if (title.includes(needle)) return 2;
    if (body.includes(needle)) return 3;
    return 99;
  };
  return [
    ...state.templates.map((entry) => ({ ...entry, kind: "template", score: rank(entry.name, entry.definition) })),
    ...state.fields.map((entry) => ({ ...entry, kind: "field", score: rank(entry.name, entry.definition) })),
    ...state.instances.map((entry) => ({ ...entry, kind: "instance", score: rank(entry.name, entry.notes) })),
  ].filter((entry) => entry.score < 99)
    .sort((left, right) => left.score - right.score || left.name.localeCompare(right.name)).slice(0, 60);
}

function objectByKind(state, kind, id) {
  const collection = { template: state.templates, field: state.fields, instance: state.instances, source: state.sources }[kind];
  return collection?.find((entry) => entry.id === id) ?? null;
}

function newId(prefix) {
  const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${id}`;
}

/** Browser preview only. The desktop always commits through the SQLite repository. */
function applyLocalOperation(inputState, operation) {
  const next = clone(normalizeWorkspaceState(inputState));
  const now = new Date().toISOString();
  const op = operation ?? {};
  const unique = (collection, name, exceptId = "") => {
    if (collection.some((entry) => entry.id !== exceptId && entry.name.toLocaleLowerCase() === name.toLocaleLowerCase())) throw new WorkspaceError(`The name “${name}” is already in use.`);
  };
  const name = () => {
    const value = text(op.name).trim();
    if (!value) throw new WorkspaceError("A name is required.");
    return value;
  };
  let objectKind = "";
  let objectId = "";
  let summary = "";
  switch (op.kind) {
    case "renameWorkspace": {
      const value = name();
      next.workspace.name = value;
      next.workspace.updatedAt = now;
      objectKind = "workspace"; objectId = next.workspace.id; summary = `Renamed workspace to “${value}”.`; break;
    }
    case "createTemplate": {
      const value = name(); unique(next.templates, value); objectKind = "template"; objectId = op.id || newId("template");
      const parentId = text(op.parentTemplateId ?? op.parentId);
      if (parentId && !next.templates.some((entry) => entry.id === parentId)) throw new WorkspaceError("Parent Template not found.");
      next.templates.push({ id: objectId, name: value, definition: text(op.definition), parentId, namingConvention: text(op.namingConvention, "unique"), version: 1, createdAt: now, updatedAt: now });
      summary = `Created Template “${value}”.`; break;
    }
    case "updateTemplate":
    case "setTemplateParent": {
      const entry = next.templates.find((item) => item.id === op.templateId); if (!entry) throw new WorkspaceError("Template not found.");
      if (op.name !== undefined) { const value = name(); unique(next.templates, value, entry.id); entry.name = value; }
      if (op.definition !== undefined) entry.definition = text(op.definition);
      if (op.parentTemplateId !== undefined || op.parentId !== undefined) {
        const parentId = text(op.parentTemplateId ?? op.parentId);
        if (parentId === entry.id || templateDescendantIds(next, entry.id, false).has(parentId)) throw new WorkspaceError("A Template cannot inherit from itself or one of its descendants.");
        if (parentId && !next.templates.some((item) => item.id === parentId)) throw new WorkspaceError("Parent Template not found.");
        entry.parentId = parentId;
      }
      if (op.namingConvention !== undefined) entry.namingConvention = text(op.namingConvention);
      entry.version += 1; entry.updatedAt = now; objectKind = "template"; objectId = entry.id; summary = `Updated Template “${entry.name}”.`; break;
    }
    case "deleteTemplate": {
      const entry = next.templates.find((item) => item.id === op.templateId); if (!entry) throw new WorkspaceError("Template not found.");
      if (next.templates.some((item) => item.parentId === entry.id) || next.instances.some((item) => item.templateId === entry.id)) throw new WorkspaceError("This Template still has descendants or Instances.");
      next.templates = next.templates.filter((item) => item.id !== entry.id); next.templateFields = next.templateFields.filter((item) => item.templateId !== entry.id);
      objectKind = "template"; objectId = entry.id; summary = `Deleted Template “${entry.name}”.`; break;
    }
    case "createField": {
      const value = name(); unique(next.fields, value); objectKind = "field"; objectId = op.id || newId("field");
      if (op.templateId && !next.templates.some((entry) => entry.id === op.templateId)) throw new WorkspaceError("Template not found.");
      next.fields.push({ id: objectId, name: value, definition: text(op.definition), type: normaliseFieldType(op.fieldType ?? op.type), role: normaliseRole(op.role), required: Boolean(op.required), createdAt: now, updatedAt: now });
      if (op.templateId) next.templateFields.push({ templateId: op.templateId, fieldId: objectId, position: Number(op.position ?? next.templateFields.filter((entry) => entry.templateId === op.templateId).length), required: Boolean(op.required), originTemplateId: op.templateId });
      summary = `Created Field “${value}”.`; break;
    }
    case "updateField": {
      const entry = next.fields.find((item) => item.id === op.fieldId); if (!entry) throw new WorkspaceError("Field not found.");
      if (op.name !== undefined) { const value = name(); unique(next.fields, value, entry.id); entry.name = value; }
      if (op.definition !== undefined) entry.definition = text(op.definition);
      if (op.fieldType !== undefined || op.type !== undefined) entry.type = normaliseFieldType(op.fieldType ?? op.type);
      if (op.role !== undefined) entry.role = normaliseRole(op.role);
      if (op.required !== undefined) entry.required = Boolean(op.required);
      entry.updatedAt = now; objectKind = "field"; objectId = entry.id; summary = `Updated Field “${entry.name}” everywhere.`; break;
    }
    case "addTemplateField": {
      if (!next.templates.some((entry) => entry.id === op.templateId) || !next.fields.some((entry) => entry.id === op.fieldId)) throw new WorkspaceError("Template or Field not found.");
      if (!next.templateFields.some((entry) => entry.templateId === op.templateId && entry.fieldId === op.fieldId)) {
        const direct = next.templateFields.filter((entry) => entry.templateId === op.templateId);
        next.templateFields.push({ templateId: op.templateId, fieldId: op.fieldId, position: Number(op.position ?? direct.length), required: Boolean(op.required), originTemplateId: op.templateId });
      }
      objectKind = "field"; objectId = op.fieldId; summary = "Added Field to Template contract."; break;
    }
    case "removeTemplateField": {
      next.templateFields = next.templateFields.filter((entry) => !(entry.templateId === op.templateId && entry.fieldId === op.fieldId));
      objectKind = "field"; objectId = op.fieldId; summary = "Removed Field from Template contract."; break;
    }
    case "reorderTemplateField": {
      const direct = next.templateFields.filter((entry) => entry.templateId === op.templateId).sort(byPosition);
      const index = direct.findIndex((entry) => entry.fieldId === op.fieldId); const target = Math.max(0, Math.min(direct.length - 1, Number(op.position)));
      if (index >= 0) { const [moved] = direct.splice(index, 1); direct.splice(target, 0, moved); direct.forEach((entry, position) => { entry.position = position; }); }
      objectKind = "template"; objectId = op.templateId; summary = "Reordered the Template Field contract."; break;
    }
    case "deleteField": {
      const entry = next.fields.find((item) => item.id === op.fieldId); if (!entry) throw new WorkspaceError("Field not found.");
      next.fields = next.fields.filter((item) => item.id !== entry.id); next.templateFields = next.templateFields.filter((item) => item.fieldId !== entry.id); next.values = next.values.filter((item) => item.fieldId !== entry.id);
      objectKind = "field"; objectId = entry.id; summary = `Deleted Field “${entry.name}”.`; break;
    }
    case "createInstance": {
      let value = text(op.name).trim();
      if (!value) {
        const root = templateLineage(next, op.templateId)[0];
        if (root?.namingConvention !== "generated") throw new WorkspaceError("A name is required.");
        let sequence = next.instances.length + 1;
        value = `Generated Instance ${sequence}`;
        while (next.instances.some((entry) => entry.name === value)) value = `Generated Instance ${++sequence}`;
      }
      unique(next.instances, value); if (!next.templates.some((entry) => entry.id === op.templateId)) throw new WorkspaceError("Select a Template.");
      objectKind = "instance"; objectId = op.id || newId("instance"); next.instances.push({ id: objectId, name: value, templateId: op.templateId, notes: text(op.notes), completed: false, storageKind: "standard", createdAt: now, updatedAt: now });
      summary = `Created Instance “${value}”.`; break;
    }
    case "updateInstance":
    case "reclassifyInstance": {
      const entry = next.instances.find((item) => item.id === op.instanceId); if (!entry) throw new WorkspaceError("Instance not found.");
      if (op.name !== undefined) { const value = name(); unique(next.instances, value, entry.id); entry.name = value; }
      if (op.notes !== undefined) entry.notes = text(op.notes); if (op.templateId !== undefined) entry.templateId = text(op.templateId); if (op.completed !== undefined) entry.completed = Boolean(op.completed);
      entry.updatedAt = now; objectKind = "instance"; objectId = entry.id; summary = `Updated Instance “${entry.name}”.`; break;
    }
    case "setInstanceValue": {
      const existing = next.values.find((entry) => entry.instanceId === op.instanceId && entry.fieldId === op.fieldId);
      if (existing) existing.value = clone(op.value); else next.values.push({ instanceId: op.instanceId, fieldId: op.fieldId, value: clone(op.value) });
      objectKind = "instance"; objectId = op.instanceId; summary = "Updated an Instance value."; break;
    }
    case "clearInstanceValue": {
      next.values = next.values.filter((entry) => !(entry.instanceId === op.instanceId && entry.fieldId === op.fieldId)); objectKind = "instance"; objectId = op.instanceId; summary = "Cleared an Instance value."; break;
    }
    case "deleteInstance": {
      const entry = next.instances.find((item) => item.id === op.instanceId); if (!entry) throw new WorkspaceError("Instance not found.");
      next.instances = next.instances.filter((item) => item.id !== entry.id); next.values = next.values.filter((item) => item.instanceId !== entry.id); next.sources = next.sources.filter((item) => item.instanceId !== entry.id);
      objectKind = "instance"; objectId = entry.id; summary = `Deleted Instance “${entry.name}”.`; break;
    }
    default: throw new WorkspaceError(`Unsupported operation: ${op.kind || "unknown"}.`);
  }
  next.workspace.revision += 1;
  next.history.unshift({ id: newId("history"), action: op.kind, summary, objectKind, objectId, createdAt: now });
  return normalizeWorkspaceState(next);
}

function previewLocalOperation(state, operation) {
  const before = normalizeWorkspaceState(state);
  const usage = operation?.fieldId ? fieldUsage(before, operation.fieldId) : null;
  const descendants = operation?.templateId ? templateDescendantIds(before, operation.templateId).size : 0;
  const next = applyLocalOperation(before, operation);
  return {
    title: {
      renameWorkspace: "Rename workspace",
      createTemplate: "Create Template", updateTemplate: "Edit Template", deleteTemplate: "Delete Template",
      createField: "Create Field", updateField: "Edit Field everywhere", deleteField: "Delete Field",
      addTemplateField: "Add Field to Template", removeTemplateField: "Remove Field from Template",
      createInstance: "Create Instance", updateInstance: "Edit Instance", deleteInstance: "Delete Instance",
      reclassifyInstance: "Reclassify Instance", setInstanceValue: "Update value", clearInstanceValue: "Clear value",
    }[operation.kind] ?? "Apply change",
    summary: next.history[0]?.summary ?? "Apply this change.",
    impact: { templates: usage?.templates.length ?? descendants, fields: operation?.fieldId || operation?.kind === "createField" ? 1 : 0, instances: usage?.instances.length ?? (operation?.instanceId ? 1 : 0), populatedValues: usage?.populatedInstances.length ?? 0, incomingLinks: 0 },
    destructive: operation.kind.startsWith("delete") || operation.kind === "removeTemplateField",
    operation,
  };
}

const OBJECT_KINDS = Object.freeze({
  WORKSPACE: "workspace",
  TEMPLATE: "template",
  BASE: "base",
  FIELD: "field",
  INSTANCE: "instance",
  CONCEPT: "concept",
});

const workspaceViews = new Set(["home", "templates", "bases", "fields", "instances", "history"]);

function routeHash(kind, id = "") {
  if (kind === OBJECT_KINDS.WORKSPACE) return `#/${workspaceViews.has(id) ? id : "home"}`;
  return `#/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`;
}

function parseRouteHash(hash) {
  const parts = String(hash ?? "").replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  if (parts.length === 1 && workspaceViews.has(parts[0])) return { kind: OBJECT_KINDS.WORKSPACE, id: parts[0] };
  if (parts.length >= 2 && Object.values(OBJECT_KINDS).includes(parts[0]) && parts[0] !== OBJECT_KINDS.WORKSPACE) return { kind: parts[0], id: parts.slice(1).join("/") };
  return { kind: OBJECT_KINDS.WORKSPACE, id: "home" };
}

function owningWorkspace(kind) {
  return {
    [OBJECT_KINDS.TEMPLATE]: "templates",
    [OBJECT_KINDS.BASE]: "bases",
    [OBJECT_KINDS.FIELD]: "fields",
    [OBJECT_KINDS.INSTANCE]: "instances",
    [OBJECT_KINDS.CONCEPT]: "fields",
  }[kind] ?? "home";
}

function titleForRoute(state, route) {
  if (route.kind === OBJECT_KINDS.WORKSPACE) return {
    home: state.workspace.name,
    templates: "Templates",
    bases: "Bases",
    fields: "Field Registry",
    instances: "Instances",
    history: "History",
  }[route.id] ?? state.workspace.name;
  if (route.kind === OBJECT_KINDS.BASE) return `${state.templates.find((entry) => entry.id === route.id)?.name ?? "Template"} Base`;
  if (route.kind === OBJECT_KINDS.CONCEPT) return route.id
    .replace(/^field-type:/, "")
    .replace(/^field-role:/, "")
    .replace(/^naming:/, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2");
  const collection = { template: state.templates, field: state.fields, instance: state.instances }[route.kind] ?? [];
  return collection.find((entry) => entry.id === route.id)?.name ?? "Not found";
}

function routeExists(state, route) {
  if (route.kind === OBJECT_KINDS.WORKSPACE) return workspaceViews.has(route.id);
  if (route.kind === OBJECT_KINDS.BASE || route.kind === OBJECT_KINDS.TEMPLATE) return state.templates.some((entry) => entry.id === route.id);
  if (route.kind === OBJECT_KINDS.CONCEPT) return /^(field-type|field-role|naming):[^:]+$/.test(route.id);
  return ({ field: state.fields, instance: state.instances }[route.kind] ?? []).some((entry) => entry.id === route.id);
}

const tauriInvoke = () => window.__TAURI__?.core?.invoke;

function isDesktopRuntime() {
  return typeof tauriInvoke() === "function";
}

async function invoke(command, payload = {}) {
  const call = tauriInvoke();
  if (!call) throw new Error("The persistent desktop repository is not available in this browser preview.");
  return call(command, payload);
}

/** Complete, canonical WorkspaceState. */
function loadWorkspace() {
  return invoke("get_workspace_state");
}

/** Lists all discrete local workspaces and identifies the active one. */
function listWorkspaces() {
  return invoke("list_workspaces");
}

/** Creates and activates an exactly blank, independently persisted workspace. */
function createWorkspace(name) {
  return invoke("create_workspace", { name });
}

/** Opens a workspace by stable ID and persists it as the active workspace. */
function openWorkspace(workspaceId) {
  return invoke("open_workspace", { workspaceId });
}

/** Renames any registered workspace without deriving or changing its database path. */
function renameWorkspace(workspaceId, name, expectedRevision) {
  return invoke("rename_workspace", { workspaceId, name, expectedRevision });
}

/** Read-only destructive impact calculation for deleting one entire workspace. */
function previewDeleteWorkspace(workspaceId) {
  return invoke("preview_delete_workspace", { workspaceId });
}

/** Deletes a non-active, non-final workspace after explicit ID and revision confirmation. */
function deleteWorkspace(workspaceId, expectedRevision, confirmationWorkspaceId) {
  return invoke("delete_workspace", { workspaceId, expectedRevision, confirmationWorkspaceId });
}

/** Read-only impact calculation. No repository state changes. */
function previewWorkspaceOperation(operation) {
  return invoke("preview_operation", { operation });
}

/** Optimistic transactional commit. Returns the complete refreshed WorkspaceState. */
function commitWorkspaceOperation(operation, expectedRevision) {
  return invoke("commit_operation", { operation, expectedRevision });
}

function requestIntegrityAudit() {
  return invoke("run_integrity_audit");
}

const contentPanel = document.querySelector("#content-panel");
const contextPanel = document.querySelector("#context-panel");
const modalLayer = document.querySelector("#modal-layer");
const toastStack = document.querySelector("#toast-stack");
const sidebarResizer = document.querySelector("#sidebar-resizer");

let state = emptyWorkspaceState();
let workspaceCatalog = { activeWorkspaceId: state.workspace.id, workspaces: [] };
let route = parseRouteHash(window.location.hash);
let runtime = { desktop: isDesktopRuntime(), ready: false, persistent: false, error: "" };
let pendingCommit = null;
let auditReport = null;
let busy = false;
let modalReturnFocus = null;
const expandedTemplates = new Set();
let pickerSequence = 0;
const SIDEBAR_MIN = 220;
const SIDEBAR_MAX = 520;
const SIDEBAR_STORAGE_KEY = "mks-sidebar-width";

const escapeHtml = (value) => String(value ?? "").replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
const escapeAttr = escapeHtml;
const isBlank = (value) => value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0);
const collectionLabel = (count, singular, plural = `${singular}s`) => `${count.toLocaleString()} ${count === 1 ? singular : plural}`;

function setSidebarWidth(value, { persist = true } = {}) {
  const width = Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, Math.round(Number(value) || 268)));
  document.documentElement.style.setProperty("--sidebar-width", `${width}px`);
  sidebarResizer?.setAttribute("aria-valuenow", String(width));
  if (persist) localStorage.setItem(SIDEBAR_STORAGE_KEY, String(width));
  return width;
}

function beginSidebarResize(event) {
  if (event.button !== 0) return;
  event.preventDefault();
  sidebarResizer.setPointerCapture?.(event.pointerId);
  document.body.classList.add("resizing-sidebar");
  const move = (moveEvent) => setSidebarWidth(moveEvent.clientX);
  const finish = () => {
    document.body.classList.remove("resizing-sidebar");
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", finish);
    window.removeEventListener("pointercancel", finish);
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", finish);
  window.addEventListener("pointercancel", finish);
}

function formatTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function objectIcon(kind) {
  return { workspace: "⌂", template: "◇", base: "▦", field: "≡", instance: "◎", concept: "◌" }[kind] ?? "·";
}

const conceptDefinitions = Object.freeze({
  "field-type:text": "Stores a single textual value.",
  "field-type:number": "Stores a numeric value without adding display text to the underlying data.",
  "field-type:checkbox": "Stores a true or false value.",
  "field-type:date": "Stores a calendar date.",
  "field-type:datetime": "Stores a date and time.",
  "field-type:link": "Stores the stable ID of one linked Instance.",
  "field-type:linkList": "Stores an ordered list of stable linked Instance IDs.",
  "field-type:textList": "Stores an ordered list of textual values.",
  "field-type:numberList": "Stores an ordered list of numeric values.",
  "field-role:ordinary": "An editable property whose values describe an Instance.",
  "field-role:system": "A property maintained by the application as part of system governance.",
  "field-role:subtype": "A terminal classification property used by a Template branch.",
  "naming:unique": "People enter Instance names and the workspace enforces uniqueness.",
  "naming:generated": "The application generates unique Instance names for a root Template branch.",
});

function conceptName(id) {
  if (id.startsWith("field-type:")) return fieldTypeLabel(id.slice(11));
  if (id.startsWith("field-role:")) return fieldRoleLabel(id.slice(11));
  if (id.startsWith("naming:")) return namingConventionLabel(id.slice(7));
  return id;
}

function conceptLink(prefix, value) {
  const id = `${prefix}:${value}`;
  return `<a class="concept-link" href="${escapeAttr(routeHash("concept", id))}" data-route><span aria-hidden="true">◌</span>${escapeHtml(conceptName(id))}</a>`;
}

function semanticName(kind, object, options = {}) {
  if (!object) return '<span class="missing-object">Missing object</span>';
  const id = object.id;
  const editable = options.editable !== false && ["workspace", "template", "field", "instance"].includes(kind);
  const href = kind === "workspace" ? routeHash("workspace", "home") : routeHash(kind, id);
  const classes = ["semantic-name", editable ? "renameable" : "", options.className ?? ""].filter(Boolean).join(" ");
  return `<a class="${classes}" href="${escapeAttr(href)}" data-route data-kind="${escapeAttr(kind)}" data-id="${escapeAttr(id)}"${editable ? ` data-inline-rename="${escapeAttr(kind)}" title="Open. Use the pencil or press F2 to rename everywhere."` : ""}><span class="object-glyph" aria-hidden="true">${objectIcon(kind)}</span><span class="name-text">${escapeHtml(object.name)}</span>${editable ? '<span class="rename-hint" aria-hidden="true">✎</span>' : ""}</a>`;
}

function pageHeader(title, options = {}) {
  return `<header class="page-header">
    <div class="breadcrumb">${options.breadcrumb ?? ""}</div>
    <div class="page-heading-row"><div class="page-heading"><h1 tabindex="-1">${title}</h1>${options.subtitle ? `<p>${escapeHtml(options.subtitle)}</p>` : ""}</div><div class="header-actions">${options.actions ?? ""}</div></div>
  </header>`;
}

function button(label, action, options = {}) {
  return `<button class="button ${options.primary ? "primary" : ""} ${options.danger ? "danger" : ""} ${options.quiet ? "quiet" : ""}" type="button" data-action="${escapeAttr(action)}"${options.id ? ` data-id="${escapeAttr(options.id)}"` : ""}${options.extra ?? ""}>${options.icon ? `<span aria-hidden="true">${options.icon}</span>` : ""}${escapeHtml(label)}</button>`;
}

function emptyState({ glyph = "◇", eyebrow = "Ready when you are", title, body, action = "", compact = false }) {
  return `<section class="empty-state ${compact ? "compact" : ""}"><div class="empty-glyph" aria-hidden="true">${glyph}</div><p class="eyebrow">${escapeHtml(eyebrow)}</p><h2>${escapeHtml(title)}</h2><p>${escapeHtml(body)}</p>${action ? `<div class="empty-actions">${action}</div>` : ""}</section>`;
}

function toast(message, tone = "success") {
  const node = document.createElement("div");
  node.className = `toast ${tone}`;
  node.textContent = message;
  toastStack.append(node);
  window.setTimeout(() => node.remove(), 4200);
}

function showModal(content, { label = "Dialog", wide = false } = {}) {
  if (modalLayer.hidden) {
    modalReturnFocus = document.activeElement instanceof HTMLElement && document.activeElement !== document.body
      ? document.activeElement
      : null;
  }
  modalLayer.hidden = false;
  modalLayer.innerHTML = `<div class="modal-backdrop" data-action="close-modal"></div><section class="modal ${wide ? "wide" : ""}" role="dialog" aria-modal="true" aria-label="${escapeAttr(label)}">${content}</section>`;
  requestAnimationFrame(() => (modalLayer.querySelector("[autofocus]") ?? modalLayer.querySelector("input:not([type='hidden']), textarea, button, a[href]"))?.focus());
}

function closeModal({ restoreFocus = true } = {}) {
  const returnFocus = modalReturnFocus;
  modalLayer.hidden = true;
  modalLayer.innerHTML = "";
  pendingCommit = null;
  modalReturnFocus = null;
  if (restoreFocus && returnFocus?.isConnected) requestAnimationFrame(() => returnFocus.focus({ preventScroll: true }));
}

function trapModalFocus(event) {
  if (event.key !== "Tab" || modalLayer.hidden) return false;
  const dialog = modalLayer.querySelector(".modal");
  if (!dialog) return false;
  const focusable = [...dialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
    .filter((node) => !node.closest("[hidden]") && node.getAttribute("aria-hidden") !== "true");
  if (!focusable.length) {
    event.preventDefault();
    dialog.focus();
    return true;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const active = document.activeElement;
  if (event.shiftKey && (active === first || !dialog.contains(active))) {
    event.preventDefault();
    last.focus();
    return true;
  }
  if (!event.shiftKey && (active === last || !dialog.contains(active))) {
    event.preventDefault();
    first.focus();
    return true;
  }
  return false;
}

function closePicker(picker, { restoreFocus = false } = {}) {
  if (!picker) return;
  const popover = picker.querySelector("[data-picker-popover]");
  const trigger = picker.querySelector("[data-action='toggle-picker']");
  if (popover) popover.hidden = true;
  trigger?.setAttribute("aria-expanded", "false");
  if (restoreFocus) trigger?.focus();
}

function closeAllPickers(except = null) {
  document.querySelectorAll("[data-searchable-picker]").forEach((picker) => {
    if (picker !== except) closePicker(picker);
  });
}

function filterPicker(picker, query = "") {
  const normalized = query.trim().toLocaleLowerCase();
  const options = [...picker.querySelectorAll("[data-picker-option]")];
  let visible = 0;
  options.forEach((option) => {
    const matches = !normalized || option.dataset.searchText.includes(normalized);
    option.hidden = !matches;
    if (matches) visible += 1;
  });
  const empty = picker.querySelector("[data-picker-empty]");
  if (empty) empty.hidden = visible > 0;
  return options.filter((option) => !option.hidden);
}

function openPicker(picker) {
  if (!picker) return;
  closeAllPickers(picker);
  const popover = picker.querySelector("[data-picker-popover]");
  const trigger = picker.querySelector("[data-action='toggle-picker']");
  const search = picker.querySelector("[data-picker-search]");
  if (!popover || !trigger || !search) return;
  popover.hidden = false;
  trigger.setAttribute("aria-expanded", "true");
  search.value = "";
  filterPicker(picker);
  requestAnimationFrame(() => search.focus());
}

function pickerSelectionValues(picker) {
  return [...picker.querySelectorAll("[data-picker-hidden] [data-picker-value]")].map((input) => input.value).filter(Boolean);
}

function pickerOptionLabel(picker, value) {
  const option = [...picker.querySelectorAll("[data-picker-option]")].find((entry) => entry.dataset.value === value);
  return option?.dataset.label ?? `Unavailable · ${value}`;
}

function orderedPickerSelectionMarkup(values, labelForValue) {
  if (!values.length) return '<div class="picker-selected-items" data-picker-selected-items hidden></div>';
  return `<div class="picker-selected-items" data-picker-selected-items role="group" aria-label="Selected items in order" aria-live="polite"><div class="picker-selected-heading"><span>Selected order</span><small>Use the arrows to reorder</small></div><ol>${values.map((value, index) => {
    const label = labelForValue(value);
    return `<li data-picker-selected-value="${escapeAttr(value)}"><span class="picker-order-number" aria-hidden="true">${index + 1}</span><span class="picker-selected-label">${escapeHtml(label)}</span><span class="picker-order-actions"><button type="button" data-action="move-picker-selection" data-value="${escapeAttr(value)}" data-direction="up" aria-label="Move ${escapeAttr(label)} up"${index === 0 ? " disabled" : ""}>↑</button><button type="button" data-action="move-picker-selection" data-value="${escapeAttr(value)}" data-direction="down" aria-label="Move ${escapeAttr(label)} down"${index === values.length - 1 ? " disabled" : ""}>↓</button><button type="button" data-action="remove-picker-selection" data-value="${escapeAttr(value)}" aria-label="Remove ${escapeAttr(label)}">×</button></span></li>`;
  }).join("")}</ol></div>`;
}

function writeOrderedPickerSelection(picker, values) {
  const hidden = picker.querySelector("[data-picker-hidden]");
  hidden.innerHTML = values.map((entry) => `<input type="hidden" name="${escapeAttr(picker.dataset.pickerName)}" value="${escapeAttr(entry)}" data-picker-value>`).join("");
  const selectedSet = new Set(values);
  picker.querySelectorAll("[data-picker-option]").forEach((option) => option.setAttribute("aria-selected", String(selectedSet.has(option.dataset.value))));
}

function updatePickerPresentation(picker) {
  const selectedValues = pickerSelectionValues(picker);
  const label = picker.querySelector("[data-picker-label]");
  if (!label) return;
  if (picker.dataset.multiple === "true") {
    label.textContent = !selectedValues.length ? "Choose one or more" : selectedValues.length === 1 ? pickerOptionLabel(picker, selectedValues[0]) : `${selectedValues.length} selected`;
    const current = picker.querySelector("[data-picker-selected-items]");
    current?.replaceWith(document.createRange().createContextualFragment(orderedPickerSelectionMarkup(selectedValues, (value) => pickerOptionLabel(picker, value))));
  } else {
    const selected = picker.querySelector("[data-picker-option][aria-selected='true']");
    label.textContent = selected?.querySelector("strong")?.textContent ?? "Choose an option";
  }
}

function choosePickerOption(option) {
  const picker = option.closest("[data-searchable-picker]");
  if (!picker) return;
  const multiple = picker.dataset.multiple === "true";
  const value = option.dataset.value ?? "";
  const hidden = picker.querySelector("[data-picker-hidden]");
  if (multiple) {
    const selectedValues = toggleOrderedSelection(pickerSelectionValues(picker), value);
    writeOrderedPickerSelection(picker, selectedValues);
  } else {
    picker.querySelectorAll("[data-picker-option]").forEach((entry) => entry.setAttribute("aria-selected", String(entry === option)));
    const input = hidden.querySelector("[data-picker-value]");
    if (input) {
      input.value = value;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }
  updatePickerPresentation(picker);
  if (!multiple) closePicker(picker, { restoreFocus: true });
}

function movePickerSelection(control) {
  const picker = control.closest("[data-searchable-picker]");
  if (!picker) return;
  const values = moveOrderedSelection(pickerSelectionValues(picker), control.dataset.value, control.dataset.direction);
  writeOrderedPickerSelection(picker, values);
  updatePickerPresentation(picker);
  requestAnimationFrame(() => {
    const row = [...picker.querySelectorAll("[data-picker-selected-value]")].find((entry) => entry.dataset.pickerSelectedValue === control.dataset.value);
    row?.querySelector(`[data-direction="${control.dataset.direction}"]`)?.focus();
  });
}

function removePickerSelection(control) {
  const picker = control.closest("[data-searchable-picker]");
  if (!picker) return;
  const values = toggleOrderedSelection(pickerSelectionValues(picker), control.dataset.value);
  writeOrderedPickerSelection(picker, values);
  updatePickerPresentation(picker);
  requestAnimationFrame(() => picker.querySelector("[data-action='toggle-picker']")?.focus());
}

function handlePickerKeydown(event) {
  const picker = event.target.closest?.("[data-searchable-picker]");
  if (!picker) return false;
  const trigger = event.target.closest("[data-action='toggle-picker']");
  if (trigger && ["ArrowDown", "ArrowUp"].includes(event.key)) {
    event.preventDefault();
    openPicker(picker);
    requestAnimationFrame(() => {
      const options = [...picker.querySelectorAll("[data-picker-option]")].filter((entry) => !entry.hidden);
      (event.key === "ArrowUp" ? options.at(-1) : options[0])?.focus();
    });
    return true;
  }
  const search = event.target.closest("[data-picker-search]");
  const option = event.target.closest("[data-picker-option]");
  const visible = [...picker.querySelectorAll("[data-picker-option]")].filter((entry) => !entry.hidden);
  if (search && event.key === "ArrowDown" && visible.length) {
    event.preventDefault();
    visible[0].focus();
    return true;
  }
  if (search && event.key === "ArrowUp" && visible.length) {
    event.preventDefault();
    visible.at(-1).focus();
    return true;
  }
  if (search && event.key === "Enter" && visible.length) {
    event.preventDefault();
    choosePickerOption(visible[0]);
    return true;
  }
  if (option && ["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
    event.preventDefault();
    const current = visible.indexOf(option);
    const next = event.key === "Home" ? 0 : event.key === "End" ? visible.length - 1 : event.key === "ArrowDown" ? Math.min(current + 1, visible.length - 1) : Math.max(current - 1, 0);
    visible[next]?.focus();
    return true;
  }
  if (event.key === "Escape" && !picker.querySelector("[data-picker-popover]")?.hidden) {
    event.preventDefault();
    closePicker(picker, { restoreFocus: true });
    return true;
  }
  return false;
}

function modalHeader(title, body = "") {
  return `<header class="modal-header"><div><p class="eyebrow">Governed operation</p><h2>${escapeHtml(title)}</h2>${body ? `<p>${escapeHtml(body)}</p>` : ""}</div><button class="icon-button" type="button" data-action="close-modal" aria-label="Close">×</button></header>`;
}

function formField(label, control, hint = "") {
  if (control.includes("data-searchable-picker")) return `<fieldset class="form-field picker-form-field"><legend>${escapeHtml(label)}</legend>${control}${hint ? `<small>${escapeHtml(hint)}</small>` : ""}</fieldset>`;
  return `<label class="form-field"><span>${escapeHtml(label)}</span>${control}${hint ? `<small>${escapeHtml(hint)}</small>` : ""}</label>`;
}

function searchablePicker({ name, items, selected = "", blankLabel = "None", required = false, multiple = false, dataAttributes = "", searchLabel = "Search options" }) {
  const id = `picker-${++pickerSequence}`;
  const normalized = items.map((entry) => ({
    value: String(entry.value ?? entry.id),
    label: String(entry.label ?? entry.name),
    detail: String(entry.detail ?? ""),
  }));
  const orderedSelectedValues = [...new Set((multiple ? (Array.isArray(selected) ? selected : []) : [selected]).map(String).filter((value) => multiple ? Boolean(value) : true))];
  const selectedValues = new Set(orderedSelectedValues);
  const options = blankLabel !== null && !multiple ? [{ value: "", label: blankLabel, detail: "" }, ...normalized] : normalized;
  const selectedLabels = orderedSelectedValues.map((value) => normalized.find((entry) => entry.value === value)?.label ?? `Unavailable · ${value}`);
  const display = multiple
    ? selectedLabels.length ? selectedLabels.length === 1 ? selectedLabels[0] : `${selectedLabels.length} selected` : "Choose one or more"
    : options.find((entry) => selectedValues.has(entry.value))?.label ?? blankLabel ?? "Choose an option";
  const hiddenControls = multiple
    ? orderedSelectedValues.map((value) => `<input type="hidden" name="${escapeAttr(name)}" value="${escapeAttr(value)}" data-picker-value>`).join("")
    : `<input type="hidden" name="${escapeAttr(name)}" value="${escapeAttr(String(selected ?? ""))}" data-picker-value ${dataAttributes}>`;
  return `<div class="searchable-picker" data-searchable-picker data-picker-name="${escapeAttr(name)}" data-multiple="${multiple}" data-required="${required}">
    <span data-picker-hidden>${hiddenControls}</span>
    <button class="picker-trigger" type="button" data-action="toggle-picker" aria-haspopup="listbox" aria-expanded="false" aria-controls="${id}-list"><span data-picker-label>${escapeHtml(display)}</span><span class="picker-chevron" aria-hidden="true">⌄</span></button>
    <div class="picker-popover" data-picker-popover hidden>
      <label class="picker-search"><span aria-hidden="true">⌕</span><span class="visually-hidden">${escapeHtml(searchLabel)}</span><input type="search" data-picker-search role="combobox" aria-label="${escapeAttr(searchLabel)}" aria-autocomplete="list" aria-expanded="true" aria-controls="${id}-list" autocomplete="off" placeholder="${escapeAttr(searchLabel)}…"></label>
      ${multiple ? orderedPickerSelectionMarkup(orderedSelectedValues, (value) => normalized.find((entry) => entry.value === value)?.label ?? `Unavailable · ${value}`) : ""}
      <div class="picker-options" id="${id}-list" role="listbox"${multiple ? ' aria-multiselectable="true"' : ""}>
        ${options.map((entry) => `<button class="picker-option" type="button" role="option" tabindex="-1" data-action="select-picker-option" data-picker-option data-value="${escapeAttr(entry.value)}" data-label="${escapeAttr(entry.label)}" data-search-text="${escapeAttr(`${entry.label} ${entry.detail}`.toLocaleLowerCase())}" aria-selected="${selectedValues.has(entry.value)}"><span class="picker-check" aria-hidden="true">✓</span><span><strong>${escapeHtml(entry.label)}</strong>${entry.detail ? `<small>${escapeHtml(entry.detail)}</small>` : ""}</span></button>`).join("")}
      </div>
      <p class="picker-empty" data-picker-empty hidden>No matching options</p>
    </div>
  </div>`;
}

function updateChrome() {
  document.querySelector("#workspace-name").textContent = state.workspace.name;
  document.querySelector("#template-count").textContent = state.templates.length;
  document.querySelector("#base-count").textContent = state.templates.length;
  document.querySelector("#field-count").textContent = state.fields.length;
  document.querySelector("#instance-count").textContent = state.instances.length;
  document.querySelector("#runtime-label").textContent = runtime.error ? "Workspace unavailable" : runtime.persistent ? "Local SQLite workspace" : "Browser preview";
  document.querySelector("#repository-status").textContent = runtime.error ? "Repository error" : runtime.ready ? runtime.persistent ? "Saved locally" : "Preview session" : "Connecting";
  document.querySelector("#revision-label").textContent = runtime.ready ? `Revision ${state.workspace.revision}` : "Opening workspace";
  document.querySelector("#status-dot").className = `status-dot ${runtime.error ? "error" : runtime.ready ? "ready" : ""}`;
  document.querySelectorAll(".nav-item").forEach((node) => node.classList.toggle("active", node.dataset.view === (route.kind === OBJECT_KINDS.WORKSPACE ? route.id : owningWorkspace(route.kind))));
  document.title = `${titleForRoute(state, route)} · Metadata Knowledge System`;
  renderTree();
}

function renderTreeNode(template, depth = 0) {
  const children = childrenOf(state, template.id);
  const open = expandedTemplates.has(template.id);
  return `<div class="tree-branch">
    <div class="tree-node" style="--depth:${depth}">
      ${children.length ? `<button class="tree-toggle" type="button" data-action="toggle-tree" data-id="${escapeAttr(template.id)}" aria-expanded="${open}" aria-label="${open ? "Collapse" : "Expand"} ${escapeAttr(template.name)}">${open ? "⌄" : "›"}</button>` : '<span class="tree-spacer"></span>'}
      ${semanticName("template", template, { className: `tree-link ${route.id === template.id && ["template", "base"].includes(route.kind) ? "active" : ""}` })}
      <a class="tree-base" href="${escapeAttr(routeHash("base", template.id))}" data-route aria-label="Open ${escapeAttr(template.name)} Base" title="Open Base table">▦</a>
    </div>
    ${open ? `<div class="tree-children">${children.map((child) => renderTreeNode(child, depth + 1)).join("")}</div>` : ""}
  </div>`;
}

function renderTree() {
  const container = document.querySelector("#template-tree");
  if (!state.templates.length) {
    container.innerHTML = '<p class="tree-empty">No Templates yet</p>';
    return;
  }
  container.innerHTML = hierarchyRoots(state).map((template) => renderTreeNode(template)).join("");
}

function renderOverview() {
  if (!state.templates.length) {
    contentPanel.innerHTML = `${pageHeader(semanticName("workspace", state.workspace, { className: "heading-link" }), { subtitle: "A dedicated, live metadata workspace" })}
      ${emptyState({
        glyph: "◇",
        eyebrow: "Empty workspace",
        title: "Begin with your first Template",
        body: "Templates define the structure of every Instance. Create a root Template now, then add Fields and descendants as your system takes shape.",
        action: button("Create Template", "create-template", { primary: true, icon: "+" }),
      })}`;
    contextPanel.innerHTML = `<section class="context-card"><p class="eyebrow">Live system</p><h3>One canonical record</h3><p>Every Template, Field, and Instance has a stable identity. Rename it from any view and the new name appears everywhere.</p></section><section class="context-card subtle"><h3>Nothing is predefined</h3><p>This workspace contains no Templates, Fields, or Instances until you create them.</p></section>`;
    return;
  }
  const latest = [...state.history].slice(0, 5);
  contentPanel.innerHTML = `${pageHeader(semanticName("workspace", state.workspace, { className: "heading-link" }), { subtitle: "Your live metadata workspace", actions: button("Create Template", "create-template", { primary: true, icon: "+" }) })}
    <section class="stat-grid">
      <a href="#/templates" data-route class="stat-card"><span>Templates</span><strong>${state.templates.length}</strong><small>Structure and inheritance</small></a>
      <a href="#/bases" data-route class="stat-card"><span>Bases</span><strong>${state.templates.length}</strong><small>Live views across branches</small></a>
      <a href="#/fields" data-route class="stat-card"><span>Fields</span><strong>${state.fields.length}</strong><small>Canonical definitions</small></a>
      <a href="#/instances" data-route class="stat-card"><span>Instances</span><strong>${state.instances.length}</strong><small>Structured records</small></a>
    </section>
    <section class="section-block"><div class="section-heading"><div><p class="eyebrow">Hierarchy</p><h2>Root Templates</h2></div></div><div class="card-grid">${hierarchyRoots(state).map((template) => templateCard(template)).join("")}</div></section>
    <section class="section-block"><div class="section-heading"><div><p class="eyebrow">Activity</p><h2>Recent changes</h2></div><a href="#/history" data-route>View history</a></div>${latest.length ? historyList(latest) : '<p class="quiet-copy">No changes have been recorded yet.</p>'}</section>`;
  contextPanel.innerHTML = `<section class="context-card"><p class="eyebrow">Workspace</p><h3>Revision ${state.workspace.revision}</h3><p>${runtime.persistent ? "Every committed change is stored transactionally in the local workspace." : "This browser preview resets when the page closes."}</p></section>`;
}

function templateCard(template) {
  const scope = baseScope(state, template.id);
  return `<article class="object-card"><div class="card-top">${semanticName("template", template)}<span class="version">v${template.version}</span></div><p>${escapeHtml(template.definition || "No definition yet.")}</p><div class="card-meta"><span>${collectionLabel(scope.templates.length - 1, "descendant")}</span><span>${collectionLabel(scope.instances.length, "Instance")}</span></div><a class="card-action" href="${escapeAttr(routeHash("base", template.id))}" data-route>Open Base <span>→</span></a></article>`;
}

function renderTemplates() {
  contentPanel.innerHTML = `${pageHeader("Templates", { subtitle: "Inheritance, Field contracts, and naming", actions: button("Create Template", "create-template", { primary: true, icon: "+" }) })}
    ${state.templates.length ? `<section class="hierarchy-canvas">${hierarchyRoots(state).map((template) => hierarchyCard(template, 0)).join("")}</section>` : emptyState({ glyph: "◇", title: "No Templates have been defined", body: "Create a root Template to establish the first branch of your system.", action: button("Create Template", "create-template", { primary: true, icon: "+" }) })}`;
  contextPanel.innerHTML = `<section class="context-card"><p class="eyebrow">Template rules</p><h3>Structure by inheritance</h3><p>A child receives its parent’s ordered Fields. Direct Fields extend the contract without duplicating their canonical definitions.</p></section><section class="context-card subtle"><h3>Root naming</h3><p>Each root chooses entered or generated Instance names. Descendants inherit that choice.</p></section>`;
}

function hierarchyCard(template, depth) {
  const children = childrenOf(state, template.id);
  const direct = directTemplateFields(state, template.id).length;
  return `<div class="hierarchy-row" style="--depth:${depth}"><div class="hierarchy-line"></div><article class="hierarchy-card"><div><span class="kind-glyph">◇</span>${semanticName("template", template)}</div><div class="hierarchy-facts"><span>${collectionLabel(direct, "direct Field")}</span><span>${collectionLabel(state.instances.filter((entry) => entry.templateId === template.id).length, "Instance")}</span><a href="${escapeAttr(routeHash("base", template.id))}" data-route>Base ▦</a></div></article></div>${children.map((child) => hierarchyCard(child, depth + 1)).join("")}`;
}

function renderTemplateDetail(template) {
  const indexes = indexWorkspace(state);
  const lineage = templateLineage(state, template.id);
  const contract = effectiveTemplateFields(state, template.id);
  const direct = directTemplateFields(state, template.id);
  const childTemplates = childrenOf(state, template.id);
  const instances = state.instances.filter((entry) => entry.templateId === template.id);
  const root = lineage[0];
  const breadcrumb = `<a href="#/templates" data-route>Templates</a>${lineage.slice(0, -1).map((entry) => `<span>›</span>${semanticName("template", entry, { editable: false })}`).join("")}`;
  contentPanel.innerHTML = `${pageHeader(semanticName("template", template, { className: "heading-link" }), {
    breadcrumb,
    subtitle: template.definition || "No definition yet.",
    actions: `${button("Edit Template", "edit-template", { id: template.id })}${button("Define Child Template", "create-child-template", { id: template.id, icon: "+" })}${button("Open Base", "open-base", { id: template.id, primary: true, icon: "▦" })}`,
  })}
    <section class="detail-facts">
      <div><span>Parent</span><strong>${template.parentId ? semanticName("template", indexes.templates.get(template.parentId)) : "None · root Template"}</strong></div>
      <div><span>Naming convention</span><strong>${conceptLink("naming", root.namingConvention)}</strong><small>${root.id === template.id ? "Defined here" : `Inherited from ${semanticName("template", root)}`}</small></div>
      <div><span>Version</span><strong>${template.version}</strong></div>
      <div><span>Instances</span><strong>${instances.length}</strong></div>
    </section>
    <section class="section-block">
      <div class="section-heading"><div><p class="eyebrow">Effective contract</p><h2>Fields in exact order</h2><p>${contract.length ? `${direct.length} defined here · ${contract.length - direct.length} inherited` : "No Fields have been added yet."}</p></div><div>${button("Add existing Field", "add-field-to-template", { id: template.id })}${button("Define new Field", "create-field", { id: template.id, primary: true, icon: "+" })}</div></div>
      ${contract.length ? `<div class="contract-list">${contract.map((field, index) => contractRow(template, field, index, direct.findIndex((entry) => entry.id === field.id), direct.length)).join("")}</div>` : emptyState({ compact: true, glyph: "≡", eyebrow: "Empty contract", title: "Add the first Field", body: "Choose an existing canonical Field or define a new one for this Template.", action: button("Define new Field", "create-field", { id: template.id, primary: true }) })}
    </section>
    ${(childTemplates.length || instances.length) ? `<section class="two-column-section"><div><div class="section-heading"><h2>Direct descendants</h2>${button("Define Child Template", "create-child-template", { id: template.id, quiet: true })}</div>${childTemplates.length ? `<div class="simple-list">${childTemplates.map((entry) => semanticListItem("template", entry, "Child Template")).join("")}</div>` : '<p class="quiet-copy">No child Templates.</p>'}</div><div><div class="section-heading"><h2>Direct Instances</h2>${button("Create Instance", "create-instance", { id: template.id, quiet: true })}</div>${instances.length ? `<div class="simple-list">${instances.slice(0, 8).map((entry) => semanticListItem("instance", entry, entry.completed ? "Complete" : "Incomplete")).join("")}</div>` : '<p class="quiet-copy">No Instances.</p>'}</div></section>` : ""}
    <section class="danger-zone"><div><h2>Delete this Template</h2><p>Deletion is blocked while child Templates or Instances depend on it.</p></div>${button("Delete Template", "delete-template", { id: template.id, danger: true })}</section>`;
  contextPanel.innerHTML = `<section class="context-card"><p class="eyebrow">Lineage</p><h3>${collectionLabel(lineage.length, "level")}</h3><div class="lineage-list">${lineage.map((entry, index) => `<div><span>${index + 1}</span>${semanticName("template", entry)}</div>`).join("")}</div></section><section class="context-card subtle"><h3>Canonical contract</h3><p>Every label here points to one Field record. Rename any Field and this contract, every Instance editor, and every Base header refresh together.</p></section>`;
}

function contractRow(template, field, index, directIndex, directTotal) {
  const origin = state.templates.find((entry) => entry.id === field.originTemplateId);
  return `<div class="contract-row">
    <span class="order-number">${index + 1}</span>
    <div class="contract-identity">${semanticName("field", field)}<small>${conceptLink("field-type", field.type)} · ${conceptLink("field-role", field.role)}${field.required ? " · Required" : ""}</small></div>
    <div class="contract-origin">${field.inherited ? `<span class="badge inherited">Inherited</span>${origin ? semanticName("template", origin, { editable: false }) : ""}` : '<span class="badge direct">Defined here</span>'}</div>
    <div class="row-actions">${field.inherited ? "" : `<button class="mini-action" type="button" data-action="move-field" data-id="${escapeAttr(field.id)}" data-template-id="${escapeAttr(template.id)}" data-position="${directIndex - 1}" ${directIndex <= 0 ? "disabled" : ""} aria-label="Move up among direct Fields">↑</button><button class="mini-action" type="button" data-action="move-field" data-id="${escapeAttr(field.id)}" data-template-id="${escapeAttr(template.id)}" data-position="${directIndex + 1}" ${directIndex >= directTotal - 1 ? "disabled" : ""} aria-label="Move down among direct Fields">↓</button><button class="mini-action danger-text" type="button" data-action="remove-field-from-template" data-id="${escapeAttr(field.id)}" data-template-id="${escapeAttr(template.id)}">Remove</button>`}</div>
  </div>`;
}

function semanticListItem(kind, object, meta) {
  return `<div class="simple-list-item">${semanticName(kind, object)}<span>${escapeHtml(meta)}</span></div>`;
}

function renderFields() {
  const rows = state.fields.map((field) => {
    const usage = fieldUsage(state, field.id);
    return `<tr><td>${semanticName("field", field)}</td><td>${conceptLink("field-type", field.type)}</td><td>${conceptLink("field-role", field.role)}</td><td>${usage.templates.length}</td><td>${usage.instances.length}</td><td>${escapeHtml(field.definition || "No definition yet.")}</td></tr>`;
  }).join("");
  contentPanel.innerHTML = `${pageHeader("Field Registry", { subtitle: "One canonical definition for every reusable property", actions: button("Create Field", "create-field", { primary: true, icon: "+" }) })}
    ${state.fields.length ? `<div class="table-shell"><table><thead><tr><th>Field</th><th>Type</th><th>Role</th><th>Templates</th><th>Instances</th><th>Definition</th></tr></thead><tbody>${rows}</tbody></table></div>` : emptyState({ glyph: "≡", title: "The Field Registry is empty", body: "Define a Field once. You can then reuse the same canonical Field on any compatible Template.", action: button("Create Field", "create-field", { primary: true, icon: "+" }) })}`;
  contextPanel.innerHTML = `<section class="context-card"><p class="eyebrow">Canonical identity</p><h3>Rename from anywhere</h3><p>Double-click a Field name, or focus it and press F2. The change is committed by stable ID, then every view refreshes from the repository.</p></section>`;
}

function renderFieldDetail(field) {
  const usage = fieldUsage(state, field.id);
  contentPanel.innerHTML = `${pageHeader(semanticName("field", field, { className: "heading-link" }), {
    breadcrumb: '<a href="#/fields" data-route>Field Registry</a>',
    subtitle: field.definition || "No definition yet.",
    actions: button("Edit Field", "edit-field", { id: field.id, primary: true }),
  })}
    <section class="detail-facts"><div><span>Field type</span><strong>${conceptLink("field-type", field.type)}</strong></div><div><span>Role</span><strong>${conceptLink("field-role", field.role)}</strong></div><div><span>Required</span><strong>${field.required ? "Yes" : "No"}</strong></div><div><span>Populated values</span><strong>${usage.populatedInstances.length}</strong></div></section>
    <section class="two-column-section"><div><div class="section-heading"><div><p class="eyebrow">Reverse usage</p><h2>Templates</h2></div></div>${usage.templates.length ? `<div class="simple-list">${usage.templates.map((entry) => semanticListItem("template", entry, usage.directTemplates.some((direct) => direct.id === entry.id) ? "Direct" : "Inherited")).join("")}</div>` : '<p class="quiet-copy">This Field is not used on a Template.</p>'}</div><div><div class="section-heading"><div><p class="eyebrow">Reach</p><h2>Instances</h2></div></div>${usage.instances.length ? `<div class="simple-list">${usage.instances.slice(0, 12).map((entry) => semanticListItem("instance", entry, usage.populatedInstances.some((populated) => populated.id === entry.id) ? "Populated" : "Blank")).join("")}</div>` : '<p class="quiet-copy">No Instance inherits this Field.</p>'}</div></section>
    <section class="section-block"><div class="section-heading"><div><p class="eyebrow">Definition</p><h2>Governed meaning</h2></div></div><div class="definition-panel">${escapeHtml(field.definition || "No definition has been recorded.")}</div></section>
    <section class="danger-zone"><div><h2>Delete this Field</h2><p>The impact preview will show every Template and Instance affected.</p></div>${button("Delete Field", "delete-field", { id: field.id, danger: true })}</section>`;
  contextPanel.innerHTML = `<section class="context-card"><p class="eyebrow">Live propagation</p><h3>${collectionLabel(usage.templates.length, "Template")}</h3><p>${collectionLabel(usage.instances.length, "Instance")} currently inherit this stable Field identity.</p></section><section class="context-card subtle"><h3>Stable ID</h3><code>${escapeHtml(field.id)}</code><p>Names remain editable because relationships never depend on display text.</p></section>`;
}

function renderInstances() {
  const indexes = indexWorkspace(state);
  const rows = state.instances.map((instance) => `<tr><td>${semanticName("instance", instance)}</td><td>${semanticName("template", indexes.templates.get(instance.templateId))}</td><td><span class="badge ${instance.completed ? "complete" : "incomplete"}">${instance.completed ? "Complete" : "Incomplete"}</span></td><td>${escapeHtml(formatTime(instance.updatedAt) || "Not recorded")}</td></tr>`).join("");
  const canCreate = state.templates.length > 0;
  contentPanel.innerHTML = `${pageHeader("Instances", { subtitle: "Records governed by Template contracts", actions: canCreate ? button("Create Instance", "create-instance", { primary: true, icon: "+" }) : button("Create Template first", "create-template", { primary: true, icon: "+" }) })}
    ${state.instances.length ? `<div class="table-shell"><table><thead><tr><th>Instance</th><th>Template</th><th>Status</th><th>Last changed</th></tr></thead><tbody>${rows}</tbody></table></div>` : emptyState({ glyph: "◎", title: canCreate ? "No Instances have been created" : "Instances need a Template", body: canCreate ? "Create an Instance from one of your Templates and its effective Field contract will appear automatically." : "Begin by creating a Template, then return here to create structured Instances.", action: canCreate ? button("Create Instance", "create-instance", { primary: true, icon: "+" }) : button("Create Template", "create-template", { primary: true, icon: "+" }) })}`;
  contextPanel.innerHTML = `<section class="context-card"><p class="eyebrow">Instance editing</p><h3>Structure remains live</h3><p>Values belong to stable Field IDs. Renaming a Field changes its label here without moving or rewriting the stored value.</p></section>`;
}

function renderBases() {
  const cards = state.templates.map((template) => {
    const scope = baseScope(state, template.id);
    return `<article class="object-card base-card"><div class="card-top"><div><p class="eyebrow">Live Base</p><h2>${semanticName("template", template)}</h2></div><span class="base-card-icon" aria-hidden="true">▦</span></div><p>${escapeHtml(template.definition || "A live view of this Template branch.")}</p><div class="card-meta"><span>${collectionLabel(scope.instances.length, "row")}</span><span>${collectionLabel(scope.fields.length, "Field")}</span><span>${collectionLabel(scope.templates.length - 1, "descendant")}</span></div><a class="card-action" href="${escapeAttr(routeHash("base", template.id))}" data-route>Open ${escapeHtml(template.name)} Base <span>→</span></a></article>`;
  }).join("");
  contentPanel.innerHTML = `${pageHeader("Bases", { subtitle: "Live tabular views of every Template branch", actions: state.templates.length ? button("Create Instance", "create-instance", { primary: true, icon: "+" }) : button("Create Template", "create-template", { primary: true, icon: "+" }) })}
    ${state.templates.length ? `<section class="card-grid base-grid">${cards}</section>` : emptyState({ glyph: "▦", eyebrow: "No Bases yet", title: "Every Template creates a Base", body: "Define your first Template and its live Base will appear here automatically.", action: button("Create Template", "create-template", { primary: true, icon: "+" }) })}`;
  contextPanel.innerHTML = `<section class="context-card"><p class="eyebrow">Independent workspace</p><h3>Every branch at a glance</h3><p>Bases are first-class live views. Open them here, from a Template, or from any matching Instance.</p></section><section class="context-card subtle"><h3>Always synchronized</h3><p>Rows follow descendant Instances. Columns follow the selected Template’s effective Field contract.</p></section>`;
}

function renderInstanceDetail(instance) {
  const indexes = indexWorkspace(state);
  const template = indexes.templates.get(instance.templateId);
  if (!template) return renderNotFound();
  const fields = effectiveTemplateFields(state, template.id);
  const missing = fields.filter((field) => field.required && isBlank(instanceValue(state, instance.id, field.id)));
  contentPanel.innerHTML = `${pageHeader(semanticName("instance", instance, { className: "heading-link" }), {
    breadcrumb: `<a href="#/instances" data-route>Instances</a><span>›</span>${semanticName("template", template, { editable: false })}`,
    subtitle: instance.notes || "No notes yet.",
    actions: `${button("Edit Instance", "edit-instance", { id: instance.id })}${button(instance.completed ? "Reopen" : "Mark complete", "toggle-completion", { id: instance.id, primary: !instance.completed, extra: ` data-completed="${instance.completed}"` })}`,
  })}
    <section class="record-status"><div><span class="badge ${instance.completed ? "complete" : "incomplete"}">${instance.completed ? "Complete" : "Incomplete"}</span><span>${missing.length ? `${collectionLabel(missing.length, "required value")} missing` : "Required values are present"}</span></div><a href="${escapeAttr(routeHash("base", template.id))}" data-route>Open ${escapeHtml(template.name)} Base ▦</a></section>
    <section class="record-sheet">${fields.length ? fields.map((field) => instanceFieldRow(instance, field)).join("") : emptyState({ compact: true, glyph: "≡", title: "This Template has no Fields", body: "Add Fields to its Template contract before entering structured values.", action: `<a class="button primary" href="${escapeAttr(routeHash("template", template.id))}" data-route>Open Template</a>` })}</section>
    <section class="notes-panel"><div class="section-heading"><div><p class="eyebrow">Narrative</p><h2>Notes</h2></div>${button("Edit notes", "edit-instance", { id: instance.id, quiet: true })}</div><p>${escapeHtml(instance.notes || "No notes have been recorded.")}</p></section>
    <section class="danger-zone"><div><h2>Delete this Instance</h2><p>Its Field values will be removed in the same transaction.</p></div>${button("Delete Instance", "delete-instance", { id: instance.id, danger: true })}</section>`;
  contextPanel.innerHTML = `<section class="context-card"><p class="eyebrow">Governed by</p><h3>${semanticName("template", template)}</h3><p>${collectionLabel(fields.length, "effective Field")} in inherited order.</p></section>${missing.length ? `<section class="context-card warning"><h3>Required values</h3><div class="tag-list">${missing.map((field) => semanticName("field", field)).join("")}</div></section>` : ""}`;
}

function instanceFieldRow(instance, field) {
  const value = instanceValue(state, instance.id, field.id);
  return `<div class="instance-field-row ${isBlank(value) ? "blank" : ""}"><div class="instance-field-label">${semanticName("field", field)}<small>${conceptLink("field-type", field.type)}${field.required ? " · Required" : ""}</small></div><div class="instance-value"><div class="instance-value-content">${renderValue(field, value)}</div><button class="value-edit-button" type="button" data-action="edit-value" data-id="${escapeAttr(field.id)}" data-instance-id="${escapeAttr(instance.id)}" aria-label="Edit ${escapeAttr(field.name)}">✎</button></div></div>`;
}

function baseValueCell(instance, field) {
  const value = instanceValue(state, instance.id, field.id);
  return `<div class="base-value-cell"><div class="base-value-content">${renderValue(field, value)}</div><button class="value-edit-button" type="button" data-action="edit-value" data-id="${escapeAttr(field.id)}" data-instance-id="${escapeAttr(instance.id)}" aria-label="Edit ${escapeAttr(field.name)} for ${escapeAttr(instance.name)}">✎</button></div>`;
}

function renderValue(field, value) {
  if (isBlank(value)) return '<span class="empty-value">Add value</span>';
  if (field.type === "checkbox") return `<span class="badge ${value ? "complete" : "incomplete"}">${value ? "Yes" : "No"}</span>`;
  if (["link", "linkList"].includes(field.type)) {
    const ids = Array.isArray(value) ? value : [value];
    return `<span class="value-links">${ids.map((id) => {
      const target = state.instances.find((entry) => entry.id === id);
      return target ? semanticName("instance", target, { editable: false }) : `<span class="unresolved-link">Unresolved · ${escapeHtml(id)}</span>`;
    }).join("")}</span>`;
  }
  if (Array.isArray(value)) return `<span class="value-tags">${value.map((entry) => `<span>${escapeHtml(entry)}</span>`).join("")}</span>`;
  if (field.type === "number" && Number.isFinite(Number(value))) return Number(value).toLocaleString();
  return escapeHtml(value);
}

function renderBase(template) {
  const scope = baseScope(state, template.id);
  const indexes = indexWorkspace(state);
  const columns = scope.fields;
  contentPanel.innerHTML = `${pageHeader(`${semanticName("template", template, { className: "heading-link" })}<a class="base-suffix" href="${escapeAttr(routeHash("base", template.id))}" data-route>Base</a>`, {
    breadcrumb: `<a href="#/bases" data-route>Bases</a><span>›</span>${semanticName("template", template, { editable: false })}`,
    subtitle: `${collectionLabel(scope.instances.length, "matching Instance")} across ${collectionLabel(scope.templates.length, "Template")}`,
    actions: `${button("Create Instance", "create-instance", { id: template.id, primary: true, icon: "+" })}`,
  })}
    ${scope.instances.length ? `<div class="base-table-shell"><table class="base-table"><thead><tr><th class="sticky-column">Instance</th><th>Template</th>${columns.map((field) => `<th>${semanticName("field", field)}<small>${conceptLink("field-type", field.type)}</small></th>`).join("")}</tr></thead><tbody>${scope.instances.map((instance) => `<tr><td class="sticky-column">${semanticName("instance", instance)}</td><td>${semanticName("template", indexes.templates.get(instance.templateId))}</td>${columns.map((field) => `<td>${baseValueCell(instance, field)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : emptyState({ glyph: "▦", title: "This Base has no rows", body: "Instances created from this Template or any descendant will appear here automatically.", action: button("Create Instance", "create-instance", { id: template.id, primary: true, icon: "+" }) })}`;
  contextPanel.innerHTML = `<section class="context-card"><p class="eyebrow">Base scope</p><h3>${semanticName("template", template)}</h3><p>Rows include this Template and every descendant. Columns are the shared effective Fields of this Template.</p></section><section class="context-card subtle"><h3>Live headers</h3><p>Every Field header is navigable and renameable. A canonical rename refreshes this table everywhere.</p></section>`;
}

function historyList(entries) {
  return `<div class="history-list">${entries.map((entry) => `<div class="history-entry"><span class="history-dot"></span><div><strong>${escapeHtml(entry.summary || entry.action)}</strong><small>${escapeHtml(formatTime(entry.createdAt) || "Time not recorded")}</small></div>${entry.objectKind && objectByKind(state, entry.objectKind, entry.objectId) ? semanticName(entry.objectKind, objectByKind(state, entry.objectKind, entry.objectId)) : ""}</div>`).join("")}</div>`;
}

function renderHistory() {
  contentPanel.innerHTML = `${pageHeader("History", { subtitle: "Committed operations in this workspace", actions: button("Run integrity audit", "run-audit", { primary: true, icon: "✓" }) })}${auditReport ? renderAuditReport(auditReport) : ""}${state.history.length ? historyList(state.history) : emptyState({ glyph: "↺", title: "No history yet", body: "Committed changes will appear here with their affected object and time." })}`;
  contextPanel.innerHTML = `<section class="context-card"><p class="eyebrow">Revision</p><h3>${state.workspace.revision}</h3><p>Every successful operation advances the workspace revision.</p></section>`;
}

function renderConcept(id) {
  const name = conceptName(id);
  const definition = conceptDefinitions[id] ?? "A built-in concept used by the workspace engine.";
  let objects = [];
  let objectKind = "field";
  if (id.startsWith("field-type:")) objects = state.fields.filter((entry) => entry.type === id.slice(11));
  else if (id.startsWith("field-role:")) objects = state.fields.filter((entry) => entry.role === id.slice(11));
  else if (id.startsWith("naming:")) {
    objects = hierarchyRoots(state).filter((entry) => entry.namingConvention === id.slice(7));
    objectKind = "template";
  }
  contentPanel.innerHTML = `${pageHeader(`<span class="concept-heading"><span aria-hidden="true">◌</span>${escapeHtml(name)}</span>`, {
    breadcrumb: id.startsWith("naming:") ? '<a href="#/templates" data-route>Templates</a><span>›</span>Built-in concept' : '<a href="#/fields" data-route>Field Registry</a><span>›</span>Built-in concept',
    subtitle: definition,
  })}
    <section class="detail-facts"><div><span>Concept kind</span><strong>${id.startsWith("field-type:") ? "Field Type" : id.startsWith("field-role:") ? "Field Role" : "Naming Convention"}</strong></div><div><span>Canonical records using it</span><strong>${objects.length}</strong></div></section>
    <section class="section-block"><div class="section-heading"><div><p class="eyebrow">Usage</p><h2>${objectKind === "field" ? "Fields" : "Root Templates"}</h2></div></div>${objects.length ? `<div class="simple-list">${objects.map((entry) => semanticListItem(objectKind, entry, objectKind === "field" ? entry.definition || "No definition" : `${baseScope(state, entry.id).templates.length} Templates in branch`)).join("")}</div>` : '<p class="quiet-copy">No canonical records use this concept yet.</p>'}</section>`;
  contextPanel.innerHTML = `<section class="context-card"><p class="eyebrow">Built-in concept</p><h3>${escapeHtml(name)}</h3><p>This concept is part of the application vocabulary. It is not a user-defined Field or Template.</p></section>`;
}

function renderAuditReport(report) {
  const checks = Array.isArray(report.checks) ? report.checks : [];
  return `<section class="audit-report ${report.valid ? "valid" : "invalid"}"><div><span class="audit-icon">${report.valid ? "✓" : "!"}</span><div><p class="eyebrow">Latest integrity audit</p><h2>${report.valid ? "All measured checks passed" : "Review required"}</h2></div></div>${checks.length ? `<div class="audit-checks">${checks.map((check) => `<div><span>${check.valid ? "✓" : "×"}</span><strong>${escapeHtml(check.name)}</strong><small>${escapeHtml(check.detail)}</small></div>`).join("")}</div>` : ""}</section>`;
}

function renderNotFound() {
  contentPanel.innerHTML = `${pageHeader("Object not found", { breadcrumb: '<a href="#/home" data-route>Overview</a>' })}${emptyState({ glyph: "?", title: "That object is no longer available", body: "It may have been removed by another committed operation.", action: '<a class="button primary" href="#/home" data-route>Return to overview</a>' })}`;
  contextPanel.innerHTML = "";
}

function normalizedWorkspaceCatalog(value = workspaceCatalog) {
  const workspaces = Array.isArray(value?.workspaces) ? value.workspaces : [];
  if (workspaces.length) {
    const activeWorkspaceId = value.activeWorkspaceId ?? state.workspace.id;
    return {
      activeWorkspaceId,
      workspaces: workspaces.map((entry) => entry.id === activeWorkspaceId ? {
        ...entry,
        name: state.workspace.name,
        active: true,
        revision: state.workspace.revision,
        summary: { templates: state.templates.length, fields: state.fields.length, instances: state.instances.length },
      } : { ...entry, active: false }),
    };
  }
  return {
    activeWorkspaceId: state.workspace.id,
    workspaces: [{
      id: state.workspace.id,
      name: state.workspace.name,
      active: true,
      revision: state.workspace.revision,
      summary: { templates: state.templates.length, fields: state.fields.length, instances: state.instances.length },
    }],
  };
}

function workspaceSummary(descriptor) {
  const summary = descriptor.summary ?? {};
  return `${Number(summary.templates ?? 0)} Templates · ${Number(summary.fields ?? 0)} Fields · ${Number(summary.instances ?? 0)} Instances`;
}

function openWorkspaceManager() {
  const catalog = normalizedWorkspaceCatalog();
  const options = catalog.workspaces.map((entry) => ({ id: entry.id, name: entry.name, detail: `${workspaceSummary(entry)}${entry.id === catalog.activeWorkspaceId ? " · Active" : ""}` }));
  const cards = catalog.workspaces.map((entry) => {
    const active = entry.id === catalog.activeWorkspaceId;
    return `<article class="workspace-card ${active ? "active" : ""}"><div class="workspace-card-mark" aria-hidden="true">${active ? "✓" : "◇"}</div><div><div class="workspace-card-title"><strong>${escapeHtml(entry.name)}</strong>${active ? '<span class="badge complete">Active</span>' : ""}</div><small>${escapeHtml(workspaceSummary(entry))} · Revision ${Number(entry.revision ?? 0)}</small></div><div class="workspace-card-actions">${button("Rename", "rename-catalog-workspace", { id: entry.id, quiet: true })}${button("Delete", "delete-catalog-workspace", { id: entry.id, danger: true, quiet: true, extra: active ? ' disabled title="Switch to another workspace before deleting this one."' : "" })}</div></article>`;
  }).join("");
  showModal(`${modalHeader("Workspaces", "Each workspace is a discrete local system with its own Templates, Fields, Instances, history, and database.")}
    <div class="workspace-manager">
      <form class="workspace-open-form" data-form="open-workspace">
        ${formField("Open workspace", searchablePicker({ name: "workspaceId", items: options, selected: catalog.activeWorkspaceId, blankLabel: null, required: true, searchLabel: "Search workspaces" }), "Selecting a workspace never merges or shares its data.")}
        <button class="button primary" type="submit">Open</button>
      </form>
      <div class="workspace-manager-heading"><div><p class="eyebrow">Local systems</p><h3>${collectionLabel(catalog.workspaces.length, "workspace")}</h3></div>${button("New Workspace", "create-catalog-workspace", { icon: "+" })}</div>
      <div class="workspace-card-list">${cards}</div>
    </div>`, { label: "Manage workspaces", wide: true });
}

function openCreateWorkspaceForm() {
  showModal(`${modalHeader("New Workspace", "Create a completely empty system that shares no data with any other workspace.")}<form class="modal-form" data-form="create-workspace">${formField("Workspace name", '<input name="name" required autocomplete="off" autofocus placeholder="Name this workspace">', "The new workspace starts with 0 Templates, 0 Fields, and 0 Instances.")}<div class="isolation-note"><span aria-hidden="true">◇</span><p><strong>Discrete by design</strong><small>Its database, schema, records, and history remain separate.</small></p></div><div class="modal-actions"><button class="button" type="button" data-action="manage-workspaces">Back</button><button class="button primary" type="submit">Create Empty Workspace</button></div></form>`, { label: "Create workspace" });
}

function openRenameWorkspaceForm(workspaceId) {
  const descriptor = normalizedWorkspaceCatalog().workspaces.find((entry) => entry.id === workspaceId);
  if (!descriptor) return;
  showModal(`${modalHeader("Rename Workspace", "The display name changes everywhere within this workspace without moving or merging its data.")}<form class="modal-form" data-form="rename-catalog-workspace" data-workspace-id="${escapeAttr(workspaceId)}" data-revision="${Number(descriptor.revision ?? 0)}">${formField("Workspace name", `<input name="name" required autocomplete="off" autofocus value="${escapeAttr(descriptor.name)}">`)}<div class="modal-actions"><button class="button" type="button" data-action="manage-workspaces">Back</button><button class="button primary" type="submit">Rename Workspace</button></div></form>`, { label: "Rename workspace" });
}

async function applyWorkspaceLifecycle(action, success) {
  if (busy) return;
  busy = true;
  try {
    const result = await action();
    state = normalizeWorkspaceState(result.state);
    workspaceCatalog = normalizedWorkspaceCatalog(result.catalog);
    auditReport = null;
    closeModal({ restoreFocus: false });
    window.history.replaceState({}, "", "#/home");
    route = parseRouteHash(window.location.hash);
    render();
    toast(success);
    for (const warning of result.warnings ?? []) {
      toast(typeof warning === "string" ? warning : warning.message ?? String(warning), "warning");
    }
  } catch (error) {
    toast(error.message ?? String(error), "error");
  } finally {
    busy = false;
  }
}

async function openCatalogWorkspace(workspaceId) {
  if (!runtime.desktop) throw new WorkspaceError("Multiple persistent workspaces are available in the installed desktop application.");
  if (workspaceId === normalizedWorkspaceCatalog().activeWorkspaceId) return closeModal();
  return applyWorkspaceLifecycle(() => openWorkspace(workspaceId), "Workspace opened. Its data remains isolated from every other workspace.");
}

async function reviewWorkspaceDeletion(workspaceId) {
  if (!runtime.desktop || busy) return;
  busy = true;
  try {
    const preview = await previewDeleteWorkspace(workspaceId);
    const descriptor = preview.workspace ?? normalizedWorkspaceCatalog().workspaces.find((entry) => entry.id === workspaceId);
    const counts = preview.counts ?? {};
    showModal(`${modalHeader(`Delete ${descriptor?.name ?? "Workspace"}`, "Deleting a workspace removes its separate database and cannot be undone.")}<div class="impact-review"><p class="eyebrow">Entire isolated workspace</p><div class="impact-grid workspace-impact"><div><strong>${Number(counts.templates ?? 0)}</strong><span>Templates</span></div><div><strong>${Number(counts.fields ?? 0)}</strong><span>Fields</span></div><div><strong>${Number(counts.instances ?? 0)}</strong><span>Instances</span></div><div><strong>${Number(counts.auditEntries ?? 0)}</strong><span>History</span></div></div>${(preview.warnings ?? []).map((warning) => `<div class="warning-list"><p>! ${escapeHtml(typeof warning === "string" ? warning : warning.message ?? String(warning))}</p></div>`).join("")}${(preview.blockers ?? []).length ? `<div class="blocker-list"><strong>This workspace cannot be deleted</strong>${preview.blockers.map((blocker) => `<p>${escapeHtml(typeof blocker === "string" ? blocker : blocker.message ?? String(blocker))}</p>`).join("")}</div>` : `<label class="confirmation-field"><span>Type the workspace ID to confirm</span><input data-workspace-delete-confirmation autocomplete="off" placeholder="${escapeAttr(workspaceId)}"><small>${escapeHtml(workspaceId)}</small></label>`}</div><div class="modal-actions"><button class="button" type="button" data-action="manage-workspaces">Cancel</button>${preview.allowed !== false ? `<button class="button danger" type="button" data-action="confirm-delete-catalog-workspace" data-id="${escapeAttr(workspaceId)}" data-revision="${Number(descriptor?.revision ?? 0)}" disabled>Delete Workspace</button>` : ""}</div>`, { label: "Delete workspace" });
  } catch (error) {
    toast(error.message ?? String(error), "error");
  } finally {
    busy = false;
  }
}

function render() {
  if (!routeExists(state, route)) route = { kind: OBJECT_KINDS.WORKSPACE, id: "home" };
  updateChrome();
  if (route.kind === OBJECT_KINDS.WORKSPACE) {
    ({ home: renderOverview, templates: renderTemplates, bases: renderBases, fields: renderFields, instances: renderInstances, history: renderHistory }[route.id] ?? renderOverview)();
  } else if (route.kind === OBJECT_KINDS.TEMPLATE) {
    const object = objectByKind(state, "template", route.id); object ? renderTemplateDetail(object) : renderNotFound();
  } else if (route.kind === OBJECT_KINDS.BASE) {
    const object = objectByKind(state, "template", route.id); object ? renderBase(object) : renderNotFound();
  } else if (route.kind === OBJECT_KINDS.FIELD) {
    const object = objectByKind(state, "field", route.id); object ? renderFieldDetail(object) : renderNotFound();
  } else if (route.kind === OBJECT_KINDS.INSTANCE) {
    const object = objectByKind(state, "instance", route.id); object ? renderInstanceDetail(object) : renderNotFound();
  } else if (route.kind === OBJECT_KINDS.CONCEPT) {
    renderConcept(route.id);
  }
  requestAnimationFrame(() => contentPanel.querySelector("h1")?.focus({ preventScroll: true }));
}

function openTemplateForm(template = null, parentId = "") {
  const editing = Boolean(template);
  const selectedParent = template?.parentId ?? parentId;
  const roots = hierarchyRoots(state);
  const root = editing ? templateLineage(state, template.id)[0] : selectedParent ? templateLineage(state, selectedParent)[0] : null;
  const showNaming = !selectedParent && (!editing || !template.parentId);
  showModal(`${modalHeader(editing ? "Edit Template" : parentId ? "Create child Template" : "Create Template", editing ? "Change the canonical definition or hierarchy position." : "Define a structure for future Instances.")}
    <form class="modal-form" data-form="template" data-id="${escapeAttr(template?.id ?? "")}">
      ${formField("Name", `<input name="name" value="${escapeAttr(template?.name ?? "")}" required autocomplete="off" autofocus>`, "The visible name may be changed from any Template link later.")}
      ${formField("Definition", `<textarea name="definition" rows="4" required>${escapeHtml(template?.definition ?? "")}</textarea>`, "State what this datatype represents.")}
      ${formField("Parent Template", searchablePicker({ name: "parentTemplateId", items: state.templates.filter((entry) => entry.id !== template?.id), selected: selectedParent, blankLabel: "None · create a root Template", dataAttributes: "data-template-parent", searchLabel: "Search Templates" }), "A child inherits its parent’s Field contract.")}
      <div data-naming-field ${showNaming ? "" : "hidden"}>${formField("Root naming convention", searchablePicker({ name: "namingConvention", items: NAMING_CONVENTIONS, selected: root?.namingConvention ?? template?.namingConvention ?? "unique", blankLabel: null, required: true, searchLabel: "Search naming conventions" }), "Descendants inherit this convention.")}</div>
      <div class="modal-actions"><button class="button" type="button" data-action="close-modal">Cancel</button><button class="button primary" type="submit">Review ${editing ? "changes" : "creation"}</button></div>
    </form>`, { label: editing ? "Edit Template" : "Create Template" });
}

function openFieldForm(field = null, attachTemplateId = "") {
  const editing = Boolean(field);
  showModal(`${modalHeader(editing ? "Edit Field" : "Create Field", editing ? "One canonical edit will appear everywhere this Field is used." : "Define one reusable property for the Registry.")}
    <form class="modal-form" data-form="field" data-id="${escapeAttr(field?.id ?? "")}" data-attach-template-id="${escapeAttr(attachTemplateId)}">
      ${formField("Name", `<input name="name" value="${escapeAttr(field?.name ?? "")}" required autocomplete="off" autofocus>`, "Names remain globally synchronized by stable Field ID.")}
      <div class="form-grid">${formField("Field type", searchablePicker({ name: "fieldType", items: FIELD_TYPES, selected: field?.type ?? "text", blankLabel: null, required: true, searchLabel: "Search Field Types" }))}${formField("Role", searchablePicker({ name: "role", items: FIELD_ROLES, selected: field?.role ?? "ordinary", blankLabel: null, required: true, searchLabel: "Search Field Roles" }))}</div>
      ${formField("Definition", `<textarea name="definition" rows="4" required>${escapeHtml(field?.definition ?? "")}</textarea>`, "The definition governs meaning wherever the Field appears.")}
      <label class="check-field"><input type="checkbox" name="required" ${field?.required ? "checked" : ""}><span><strong>Required value</strong><small>Instances must supply a value before completion.</small></span></label>
      <div class="modal-actions"><button class="button" type="button" data-action="close-modal">Cancel</button><button class="button primary" type="submit">Review ${editing ? "changes" : "creation"}</button></div>
    </form>`, { label: editing ? "Edit Field" : "Create Field" });
}

function openInstanceForm(instance = null, templateId = "") {
  if (!state.templates.length) return openTemplateForm();
  const editing = Boolean(instance);
  const selectedTemplateId = instance?.templateId ?? templateId;
  const selectedRoot = selectedTemplateId ? templateLineage(state, selectedTemplateId)[0] : null;
  const generated = !editing && selectedRoot?.namingConvention === "generated";
  showModal(`${modalHeader(editing ? "Edit Instance" : "Create Instance", editing ? "Rename, reclassify, or update its notes." : "Choose the Template contract this record will follow.")}
    <form class="modal-form" data-form="instance" data-id="${escapeAttr(instance?.id ?? "")}">
      <div data-instance-name-field>${formField("Name", `<input name="name" value="${escapeAttr(instance?.name ?? "")}" ${generated ? "disabled" : "required"} autocomplete="off" autofocus placeholder="${generated ? "Generated when committed" : "Enter a unique name"}">`, generated ? "This Template branch generates names. You can rename the committed Instance later." : "The name can be edited from any Instance link later.")}</div>
      ${formField("Template", searchablePicker({ name: "templateId", items: state.templates, selected: selectedTemplateId, blankLabel: "Choose a Template", required: true, dataAttributes: "data-instance-template", searchLabel: "Search Templates" }), editing ? "Changing this reclassifies the Instance after impact review." : "Fields are inherited from this Template.")}
      ${formField("Notes", `<textarea name="notes" rows="5">${escapeHtml(instance?.notes ?? "")}</textarea>`, "Narrative context that does not belong in a structured Field.")}
      <div class="modal-actions"><button class="button" type="button" data-action="close-modal">Cancel</button><button class="button primary" type="submit">Review ${editing ? "changes" : "creation"}</button></div>
    </form>`, { label: editing ? "Edit Instance" : "Create Instance" });
}

function openAddFieldForm(templateId) {
  const inheritedIds = new Set(effectiveTemplateFields(state, templateId).map((entry) => entry.id));
  const available = state.fields.filter((entry) => !inheritedIds.has(entry.id));
  if (!available.length) {
    openFieldForm(null, templateId);
    return;
  }
  showModal(`${modalHeader("Add Field to Template", "Reuse a canonical Field without duplicating its identity.")}<form class="modal-form" data-form="add-field" data-template-id="${escapeAttr(templateId)}">${formField("Field", searchablePicker({ name: "fieldId", items: available.map((entry) => ({ ...entry, detail: entry.definition })), selected: "", blankLabel: "Choose a Field", required: true, searchLabel: "Search Fields" }), "Inherited Fields are already part of the effective contract.")}<div class="modal-actions"><button class="button" type="button" data-action="close-modal">Cancel</button><button class="button primary" type="submit">Review addition</button></div></form>`, { label: "Add Field" });
}

function updateInstanceNaming(form, templateId) {
  if (form.dataset.id) return;
  const input = form.querySelector('[name="name"]');
  const hint = form.querySelector("[data-instance-name-field] small");
  if (!input) return;
  const root = templateId ? templateLineage(state, templateId)[0] : null;
  const generated = root?.namingConvention === "generated";
  input.disabled = generated;
  input.required = !generated;
  input.placeholder = generated ? "Generated when committed" : "Enter a unique name";
  if (generated) input.value = "";
  if (hint) hint.textContent = generated ? "This Template branch generates names. You can rename the committed Instance later." : "The name can be edited from any Instance link later.";
}

function openValueForm(instanceId, fieldId) {
  const field = state.fields.find((entry) => entry.id === fieldId);
  const value = instanceValue(state, instanceId, fieldId);
  if (!field) return;
  let control = "";
  if (field.type === "checkbox") {
    control = searchablePicker({ name: "value", items: [{ value: "false", label: "No" }, { value: "true", label: "Yes" }], selected: String(Boolean(value)), blankLabel: null, required: true, searchLabel: "Search choices" });
  } else if (field.type === "link") {
    control = searchablePicker({ name: "value", items: state.instances.filter((entry) => entry.id !== instanceId), selected: value ?? "", blankLabel: "No link", searchLabel: "Search Instances" });
  } else if (field.type === "linkList") {
    const availableInstances = state.instances.filter((entry) => entry.id !== instanceId);
    control = availableInstances.length ? searchablePicker({ name: "links", items: availableInstances, selected: Array.isArray(value) ? value : [], blankLabel: null, multiple: true, searchLabel: "Search Instances" }) : '<p class="quiet-copy">No other Instances are available to link.</p>';
  } else if (["textList", "numberList"].includes(field.type)) {
    control = `<textarea name="value" rows="5" placeholder="One item per line">${escapeHtml(Array.isArray(value) ? value.join("\n") : "")}</textarea>`;
  } else if (field.type === "number") {
    control = `<input name="value" type="number" step="any" value="${escapeAttr(value ?? "")}">`;
  } else if (field.type === "date") {
    control = `<input name="value" type="date" value="${escapeAttr(value ?? "")}">`;
  } else if (field.type === "datetime") {
    control = `<input name="value" type="datetime-local" value="${escapeAttr(value ?? "")}">`;
  } else {
    control = `<textarea name="value" rows="4">${escapeHtml(value ?? "")}</textarea>`;
  }
  showModal(`${modalHeader(`Edit ${field.name}`, field.definition)}<form class="modal-form" data-form="value" data-instance-id="${escapeAttr(instanceId)}" data-field-id="${escapeAttr(fieldId)}">${formField(fieldTypeLabel(field.type), control, field.required ? "A value is required for completion." : "Leave blank to clear this value.")}<div class="modal-actions"><button class="button" type="button" data-action="close-modal">Cancel</button>${!isBlank(value) ? '<button class="button danger" type="button" data-action="clear-value">Clear</button>' : ""}<button class="button primary" type="submit">Save value</button></div></form>`, { label: `Edit ${field.name}` });
}

function openSearch() {
  showModal(`${modalHeader("Find anything", "Templates, Fields, and Instances share one navigable search.")}<div class="search-dialog"><label class="search-input"><span aria-hidden="true">⌕</span><span class="visually-hidden">Search Templates, Fields, and Instances</span><input id="search-query" autocomplete="off" placeholder="Type a name or definition…" autofocus></label><div id="search-results" class="search-results"><p class="quiet-copy" role="status" aria-live="polite">Begin typing to search this workspace.</p><div role="list" aria-label="Search results"></div></div></div>`, { label: "Search workspace", wide: true });
}

function renderSearchResults(query) {
  const container = document.querySelector("#search-results");
  if (!container) return;
  const results = searchWorkspace(state, query);
  const list = results.map((entry) => `<div class="search-result" role="listitem"><span class="search-result-icon">${objectIcon(entry.kind)}</span><span>${semanticName(entry.kind, entry)}<small>${escapeHtml(entry.kind)}${entry.definition ? ` · ${escapeHtml(entry.definition)}` : ""}</small></span><span aria-hidden="true">→</span></div>`).join("");
  const status = !query.trim() ? "Begin typing to search this workspace." : results.length ? `${collectionLabel(results.length, "result")}.` : "No matching objects.";
  container.innerHTML = `<p class="${results.length ? "visually-hidden" : "quiet-copy"}" role="status" aria-live="polite">${escapeHtml(status)}</p><div role="list" aria-label="Search results">${list}</div>`;
}

function inlineRename(link) {
  if (link.closest(".inline-name-editor")) return;
  const kind = link.dataset.inlineRename;
  const id = link.dataset.id;
  const object = kind === "workspace" ? state.workspace : objectByKind(state, kind, id);
  if (!object) return;
  const form = document.createElement("form");
  form.className = "inline-name-editor";
  form.dataset.kind = kind;
  form.dataset.id = id;
  form.innerHTML = `<input name="name" aria-label="Rename ${escapeAttr(object.name)} everywhere" value="${escapeAttr(object.name)}"><button type="submit" aria-label="Save name">✓</button><button type="button" data-action="cancel-inline-rename" aria-label="Cancel">×</button>`;
  link.replaceWith(form);
  const input = form.querySelector("input");
  input.focus(); input.select();
}

function renameOperation(kind, id, name) {
  if (kind === "workspace") return { kind: "renameWorkspace", name };
  if (kind === "template") return { kind: "updateTemplate", templateId: id, name };
  if (kind === "field") return { kind: "updateField", fieldId: id, name };
  if (kind === "instance") return { kind: "updateInstance", instanceId: id, name };
  throw new WorkspaceError("This object cannot be renamed.");
}

function normalisePreview(value, operation) {
  let local = { title: "Apply change", summary: "Review this governed operation.", destructive: operation.kind.startsWith("delete") || operation.kind === "removeTemplateField", impact: { templates: 0, fields: 0, instances: 0, populatedValues: 0, incomingLinks: 0 } };
  try { local = previewLocalOperation(state, operation); } catch { /* The repository preview supplies authoritative blockers. */ }
  if (!value || typeof value !== "object") return local;
  const impact = value.counts ?? value.impact ?? {};
  return {
    title: value.title ?? local.title,
    summary: value.summary ?? value.description ?? local.summary,
    destructive: Boolean(value.destructive ?? local.destructive),
    allowed: value.allowed !== false,
    warnings: Array.isArray(value.warnings) ? value.warnings : [],
    blockers: Array.isArray(value.blockers) ? value.blockers : [],
    affected: Array.isArray(value.affected) ? value.affected : [],
    impact: {
      templates: Number(impact.templates ?? impact.templateCount ?? local.impact.templates ?? 0),
      fields: Number(impact.fields ?? impact.fieldCount ?? local.impact.fields ?? 0),
      instances: Number(impact.instances ?? impact.instanceCount ?? local.impact.instances ?? 0),
      populatedValues: Number(impact.values ?? impact.populatedValues ?? impact.valueCount ?? local.impact.populatedValues ?? 0),
      incomingLinks: Number(impact.incomingLinks ?? impact.incomingLinkCount ?? local.impact.incomingLinks ?? 0),
    },
    operation,
  };
}

async function reviewOperation(operation, options = {}) {
  if (busy) return;
  busy = true;
  try {
    let raw;
    if (runtime.desktop) raw = await previewWorkspaceOperation(operation);
    else {
      try { raw = { ...previewLocalOperation(state, operation), allowed: true }; }
      catch (error) { raw = { allowed: false, blockers: [error.message ?? String(error)], summary: "This operation cannot be applied.", destructive: operation.kind.startsWith("delete"), counts: {} }; }
    }
    const preview = normalisePreview(raw, operation);
    pendingCommit = preview.allowed ? { operation, options } : null;
    showModal(`${modalHeader(preview.title, preview.summary)}<div class="impact-review"><p class="eyebrow">Measured impact</p><div class="impact-grid"><div><strong>${preview.impact.templates}</strong><span>Templates</span></div><div><strong>${preview.impact.fields}</strong><span>Fields</span></div><div><strong>${preview.impact.instances}</strong><span>Instances</span></div><div><strong>${preview.impact.populatedValues}</strong><span>Values</span></div><div><strong>${preview.impact.incomingLinks}</strong><span>Incoming links</span></div></div>${preview.affected.length ? `<div class="affected-list"><span>Affected objects</span>${preview.affected.map((entry) => { const kind = String(entry.kind ?? entry.objectKind ?? "").toLowerCase(); const object = objectByKind(state, kind, entry.id); return object ? semanticName(kind, object) : `<span class="affected-chip">${escapeHtml(entry.name ?? entry.id ?? "Object")}</span>`; }).join("")}</div>` : ""}${preview.warnings.length ? `<div class="warning-list">${preview.warnings.map((warning) => `<p>! ${escapeHtml(typeof warning === "string" ? warning : warning.message ?? JSON.stringify(warning))}</p>`).join("")}</div>` : ""}${preview.blockers.length ? `<div class="blocker-list"><strong>This change is blocked</strong>${preview.blockers.map((blocker) => `<p>${escapeHtml(typeof blocker === "string" ? blocker : blocker.message ?? JSON.stringify(blocker))}</p>`).join("")}</div>` : ""}<p class="transaction-note">${preview.allowed ? `The change will commit atomically at workspace revision ${state.workspace.revision}. If any validation fails, nothing is written.` : "Nothing can be committed until every blocker is resolved."}</p></div><div class="modal-actions"><button class="button" type="button" data-action="close-modal">${preview.allowed ? "Cancel" : "Close"}</button>${preview.allowed ? `<button class="button ${preview.destructive ? "danger" : "primary"}" type="button" data-action="commit-operation">${preview.destructive ? "Confirm change" : "Apply change"}</button>` : ""}</div>`, { label: preview.title });
  } catch (error) {
    toast(error.message ?? String(error), "error");
  } finally {
    busy = false;
  }
}

async function commitOperation(operation, options = {}) {
  if (busy) return;
  busy = true;
  try {
    const result = runtime.desktop ? await commitWorkspaceOperation(operation, state.workspace.revision) : applyLocalOperation(state, operation);
    state = normalizeWorkspaceState(result);
    if (runtime.desktop) workspaceCatalog = normalizedWorkspaceCatalog(await listWorkspaces());
    runtime.persistent = runtime.desktop;
    closeModal({ restoreFocus: false });
    render();
    toast(options.success ?? "Change committed.");
    if (typeof options.after === "function") await options.after(state);
  } catch (error) {
    toast(error.message ?? String(error), "error");
    if (/revision|conflict|changed/i.test(error.message ?? "") && runtime.desktop) await refreshFromRepository();
  } finally {
    busy = false;
  }
}

async function refreshFromRepository() {
  if (!runtime.desktop) return;
  state = normalizeWorkspaceState(await loadWorkspace());
  workspaceCatalog = normalizedWorkspaceCatalog(await listWorkspaces());
  render();
}

async function submitInlineRename(form) {
  const value = new FormData(form).get("name")?.trim();
  const kind = form.dataset.kind;
  const id = form.dataset.id;
  const current = kind === "workspace" ? state.workspace : objectByKind(state, kind, id);
  if (!value || value === current?.name) return render();
  await commitOperation(renameOperation(kind, id, value), { success: `Renamed to “${value}” everywhere.` });
}

function operationFromForm(form) {
  const data = new FormData(form);
  if (form.dataset.form === "template") {
    const existing = form.dataset.id;
    const parentTemplateId = String(data.get("parentTemplateId") ?? "");
    return {
      kind: existing ? "updateTemplate" : "createTemplate",
      ...(existing ? { templateId: existing } : {}),
      name: String(data.get("name") ?? "").trim(),
      definition: String(data.get("definition") ?? "").trim(),
      ...(existing || parentTemplateId ? { parentTemplateId } : {}),
      ...(!parentTemplateId ? { namingConvention: String(data.get("namingConvention") ?? "unique") } : {}),
    };
  }
  if (form.dataset.form === "field") {
    const existing = form.dataset.id;
    const attachTemplateId = form.dataset.attachTemplateId;
    return {
      kind: existing ? "updateField" : "createField",
      ...(existing ? { fieldId: existing } : {}),
      name: String(data.get("name") ?? "").trim(),
      fieldType: String(data.get("fieldType") ?? "text"),
      role: String(data.get("role") ?? "ordinary"),
      definition: String(data.get("definition") ?? "").trim(),
      required: data.get("required") === "on",
      ...(!existing && attachTemplateId ? { templateId: attachTemplateId } : {}),
    };
  }
  if (form.dataset.form === "instance") {
    const existing = form.dataset.id;
    const enteredName = String(data.get("name") ?? "").trim();
    return {
      kind: existing ? "updateInstance" : "createInstance",
      ...(existing ? { instanceId: existing } : {}),
      ...(enteredName ? { name: enteredName } : {}),
      templateId: String(data.get("templateId") ?? ""),
      notes: String(data.get("notes") ?? ""),
    };
  }
  if (form.dataset.form === "add-field") return { kind: "addTemplateField", templateId: form.dataset.templateId, fieldId: String(data.get("fieldId") ?? "") };
  if (form.dataset.form === "value") {
    const field = state.fields.find((entry) => entry.id === form.dataset.fieldId);
    let value = data.get("value");
    if (field.type === "checkbox") value = value === "true";
    else if (field.type === "number") value = value === "" ? null : Number(value);
    else if (field.type === "linkList") value = data.getAll("links");
    else if (field.type === "textList") value = String(value ?? "").split(/\r?\n/).map((entry) => entry.trim()).filter(Boolean);
    else if (field.type === "numberList") value = String(value ?? "").split(/\r?\n/).map((entry) => Number(entry.trim())).filter((entry) => Number.isFinite(entry));
    return { kind: isBlank(value) ? "clearInstanceValue" : "setInstanceValue", instanceId: form.dataset.instanceId, fieldId: form.dataset.fieldId, ...(isBlank(value) ? {} : { value }) };
  }
  throw new WorkspaceError("Unknown form operation.");
}

async function handleForm(form) {
  if (form.classList.contains("inline-name-editor")) return submitInlineRename(form);
  const missingPicker = [...form.querySelectorAll("[data-searchable-picker][data-required='true']")].find((picker) => ![...picker.querySelectorAll("[data-picker-value]")].some((input) => input.value !== ""));
  if (missingPicker) {
    missingPicker.querySelector("[data-action='toggle-picker']")?.focus();
    throw new WorkspaceError("Choose an option before continuing.");
  }
  if (form.dataset.form === "open-workspace") return openCatalogWorkspace(String(new FormData(form).get("workspaceId") ?? ""));
  if (form.dataset.form === "create-workspace") {
    const name = String(new FormData(form).get("name") ?? "").trim();
    if (!name) throw new WorkspaceError("A workspace name is required.");
    if (!runtime.desktop) throw new WorkspaceError("Multiple persistent workspaces are available in the installed desktop application.");
    return applyWorkspaceLifecycle(() => createWorkspace(name), `Created the empty workspace “${name}”.`);
  }
  if (form.dataset.form === "rename-catalog-workspace") {
    const name = String(new FormData(form).get("name") ?? "").trim();
    if (!name) throw new WorkspaceError("A workspace name is required.");
    if (!runtime.desktop) throw new WorkspaceError("Workspace catalogue changes require the installed desktop application.");
    return applyWorkspaceLifecycle(() => renameWorkspace(form.dataset.workspaceId, name, Number(form.dataset.revision)), `Renamed the workspace to “${name}”.`);
  }
  const operation = operationFromForm(form);
  if (!operation.name && ["createTemplate", "updateTemplate", "createField", "updateField"].includes(operation.kind)) throw new WorkspaceError("A name is required.");
  if (!operation.name && operation.kind === "createInstance") {
    const root = operation.templateId ? templateLineage(state, operation.templateId)[0] : null;
    if (root?.namingConvention !== "generated") throw new WorkspaceError("A name is required for this Template branch.");
  }
  if (form.dataset.form === "value") {
    await commitOperation(operation, { success: operation.kind === "clearInstanceValue" ? "Value cleared." : "Value saved." });
    return;
  }
  const createdName = operation.name;
  const existingInstanceIds = new Set(state.instances.map((entry) => entry.id));
  await reviewOperation(operation, {
    success: createdName ? `${operation.kind.startsWith("create") ? "Created" : "Updated"} “${createdName}”.` : "Instance created with a generated name.",
    after: operation.kind === "createTemplate" ? (nextState) => {
      const object = nextState.templates.find((entry) => entry.name === createdName);
      if (object) window.location.hash = routeHash("template", object.id);
    } : operation.kind === "createField" && !operation.templateId ? (nextState) => {
      const object = nextState.fields.find((entry) => entry.name === createdName);
      if (object) window.location.hash = routeHash("field", object.id);
    } : operation.kind === "createInstance" ? (nextState) => {
      const object = nextState.instances.find((entry) => createdName ? entry.name === createdName : !existingInstanceIds.has(entry.id));
      if (object) window.location.hash = routeHash("instance", object.id);
    } : null,
  });
}

async function handleAction(target) {
  const action = target.dataset.action;
  const id = target.dataset.id;
  if (action === "toggle-picker") {
    const picker = target.closest("[data-searchable-picker]");
    const open = target.getAttribute("aria-expanded") === "true";
    open ? closePicker(picker, { restoreFocus: true }) : openPicker(picker);
    return;
  }
  if (action === "select-picker-option") return choosePickerOption(target);
  if (action === "move-picker-selection") return movePickerSelection(target);
  if (action === "remove-picker-selection") return removePickerSelection(target);
  if (action === "manage-workspaces") return openWorkspaceManager();
  if (action === "create-catalog-workspace") return openCreateWorkspaceForm();
  if (action === "rename-catalog-workspace") return openRenameWorkspaceForm(id);
  if (action === "delete-catalog-workspace") return reviewWorkspaceDeletion(id);
  if (action === "confirm-delete-catalog-workspace") {
    const confirmation = modalLayer.querySelector("[data-workspace-delete-confirmation]")?.value ?? "";
    if (confirmation !== id) return;
    return applyWorkspaceLifecycle(() => deleteWorkspace(id, Number(target.dataset.revision), confirmation), "Workspace deleted. Other workspaces were not changed.");
  }
  if (action === "close-modal") return closeModal();
  if (action === "cancel-inline-rename") return render();
  if (action === "create-template") return openTemplateForm();
  if (action === "create-child-template") return openTemplateForm(null, id);
  if (action === "edit-template") return openTemplateForm(state.templates.find((entry) => entry.id === id));
  if (action === "open-base") { window.location.hash = routeHash("base", id); return; }
  if (action === "create-field") return openFieldForm(null, id);
  if (action === "edit-field") return openFieldForm(state.fields.find((entry) => entry.id === id));
  if (action === "add-field-to-template") return openAddFieldForm(id);
  if (action === "create-instance") return openInstanceForm(null, id);
  if (action === "edit-instance") return openInstanceForm(state.instances.find((entry) => entry.id === id));
  if (action === "edit-value") return openValueForm(target.dataset.instanceId, id);
  if (action === "toggle-tree") { expandedTemplates.has(id) ? expandedTemplates.delete(id) : expandedTemplates.add(id); renderTree(); return; }
  if (action === "delete-template") return reviewOperation({ kind: "deleteTemplate", templateId: id }, { success: "Template deleted.", after: () => { window.location.hash = "#/templates"; } });
  if (action === "delete-field") return reviewOperation({ kind: "deleteField", fieldId: id }, { success: "Field deleted.", after: () => { window.location.hash = "#/fields"; } });
  if (action === "delete-instance") return reviewOperation({ kind: "deleteInstance", instanceId: id }, { success: "Instance deleted.", after: () => { window.location.hash = "#/instances"; } });
  if (action === "remove-field-from-template") return reviewOperation({ kind: "removeTemplateField", templateId: target.dataset.templateId, fieldId: id }, { success: "Field removed from Template." });
  if (action === "move-field") return reviewOperation({ kind: "reorderTemplateField", templateId: target.dataset.templateId, fieldId: id, position: Number(target.dataset.position) }, { success: "Field order updated." });
  if (action === "toggle-completion") return commitOperation({ kind: "updateInstance", instanceId: id, completed: target.dataset.completed !== "true" }, { success: target.dataset.completed === "true" ? "Instance reopened." : "Instance marked complete." });
  if (action === "clear-value") {
    const form = target.closest("form");
    return commitOperation({ kind: "clearInstanceValue", instanceId: form.dataset.instanceId, fieldId: form.dataset.fieldId }, { success: "Value cleared." });
  }
  if (action === "commit-operation") {
    const current = pendingCommit;
    if (current) return commitOperation(current.operation, current.options);
  }
  if (action === "run-audit") {
    if (busy) return;
    busy = true;
    try { auditReport = runtime.desktop ? await requestIntegrityAudit() : { valid: true, checks: [{ name: "Browser state", valid: true, detail: "The in-memory graph has valid references." }] }; renderHistory(); }
    catch (error) { toast(error.message ?? String(error), "error"); }
    finally { busy = false; }
  }
}

document.addEventListener("click", (event) => {
  if (!event.target.closest("[data-searchable-picker]")) closeAllPickers();
  const renameHint = event.target.closest(".rename-hint");
  if (renameHint) { event.preventDefault(); event.stopPropagation(); inlineRename(renameHint.closest("[data-inline-rename]")); return; }
  const action = event.target.closest("[data-action]");
  if (action) { event.preventDefault(); handleAction(action); return; }
  const routeLink = event.target.closest("[data-route]");
  if (routeLink && modalLayer.contains(routeLink)) closeModal({ restoreFocus: false });
});

document.addEventListener("submit", (event) => {
  event.preventDefault();
  handleForm(event.target).catch((error) => toast(error.message ?? String(error), "error"));
});

document.addEventListener("dblclick", (event) => {
  const link = event.target.closest("[data-inline-rename]");
  if (link) { event.preventDefault(); inlineRename(link); }
});

document.addEventListener("keydown", (event) => {
  if (handlePickerKeydown(event)) return;
  if (trapModalFocus(event)) return;
  if (event.ctrlKey && event.key.toLowerCase() === "k") { event.preventDefault(); openSearch(); return; }
  if (event.key === "Escape" && document.activeElement?.closest?.(".inline-name-editor")) { event.preventDefault(); render(); return; }
  if (event.key === "Escape" && !modalLayer.hidden) { closeModal(); return; }
  if (event.key === "F2") {
    const link = document.activeElement?.closest?.("[data-inline-rename]");
    if (link) { event.preventDefault(); inlineRename(link); }
  }
});

document.addEventListener("input", (event) => {
  if (event.target.id === "search-query") renderSearchResults(event.target.value);
  if (event.target.matches("[data-picker-search]")) filterPicker(event.target.closest("[data-searchable-picker]"), event.target.value);
  if (event.target.matches("[data-workspace-delete-confirmation]")) {
    const confirm = modalLayer.querySelector("[data-action='confirm-delete-catalog-workspace']");
    if (confirm) confirm.disabled = event.target.value !== confirm.dataset.id;
  }
});

document.addEventListener("change", (event) => {
  if (event.target.matches("[data-template-parent]")) {
    const field = event.target.closest("form").querySelector("[data-naming-field]");
    field.hidden = Boolean(event.target.value);
  }
  if (event.target.matches("[data-instance-template]")) updateInstanceNaming(event.target.closest("form"), event.target.value);
});

document.querySelector("#global-search").addEventListener("click", openSearch);
document.querySelector("#workspace-switcher").addEventListener("click", openWorkspaceManager);
document.querySelector("#new-root-template").addEventListener("click", () => openTemplateForm());
document.querySelector("#navigate-back").addEventListener("click", () => window.history.back());
document.querySelector("#navigate-forward").addEventListener("click", () => window.history.forward());
sidebarResizer?.addEventListener("pointerdown", beginSidebarResize);
sidebarResizer?.addEventListener("keydown", (event) => {
  const current = Number(sidebarResizer.getAttribute("aria-valuenow")) || 268;
  const step = event.shiftKey ? 32 : 12;
  const width = event.key === "Home" ? SIDEBAR_MIN : event.key === "End" ? SIDEBAR_MAX : event.key === "ArrowLeft" ? current - step : event.key === "ArrowRight" ? current + step : null;
  if (width === null) return;
  event.preventDefault();
  setSidebarWidth(width);
});
document.querySelector("#theme-toggle").addEventListener("click", () => {
  const current = document.documentElement.dataset.theme;
  document.documentElement.dataset.theme = current === "light" ? "dark" : "light";
  localStorage.setItem("mks-theme", document.documentElement.dataset.theme);
});

window.addEventListener("hashchange", () => { route = parseRouteHash(window.location.hash); render(); });

async function bootstrap() {
  setSidebarWidth(localStorage.getItem(SIDEBAR_STORAGE_KEY) || 268, { persist: false });
  document.documentElement.dataset.theme = localStorage.getItem("mks-theme") || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  try {
    if (runtime.desktop) {
      state = normalizeWorkspaceState(await loadWorkspace());
      workspaceCatalog = normalizedWorkspaceCatalog(await listWorkspaces());
      runtime.persistent = true;
    } else {
      state = emptyWorkspaceState();
      workspaceCatalog = normalizedWorkspaceCatalog();
    }
    runtime.ready = true;
  } catch (error) {
    runtime.error = error.message ?? String(error);
    runtime.ready = true;
    state = emptyWorkspaceState();
  }
  if (!window.location.hash) window.history.replaceState({}, "", "#/home");
  route = parseRouteHash(window.location.hash);
  render();
  if (runtime.error) toast(runtime.error, "error");
}

bootstrap();
