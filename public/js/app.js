// SYNAPSE Studio — Main Application Controller

import { SpatialCanvas } from './engine/canvas.js';
import { GraphEngine } from './engine/graph.js';
import { discoverSynapses } from './engine/semantic.js';
import { sfx } from './engine/audio.js';
import { NODE_TYPES, NODE_COLORS } from './nodes/registry.js';
import { renderNodeContent, refreshDownstreamView } from './nodes/renderers.js';
import { CommandPalette } from './ui/palette.js';
import { CinematicPresenter } from './ui/presenter.js';
import { TEMPLATES, RECIPES } from './ui/templates.js';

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
const btnUndo = document.getElementById('btn-undo');
const btnRedo = document.getElementById('btn-redo');
const quickPopoverEl = document.getElementById('quick-popover');
const quickstartBarEl = document.getElementById('quickstart-bar');
const helpModalEl = document.getElementById('help-modal');

const completedMissions = new Set();
function completeMission(key) {
  if (completedMissions.has(key)) return;
  completedMissions.add(key);
  const el = quickstartBarEl?.querySelector(`[data-qs="${key}"]`);
  if (el) {
    el.classList.add('done');
    const badge = el.querySelector('.qs-check');
    if (badge) badge.textContent = '✓';
  }
  if (completedMissions.size === 3) {
    sfx.playChime();
    showToast('🎉 Parabéns! Você dominou o SYNAPSE!');
  }
}

function syncHistoryButtons() {
  if (btnUndo) btnUndo.disabled = undoStack.length === 0;
  if (btnRedo) btnRedo.disabled = redoStack.length === 0;
}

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
  syncHistoryButtons();
}

function undo() {
  if (!undoStack.length) return;
  redoStack.push(JSON.stringify({ nodes: workspace.nodes, edges: workspace.edges, scenes: workspace.scenes }));
  const prev = JSON.parse(undoStack.pop());
  workspace.nodes = prev.nodes;
  workspace.edges = prev.edges;
  workspace.scenes = prev.scenes || [];
  renderAll();
  syncHistoryButtons();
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
  syncHistoryButtons();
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
    const changed = workspace.nodes.find((n) => n.id === nodeId);
    if (changed?.type === 'neural') completeMission('neural');
    if (changed?.type === 'data' && changed.config?.mode === 'sliders') completeMission('slider');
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
    ${def.hasOutput ? '<button class="port-quick-add" title="Conectar próximo bloco em 1 clique">+</button>' : ''}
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
    <div class="node-flow-bar">
      <span class="flow-pill" data-flow-in></span>
      <span class="flow-pill" data-flow-out></span>
    </div>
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

  // Smart "+" Quick-Connect button on right edge
  const quickAddBtn = card.querySelector('.port-quick-add');
  if (quickAddBtn) {
    quickAddBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    quickAddBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const r = quickAddBtn.getBoundingClientRect();
      openSmartConnectPopover(node, r.right + 10, r.top - 10);
    });
  }

  // Wire dragging from output port
  const portOut = card.querySelector('.port-out');
  if (portOut) {
    portOut.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      closeQuickPopover();
      portOut.classList.add('port-active');
      worldEl.classList.add('is-connecting');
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
        worldEl.classList.remove('is-connecting');
        const target = document.elementFromPoint(ev.clientX, ev.clientY);
        const targetCard = target?.closest('.node-card');
        if (targetCard && targetCard.dataset.id !== node.id) {
          const toId = targetCard.dataset.id;
          const toNode = workspace.nodes.find((n) => n.id === toId);
          if (toNode && NODE_TYPES[toNode.type]?.hasInput) {
            connectNodes(node.id, toId);
          } else {
            showToast('Este bloco não aceita entrada — conecte a um bloco com porta à esquerda');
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
  updateNodeFlowBar(card, node);
  return card;
}

function updateNodeFlowBar(card, node) {
  const def = NODE_TYPES[node.type];
  const inCount = workspace.edges.filter((e) => e.to === node.id).length;
  const outCount = workspace.edges.filter((e) => e.from === node.id).length;
  const inEl = card.querySelector('[data-flow-in]');
  const outEl = card.querySelector('[data-flow-out]');

  if (inEl) {
    if (!def?.hasInput) {
      inEl.textContent = '◈ Origem de fluxo';
      inEl.className = 'flow-pill';
    } else if (inCount > 0) {
      inEl.textContent = `← Recebendo (${inCount})`;
      inEl.className = 'flow-pill connected';
    } else {
      inEl.textContent = '○ Sem entrada';
      inEl.className = 'flow-pill';
    }
  }

  if (outEl) {
    if (!def?.hasOutput) {
      outEl.textContent = '◉ Destino final';
      outEl.className = 'flow-pill';
    } else if (outCount > 0) {
      outEl.textContent = `→ Enviando (${outCount})`;
      outEl.className = 'flow-pill connected';
    } else {
      outEl.innerHTML = `<button class="flow-add-link" data-flow-add>+ Conectar</button>`;
      outEl.className = 'flow-pill';
      outEl.querySelector('[data-flow-add]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        const r = e.currentTarget.getBoundingClientRect();
        openSmartConnectPopover(node, r.right + 10, r.top - 120);
      });
    }
  }
}

function refreshAllFlowBars() {
  for (const n of workspace.nodes) {
    const card = worldEl.querySelector(`.node-card[data-id="${n.id}"]`);
    if (card) updateNodeFlowBar(card, n);
  }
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
  refreshAllFlowBars();
  completeMission('connect');
  scheduleSave();
  showToast('⚡ Fluxo conectado ao vivo!');
}

function disconnectEdge(edgeId) {
  snapshot();
  workspace.edges = workspace.edges.filter((ed) => ed.id !== edgeId);
  if (canvas.selectedEdgeId === edgeId) canvas.selectedEdgeId = null;
  if (canvas.hoveredEdgeId === edgeId) canvas.hoveredEdgeId = null;
  sfx.playClick();
  evaluateGraph();
  refreshAllFlowBars();
  scheduleSave();
  showToast('✂ Cabo desconectado');
}

function createConnectedNode(sourceNode, targetType) {
  const def = NODE_TYPES[targetType];
  if (!def) return;
  // Place cleanly to the right of sourceNode, offsetting Y if siblings exist
  const existingOut = workspace.edges.filter((e) => e.from === sourceNode.id).length;
  const nx = Math.round(sourceNode.x + (sourceNode.width || 350) + 95);
  const ny = Math.round(sourceNode.y + existingOut * 280);
  const newNode = createNode(targetType, nx + def.defaultWidth / 2, ny + 120);
  if (newNode) {
    newNode.x = nx;
    newNode.y = ny;
    const card = worldEl.querySelector(`.node-card[data-id="${newNode.id}"]`);
    if (card) {
      card.style.left = `${nx}px`;
      card.style.top = `${ny}px`;
    }
    connectNodes(sourceNode.id, newNode.id);
    canvas.focusNode(newNode, Math.min(1, Math.max(0.82, canvas.zoom)), 520);
  }
}

function insertRecipeAt(recipe, worldX, worldY) {
  snapshot();
  const uid = Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 4);
  const built = recipe.build(Math.round(worldX - 240), Math.round(worldY - 120), uid);
  for (const n of built.nodes) workspace.nodes.push(n);
  for (const e of built.edges) workspace.edges.push(e);
  selectedNodeIds = new Set(built.nodes.map((n) => n.id));
  evaluateGraph();
  for (const n of built.nodes) {
    worldEl.appendChild(createNodeElement(n));
  }
  syncSelectionClasses();
  refreshAllFlowBars();
  sfx.playChime();
  canvas.fitBounds(built.nodes, 140, 560);
  scheduleSave();
  showToast(`⚡ Receita "${recipe.name}" inserida!`);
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

  // Check click on floating ✕ disconnect button on hovered/selected wire
  const delEdgeId = canvas.hitTestEdgeDelete(sx, sy);
  if (delEdgeId) {
    disconnectEdge(delEdgeId);
    return;
  }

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
    showToast('Clique no ✕ do cabo ou aperte Delete para desconectar');
    return;
  }

  closeQuickPopover();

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
    viewportEl.style.cursor = '';
    return;
  }
  const rect = viewportEl.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  const overDel = canvas.hitTestEdgeDelete(sx, sy);
  if (overDel) {
    viewportEl.style.cursor = 'pointer';
    return;
  }
  const overEdge = canvas.hitTestEdge(sx, sy);
  canvas.hoveredEdgeId = overEdge;
  viewportEl.style.cursor = overEdge || canvas.hitTestSynapse(sx, sy) ? 'pointer' : '';
});

// Double-click or right-click on empty canvas to create block / recipe right under cursor
viewportEl.addEventListener('dblclick', (e) => {
  if (e.target.closest('.node-card')) return;
  const rect = viewportEl.getBoundingClientRect();
  const worldPt = canvas.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
  openCanvasQuickAddPopover(e.clientX, e.clientY, worldPt.x, worldPt.y, 'blocks');
});

viewportEl.addEventListener('contextmenu', (e) => {
  if (e.target.closest('.node-card')) return;
  e.preventDefault();
  const rect = viewportEl.getBoundingClientRect();
  const worldPt = canvas.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
  openCanvasQuickAddPopover(e.clientX, e.clientY, worldPt.x, worldPt.y, 'blocks');
});

// ================= FLOATING QUICK POPOVER (SMART CONNECT, CANVAS MENU, RECIPES) =================
function positionPopover(screenX, screenY) {
  const pw = 285;
  const ph = 390;
  const left = Math.max(12, Math.min(window.innerWidth - pw - 12, screenX));
  const top = Math.max(72, Math.min(window.innerHeight - ph - 12, screenY));
  quickPopoverEl.style.left = `${left}px`;
  quickPopoverEl.style.top = `${top}px`;
  quickPopoverEl.classList.add('open');
  quickPopoverEl.setAttribute('aria-hidden', 'false');
}

function closeQuickPopover() {
  quickPopoverEl.classList.remove('open');
  quickPopoverEl.setAttribute('aria-hidden', 'true');
}

function openSmartConnectPopover(sourceNode, screenX, screenY) {
  const srcDef = NODE_TYPES[sourceNode.type];
  const recommended = (srcDef?.suggestedNext || [])
    .map((t) => NODE_TYPES[t])
    .filter((d) => d && d.hasInput);
  const others = Object.values(NODE_TYPES).filter(
    (d) => d.hasInput && !recommended.some((r) => r.type === d.type)
  );

  const renderItem = (d) => `
    <button class="qp-item" data-qtype="${d.type}">
      <span class="qp-icon" style="color:${d.color}">${d.icon}</span>
      <span class="qp-info">
        <strong>${d.label}</strong>
        <small>${d.description}</small>
      </span>
    </button>`;

  quickPopoverEl.innerHTML = `
    <div class="qp-header">
      <strong>＋ Conectar saída com...</strong>
      <button class="qs-close" data-qp-close>✕</button>
    </div>
    ${recommended.length ? `<div class="qp-section">Recomendados</div>${recommended.map(renderItem).join('')}` : ''}
    ${others.length ? `<div class="qp-section">Outros blocos compatíveis</div>${others.map(renderItem).join('')}` : ''}
  `;

  positionPopover(screenX, screenY);
  quickPopoverEl.querySelector('[data-qp-close]')?.addEventListener('click', closeQuickPopover);
  quickPopoverEl.querySelectorAll('[data-qtype]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetType = btn.dataset.qtype;
      closeQuickPopover();
      createConnectedNode(sourceNode, targetType);
    });
  });
}

function openCanvasQuickAddPopover(screenX, screenY, worldX, worldY, initialTab = 'blocks') {
  const renderTab = (tab) => {
    const bodyHtml =
      tab === 'recipes'
        ? `<div class="qp-section">Mini-fluxos prontos em 1 clique</div>
           ${RECIPES.map(
             (r) => `
             <button class="qp-item" data-qrecipe="${r.id}">
               <span class="qp-icon" style="color:${r.color}">${r.icon}</span>
               <span class="qp-info">
                 <strong>${r.name}</strong>
                 <small>${r.description}</small>
               </span>
             </button>`
           ).join('')}`
        : `<div class="qp-section">Criar bloco neste ponto</div>
           ${Object.values(NODE_TYPES)
             .map(
               (d) => `
             <button class="qp-item" data-qcreate="${d.type}">
               <span class="qp-icon" style="color:${d.color}">${d.icon}</span>
               <span class="qp-info">
                 <strong>${d.label}</strong>
                 <small>${d.description}</small>
               </span>
             </button>`
             )
             .join('')}`;

    quickPopoverEl.innerHTML = `
      <div class="qp-header">
        <div class="qp-tabs">
          <button class="mini-btn ${tab === 'blocks' ? 'active' : ''}" data-qptab="blocks">Blocos</button>
          <button class="mini-btn ${tab === 'recipes' ? 'active' : ''}" data-qptab="recipes">⚡ Receitas</button>
        </div>
        <button class="qs-close" data-qp-close>✕</button>
      </div>
      ${bodyHtml}
    `;

    quickPopoverEl.querySelector('[data-qp-close]')?.addEventListener('click', closeQuickPopover);
    quickPopoverEl.querySelectorAll('[data-qptab]').forEach((b) => {
      b.addEventListener('click', () => renderTab(b.dataset.qptab));
    });
    quickPopoverEl.querySelectorAll('[data-qcreate]').forEach((b) => {
      b.addEventListener('click', () => {
        const type = b.dataset.qcreate;
        closeQuickPopover();
        createNode(type, worldX, worldY);
        showToast(`${NODE_TYPES[type].icon} ${NODE_TYPES[type].label} criado`);
      });
    });
    quickPopoverEl.querySelectorAll('[data-qrecipe]').forEach((b) => {
      b.addEventListener('click', () => {
        const rec = RECIPES.find((r) => r.id === b.dataset.qrecipe);
        closeQuickPopover();
        if (rec) insertRecipeAt(rec, worldX, worldY);
      });
    });
  };

  renderTab(initialTab);
  positionPopover(screenX, screenY);
}

window.addEventListener('pointerdown', (e) => {
  if (quickPopoverEl.classList.contains('open') && !e.target.closest('#quick-popover') && !e.target.closest('.port-quick-add') && !e.target.closest('#btn-recipes')) {
    closeQuickPopover();
  }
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
btnUndo?.addEventListener('click', undo);
btnRedo?.addEventListener('click', redo);

document.getElementById('btn-recipes')?.addEventListener('click', (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  const center = canvas.screenToWorld(canvas.width / 2, canvas.height / 2);
  openCanvasQuickAddPopover(r.right + 12, r.top, center.x, center.y, 'recipes');
});

// ================= HELP MODAL & QUICKSTART MISSIONS + LIVE DEMO =================
function openHelpModal() {
  helpModalEl?.classList.add('open');
}
function closeHelpModal() {
  helpModalEl?.classList.remove('open');
}
document.getElementById('btn-help')?.addEventListener('click', openHelpModal);
document.getElementById('help-modal-close')?.addEventListener('click', closeHelpModal);
helpModalEl?.addEventListener('click', (e) => {
  if (e.target === helpModalEl) closeHelpModal();
});
document.getElementById('btn-help-reopen-qs')?.addEventListener('click', () => {
  closeHelpModal();
  quickstartBarEl?.classList.remove('hidden');
});
document.getElementById('btn-help-demo')?.addEventListener('click', () => {
  closeHelpModal();
  runLiveDemo();
});

document.getElementById('btn-qs-close')?.addEventListener('click', () => {
  quickstartBarEl?.classList.add('hidden');
});

function spotlightElement(el) {
  if (!el) return;
  el.classList.remove('pulse-spotlight');
  void el.offsetWidth;
  el.classList.add('pulse-spotlight');
}

quickstartBarEl?.querySelectorAll('[data-qs]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.dataset.qs;
    if (key === 'neural') {
      const nn = workspace.nodes.find((n) => n.type === 'neural') || createNodeAtCenter('neural');
      canvas.focusNode(nn, 1.0, 560);
      setTimeout(() => {
        const playBtn = worldEl.querySelector(`.node-card[data-id="${nn.id}"] [data-action="toggle"]`);
        spotlightElement(playBtn);
      }, 420);
      showToast('◎ Clique em "▶ Treinar" na Rede Neural!');
    } else if (key === 'slider') {
      const sl = workspace.nodes.find((n) => n.type === 'data' && n.config?.mode === 'sliders')
        || workspace.nodes.find((n) => n.type === 'data')
        || createNodeAtCenter('data');
      canvas.focusNode(sl, 0.94, 560);
      setTimeout(() => {
        const range = worldEl.querySelector(`.node-card[data-id="${sl.id}"] .live-range`);
        spotlightElement(range);
      }, 420);
      showToast('◈ Arraste qualquer slider e veja o gráfico mudar ao vivo!');
    } else if (key === 'connect') {
      const target = workspace.nodes.find((n) => NODE_TYPES[n.type]?.hasOutput);
      if (target) {
        canvas.focusNode(target, 0.96, 540);
        setTimeout(() => {
          const addBtn = worldEl.querySelector(`.node-card[data-id="${target.id}"] .port-quick-add`);
          spotlightElement(addBtn);
          if (addBtn) {
            const r = addBtn.getBoundingClientRect();
            openSmartConnectPopover(target, r.right + 10, r.top - 10);
          }
        }, 560);
        showToast('＋ Escolha um bloco no menu para conectar em 1 clique!');
      }
    }
  });
});

let demoAbort = null;
const btnLiveDemo = document.getElementById('btn-live-demo');

async function runLiveDemo() {
  if (demoAbort) {
    demoAbort.cancelled = true;
    demoAbort = null;
    if (btnLiveDemo) {
      btnLiveDemo.textContent = '⚡ Demo ao Vivo';
      btnLiveDemo.classList.remove('running');
    }
    showToast('Demo pausada');
    return;
  }

  const token = { cancelled: false };
  demoAbort = token;
  if (btnLiveDemo) {
    btnLiveDemo.textContent = '■ Parar Demo';
    btnLiveDemo.classList.add('running');
  }
  const wait = (ms) => new Promise((res) => setTimeout(res, ms));

  try {
    // 1. Focus Neural Network + Train live
    const nn = workspace.nodes.find((n) => n.type === 'neural');
    if (nn && !token.cancelled) {
      showToast('⚡ Demo 1/3: Treinando Rede Neural ao vivo...');
      canvas.flyTo(canvas.width / 2 - (nn.x + 360) * 0.88, canvas.height / 2 - (nn.y + 160) * 0.88, 0.88, 700);
      await wait(750);
      if (!token.cancelled && !runtime.neuralTimers.has(nn.id)) {
        worldEl.querySelector(`.node-card[data-id="${nn.id}"] [data-action="toggle"]`)?.click();
      }
      await wait(2400);
      if (runtime.neuralTimers.has(nn.id)) {
        worldEl.querySelector(`.node-card[data-id="${nn.id}"] [data-action="toggle"]`)?.click();
      }
    }

    // 2. Focus Sliders -> Code -> Chart and animate a slider
    const sl = workspace.nodes.find((n) => n.type === 'data' && n.config?.mode === 'sliders');
    if (sl && !token.cancelled) {
      showToast('⚡ Demo 2/3: Fluxo reativo em tempo real...');
      canvas.flyTo(canvas.width / 2 - (sl.x + 480) * 0.78, canvas.height / 2 - (sl.y + 150) * 0.78, 0.78, 700);
      await wait(750);
      const ranges = worldEl.querySelectorAll(`.node-card[data-id="${sl.id}"] .live-range`);
      for (const val of [45, 96, 62, 88]) {
        if (token.cancelled) break;
        if (ranges[0]) {
          ranges[0].value = String(val);
          ranges[0].dispatchEvent(new Event('input', { bubbles: true }));
        }
        await wait(360);
      }
    }

    // 3. Reveal Semantic Synapses & Fit full universe
    if (!token.cancelled) {
      showToast('⚡ Demo 3/3: Revelando Sinapses Semânticas (TF-IDF)...');
      if (!canvas.showSynapses) toggleSynapses();
      canvas.fitBounds(workspace.nodes, 95, 850);
      await wait(1400);
      showToast('✦ Demo concluída! Agora clique em qualquer bloco ou "+" para criar.');
    }
  } finally {
    if (demoAbort === token) {
      demoAbort = null;
      if (btnLiveDemo) {
        btnLiveDemo.textContent = '⚡ Demo ao Vivo';
        btnLiveDemo.classList.remove('running');
      }
    }
  }
}

btnLiveDemo?.addEventListener('click', runLiveDemo);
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
    closeHelpModal();
    closeQuickPopover();
    if (demoAbort) runLiveDemo();
    return;
  }

  if (inField) return;

  if (e.key === '?' || (e.shiftKey && e.key === '/')) {
    e.preventDefault();
    openHelpModal();
    return;
  }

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
      disconnectEdge(canvas.selectedEdgeId);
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
