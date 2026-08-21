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

function creationTimestamp(value) {
  const timestamp = Date.parse(String(value ?? ""));
  return Number.isFinite(timestamp) ? timestamp : Number.NEGATIVE_INFINITY;
}

function compareInstancesByCreation(left, right) {
  return creationTimestamp(right?.createdAt) - creationTimestamp(left?.createdAt)
    || String(left?.id ?? "").localeCompare(String(right?.id ?? ""));
}

/** Keep the canonical Field Registry deterministic while presenting the newest definitions first. */
function compareFieldsByCreation(left, right) {
  return creationTimestamp(right?.createdAt) - creationTimestamp(left?.createdAt)
    || String(left?.id ?? "").localeCompare(String(right?.id ?? ""));
}

function emptyWorkspaceState(overrides = {}) {
  const { workspace: workspaceOverrides = {}, ...collectionOverrides } = overrides ?? {};
  return {
    templates: [],
    fields: [],
    templateFields: [],
    instances: [],
    values: [],
    attachments: [],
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
    allowedTargetTemplateId: text(
      field.allowedTargetTemplateId
      ?? field.allowed_target_template_id
      ?? field.targetTemplateId
      ?? field.target_template_id,
    ),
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

  const attachments = array(root.attachments).map((attachment) => ({
    id: text(attachment.id),
    instanceId: text(attachment.instanceId ?? attachment.instance_id ?? attachment.ownerInstanceId),
    originalName: text(attachment.originalName ?? attachment.original_name ?? attachment.name),
    mimeType: text(attachment.mimeType ?? attachment.mime_type ?? attachment.mime),
    sizeBytes: Number(attachment.sizeBytes ?? attachment.size_bytes ?? attachment.size ?? 0),
    checksumSha256: text(attachment.checksumSha256 ?? attachment.checksum_sha256 ?? attachment.checksum),
    ordinal: Number(attachment.ordinal ?? attachment.position ?? 0),
    status: text(attachment.status, "active").toLowerCase(),
    createdAt: text(attachment.createdAt ?? attachment.created_at),
    updatedAt: text(attachment.updatedAt ?? attachment.updated_at),
  })).filter((entry) => entry.id && entry.originalName && ["active", "archived"].includes(entry.status));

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
    attachments,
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
  attachments: new Map(state.attachments.map((entry) => [entry.id, entry])),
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

/** Templates that can become the direct introduction point for one assignment. */
function fieldIntroductionDestinations(state, fieldId, fromTemplateId) {
  const hasSource = state.templateFields.some((entry) => entry.templateId === fromTemplateId && entry.fieldId === fieldId);
  if (!hasSource) return [];
  const remainingIntroductions = new Set(state.templateFields
    .filter((entry) => entry.fieldId === fieldId && entry.templateId !== fromTemplateId)
    .map((entry) => entry.templateId));
  return state.templates.filter((template) => {
    if (template.id === fromTemplateId) return false;
    return !templateLineage(state, template.id).some((ancestor) => remainingIntroductions.has(ancestor.id));
  }).sort((left, right) => left.name.localeCompare(right.name) || left.id.localeCompare(right.id));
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

function isBlankFieldValue(value) {
  return value === null
    || value === undefined
    || (typeof value === "string" && value.trim() === "")
    || (Array.isArray(value) && value.length === 0);
}

/** Completion is a live consequence of the entire effective Field contract. */
function instanceContractComplete(state, instanceOrId) {
  const instance = typeof instanceOrId === "string"
    ? state.instances.find((entry) => entry.id === instanceOrId)
    : instanceOrId;
  if (!instance) return false;
  const fields = effectiveTemplateFields(state, instance.templateId);
  return fields.length > 0 && fields.every((field) => !isBlankFieldValue(instanceValue(state, instance.id, field.id)));
}

function baseScope(state, templateId) {
  const templateIds = templateDescendantIds(state, templateId);
  return {
    templates: state.templates.filter((entry) => templateIds.has(entry.id)),
    fields: effectiveTemplateFields(state, templateId),
    instances: state.instances.filter((entry) => templateIds.has(entry.templateId)).sort(compareInstancesByCreation),
  };
}

/**
 * Build the recursive row groups for a Base. A node contains only Instances whose
 * exact Template is that node; descendants are represented only by child nodes.
 */
function groupedBaseScope(state, templateId, matchingInstanceIds = null) {
  const scope = baseScope(state, templateId);
  const allowed = matchingInstanceIds instanceof Set
    ? matchingInstanceIds
    : matchingInstanceIds
      ? new Set(matchingInstanceIds)
      : null;
  const scopedInstances = allowed
    ? scope.instances.filter((instance) => allowed.has(instance.id))
    : scope.instances;
  const byTemplate = new Map();
  for (const instance of scopedInstances) {
    const exact = byTemplate.get(instance.templateId) ?? [];
    exact.push(instance);
    byTemplate.set(instance.templateId, exact);
  }

  const buildNode = (template, keepRoot = false) => {
    const children = childrenOf(state, template.id)
      .map((child) => buildNode(child))
      .filter(Boolean);
    const instances = [...(byTemplate.get(template.id) ?? [])].sort(compareInstancesByCreation);
    if (!keepRoot && !instances.length && !children.length) return null;
    return {
      template,
      instances,
      children,
      totalInstances: instances.length + children.reduce((total, child) => total + child.totalInstances, 0),
    };
  };

  const rootTemplate = state.templates.find((template) => template.id === templateId);
  return {
    ...scope,
    instances: scopedInstances,
    root: rootTemplate ? buildNode(rootTemplate, true) : null,
  };
}

/**
 * Build the workspace-wide Instance index as one pruned group for each populated
 * root Template branch. Each node keeps only its exact-Template Instances; the
 * shared Base grouping rules retain populated ancestors and sort rows newest
 * first with a stable ID tie-breaker.
 */
function groupedWorkspaceInstances(state) {
  return hierarchyRoots(state)
    .map((template) => groupedBaseScope(state, template.id).root)
    .filter((node) => node && node.totalInstances > 0);
}

function fieldAllowsInstance(state, fieldOrId, instanceOrId) {
  const field = typeof fieldOrId === "string"
    ? state.fields.find((entry) => entry.id === fieldOrId)
    : fieldOrId;
  const instance = typeof instanceOrId === "string"
    ? state.instances.find((entry) => entry.id === instanceOrId)
    : instanceOrId;
  if (!field || !instance || !["link", "linkList"].includes(field.type)) return false;
  if (!field.allowedTargetTemplateId) return false;
  return templateDescendantIds(state, field.allowedTargetTemplateId).has(instance.templateId);
}

function eligibleLinkTargets(state, fieldOrId) {
  const field = typeof fieldOrId === "string"
    ? state.fields.find((entry) => entry.id === fieldOrId)
    : fieldOrId;
  if (!field?.allowedTargetTemplateId || !["link", "linkList"].includes(field.type)) return [];
  const templateIds = templateDescendantIds(state, field.allowedTargetTemplateId);
  return state.instances
    .filter((instance) => templateIds.has(instance.templateId))
    .sort((left, right) => left.name.localeCompare(right.name) || left.id.localeCompare(right.id));
}

/**
 * Derive non-empty contextual Bases from actual incoming Link values. The
 * authoritative relationship remains the source Instance's Field value.
 */
function embeddedBaseScopes(state, targetInstanceId) {
  const target = state.instances.find((instance) => instance.id === targetInstanceId);
  if (!target) return [];
  const fields = new Map(state.fields.map((field) => [field.id, field]));
  const instances = new Map(state.instances.map((instance) => [instance.id, instance]));
  const groups = new Map();

  for (const valueRecord of state.values) {
    const field = fields.get(valueRecord.fieldId);
    const source = instances.get(valueRecord.instanceId);
    if (!field || !source || !["link", "linkList"].includes(field.type)) continue;
    const targets = Array.isArray(valueRecord.value) ? valueRecord.value : [valueRecord.value];
    if (!targets.map(String).includes(String(targetInstanceId))) continue;
    const effectiveField = effectiveTemplateFields(state, source.templateId)
      .find((candidate) => candidate.id === field.id);
    const anchorTemplateId = effectiveField?.originTemplateId
      || effectiveField?.contractTemplateId
      || field.introducerTemplateId;
    if (!anchorTemplateId || !state.templates.some((template) => template.id === anchorTemplateId)) continue;
    const group = groups.get(anchorTemplateId) ?? {
      templateId: anchorTemplateId,
      instanceIds: new Set(),
      fieldIds: new Set(),
      relationshipFieldIdsByInstance: new Map(),
    };
    group.instanceIds.add(source.id);
    group.fieldIds.add(field.id);
    const relationshipFields = group.relationshipFieldIdsByInstance.get(source.id) ?? new Set();
    relationshipFields.add(field.id);
    group.relationshipFieldIdsByInstance.set(source.id, relationshipFields);
    groups.set(anchorTemplateId, group);
  }

  return [...groups.values()].map((group) => {
    const scope = groupedBaseScope(state, group.templateId, group.instanceIds);
    return {
      ...scope,
      targetInstance: target,
      fieldIds: [...group.fieldIds],
      relationshipFieldIdsByInstance: new Map(
        [...group.relationshipFieldIdsByInstance].map(([instanceId, fieldIds]) => [instanceId, [...fieldIds]]),
      ),
    };
  }).filter((group) => group.instances.length)
    .sort((left, right) => left.root.template.name.localeCompare(right.root.template.name));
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
  const collection = { template: state.templates, field: state.fields, instance: state.instances, attachment: state.attachments, source: state.sources }[kind];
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
      const type = normaliseFieldType(op.fieldType ?? op.type);
      const allowedTargetTemplateId = ["link", "linkList"].includes(type)
        ? text(op.allowedTargetTemplateId ?? op.allowed_target_template_id)
        : "";
      if (["link", "linkList"].includes(type) && !next.templates.some((entry) => entry.id === allowedTargetTemplateId)) {
        throw new WorkspaceError("Link Fields require an allowed target Template.");
      }
      next.fields.push({ id: objectId, name: value, definition: text(op.definition), type, role: normaliseRole(op.role), required: Boolean(op.required), allowedTargetTemplateId, createdAt: now, updatedAt: now });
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
      if (["link", "linkList"].includes(entry.type)) {
        if (op.allowedTargetTemplateId !== undefined || op.allowed_target_template_id !== undefined) {
          entry.allowedTargetTemplateId = text(op.allowedTargetTemplateId ?? op.allowed_target_template_id);
        }
        if (!next.templates.some((template) => template.id === entry.allowedTargetTemplateId)) {
          throw new WorkspaceError("Link Fields require an allowed target Template.");
        }
        for (const record of next.values.filter((candidate) => candidate.fieldId === entry.id)) {
          const ids = Array.isArray(record.value) ? record.value : [record.value];
          if (ids.some((id) => !fieldAllowsInstance(next, entry, String(id)))) {
            throw new WorkspaceError("The new target Template would invalidate an existing linked value.");
          }
        }
      } else {
        entry.allowedTargetTemplateId = "";
      }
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
    case "moveFieldIntroduction": {
      const field = next.fields.find((entry) => entry.id === op.fieldId);
      const fromTemplate = next.templates.find((entry) => entry.id === op.fromTemplateId);
      const toTemplate = next.templates.find((entry) => entry.id === op.toTemplateId);
      if (!field || !fromTemplate || !toTemplate) throw new WorkspaceError("Field or Template not found.");
      if (fromTemplate.id === toTemplate.id) throw new WorkspaceError("Choose a different destination Template.");
      const assignmentIndex = next.templateFields.findIndex((entry) => entry.templateId === fromTemplate.id && entry.fieldId === field.id);
      if (assignmentIndex < 0) throw new WorkspaceError("The selected Template does not directly introduce this Field.");
      if (next.templateFields.some((entry) => entry.templateId === toTemplate.id && entry.fieldId === field.id)) {
        throw new WorkspaceError("The destination Template already directly introduces this Field.");
      }
      const [assignment] = next.templateFields.splice(assignmentIndex, 1);
      if (effectiveTemplateFields(next, toTemplate.id).some((entry) => entry.id === field.id)) {
        throw new WorkspaceError("The destination Template already inherits this Field through another introduction.");
      }
      const destinationAssignments = next.templateFields.filter((entry) => entry.templateId === toTemplate.id).sort(byPosition);
      const position = Number.isFinite(Number(op.position))
        ? Math.max(0, Math.min(destinationAssignments.length, Number(op.position)))
        : destinationAssignments.length;
      for (const entry of destinationAssignments) if (entry.position >= position) entry.position += 1;
      next.templateFields.push({ ...assignment, templateId: toTemplate.id, originTemplateId: toTemplate.id, position });
      const orphaned = next.values.filter((record) => record.fieldId === field.id).filter((record) => {
        const instance = next.instances.find((entry) => entry.id === record.instanceId);
        return instance && !effectiveTemplateFields(next, instance.templateId).some((entry) => entry.id === field.id);
      });
      if (orphaned.length) {
        throw new WorkspaceError(`This move would strand ${orphaned.length} populated Field ${orphaned.length === 1 ? "value" : "values"}.`);
      }
      fromTemplate.version += 1;
      fromTemplate.updatedAt = now;
      toTemplate.version += 1;
      toTemplate.updatedAt = now;
      objectKind = "field"; objectId = field.id; summary = `Moved “${field.name}” from “${fromTemplate.name}” to “${toTemplate.name}”.`; break;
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
      const source = next.instances.find((entry) => entry.id === op.instanceId);
      const field = next.fields.find((entry) => entry.id === op.fieldId);
      if (!source || !field) throw new WorkspaceError("Instance or Field not found.");
      if (!effectiveTemplateFields(next, source.templateId).some((entry) => entry.id === field.id)) {
        throw new WorkspaceError("This Field is not part of the Instance's effective Template contract.");
      }
      if (["link", "linkList"].includes(field.type)) {
        const ids = field.type === "linkList" ? array(op.value).map(String) : [String(op.value ?? "")];
        if (!ids.length || ids.some((id) => !fieldAllowsInstance(next, field, id))) {
          throw new WorkspaceError(`Every linked value must be an Instance of the allowed target Template or one of its descendants.`);
        }
      }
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
  for (const instance of next.instances) {
    const completed = instanceContractComplete(next, instance);
    if (instance.completed !== completed) {
      instance.completed = completed;
      instance.updatedAt = now;
    }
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
      moveFieldIntroduction: "Move Field introduction",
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

const workspaceViews = new Set(["home", "templates", "bases", "fields", "instances", "archive", "history"]);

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
    archive: "Archive",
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

/** Opens the native Windows multi-file picker and imports the entire batch atomically. */
function importAttachments(instanceId, expectedRevision) {
  return invoke("import_attachments", { instanceId, expectedRevision });
}

/** Reorders the complete active or archived attachment list for one Instance. */
function reorderAttachments(instanceId, attachmentIds, status, expectedRevision) {
  return invoke("reorder_attachments", { instanceId, attachmentIds, status, expectedRevision });
}

function archiveAttachment(attachmentId, expectedRevision) {
  return invoke("archive_attachment", { attachmentId, expectedRevision });
}

function restoreAttachment(attachmentId, expectedRevision) {
  return invoke("restore_attachment", { attachmentId, expectedRevision });
}

function permanentlyDeleteAttachment(attachmentId, expectedRevision) {
  return invoke("permanently_delete_attachment", { attachmentId, expectedRevision });
}

function openAttachment(attachmentId) {
  return invoke("open_attachment", { attachmentId });
}

function revealAttachment(attachmentId) {
  return invoke("reveal_attachment", { attachmentId });
}

/** Returns a scoped asset URL suitable for image, audio, video, and PDF rendering. */
async function attachmentFileUrl(attachmentId) {
  const path = await invoke("attachment_file_path", { attachmentId });
  const convert = window.__TAURI__?.core?.convertFileSrc;
  if (typeof convert !== "function") throw new Error("The managed attachment renderer is unavailable.");
  return convert(path);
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
let adaptivePickerFrame = 0;
const SIDEBAR_MIN = 220;
const SIDEBAR_MAX = 520;
const SIDEBAR_STORAGE_KEY = "mks-sidebar-width";
const THEME_STORAGE_KEY = "mks-theme";
const ACCENT_STORAGE_KEY = "mks-accent-color";
const DEFAULT_ACCENT = "#0A84FF";
const PICKER_DIALOG_MAX_HEIGHT = 820;
const PICKER_RESULTS_MAX_HEIGHT = 420;
const PICKER_RESULTS_MIN_HEIGHT = 72;
const MODAL_VIEWPORT_GUTTER = 48;
let currentAccent = DEFAULT_ACCENT;

const escapeHtml = (value) => String(value ?? "").replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
const escapeAttr = escapeHtml;
const isBlank = (value) => value === null || value === undefined || (typeof value === "string" && value.trim() === "") || (Array.isArray(value) && value.length === 0);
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

function systemTimeHeaders() {
  return '<th class="system-time-column">Created</th><th class="system-time-column">Edited</th>';
}

function systemTimeCells(record) {
  return `<td class="system-time-cell">${escapeHtml(formatTime(record?.createdAt) || "Not recorded")}</td><td class="system-time-cell">${escapeHtml(formatTime(record?.updatedAt) || "Not recorded")}</td>`;
}

function normalizeAccent(value) {
  const candidate = String(value ?? "").trim();
  const prefixed = candidate.startsWith("#") ? candidate : `#${candidate}`;
  if (/^#[0-9a-f]{3}$/i.test(prefixed)) {
    return `#${[...prefixed.slice(1)].map((character) => character.repeat(2)).join("")}`.toUpperCase();
  }
  return /^#[0-9a-f]{6}$/i.test(prefixed) ? prefixed.toUpperCase() : null;
}

function accentRgb(value) {
  const color = normalizeAccent(value) ?? DEFAULT_ACCENT;
  return [1, 3, 5].map((offset) => Number.parseInt(color.slice(offset, offset + 2), 16));
}

function rgbHex(rgb) {
  return `#${rgb.map((channel) => Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

function mixRgb(from, to, amount) {
  return from.map((channel, index) => channel + ((to[index] - channel) * amount));
}

function relativeLuminance(rgb) {
  const linear = rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return (0.2126 * linear[0]) + (0.7152 * linear[1]) + (0.0722 * linear[2]);
}

function contrastRatio(first, second) {
  const light = Math.max(relativeLuminance(first), relativeLuminance(second));
  const dark = Math.min(relativeLuminance(first), relativeLuminance(second));
  return (light + 0.05) / (dark + 0.05);
}

function readableAccent(rgb, theme) {
  const surface = theme === "light" ? [245, 245, 247] : [10, 10, 12];
  if (contrastRatio(rgb, surface) >= 4.5) return rgb;
  const target = theme === "light" ? [0, 0, 0] : [255, 255, 255];
  for (let step = 1; step <= 20; step += 1) {
    const candidate = mixRgb(rgb, target, step / 20);
    if (contrastRatio(candidate, surface) >= 4.5) return candidate;
  }
  return target;
}

function accentForeground(rgb) {
  return contrastRatio(rgb, [0, 0, 0]) >= contrastRatio(rgb, [255, 255, 255]) ? "#000000" : "#FFFFFF";
}

function syncAppearanceControls() {
  const colorInput = modalLayer.querySelector("[data-accent-color]");
  const hexInput = modalLayer.querySelector("[data-accent-hex]");
  if (colorInput) colorInput.value = currentAccent.toLowerCase();
  if (hexInput && document.activeElement !== hexInput) hexInput.value = currentAccent;
  modalLayer.querySelectorAll("[data-theme-choice]").forEach((control) => {
    const active = control.dataset.themeChoice === document.documentElement.dataset.theme;
    control.classList.toggle("active", active);
    control.setAttribute("aria-pressed", String(active));
  });
}

function applyAccent(value, { persist = true } = {}) {
  const normalized = normalizeAccent(value);
  if (!normalized) return false;
  currentAccent = normalized;
  const rgb = accentRgb(normalized);
  const theme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
  const strong = readableAccent(rgb, theme);
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty("--accent", normalized);
  rootStyle.setProperty("--accent-strong", rgbHex(strong));
  rootStyle.setProperty("--accent-bg", `rgba(${rgb.join(", ")}, ${theme === "light" ? "0.10" : "0.16"})`);
  rootStyle.setProperty("--accent-foreground", accentForeground(strong));
  document.documentElement.dataset.accent = normalized;
  if (persist) localStorage.setItem(ACCENT_STORAGE_KEY, normalized);
  syncAppearanceControls();
  return true;
}

function applyTheme(theme, { persist = true } = {}) {
  const normalized = theme === "light" ? "light" : "dark";
  document.documentElement.dataset.theme = normalized;
  if (persist) localStorage.setItem(THEME_STORAGE_KEY, normalized);
  applyAccent(currentAccent, { persist: false });
  syncAppearanceControls();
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
  return `<a class="concept-link" href="${escapeAttr(routeHash("concept", id))}" data-route>${escapeHtml(conceptName(id))}</a>`;
}

function semanticName(kind, object, options = {}) {
  if (!object) return '<span class="missing-object">Missing object</span>';
  const id = object.id;
  const editable = options.editable !== false && ["workspace", "template", "field", "instance"].includes(kind);
  const href = kind === "workspace" ? routeHash("workspace", "home") : routeHash(kind, id);
  const classes = ["semantic-name", editable ? "renameable" : "", options.className ?? ""].filter(Boolean).join(" ");
  return `<a class="${classes}" href="${escapeAttr(href)}" data-route data-kind="${escapeAttr(kind)}" data-id="${escapeAttr(id)}"${editable ? ` data-inline-rename="${escapeAttr(kind)}" title="Open. Select the rename control or press F2 to rename everywhere."` : ""}><span class="name-text">${escapeHtml(object.name)}</span>${editable ? '<span class="rename-hint" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="m3.25 11.75-.5 2.5 2.5-.5 7.4-7.4-2-2-7.4 7.4Z"/><path d="m9.75 5.25 2 2"/></svg></span>' : ""}</a>`;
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

function emptyState({ eyebrow = "Ready when you are", title, body, action = "", compact = false }) {
  return `<section class="empty-state ${compact ? "compact" : ""}"><p class="eyebrow">${escapeHtml(eyebrow)}</p><h2>${escapeHtml(title)}</h2><p>${escapeHtml(body)}</p>${action ? `<div class="empty-actions">${action}</div>` : ""}</section>`;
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
  const pickerCapable = content.includes("data-searchable-picker");
  modalLayer.innerHTML = `<div class="modal-backdrop" data-action="close-modal"></div><section class="modal ${wide ? "wide" : ""} ${pickerCapable ? "picker-capable" : ""}" role="dialog" aria-modal="true" aria-label="${escapeAttr(label)}">${content}</section>`;
  requestAnimationFrame(() => (modalLayer.querySelector("[autofocus]") ?? modalLayer.querySelector("input:not([type='hidden']), textarea, button, a[href]"))?.focus());
}

function closeModal({ restoreFocus = true } = {}) {
  const returnFocus = modalReturnFocus;
  if (adaptivePickerFrame) cancelAnimationFrame(adaptivePickerFrame);
  adaptivePickerFrame = 0;
  modalLayer.hidden = true;
  modalLayer.innerHTML = "";
  pendingCommit = null;
  modalReturnFocus = null;
  if (restoreFocus && returnFocus?.isConnected) requestAnimationFrame(() => returnFocus.focus({ preventScroll: true }));
}

function openAppearance() {
  const theme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
  showModal(`${modalHeader("Appearance", "Choose a comfortable theme and an accent used throughout the application.")}
    <div class="appearance-settings">
      <section class="appearance-section" aria-labelledby="appearance-theme-label">
        <div><h3 id="appearance-theme-label">Theme</h3><p>Use a light or dark system surface.</p></div>
        <div class="appearance-theme-options" role="group" aria-label="Colour theme">
          <button class="appearance-theme-choice ${theme === "light" ? "active" : ""}" type="button" data-action="set-appearance-theme" data-theme-choice="light" aria-pressed="${theme === "light"}"><span class="theme-preview light" aria-hidden="true"><i></i><i></i></span><strong>Light</strong></button>
          <button class="appearance-theme-choice ${theme === "dark" ? "active" : ""}" type="button" data-action="set-appearance-theme" data-theme-choice="dark" aria-pressed="${theme === "dark"}"><span class="theme-preview dark" aria-hidden="true"><i></i><i></i></span><strong>Dark</strong></button>
        </div>
      </section>
      <section class="appearance-section" aria-labelledby="appearance-accent-label">
        <div><h3 id="appearance-accent-label">Accent colour</h3><p>Links, selections, focus rings, and primary actions update immediately.</p></div>
        <div class="accent-editor">
          <label class="accent-color-well"><span class="visually-hidden">Choose accent colour</span><input type="color" value="${escapeAttr(currentAccent.toLowerCase())}" data-accent-color></label>
          <label class="accent-hex-field"><span class="visually-hidden">Accent hexadecimal value</span><input type="text" value="${escapeAttr(currentAccent)}" data-accent-hex inputmode="text" maxlength="7" autocomplete="off" spellcheck="false" aria-describedby="accent-validation"></label>
          <button class="button quiet" type="button" data-action="reset-accent">Reset</button>
        </div>
        <p class="accent-validation" id="accent-validation" data-accent-error aria-live="polite">Enter a three- or six-digit hexadecimal colour.</p>
      </section>
      <div class="appearance-preview" aria-label="Accent preview"><span></span><strong>Live preview</strong><small>Appearance is shared across workspaces; workspace data remains discrete.</small></div>
      <div class="modal-actions"><button class="button primary" type="button" data-action="close-modal">Done</button></div>
    </div>`, { label: "Appearance settings" });
  syncAppearanceControls();
}

function handleAccentControl(control) {
  const isColorWell = control.matches("[data-accent-color]");
  const normalized = normalizeAccent(control.value);
  const error = modalLayer.querySelector("[data-accent-error]");
  const hex = modalLayer.querySelector("[data-accent-hex]");
  if (!normalized) {
    control.setAttribute("aria-invalid", "true");
    if (error) error.textContent = "Enter a valid hexadecimal colour, such as #7C3AED.";
    return;
  }
  control.removeAttribute("aria-invalid");
  if (hex) hex.removeAttribute("aria-invalid");
  if (error) error.textContent = "Accent changes are saved automatically for this application.";
  applyAccent(normalized);
  if (isColorWell && hex) hex.value = normalized;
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

function resetAdaptivePickerDialog(dialog) {
  if (!dialog) return;
  if (adaptivePickerFrame) cancelAnimationFrame(adaptivePickerFrame);
  adaptivePickerFrame = 0;
  dialog.classList.remove("picker-expanded", "picker-overflow-fallback");
  dialog.style.removeProperty("--adaptive-modal-height");
  dialog.style.removeProperty("--adaptive-picker-results-height");
}

function scheduleAdaptivePickerLayout(picker) {
  const dialog = picker?.closest(".modal.picker-capable");
  const popover = picker?.querySelector("[data-picker-popover]");
  const results = picker?.querySelector("[data-picker-options]");
  if (!dialog || !popover || popover.hidden || !results) return;

  dialog.classList.add("picker-expanded");
  if (adaptivePickerFrame) cancelAnimationFrame(adaptivePickerFrame);
  adaptivePickerFrame = requestAnimationFrame(() => {
    adaptivePickerFrame = 0;
    if (!dialog.isConnected || popover.hidden) return;

    dialog.style.removeProperty("--adaptive-modal-height");
    dialog.style.removeProperty("--adaptive-picker-results-height");

    const safeHeight = Math.max(0, Math.min(PICKER_DIALOG_MAX_HEIGHT, window.innerHeight - MODAL_VIEWPORT_GUTTER));
    const currentResultsHeight = results.getBoundingClientRect().height;
    const nonResultsHeight = Math.max(0, dialog.scrollHeight - currentResultsHeight);
    const desiredResultsHeight = Math.min(PICKER_RESULTS_MAX_HEIGHT, results.scrollHeight);
    const availableResultsHeight = Math.max(0, safeHeight - nonResultsHeight);
    const allocatedResultsHeight = Math.min(desiredResultsHeight, availableResultsHeight);
    const needsViewportFallback = desiredResultsHeight > 0 && allocatedResultsHeight < Math.min(PICKER_RESULTS_MIN_HEIGHT, desiredResultsHeight);

    dialog.classList.toggle("picker-overflow-fallback", needsViewportFallback);
    dialog.style.setProperty("--adaptive-picker-results-height", `${Math.floor(allocatedResultsHeight)}px`);
    dialog.style.setProperty("--adaptive-modal-height", `${Math.floor(Math.min(safeHeight, nonResultsHeight + allocatedResultsHeight))}px`);
  });
}

function closePicker(picker, { restoreFocus = false } = {}) {
  if (!picker) return;
  const popover = picker.querySelector("[data-picker-popover]");
  const trigger = picker.querySelector("[data-action='toggle-picker']");
  if (popover) popover.hidden = true;
  trigger?.setAttribute("aria-expanded", "false");
  const dialog = picker.closest(".modal.picker-capable");
  if (dialog && !dialog.querySelector("[data-picker-popover]:not([hidden])")) resetAdaptivePickerDialog(dialog);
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
  if (!picker.querySelector("[data-picker-popover]")?.hidden) scheduleAdaptivePickerLayout(picker);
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
  scheduleAdaptivePickerLayout(picker);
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
  if (!picker.querySelector("[data-picker-popover]")?.hidden) scheduleAdaptivePickerLayout(picker);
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
    <button class="picker-trigger" type="button" data-action="toggle-picker" aria-haspopup="listbox" aria-expanded="false" aria-controls="${id}-list"><span data-picker-label>${escapeHtml(display)}</span><span class="picker-chevron" aria-hidden="true"></span></button>
    <div class="picker-popover" data-picker-popover hidden>
      <label class="picker-search"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="4.75"/><path d="m12 12 4 4"/></svg><span class="visually-hidden">${escapeHtml(searchLabel)}</span><input type="search" data-picker-search role="combobox" aria-label="${escapeAttr(searchLabel)}" aria-autocomplete="list" aria-expanded="true" aria-controls="${id}-list" autocomplete="off" placeholder="${escapeAttr(searchLabel)}…"></label>
      ${multiple ? orderedPickerSelectionMarkup(orderedSelectedValues, (value) => normalized.find((entry) => entry.value === value)?.label ?? `Unavailable · ${value}`) : ""}
      <div class="picker-options" id="${id}-list" role="listbox" data-picker-options${multiple ? ' aria-multiselectable="true"' : ""}>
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
  document.querySelector("#archive-count").textContent = state.attachments.filter((entry) => entry.status === "archived").length;
  document.querySelector("#runtime-label").textContent = runtime.error ? "Workspace unavailable" : runtime.persistent ? "Local SQLite workspace" : "Browser preview";
  document.querySelector("#repository-status").textContent = runtime.error ? "Repository error" : runtime.ready ? runtime.persistent ? "Saved locally" : "Preview session" : "Connecting";
  document.querySelector("#revision-label").textContent = runtime.ready ? `Revision ${state.workspace.revision}` : "Opening workspace";
  document.querySelector("#status-dot").className = `status-dot ${runtime.error ? "error" : runtime.ready ? "ready" : ""}`;
  document.querySelectorAll(".nav-item").forEach((node) => node.classList.toggle("active", node.dataset.view === (route.kind === OBJECT_KINDS.WORKSPACE ? route.id : owningWorkspace(route.kind))));
  document.title = `${titleForRoute(state, route)} · Metadata Knowledge System`;
  renderTree();
}

function renderTreeNode(template, depth = 0, isLast = false) {
  const children = childrenOf(state, template.id);
  const open = expandedTemplates.has(template.id);
  return `<div class="tree-branch ${isLast ? "is-last" : ""}">
    <div class="tree-node" role="treeitem" aria-level="${depth + 1}"${children.length ? ` aria-expanded="${open}"` : ""}>
      ${children.length ? `<button class="tree-toggle" type="button" data-action="toggle-tree" data-id="${escapeAttr(template.id)}" aria-expanded="${open}" aria-label="${open ? "Collapse" : "Expand"} ${escapeAttr(template.name)}"><span aria-hidden="true">${open ? "-" : "+"}</span></button>` : '<span class="tree-spacer" aria-hidden="true"></span>'}
      ${semanticName("template", template, { className: `tree-link ${route.id === template.id && ["template", "base"].includes(route.kind) ? "active" : ""}` })}
      <a class="tree-base" href="${escapeAttr(routeHash("base", template.id))}" data-route aria-label="Open ${escapeAttr(template.name)} Base" title="Open Base">Base</a>
    </div>
    ${open ? `<div class="tree-children" role="group">${children.map((child, index) => renderTreeNode(child, depth + 1, index === children.length - 1)).join("")}</div>` : ""}
  </div>`;
}

function renderTree() {
  const container = document.querySelector("#template-tree");
  if (!state.templates.length) {
    container.innerHTML = '<p class="tree-empty">No Templates yet</p>';
    return;
  }
  const roots = hierarchyRoots(state);
  container.innerHTML = roots.map((template, index) => renderTreeNode(template, 0, index === roots.length - 1)).join("");
}

function renderOverview() {
  if (!state.templates.length) {
    contentPanel.innerHTML = `${pageHeader(semanticName("workspace", state.workspace, { className: "heading-link" }), { subtitle: "A dedicated, live metadata workspace" })}
      ${emptyState({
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
    ${state.templates.length ? `<section class="hierarchy-canvas">${hierarchyRoots(state).map((template) => hierarchyCard(template, 0)).join("")}</section>` : emptyState({ title: "No Templates have been defined", body: "Create a root Template to establish the first branch of your system.", action: button("Create Template", "create-template", { primary: true, icon: "+" }) })}`;
  contextPanel.innerHTML = `<section class="context-card"><p class="eyebrow">Template rules</p><h3>Structure by inheritance</h3><p>A child receives its parent’s ordered Fields. Direct Fields extend the contract without duplicating their canonical definitions.</p></section><section class="context-card subtle"><h3>Root naming</h3><p>Each root chooses entered or generated Instance names. Descendants inherit that choice.</p></section>`;
}

function hierarchyCard(template, depth) {
  const children = childrenOf(state, template.id);
  const direct = directTemplateFields(state, template.id).length;
  return `<div class="hierarchy-row" style="--depth:${depth}"><article class="hierarchy-card"><div>${semanticName("template", template)}</div><div class="hierarchy-facts"><span>${collectionLabel(direct, "direct Field")}</span><span>${collectionLabel(state.instances.filter((entry) => entry.templateId === template.id).length, "Instance")}</span><a href="${escapeAttr(routeHash("base", template.id))}" data-route>Open Base</a></div></article></div>${children.map((child) => hierarchyCard(child, depth + 1)).join("")}`;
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
    actions: `${button("Edit Template", "edit-template", { id: template.id })}${button("Define Child Template", "create-child-template", { id: template.id, icon: "+" })}${button("Open Base", "open-base", { id: template.id })}${button("Create Instance", "create-instance", { id: template.id, primary: true, icon: "+" })}`,
  })}
    <section class="detail-facts">
      <div><span>Parent</span><strong>${template.parentId ? semanticName("template", indexes.templates.get(template.parentId)) : "None · root Template"}</strong></div>
      <div><span>Naming convention</span><strong>${conceptLink("naming", root.namingConvention)}</strong><small>${root.id === template.id ? "Defined here" : `Inherited from ${semanticName("template", root)}`}</small></div>
      <div><span>Version</span><strong>${template.version}</strong></div>
      <div><span>Instances</span><strong>${instances.length}</strong></div>
    </section>
    <section class="section-block">
      <div class="section-heading"><div><p class="eyebrow">Effective contract</p><h2>Fields in exact order</h2><p>${contract.length ? `${direct.length} defined here · ${contract.length - direct.length} inherited` : "No Fields have been added yet."}</p></div><div>${button("Add existing Field", "add-field-to-template", { id: template.id })}${button("Define new Field", "create-field", { id: template.id, primary: true, icon: "+" })}</div></div>
      ${contract.length ? `<div class="contract-list">${contract.map((field, index) => contractRow(template, field, index, direct.findIndex((entry) => entry.id === field.id), direct.length)).join("")}</div>` : emptyState({ compact: true, eyebrow: "Empty contract", title: "Add the first Field", body: "Choose an existing canonical Field or define a new one for this Template.", action: button("Define new Field", "create-field", { id: template.id, primary: true }) })}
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
  const orderedFields = [...state.fields].sort(compareFieldsByCreation);
  const rows = orderedFields.map((field) => {
    const usage = fieldUsage(state, field.id);
    return `<tr><td>${semanticName("field", field)}</td><td>${conceptLink("field-type", field.type)}</td><td>${conceptLink("field-role", field.role)}</td><td>${usage.templates.length}</td><td>${usage.instances.length}</td>${systemTimeCells(field)}<td>${escapeHtml(field.definition || "No definition yet.")}</td></tr>`;
  }).join("");
  contentPanel.innerHTML = `${pageHeader("Field Registry", { subtitle: "One canonical definition for every reusable property", actions: button("Create Field", "create-field", { primary: true, icon: "+" }) })}
    ${state.fields.length ? `<div class="table-shell"><table><thead><tr><th>Field</th><th>Type</th><th>Role</th><th>Templates</th><th>Instances</th>${systemTimeHeaders()}<th>Definition</th></tr></thead><tbody>${rows}</tbody></table></div>` : emptyState({ title: "The Field Registry is empty", body: "Define a Field once. You can then reuse the same canonical Field on any compatible Template.", action: button("Create Field", "create-field", { primary: true, icon: "+" }) })}`;
  contextPanel.innerHTML = `<section class="context-card"><p class="eyebrow">Canonical identity</p><h3>Rename from anywhere</h3><p>Double-click a Field name, or focus it and press F2. The change is committed by stable ID, then every view refreshes from the repository.</p></section>`;
}

function renderFieldDetail(field) {
  const usage = fieldUsage(state, field.id);
  const allowedTarget = field.allowedTargetTemplateId
    ? state.templates.find((entry) => entry.id === field.allowedTargetTemplateId)
    : null;
  const introductions = usage.directTemplates.map((template) => `<div class="simple-list-item introduction-item"><div>${semanticName("template", template)}<small>Direct introduction point for this branch</small></div>${button("Move introduction", "move-field-introduction", { id: field.id, quiet: true, extra: ` data-template-id="${escapeAttr(template.id)}"` })}</div>`).join("");
  contentPanel.innerHTML = `${pageHeader(semanticName("field", field, { className: "heading-link" }), {
    breadcrumb: '<a href="#/fields" data-route>Field Registry</a>',
    subtitle: field.definition || "No definition yet.",
    actions: button("Edit Field", "edit-field", { id: field.id, primary: true }),
  })}
    <section class="detail-facts"><div><span>Field type</span><strong>${conceptLink("field-type", field.type)}</strong></div><div><span>Role</span><strong>${conceptLink("field-role", field.role)}</strong></div><div><span>Required</span><strong>${field.required ? "Yes" : "No"}</strong></div><div><span>Populated values</span><strong>${usage.populatedInstances.length}</strong></div>${["link", "linkList"].includes(field.type) ? `<div><span>Allowed link target</span><strong>${allowedTarget ? semanticName("template", allowedTarget) : "Not configured"}</strong><small>${allowedTarget ? "Includes every descendant Template" : "Edit this Field before entering links"}</small></div>` : ""}</section>
    <section class="section-block"><div class="section-heading"><div><p class="eyebrow">Structural ownership</p><h2>Direct introductions</h2><p>Move an introduction only when every populated value will remain governed.</p></div></div>${introductions ? `<div class="simple-list introduction-list">${introductions}</div>` : '<p class="quiet-copy">This Field currently exists only in the Registry and is not introduced by any Template.</p>'}</section>
    <section class="two-column-section"><div><div class="section-heading"><div><p class="eyebrow">Reverse usage</p><h2>Templates</h2></div></div>${usage.templates.length ? `<div class="simple-list">${usage.templates.map((entry) => semanticListItem("template", entry, usage.directTemplates.some((direct) => direct.id === entry.id) ? "Direct" : "Inherited")).join("")}</div>` : '<p class="quiet-copy">This Field is not used on a Template.</p>'}</div><div><div class="section-heading"><div><p class="eyebrow">Reach</p><h2>Instances</h2></div></div>${usage.instances.length ? `<div class="simple-list">${usage.instances.slice(0, 12).map((entry) => semanticListItem("instance", entry, usage.populatedInstances.some((populated) => populated.id === entry.id) ? "Populated" : "Blank")).join("")}</div>` : '<p class="quiet-copy">No Instance inherits this Field.</p>'}</div></section>
    <section class="section-block"><div class="section-heading"><div><p class="eyebrow">Definition</p><h2>Governed meaning</h2></div></div><div class="definition-panel">${escapeHtml(field.definition || "No definition has been recorded.")}</div></section>
    <section class="danger-zone"><div><h2>Delete this Field</h2><p>The impact preview will show every Template and Instance affected.</p></div>${button("Delete Field", "delete-field", { id: field.id, danger: true })}</section>`;
  contextPanel.innerHTML = `<section class="context-card"><p class="eyebrow">Live propagation</p><h3>${collectionLabel(usage.templates.length, "Template")}</h3><p>${collectionLabel(usage.instances.length, "Instance")} currently inherit this stable Field identity.</p></section><section class="context-card subtle"><h3>Stable ID</h3><code>${escapeHtml(field.id)}</code><p>Names remain editable because relationships never depend on display text.</p></section>`;
}

function globalInstanceRow(instance, depth = 0) {
  const template = state.templates.find((entry) => entry.id === instance.templateId);
  return `<tr class="base-instance-row global-instance-row" style="--group-depth:${depth}"><td class="sticky-column"><div class="grouped-instance-name">${semanticName("instance", instance)}</div></td><td>${semanticName("template", template)}</td><td><span class="badge ${instance.completed ? "complete" : "incomplete"}">${instance.completed ? "Complete" : "Incomplete"}</span></td>${systemTimeCells(instance)}</tr>`;
}

function globalInstanceRows(node, depth = 0) {
  if (!node) return "";
  const count = node.children.length
    ? `${collectionLabel(node.instances.length, "direct Instance")} · ${collectionLabel(node.totalInstances, "Instance")} in branch`
    : collectionLabel(node.instances.length, "direct Instance");
  const heading = `<tr class="base-group-row global-instance-group-row" style="--group-depth:${depth}"><th colspan="5" scope="rowgroup"><div class="base-group-heading"><span class="base-group-connector" aria-hidden="true"></span>${semanticName("template", node.template, { editable: false })}<span class="base-group-count">${count}</span></div></th></tr>`;
  return `${heading}${node.instances.map((instance) => globalInstanceRow(instance, depth)).join("")}${node.children.map((child) => globalInstanceRows(child, depth + 1)).join("")}`;
}

function globalInstancesTable(groups) {
  return `<div class="base-table-shell grouped-base-shell global-instances-shell"><table class="base-table grouped-base-table global-instances-table" aria-label="All Instances grouped by Template hierarchy"><thead><tr><th class="sticky-column">Instance</th><th>Exact Template</th><th>Completion</th>${systemTimeHeaders()}</tr></thead><tbody>${groups.map((group) => globalInstanceRows(group)).join("")}</tbody></table></div>`;
}

function renderInstances() {
  const groups = groupedWorkspaceInstances(state);
  const canCreate = state.templates.length > 0;
  contentPanel.innerHTML = `${pageHeader("Instances", { subtitle: "A workspace-wide Base grouped by exact Template lineage", actions: canCreate ? button("Create Instance", "create-instance", { primary: true, icon: "+" }) : button("Create Template first", "create-template", { primary: true, icon: "+" }) })}
    ${state.instances.length ? globalInstancesTable(groups) : emptyState({ title: canCreate ? "No Instances have been created" : "Instances need a Template", body: canCreate ? "Create an Instance from one of your Templates and its effective Field contract will appear automatically." : "Begin by creating a Template, then return here to create structured Instances.", action: canCreate ? button("Create Instance", "create-instance", { primary: true, icon: "+" }) : button("Create Template", "create-template", { primary: true, icon: "+" }) })}`;
  contextPanel.innerHTML = `<section class="context-card"><p class="eyebrow">Workspace Base</p><h3>Every populated branch</h3><p>Root Template branches and descendants are grouped recursively. Empty branches are hidden, and Instances are sorted newest first inside their exact Template group.</p></section><section class="context-card subtle"><h3>Universal columns</h3><p>This cross-system view shows identity, exact Template, completion, creation time, and last edit time. Open a dedicated Base for that Template’s shared Field columns.</p></section>`;
}

function formatFileSize(bytes) {
  const size = Math.max(0, Number(bytes) || 0);
  if (size < 1024) return `${size.toLocaleString()} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = size / 1024;
  let unit = units[0];
  for (let index = 1; index < units.length && value >= 1024; index += 1) {
    value /= 1024;
    unit = units[index];
  }
  return `${value >= 10 ? value.toFixed(1) : value.toFixed(2)} ${unit}`;
}

function attachmentsForInstance(instanceId, status = "active") {
  return state.attachments.filter((entry) => entry.instanceId === instanceId && entry.status === status)
    .sort((left, right) => left.ordinal - right.ordinal || left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id));
}

function attachmentPreviewKind(attachment) {
  const mime = attachment.mimeType.toLowerCase();
  if (mime.startsWith("image/")) return "image";
  if (mime === "application/pdf" || attachment.originalName.toLowerCase().endsWith(".pdf")) return "pdf";
  if (mime.startsWith("audio/")) return "audio";
  if (mime.startsWith("video/")) return "video";
  return "file";
}

function attachmentCard(attachment, index, total) {
  const kind = attachmentPreviewKind(attachment);
  return `<article class="attachment-card"><div class="attachment-preview ${kind}" data-attachment-preview data-id="${escapeAttr(attachment.id)}" data-kind="${kind}" data-name="${escapeAttr(attachment.originalName)}"><div class="attachment-preview-loading">Preparing preview…</div></div><header><div><h3>${escapeHtml(attachment.originalName)}</h3><p>${escapeHtml(attachment.mimeType || "File")} · ${formatFileSize(attachment.sizeBytes)}</p></div><span class="attachment-position">${index + 1} of ${total}</span></header><div class="attachment-actions">${button("Open", "open-attachment", { id: attachment.id, quiet: true })}${button("Show in Explorer", "reveal-attachment", { id: attachment.id, quiet: true })}${button("Move up", "move-attachment", { id: attachment.id, quiet: true, extra: ` data-instance-id="${escapeAttr(attachment.instanceId)}" data-direction="up"${index === 0 ? " disabled" : ""}` })}${button("Move down", "move-attachment", { id: attachment.id, quiet: true, extra: ` data-instance-id="${escapeAttr(attachment.instanceId)}" data-direction="down"${index === total - 1 ? " disabled" : ""}` })}${button("Archive", "archive-attachment", { id: attachment.id, quiet: true })}</div></article>`;
}

function renderAttachments(instance) {
  const attachments = attachmentsForInstance(instance.id);
  return `<section class="section-block instance-attachments"><div class="section-heading"><div><p class="eyebrow">Managed files</p><h2>Attachments</h2><p>Files are copied into this workspace and remain exclusively owned by this Instance.</p></div>${button("Add attachments", "import-attachments", { id: instance.id, primary: true, icon: "+" })}</div>${attachments.length ? `<div class="attachment-gallery">${attachments.map((attachment, index) => attachmentCard(attachment, index, attachments.length)).join("")}</div>` : '<div class="attachment-empty"><strong>No attachments</strong><p>Add PDFs, images, audio, video, or other files. The originals remain untouched.</p></div>'}</section>`;
}

function renderArchive() {
  const archived = state.attachments.filter((entry) => entry.status === "archived")
    .sort((left, right) => String(right.updatedAt || right.createdAt).localeCompare(String(left.updatedAt || left.createdAt)) || left.id.localeCompare(right.id));
  const rows = archived.map((attachment) => {
    const owner = state.instances.find((entry) => entry.id === attachment.instanceId);
    return `<article class="archived-attachment"><div class="archived-file-kind">${escapeHtml(attachmentPreviewKind(attachment))}</div><div><h3>${escapeHtml(attachment.originalName)}</h3><p>${formatFileSize(attachment.sizeBytes)} · owned by ${owner ? semanticName("instance", owner, { editable: false }) : '<span class="missing-object">Missing owner</span>'}</p><small>Archived ${escapeHtml(formatTime(attachment.updatedAt) || "time not recorded")}</small></div><div class="archived-attachment-actions">${button("Open", "open-attachment", { id: attachment.id, quiet: true })}${button("Show in Explorer", "reveal-attachment", { id: attachment.id, quiet: true })}${button("Restore", "restore-attachment", { id: attachment.id })}${button("Delete permanently", "review-permanent-attachment-delete", { id: attachment.id, danger: true })}</div></article>`;
  }).join("");
  contentPanel.innerHTML = `${pageHeader("Archive", { subtitle: "Recoverable attachments removed from Instance pages" })}${archived.length ? `<section class="archive-list">${rows}</section>` : emptyState({ eyebrow: "Archive empty", title: "No archived attachments", body: "Attachments you archive from an Instance will remain recoverable here until you deliberately delete them forever." })}`;
  contextPanel.innerHTML = `<section class="context-card"><p class="eyebrow">Attachment lifecycle</p><h3>Recoverable by default</h3><p>Archiving does not delete the managed file. Restore it to its exclusive owner or permanently delete it here.</p></section><section class="context-card subtle"><h3>Instance deletion</h3><p>An Instance cannot be deleted while it owns active or archived attachments. This prevents file loss through a cascading delete.</p></section>`;
}

async function hydrateAttachmentPreviews() {
  const previews = [...document.querySelectorAll("[data-attachment-preview]:not([data-hydrated])")];
  for (const preview of previews) {
    preview.dataset.hydrated = "true";
    const kind = preview.dataset.kind;
    if (kind === "file" || !runtime.desktop) {
      preview.innerHTML = `<div class="attachment-file-fallback"><strong>${escapeHtml(kind === "file" ? "FILE" : kind.toUpperCase())}</strong><span>${runtime.desktop ? "Open in the default application" : "Preview available in the installed application"}</span></div>`;
      continue;
    }
    try {
      const url = await attachmentFileUrl(preview.dataset.id);
      let media;
      if (kind === "image") {
        media = document.createElement("img");
        media.alt = preview.dataset.name;
        media.loading = "lazy";
      } else if (kind === "pdf") {
        media = document.createElement("iframe");
        media.title = `Preview of ${preview.dataset.name}`;
      } else {
        media = document.createElement(kind);
        media.controls = true;
        media.preload = "metadata";
      }
      media.src = url;
      preview.replaceChildren(media);
    } catch (error) {
      preview.innerHTML = `<div class="attachment-file-fallback error"><strong>Preview unavailable</strong><span>${escapeHtml(error.message ?? String(error))}</span></div>`;
    }
  }
}

function renderBases() {
  const cards = state.templates.map((template) => {
    const scope = baseScope(state, template.id);
    return `<article class="object-card base-card"><div class="card-top"><div><p class="eyebrow">Live Base</p><h2>${semanticName("template", template)}</h2></div></div><p>${escapeHtml(template.definition || "A live view of this Template branch.")}</p><div class="card-meta"><span>${collectionLabel(scope.instances.length, "row")}</span><span>${collectionLabel(scope.fields.length, "Field")}</span><span>${collectionLabel(scope.templates.length - 1, "descendant")}</span></div><a class="card-action" href="${escapeAttr(routeHash("base", template.id))}" data-route>Open ${escapeHtml(template.name)} Base <span aria-hidden="true">→</span></a></article>`;
  }).join("");
  contentPanel.innerHTML = `${pageHeader("Bases", { subtitle: "Live tabular views of every Template branch", actions: state.templates.length ? button("Create Instance", "create-instance", { primary: true, icon: "+" }) : button("Create Template", "create-template", { primary: true, icon: "+" }) })}
    ${state.templates.length ? `<section class="card-grid base-grid">${cards}</section>` : emptyState({ eyebrow: "No Bases yet", title: "Every Template creates a Base", body: "Define your first Template and its live Base will appear here automatically.", action: button("Create Template", "create-template", { primary: true, icon: "+" }) })}`;
  contextPanel.innerHTML = `<section class="context-card"><p class="eyebrow">Independent workspace</p><h3>Every branch at a glance</h3><p>Bases are first-class live views. Open them here, from a Template, or from any matching Instance.</p></section><section class="context-card subtle"><h3>Always synchronized</h3><p>Rows follow descendant Instances. Columns follow the selected Template’s effective Field contract.</p></section>`;
}

function renderInstanceDetail(instance) {
  const indexes = indexWorkspace(state);
  const template = indexes.templates.get(instance.templateId);
  if (!template) return renderNotFound();
  const fields = effectiveTemplateFields(state, template.id);
  const missing = fields.filter((field) => isBlank(instanceValue(state, instance.id, field.id)));
  contentPanel.innerHTML = `${pageHeader(semanticName("instance", instance, { className: "heading-link" }), {
    breadcrumb: `<a href="#/instances" data-route>Instances</a><span>›</span>${semanticName("template", template, { editable: false })}`,
    subtitle: instance.notes || "No notes yet.",
    actions: button("Edit Instance", "edit-instance", { id: instance.id, primary: true }),
  })}
    <section class="record-status"><div><span class="badge ${instance.completed ? "complete" : "incomplete"}">${instance.completed ? "Complete" : "Incomplete"}</span><span>${!fields.length ? "This Template has no Fields" : missing.length ? `${collectionLabel(missing.length, "Field value")} remaining` : "Every Field has a value"}</span></div><a href="${escapeAttr(routeHash("base", template.id))}" data-route>Open ${escapeHtml(template.name)} Base</a></section>
    <section class="record-sheet">${fields.length ? fields.map((field) => instanceFieldRow(instance, field)).join("") : emptyState({ compact: true, title: "This Template has no Fields", body: "Add Fields to its Template contract before entering structured values.", action: `<a class="button primary" href="${escapeAttr(routeHash("template", template.id))}" data-route>Open Template</a>` })}</section>
    ${renderAttachments(instance)}
    ${renderEmbeddedBases(instance)}
    <section class="notes-panel"><div class="section-heading"><div><p class="eyebrow">Narrative</p><h2>Notes</h2></div>${button("Edit notes", "edit-instance", { id: instance.id, quiet: true })}</div><p>${escapeHtml(instance.notes || "No notes have been recorded.")}</p></section>
    <section class="danger-zone"><div><h2>Delete this Instance</h2><p>Its Field values will be removed transactionally. Active or archived attachments must be removed first.</p></div>${button("Delete Instance", "delete-instance", { id: instance.id, danger: true })}</section>`;
  contextPanel.innerHTML = `<section class="context-card"><p class="eyebrow">Governed by</p><h3>${semanticName("template", template)}</h3><p>${collectionLabel(fields.length, "effective Field")} in inherited order. Completion updates automatically from the whole contract.</p></section>${missing.length ? `<section class="context-card warning"><h3>Values remaining</h3><div class="tag-list">${missing.map((field) => semanticName("field", field)).join("")}</div></section>` : ""}`;
}

function instanceFieldRow(instance, field) {
  const value = instanceValue(state, instance.id, field.id);
  return `<div class="instance-field-row ${isBlank(value) ? "blank" : ""}"><div class="instance-field-label">${semanticName("field", field)}<small>${conceptLink("field-type", field.type)}${field.required ? " · Required" : ""}</small></div><div class="instance-value"><div class="instance-value-content">${renderValue(field, value)}</div><button class="value-edit-button" type="button" data-action="edit-value" data-id="${escapeAttr(field.id)}" data-instance-id="${escapeAttr(instance.id)}" aria-label="Edit ${escapeAttr(field.name)}">✎</button></div></div>`;
}

function baseValueCell(instance, field) {
  const value = instanceValue(state, instance.id, field.id);
  return `<div class="base-value-cell"><div class="base-value-content">${renderValue(field, value)}</div><button class="value-edit-button" type="button" data-action="edit-value" data-id="${escapeAttr(field.id)}" data-instance-id="${escapeAttr(instance.id)}" aria-label="Edit ${escapeAttr(field.name)} for ${escapeAttr(instance.name)}">✎</button></div>`;
}

function baseInstanceRow(instance, columns, depth = 0) {
  const template = state.templates.find((entry) => entry.id === instance.templateId);
  return `<tr class="base-instance-row" style="--group-depth:${depth}"><td class="sticky-column"><div class="grouped-instance-name">${semanticName("instance", instance)}</div></td><td>${semanticName("template", template)}</td>${systemTimeCells(instance)}${columns.map((field) => `<td>${baseValueCell(instance, field)}</td>`).join("")}</tr>`;
}

function groupedBaseRows(node, columns, depth = 0, root = true) {
  if (!node) return "";
  const heading = root ? "" : `<tr class="base-group-row" style="--group-depth:${depth}"><th colspan="${columns.length + 4}" scope="rowgroup"><div class="base-group-heading"><span class="base-group-connector" aria-hidden="true"></span>${semanticName("template", node.template, { editable: false })}<span class="base-group-count">${collectionLabel(node.instances.length, "direct Instance")}</span></div></th></tr>`;
  return `${heading}${node.instances.map((instance) => baseInstanceRow(instance, columns, depth)).join("")}${node.children.map((child) => groupedBaseRows(child, columns, depth + 1, false)).join("")}`;
}

function groupedBaseTable(scope, { compact = false } = {}) {
  const columns = scope.fields;
  return `<div class="base-table-shell grouped-base-shell ${compact ? "embedded" : ""}"><table class="base-table grouped-base-table"><thead><tr><th class="sticky-column">Instance</th><th>Template</th>${systemTimeHeaders()}${columns.map((field) => `<th>${semanticName("field", field)}<small>${conceptLink("field-type", field.type)}</small></th>`).join("")}</tr></thead><tbody>${groupedBaseRows(scope.root, columns)}</tbody></table></div>`;
}

function renderEmbeddedBases(instance) {
  const scopes = embeddedBaseScopes(state, instance.id);
  if (!scopes.length) return "";
  return `<section class="section-block embedded-bases"><div class="section-heading"><div><p class="eyebrow">Inbound relationships</p><h2>Embedded Bases</h2><p>These live views are derived from Instances that actually link to this record.</p></div></div><div class="embedded-base-list">${scopes.map((scope) => {
    const template = scope.root.template;
    const relationshipFields = scope.fieldIds.map((fieldId) => state.fields.find((field) => field.id === fieldId)).filter(Boolean);
    return `<section class="embedded-base-panel"><header><div><h3>${semanticName("template", template, { editable: false })} <a class="base-suffix" href="${escapeAttr(routeHash("base", template.id))}" data-route>Base</a></h3><p>${collectionLabel(scope.instances.length, "linked Instance")} · newest first</p></div><div class="embedded-relationship-fields"><span>Through</span>${relationshipFields.map((field) => semanticName("field", field)).join("")}</div></header>${groupedBaseTable(scope, { compact: true })}</section>`;
  }).join("")}</div></section>`;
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
  const scope = groupedBaseScope(state, template.id);
  contentPanel.innerHTML = `${pageHeader(`${semanticName("template", template, { className: "heading-link" })}<a class="base-suffix" href="${escapeAttr(routeHash("base", template.id))}" data-route>Base</a>`, {
    breadcrumb: `<a href="#/bases" data-route>Bases</a><span>›</span>${semanticName("template", template, { editable: false })}`,
    subtitle: `${collectionLabel(scope.instances.length, "matching Instance")} across ${collectionLabel(scope.templates.length, "Template")}`,
    actions: `${button("Create Instance", "create-instance", { id: template.id, primary: true, icon: "+" })}`,
  })}
    ${scope.instances.length ? groupedBaseTable(scope) : emptyState({ title: "This Base has no rows", body: "Instances created from this Template or any descendant will appear here automatically.", action: button("Create Instance", "create-instance", { id: template.id, primary: true, icon: "+" }) })}`;
  contextPanel.innerHTML = `<section class="context-card"><p class="eyebrow">Base scope</p><h3>${semanticName("template", template)}</h3><p>Rows are grouped recursively by their exact Template lineage and sorted newest first within each group. Empty branches are omitted.</p></section><section class="context-card subtle"><h3>Shared contract</h3><p>Columns are the complete effective Field contract of the selected Template. Descendant-only Fields do not leak into this Base.</p></section>`;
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
  contentPanel.innerHTML = `${pageHeader(`<span class="concept-heading">${escapeHtml(name)}</span>`, {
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
    return `<article class="workspace-card ${active ? "active" : ""}"><span class="workspace-card-mark" aria-hidden="true"></span><div><div class="workspace-card-title"><strong>${escapeHtml(entry.name)}</strong>${active ? '<span class="badge complete">Active</span>' : ""}</div><small>${escapeHtml(workspaceSummary(entry))} · Revision ${Number(entry.revision ?? 0)}</small></div><div class="workspace-card-actions">${button("Rename", "rename-catalog-workspace", { id: entry.id, quiet: true })}${button("Delete", "delete-catalog-workspace", { id: entry.id, danger: true, quiet: true, extra: active ? ' disabled title="Switch to another workspace before deleting this one."' : "" })}</div></article>`;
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
  showModal(`${modalHeader("New Workspace", "Create a completely empty system that shares no data with any other workspace.")}<form class="modal-form" data-form="create-workspace">${formField("Workspace name", '<input name="name" required autocomplete="off" autofocus placeholder="Name this workspace">', "The new workspace starts with 0 Templates, 0 Fields, and 0 Instances.")}<div class="isolation-note"><p><strong>Discrete by design</strong><small>Its database, schema, records, and history remain separate.</small></p></div><div class="modal-actions"><button class="button" type="button" data-action="manage-workspaces">Back</button><button class="button primary" type="submit">Create Empty Workspace</button></div></form>`, { label: "Create workspace" });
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
    ({ home: renderOverview, templates: renderTemplates, bases: renderBases, fields: renderFields, instances: renderInstances, archive: renderArchive, history: renderHistory }[route.id] ?? renderOverview)();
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
  requestAnimationFrame(() => {
    contentPanel.querySelector("h1")?.focus({ preventScroll: true });
    hydrateAttachmentPreviews();
  });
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
  const linkType = ["link", "linkList"].includes(field?.type);
  showModal(`${modalHeader(editing ? "Edit Field" : "Create Field", editing ? "One canonical edit will appear everywhere this Field is used." : "Define one reusable property for the Registry.")}
    <form class="modal-form" data-form="field" data-id="${escapeAttr(field?.id ?? "")}" data-attach-template-id="${escapeAttr(attachTemplateId)}">
      ${formField("Name", `<input name="name" value="${escapeAttr(field?.name ?? "")}" required autocomplete="off" autofocus>`, "Names remain globally synchronized by stable Field ID.")}
      <div class="form-grid">${formField("Field type", searchablePicker({ name: "fieldType", items: FIELD_TYPES, selected: field?.type ?? "text", blankLabel: null, required: true, dataAttributes: "data-field-type", searchLabel: "Search Field Types" }))}${formField("Role", searchablePicker({ name: "role", items: FIELD_ROLES, selected: field?.role ?? "ordinary", blankLabel: null, required: true, searchLabel: "Search Field Roles" }))}</div>
      <div data-link-target-field ${linkType ? "" : "hidden"}>${formField("Allowed target Template", searchablePicker({ name: "allowedTargetTemplateId", items: state.templates.map((template) => ({ ...template, detail: "Includes this Template and every descendant" })), selected: field?.allowedTargetTemplateId ?? "", blankLabel: "Choose a target Template", required: linkType, dataAttributes: "data-allowed-target-template", searchLabel: "Search Templates" }), "Only Instances governed by this Template or one of its descendants can be selected as values.")}</div>
      ${formField("Definition", `<textarea name="definition" rows="4" required>${escapeHtml(field?.definition ?? "")}</textarea>`, "The definition governs meaning wherever the Field appears.")}
      <label class="check-field"><input type="checkbox" name="required" ${field?.required ? "checked" : ""}><span><strong>Required value</strong><small>Instances must supply a value before completion.</small></span></label>
      <div class="modal-actions"><button class="button" type="button" data-action="close-modal">Cancel</button><button class="button primary" type="submit">Review ${editing ? "changes" : "creation"}</button></div>
    </form>`, { label: editing ? "Edit Field" : "Create Field" });
}

function updateFieldTargetControl(form, fieldType) {
  const wrapper = form.querySelector("[data-link-target-field]");
  const picker = wrapper?.querySelector("[data-searchable-picker]");
  const isLink = ["link", "linkList"].includes(fieldType);
  if (wrapper) wrapper.hidden = !isLink;
  if (picker) picker.dataset.required = String(isLink);
}

function openMoveFieldIntroductionForm(fieldId, fromTemplateId) {
  const field = state.fields.find((entry) => entry.id === fieldId);
  const fromTemplate = state.templates.find((entry) => entry.id === fromTemplateId);
  if (!field || !fromTemplate) return;
  const destinations = fieldIntroductionDestinations(state, fieldId, fromTemplateId);
  if (!destinations.length) {
    toast("No other Template can receive this introduction without creating a redundant assignment.", "error");
    return;
  }
  showModal(`${modalHeader("Move Field introduction", `Move “${field.name}” from “${fromTemplate.name}”. Existing values will be checked before anything changes.`)}
    <form class="modal-form" data-form="move-field-introduction" data-field-id="${escapeAttr(field.id)}" data-from-template-id="${escapeAttr(fromTemplate.id)}">
      ${formField("Destination Template", searchablePicker({ name: "toTemplateId", items: destinations.map((template) => ({ ...template, detail: template.definition })), selected: "", blankLabel: "Choose a Template", required: true, searchLabel: "Search Templates" }), "Moving upward broadens inheritance. Moving downward or sideways is blocked if any populated value would fall outside the new contract.")}
      <div class="modal-actions"><button class="button" type="button" data-action="close-modal">Cancel</button><button class="button primary" type="submit">Review move</button></div>
    </form>`, { label: "Move Field introduction" });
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
  let canSave = true;
  let hint = "Every Field contributes to automatic Instance completion.";
  if (field.type === "checkbox") {
    control = searchablePicker({ name: "value", items: [{ value: "false", label: "No" }, { value: "true", label: "Yes" }], selected: String(Boolean(value)), blankLabel: null, required: true, searchLabel: "Search choices" });
  } else if (field.type === "link") {
    const targetTemplate = state.templates.find((entry) => entry.id === field.allowedTargetTemplateId);
    const targets = eligibleLinkTargets(state, field).map((entry) => ({ ...entry, detail: state.templates.find((template) => template.id === entry.templateId)?.name ?? "Instance" }));
    canSave = Boolean(targetTemplate);
    control = targetTemplate
      ? searchablePicker({ name: "value", items: targets, selected: value ?? "", blankLabel: "No link", searchLabel: `Search ${targetTemplate.name} Instances` })
      : `<div class="unconfigured-link-field"><strong>Choose an allowed target Template first.</strong><p>This migrated Link Field cannot accept new values until its target contract is configured.</p><a class="button" href="${escapeAttr(routeHash("field", field.id))}" data-route>Open Field</a></div>`;
    hint = targetTemplate ? `Only ${targetTemplate.name} Instances and Instances of its descendant Templates are eligible.` : "The Field definition is incomplete.";
  } else if (field.type === "linkList") {
    const targetTemplate = state.templates.find((entry) => entry.id === field.allowedTargetTemplateId);
    const targets = eligibleLinkTargets(state, field).map((entry) => ({ ...entry, detail: state.templates.find((template) => template.id === entry.templateId)?.name ?? "Instance" }));
    canSave = Boolean(targetTemplate);
    control = !targetTemplate
      ? `<div class="unconfigured-link-field"><strong>Choose an allowed target Template first.</strong><p>This migrated List of links Field cannot accept new values until its target contract is configured.</p><a class="button" href="${escapeAttr(routeHash("field", field.id))}" data-route>Open Field</a></div>`
      : targets.length
        ? searchablePicker({ name: "links", items: targets, selected: Array.isArray(value) ? value : [], blankLabel: null, multiple: true, searchLabel: `Search ${targetTemplate.name} Instances` })
        : '<p class="quiet-copy">No eligible Instances exist yet.</p>';
    hint = targetTemplate ? `Only ${targetTemplate.name} Instances and Instances of its descendant Templates are eligible.` : "The Field definition is incomplete.";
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
  showModal(`${modalHeader(`Edit ${field.name}`, field.definition)}<form class="modal-form" data-form="value" data-instance-id="${escapeAttr(instanceId)}" data-field-id="${escapeAttr(fieldId)}">${formField(fieldTypeLabel(field.type), control, hint)}<div class="modal-actions"><button class="button" type="button" data-action="close-modal">Cancel</button>${!isBlank(value) ? '<button class="button danger" type="button" data-action="clear-value">Clear</button>' : ""}${canSave ? '<button class="button primary" type="submit">Save value</button>' : ""}</div></form>`, { label: `Edit ${field.name}` });
}

function openSearch() {
  showModal(`${modalHeader("Find anything", "Templates, Fields, and Instances share one navigable search.")}<div class="search-dialog"><label class="search-input"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="4.75"/><path d="m12 12 4 4"/></svg><span class="visually-hidden">Search Templates, Fields, and Instances</span><input id="search-query" autocomplete="off" placeholder="Type a name or definition…" autofocus></label><div id="search-results" class="search-results"><p class="quiet-copy" role="status" aria-live="polite">Begin typing to search this workspace.</p><div role="list" aria-label="Search results"></div></div></div>`, { label: "Search workspace", wide: true });
}

function renderSearchResults(query) {
  const container = document.querySelector("#search-results");
  if (!container) return;
  const results = searchWorkspace(state, query);
  const list = results.map((entry) => `<div class="search-result" role="listitem"><span class="search-result-kind">${escapeHtml(entry.kind)}</span><span>${semanticName(entry.kind, entry)}<small>${entry.definition ? escapeHtml(entry.definition) : "Open this record"}</small></span><span class="search-result-arrow" aria-hidden="true"></span></div>`).join("");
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

async function applyAttachmentChange(change, success, { closeDialog = false } = {}) {
  if (busy) return;
  if (!runtime.desktop) {
    toast("Managed attachments are available in the installed desktop application.", "error");
    return;
  }
  busy = true;
  const before = state;
  try {
    const result = normalizeWorkspaceState(await change(before.workspace.revision));
    state = result;
    if (closeDialog) closeModal({ restoreFocus: false });
    render();
    const message = typeof success === "function" ? success(before, result) : success;
    if (message) toast(message);
  } catch (error) {
    toast(error.message ?? String(error), "error");
    if (/revision|conflict|changed/i.test(error.message ?? "")) await refreshFromRepository();
  } finally {
    busy = false;
  }
}

function reviewPermanentAttachmentDelete(attachmentId) {
  const attachment = state.attachments.find((entry) => entry.id === attachmentId && entry.status === "archived");
  if (!attachment) return;
  showModal(`${modalHeader("Delete attachment permanently", "This is the only attachment operation that cannot be undone.")}<div class="permanent-delete-review"><h3>${escapeHtml(attachment.originalName)}</h3><p>The managed copy will be removed from this workspace. The application cannot restore it afterward.</p><dl><div><dt>Size</dt><dd>${formatFileSize(attachment.sizeBytes)}</dd></div><div><dt>Checksum</dt><dd><code>${escapeHtml(attachment.checksumSha256 || "Not recorded")}</code></dd></div></dl></div><div class="modal-actions"><button class="button" type="button" data-action="close-modal">Cancel</button>${button("Delete permanently", "confirm-permanent-attachment-delete", { id: attachment.id, danger: true })}</div>`, { label: "Delete attachment permanently" });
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
    const fieldType = String(data.get("fieldType") ?? "text");
    const linkType = ["link", "linkList"].includes(fieldType);
    return {
      kind: existing ? "updateField" : "createField",
      ...(existing ? { fieldId: existing } : {}),
      name: String(data.get("name") ?? "").trim(),
      fieldType,
      ...(linkType ? { allowedTargetTemplateId: String(data.get("allowedTargetTemplateId") ?? "") } : existing ? { allowedTargetTemplateId: null } : {}),
      role: String(data.get("role") ?? "ordinary"),
      definition: String(data.get("definition") ?? "").trim(),
      required: data.get("required") === "on",
      ...(!existing && attachTemplateId ? { templateId: attachTemplateId } : {}),
    };
  }
  if (form.dataset.form === "move-field-introduction") return {
    kind: "moveFieldIntroduction",
    fieldId: form.dataset.fieldId,
    fromTemplateId: form.dataset.fromTemplateId,
    toTemplateId: String(data.get("toTemplateId") ?? ""),
  };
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
  if (form.dataset.form === "move-field-introduction") {
    await reviewOperation(operation, { success: "Field introduction moved without losing values." });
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
  if (action === "import-attachments") {
    const beforeCount = state.attachments.length;
    return applyAttachmentChange(
      (revision) => importAttachments(id, revision),
      (_before, after) => after.attachments.length === beforeCount ? "No files were selected." : `${after.attachments.length - beforeCount} ${after.attachments.length - beforeCount === 1 ? "attachment" : "attachments"} added.`,
    );
  }
  if (action === "archive-attachment") return applyAttachmentChange((revision) => archiveAttachment(id, revision), "Attachment moved to the Archive.");
  if (action === "restore-attachment") return applyAttachmentChange((revision) => restoreAttachment(id, revision), "Attachment restored to its Instance.");
  if (action === "review-permanent-attachment-delete") return reviewPermanentAttachmentDelete(id);
  if (action === "confirm-permanent-attachment-delete") return applyAttachmentChange((revision) => permanentlyDeleteAttachment(id, revision), "Attachment permanently deleted.", { closeDialog: true });
  if (action === "move-attachment") {
    const items = attachmentsForInstance(target.dataset.instanceId);
    const index = items.findIndex((entry) => entry.id === id);
    const destination = target.dataset.direction === "up" ? index - 1 : index + 1;
    if (index < 0 || destination < 0 || destination >= items.length) return;
    [items[index], items[destination]] = [items[destination], items[index]];
    return applyAttachmentChange((revision) => reorderAttachments(target.dataset.instanceId, items.map((entry) => entry.id), "active", revision), "Attachment order updated.");
  }
  if (["open-attachment", "reveal-attachment"].includes(action)) {
    if (!runtime.desktop) {
      toast("This file action is available in the installed desktop application.", "error");
      return;
    }
    try {
      await (action === "open-attachment" ? openAttachment(id) : revealAttachment(id));
    } catch (error) {
      toast(error.message ?? String(error), "error");
    }
    return;
  }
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
  if (action === "set-appearance-theme") { applyTheme(target.dataset.themeChoice); return; }
  if (action === "reset-accent") {
    applyAccent(DEFAULT_ACCENT);
    const error = modalLayer.querySelector("[data-accent-error]");
    if (error) error.textContent = "The default accent has been restored and saved.";
    return;
  }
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
  if (action === "move-field-introduction") return openMoveFieldIntroductionForm(id, target.dataset.templateId);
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
  if (event.target.matches("[data-accent-color], [data-accent-hex]")) handleAccentControl(event.target);
  if (event.target.matches("[data-workspace-delete-confirmation]")) {
    const confirm = modalLayer.querySelector("[data-action='confirm-delete-catalog-workspace']");
    if (confirm) confirm.disabled = event.target.value !== confirm.dataset.id;
  }
});

document.addEventListener("change", (event) => {
  if (event.target.matches("[data-field-type]")) updateFieldTargetControl(event.target.closest("form"), event.target.value);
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
document.querySelector("#appearance-button").addEventListener("click", openAppearance);
sidebarResizer?.addEventListener("pointerdown", beginSidebarResize);
sidebarResizer?.addEventListener("keydown", (event) => {
  const current = Number(sidebarResizer.getAttribute("aria-valuenow")) || 268;
  const step = event.shiftKey ? 32 : 12;
  const width = event.key === "Home" ? SIDEBAR_MIN : event.key === "End" ? SIDEBAR_MAX : event.key === "ArrowLeft" ? current - step : event.key === "ArrowRight" ? current + step : null;
  if (width === null) return;
  event.preventDefault();
  setSidebarWidth(width);
});
window.addEventListener("hashchange", () => { route = parseRouteHash(window.location.hash); render(); });
window.addEventListener("resize", () => {
  const openPopover = modalLayer.querySelector("[data-picker-popover]:not([hidden])");
  if (openPopover) scheduleAdaptivePickerLayout(openPopover.closest("[data-searchable-picker]"));
});

async function bootstrap() {
  setSidebarWidth(localStorage.getItem(SIDEBAR_STORAGE_KEY) || 268, { persist: false });
  currentAccent = normalizeAccent(localStorage.getItem(ACCENT_STORAGE_KEY)) ?? DEFAULT_ACCENT;
  applyTheme(localStorage.getItem(THEME_STORAGE_KEY) || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"), { persist: false });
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
