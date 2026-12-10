// Modular Interactive Renderers for all 9 Living Reactive Node Types

import { NeuralNetwork } from '../engine/neural.js';
import { runLocalAgent } from '../engine/semantic.js';
import { DataSonifier, speakText, stopSpeech, sfx } from '../engine/audio.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Lightweight safe Markdown renderer with interactive checkboxes
function renderMarkdown(md) {
  const lines = String(md || '').split('\n');
  let html = '';
  let inList = false;
  let inCode = false;
  let checkIndex = 0;

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];

    if (line.trim().startsWith('```')) {
      if (inCode) {
        html += '</code></pre>';
        inCode = false;
      } else {
        if (inList) { html += '</ul>'; inList = false; }
        html += '<pre class="md-code"><code>';
        inCode = true;
      }
      continue;
    }

    if (inCode) {
      html += escapeHtml(line) + '\n';
      continue;
    }

    const checkMatch = line.match(/^\s*[-*]\s+\[([ xX])\]\s+(.*)$/);
    if (checkMatch) {
      if (!inList) { html += '<ul class="md-checklist">'; inList = true; }
      const checked = checkMatch[1].toLowerCase() === 'x';
      html += `<li class="md-check-item ${checked ? 'is-done' : ''}">
        <label><input type="checkbox" data-md-check="${checkIndex}" ${checked ? 'checked' : ''} /> <span>${formatInline(checkMatch[2])}</span></label>
      </li>`;
      checkIndex++;
      continue;
    }

    const bulletMatch = line.match(/^\s*[-*]\s+(.*)$/);
    if (bulletMatch) {
      if (!inList) { html += '<ul class="md-list">'; inList = true; }
      html += `<li>${formatInline(bulletMatch[1])}</li>`;
      continue;
    }

    if (inList) { html += '</ul>'; inList = false; }

    if (line.startsWith('### ')) {
      html += `<h4>${formatInline(line.slice(4))}</h4>`;
    } else if (line.startsWith('## ')) {
      html += `<h3>${formatInline(line.slice(3))}</h3>`;
    } else if (line.startsWith('# ')) {
      html += `<h2>${formatInline(line.slice(2))}</h2>`;
    } else if (line.startsWith('> ')) {
      html += `<blockquote>${formatInline(line.slice(2))}</blockquote>`;
    } else if (line.trim() === '') {
      html += '<div class="md-spacer"></div>';
    } else {
      html += `<p>${formatInline(line)}</p>`;
    }
  }

  if (inList) html += '</ul>';
  if (inCode) html += '</code></pre>';
  return html;
}

function formatInline(text) {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code class="md-inline-code">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
}

// ==========================================
// 1. NOTE NODE
// ==========================================
function renderNoteBody(node, container, ctx) {
  const cfg = node.config;
  const output = ctx.graph.getOutput(node.id);
  const renderedText = output?.text ?? cfg.markdown ?? '';

  container.innerHTML = `
    <div class="node-toolbar">
      <button class="mini-btn ${!cfg.editing ? 'active' : ''}" data-action="view">Visualizar</button>
      <button class="mini-btn ${cfg.editing ? 'active' : ''}" data-action="edit">Editar MD</button>
      <span class="toolbar-hint" title="Use {{input}} ou chaves de nós conectados">{{variáveis}}</span>
    </div>
    ${
      cfg.editing
        ? `<textarea class="node-textarea" rows="7" placeholder="Escreva em Markdown... Use {{input}} para injetar dados conectados.">${escapeHtml(cfg.markdown || '')}</textarea>`
        : `<div class="md-preview">${renderMarkdown(renderedText)}</div>`
    }
  `;

  container.querySelector('[data-action="view"]')?.addEventListener('click', () => {
    cfg.editing = false;
    ctx.rerenderNode(node.id);
  });
  container.querySelector('[data-action="edit"]')?.addEventListener('click', () => {
    cfg.editing = true;
    ctx.rerenderNode(node.id);
    container.querySelector('textarea')?.focus();
  });

  const ta = container.querySelector('textarea');
  if (ta) {
    ta.addEventListener('input', () => {
      cfg.markdown = ta.value;
      ctx.onNodeDataChange(node.id, false);
    });
  }

  // Interactive checklist toggle inside Markdown preview
  container.querySelectorAll('input[data-md-check]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const targetIdx = Number(cb.dataset.mdCheck);
      let idx = 0;
      cfg.markdown = String(cfg.markdown || '')
        .split('\n')
        .map((line) => {
          if (/^\s*[-*]\s+\[([ xX])\]\s+/.test(line)) {
            if (idx === targetIdx) {
              idx++;
              return line.replace(/\[([ xX])\]/, cb.checked ? '[x]' : '[ ]');
            }
            idx++;
          }
          return line;
        })
        .join('\n');
      sfx.playClick();
      ctx.onNodeDataChange(node.id, true);
    });
  });
}

// ==========================================
// 2. DATA NODE (CSV/JSON + Live Sliders)
// ==========================================
function renderDataBody(node, container, ctx) {
  const cfg = node.config;
  const output = ctx.graph.getOutput(node.id);
  const rows = output?.rows || [];
  const cols = output?.columns || [];

  if (cfg.mode === 'sliders') {
    const sliders = cfg.sliders || [];
    container.innerHTML = `
      <div class="node-toolbar">
        <button class="mini-btn" data-mode="table">CSV / JSON</button>
        <button class="mini-btn active" data-mode="sliders">Controles Vivos</button>
        <button class="mini-btn accent" data-action="add-slider">+ Parâmetro</button>
      </div>
      <div class="sliders-stack">
        ${sliders
          .map(
            (s, i) => `
          <div class="slider-row">
            <div class="slider-meta">
              <span class="slider-label">${escapeHtml(s.label)}</span>
              <span class="slider-val" data-val-idx="${i}">${s.value}</span>
            </div>
            <input type="range" class="live-range" data-slider-idx="${i}" min="${s.min ?? 0}" max="${s.max ?? 100}" step="${s.step ?? 1}" value="${s.value}" />
          </div>`
          )
          .join('')}
      </div>
    `;

    container.querySelectorAll('.live-range').forEach((inp) => {
      inp.addEventListener('input', () => {
        const idx = Number(inp.dataset.sliderIdx);
        cfg.sliders[idx].value = Number(inp.value);
        const valEl = container.querySelector(`[data-val-idx="${idx}"]`);
        if (valEl) valEl.textContent = inp.value;
        ctx.onNodeDataChange(node.id, false);
      });
    });

    container.querySelector('[data-action="add-slider"]')?.addEventListener('click', () => {
      const n = (cfg.sliders?.length || 0) + 1;
      cfg.sliders = cfg.sliders || [];
      cfg.sliders.push({ key: `p${n}`, label: `Fator ${n}`, value: 50, min: 0, max: 100, step: 1 });
      ctx.onNodeDataChange(node.id, true);
    });
  } else {
    const previewRows = rows.slice(0, 5);
    container.innerHTML = `
      <div class="node-toolbar">
        <button class="mini-btn active" data-mode="table">CSV / JSON</button>
        <button class="mini-btn" data-mode="sliders">Controles Vivos</button>
        <span class="toolbar-badge">${rows.length} linhas</span>
      </div>
      <textarea class="node-textarea mono" rows="5" placeholder="CSV ou JSON...">${escapeHtml(cfg.rawData || '')}</textarea>
      ${
        cols.length
          ? `<div class="mini-table-wrap">
              <table class="mini-table">
                <thead><tr>${cols.slice(0, 4).map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead>
                <tbody>
                  ${previewRows
                    .map(
                      (r) =>
                        `<tr>${cols
                          .slice(0, 4)
                          .map((c) => `<td>${escapeHtml(r[c])}</td>`)
                          .join('')}</tr>`
                    )
                    .join('')}
                </tbody>
              </table>
            </div>`
          : ''
      }
    `;

    const ta = container.querySelector('textarea');
    ta?.addEventListener('input', () => {
      cfg.rawData = ta.value;
      ctx.onNodeDataChange(node.id, false);
    });
  }

  container.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cfg.mode = btn.dataset.mode;
      ctx.onNodeDataChange(node.id, true);
    });
  });
}

// ==========================================
// 3. CHART NODE (Live HiDPI Canvas Charts)
// ==========================================
function drawChart(canvas, payload, chartType) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const isLight = document.documentElement.dataset.theme === 'light';
  const rows = payload?.rows || [];
  const cols = payload?.columns || [];

  if (!rows.length) {
    ctx.fillStyle = isLight ? 'rgba(15,23,42,0.45)' : 'rgba(148,163,184,0.6)';
    ctx.font = '500 13px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Conecte Dados, Código, Neural ou NLP aqui', w / 2, h / 2);
    return;
  }

  const labelCol = cols.find((c) => rows.some((r) => typeof r[c] === 'string')) || cols[0];
  const numericCols = cols.filter((c) => c !== labelCol && rows.some((r) => typeof r[c] === 'number'));
  const valueCols = numericCols.length ? numericCols.slice(0, 2) : cols.slice(0, 1);
  const palette = ['#38bdf8', '#a855f7', '#10b981', '#f59e0b'];

  const padL = 42, padR = 16, padT = 20, padB = 34;
  const pw = w - padL - padR;
  const ph = h - padT - padB;

  const allVals = rows.flatMap((r) => valueCols.map((c) => Number(r[c]) || 0));
  let maxVal = Math.max(...allVals, 1);
  let minVal = Math.min(...allVals, 0);
  if (minVal > 0) minVal = 0;
  const span = maxVal - minVal || 1;

  if (chartType === 'radar') {
    const cx = w / 2;
    const cy = h / 2 + 4;
    const rad = Math.min(w, h) * 0.36;
    const n = Math.max(3, Math.min(rows.length, 10));

    // Rings
    ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.1)' : 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1;
    for (let ring = 1; ring <= 4; ring++) {
      ctx.beginPath();
      const rr = (rad * ring) / 4;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    const col = valueCols[0];
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      const v = (Number(rows[i][col]) || 0) / maxVal;
      const x = cx + Math.cos(a) * rad * Math.max(0.08, v);
      const y = cy + Math.sin(a) * rad * Math.max(0.08, v);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Axis labels
    ctx.fillStyle = isLight ? '#334155' : '#cbd5e1';
    ctx.font = '500 11px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      const lx = cx + Math.cos(a) * (rad + 18);
      const ly = cy + Math.sin(a) * (rad + 14);
      ctx.fillText(String(rows[i][labelCol] ?? i + 1).slice(0, 9), lx, ly);
    }
    return;
  }

  // Grid lines
  ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  ctx.fillStyle = isLight ? '#64748b' : '#94a3b8';
  ctx.font = '500 10px JetBrains Mono, monospace';
  ctx.textAlign = 'right';
  for (let g = 0; g <= 4; g++) {
    const gy = padT + (ph * g) / 4;
    const val = maxVal - (span * g) / 4;
    ctx.beginPath();
    ctx.moveTo(padL, gy);
    ctx.lineTo(w - padR, gy);
    ctx.stroke();
    ctx.fillText(val >= 100 ? Math.round(val) : val.toFixed(1), padL - 6, gy + 3);
  }

  if (chartType === 'bar') {
    const groupW = pw / Math.max(1, rows.length);
    const barW = Math.max(6, (groupW * 0.72) / valueCols.length);

    rows.forEach((r, i) => {
      valueCols.forEach((col, ci) => {
        const val = Number(r[col]) || 0;
        const bh = Math.max(2, ((val - minVal) / span) * ph);
        const bx = padL + i * groupW + groupW * 0.14 + ci * barW;
        const by = padT + ph - bh;

        const grad = ctx.createLinearGradient(0, by, 0, padT + ph);
        grad.addColorStop(0, palette[ci % palette.length]);
        grad.addColorStop(1, ci === 0 ? 'rgba(56,189,248,0.18)' : 'rgba(168,85,247,0.18)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(bx, by, barW - 2, bh, [5, 5, 0, 0]);
        ctx.fill();
      });

      if (rows.length <= 12 || i % Math.ceil(rows.length / 8) === 0) {
        ctx.fillStyle = isLight ? '#475569' : '#94a3b8';
        ctx.textAlign = 'center';
        ctx.fillText(
          String(r[labelCol] ?? i + 1).slice(0, 7),
          padL + i * groupW + groupW / 2,
          h - 12
        );
      }
    });
  } else if (chartType === 'line' || chartType === 'scatter') {
    valueCols.forEach((col, ci) => {
      const color = palette[ci % palette.length];
      const pts = rows.map((r, i) => ({
        x: padL + (rows.length === 1 ? pw / 2 : (i / (rows.length - 1)) * pw),
        y: padT + ph - (((Number(r[col]) || 0) - minVal) / span) * ph,
      }));

      if (chartType === 'line' && pts.length > 1) {
        const areaGrad = ctx.createLinearGradient(0, padT, 0, padT + ph);
        areaGrad.addColorStop(0, ci === 0 ? 'rgba(56,189,248,0.32)' : 'rgba(168,85,247,0.28)');
        areaGrad.addColorStop(1, 'rgba(56,189,248,0.0)');

        ctx.beginPath();
        ctx.moveTo(pts[0].x, padT + ph);
        pts.forEach((p) => ctx.lineTo(p.x, p.y));
        ctx.lineTo(pts[pts.length - 1].x, padT + ph);
        ctx.closePath();
        ctx.fillStyle = areaGrad;
        ctx.fill();

        ctx.beginPath();
        pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }

      pts.forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, chartType === 'scatter' ? 5 : 3.2, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = isLight ? '#ffffff' : '#0f172a';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });
    });

    // X labels
    ctx.fillStyle = isLight ? '#475569' : '#94a3b8';
    ctx.textAlign = 'center';
    const step = Math.max(1, Math.ceil(rows.length / 6));
    rows.forEach((r, i) => {
      if (i % step === 0 || i === rows.length - 1) {
        const lx = padL + (rows.length === 1 ? pw / 2 : (i / (rows.length - 1)) * pw);
        ctx.fillText(String(r[labelCol] ?? i + 1).slice(0, 7), lx, h - 12);
      }
    });
  }
}

function renderChartBody(node, container, ctx) {
  const cfg = node.config;
  const payload = ctx.graph.getOutput(node.id);

  container.innerHTML = `
    <div class="node-toolbar">
      ${[
        ['bar', 'Barras'],
        ['line', 'Linha'],
        ['scatter', 'Dispersão'],
        ['radar', 'Radar'],
      ]
        .map(
          ([k, label]) =>
            `<button class="mini-btn ${cfg.chartType === k ? 'active' : ''}" data-ctype="${k}">${label}</button>`
        )
        .join('')}
    </div>
    <canvas class="chart-canvas" width="356" height="195"></canvas>
  `;

  const canvas = container.querySelector('canvas');
  drawChart(canvas, payload, cfg.chartType || 'bar');

  container.querySelectorAll('[data-ctype]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cfg.chartType = btn.dataset.ctype;
      sfx.playClick();
      ctx.rerenderNode(node.id);
    });
  });
}

// ==========================================
// 4. CODE NODE (Live JS Transform Sandbox)
// ==========================================
function renderCodeBody(node, container, ctx) {
  const cfg = node.config;
  const out = ctx.graph.getOutput(node.id);
  const preview = out?.error
    ? `<div class="code-err">⚠ ${escapeHtml(out.error)}</div>`
    : `<pre class="code-out">${escapeHtml((out?.text || '').slice(0, 260))}</pre>`;

  container.innerHTML = `
    <div class="node-toolbar">
      <span class="toolbar-badge ${out?.error ? 'err' : 'ok'}">${out?.error ? 'Erro' : `OK • ${out?.elapsed ?? 0}ms`}</span>
      <button class="mini-btn accent" data-action="run">▶ Executar</button>
    </div>
    <textarea class="node-textarea mono code-editor" rows="6" spellcheck="false">${escapeHtml(cfg.code || '')}</textarea>
    ${preview}
  `;

  const ta = container.querySelector('textarea');
  ta?.addEventListener('input', () => {
    cfg.code = ta.value;
    ctx.onNodeDataChange(node.id, false);
    const outNow = ctx.graph.getOutput(node.id);
    const badge = container.querySelector('.toolbar-badge');
    const pre = container.querySelector('.code-out, .code-err');
    if (badge) {
      badge.className = `toolbar-badge ${outNow?.error ? 'err' : 'ok'}`;
      badge.textContent = outNow?.error ? 'Erro' : `OK • ${outNow?.elapsed ?? 0}ms`;
    }
    if (pre) {
      pre.className = outNow?.error ? 'code-err' : 'code-out';
      pre.textContent = outNow?.error ? `⚠ ${outNow.error}` : (outNow?.text || '').slice(0, 260);
    }
  });

  container.querySelector('[data-action="run"]')?.addEventListener('click', () => {
    sfx.playPulse();
    ctx.onNodeDataChange(node.id, true);
  });
}

// ==========================================
// 5. NEURAL NETWORK NODE (Real Live MLP Trainer!)
// ==========================================
function renderNeuralBody(node, container, ctx) {
  const cfg = node.config;
  let net = ctx.runtime.neuralNets.get(node.id);
  if (!net) {
    net = new NeuralNetwork({
      hiddenLayers: [cfg.neurons || 8, Math.max(4, Math.floor((cfg.neurons || 8) * 0.75))],
      activation: cfg.activation || 'tanh',
      learningRate: cfg.learningRate || 0.045,
      dataset: cfg.dataset || 'spiral',
    });
    // Pre-train a tiny bit so it looks alive on first glance if epoch == 0? Keep at 0 or run 6 epochs
    ctx.runtime.neuralNets.set(node.id, net);
  }

  const isRunning = ctx.runtime.neuralTimers.has(node.id);

  container.innerHTML = `
    <div class="node-toolbar">
      <button class="mini-btn ${isRunning ? 'danger' : 'accent'}" data-action="toggle">
        ${isRunning ? '❚❚ Pausar' : '▶ Treinar'}
      </button>
      <button class="mini-btn" data-action="step">+10 Épocas</button>
      <button class="mini-btn" data-action="reset">↺ Reset</button>
      <select class="mini-select" data-field="dataset">
        <option value="spiral" ${cfg.dataset === 'spiral' ? 'selected' : ''}>Espiral</option>
        <option value="xor" ${cfg.dataset === 'xor' ? 'selected' : ''}>XOR</option>
        <option value="circle" ${cfg.dataset === 'circle' ? 'selected' : ''}>Círculos</option>
        <option value="gaussian" ${cfg.dataset === 'gaussian' ? 'selected' : ''}>Clusters</option>
      </select>
    </div>
    <div class="neural-stage">
      <canvas class="neural-canvas" width="210" height="210" title="Clique para adicionar pontos Classe A • Shift+Clique = Classe B"></canvas>
      <div class="neural-metrics">
        <div class="metric-box">
          <span class="m-label">ÉPOCA</span>
          <span class="m-val" data-m="epoch">${net.epoch}</span>
        </div>
        <div class="metric-box">
          <span class="m-label">LOSS</span>
          <span class="m-val" data-m="loss">${net.loss.toFixed(3)}</span>
        </div>
        <div class="metric-box">
          <span class="m-label">ACURÁCIA</span>
          <span class="m-val ok" data-m="acc">${(net.accuracy * 100).toFixed(1)}%</span>
        </div>
        <div class="neural-ctrl">
          <label>Ativação</label>
          <select class="mini-select full" data-field="activation">
            <option value="tanh" ${cfg.activation === 'tanh' ? 'selected' : ''}>tanh</option>
            <option value="relu" ${cfg.activation === 'relu' ? 'selected' : ''}>LeakyReLU</option>
            <option value="sigmoid" ${cfg.activation === 'sigmoid' ? 'selected' : ''}>Sigmoid</option>
          </select>
        </div>
        <div class="neural-ctrl">
          <label>LR: <span data-lr-val>${cfg.learningRate || 0.045}</span></label>
          <input type="range" class="live-range" data-field="lr" min="0.005" max="0.12" step="0.005" value="${cfg.learningRate || 0.045}" />
        </div>
      </div>
    </div>
    <div class="neural-hint">Clique no mapa para injetar pontos (Shift+Clique = Classe B) • Saída envia histórico de Loss para Gráficos!</div>
  `;

  const canvas = container.querySelector('.neural-canvas');
  net.renderHeatmap(canvas);

  const updateLiveUI = () => {
    const curCanvas = document.querySelector(`.node-card[data-id="${node.id}"] .neural-canvas`);
    if (curCanvas) net.renderHeatmap(curCanvas);
    const card = document.querySelector(`.node-card[data-id="${node.id}"]`);
    if (card) {
      const ep = card.querySelector('[data-m="epoch"]');
      const lo = card.querySelector('[data-m="loss"]');
      const ac = card.querySelector('[data-m="acc"]');
      if (ep) ep.textContent = String(net.epoch);
      if (lo) lo.textContent = net.loss.toFixed(3);
      if (ac) ac.textContent = `${(net.accuracy * 100).toFixed(1)}%`;
    }
  };

  // Click on decision boundary to draw custom points
  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const ny = 1 - ((e.clientY - r.top) / r.height) * 2;
    const label = e.shiftKey ? 0 : 1;
    net.addPoint(nx, ny, label);
    sfx.playClick();
    updateLiveUI();
    ctx.onNodeDataChange(node.id, false, true);
  });

  container.querySelector('[data-action="toggle"]')?.addEventListener('click', () => {
    if (ctx.runtime.neuralTimers.has(node.id)) {
      clearInterval(ctx.runtime.neuralTimers.get(node.id));
      ctx.runtime.neuralTimers.delete(node.id);
      cfg.running = false;
    } else {
      cfg.running = true;
      const timer = setInterval(() => {
        for (let k = 0; k < 3; k++) net.trainEpoch();
        updateLiveUI();
        ctx.onNodeDataChange(node.id, false, true);
      }, 90);
      ctx.runtime.neuralTimers.set(node.id, timer);
    }
    sfx.playClick();
    ctx.rerenderNode(node.id);
  });

  container.querySelector('[data-action="step"]')?.addEventListener('click', () => {
    for (let k = 0; k < 10; k++) net.trainEpoch();
    sfx.playPulse();
    updateLiveUI();
    ctx.onNodeDataChange(node.id, false, true);
  });

  container.querySelector('[data-action="reset"]')?.addEventListener('click', () => {
    net.reset({
      dataset: cfg.dataset,
      activation: cfg.activation,
      learningRate: cfg.learningRate,
    });
    sfx.playClick();
    updateLiveUI();
    ctx.onNodeDataChange(node.id, false, true);
  });

  container.querySelector('[data-field="dataset"]')?.addEventListener('change', (e) => {
    cfg.dataset = e.target.value;
    net.reset({ dataset: cfg.dataset, activation: cfg.activation, learningRate: cfg.learningRate });
    updateLiveUI();
    ctx.onNodeDataChange(node.id, false, true);
  });

  container.querySelector('[data-field="activation"]')?.addEventListener('change', (e) => {
    cfg.activation = e.target.value;
    net.reset({ activation: cfg.activation });
    updateLiveUI();
  });

  container.querySelector('[data-field="lr"]')?.addEventListener('input', (e) => {
    cfg.learningRate = Number(e.target.value);
    net.learningRate = cfg.learningRate;
    const lbl = container.querySelector('[data-lr-val]');
    if (lbl) lbl.textContent = String(cfg.learningRate);
  });
}

// ==========================================
// 6. NLP & VISUAL TOKENIZER NODE
// ==========================================
function renderNlpBody(node, container, ctx) {
  const cfg = node.config;
  const out = ctx.graph.getOutput(node.id);
  const a = out?.analysis;
  const hasInput = Boolean(ctx.graph.getInput(node.id)?.text);

  if (!a) {
    container.innerHTML = '<div class="empty-hint">Sem texto para analisar.</div>';
    return;
  }

  const sentPct = Math.round(((a.sentiment.score + 1) / 2) * 100);
  const tokenColors = ['#38bdf8', '#a855f7', '#10b981', '#f59e0b', '#fb7185', '#14b8a6'];

  container.innerHTML = `
    <div class="node-toolbar">
      <button class="mini-btn ${cfg.tab !== 'tokens' ? 'active' : ''}" data-tab="overview">Métricas & TF-IDF</button>
      <button class="mini-btn ${cfg.tab === 'tokens' ? 'active' : ''}" data-tab="tokens">Tokens (${a.tokenCount})</button>
      <span class="toolbar-badge">${hasInput ? 'Fluxo conectado' : 'Texto local'}</span>
    </div>
    ${
      cfg.tab === 'tokens'
        ? `<div class="token-cloud">
            ${a.tokens
              .map(
                (t, i) =>
                  `<span class="token-pill" style="--tc:${tokenColors[i % tokenColors.length]}">${escapeHtml(t)}</span>`
              )
              .join('')}
          </div>
          <div class="nlp-foot">Estimativa: <strong>${a.tokenCount} tokens</strong> • ~${a.words} palavras • ${a.chars} chars</div>`
        : `<div class="nlp-stats">
            <div class="stat-chip"><span>Sentimento</span><strong class="${a.sentiment.score > 0.15 ? 'ok' : a.sentiment.score < -0.15 ? 'err' : ''}">${a.sentiment.label}</strong></div>
            <div class="stat-chip"><span>Legibilidade</span><strong>${a.readability}/100</strong></div>
            <div class="stat-chip"><span>Tokens</span><strong>${a.tokenCount}</strong></div>
          </div>
          <div class="sentiment-bar"><div class="sentiment-fill" style="width:${sentPct}%"></div></div>
          <div class="kw-pills">
            ${a.keywords.map((k) => `<span class="kw-pill">${escapeHtml(k.word)} <em>${k.count}</em></span>`).join('') || '<span class="muted">Sem palavras-chave</span>'}
          </div>
          <div class="nlp-summary"><strong>Resumo extrativo:</strong> ${escapeHtml(a.summary)}</div>`
    }
  `;

  container.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cfg.tab = btn.dataset.tab;
      ctx.rerenderNode(node.id);
    });
  });
}

// ==========================================
// 7. AI AGENT NODE (Local Smart + Ollama + OpenAI BYOK)
// ==========================================
function renderAiBody(node, container, ctx) {
  const cfg = node.config;
  const input = ctx.graph.getInput(node.id);

  container.innerHTML = `
    <div class="node-toolbar">
      <select class="mini-select" data-field="provider">
        <option value="local" ${cfg.provider === 'local' ? 'selected' : ''}>Motor Local (Offline)</option>
        <option value="ollama" ${cfg.provider === 'ollama' ? 'selected' : ''}>Ollama Local</option>
        <option value="openai" ${cfg.provider === 'openai' ? 'selected' : ''}>OpenAI / API</option>
      </select>
      ${
        cfg.provider === 'local'
          ? `<select class="mini-select" data-field="localMode">
              <option value="synthesize" ${cfg.localMode === 'synthesize' ? 'selected' : ''}>Sintetizar</option>
              <option value="flashcards" ${cfg.localMode === 'flashcards' ? 'selected' : ''}>Flashcards</option>
              <option value="action-plan" ${cfg.localMode === 'action-plan' ? 'selected' : ''}>Plano de Ação</option>
              <option value="critique" ${cfg.localMode === 'critique' ? 'selected' : ''}>Análise Crítica</option>
            </select>`
          : `<button class="mini-btn ${cfg.showSettings ? 'active' : ''}" data-action="settings">⚙ Config</button>`
      }
      <button class="mini-btn accent" data-action="generate">✦ Gerar</button>
    </div>

    ${
      cfg.provider !== 'local' && cfg.showSettings
        ? `<div class="ai-settings">
            <input class="mini-input" data-field="endpoint" placeholder="Endpoint URL" value="${escapeHtml(cfg.endpoint || '')}" />
            <input class="mini-input" data-field="model" placeholder="Modelo (ex: llama3.2, gpt-4o-mini)" value="${escapeHtml(cfg.model || '')}" />
            ${
              cfg.provider === 'openai'
                ? `<input class="mini-input" type="password" data-field="apiKey" placeholder="API Key (salva só localmente)" value="${escapeHtml(cfg.apiKey || '')}" />`
                : ''
            }
          </div>`
        : ''
    }

    <textarea class="node-textarea" rows="3" placeholder="Instrução para o Agente...">${escapeHtml(cfg.prompt || '')}</textarea>
    <div class="ai-output md-preview">${
      cfg.lastOutput
        ? renderMarkdown(cfg.lastOutput)
        : '<span class="muted">Clique em <strong>✦ Gerar</strong> para sintetizar o contexto conectado.</span>'
    }</div>
  `;

  container.querySelector('[data-field="provider"]')?.addEventListener('change', (e) => {
    cfg.provider = e.target.value;
    if (cfg.provider === 'ollama' && !cfg.endpoint.includes('11434')) {
      cfg.endpoint = 'http://localhost:11434/api/generate';
      cfg.model = 'llama3.2';
    } else if (cfg.provider === 'openai' && cfg.endpoint.includes('11434')) {
      cfg.endpoint = 'https://api.openai.com/v1/chat/completions';
      cfg.model = 'gpt-4o-mini';
    }
    cfg.showSettings = cfg.provider !== 'local';
    ctx.rerenderNode(node.id);
  });

  container.querySelector('[data-field="localMode"]')?.addEventListener('change', (e) => {
    cfg.localMode = e.target.value;
  });

  container.querySelector('[data-action="settings"]')?.addEventListener('click', () => {
    cfg.showSettings = !cfg.showSettings;
    ctx.rerenderNode(node.id);
  });

  container.querySelectorAll('.ai-settings input').forEach((inp) => {
    inp.addEventListener('input', () => {
      cfg[inp.dataset.field] = inp.value;
    });
  });

  const ta = container.querySelector('textarea');
  ta?.addEventListener('input', () => {
    cfg.prompt = ta.value;
  });

  container.querySelector('[data-action="generate"]')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = '⏳ Pensando...';
    sfx.playPulse();

    const inputText = input?.text || '';
    try {
      if (cfg.provider === 'local') {
        cfg.lastOutput = runLocalAgent({
          mode: cfg.localMode || 'synthesize',
          prompt: cfg.prompt,
          inputText,
        });
      } else {
        const fullPrompt = inputText
          ? `Contexto recebido:\n${inputText}\n\nTarefa:\n${cfg.prompt}`
          : cfg.prompt;
        const resp = await fetch('/api/ai/proxy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider: cfg.provider,
            endpoint: cfg.endpoint,
            model: cfg.model,
            apiKey: cfg.apiKey,
            prompt: fullPrompt,
            systemPrompt: 'Responda em português brasileiro de forma clara, criativa e estruturada em Markdown.',
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Erro na API');
        cfg.lastOutput = data.text || '(resposta vazia)';
      }
      sfx.playChime();
    } catch (err) {
      cfg.lastOutput = `> **Erro:** ${err.message}\n\nDica: alterne para **Motor Local (Offline)** para resultado instantâneo sem servidor externo.`;
    }
    ctx.onNodeDataChange(node.id, true);
  });
}

// ==========================================
// 8. SONIC NODE (Data Sonifier + PT-BR Voice)
// ==========================================
function renderSonicBody(node, container, ctx) {
  const cfg = node.config;
  const input = ctx.graph.getInput(node.id);

  let sonifier = ctx.runtime.sonifiers.get(node.id);
  if (!sonifier) {
    sonifier = new DataSonifier();
    ctx.runtime.sonifiers.set(node.id, sonifier);
  }
  sonifier.tempo = cfg.tempo || 185;
  sonifier.wave = cfg.wave || 'triangle';
  if (input?.numbers?.length) {
    sonifier.setValues(input.numbers);
  }

  container.innerHTML = `
    <div class="node-toolbar">
      <button class="mini-btn ${cfg.mode !== 'voice' ? 'active' : ''}" data-smode="synth">♫ Sintetizador</button>
      <button class="mini-btn ${cfg.mode === 'voice' ? 'active' : ''}" data-smode="voice">🗣 Narrador PT-BR</button>
    </div>
    <canvas class="sonic-canvas" width="316" height="86"></canvas>
    ${
      cfg.mode === 'voice'
        ? `<div class="sonic-controls">
            <button class="mini-btn accent" data-action="speak">▶ Narrar Fluxo</button>
            <button class="mini-btn" data-action="stop-speak">■ Parar</button>
            <span class="toolbar-hint">${input?.text ? `${input.text.length} chars` : 'Conecte texto'}</span>
          </div>`
        : `<div class="sonic-controls">
            <button class="mini-btn ${sonifier.playing ? 'danger' : 'accent'}" data-action="play-synth">
              ${sonifier.playing ? '■ Parar Áudio' : '▶ Sonificar Dados'}
            </button>
            <select class="mini-select" data-field="wave">
              <option value="triangle" ${cfg.wave === 'triangle' ? 'selected' : ''}>Triangle</option>
              <option value="sine" ${cfg.wave === 'sine' ? 'selected' : ''}>Sine</option>
              <option value="sawtooth" ${cfg.wave === 'sawtooth' ? 'selected' : ''}>Synth</option>
            </select>
            <span class="toolbar-hint">${sonifier.values.length} notas</span>
          </div>`
    }
  `;

  // Oscilloscope visualizer loop bound to this canvas
  const canvas = container.querySelector('.sonic-canvas');
  const sctx = canvas.getContext('2d');
  const buf = new Uint8Array(64);
  let alive = true;

  const drawWave = () => {
    if (!alive || !document.body.contains(canvas)) return;
    const w = canvas.width;
    const h = canvas.height;
    sctx.clearRect(0, 0, w, h);

    const active = sonifier.getWaveform(buf);
    sctx.beginPath();
    for (let i = 0; i < buf.length; i++) {
      const x = (i / (buf.length - 1)) * w;
      const v = active ? buf[i] / 128.0 : 1 + Math.sin(performance.now() * 0.004 + i * 0.28) * 0.08;
      const y = (v * h) / 2;
      if (i === 0) sctx.moveTo(x, y);
      else sctx.lineTo(x, y);
    }
    const grad = sctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#6366f1');
    grad.addColorStop(0.5, '#38bdf8');
    grad.addColorStop(1, '#a855f7');
    sctx.strokeStyle = grad;
    sctx.lineWidth = active ? 2.6 : 1.5;
    sctx.stroke();

    if (active) requestAnimationFrame(drawWave);
  };
  drawWave();

  container.querySelectorAll('[data-smode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cfg.mode = btn.dataset.smode;
      alive = false;
      ctx.rerenderNode(node.id);
    });
  });

  container.querySelector('[data-action="play-synth"]')?.addEventListener('click', () => {
    if (sonifier.playing) {
      sonifier.stop();
    } else {
      sonifier.start();
    }
    alive = false;
    ctx.rerenderNode(node.id);
  });

  container.querySelector('[data-field="wave"]')?.addEventListener('change', (e) => {
    cfg.wave = e.target.value;
    sonifier.wave = cfg.wave;
  });

  container.querySelector('[data-action="speak"]')?.addEventListener('click', () => {
    const text = input?.text || 'Conecte um nó de nota ou agente de inteligência artificial para narrar o conteúdo em português.';
    speakText(text, cfg.rate || 1.05);
  });

  container.querySelector('[data-action="stop-speak"]')?.addEventListener('click', () => {
    stopSpeech();
  });
}

// ==========================================
// 9. TASK & POMODORO NODE
// ==========================================
function renderTaskBody(node, container, ctx) {
  const cfg = node.config;
  const tasks = cfg.tasks || [];
  const done = tasks.filter((t) => t.done).length;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;

  let pomo = ctx.runtime.pomodoros.get(node.id);
  if (!pomo) {
    pomo = { remaining: cfg.pomodoroSeconds || 25 * 60, running: false, timer: null };
    ctx.runtime.pomodoros.set(node.id, pomo);
  }

  const mins = String(Math.floor(pomo.remaining / 60)).padStart(2, '0');
  const secs = String(pomo.remaining % 60).padStart(2, '0');

  container.innerHTML = `
    <div class="pomo-bar">
      <div class="pomo-clock" data-pomo-clock>${mins}:${secs}</div>
      <div class="pomo-actions">
        <button class="mini-btn ${pomo.running ? 'danger' : 'accent'}" data-action="pomo-toggle">${pomo.running ? 'Pausar' : 'Focar'}</button>
        <button class="mini-btn" data-action="pomo-reset">↺</button>
      </div>
    </div>
    <div class="progress-track">
      <div class="progress-fill" style="width:${pct}%"></div>
    </div>
    <div class="task-list">
      ${tasks
        .map(
          (t, i) => `
        <div class="task-row ${t.done ? 'done' : ''}">
          <label>
            <input type="checkbox" data-tidx="${i}" ${t.done ? 'checked' : ''} />
            <span>${escapeHtml(t.text)}</span>
          </label>
          <button class="icon-x" data-del-tidx="${i}" title="Remover">×</button>
        </div>`
        )
        .join('')}
    </div>
    <form class="task-add-form">
      <input class="mini-input" placeholder="+ Nova tarefa e Enter..." />
    </form>
  `;

  container.querySelectorAll('input[data-tidx]').forEach((cb) => {
    cb.addEventListener('change', () => {
      tasks[Number(cb.dataset.tidx)].done = cb.checked;
      sfx.playClick();
      ctx.onNodeDataChange(node.id, true);
    });
  });

  container.querySelectorAll('[data-del-tidx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tasks.splice(Number(btn.dataset.delTidx), 1);
      ctx.onNodeDataChange(node.id, true);
    });
  });

  container.querySelector('.task-add-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = e.currentTarget.querySelector('input');
    const txt = inp.value.trim();
    if (!txt) return;
    tasks.push({ id: `t_${Date.now()}`, text: txt, done: false });
    inp.value = '';
    sfx.playClick();
    ctx.onNodeDataChange(node.id, true);
  });

  container.querySelector('[data-action="pomo-toggle"]')?.addEventListener('click', () => {
    if (pomo.running) {
      clearInterval(pomo.timer);
      pomo.running = false;
    } else {
      pomo.running = true;
      pomo.timer = setInterval(() => {
        pomo.remaining = Math.max(0, pomo.remaining - 1);
        const clk = document.querySelector(`.node-card[data-id="${node.id}"] [data-pomo-clock]`);
        if (clk) {
          clk.textContent = `${String(Math.floor(pomo.remaining / 60)).padStart(2, '0')}:${String(pomo.remaining % 60).padStart(2, '0')}`;
        }
        if (pomo.remaining === 0) {
          clearInterval(pomo.timer);
          pomo.running = false;
          sfx.playChime();
        }
      }, 1000);
    }
    sfx.playClick();
    ctx.rerenderNode(node.id);
  });

  container.querySelector('[data-action="pomo-reset"]')?.addEventListener('click', () => {
    if (pomo.timer) clearInterval(pomo.timer);
    pomo.running = false;
    pomo.remaining = 25 * 60;
    ctx.rerenderNode(node.id);
  });
}

// Dispatch map
export function renderNodeContent(node, container, ctx) {
  switch (node.type) {
    case 'note':
      return renderNoteBody(node, container, ctx);
    case 'data':
      return renderDataBody(node, container, ctx);
    case 'chart':
      return renderChartBody(node, container, ctx);
    case 'code':
      return renderCodeBody(node, container, ctx);
    case 'neural':
      return renderNeuralBody(node, container, ctx);
    case 'nlp':
      return renderNlpBody(node, container, ctx);
    case 'ai':
      return renderAiBody(node, container, ctx);
    case 'sonic':
      return renderSonicBody(node, container, ctx);
    case 'task':
      return renderTaskBody(node, container, ctx);
    default:
      container.innerHTML = `<div class="empty-hint">Tipo desconhecido: ${escapeHtml(node.type)}</div>`;
  }
}

// Fast reactive partial update (avoids losing cursor focus while typing in upstream nodes!)
export function refreshDownstreamView(node, ctx) {
  const card = document.querySelector(`.node-card[data-id="${node.id}"]`);
  if (!card) return;
  const body = card.querySelector('.node-body');
  if (!body) return;

  // Never clobber an actively focused textarea/input inside this node
  if (body.contains(document.activeElement) && ['TEXTAREA', 'INPUT'].includes(document.activeElement.tagName)) {
    return;
  }

  if (node.type === 'chart') {
    const canvas = body.querySelector('canvas');
    if (canvas) {
      drawChart(canvas, ctx.graph.getOutput(node.id), node.config.chartType || 'bar');
      return;
    }
  }

  if (node.type === 'note' && !node.config.editing) {
    const mdEl = body.querySelector('.md-preview');
    const out = ctx.graph.getOutput(node.id);
    if (mdEl && out) {
      mdEl.innerHTML = renderMarkdown(out.text || '');
      return;
    }
  }

  if (node.type === 'nlp' || node.type === 'code' || node.type === 'sonic') {
    renderNodeContent(node, body, ctx);
  }
}
