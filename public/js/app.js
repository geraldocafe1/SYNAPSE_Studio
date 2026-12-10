// SYNAPSE Studio — Main Application Controller

import { SpatialCanvas } from './engine/canvas.js';
import { GraphEngine } from './engine/graph.js';
import { discoverSynapses } from './engine/semantic.js';
import { sfx } from './engine/audio.js';
import { NODE_TYPES, NODE_COLORS } from './nodes/registry.js';
import { renderNodeContent, refreshDownstreamView } from './nodes/renderers.js';
import { CommandPalette } from './ui/palette.js';
import { CinematicPresenter } from './ui/presenter.js';
import { TEMPLATES } from './ui/templates.js';

// ================= STATE =================
let workspace = TEMPLATES.showcase.data();
let selectedNodeIds = new Set();
let zCounter = 20;
let saveTimer = null;
let undoStack = [];
let redoStack = [];

const runtime = {
  neuralNets: new Map(),
  neuralTimers: new Map(),
  sonifiers: new Map(),
  pomodoros: new Map(),
};

const graph = new GraphEngine();

// ================= DOM REFS =================
const viewportEl = document.getElementById('viewport');
const worldEl = document.getElementById('world');
const bgCanvas = document.getElementById('bg-canvas');
const minimapCanvas = document.getElementById('minimap');
const wsTitleInput = document.getElementById('workspace-title');
const saveBadge = document.getElementById('save-indicator');
const zoomReadout = document.getElementById('btn-zoom-fit');
const toastEl = document.getElementById('toast');

let toastTimeout = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

// ================= SPATIAL CANVAS =================
const canvas = new SpatialCanvas({
  viewportEl,
  worldEl,
  bgCanvas,
  minimapCanvas,
  onCameraChange: ({ zoom }) => {
    if (zoomReadout) zoomReadout.textContent = `${Math.round(zoom * 100)}%`;
  },
});

canvas.setStateProvider(() => ({
  nodes: workspace.nodes,
  edges: workspace.edges,
  nodeColors: NODE_COLORS,
}));

// ================= PRESENTER =================
const presenter = new CinematicPresenter({
  stripEl: document.getElementById('director-strip'),
  hudEl: document.getElementById('presentation-hud'),
  canvas,
  getScenes: () => workspace.scenes || [],
  setScenes: (sc) => { workspace.scenes = sc; },
  onDirty: () => scheduleSave(),
});

// ================= UNDO / REDO =================
function snapshot() {
  undoStack.push(JSON.stringify({ nodes: workspace.nodes, edges: workspace.edges, scenes: workspace.scenes }));
  if (undoStack.length > 40) undoStack.shift();
  redoStack = [];
}

function undo() {
  if (!undoStack.length) return;
  redoStack.push(JSON.stringify({ nodes: workspace.nodes, edges: workspace.edges, scenes: workspace.scenes }));
  const prev = JSON.parse(undoStack.pop());
  workspace.nodes = prev.nodes;
  workspace.edges = prev.edges;
  workspace.scenes = prev.scenes || [];
  renderAll();
  scheduleSave();
  showToast('↺ Ação desfeita');
}

function redo() {
  if (!redoStack.length) return;
  undoStack.push(JSON.stringify({ nodes: workspace.nodes, edges: workspace.edges, scenes: workspace.scenes }));
  const next = JSON.parse(redoStack.pop());
  workspace.nodes = next.nodes;
  workspace.edges = next.edges;
  workspace.scenes = next.scenes || [];
  renderAll();
  scheduleSave();
  showToast('↻ Ação refeita');
}

// ================= CLEANUP RUNTIME =================
function cleanupRuntime() {
  for (const timer of runtime.neuralTimers.values()) clearInterval(timer);
  runtime.neuralTimers.clear();
  runtime.neuralNets.clear();
  for (const son of runtime.sonifiers.values()) son.stop();
  runtime.sonifiers.clear();
  for (const p of runtime.pomodoros.values()) if (p.timer) clearInterval(p.timer);
  runtime.pomodoros.clear();
}

// ================= GRAPH EVALUATION =================
function evaluateGraph(pulseFromNodeId = null, silentPulse = false) {
  graph.propagate(workspace.nodes, workspace.edges, runtime, (edgeId) => {
    if (silentPulse) {
      const edge = workspace.edges.find((e) => e.id === edgeId);
      if (edge && edge.from === pulseFromNodeId) {
        const src = workspace.nodes.find((n) => n.id === edge.from);
        canvas.firePulse(edgeId, NODE_COLORS[src?.type] || '#38bdf8');
      }
      return;
    }
    if (!pulseFromNodeId) {
      const edge = workspace.edges.find((e) => e.id === edgeId);
      const src = workspace.nodes.find((n) => n.id === edge?.from);
      canvas.firePulse(edgeId, NODE_COLORS[src?.type] || '#38bdf8');
    } else {
      const edge = workspace.edges.find((e) => e.id === edgeId);
      if (edge && edge.from === pulseFromNodeId) {
        const src = workspace.nodes.find((n) => n.id === edge.from);
        canvas.firePulse(edgeId, NODE_COLORS[src?.type] || '#38bdf8');
      }
    }
  });

  // Update downstream views reactively
  for (const n of workspace.nodes) {
    refreshDownstreamView(n, nodeCtx);
  }

  if (canvas.showSynapses) {
    canvas.synapses = discoverSynapses(workspace.nodes, workspace.edges);
  }
}

// Context passed to node renderers
const nodeCtx = {
  graph,
  runtime,
  rerenderNode: (nodeId) => {
    const node = workspace.nodes.find((n) => n.id === nodeId);
    if (!node) return;
    const card = worldEl.querySelector(`.node-card[data-id="${nodeId}"]`);
    if (!card) return;
    const body = card.querySelector('.node-body');
    renderNodeContent(node, body, nodeCtx);
  },
  onNodeDataChange: (nodeId, rerenderSelf = false, silent = false) => {
    evaluateGraph(nodeId, silent);
    if (rerenderSelf) {
      nodeCtx.rerenderNode(nodeId);
    }
    if (!silent) scheduleSave();
  },
};

// ================= RENDER NODE CARD =================
function createNodeElement(node) {
  const def = NODE_TYPES[node.type] || NODE_TYPES.note;
  const card = document.createElement('section');
  card.className = 'node-card';
  card.dataset.id = node.id;
  card.style.left = `${node.x}px`;
  card.style.top = `${node.y}px`;
  card.style.width = `${node.width || def.defaultWidth}px`;
  card.style.setProperty('--node-accent', def.color);
  if (selectedNodeIds.has(node.id)) card.classList.add('selected');

  card.innerHTML = `
    ${def.hasInput ? '<div class="port port-in" title="Porta de Entrada — solte um cabo aqui"></div>' : ''}
    ${def.hasOutput ? '<div class="port port-out" title="Porta de Saída — arraste para conectar a outro bloco"></div>' : ''}
    <div class="node-header">
      <div class="node-title-wrap">
        <span class="node-badge-icon">${def.icon}</span>
        <input class="node-title-input" value="${(node.title || def.label).replace(/"/g, '&quot;')}" />
      </div>
      <div class="node-actions">
        <button class="node-act-btn" data-nact="focus" title="Focar câmera neste bloco">◎</button>
        <button class="node-act-btn" data-nact="dup" title="Duplicar bloco">❐</button>
        <button class="node-act-btn del" data-nact="del" title="Remover bloco">×</button>
      </div>
    </div>
    <div class="node-body"></div>
  `;

  // Bring to front on pointerdown
  card.addEventListener('pointerdown', (e) => {
    card.style.zIndex = String(++zCounter);
    if (e.target.closest('.port')) return;
    if (!e.shiftKey && !selectedNodeIds.has(node.id)) {
      selectedNodeIds.clear();
    }
    selectedNodeIds.add(node.id);
    canvas.selectedEdgeId = null;
    syncSelectionClasses();
  });

  // Title edit
  const titleInput = card.querySelector('.node-title-input');
  titleInput.addEventListener('pointerdown', (e) => e.stopPropagation());
  titleInput.addEventListener('input', () => {
    node.title = titleInput.value;
    scheduleSave();
  });

  // Header actions
  card.querySelector('[data-nact="focus"]').addEventListener('click', (e) => {
    e.stopPropagation();
    canvas.focusNode(node, 1.02);
    sfx.playCamera();
  });

  card.querySelector('[data-nact="dup"]').addEventListener('click', (e) => {
    e.stopPropagation();
    duplicateNodes([node.id]);
  });

  card.querySelector('[data-nact="del"]').addEventListener('click', (e) => {
    e.stopPropagation();
    deleteNodes([node.id]);
  });

  // Drag Node via Header
  const header = card.querySelector('.node-header');
  header.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.node-actions') || e.target.closest('.node-title-input')) return;
    e.stopPropagation();
    if (!selectedNodeIds.has(node.id)) {
      if (!e.shiftKey) selectedNodeIds.clear();
      selectedNodeIds.add(node.id);
      syncSelectionClasses();
    }

    const startX = e.clientX;
    const startY = e.clientY;
    const movingIds = [...selectedNodeIds];
    const startPos = movingIds.map((id) => {
      const n = workspace.nodes.find((x) => x.id === id);
      return { id, x: n.x, y: n.y };
    });

    let moved = false;
    movingIds.forEach((id) => {
      worldEl.querySelector(`.node-card[data-id="${id}"]`)?.classList.add('dragging');
    });

    const onMove = (ev) => {
      const dx = (ev.clientX - startX) / canvas.zoom;
      const dy = (ev.clientY - startY) / canvas.zoom;
      if (!moved && (Math.abs(dx) > 2 || Math.abs(dy) > 2)) {
        snapshot();
        moved = true;
      }
      for (const sp of startPos) {
        const n = workspace.nodes.find((x) => x.id === sp.id);
        if (!n) continue;
        n.x = Math.round(sp.x + dx);
        n.y = Math.round(sp.y + dy);
        const el = worldEl.querySelector(`.node-card[data-id="${sp.id}"]`);
        if (el) {
          el.style.left = `${n.x}px`;
          el.style.top = `${n.y}px`;
        }
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      movingIds.forEach((id) => {
        worldEl.querySelector(`.node-card[data-id="${id}"]`)?.classList.remove('dragging');
      });
      if (moved) scheduleSave();
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });

  // Wire dragging from output port
  const portOut = card.querySelector('.port-out');
  if (portOut) {
    portOut.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      portOut.classList.add('port-active');
      const vr = viewportEl.getBoundingClientRect();
      const startPos = canvas.getPortScreenPos(node.id, 'out');
      canvas.draftWire = {
        fromId: node.id,
        fromX: startPos.x,
        fromY: startPos.y,
        toX: e.clientX - vr.left,
        toY: e.clientY - vr.top,
        color: def.color,
      };

      const onMove = (ev) => {
        canvas.draftWire.toX = ev.clientX - vr.left;
        canvas.draftWire.toY = ev.clientY - vr.top;
      };

      const onUp = (ev) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        portOut.classList.remove('port-active');
        const target = document.elementFromPoint(ev.clientX, ev.clientY);
        const targetCard = target?.closest('.node-card');
        if (targetCard && targetCard.dataset.id !== node.id) {
          const toId = targetCard.dataset.id;
          const toNode = workspace.nodes.find((n) => n.id === toId);
          if (toNode && NODE_TYPES[toNode.type]?.hasInput) {
            connectNodes(node.id, toId);
          }
        }
        canvas.draftWire = null;
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
  }

  // Render internal interactive body
  renderNodeContent(node, card.querySelector('.node-body'), nodeCtx);
  return card;
}

function syncSelectionClasses() {
  worldEl.querySelectorAll('.node-card').forEach((card) => {
    card.classList.toggle('selected', selectedNodeIds.has(card.dataset.id));
  });
}

function renderAll() {
  wsTitleInput.value = workspace.name || 'Universo SYNAPSE';
  worldEl.innerHTML = '';
  evaluateGraph();
  for (const node of workspace.nodes) {
    worldEl.appendChild(createNodeElement(node));
  }
  presenter.renderStrip();
}

// ================= NODE & EDGE OPERATIONS =================
function createNode(type, worldX, worldY) {
  const def = NODE_TYPES[type];
  if (!def) return null;
  snapshot();
  const node = {
    id: `n_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    type,
    title: `${def.icon} ${def.label}`,
    x: Math.round(worldX - def.defaultWidth / 2),
    y: Math.round(worldY - 120),
    width: def.defaultWidth,
    config: def.createConfig(),
  };
  workspace.nodes.push(node);
  selectedNodeIds = new Set([node.id]);
  evaluateGraph();
  const el = createNodeElement(node);
  worldEl.appendChild(el);
  syncSelectionClasses();
  sfx.playClick();
  scheduleSave();
  return node;
}

function createNodeAtCenter(type) {
  const center = canvas.screenToWorld(canvas.width / 2, canvas.height / 2);
  const jitter = () => Math.round((Math.random() - 0.5) * 60);
  return createNode(type, center.x + jitter(), center.y + jitter());
}

function connectNodes(fromId, toId) {
  if (fromId === toId) return;
  const exists = workspace.edges.some((e) => e.from === fromId && e.to === toId);
  if (exists) {
    showToast('Estes blocos já estão conectados');
    return;
  }
  snapshot();
  const edge = { id: `e_${Date.now().toString(36)}`, from: fromId, to: toId };
  workspace.edges.push(edge);
  sfx.playConnect();
  evaluateGraph(fromId);
  scheduleSave();
  showToast('⚡ Fluxo conectado ao vivo!');
}

function duplicateNodes(ids) {
  if (!ids.length) return;
  snapshot();
  const newSel = new Set();
  for (const id of ids) {
    const orig = workspace.nodes.find((n) => n.id === id);
    if (!orig) continue;
    const copy = JSON.parse(JSON.stringify(orig));
    copy.id = `n_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    copy.x += 48;
    copy.y += 48;
    workspace.nodes.push(copy);
    newSel.add(copy.id);
    worldEl.appendChild(createNodeElement(copy));
  }
  selectedNodeIds = newSel;
  syncSelectionClasses();
  evaluateGraph();
  sfx.playClick();
  scheduleSave();
}

function deleteNodes(ids) {
  if (!ids.length) return;
  snapshot();
  const idSet = new Set(ids);
  for (const id of ids) {
    if (runtime.neuralTimers.has(id)) {
      clearInterval(runtime.neuralTimers.get(id));
      runtime.neuralTimers.delete(id);
    }
    runtime.neuralNets.delete(id);
    runtime.sonifiers.get(id)?.stop();
    runtime.sonifiers.delete(id);
    const pomo = runtime.pomodoros.get(id);
    if (pomo?.timer) clearInterval(pomo.timer);
    runtime.pomodoros.delete(id);
  }
  workspace.nodes = workspace.nodes.filter((n) => !idSet.has(n.id));
  workspace.edges = workspace.edges.filter((e) => !idSet.has(e.from) && !idSet.has(e.to));
  selectedNodeIds.clear();
  renderAll();
  scheduleSave();
}

// ================= SMART AUTO-LAYOUT =================
function autoLayout(mode = 'dag') {
  if (!workspace.nodes.length) return;
  snapshot();

  if (mode === 'grid') {
    const cols = Math.ceil(Math.sqrt(workspace.nodes.length));
    workspace.nodes.forEach((n, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      n.x = 80 + col * 440;
      n.y = 80 + row * 390;
    });
  } else {
    // Topological layered DAG layout
    const depth = new Map();
    const order = graph.topologicalOrder(workspace.nodes, workspace.edges);
    for (const id of order) {
      const incoming = workspace.edges.filter((e) => e.to === id);
      const d = incoming.length
        ? Math.max(...incoming.map((e) => (depth.get(e.from) ?? 0) + 1))
        : 0;
      depth.set(id, d);
    }
    const layers = new Map();
    for (const n of workspace.nodes) {
      const d = depth.get(n.id) ?? 0;
      if (!layers.has(d)) layers.set(d, []);
      layers.get(d).push(n);
    }
    for (const [col, list] of layers.entries()) {
      list.forEach((n, row) => {
        n.x = 70 + col * 450;
        n.y = 70 + row * 400;
      });
    }
  }

  for (const n of workspace.nodes) {
    const el = worldEl.querySelector(`.node-card[data-id="${n.id}"]`);
    if (el) {
      el.style.transition = 'left 0.4s cubic-bezier(0.22,1,0.36,1), top 0.4s cubic-bezier(0.22,1,0.36,1)';
      el.style.left = `${n.x}px`;
      el.style.top = `${n.y}px`;
      setTimeout(() => { el.style.transition = ''; }, 420);
    }
  }
  sfx.playCamera();
  setTimeout(() => canvas.fitBounds(workspace.nodes), 120);
  scheduleSave();
  showToast('⇶ Universo organizado espacialmente');
}

// ================= PERSISTENCE (SERVER DISK + LOCALSTORAGE) =================
function scheduleSave() {
  saveBadge.textContent = 'Salvando...';
  saveBadge.classList.add('saving');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 550);
}

async function saveNow() {
  workspace.name = wsTitleInput.value.trim() || 'Universo SYNAPSE';
  const payload = {
    id: workspace.id || 'showcase',
    name: workspace.name,
    nodes: workspace.nodes,
    edges: workspace.edges,
    scenes: workspace.scenes || [],
  };

  try {
    localStorage.setItem('synapse_last_workspace', JSON.stringify(payload));
  } catch { /* ignore quota */ }

  try {
    const resp = await fetch(`/api/workspaces/${encodeURIComponent(payload.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (resp.ok) {
      saveBadge.textContent = 'Salvo em disco';
      saveBadge.classList.remove('saving');
      return;
    }
  } catch { /* offline fallback */ }

  saveBadge.textContent = 'Salvo local';
  saveBadge.classList.remove('saving');
}

async function loadInitialWorkspace() {
  try {
    const resp = await fetch('/api/workspaces');
    if (resp.ok) {
      const { workspaces } = await resp.json();
      if (workspaces && workspaces.length > 0) {
        const first = workspaces[0];
        const wsResp = await fetch(`/api/workspaces/${encodeURIComponent(first.id)}`);
        if (wsResp.ok) {
          workspace = await wsResp.json();
          renderAll();
          canvas.fitBounds(workspace.nodes, 90, 500);
          return;
        }
      }
    }
  } catch { /* fallback below */ }

  // Fallback to showcase template and persist immediately
  workspace = TEMPLATES.showcase.data();
  renderAll();
  canvas.fitBounds(workspace.nodes, 90, 500);
  saveNow();
}

function loadWorkspaceObject(obj) {
  cleanupRuntime();
  undoStack = [];
  redoStack = [];
  selectedNodeIds.clear();
  canvas.selectedEdgeId = null;
  canvas.showSynapses = false;
  document.getElementById('btn-synapses').classList.remove('active');
  workspace = obj;
  renderAll();
  canvas.fitBounds(workspace.nodes, 90, 620);
  saveNow();
}

// ================= VIEWPORT INTERACTIONS (PAN, ZOOM, EDGE SELECT, MARQUEE) =================
let spacePressed = false;

viewportEl.addEventListener('wheel', (e) => {
  // Allow scrolling inside textareas / scrollable panels inside nodes
  const scrollable = e.target.closest('textarea, .ai-output, .token-cloud, .task-list, .mini-table-wrap');
  if (scrollable && scrollable.scrollHeight > scrollable.clientHeight) {
    return;
  }
  e.preventDefault();
  const rect = viewportEl.getBoundingClientRect();
  const factor = e.deltaY < 0 ? 1.1 : 0.91;
  canvas.zoomAt(e.clientX - rect.left, e.clientY - rect.top, factor);
}, { passive: false });

viewportEl.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.node-card')) return;
  const rect = viewportEl.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;

  // Check click on Semantic Synapse badge to convert into real edge!
  const hitSyn = canvas.hitTestSynapse(sx, sy);
  if (hitSyn) {
    connectNodes(hitSyn.from, hitSyn.to);
    return;
  }

  // Check click on existing wire
  const hitEdge = canvas.hitTestEdge(sx, sy);
  if (hitEdge) {
    canvas.selectedEdgeId = hitEdge;
    selectedNodeIds.clear();
    syncSelectionClasses();
    showToast('Cabo selecionado — pressione Delete para desconectar');
    return;
  }

  canvas.selectedEdgeId = null;

  // Shift + drag = Box Marquee Selection
  if (e.shiftKey && !spacePressed) {
    canvas.marquee = { x1: sx, y1: sy, x2: sx, y2: sy };
    const onMove = (ev) => {
      canvas.marquee.x2 = ev.clientX - rect.left;
      canvas.marquee.y2 = ev.clientY - rect.top;
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      const m = canvas.marquee;
      const w1 = canvas.screenToWorld(Math.min(m.x1, m.x2), Math.min(m.y1, m.y2));
      const w2 = canvas.screenToWorld(Math.max(m.x1, m.x2), Math.max(m.y1, m.y2));
      selectedNodeIds.clear();
      for (const n of workspace.nodes) {
        if (n.x + (n.width || 340) >= w1.x && n.x <= w2.x && n.y + 200 >= w1.y && n.y <= w2.y) {
          selectedNodeIds.add(n.id);
        }
      }
      syncSelectionClasses();
      canvas.marquee = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return;
  }

  // Panning the infinite canvas
  selectedNodeIds.clear();
  syncSelectionClasses();
  viewportEl.classList.add('panning');
  let lastX = e.clientX;
  let lastY = e.clientY;

  const onMove = (ev) => {
    canvas.panBy(ev.clientX - lastX, ev.clientY - lastY);
    lastX = ev.clientX;
    lastY = ev.clientY;
  };
  const onUp = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    viewportEl.classList.remove('panning');
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
});

viewportEl.addEventListener('pointermove', (e) => {
  if (e.target.closest('.node-card')) {
    canvas.hoveredEdgeId = null;
    return;
  }
  const rect = viewportEl.getBoundingClientRect();
  canvas.hoveredEdgeId = canvas.hitTestEdge(e.clientX - rect.left, e.clientY - rect.top);
});

// Minimap click navigation
minimapCanvas.addEventListener('click', (e) => {
  const r = minimapCanvas.getBoundingClientRect();
  canvas.jumpFromMinimap(e.clientX - r.left, e.clientY - r.top);
});

// ================= BUILD DOCK & HUD CONTROLS =================
const dockEl = document.getElementById('dock-buttons');
Object.values(NODE_TYPES).forEach((def) => {
  const btn = document.createElement('button');
  btn.className = 'dock-item';
  btn.title = `${def.label} — ${def.description}`;
  btn.innerHTML = `<span class="dock-icon" style="color:${def.color}">${def.icon}</span><span class="dock-name">${def.shortLabel}</span>`;
  btn.addEventListener('click', () => {
    createNodeAtCenter(def.type);
    showToast(`${def.icon} ${def.label} criado`);
  });
  dockEl.appendChild(btn);
});

wsTitleInput.addEventListener('input', () => scheduleSave());

const btnSynapses = document.getElementById('btn-synapses');
function toggleSynapses() {
  canvas.showSynapses = !canvas.showSynapses;
  btnSynapses.classList.toggle('active', canvas.showSynapses);
  if (canvas.showSynapses) {
    canvas.synapses = discoverSynapses(workspace.nodes, workspace.edges);
    sfx.playChime();
    showToast(
      canvas.synapses.length
        ? `✦ ${canvas.synapses.length} sinapses semânticas descobertas! Clique em um selo para conectar.`
        : 'Nenhuma conexão semântica extra acima do limiar.'
    );
  } else {
    showToast('Sobreposição de sinapses oculta');
  }
}
btnSynapses.addEventListener('click', toggleSynapses);

document.getElementById('btn-layout').addEventListener('click', () => autoLayout('dag'));
document.getElementById('btn-present').addEventListener('click', () => presenter.start());
document.getElementById('btn-capture-scene').addEventListener('click', () => {
  presenter.captureCurrentView();
  showToast('🎬 Cena de câmera capturada');
});
document.getElementById('btn-zoom-in').addEventListener('click', () =>
  canvas.zoomAt(canvas.width / 2, canvas.height / 2, 1.2)
);
document.getElementById('btn-zoom-out').addEventListener('click', () =>
  canvas.zoomAt(canvas.width / 2, canvas.height / 2, 0.82)
);
document.getElementById('btn-zoom-fit').addEventListener('click', () =>
  canvas.fitBounds(workspace.nodes)
);

const btnSfx = document.getElementById('btn-sfx');
btnSfx.addEventListener('click', () => {
  sfx.enabled = !sfx.enabled;
  btnSfx.classList.toggle('active', sfx.enabled);
  btnSfx.textContent = sfx.enabled ? '🔊' : '🔇';
  if (sfx.enabled) sfx.playClick();
});

function toggleTheme() {
  const html = document.documentElement;
  const next = html.dataset.theme === 'light' ? 'dark' : 'light';
  html.dataset.theme = next;
  localStorage.setItem('synapse_theme', next);
  evaluateGraph();
  sfx.playClick();
}
document.getElementById('btn-theme').addEventListener('click', toggleTheme);
const savedTheme = localStorage.getItem('synapse_theme');
if (savedTheme) document.documentElement.dataset.theme = savedTheme;

// ================= COMMAND PALETTE =================
const palette = new CommandPalette({
  overlayEl: document.getElementById('palette-overlay'),
  inputEl: document.getElementById('palette-input'),
  listEl: document.getElementById('palette-list'),
  actions: {
    getNodes: () => workspace.nodes,
    createNodeAtCenter: (t) => createNodeAtCenter(t),
    focusNode: (id) => {
      const n = workspace.nodes.find((x) => x.id === id);
      if (n) {
        selectedNodeIds = new Set([n.id]);
        syncSelectionClasses();
        canvas.focusNode(n, 1.0);
        sfx.playCamera();
      }
    },
    toggleSynapses,
    autoLayout,
    fitAll: () => canvas.fitBounds(workspace.nodes),
    startPresentation: () => presenter.start(),
    toggleTheme,
    exportJson,
  },
});

document.getElementById('btn-palette').addEventListener('click', () => palette.open());

// ================= WORKSPACES & TEMPLATES MODAL =================
const wsModal = document.getElementById('ws-modal');
const templatesGrid = document.getElementById('templates-grid');
const savedWsList = document.getElementById('saved-ws-list');

async function openWorkspacesModal() {
  wsModal.classList.add('open');

  // Render Templates
  templatesGrid.innerHTML = Object.values(TEMPLATES)
    .map(
      (t) => `
      <button class="tpl-card" data-tpl="${t.id}">
        <strong>${t.name}</strong>
        <p>${t.description}</p>
      </button>`
    )
    .join('');

  templatesGrid.querySelectorAll('.tpl-card').forEach((card) => {
    card.addEventListener('click', () => {
      const tpl = TEMPLATES[card.dataset.tpl];
      if (!tpl) return;
      wsModal.classList.remove('open');
      loadWorkspaceObject(tpl.data());
      sfx.playChime();
      showToast(`✦ Universo "${tpl.name}" carregado!`);
    });
  });

  // Fetch saved workspaces from disk
  savedWsList.innerHTML = '<div class="muted">Carregando workspaces do disco...</div>';
  try {
    const resp = await fetch('/api/workspaces');
    const { workspaces } = await resp.json();
    if (!workspaces.length) {
      savedWsList.innerHTML = '<div class="muted">Nenhum workspace salvo ainda.</div>';
      return;
    }
    savedWsList.innerHTML = workspaces
      .map(
        (w) => `
        <div class="saved-ws-row">
          <div class="saved-ws-meta">
            <strong>${w.name}</strong>
            <small>${w.nodesCount} blocos • ${w.edgesCount} fluxos • ${w.scenesCount} cenas</small>
          </div>
          <div class="saved-ws-actions">
            <button class="mini-btn accent" data-ws-open="${w.id}">Abrir</button>
            <button class="mini-btn danger" data-ws-del="${w.id}">Excluir</button>
          </div>
        </div>`
      )
      .join('');

    savedWsList.querySelectorAll('[data-ws-open]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const r = await fetch(`/api/workspaces/${encodeURIComponent(btn.dataset.wsOpen)}`);
        if (r.ok) {
          const data = await r.json();
          wsModal.classList.remove('open');
          loadWorkspaceObject(data);
          showToast(`◈ "${data.name}" aberto`);
        }
      });
    });

    savedWsList.querySelectorAll('[data-ws-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await fetch(`/api/workspaces/${encodeURIComponent(btn.dataset.wsDel)}`, { method: 'DELETE' });
        openWorkspacesModal();
      });
    });
  } catch {
    savedWsList.innerHTML = '<div class="muted">Servidor de arquivos indisponível.</div>';
  }
}

document.getElementById('btn-workspaces').addEventListener('click', openWorkspacesModal);
document.getElementById('ws-modal-close').addEventListener('click', () => wsModal.classList.remove('open'));
wsModal.addEventListener('click', (e) => {
  if (e.target === wsModal) wsModal.classList.remove('open');
});

function exportJson() {
  const blob = new Blob([JSON.stringify(workspace, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${(workspace.id || 'synapse-workspace')}.synapse.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('↓ Workspace exportado em JSON');
}

document.getElementById('btn-export-json').addEventListener('click', exportJson);
document.getElementById('input-import-json').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data.nodes)) throw new Error('JSON inválido');
    wsModal.classList.remove('open');
    loadWorkspaceObject(data);
    showToast(`↑ "${data.name || file.name}" importado!`);
  } catch {
    showToast('⚠ Arquivo JSON incompatível');
  }
  e.target.value = '';
});

// ================= GLOBAL KEYBOARD SHORTCUTS =================
window.addEventListener('keydown', (e) => {
  const inField = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    palette.toggle();
    return;
  }

  if (e.key === 'F5') {
    e.preventDefault();
    presenter.presenting ? presenter.stop() : presenter.start();
    return;
  }

  if (presenter.presenting) {
    if (e.key === 'Escape') presenter.stop();
    else if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); presenter.next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); presenter.prev(); }
    return;
  }

  if (e.key === 'Escape') {
    palette.close();
    wsModal.classList.remove('open');
    return;
  }

  if (inField) return;

  if (e.code === 'Space') spacePressed = true;

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    e.shiftKey ? redo() : undo();
  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
    e.preventDefault();
    redo();
  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
    e.preventDefault();
    duplicateNodes([...selectedNodeIds]);
  } else if (e.key === 'Delete' || e.key === 'Backspace') {
    if (canvas.selectedEdgeId) {
      snapshot();
      workspace.edges = workspace.edges.filter((ed) => ed.id !== canvas.selectedEdgeId);
      canvas.selectedEdgeId = null;
      evaluateGraph();
      scheduleSave();
      showToast('✂ Cabo desconectado');
    } else if (selectedNodeIds.size) {
      deleteNodes([...selectedNodeIds]);
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') spacePressed = false;
});

// ================= BOOT =================
canvas.startLoop();
loadInitialWorkspace();
