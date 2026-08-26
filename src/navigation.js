export const OBJECT_KINDS = Object.freeze({
  WORKSPACE: "workspace",
  TEMPLATE: "template",
  BASE: "base",
  FIELD: "field",
  INSTANCE: "instance",
  ANALYSIS: "analysis",
  CONCEPT: "concept",
});

const workspaceViews = new Set(["home", "templates", "intrinsics", "bases", "fields", "instances", "analytics", "graph", "files", "history"]);

export function routeHash(kind, id = "") {
  if (kind === OBJECT_KINDS.WORKSPACE) return `#/${workspaceViews.has(id) ? id : "home"}`;
  return `#/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`;
}

export function parseRouteHash(hash) {
  const parts = String(hash ?? "").replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  if (parts.length === 1 && workspaceViews.has(parts[0])) return { kind: OBJECT_KINDS.WORKSPACE, id: parts[0] };
  if (parts.length >= 2 && Object.values(OBJECT_KINDS).includes(parts[0]) && parts[0] !== OBJECT_KINDS.WORKSPACE) return { kind: parts[0], id: parts.slice(1).join("/") };
  return { kind: OBJECT_KINDS.WORKSPACE, id: "home" };
}

export function owningWorkspace(kind) {
  return {
    [OBJECT_KINDS.TEMPLATE]: "templates",
    [OBJECT_KINDS.BASE]: "bases",
    [OBJECT_KINDS.FIELD]: "fields",
    [OBJECT_KINDS.INSTANCE]: "instances",
    [OBJECT_KINDS.ANALYSIS]: "analytics",
    [OBJECT_KINDS.CONCEPT]: "fields",
  }[kind] ?? "home";
}

export function titleForRoute(state, route) {
  if (route.kind === OBJECT_KINDS.WORKSPACE) return {
    home: state.workspace.name,
    templates: "Templates",
    intrinsics: "Intrinsic Templates",
    bases: "Bases",
    fields: "Field Registry",
    instances: "Instances",
    analytics: "Analytics",
    graph: "Graph",
    files: "Files",
    history: "History",
  }[route.id] ?? state.workspace.name;
  if (route.kind === OBJECT_KINDS.BASE) return `${state.templates.find((entry) => entry.id === route.id)?.name ?? "Template"} Base`;
  if (route.kind === OBJECT_KINDS.CONCEPT) return route.id
    .replace(/^field-type:/, "")
    .replace(/^field-role:/, "")
    .replace(/^naming:/, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2");
  const collection = { template: state.templates, field: state.fields, instance: state.instances, analysis: state.analyses }[route.kind] ?? [];
  return collection.find((entry) => entry.id === route.id)?.name ?? "Not found";
}

export function routeExists(state, route) {
  if (route.kind === OBJECT_KINDS.WORKSPACE) return workspaceViews.has(route.id);
  if (route.kind === OBJECT_KINDS.BASE || route.kind === OBJECT_KINDS.TEMPLATE) return state.templates.some((entry) => entry.id === route.id);
  if (route.kind === OBJECT_KINDS.CONCEPT) return /^(field-type|field-role|naming):[^:]+$/.test(route.id);
  return ({ field: state.fields, instance: state.instances, analysis: state.analyses }[route.kind] ?? []).some((entry) => entry.id === route.id);
}
