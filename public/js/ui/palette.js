// Raycast-style Command Palette (Ctrl+K) with Semantic Node Search & Instant Actions

import { NODE_TYPES } from '../nodes/registry.js';
import { semanticSearchNodes } from '../engine/semantic.js';

export class CommandPalette {
  constructor({ overlayEl, inputEl, listEl, actions }) {
    this.overlayEl = overlayEl;
    this.inputEl = inputEl;
    this.listEl = listEl;
    this.actions = actions;
    this.isOpen = false;
    this.items = [];
    this.activeIdx = 0;

    this.inputEl.addEventListener('input', () => this.render());
    this.inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        this.activeIdx = (this.activeIdx + 1) % Math.max(1, this.items.length);
        this._highlight();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        this.activeIdx = (this.activeIdx - 1 + Math.max(1, this.items.length)) % Math.max(1, this.items.length);
        this._highlight();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        this.execute(this.activeIdx);
      } else if (e.key === 'Escape') {
        this.close();
      }
    });

    this.overlayEl.addEventListener('click', (e) => {
      if (e.target === this.overlayEl) this.close();
    });
  }

  open() {
    this.isOpen = true;
    this.overlayEl.classList.add('open');
    this.inputEl.value = '';
    this.activeIdx = 0;
    this.render();
    setTimeout(() => this.inputEl.focus(), 15);
  }

  close() {
    this.isOpen = false;
    this.overlayEl.classList.remove('open');
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  render() {
    const q = this.inputEl.value.trim();
    const qLow = q.toLowerCase();
    const nodes = this.actions.getNodes();
    const items = [];

    // 1. Create Node commands
    Object.values(NODE_TYPES).forEach((def) => {
      const text = `Criar ${def.label} ${def.description}`.toLowerCase();
      if (!qLow || text.includes(qLow)) {
        items.push({
          group: 'Criar Bloco Vivo',
          icon: def.icon,
          color: def.color,
          title: `Criar ${def.label}`,
          subtitle: def.description,
          run: () => this.actions.createNodeAtCenter(def.type),
        });
      }
    });

    // 2. Semantic Search across existing nodes on canvas
    const matchedNodes = semanticSearchNodes(q, nodes).slice(0, 6);
    matchedNodes.forEach(({ node }) => {
      const def = NODE_TYPES[node.type] || { icon: '●', color: '#38bdf8', label: node.type };
      items.push({
        group: 'Ir para Nó no Canvas',
        icon: def.icon,
        color: def.color,
        title: node.title || def.label,
        subtitle: `Focar câmera em ${def.label}`,
        run: () => this.actions.focusNode(node.id),
      });
    });

    // 3. System & Spatial Actions
    const sysActions = [
      { title: 'Descobrir Sinapses Semânticas (IA Local)', subtitle: 'Encontra conexões ocultas via TF-IDF + Cosseno', icon: '✦', color: '#facc15', run: () => this.actions.toggleSynapses() },
      { title: 'Auto-Organizar em Fluxo (DAG)', subtitle: 'Alinha nós da esquerda para a direita por dependência', icon: '⇶', color: '#38bdf8', run: () => this.actions.autoLayout('dag') },
      { title: 'Auto-Organizar em Grade Limpa', subtitle: 'Distribui todos os nós em grade uniforme', icon: '⊞', color: '#10b981', run: () => this.actions.autoLayout('grid') },
      { title: 'Enquadrar Tudo na Tela', subtitle: 'Ajusta zoom para visualizar todo o universo', icon: '⊡', color: '#a855f7', run: () => this.actions.fitAll() },
      { title: 'Iniciar Apresentação Cinematográfica (F5)', subtitle: 'Voa suavemente entre as cenas gravadas', icon: '▶', color: '#f43f5e', run: () => this.actions.startPresentation() },
      { title: 'Alternar Tema Claro / Escuro', subtitle: 'Obsidian Aurora ↔ Porcelain Studio', icon: '◐', color: '#94a3b8', run: () => this.actions.toggleTheme() },
      { title: 'Exportar Workspace (.json)', subtitle: 'Baixa uma cópia portátil do universo atual', icon: '↓', color: '#06b6d4', run: () => this.actions.exportJson() },
    ];

    sysActions.forEach((act) => {
      if (!qLow || `${act.title} ${act.subtitle}`.toLowerCase().includes(qLow)) {
        items.push({ group: 'Ações Espaciais', ...act });
      }
    });

    this.items = items;
    this.activeIdx = 0;

    if (!items.length) {
      this.listEl.innerHTML = '<div class="palette-empty">Nenhum comando ou nó encontrado.</div>';
      return;
    }

    let lastGroup = '';
    this.listEl.innerHTML = items
      .map((item, idx) => {
        const groupHeader =
          item.group !== lastGroup
            ? `<div class="palette-group">${item.group}</div>`
            : '';
        lastGroup = item.group;
        return `${groupHeader}
          <button class="palette-item ${idx === 0 ? 'active' : ''}" data-pidx="${idx}">
            <span class="palette-icon" style="color:${item.color}">${item.icon}</span>
            <span class="palette-text">
              <strong>${item.title}</strong>
              <small>${item.subtitle}</small>
            </span>
          </button>`;
      })
      .join('');

    this.listEl.querySelectorAll('.palette-item').forEach((btn) => {
      btn.addEventListener('click', () => this.execute(Number(btn.dataset.pidx)));
      btn.addEventListener('mouseenter', () => {
        this.activeIdx = Number(btn.dataset.pidx);
        this._highlight();
      });
    });
  }

  _highlight() {
    this.listEl.querySelectorAll('.palette-item').forEach((el, idx) => {
      el.classList.toggle('active', idx === this.activeIdx);
      if (idx === this.activeIdx) el.scrollIntoView({ block: 'nearest' });
    });
  }

  execute(idx) {
    const item = this.items[idx];
    if (!item) return;
    this.close();
    item.run();
  }
}
