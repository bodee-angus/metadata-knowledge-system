import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import {
  GRAPH_SIMULATION_DEFAULTS,
  buildKnowledgeGraph,
  createKnowledgeGraphView,
  stepKnowledgeGraphSimulation,
} from "../src/graph.js";

function relationalWorkspace() {
  return {
    templates: [
      { id: "template-root", name: "Root" },
      { id: "template-child", name: "Child", parentId: "template-root" },
      { id: "template-target", name: "Target" },
    ],
    fields: [
      { id: "field-link", name: "Related", type: "link" },
      { id: "field-links", name: "Related list", fieldType: "linkList" },
      { id: "field-text", name: "Summary", type: "text" },
    ],
    instances: [
      { id: "instance-source", name: "Source", templateId: "template-child" },
      { id: "instance-target", name: "Target record", templateId: "template-target" },
      { id: "instance-second", name: "Second target", templateId: "template-target" },
    ],
    values: [
      { instanceId: "instance-source", fieldId: "field-link", value: "instance-target" },
      { instanceId: "instance-source", fieldId: "field-links", value: ["instance-target", "instance-second"] },
      { instanceId: "instance-source", fieldId: "field-text", value: "instance-target" },
    ],
  };
}

function fakeGraphSurface() {
  const handlers = new Map();
  const calls = [];
  const createElement = (tagName) => {
    const elementAttributes = new Map();
    return {
      tagName: tagName.toUpperCase(),
      className: "",
      textContent: "",
      title: "",
      style: {},
      children: [],
      parentElement: null,
      setAttribute(name, value) { elementAttributes.set(name, String(value)); },
      getAttribute(name) { return elementAttributes.get(name) ?? null; },
      appendChild(child) {
        child.parentElement = this;
        this.children.push(child);
        return child;
      },
      insertBefore(child, reference) {
        child.parentElement = this;
        const index = this.children.indexOf(reference);
        this.children.splice(index < 0 ? this.children.length : index, 0, child);
        return child;
      },
      removeChild(child) {
        const index = this.children.indexOf(child);
        if (index >= 0) this.children.splice(index, 1);
        child.parentElement = null;
        return child;
      },
      remove() { this.parentElement?.removeChild(this); },
    };
  };
  const ownerDocument = { createElement };
  const parent = createElement("div");
  const object = () => ({});
  const gl = {
    VERTEX_SHADER: 1,
    FRAGMENT_SHADER: 2,
    COMPILE_STATUS: 3,
    LINK_STATUS: 4,
    ARRAY_BUFFER: 5,
    DYNAMIC_DRAW: 6,
    STATIC_DRAW: 7,
    FLOAT: 8,
    UNSIGNED_BYTE: 9,
    DEPTH_TEST: 10,
    LEQUAL: 11,
    BLEND: 12,
    SRC_ALPHA: 13,
    ONE_MINUS_SRC_ALPHA: 14,
    COLOR_BUFFER_BIT: 16,
    DEPTH_BUFFER_BIT: 32,
    LINES: 17,
    POINTS: 18,
    createShader: object,
    createProgram: object,
    createVertexArray: object,
    createBuffer: object,
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    getUniformLocation: object,
  };
  for (const method of [
    "shaderSource", "compileShader", "deleteShader", "attachShader", "linkProgram",
    "deleteProgram", "enable", "depthFunc", "blendFunc", "bindVertexArray", "bindBuffer",
    "bufferData", "enableVertexAttribArray", "vertexAttribPointer", "bufferSubData", "viewport",
    "clearColor", "clear", "useProgram", "uniformMatrix4fv", "uniform1f", "drawArrays",
    "deleteBuffer", "deleteVertexArray",
  ]) gl[method] = (...args) => { calls.push([method, ...args]); };

  const attributes = new Map();
  const canvas = {
    width: 0,
    height: 0,
    style: {},
    getContext: (kind) => kind === "webgl2" ? gl : null,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
    hasAttribute: (name) => attributes.has(name),
    setAttribute: (name, value) => attributes.set(name, String(value)),
    addEventListener: (name, handler) => handlers.set(name, handler),
    removeEventListener: (name) => handlers.delete(name),
    setPointerCapture() {},
    releasePointerCapture() {},
    ownerDocument,
    parentElement: parent,
  };
  parent.appendChild(canvas);
  Object.defineProperty(canvas, "nextSibling", {
    get: () => {
      const index = parent.children.indexOf(canvas);
      return parent.children[index + 1] ?? null;
    },
  });
  return { canvas, calls, handlers, parent };
}

async function withAnimationHarness(run) {
  const originalRequest = globalThis.requestAnimationFrame;
  const originalCancel = globalThis.cancelAnimationFrame;
  const frames = new Map();
  let sequence = 0;
  globalThis.requestAnimationFrame = (callback) => {
    const id = ++sequence;
    frames.set(id, callback);
    return id;
  };
  globalThis.cancelAnimationFrame = (id) => frames.delete(id);
  try {
    await run(frames);
  } finally {
    if (originalRequest) globalThis.requestAnimationFrame = originalRequest;
    else delete globalThis.requestAnimationFrame;
    if (originalCancel) globalThis.cancelAnimationFrame = originalCancel;
    else delete globalThis.cancelAnimationFrame;
  }
}

test("the pure graph projection creates every required node and edge semantic", () => {
  const graph = buildKnowledgeGraph(relationalWorkspace());

  assert.deepEqual(graph.counts, {
    templates: 3,
    instances: 3,
    inheritanceEdges: 1,
    governanceEdges: 3,
    linkEdges: 3,
    derivedEdges: 0,
  });
  assert.equal(graph.nodes.filter((node) => node.kind === "template").length, 3);
  assert.equal(graph.nodes.filter((node) => node.kind === "instance").length, 3);
  assert.ok(graph.edges.some((edge) => edge.type === "inheritance"
    && edge.source === "template:template-root"
    && edge.target === "template:template-child"));
  assert.ok(graph.edges.some((edge) => edge.type === "governance"
    && edge.source === "template:template-child"
    && edge.target === "instance:instance-source"));
  assert.ok(graph.edges.some((edge) => edge.type === "link"
    && edge.source === "instance:instance-source"
    && edge.target === "instance:instance-target"
    && edge.fieldId === "field-link"));
  assert.equal(graph.edges.some((edge) => edge.fieldId === "field-text"), false,
    "Text that resembles an ID is not an actual Link edge.");
});

test("intrinsic templates, canonical instances, and derived relationships remain first-class graph data", () => {
  const workspace = relationalWorkspace();
  workspace.templates.push({
    id: "intrinsic-template-date",
    name: "Date",
    kind: "intrinsic",
    intrinsicKey: "temporal.date",
  });
  workspace.instances.push({
    id: "intrinsic-date-2026-08-25",
    name: "August 25, 2026",
    templateId: "intrinsic-template-date",
    canonicalKey: "2026-08-25",
  });
  workspace.derivedRelationships = [{
    sourceInstanceId: "instance-source",
    targetInstanceId: "intrinsic-date-2026-08-25",
    relationKind: "temporal-date",
    fieldId: "field-started-at",
    provenance: { authoritativeValue: "2026-08-25T09:30" },
  }];

  const graph = buildKnowledgeGraph(workspace);
  const template = graph.nodes.find((node) => node.key === "template:intrinsic-template-date");
  const instance = graph.nodes.find((node) => node.key === "instance:intrinsic-date-2026-08-25");
  const relationship = graph.edges.find((edge) => edge.type === "derived");

  assert.equal(template.intrinsic, true);
  assert.equal(instance.intrinsic, true);
  assert.equal(graph.counts.derivedEdges, 1);
  assert.deepEqual(relationship, {
    key: "derived:instance:instance-source>instance:intrinsic-date-2026-08-25:field-started-at",
    type: "derived",
    source: "instance:instance-source",
    target: "instance:intrinsic-date-2026-08-25",
    directed: true,
    fieldId: "field-started-at",
    relationKind: "temporal-date",
    provenance: { authoritativeValue: "2026-08-25T09:30" },
  });
});

test("duplicate Link-list targets and duplicate value records produce one semantic edge", () => {
  const workspace = relationalWorkspace();
  workspace.values.push(
    { instanceId: "instance-source", fieldId: "field-links", value: ["instance-second", "instance-second", "missing"] },
    { instanceId: "missing", fieldId: "field-link", value: "instance-target" },
  );
  const graph = buildKnowledgeGraph(workspace);
  const edges = graph.edges.filter((edge) => edge.type === "link"
    && edge.fieldId === "field-links"
    && edge.target === "instance:instance-second");

  assert.equal(edges.length, 1);
  assert.equal(graph.edges.some((edge) => edge.target === "instance:missing" || edge.source === "instance:missing"), false);
});

test("different canonical Link Fields remain different edges between the same Instances", () => {
  const graph = buildKnowledgeGraph(relationalWorkspace());
  const samePair = graph.edges.filter((edge) => edge.type === "link"
    && edge.source === "instance:instance-source"
    && edge.target === "instance:instance-target");

  assert.deepEqual(samePair.map((edge) => edge.fieldId).sort(), ["field-link", "field-links"]);
});

test("layout and graph ordering are deterministic across input collection order", () => {
  const first = relationalWorkspace();
  const second = {
    ...first,
    templates: [...first.templates].reverse(),
    fields: [...first.fields].reverse(),
    instances: [...first.instances].reverse(),
    values: [...first.values].reverse(),
  };

  assert.deepEqual(buildKnowledgeGraph(second), buildKnowledgeGraph(first));
});

test("the force simulation moves deterministically and remains persistently active", () => {
  const first = buildKnowledgeGraph(relationalWorkspace());
  const second = buildKnowledgeGraph(relationalWorkspace());
  const firstState = { velocities: new Map(), temperature: 1, tick: 0 };
  const secondState = { velocities: new Map(), temperature: 1, tick: 0 };
  const initial = first.nodes.map((node) => [...node.position]);

  for (let step = 0; step < 180; step += 1) {
    stepKnowledgeGraphSimulation(first, firstState);
    stepKnowledgeGraphSimulation(second, secondState);
  }

  assert.notDeepEqual(first.nodes.map((node) => node.position), initial);
  assert.deepEqual(first.nodes, second.nodes);
  assert.deepEqual([...firstState.velocities], [...secondState.velocities]);
  assert.equal(firstState.temperature, 1);
  assert.ok(GRAPH_SIMULATION_DEFAULTS.springStrength >= 15);
  assert.ok(GRAPH_SIMULATION_DEFAULTS.repulsionStrength >= 40);
  assert.equal(GRAPH_SIMULATION_DEFAULTS.cooling, 1);
  assert.ok(first.nodes.every((node) => node.position.every(Number.isFinite)));
});

test("a dragged node can stay fixed while its linked neighbours respond", () => {
  const graph = {
    nodes: [
      { key: "instance:dragged", position: [-8, 0, 0] },
      { key: "instance:linked", position: [8, 0, 0] },
    ],
    edges: [{ key: "link:dragged>linked:relation", type: "link", source: "instance:dragged", target: "instance:linked" }],
  };
  const state = {};
  const draggedBefore = [...graph.nodes[0].position];
  const linkedBefore = [...graph.nodes[1].position];

  stepKnowledgeGraphSimulation(graph, state, {
    fixedNodeKeys: new Set(["instance:dragged"]),
    repulsionStrength: 0,
    centeringStrength: 0,
  });

  assert.deepEqual(graph.nodes[0].position, draggedBefore);
  assert.ok(graph.nodes[1].position[0] < linkedBefore[0], "The free endpoint should follow the dragged endpoint.");
  assert.deepEqual(state.velocities.get("instance:dragged"), [0, 0, 0]);
});

test("simulation velocity is explicitly bounded even from an extreme prior state", () => {
  const graph = buildKnowledgeGraph(relationalWorkspace());
  const state = {
    velocities: new Map(graph.nodes.map((node) => [node.key, [100000, -100000, 50000]])),
    temperature: 1,
    tick: 0,
  };
  const result = stepKnowledgeGraphSimulation(graph, state);

  assert.ok(result.maximumSpeed <= GRAPH_SIMULATION_DEFAULTS.maximumVelocity + 1e-9);
  for (const velocity of state.velocities.values()) {
    assert.ok(Math.hypot(...velocity) <= GRAPH_SIMULATION_DEFAULTS.maximumVelocity + 1e-9);
    assert.ok(velocity.every(Number.isFinite));
  }
});

test("spring, repulsion, and centering forces each have the intended direction", () => {
  const springGraph = {
    nodes: [
      { key: "instance:left", position: [-10, 0, 0] },
      { key: "instance:right", position: [10, 0, 0] },
    ],
    edges: [{ key: "link:left>right:relation", type: "link", source: "instance:left", target: "instance:right" }],
  };
  const springDistance = Math.abs(springGraph.nodes[1].position[0] - springGraph.nodes[0].position[0]);
  stepKnowledgeGraphSimulation(springGraph, {}, {
    springStrength: 4,
    repulsionStrength: 0,
    centeringStrength: 0,
  });
  assert.ok(Math.abs(springGraph.nodes[1].position[0] - springGraph.nodes[0].position[0]) < springDistance,
    "A stretched edge spring should pull its endpoints together.");

  const repulsionGraph = {
    nodes: [
      { key: "instance:left", position: [-0.2, 0, 0] },
      { key: "instance:right", position: [0.2, 0, 0] },
    ],
    edges: [],
  };
  const repulsionDistance = Math.abs(repulsionGraph.nodes[1].position[0] - repulsionGraph.nodes[0].position[0]);
  stepKnowledgeGraphSimulation(repulsionGraph, {}, {
    springStrength: 0,
    repulsionStrength: 20,
    centeringStrength: 0,
  });
  assert.ok(Math.abs(repulsionGraph.nodes[1].position[0] - repulsionGraph.nodes[0].position[0]) > repulsionDistance,
    "Nearby unconnected nodes should push apart.");

  const centeringGraph = { nodes: [{ key: "instance:offset", position: [10, 0, 0] }], edges: [] };
  stepKnowledgeGraphSimulation(centeringGraph, {}, {
    springStrength: 0,
    repulsionStrength: 0,
    centeringStrength: 1,
  });
  assert.ok(centeringGraph.nodes[0].position[0] < 10,
    "An isolated node should be drawn toward the graph origin.");
});

test("running-state notifications stay synchronized across API and keyboard controls", async () => {
  await withAnimationHarness(async () => {
    const surface = fakeGraphSurface();
    const runningStates = [];
    const view = createKnowledgeGraphView(surface.canvas, relationalWorkspace(), {
      onRunningChange: (running) => runningStates.push(running),
    });

    assert.equal(view.supported, true);
    assert.equal(view.running, true);
    assert.deepEqual(runningStates, [true]);
    view.pause();
    view.resume();
    assert.deepEqual(runningStates, [true, false, true]);

    let prevented = false;
    surface.handlers.get("keydown")({ key: "p", preventDefault: () => { prevented = true; } });
    assert.equal(prevented, true);
    assert.equal(view.running, false);
    assert.deepEqual(runningStates, [true, false, true, false]);
    view.destroy();
  });
});

test("reduced-motion startup is static and live color changes preserve the paused state", async () => {
  await withAnimationHarness(async (frames) => {
    const surface = fakeGraphSurface();
    const runningStates = [];
    const view = createKnowledgeGraphView(surface.canvas, relationalWorkspace(), {
      startPaused: true,
      onRunningChange: (running) => runningStates.push(running),
    });

    assert.equal(view.supported, true);
    assert.equal(view.running, false);
    assert.equal(frames.size, 0, "A start-paused view must not retain a continuous animation frame.");
    assert.deepEqual(runningStates, [false]);
    const uploadsBefore = surface.calls.filter(([method]) => method === "bufferData").length;
    assert.doesNotThrow(() => view.setColors({
      template: [0.2, 0.4, 0.8, 1],
      inheritance: [0.2, 0.4, 0.8, 0.5],
      selected: [Number.NaN, 4, -1],
      background: null,
    }));
    assert.ok(surface.calls.filter(([method]) => method === "bufferData").length > uploadsBefore,
      "A live palette update must upload both node and edge color buffers.");
    assert.equal(view.running, false);
    assert.equal(frames.size, 0);
    assert.deepEqual(runningStates, [false], "A one-frame paused redraw must not emit a false running transition.");
    view.resume();
    assert.equal(view.running, true);
    assert.equal(frames.size, 1);
    assert.deepEqual(runningStates, [false, true]);
    view.destroy();
  });
});

test("every graph node receives a readable projected label", async () => {
  await withAnimationHarness(async () => {
    const surface = fakeGraphSurface();
    const workspace = relationalWorkspace();
    workspace.templates[0].name = '<img src=x onerror="unsafe">';
    const view = createKnowledgeGraphView(surface.canvas, workspace, { startPaused: true });
    const layer = surface.parent.children.find((child) => child.className === "knowledge-graph-labels");

    assert.equal(view.supported, true);
    assert.ok(layer);
    assert.equal(layer.getAttribute("aria-hidden"), "true");
    assert.equal(layer.style.pointerEvents, "none");
    assert.equal(layer.children.length, view.graph.nodes.length);
    assert.deepEqual(
      layer.children.map((label) => label.textContent).sort(),
      view.graph.nodes.map((node) => node.name).sort(),
    );
    assert.ok(layer.children.every((label) => label.style.fontSize === "12px"));
    const visibleLabel = layer.children.find((label) => label.style.display === "block");
    assert.match(visibleLabel?.style.transform ?? "", /^translate3d\(/);
    assert.ok(layer.children.some((label) => label.textContent === '<img src=x onerror="unsafe">'),
      "Names must be assigned as literal text rather than interpreted markup.");

    const replacementGraph = view.setWorkspace(relationalWorkspace());
    const replacement = surface.parent.children.find((child) => child.className === "knowledge-graph-labels");
    assert.notEqual(replacement, layer);
    assert.equal(surface.parent.children.includes(layer), false);
    assert.equal(replacement.children.length, replacementGraph.nodes.length);
    view.destroy();
    assert.equal(surface.parent.children.includes(replacement), false);
  });
});

test("left-dragging a node moves it in the camera plane and keeps it selected", async () => {
  await withAnimationHarness(async () => {
    const surface = fakeGraphSurface();
    const selections = [];
    const view = createKnowledgeGraphView(surface.canvas, relationalWorkspace(), {
      startPaused: true,
      onSelect: (node) => selections.push(node?.key ?? null),
    });
    let hit = null;
    let point = null;
    for (let y = 0; y <= 600 && !hit; y += 8) {
      for (let x = 0; x <= 800 && !hit; x += 8) {
        hit = view.hitTest(x, y, 10);
        if (hit) point = { x, y };
      }
    }
    assert.ok(hit && point, "A visible node should be available for pointer interaction.");
    const before = [...hit.position];
    const preventDefault = () => {};
    surface.handlers.get("pointerdown")({
      pointerId: 7,
      clientX: point.x,
      clientY: point.y,
      button: 0,
      shiftKey: false,
      preventDefault,
    });
    surface.handlers.get("pointermove")({
      pointerId: 7,
      clientX: point.x + 96,
      clientY: point.y + 24,
      preventDefault,
    });

    assert.notDeepEqual(hit.position, before);
    assert.equal(view.selected?.key, hit.key);
    assert.deepEqual(selections, [hit.key]);
    surface.handlers.get("pointerup")({
      pointerId: 7,
      clientX: point.x + 96,
      clientY: point.y + 24,
    });
    view.destroy();
  });
});

test("clicking a node smoothly centres the camera while the force simulation keeps running", async () => {
  await withAnimationHarness(async (frames) => {
    const surface = fakeGraphSurface();
    const view = createKnowledgeGraphView(surface.canvas, relationalWorkspace());
    let hit = null;
    let point = null;
    for (let y = 0; y <= 600 && !hit; y += 8) {
      for (let x = 0; x <= 800 && !hit; x += 8) {
        hit = view.hitTest(x, y, 10);
        if (hit) point = { x, y };
      }
    }
    assert.ok(hit && point, "A visible node should be available for click interaction.");
    const initialTarget = [...view.camera.target];
    const initialPositions = view.graph.nodes.map((node) => [...node.position]);
    const preventDefault = () => {};
    surface.handlers.get("pointerdown")({
      pointerId: 11,
      clientX: point.x,
      clientY: point.y,
      button: 0,
      shiftKey: false,
      preventDefault,
    });
    surface.handlers.get("pointerup")({ pointerId: 11, clientX: point.x, clientY: point.y });

    assert.equal(view.selected?.key, hit.key);
    assert.equal(view.running, true);
    assert.deepEqual(view.camera.target, initialTarget, "The camera transition should begin without an abrupt jump.");

    const runFrame = (timestamp) => {
      const next = frames.entries().next().value;
      assert.ok(next, "The live graph should retain an animation frame.");
      const [frameId, callback] = next;
      frames.delete(frameId);
      callback(timestamp);
    };
    runFrame(0);
    runFrame(210);
    assert.notDeepEqual(view.camera.target, initialTarget, "The camera should move during the focus transition.");
    runFrame(500);

    assert.deepEqual(view.camera.target, view.selected.position,
      "The selected moving node should remain the camera target after the transition.");
    assert.notDeepEqual(view.graph.nodes.map((node) => node.position), initialPositions,
      "Camera focus must not pause the force simulation.");
    view.destroy();
  });
});

test("wheel zoom persists while a selected moving node remains the camera target", async () => {
  await withAnimationHarness(async (frames) => {
    const surface = fakeGraphSurface();
    const view = createKnowledgeGraphView(surface.canvas, relationalWorkspace());
    let hit = null;
    let point = null;
    for (let y = 0; y <= 600 && !hit; y += 8) {
      for (let x = 0; x <= 800 && !hit; x += 8) {
        hit = view.hitTest(x, y, 10);
        if (hit) point = { x, y };
      }
    }
    assert.ok(hit && point, "A visible node should be available for wheel-focus interaction.");

    const runFrame = (timestamp) => {
      const next = frames.entries().next().value;
      assert.ok(next, "The live graph should retain an animation frame.");
      const [frameId, callback] = next;
      frames.delete(frameId);
      callback(timestamp);
    };
    const preventDefault = () => {};
    surface.handlers.get("pointerdown")({
      pointerId: 17,
      clientX: point.x,
      clientY: point.y,
      button: 0,
      shiftKey: false,
      preventDefault,
    });
    surface.handlers.get("pointerup")({ pointerId: 17, clientX: point.x, clientY: point.y });
    runFrame(0);
    runFrame(500);

    const focusedDistance = view.camera.distance;
    surface.handlers.get("wheel")({ deltaY: -260, preventDefault });
    const zoomedDistance = view.camera.distance;
    assert.ok(zoomedDistance < focusedDistance, "A negative wheel delta should zoom towards the selected node.");

    runFrame(750);
    assert.equal(view.camera.distance, zoomedDistance,
      "Persistent camera focus must not overwrite a manual wheel zoom on the next frame.");
    assert.deepEqual(view.camera.target, view.selected.position,
      "Wheel zoom must preserve the selected moving node as the camera target.");
    view.destroy();
  });
});

test("the graph module explicitly requires WebGL2 and a requestAnimationFrame render loop", () => {
  const source = fs.readFileSync(new URL("../src/graph.js", import.meta.url), "utf8");
  const build = fs.readFileSync(new URL("../scripts/build-preview.mjs", import.meta.url), "utf8");

  assert.match(source, /getContext\(["']webgl2["']/);
  assert.doesNotMatch(source, /getContext\(["'](?:webgl|experimental-webgl)["']/);
  assert.match(source, /powerPreference:\s*["']high-performance["']/);
  assert.match(source, /requestAnimationFrame/);
  assert.match(source, /stepKnowledgeGraphSimulation/);
  assert.match(source, /springStrength/);
  assert.match(source, /repulsionStrength/);
  assert.match(source, /centeringStrength/);
  assert.match(source, /damping/);
  assert.match(source, /cooling/);
  assert.match(source, /maximumVelocity/);
  assert.match(source, /maximumRepulsionForce/);
  assert.match(source, /advanceSimulation\(timestamp\)/);
  assert.match(source, /this\.advanceSimulation\(timestamp\)/);
  assert.match(source, /gl\.DYNAMIC_DRAW/);
  assert.match(source, /gl\.bufferSubData/);
  assert.match(source, /gl\.drawArrays\(gl\.LINES/);
  assert.match(source, /gl\.drawArrays\(gl\.POINTS/);
  assert.match(source, /function createKnowledgeGraphView/);
  assert.match(source, /hitTest\(clientX, clientY/);
  assert.match(source, /focusNode\(kind, id/);
  assert.match(source, /setColors\(colors/);
  assert.match(source, /initializeLabels\(\)/);
  assert.match(source, /data-graph-node-label/);
  assert.match(source, /dragNodeByScreenDelta/);
  assert.match(source, /fixedNodeKeys/);
  assert.match(source, /onRunningChange/);
  assert.match(source, /startPaused/);
  assert.match(source, /destroy\(\)/);
  const interaction = source.slice(source.indexOf("\n  installInteraction() {"), source.indexOf("\n  destroy()"));
  assert.match(interaction, /this\.pointer\.draggedKey/);
  assert.match(interaction, /this\.reheat\(1\.25\)/);
  assert.match(build, /src\/graph\.js/);
  assert.match(build, /browserGraph/);
});

test("unsupported or absent WebGL2 returns a graceful fallback result", () => {
  const absentCanvas = createKnowledgeGraphView(null, relationalWorkspace());
  assert.equal(absentCanvas.supported, false);
  assert.match(absentCanvas.reason, /canvas/i);
  assert.doesNotThrow(() => absentCanvas.destroy());

  const unsupported = createKnowledgeGraphView({ getContext: (kind) => {
    assert.equal(kind, "webgl2");
    return null;
  } }, relationalWorkspace());
  assert.equal(unsupported.supported, false);
  assert.match(unsupported.reason, /WebGL2/i);
  assert.doesNotThrow(() => unsupported.destroy());
});

test("the graph source contains no user workspace fixtures or Snapshot payload", () => {
  const source = fs.readFileSync(new URL("../src/graph.js", import.meta.url), "utf8");
  for (const forbidden of [
    /Snapshot\s*\(/i,
    /Amazon Relay/i,
    /Angus Trucking/i,
    /Project Sagitta/i,
    /Oregon Temporary Trip Permit/i,
    /Matthew Foster/i,
    /Tractor 69/i,
  ]) assert.doesNotMatch(source, forbidden);
});
