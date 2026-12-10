// Reactive DAG Dataflow Engine — evaluates nodes in topological order & fires edge pulses

import { analyzeText } from './semantic.js';

export function parseStructuredData(raw = '') {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return { rows: [], columns: [], numbers: [], text: '' };

  // Try JSON first
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      const rows = arr.map((item, idx) =>
        typeof item === 'object' && item !== null ? item : { label: `#${idx + 1}`, value: Number(item) || 0 }
      );
      const columns = rows.length ? Object.keys(rows[0]) : [];
      const numbers = extractNumbersFromRows(rows, columns);
      return { rows, columns, numbers, text: trimmed };
    } catch {
      // Fallback to CSV
    }
  }

  // Parse CSV / semicolon / tab separated
  const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length >= 2) {
    const sep = lines[0].includes(';') ? ';' : lines[0].includes('\t') ? '\t' : ',';
    const columns = lines[0].split(sep).map((c) => c.trim());
    const rows = lines.slice(1).map((line) => {
      const parts = line.split(sep).map((p) => p.trim());
      const obj = {};
      columns.forEach((col, i) => {
        const val = parts[i] ?? '';
        const num = Number(val.replace(',', '.'));
        obj[col] = val !== '' && !Number.isNaN(num) ? num : val;
      });
      return obj;
    });
    const numbers = extractNumbersFromRows(rows, columns);
    return { rows, columns, numbers, text: trimmed };
  }

  // Comma-separated numbers
  const nums = trimmed
    .split(/[\s,;]+/)
    .map((x) => Number(x.replace(',', '.')))
    .filter((n) => !Number.isNaN(n));
  if (nums.length > 0) {
    const rows = nums.map((v, i) => ({ item: `P${i + 1}`, valor: v }));
    return { rows, columns: ['item', 'valor'], numbers: nums, text: trimmed };
  }

  return { rows: [], columns: [], numbers: [], text: trimmed };
}

function extractNumbersFromRows(rows, columns) {
  const numCol = columns.find((c) => rows.some((r) => typeof r[c] === 'number'));
  if (!numCol) return [];
  return rows.map((r) => Number(r[numCol]) || 0);
}

export function interpolateTemplate(template, inputPayload) {
  if (!template) return '';
  if (!inputPayload) return template;

  return String(template).replace(/\{\{\s*([^}]+)\s*\}\}/g, (match, key) => {
    const k = key.trim();
    if (k === 'input' || k === 'text') {
      return inputPayload.text ?? JSON.stringify(inputPayload.value ?? '');
    }
    if (k === 'value' && inputPayload.value !== undefined) {
      return typeof inputPayload.value === 'object'
        ? JSON.stringify(inputPayload.value)
        : String(inputPayload.value);
    }
    if (inputPayload.meta && inputPayload.meta[k] !== undefined) {
      return String(inputPayload.meta[k]);
    }
    if (inputPayload.value && typeof inputPayload.value === 'object' && inputPayload.value[k] !== undefined) {
      return String(inputPayload.value[k]);
    }
    if (Array.isArray(inputPayload.rows) && inputPayload.rows.length > 0) {
      if (k === 'count') return String(inputPayload.rows.length);
      if (k === 'avg' && inputPayload.numbers?.length) {
        const avg = inputPayload.numbers.reduce((a, b) => a + b, 0) / inputPayload.numbers.length;
        return avg.toFixed(2);
      }
      if (k === 'sum' && inputPayload.numbers?.length) {
        return inputPayload.numbers.reduce((a, b) => a + b, 0).toFixed(2);
      }
    }
    return match;
  });
}

// Evaluate JS inside a safe-ish isolated Function wrapper with handy helpers
export function executeCodeNode(code, inputPayload) {
  const t0 = performance.now();
  const helpers = {
    sum: (arr) => (Array.isArray(arr) ? arr.reduce((a, b) => a + Number(b || 0), 0) : 0),
    avg: (arr) => (Array.isArray(arr) && arr.length ? arr.reduce((a, b) => a + Number(b || 0), 0) / arr.length : 0),
    max: (arr) => (Array.isArray(arr) && arr.length ? Math.max(...arr) : 0),
    min: (arr) => (Array.isArray(arr) && arr.length ? Math.min(...arr) : 0),
    range: (n, start = 0) => Array.from({ length: Math.min(200, Math.max(0, n)) }, (_, i) => i + start),
    round: (v, d = 2) => Number(Number(v).toFixed(d)),
  };

  try {
    const fn = new Function(
      'input',
      'rows',
      'numbers',
      'text',
      'h',
      `"use strict";\n${code || 'return input;'}`
    );
    const result = fn(
      inputPayload ?? null,
      inputPayload?.rows ?? [],
      inputPayload?.numbers ?? [],
      inputPayload?.text ?? '',
      helpers
    );
    const elapsed = Number((performance.now() - t0).toFixed(2));
    return { ok: true, result, elapsed };
  } catch (err) {
    const elapsed = Number((performance.now() - t0).toFixed(2));
    return { ok: false, error: err.message, elapsed };
  }
}

export class GraphEngine {
  constructor() {
    this.outputs = new Map(); // nodeId -> standardized payload
    this.inputs = new Map(); // nodeId -> merged upstream payload
  }

  getOutput(nodeId) {
    return this.outputs.get(nodeId) || null;
  }

  getInput(nodeId) {
    return this.inputs.get(nodeId) || null;
  }

  topologicalOrder(nodes, edges) {
    const inDeg = new Map();
    const adj = new Map();
    for (const n of nodes) {
      inDeg.set(n.id, 0);
      adj.set(n.id, []);
    }
    for (const e of edges) {
      if (adj.has(e.from) && inDeg.has(e.to)) {
        adj.get(e.from).push(e.to);
        inDeg.set(e.to, inDeg.get(e.to) + 1);
      }
    }

    const queue = [];
    for (const [id, deg] of inDeg.entries()) {
      if (deg === 0) queue.push(id);
    }

    const order = [];
    while (queue.length > 0) {
      const curr = queue.shift();
      order.push(curr);
      for (const next of adj.get(curr) || []) {
        inDeg.set(next, inDeg.get(next) - 1);
        if (inDeg.get(next) === 0) queue.push(next);
      }
    }

    // Append any cycle members gracefully
    if (order.length < nodes.length) {
      for (const n of nodes) {
        if (!order.includes(n.id)) order.push(n.id);
      }
    }
    return order;
  }

  mergeInputs(nodeId, edges) {
    const incoming = edges.filter((e) => e.to === nodeId);
    if (!incoming.length) return null;
    if (incoming.length === 1) {
      return this.outputs.get(incoming[0].from) || null;
    }

    const payloads = incoming.map((e) => this.outputs.get(e.from)).filter(Boolean);
    if (!payloads.length) return null;

    const mergedText = payloads.map((p) => p.text).filter(Boolean).join('\n\n');
    const mergedRows = payloads.find((p) => p.rows?.length)?.rows || [];
    const mergedCols = payloads.find((p) => p.columns?.length)?.columns || [];
    const mergedNums = payloads.flatMap((p) => p.numbers || []);
    const mergedMeta = Object.assign({}, ...payloads.map((p) => p.meta || {}));

    return {
      text: mergedText,
      rows: mergedRows,
      columns: mergedCols,
      numbers: mergedNums,
      value: payloads[payloads.length - 1].value,
      meta: mergedMeta,
      sources: payloads,
    };
  }

  evaluateNode(node, inputPayload, runtimeState) {
    const cfg = node.config || {};

    switch (node.type) {
      case 'note': {
        const rendered = interpolateTemplate(cfg.markdown || '', inputPayload);
        return {
          text: rendered,
          value: rendered,
          rows: inputPayload?.rows || [],
          columns: inputPayload?.columns || [],
          numbers: inputPayload?.numbers || [],
          meta: { title: node.title, length: rendered.length },
        };
      }

      case 'data': {
        if (cfg.mode === 'sliders') {
          const sliders = cfg.sliders || [];
          const rows = sliders.map((s) => ({ parametro: s.label, valor: Number(s.value) }));
          const numbers = sliders.map((s) => Number(s.value));
          const meta = {};
          sliders.forEach((s) => {
            meta[s.key || s.label] = Number(s.value);
          });
          return {
            rows,
            columns: ['parametro', 'valor'],
            numbers,
            value: meta,
            text: sliders.map((s) => `${s.label}: ${s.value}`).join('\n'),
            meta,
          };
        }
        const parsed = parseStructuredData(cfg.rawData || '');
        return {
          ...parsed,
          value: parsed.rows.length ? parsed.rows : parsed.numbers,
          meta: { count: parsed.rows.length },
        };
      }

      case 'code': {
        const exec = executeCodeNode(cfg.code || '', inputPayload);
        if (!exec.ok) {
          return {
            error: exec.error,
            elapsed: exec.elapsed,
            text: `Erro: ${exec.error}`,
            rows: [],
            columns: [],
            numbers: [],
            value: null,
          };
        }
        const res = exec.result;
        if (Array.isArray(res)) {
          if (res.length > 0 && typeof res[0] === 'object' && res[0] !== null) {
            const cols = Object.keys(res[0]);
            const nums = extractNumbersFromRows(res, cols);
            return {
              ok: true,
              elapsed: exec.elapsed,
              rows: res,
              columns: cols,
              numbers: nums,
              value: res,
              text: JSON.stringify(res, null, 2),
            };
          }
          const nums = res.map((x) => Number(x)).filter((n) => !Number.isNaN(n));
          const rows = nums.map((v, i) => ({ x: i + 1, valor: v }));
          return {
            ok: true,
            elapsed: exec.elapsed,
            rows,
            columns: ['x', 'valor'],
            numbers: nums,
            value: res,
            text: JSON.stringify(res),
          };
        }
        if (typeof res === 'object' && res !== null) {
          const rows = Object.entries(res).map(([k, v]) => ({ chave: k, valor: v }));
          const nums = Object.values(res).filter((v) => typeof v === 'number');
          return {
            ok: true,
            elapsed: exec.elapsed,
            rows,
            columns: ['chave', 'valor'],
            numbers: nums,
            value: res,
            meta: res,
            text: JSON.stringify(res, null, 2),
          };
        }
        const numVal = Number(res);
        return {
          ok: true,
          elapsed: exec.elapsed,
          rows: !Number.isNaN(numVal) ? [{ resultado: 'Saída', valor: numVal }] : [],
          columns: ['resultado', 'valor'],
          numbers: !Number.isNaN(numVal) ? [numVal] : [],
          value: res,
          text: String(res ?? ''),
        };
      }

      case 'nlp': {
        const sourceText = inputPayload?.text || cfg.sampleText || '';
        const analysis = analyzeText(sourceText);
        const rows = analysis.keywords.map((k) => ({ palavra: k.word, freq: k.count }));
        return {
          analysis,
          rows,
          columns: ['palavra', 'freq'],
          numbers: analysis.keywords.map((k) => k.count),
          value: analysis,
          text: analysis.summary,
          meta: {
            palavras: analysis.words,
            tokens: analysis.tokenCount,
            sentimento: analysis.sentiment.label,
            legibilidade: analysis.readability,
          },
        };
      }

      case 'neural': {
        const net = runtimeState?.neuralNets?.get(node.id);
        const history = net?.lossHistory || [];
        const rows = history.map((h) => ({
          epoca: `E${h.epoch}`,
          loss: h.loss,
          acuracia: h.accuracy,
        }));
        const epoch = net?.epoch || 0;
        const loss = Number((net?.loss ?? 0.693).toFixed(4));
        const acc = Number(((net?.accuracy ?? 0.5) * 100).toFixed(1));
        return {
          rows,
          columns: ['epoca', 'loss', 'acuracia'],
          numbers: history.map((h) => h.loss),
          value: { epoch, loss, accuracy: acc },
          meta: { epoca: epoch, loss, acuracia: `${acc}%` },
          text: `Rede Neural (${cfg.dataset || 'spiral'}) — Época ${epoch} | Loss: ${loss} | Acurácia: ${acc}%`,
        };
      }

      case 'ai': {
        const text = cfg.lastOutput || '';
        return {
          text,
          value: text,
          rows: inputPayload?.rows || [],
          columns: inputPayload?.columns || [],
          numbers: inputPayload?.numbers || [],
          meta: { provider: cfg.provider || 'local' },
        };
      }

      case 'chart': {
        return inputPayload || { rows: [], columns: [], numbers: [], text: '' };
      }

      case 'sonic': {
        return inputPayload || { rows: [], columns: [], numbers: [], text: '' };
      }

      case 'task': {
        const tasks = cfg.tasks || [];
        const total = tasks.length;
        const done = tasks.filter((t) => t.done).length;
        const pct = total ? Math.round((done / total) * 100) : 0;
        return {
          rows: [
            { status: 'Concluídas', qtd: done },
            { status: 'Pendentes', qtd: total - done },
          ],
          columns: ['status', 'qtd'],
          numbers: [done, total - done],
          value: { total, done, pct },
          meta: { total, concluidas: done, progresso: `${pct}%` },
          text: `Progresso: ${done}/${total} tarefas (${pct}%)`,
        };
      }

      default:
        return inputPayload || { text: '', value: null, rows: [], numbers: [] };
    }
  }

  propagate(nodes, edges, runtimeState, onPulseEdge = null) {
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const order = this.topologicalOrder(nodes, edges);

    for (const id of order) {
      const node = nodeMap.get(id);
      if (!node) continue;
      const inputPayload = this.mergeInputs(id, edges);
      this.inputs.set(id, inputPayload);
      const out = this.evaluateNode(node, inputPayload, runtimeState);
      this.outputs.set(id, out);
    }

    if (onPulseEdge) {
      for (const e of edges) {
        onPulseEdge(e.id);
      }
    }
  }
}
