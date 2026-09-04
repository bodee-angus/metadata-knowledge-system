/**
 * Hardware-accelerated knowledge-graph view.
 *
 * This module deliberately owns no application state and performs no routing.
 * Callers provide a workspace-shaped value and receive stable Template/Instance
 * identities in selection and navigation callbacks.
 */

const TEMPLATE = "template";
const INSTANCE = "instance";
const LINK_TYPES = new Set(["link", "linklist", "listoflinks"]);
const TWO_PI = Math.PI * 2;

const graphList = (value) => Array.isArray(value) ? value : [];
const graphText = (value) => typeof value === "string" ? value : "";
const objectId = (value) => graphText(value?.id);
const templateParentId = (value) => graphText(value?.parentId ?? value?.parentTemplateId ?? value?.parent_id ?? value?.parent_template_id);
const instanceTemplateId = (value) => graphText(value?.templateId ?? value?.template_id ?? value?.template?.id);
const valueInstanceId = (value) => graphText(value?.instanceId ?? value?.instance_id);
const valueFieldId = (value) => graphText(value?.fieldId ?? value?.field_id);

function normalizedFieldType(field) {
  return graphText(field?.type ?? field?.fieldType ?? field?.field_type)
    .replaceAll("_", "")
    .replaceAll(" ", "")
    .toLocaleLowerCase();
}

function stableHash(value) {
  let hash = 2166136261;
  for (const character of String(value ?? "")) {
    hash ^= character.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function stableCompare(left, right) {
  return String(left).localeCompare(String(right), "en", { numeric: true, sensitivity: "base" })
    || String(left).localeCompare(String(right));
}

function graphKey(kind, id) {
  return `${kind}:${id}`;
}

function edgeKey(type, source, target, fieldId = "") {
  return `${type}:${source}>${target}${fieldId ? `:${fieldId}` : ""}`;
}

function derivedRelationshipSource(value) {
  return graphText(value?.sourceInstanceId ?? value?.source_instance_id ?? value?.sourceId ?? value?.source_id);
}

function derivedRelationshipTarget(value) {
  return graphText(value?.targetInstanceId ?? value?.target_instance_id ?? value?.targetId ?? value?.target_id);
}

function fieldValueTargets(value) {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (value === null || value === undefined || value === "") return [];
  return [String(value)];
}

function templateDepths(templates) {
  const byId = new Map(templates.map((template) => [template.id, template]));
  const cache = new Map();
  const visit = (template, path = new Set()) => {
    if (cache.has(template.id)) return cache.get(template.id);
    if (path.has(template.id)) return 0;
    const parent = byId.get(template.parentId);
    if (!parent) {
      cache.set(template.id, 0);
      return 0;
    }
    const nextPath = new Set(path).add(template.id);
    const depth = visit(parent, nextPath) + 1;
    cache.set(template.id, depth);
    return depth;
  };
  for (const template of templates) visit(template);
  return cache;
}

function deterministicLayout(nodes, templates, instances) {
  const nodeByKey = new Map(nodes.map((node) => [node.key, node]));
  const depths = templateDepths(templates);
  const depthGroups = new Map();
  for (const template of templates) {
    const depth = depths.get(template.id) ?? 0;
    const group = depthGroups.get(depth) ?? [];
    group.push(template);
    depthGroups.set(depth, group);
  }
  const maxDepth = Math.max(0, ...depthGroups.keys());
  for (const [depth, group] of [...depthGroups].sort(([left], [right]) => left - right)) {
    group.sort((left, right) => stableCompare(left.id, right.id));
    const radius = group.length <= 1 ? 0 : Math.max(3.4, group.length * 1.15);
    const phase = (stableHash(`template-depth:${depth}`) / 0xffffffff) * TWO_PI;
    group.forEach((template, index) => {
      const angle = phase + ((index / Math.max(1, group.length)) * TWO_PI);
      const node = nodeByKey.get(graphKey(TEMPLATE, template.id));
      node.position = [
        Number((Math.cos(angle) * radius).toFixed(6)),
        Number((((maxDepth - depth) * 3.8) - (maxDepth * 1.9)).toFixed(6)),
        Number((Math.sin(angle) * radius).toFixed(6)),
      ];
      node.depth = depth;
    });
  }

  const instancesByTemplate = new Map();
  const ungoverned = [];
  for (const instance of instances) {
    if (!nodeByKey.has(graphKey(TEMPLATE, instance.templateId))) {
      ungoverned.push(instance);
      continue;
    }
    const group = instancesByTemplate.get(instance.templateId) ?? [];
    group.push(instance);
    instancesByTemplate.set(instance.templateId, group);
  }
  for (const [templateId, group] of [...instancesByTemplate].sort(([left], [right]) => stableCompare(left, right))) {
    group.sort((left, right) => stableCompare(left.id, right.id));
    const anchor = nodeByKey.get(graphKey(TEMPLATE, templateId)).position;
    const phase = (stableHash(`instances:${templateId}`) / 0xffffffff) * TWO_PI;
    group.forEach((instance, index) => {
      const tier = Math.floor(index / 10);
      const slot = index % 10;
      const slots = Math.min(10, group.length - (tier * 10));
      const angle = phase + ((slot / Math.max(1, slots)) * TWO_PI);
      const radius = 1.65 + (tier * 0.95);
      const node = nodeByKey.get(graphKey(INSTANCE, instance.id));
      node.position = [
        Number((anchor[0] + (Math.cos(angle) * radius)).toFixed(6)),
        Number((anchor[1] - 1.65 - (tier * 0.45)).toFixed(6)),
        Number((anchor[2] + (Math.sin(angle) * radius)).toFixed(6)),
      ];
      node.depth = (depths.get(templateId) ?? 0) + 1;
    });
  }
  ungoverned.sort((left, right) => stableCompare(left.id, right.id));
  ungoverned.forEach((instance, index) => {
    const angle = (index / Math.max(1, ungoverned.length)) * TWO_PI;
    const node = nodeByKey.get(graphKey(INSTANCE, instance.id));
    node.position = [
      Number((Math.cos(angle) * 4.5).toFixed(6)),
      Number((-(maxDepth + 2) * 3.8).toFixed(6)),
      Number((Math.sin(angle) * 4.5).toFixed(6)),
    ];
    node.depth = maxDepth + 2;
  });

  if (!nodes.length) return;
  const center = nodes.reduce((sum, node) => [
    sum[0] + node.position[0],
    sum[1] + node.position[1],
    sum[2] + node.position[2],
  ], [0, 0, 0]).map((axis) => axis / nodes.length);
  for (const node of nodes) {
    node.position = node.position.map((axis, index) => Number((axis - center[index]).toFixed(6)));
  }
}

/**
 * Build the canonical graph projection without touching the input workspace.
 * Display names are labels only; all node and edge identities use stable IDs.
 */
export function buildKnowledgeGraph(workspace = {}) {
  const templates = graphList(workspace.templates).map((template) => ({
    id: objectId(template),
    name: graphText(template?.name) || objectId(template),
    parentId: templateParentId(template),
    intrinsic: graphText(template?.kind).toLocaleLowerCase() === "intrinsic" || Boolean(template?.intrinsicKey ?? template?.intrinsic_key),
  })).filter((template) => template.id)
    .sort((left, right) => stableCompare(left.id, right.id));
  const templateIds = new Set(templates.map((template) => template.id));
  const instances = graphList(workspace.instances).map((instance) => ({
    id: objectId(instance),
    name: graphText(instance?.name) || objectId(instance),
    templateId: instanceTemplateId(instance),
    completed: Boolean(instance?.completed ?? instance?.completedNote ?? instance?.completed_note),
    intrinsic: Boolean(instance?.canonicalKey ?? instance?.canonical_key),
  })).filter((instance) => instance.id)
    .sort((left, right) => stableCompare(left.id, right.id));
  const instanceIds = new Set(instances.map((instance) => instance.id));
  const fields = new Map(graphList(workspace.fields).map((field) => [objectId(field), {
    id: objectId(field),
    name: graphText(field?.name) || objectId(field),
    type: normalizedFieldType(field),
  }]).filter(([id]) => id));

  const nodes = [
    ...templates.map((template) => ({
      key: graphKey(TEMPLATE, template.id),
      kind: TEMPLATE,
      id: template.id,
      name: template.name,
      parentId: template.parentId,
      intrinsic: template.intrinsic,
      position: [0, 0, 0],
      depth: 0,
      degree: 0,
    })),
    ...instances.map((instance) => ({
      key: graphKey(INSTANCE, instance.id),
      kind: INSTANCE,
      id: instance.id,
      name: instance.name,
      templateId: instance.templateId,
      completed: instance.completed,
      intrinsic: instance.intrinsic,
      position: [0, 0, 0],
      depth: 0,
      degree: 0,
    })),
  ];
  deterministicLayout(nodes, templates, instances);

  const edges = [];
  const seenEdges = new Set();
  const addEdge = (type, source, target, extra = {}) => {
    const key = edgeKey(type, source, target, extra.edgeIdentity ?? extra.fieldId);
    if (seenEdges.has(key)) return;
    seenEdges.add(key);
    const { edgeIdentity: _edgeIdentity, ...metadata } = extra;
    edges.push({ key, type, source, target, directed: true, ...metadata });
  };

  for (const template of templates) {
    if (template.parentId && templateIds.has(template.parentId)) {
      addEdge(
        "inheritance",
        graphKey(TEMPLATE, template.parentId),
        graphKey(TEMPLATE, template.id),
      );
    }
  }
  for (const instance of instances) {
    if (templateIds.has(instance.templateId)) {
      addEdge(
        "governance",
        graphKey(TEMPLATE, instance.templateId),
        graphKey(INSTANCE, instance.id),
      );
    }
  }
  for (const record of graphList(workspace.values ?? workspace.instanceValues ?? workspace.instance_values)) {
    const sourceId = valueInstanceId(record);
    const fieldId = valueFieldId(record);
    const field = fields.get(fieldId);
    if (!instanceIds.has(sourceId) || !field || !LINK_TYPES.has(field.type)) continue;
    const rawValue = record?.value ?? record?.valueJson ?? record?.value_json;
    for (const targetId of fieldValueTargets(rawValue)) {
      if (!instanceIds.has(targetId)) continue;
      addEdge(
        "link",
        graphKey(INSTANCE, sourceId),
        graphKey(INSTANCE, targetId),
        { fieldId, fieldName: field.name },
      );
    }
  }
  for (const relationship of graphList(workspace.derivedRelationships ?? workspace.derived_relationships)) {
    const sourceId = derivedRelationshipSource(relationship);
    const targetId = derivedRelationshipTarget(relationship);
    if (!instanceIds.has(sourceId) || !instanceIds.has(targetId)) continue;
    const fieldId = graphText(relationship?.fieldId ?? relationship?.field_id);
    const relationKind = graphText(relationship?.relationKind ?? relationship?.relation_kind) || "derived";
    addEdge(
      "derived",
      graphKey(INSTANCE, sourceId),
      graphKey(INSTANCE, targetId),
      {
        fieldId,
        relationKind,
        provenance: relationship?.provenance ?? null,
        edgeIdentity: fieldId || relationKind,
      },
    );
  }

  edges.sort((left, right) => stableCompare(left.key, right.key));
  const nodeByKey = new Map(nodes.map((node) => [node.key, node]));
  for (const edge of edges) {
    const source = nodeByKey.get(edge.source);
    const target = nodeByKey.get(edge.target);
    if (source) source.degree += 1;
    if (target && target !== source) target.degree += 1;
  }
  const orderedNodes = nodes.sort((left, right) => stableCompare(left.key, right.key));
  return {
    nodes: orderedNodes,
    edges,
    counts: {
      templates: templates.length,
      instances: instances.length,
      inheritanceEdges: edges.filter((edge) => edge.type === "inheritance").length,
      governanceEdges: edges.filter((edge) => edge.type === "governance").length,
      linkEdges: edges.filter((edge) => edge.type === "link").length,
      derivedEdges: edges.filter((edge) => edge.type === "derived").length,
    },
  };
}

export const GRAPH_SIMULATION_DEFAULTS = Object.freeze({
  fixedStep: 1 / 60,
  springStrength: 18,
  repulsionStrength: 48,
  centeringStrength: 0.035,
  damping: 0.82,
  cooling: 1,
  minimumTemperature: 0,
  maximumVelocity: 7.5,
  maximumRepulsionForce: 42,
  repulsionCellSize: 5.5,
});

const EDGE_SPRINGS = Object.freeze({
  inheritance: Object.freeze({ length: 1.15, strength: 1 }),
  governance: Object.freeze({ length: 0.85, strength: 1 }),
  link: Object.freeze({ length: 1, strength: 1 }),
  derived: Object.freeze({ length: 0.9, strength: 1 }),
});

function deterministicUnitVector(key) {
  const first = (stableHash(`${key}:x`) / 0xffffffff) - 0.5;
  const second = (stableHash(`${key}:y`) / 0xffffffff) - 0.5;
  const third = (stableHash(`${key}:z`) / 0xffffffff) - 0.5;
  return normalizeVector([first, second, third]);
}

function simulationVelocity(state, key) {
  const existing = state.velocities.get(key);
  if (existing) return existing;
  const velocity = [0, 0, 0];
  state.velocities.set(key, velocity);
  return velocity;
}

function maximumSimulationSpeed(graph, state) {
  return graph.nodes.reduce((maximum, node) => Math.max(maximum, Math.hypot(...simulationVelocity(state, node.key))), 0);
}

/**
 * Advance one deterministic, bounded force-simulation step. The graph's node
 * positions and the supplied simulation state are intentionally mutated; the
 * canonical workspace and buildKnowledgeGraph inputs remain untouched.
 */
export function stepKnowledgeGraphSimulation(graph, simulationState = {}, options = {}) {
  const settings = { ...GRAPH_SIMULATION_DEFAULTS, ...options };
  const state = simulationState;
  if (!(state.velocities instanceof Map)) state.velocities = new Map();
  if (!Number.isFinite(state.temperature)) state.temperature = 1;
  if (!Number.isFinite(state.tick)) state.tick = 0;
  const nodes = Array.isArray(graph?.nodes) ? graph.nodes : [];
  const edges = Array.isArray(graph?.edges) ? graph.edges : [];
  const fixedNodeKeys = options.fixedNodeKeys instanceof Set
    ? options.fixedNodeKeys
    : new Set(Array.isArray(options.fixedNodeKeys) ? options.fixedNodeKeys : []);
  if (!nodes.length) {
    state.temperature = 0;
    return { moved: false, temperature: 0, maximumSpeed: 0 };
  }
  const temperature = Math.max(0, Math.min(1.5, state.temperature));
  const priorMaximumSpeed = maximumSimulationSpeed(graph, state);
  if (temperature <= settings.minimumTemperature && priorMaximumSpeed < 0.0005) {
    state.temperature = 0;
    return { moved: false, temperature: 0, maximumSpeed: priorMaximumSpeed };
  }

  const forces = nodes.map(() => [0, 0, 0]);
  const nodeIndex = new Map(nodes.map((node, index) => [node.key, index]));
  const addForce = (index, x, y, z) => {
    forces[index][0] += x;
    forces[index][1] += y;
    forces[index][2] += z;
  };

  // Short, high-strength springs let connectivity determine the shape. They
  // attract stretched endpoints but never push already-close endpoints apart.
  for (const edge of edges) {
    const sourceIndex = nodeIndex.get(edge.source);
    const targetIndex = nodeIndex.get(edge.target);
    if (sourceIndex === undefined || targetIndex === undefined || sourceIndex === targetIndex) continue;
    const source = nodes[sourceIndex].position;
    const target = nodes[targetIndex].position;
    let delta = target.map((axis, index) => axis - source[index]);
    let distance = Math.hypot(...delta);
    if (distance < 0.0001) {
      delta = deterministicUnitVector(edge.key);
      distance = 0.0001;
    } else {
      delta = delta.map((axis) => axis / distance);
    }
    const spring = EDGE_SPRINGS[edge.type] ?? EDGE_SPRINGS.link;
    const magnitude = Math.max(0, distance - spring.length) * settings.springStrength * spring.strength * temperature;
    const force = delta.map((axis) => axis * magnitude);
    addForce(sourceIndex, force[0], force[1], force[2]);
    addForce(targetIndex, -force[0], -force[1], -force[2]);
  }

  // Every node repels every other node. Exact pairwise repulsion is deliberately
  // quadratic: it preserves global force behaviour and remains practical for
  // the workspace-scale interactive graphs this view targets. Capping the
  // singularity prevents coincident nodes from destabilizing a frame.
  for (let sourceIndex = 0; sourceIndex < nodes.length; sourceIndex += 1) {
    for (let targetIndex = sourceIndex + 1; targetIndex < nodes.length; targetIndex += 1) {
      const source = nodes[sourceIndex].position;
      const target = nodes[targetIndex].position;
      let delta = source.map((axis, index) => axis - target[index]);
      let distanceSquared = delta.reduce((total, axis) => total + (axis * axis), 0);
      if (distanceSquared < 0.0001) {
        delta = deterministicUnitVector(`${nodes[sourceIndex].key}:${nodes[targetIndex].key}`);
        distanceSquared = 0.0001;
      } else {
        const distance = Math.sqrt(distanceSquared);
        delta = delta.map((axis) => axis / distance);
      }
      const magnitude = Math.min(
        Math.max(0, Number(settings.maximumRepulsionForce) || 0),
        (settings.repulsionStrength * temperature) / (distanceSquared + 0.18),
      );
      const force = delta.map((axis) => axis * magnitude);
      addForce(sourceIndex, force[0], force[1], force[2]);
      addForce(targetIndex, -force[0], -force[1], -force[2]);
    }
  }

  const step = Math.max(1 / 240, Math.min(1 / 20, Number(options.dt) || settings.fixedStep));
  const damping = Math.pow(Math.max(0, Math.min(0.9999, settings.damping)), step * 60);
  const velocityLimit = Math.max(0.1, settings.maximumVelocity);
  let maximumSpeed = 0;
  let moved = false;
  nodes.forEach((node, index) => {
    const velocity = simulationVelocity(state, node.key);
    if (fixedNodeKeys.has(node.key)) {
      velocity.fill(0);
      return;
    }
    for (let axis = 0; axis < 3; axis += 1) {
      const centering = -node.position[axis] * settings.centeringStrength * temperature;
      velocity[axis] = (velocity[axis] + ((forces[index][axis] + centering) * step)) * damping;
    }
    const speed = Math.hypot(...velocity);
    if (speed > velocityLimit) {
      const scale = velocityLimit / speed;
      for (let axis = 0; axis < 3; axis += 1) velocity[axis] *= scale;
    }
    const boundedSpeed = Math.hypot(...velocity);
    maximumSpeed = Math.max(maximumSpeed, boundedSpeed);
    if (boundedSpeed > 0.00001) {
      for (let axis = 0; axis < 3; axis += 1) node.position[axis] += velocity[axis] * step;
      moved = true;
    }
  });
  state.temperature = temperature <= settings.minimumTemperature
    ? 0
    : temperature * Math.pow(Math.max(0, Math.min(1, settings.cooling)), step * 60);
  state.tick += 1;
  return { moved, temperature: state.temperature, maximumSpeed };
}

function identityMatrix() {
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

function perspectiveMatrix(fieldOfView, aspect, near, far) {
  const result = new Float32Array(16);
  const scale = 1 / Math.tan(fieldOfView / 2);
  result[0] = scale / aspect;
  result[5] = scale;
  result[10] = (far + near) / (near - far);
  result[11] = -1;
  result[14] = (2 * far * near) / (near - far);
  return result;
}

function normalizeVector(vector) {
  const length = Math.hypot(...vector) || 1;
  return vector.map((component) => component / length);
}

function cross(left, right) {
  return [
    (left[1] * right[2]) - (left[2] * right[1]),
    (left[2] * right[0]) - (left[0] * right[2]),
    (left[0] * right[1]) - (left[1] * right[0]),
  ];
}

function lookAtMatrix(eye, target, up = [0, 1, 0]) {
  const z = normalizeVector(eye.map((axis, index) => axis - target[index]));
  const x = normalizeVector(cross(up, z));
  const y = cross(z, x);
  const result = identityMatrix();
  result[0] = x[0]; result[1] = y[0]; result[2] = z[0];
  result[4] = x[1]; result[5] = y[1]; result[6] = z[1];
  result[8] = x[2]; result[9] = y[2]; result[10] = z[2];
  result[12] = -((x[0] * eye[0]) + (x[1] * eye[1]) + (x[2] * eye[2]));
  result[13] = -((y[0] * eye[0]) + (y[1] * eye[1]) + (y[2] * eye[2]));
  result[14] = -((z[0] * eye[0]) + (z[1] * eye[1]) + (z[2] * eye[2]));
  return result;
}

function multiplyMatrices(left, right) {
  const result = new Float32Array(16);
  for (let column = 0; column < 4; column += 1) {
    for (let row = 0; row < 4; row += 1) {
      let value = 0;
      for (let index = 0; index < 4; index += 1) value += left[(index * 4) + row] * right[(column * 4) + index];
      result[(column * 4) + row] = value;
    }
  }
  return result;
}

function transformPoint(matrix, position) {
  const [x, y, z] = position;
  return [
    (matrix[0] * x) + (matrix[4] * y) + (matrix[8] * z) + matrix[12],
    (matrix[1] * x) + (matrix[5] * y) + (matrix[9] * z) + matrix[13],
    (matrix[2] * x) + (matrix[6] * y) + (matrix[10] * z) + matrix[14],
    (matrix[3] * x) + (matrix[7] * y) + (matrix[11] * z) + matrix[15],
  ];
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader) || "WebGL shader compilation failed.";
    gl.deleteShader(shader);
    throw new Error(message);
  }
  return shader;
}

function createProgram(gl, vertexSource, fragmentSource) {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const message = gl.getProgramInfoLog(program) || "WebGL program linking failed.";
    gl.deleteProgram(program);
    throw new Error(message);
  }
  return program;
}

const NODE_VERTEX_SHADER = `#version 300 es
precision highp float;
layout(location = 0) in vec3 a_position;
layout(location = 1) in vec4 a_color;
uniform mat4 u_mvp;
uniform float u_point_size;
out vec4 v_color;
void main() {
  gl_Position = u_mvp * vec4(a_position, 1.0);
  gl_PointSize = u_point_size;
  v_color = a_color;
}`;

const NODE_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec4 v_color;
out vec4 out_color;
void main() {
  vec2 offset = (gl_PointCoord * 2.0) - 1.0;
  float radius = dot(offset, offset);
  if (radius > 1.0) discard;
  float edge = 1.0 - smoothstep(0.72, 1.0, radius);
  out_color = vec4(v_color.rgb, v_color.a * edge);
}`;

const EDGE_VERTEX_SHADER = `#version 300 es
precision highp float;
layout(location = 0) in vec3 a_position;
layout(location = 1) in vec4 a_color;
uniform mat4 u_mvp;
out vec4 v_color;
void main() {
  gl_Position = u_mvp * vec4(a_position, 1.0);
  v_color = a_color;
}`;

const EDGE_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec4 v_color;
out vec4 out_color;
void main() { out_color = v_color; }`;

function colorBytes(color) {
  return color.map((component, index) => index < 3
    ? Math.max(0, Math.min(255, Math.round(component * 255)))
    : Math.max(0, Math.min(255, Math.round(component * 255))));
}

const DEFAULT_COLORS = Object.freeze({
  background: [0.035, 0.039, 0.05, 1],
  template: [0.35, 0.68, 1, 1],
  instance: [0.72, 0.76, 0.84, 0.95],
  selected: [1, 0.72, 0.2, 1],
  inheritance: [0.35, 0.68, 1, 0.5],
  governance: [0.48, 0.52, 0.62, 0.32],
  link: [0.45, 0.92, 0.7, 0.58],
  derived: [0.74, 0.5, 0.96, 0.62],
});

function mergeGraphColors(current, updates = {}) {
  const merged = {};
  for (const key of Object.keys(DEFAULT_COLORS)) {
    const fallback = current?.[key] ?? DEFAULT_COLORS[key];
    const candidate = updates?.[key];
    const valid = Array.isArray(candidate) && candidate.length === 4 && candidate.every(Number.isFinite);
    merged[key] = (valid ? candidate : fallback).map((component) => Math.max(0, Math.min(1, component)));
  }
  return merged;
}

function animationApi() {
  const request = globalThis.requestAnimationFrame?.bind(globalThis)
    ?? ((callback) => globalThis.setTimeout(() => callback(performance.now()), 16));
  const cancel = globalThis.cancelAnimationFrame?.bind(globalThis) ?? globalThis.clearTimeout.bind(globalThis);
  return { request, cancel };
}

class WebGLKnowledgeGraph {
  constructor(canvas, workspace, options = {}) {
    this.canvas = canvas;
    this.options = options;
    this.graph = buildKnowledgeGraph(workspace);
    this.nodeByKey = new Map(this.graph.nodes.map((node) => [node.key, node]));
    this.colors = mergeGraphColors(DEFAULT_COLORS, options.colors);
    this.camera = { yaw: 0.72, pitch: 0.38, distance: 22, target: [0, 0, 0] };
    this.cameraFocus = null;
    this.selectedKey = null;
    this.hoveredKey = null;
    this.running = false;
    this.destroyed = false;
    this.frame = 0;
    this.pointer = null;
    this.draggedKey = null;
    this.moved = false;
    this.labelLayer = null;
    this.labelElements = new Map();
    this.lastMvp = identityMatrix();
    this.animation = animationApi();
    this.simulationOptions = { ...GRAPH_SIMULATION_DEFAULTS, ...(options.simulation ?? {}) };
    this.simulation = { velocities: new Map(), temperature: 1, tick: 0 };
    this.physicsAccumulator = 0;
    this.lastPhysicsTime = null;
    this.gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: true,
      depth: true,
      desynchronized: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    });
    if (!this.gl) throw new Error("WebGL2 is unavailable. Update the graphics driver or enable hardware acceleration.");
    this.initializeGraphics();
    this.installInteraction();
    this.initializeLabels();
    this.resize();
    this.resetCamera({ render: false });
    if (options.startPaused) {
      this.renderOnce();
      this.options.onRunningChange?.(false);
    } else this.resume();
  }

  initializeGraphics() {
    const gl = this.gl;
    this.nodeProgram = createProgram(gl, NODE_VERTEX_SHADER, NODE_FRAGMENT_SHADER);
    this.edgeProgram = createProgram(gl, EDGE_VERTEX_SHADER, EDGE_FRAGMENT_SHADER);
    this.nodeMvp = gl.getUniformLocation(this.nodeProgram, "u_mvp");
    this.edgeMvp = gl.getUniformLocation(this.edgeProgram, "u_mvp");
    this.nodePointSize = gl.getUniformLocation(this.nodeProgram, "u_point_size");
    this.nodeVao = gl.createVertexArray();
    this.nodePositionBuffer = gl.createBuffer();
    this.nodeColorBuffer = gl.createBuffer();
    this.edgeVao = gl.createVertexArray();
    this.edgePositionBuffer = gl.createBuffer();
    this.edgeColorBuffer = gl.createBuffer();
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this.uploadGraph();
  }

  initializeLabels() {
    this.destroyLabels();
    const documentObject = this.canvas.ownerDocument ?? globalThis.document;
    const parent = this.canvas.parentElement;
    if (!parent || typeof documentObject?.createElement !== "function") return;
    const layer = documentObject.createElement("div");
    layer.className = "knowledge-graph-labels";
    layer.setAttribute?.("aria-hidden", "true");
    Object.assign(layer.style, {
      position: "absolute",
      inset: "0",
      zIndex: "0",
      overflow: "hidden",
      pointerEvents: "none",
      contain: "layout style paint",
    });
    for (const node of this.graph.nodes) {
      const label = documentObject.createElement("span");
      label.className = `knowledge-graph-label knowledge-graph-label-${node.kind}`;
      label.textContent = node.name;
      label.title = node.name;
      label.setAttribute?.("data-graph-node-label", node.key);
      Object.assign(label.style, {
        position: "absolute",
        left: "0",
        top: "0",
        display: "none",
        maxWidth: "190px",
        overflow: "hidden",
        padding: "2px 5px",
        border: "1px solid color-mix(in srgb, var(--line, #667085) 52%, transparent)",
        borderRadius: "4px",
        background: "color-mix(in srgb, var(--bg, #11151d) 78%, transparent)",
        boxShadow: "0 1px 4px rgba(0, 0, 0, .42)",
        color: "var(--text, #f3f4f6)",
        fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
        fontSize: "12px",
        fontWeight: node.kind === TEMPLATE ? "650" : "500",
        lineHeight: "1.25",
        textOverflow: "ellipsis",
        textShadow: "0 1px 2px rgba(0, 0, 0, .8)",
        whiteSpace: "nowrap",
        willChange: "transform",
      });
      layer.appendChild(label);
      this.labelElements.set(node.key, label);
    }
    if (this.canvas.nextSibling && typeof parent.insertBefore === "function") parent.insertBefore(layer, this.canvas.nextSibling);
    else parent.appendChild(layer);
    this.labelLayer = layer;
  }

  updateLabels(mvp = this.lastMvp) {
    if (!this.labelLayer) return;
    const rect = this.canvas.getBoundingClientRect();
    for (const node of this.graph.nodes) {
      const label = this.labelElements.get(node.key);
      if (!label) continue;
      const clip = transformPoint(mvp, node.position);
      const x = clip[0] / clip[3];
      const y = clip[1] / clip[3];
      const z = clip[2] / clip[3];
      const visible = clip[3] > 0 && Math.abs(x) <= 1.08 && Math.abs(y) <= 1.08 && z >= -1 && z <= 1;
      if (!visible) {
        label.style.display = "none";
        continue;
      }
      const screenX = ((x + 1) * 0.5 * rect.width) + 10;
      const screenY = (1 - ((y + 1) * 0.5)) * rect.height;
      label.style.display = "block";
      label.style.opacity = node.key === this.selectedKey || node.key === this.hoveredKey ? "1" : "0.9";
      label.style.transform = `translate3d(${screenX.toFixed(2)}px, calc(${screenY.toFixed(2)}px - 50%), 0)`;
    }
  }

  destroyLabels() {
    this.labelLayer?.remove?.();
    if (this.labelLayer?.parentElement && typeof this.labelLayer.parentElement.removeChild === "function") {
      this.labelLayer.parentElement.removeChild(this.labelLayer);
    }
    this.labelLayer = null;
    this.labelElements?.clear?.();
  }

  uploadGraph() {
    const gl = this.gl;
    this.dynamicNodePositions = new Float32Array(this.graph.nodes.length * 3);
    this.graph.nodes.forEach((node, index) => this.dynamicNodePositions.set(node.position, index * 3));
    const nodeColors = new Uint8Array(this.graph.nodes.flatMap((node) => colorBytes(this.nodeDisplayColor(node))));
    gl.bindVertexArray(this.nodeVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.nodePositionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.dynamicNodePositions, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.nodeColorBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, nodeColors, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 0, 0);

    this.dynamicEdgePositions = new Float32Array(this.graph.edges.length * 6);
    const colors = [];
    let edgeOffset = 0;
    for (const edge of this.graph.edges) {
      const source = this.nodeByKey.get(edge.source);
      const target = this.nodeByKey.get(edge.target);
      if (!source || !target) continue;
      this.dynamicEdgePositions.set(source.position, edgeOffset);
      this.dynamicEdgePositions.set(target.position, edgeOffset + 3);
      edgeOffset += 6;
      const color = colorBytes(this.colors[edge.type] ?? this.colors.governance);
      colors.push(...color, ...color);
    }
    this.edgeVertexCount = edgeOffset / 3;
    if (edgeOffset !== this.dynamicEdgePositions.length) this.dynamicEdgePositions = this.dynamicEdgePositions.slice(0, edgeOffset);
    gl.bindVertexArray(this.edgeVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.edgePositionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.dynamicEdgePositions, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.edgeColorBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(colors), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.bindVertexArray(null);
  }

  updateDynamicGeometry() {
    const gl = this.gl;
    this.graph.nodes.forEach((node, index) => this.dynamicNodePositions.set(node.position, index * 3));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.nodePositionBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.dynamicNodePositions);
    let edgeOffset = 0;
    for (const edge of this.graph.edges) {
      const source = this.nodeByKey.get(edge.source);
      const target = this.nodeByKey.get(edge.target);
      if (!source || !target) continue;
      this.dynamicEdgePositions.set(source.position, edgeOffset);
      this.dynamicEdgePositions.set(target.position, edgeOffset + 3);
      edgeOffset += 6;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.edgePositionBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.dynamicEdgePositions);
  }

  updateNodeColors() {
    const colors = new Uint8Array(this.graph.nodes.flatMap((node) => colorBytes(this.nodeDisplayColor(node))));
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.nodeColorBuffer);
    this.gl.bufferSubData(this.gl.ARRAY_BUFFER, 0, colors);
  }

  nodeDisplayColor(node) {
    if (node.key === this.selectedKey) return this.colors.selected;
    if (node.key !== this.hoveredKey) return this.colors[node.kind];
    return this.colors.selected.map((value, index) => index < 3 ? (value + this.colors[node.kind][index]) / 2 : value);
  }

  setColors(colors = {}) {
    this.colors = mergeGraphColors(this.colors, colors);
    this.uploadGraph();
    if (!this.running) this.renderOnce();
    return { ...this.colors };
  }

  cameraEye() {
    const { yaw, pitch, distance, target } = this.camera;
    const horizontal = Math.cos(pitch) * distance;
    return [
      target[0] + (Math.sin(yaw) * horizontal),
      target[1] + (Math.sin(pitch) * distance),
      target[2] + (Math.cos(yaw) * horizontal),
    ];
  }

  projectionView() {
    const aspect = Math.max(0.001, this.canvas.width / Math.max(1, this.canvas.height));
    const projection = perspectiveMatrix(Math.PI / 4, aspect, 0.05, 2000);
    const view = lookAtMatrix(this.cameraEye(), this.camera.target);
    return multiplyMatrices(projection, view);
  }

  advanceSimulation(timestamp) {
    const now = Number.isFinite(timestamp)
      ? timestamp
      : (globalThis.performance?.now?.() ?? Date.now());
    if (this.lastPhysicsTime === null) {
      this.lastPhysicsTime = now;
      return false;
    }
    const elapsed = Math.max(0, Math.min(0.05, (now - this.lastPhysicsTime) / 1000));
    this.lastPhysicsTime = now;
    this.physicsAccumulator += elapsed;
    const fixedStep = Math.max(
      1 / 240,
      Math.min(1 / 20, Number(this.simulationOptions.fixedStep) || GRAPH_SIMULATION_DEFAULTS.fixedStep),
    );
    let moved = false;
    let substeps = 0;
    const fixedNodeKeys = new Set(this.simulationOptions.fixedNodeKeys ?? []);
    if (this.draggedKey) fixedNodeKeys.add(this.draggedKey);
    while (this.physicsAccumulator >= fixedStep && substeps < 4) {
      const result = stepKnowledgeGraphSimulation(this.graph, this.simulation, {
        ...this.simulationOptions,
        dt: fixedStep,
        fixedNodeKeys,
      });
      moved ||= result.moved;
      this.physicsAccumulator -= fixedStep;
      substeps += 1;
    }
    if (substeps === 4) this.physicsAccumulator = Math.min(this.physicsAccumulator, fixedStep);
    if (moved) this.updateDynamicGeometry();
    return moved;
  }

  advanceCameraFocus(timestamp) {
    const focus = this.cameraFocus;
    if (!focus) return false;
    const node = this.nodeByKey.get(focus.key);
    if (!node) {
      this.cameraFocus = null;
      return false;
    }
    const now = Number.isFinite(timestamp)
      ? timestamp
      : (globalThis.performance?.now?.() ?? Date.now());
    if (focus.startedAt === null) focus.startedAt = now;
    const progress = focus.duration <= 0
      ? 1
      : Math.max(0, Math.min(1, (now - focus.startedAt) / focus.duration));
    const eased = 1 - ((1 - progress) ** 3);
    this.camera.target = focus.startTarget.map((value, axis) => value + ((node.position[axis] - value) * eased));
    this.camera.distance = focus.startDistance + ((focus.endDistance - focus.startDistance) * eased);
    return true;
  }

  render = (timestamp) => {
    if (!this.running || this.destroyed) return;
    this.resize();
    this.advanceSimulation(timestamp);
    this.advanceCameraFocus(timestamp);
    const gl = this.gl;
    const background = this.colors.background;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(background[0], background[1], background[2], background[3]);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.lastMvp = this.projectionView();

    gl.useProgram(this.edgeProgram);
    gl.uniformMatrix4fv(this.edgeMvp, false, this.lastMvp);
    gl.bindVertexArray(this.edgeVao);
    gl.drawArrays(gl.LINES, 0, this.edgeVertexCount);

    gl.useProgram(this.nodeProgram);
    gl.uniformMatrix4fv(this.nodeMvp, false, this.lastMvp);
    gl.uniform1f(this.nodePointSize, Math.max(9, Math.min(24, 15 * this.pixelRatio())));
    gl.bindVertexArray(this.nodeVao);
    gl.drawArrays(gl.POINTS, 0, this.graph.nodes.length);
    gl.bindVertexArray(null);
    this.updateLabels(this.lastMvp);
    this.frame = this.animation.request(this.render);
  };

  pixelRatio() {
    return Math.max(1, Math.min(2.5, Number(globalThis.devicePixelRatio) || 1));
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const ratio = this.pixelRatio();
    const width = Math.max(1, Math.round(rect.width * ratio));
    const height = Math.max(1, Math.round(rect.height * ratio));
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
  }

  pause({ notify = true } = {}) {
    if (!this.running) return;
    this.running = false;
    if (this.frame) this.animation.cancel(this.frame);
    this.frame = 0;
    this.lastPhysicsTime = null;
    if (notify) this.options.onRunningChange?.(false);
  }

  resume() {
    if (this.running || this.destroyed) return;
    this.running = true;
    this.lastPhysicsTime = null;
    this.frame = this.animation.request(this.render);
    this.options.onRunningChange?.(true);
  }

  reheat(temperature = 1) {
    this.simulation.temperature = Math.max(this.simulation.temperature, Math.max(0, Math.min(1.5, Number(temperature) || 0)));
    this.lastPhysicsTime = null;
    this.physicsAccumulator = 0;
    return this.simulation.temperature;
  }

  resetCamera({ render = true } = {}) {
    const radius = this.graph.nodes.reduce((largest, node) => Math.max(largest, Math.hypot(...node.position)), 1);
    this.cameraFocus = null;
    this.camera = { yaw: 0.72, pitch: 0.38, distance: Math.max(10, radius * 2.55), target: [0, 0, 0] };
    if (render && !this.running) this.renderOnce();
  }

  renderOnce() {
    if (this.destroyed || this.running) return;
    this.running = true;
    this.render(globalThis.performance?.now?.() ?? Date.now());
    this.pause({ notify: false });
  }

  setWorkspace(workspace) {
    this.graph = buildKnowledgeGraph(workspace);
    this.nodeByKey = new Map(this.graph.nodes.map((node) => [node.key, node]));
    this.draggedKey = null;
    this.simulation = { velocities: new Map(), temperature: 1, tick: 0 };
    this.physicsAccumulator = 0;
    this.lastPhysicsTime = null;
    if (!this.nodeByKey.has(this.selectedKey)) this.selectedKey = null;
    if (!this.nodeByKey.has(this.cameraFocus?.key)) this.cameraFocus = null;
    this.uploadGraph();
    this.initializeLabels();
    if (!this.running) this.renderOnce();
    return this.graph;
  }

  node(kind, id) {
    return this.nodeByKey.get(graphKey(kind, id)) ?? null;
  }

  search(query, { kinds = [TEMPLATE, INSTANCE], limit = 50 } = {}) {
    const needle = String(query ?? "").trim().toLocaleLowerCase();
    if (!needle) return [];
    const allowed = new Set(kinds);
    const rank = (node) => {
      const name = node.name.toLocaleLowerCase();
      if (name === needle) return 0;
      if (name.startsWith(needle)) return 1;
      if (name.includes(needle)) return 2;
      return 99;
    };
    const results = this.graph.nodes.filter((node) => allowed.has(node.kind) && rank(node) < 99)
      .sort((left, right) => rank(left) - rank(right) || stableCompare(left.name, right.name) || stableCompare(left.key, right.key))
      .slice(0, Math.max(0, limit));
    this.options.onSearchResults?.(results, String(query ?? ""));
    return results;
  }

  focusNode(kind, id, { select = true, duration = 420 } = {}) {
    const node = this.node(kind, id);
    if (!node) return false;
    const animatedDuration = this.running ? Math.max(0, Number(duration) || 0) : 0;
    this.cameraFocus = {
      key: node.key,
      startTarget: [...this.camera.target],
      startDistance: this.camera.distance,
      endDistance: Math.min(this.camera.distance, 12),
      startedAt: null,
      duration: animatedDuration,
    };
    if (select && this.selectedKey !== node.key) this.selectNode(node);
    if (!this.running) this.renderOnce();
    return true;
  }

  selectNode(nodeOrKey, { notify = true } = {}) {
    const node = typeof nodeOrKey === "string" ? this.nodeByKey.get(nodeOrKey) : nodeOrKey;
    if (!node || (this.cameraFocus && this.cameraFocus.key !== node.key)) this.cameraFocus = null;
    this.selectedKey = node?.key ?? null;
    this.updateNodeColors();
    if (notify) this.options.onSelect?.(node ?? null);
    if (!this.running) this.renderOnce();
    return node ?? null;
  }

  navigateSelection() {
    const node = this.nodeByKey.get(this.selectedKey);
    if (node) this.options.onNavigate?.(node);
    return node ?? null;
  }

  hitTest(clientX, clientY, radius = 18) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const mvp = this.projectionView();
    let closest = null;
    let closestDistance = radius;
    let closestDepth = Infinity;
    for (const node of this.graph.nodes) {
      const clip = transformPoint(mvp, node.position);
      if (clip[3] <= 0) continue;
      const x = rect.left + (((clip[0] / clip[3]) + 1) * 0.5 * rect.width);
      const y = rect.top + ((1 - ((clip[1] / clip[3]) + 1) * 0.5) * rect.height);
      const distance = Math.hypot(clientX - x, clientY - y);
      const depth = clip[2] / clip[3];
      if (distance <= closestDistance && (distance < closestDistance || depth < closestDepth)) {
        closest = node;
        closestDistance = distance;
        closestDepth = depth;
      }
    }
    return closest;
  }

  dragNodeByScreenDelta(nodeKey, deltaX, deltaY) {
    const node = this.nodeByKey.get(nodeKey);
    const rect = this.canvas.getBoundingClientRect();
    if (!node || !rect.height || (!deltaX && !deltaY)) return false;
    const eye = this.cameraEye();
    const cameraZ = normalizeVector(eye.map((axis, index) => axis - this.camera.target[index]));
    const right = normalizeVector(cross([0, 1, 0], cameraZ));
    const up = normalizeVector(cross(cameraZ, right));
    const forward = cameraZ.map((axis) => -axis);
    const depth = Math.max(0.1, node.position.reduce(
      (total, axis, index) => total + ((axis - eye[index]) * forward[index]),
      0,
    ));
    const worldPerPixel = (2 * depth * Math.tan(Math.PI / 8)) / rect.height;
    for (let axis = 0; axis < 3; axis += 1) {
      node.position[axis] += ((right[axis] * deltaX) - (up[axis] * deltaY)) * worldPerPixel;
    }
    simulationVelocity(this.simulation, node.key).fill(0);
    this.simulation.temperature = Math.max(this.simulation.temperature, 1.25);
    this.updateDynamicGeometry();
    return true;
  }

  installInteraction() {
    const canvas = this.canvas;
    if (!canvas.hasAttribute?.("tabindex")) canvas.setAttribute?.("tabindex", "0");
    canvas.setAttribute?.("role", "application");
    canvas.setAttribute?.("aria-label", this.options.ariaLabel ?? "Interactive three-dimensional knowledge graph");
    if (canvas.style) canvas.style.touchAction = "none";
    this.handlers = {
      pointerdown: (event) => {
        const button = Number.isInteger(event.button) ? event.button : 0;
        const pan = button === 1 || button === 2 || event.shiftKey;
        const draggedNode = button === 0 && !pan ? this.hitTest(event.clientX, event.clientY) : null;
        if (pan) this.cameraFocus = null;
        this.pointer = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          button,
          pan,
          draggedKey: draggedNode?.key ?? null,
        };
        this.draggedKey = draggedNode?.key ?? null;
        this.moved = false;
        if (draggedNode) {
          this.selectNode(draggedNode);
          this.reheat(1.25);
        }
        canvas.setPointerCapture?.(event.pointerId);
        event.preventDefault();
      },
      pointermove: (event) => {
        if (!this.pointer || this.pointer.id !== event.pointerId) {
          const hovered = this.hitTest(event.clientX, event.clientY);
          const key = hovered?.key ?? null;
          if (key !== this.hoveredKey) {
            this.hoveredKey = key;
            this.updateNodeColors();
            this.options.onHover?.(hovered ?? null);
            if (!this.running) this.renderOnce();
          }
          return;
        }
        const dx = event.clientX - this.pointer.x;
        const dy = event.clientY - this.pointer.y;
        if (Math.hypot(dx, dy) > 2) this.moved = true;
        this.pointer.x = event.clientX;
        this.pointer.y = event.clientY;
        if (this.pointer.draggedKey) {
          this.dragNodeByScreenDelta(this.pointer.draggedKey, dx, dy);
        } else if (this.pointer.pan) {
          const scale = this.camera.distance * 0.0017;
          const right = [Math.cos(this.camera.yaw), 0, -Math.sin(this.camera.yaw)];
          const up = [0, 1, 0];
          this.camera.target = this.camera.target.map((value, index) => value - (right[index] * dx * scale) + (up[index] * dy * scale));
        } else {
          this.camera.yaw -= dx * 0.006;
          this.camera.pitch = Math.max(-1.45, Math.min(1.45, this.camera.pitch + (dy * 0.006)));
        }
        if (!this.running) this.renderOnce();
        event.preventDefault();
      },
      pointerup: (event) => {
        if (!this.pointer || this.pointer.id !== event.pointerId) return;
        const releasedDraggedNode = Boolean(this.pointer.draggedKey);
        const clickedNode = !this.moved && this.pointer.button === 0
          ? (releasedDraggedNode ? this.nodeByKey.get(this.pointer.draggedKey) : this.hitTest(event.clientX, event.clientY))
          : null;
        if (clickedNode) this.focusNode(clickedNode.kind, clickedNode.id);
        else if (!this.moved && this.pointer.button === 0) {
          this.cameraFocus = null;
          this.selectNode(null);
        }
        canvas.releasePointerCapture?.(event.pointerId);
        this.pointer = null;
        this.draggedKey = null;
        if (releasedDraggedNode) this.reheat(1.25);
      },
      pointercancel: () => {
        const releasedDraggedNode = Boolean(this.draggedKey);
        this.pointer = null;
        this.draggedKey = null;
        if (releasedDraggedNode) this.reheat(1.25);
      },
      wheel: (event) => {
        const distance = Math.max(2.5, Math.min(500, this.camera.distance * Math.exp(event.deltaY * 0.0012)));
        this.camera.distance = distance;
        if (this.cameraFocus) {
          this.cameraFocus.startDistance = distance;
          this.cameraFocus.endDistance = distance;
        }
        if (!this.running) this.renderOnce();
        event.preventDefault();
      },
      dblclick: (event) => {
        const node = this.hitTest(event.clientX, event.clientY);
        if (node) {
          this.focusNode(node.kind, node.id);
          this.options.onNavigate?.(node);
        }
      },
      keydown: (event) => {
        if (event.key === "Enter") { this.navigateSelection(); event.preventDefault(); }
        else if (event.key === "Escape") { this.selectNode(null); event.preventDefault(); }
        else if (event.key === " " || event.key.toLocaleLowerCase() === "p") { this.running ? this.pause() : this.resume(); event.preventDefault(); }
        else if (event.key === "0" || event.key.toLocaleLowerCase() === "r") { this.resetCamera(); event.preventDefault(); }
        else if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
          const direction = event.key === "ArrowLeft" ? [-1, 0] : event.key === "ArrowRight" ? [1, 0] : event.key === "ArrowUp" ? [0, -1] : [0, 1];
          this.camera.yaw += direction[0] * 0.08;
          this.camera.pitch = Math.max(-1.45, Math.min(1.45, this.camera.pitch + (direction[1] * 0.08)));
          if (!this.running) this.renderOnce();
          event.preventDefault();
        }
      },
      contextmenu: (event) => event.preventDefault(),
    };
    for (const [name, handler] of Object.entries(this.handlers)) canvas.addEventListener(name, handler, name === "wheel" ? { passive: false } : undefined);
    this.resizeObserver = typeof ResizeObserver === "function" ? new ResizeObserver(() => this.resize()) : null;
    this.resizeObserver?.observe(canvas);
  }

  destroy() {
    if (this.destroyed) return;
    this.pause();
    this.destroyed = true;
    this.resizeObserver?.disconnect();
    for (const [name, handler] of Object.entries(this.handlers ?? {})) this.canvas.removeEventListener(name, handler);
    const gl = this.gl;
    for (const buffer of [this.nodePositionBuffer, this.nodeColorBuffer, this.edgePositionBuffer, this.edgeColorBuffer]) if (buffer) gl.deleteBuffer(buffer);
    for (const vertexArray of [this.nodeVao, this.edgeVao]) if (vertexArray) gl.deleteVertexArray(vertexArray);
    for (const program of [this.nodeProgram, this.edgeProgram]) if (program) gl.deleteProgram(program);
    this.destroyLabels();
    this.nodeByKey.clear();
    this.options.onDestroy?.();
  }
}

/**
 * Mount a WebGL2 graph on a canvas. Unsupported hardware is a normal result,
 * not an exception, so the caller can render a useful fallback view.
 */
export function createKnowledgeGraphView(canvas, workspace = {}, options = {}) {
  if (!canvas || typeof canvas.getContext !== "function") {
    return { supported: false, reason: "A canvas element is required.", destroy() {} };
  }
  let view;
  try {
    view = new WebGLKnowledgeGraph(canvas, workspace, options);
  } catch (error) {
    return {
      supported: false,
      reason: error?.message || "WebGL2 initialization failed.",
      error,
      destroy() {},
    };
  }
  return {
    supported: true,
    get graph() { return view.graph; },
    get running() { return view.running; },
    get selected() { return view.nodeByKey.get(view.selectedKey) ?? null; },
    get camera() { return { ...view.camera, target: [...view.camera.target] }; },
    pause: () => view.pause(),
    resume: () => view.resume(),
    reheat: (temperature) => view.reheat(temperature),
    setColors: (colors) => view.setColors(colors),
    reset: () => view.resetCamera(),
    resize: () => view.resize(),
    search: (query, searchOptions) => view.search(query, searchOptions),
    focus: (kind, id, focusOptions) => view.focusNode(kind, id, focusOptions),
    select: (kind, id) => view.selectNode(view.node(kind, id)),
    navigate: () => view.navigateSelection(),
    hitTest: (clientX, clientY, radius) => view.hitTest(clientX, clientY, radius),
    setWorkspace: (nextWorkspace) => view.setWorkspace(nextWorkspace),
    destroy: () => view.destroy(),
  };
}
