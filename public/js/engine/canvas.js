// Infinite 60fps Spatial Canvas, Smooth Camera Flight, Glowing Bezier Wires, Data Pulses & Minimap

export class SpatialCanvas {
  constructor({ viewportEl, worldEl, bgCanvas, minimapCanvas, onCameraChange }) {
    this.viewportEl = viewportEl;
    this.worldEl = worldEl;
    this.bgCanvas = bgCanvas;
    this.ctx = bgCanvas.getContext('2d');
    this.minimapCanvas = minimapCanvas;
    this.mctx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
    this.onCameraChange = onCameraChange;

    this.x = 120;
    this.y = 90;
    this.zoom = 0.88;
    this.minZoom = 0.18;
    this.maxZoom = 2.2;

    this.anim = null;
    this.pulses = []; // { edgeId, t, speed, color }
    this.draftWire = null; // { fromX, fromY, toX, toY, color }
    this.marquee = null; // { x1, y1, x2, y2 } in screen coords
    this.hoveredEdgeId = null;
    this.selectedEdgeId = null;
    this.synapses = []; // Semantic discovery bridges
    this.showSynapses = false;
    this.edgePaths = []; // cached screen-space bezier points for hit testing
    this.edgeDeleteButtons = []; // { id, x, y } for clickable ✕ on hovered/selected cable

    this.getState = () => ({ nodes: [], edges: [], nodeColors: {} });
    this._resize();
    window.addEventListener('resize', () => this._resize());
  }

  setStateProvider(fn) {
    this.getState = fn;
  }

  _resize() {
    const rect = this.viewportEl.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = rect.width;
    this.height = rect.height;
    this.bgCanvas.width = Math.max(1, Math.floor(rect.width * dpr));
    this.bgCanvas.height = Math.max(1, Math.floor(rect.height * dpr));
    this.bgCanvas.style.width = `${rect.width}px`;
    this.bgCanvas.style.height = `${rect.height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._applyWorldTransform();
  }

  worldToScreen(wx, wy) {
    return {
      x: wx * this.zoom + this.x,
      y: wy * this.zoom + this.y,
    };
  }

  screenToWorld(sx, sy) {
    return {
      x: (sx - this.x) / this.zoom,
      y: (sy - this.y) / this.zoom,
    };
  }

  _applyWorldTransform() {
    this.worldEl.style.transform = `translate3d(${this.x}px, ${this.y}px, 0) scale(${this.zoom})`;
    if (this.onCameraChange) {
      this.onCameraChange({ x: this.x, y: this.y, zoom: this.zoom });
    }
  }

  panBy(dx, dy) {
    this.anim = null;
    this.x += dx;
    this.y += dy;
    this._applyWorldTransform();
  }

  zoomAt(screenX, screenY, factor) {
    this.anim = null;
    const prevZoom = this.zoom;
    const nextZoom = Math.max(this.minZoom, Math.min(this.maxZoom, prevZoom * factor));
    const ratio = nextZoom / prevZoom;
    this.x = screenX - (screenX - this.x) * ratio;
    this.y = screenY - (screenY - this.y) * ratio;
    this.zoom = nextZoom;
    this._applyWorldTransform();
  }

  flyTo(targetX, targetY, targetZoom = 1, duration = 680) {
    this.anim = {
      startTime: performance.now(),
      duration,
      fromX: this.x,
      fromY: this.y,
      fromZoom: this.zoom,
      toX: targetX,
      toY: targetY,
      toZoom: Math.max(this.minZoom, Math.min(this.maxZoom, targetZoom)),
    };
  }

  focusNode(node, targetZoom = 1.0, duration = 620) {
    const nw = node.width || 340;
    const nh = node.height || 260;
    const cx = node.x + nw / 2;
    const cy = node.y + nh / 2;
    const tx = this.width / 2 - cx * targetZoom;
    const ty = this.height / 2 - cy * targetZoom;
    this.flyTo(tx, ty, targetZoom, duration);
  }

  fitBounds(nodes, padding = 110, duration = 650) {
    if (!nodes || !nodes.length) {
      this.flyTo(this.width / 2, this.height / 2, 1, duration);
      return;
    }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of nodes) {
      const w = n.width || 340;
      const h = n.height || 260;
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + w);
      maxY = Math.max(maxY, n.y + h);
    }
    const bw = Math.max(300, maxX - minX);
    const bh = Math.max(240, maxY - minY);
    const z = Math.max(
      this.minZoom,
      Math.min(1.05, Math.min((this.width - padding * 2) / bw, (this.height - padding * 2) / bh))
    );
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    this.flyTo(this.width / 2 - cx * z, this.height / 2 - cy * z, z, duration);
  }

  firePulse(edgeId, color = '#38bdf8') {
    // Limit simultaneous pulses for smooth 60fps
    if (this.pulses.length > 60) this.pulses.shift();
    this.pulses.push({
      edgeId,
      t: 0,
      speed: 0.022 + Math.random() * 0.012,
      color,
    });
  }

  getPortScreenPos(nodeId, kind) {
    const portEl = this.worldEl.querySelector(
      `.node-card[data-id="${nodeId}"] .port-${kind}`
    );
    if (!portEl) return null;
    const pr = portEl.getBoundingClientRect();
    const vr = this.viewportEl.getBoundingClientRect();
    return {
      x: pr.left + pr.width / 2 - vr.left,
      y: pr.top + pr.height / 2 - vr.top,
    };
  }

  hitTestEdge(sx, sy, threshold = 10) {
    let bestId = null;
    let bestDist = threshold;
    for (const ep of this.edgePaths) {
      const { id, p0, p1, p2, p3 } = ep;
      const steps = 18;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const pt = cubicPoint(p0, p1, p2, p3, t);
        const d = Math.hypot(pt.x - sx, pt.y - sy);
        if (d < bestDist) {
          bestDist = d;
          bestId = id;
        }
      }
    }
    return bestId;
  }

  hitTestEdgeDelete(sx, sy) {
    for (const btn of this.edgeDeleteButtons) {
      if (Math.hypot(sx - btn.x, sy - btn.y) <= 15) {
        return btn.id;
      }
    }
    return null;
  }

  hitTestSynapse(sx, sy) {
    if (!this.showSynapses) return null;
    for (const s of this.synapses) {
      if (!s._badgePos) continue;
      if (Math.hypot(sx - s._badgePos.x, sy - s._badgePos.y) < 30) {
        return s;
      }
    }
    return null;
  }

  startLoop() {
    const frame = (now) => {
      if (this.anim) {
        const elapsed = now - this.anim.startTime;
        const t = Math.min(1, elapsed / this.anim.duration);
        // Smooth cubic easeOutQuint
        const ease = 1 - Math.pow(1 - t, 4);
        this.x = this.anim.fromX + (this.anim.toX - this.anim.fromX) * ease;
        this.y = this.anim.fromY + (this.anim.toY - this.anim.fromY) * ease;
        this.zoom = this.anim.fromZoom + (this.anim.toZoom - this.anim.fromZoom) * ease;
        this._applyWorldTransform();
        if (t >= 1) this.anim = null;
      }

      this._render(now);
      this._renderMinimap();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  _render(now) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    ctx.clearRect(0, 0, w, h);

    const isLight = document.documentElement.dataset.theme === 'light';

    // 1. Adaptive spatial dot grid
    const baseStep = 32;
    let step = baseStep * this.zoom;
    while (step < 18) step *= 2;
    while (step > 64) step /= 2;

    const offsetX = ((this.x % step) + step) % step;
    const offsetY = ((this.y % step) + step) % step;

    ctx.fillStyle = isLight ? 'rgba(15, 23, 42, 0.13)' : 'rgba(148, 163, 184, 0.16)';
    const dotSize = this.zoom > 0.6 ? 1.5 : 1.1;
    for (let gx = offsetX; gx < w; gx += step) {
      for (let gy = offsetY; gy < h; gy += step) {
        ctx.fillRect(gx, gy, dotSize, dotSize);
      }
    }

    const { nodes, edges, nodeColors } = this.getState();
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));

    // 2. Semantic Synapses overlay (dashed golden/violet bridges)
    if (this.showSynapses && this.synapses.length) {
      for (const syn of this.synapses) {
        const na = nodeMap.get(syn.from);
        const nb = nodeMap.get(syn.to);
        if (!na || !nb) continue;
        const a = this.worldToScreen(na.x + (na.width || 340) / 2, na.y + (na.height || 220) / 2);
        const b = this.worldToScreen(nb.x + (nb.width || 340) / 2, nb.y + (nb.height || 220) / 2);
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2 - 36;
        syn._badgePos = { x: mx, y: my };

        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([6, 6]);
        ctx.lineDashOffset = -(now * 0.02);
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(mx, my - 20, b.x, b.y);
        ctx.strokeStyle = isLight ? 'rgba(168, 85, 247, 0.55)' : 'rgba(250, 204, 21, 0.52)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        // Pill badge
        const label = `✦ ${Math.round(syn.similarity * 100)}% ${syn.sharedTerms[0] || ''}`;
        ctx.font = '600 11px Inter, system-ui, sans-serif';
        const tw = ctx.measureText(label).width + 16;
        ctx.fillStyle = isLight ? 'rgba(255,255,255,0.94)' : 'rgba(17, 20, 32, 0.92)';
        roundRect(ctx, mx - tw / 2, my - 12, tw, 24, 12);
        ctx.fill();
        ctx.strokeStyle = isLight ? 'rgba(168, 85, 247, 0.6)' : 'rgba(250, 204, 21, 0.6)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = isLight ? '#7e22ce' : '#fde047';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, mx, my);
      }
    }

    // 3. Connected Dataflow Cables
    this.edgePaths = [];
    this.edgeDeleteButtons = [];
    const edgeCoords = new Map();

    for (const edge of edges) {
      const p0 = this.getPortScreenPos(edge.from, 'out');
      const p3 = this.getPortScreenPos(edge.to, 'in');
      if (!p0 || !p3) continue;

      const dx = Math.max(60, Math.abs(p3.x - p0.x) * 0.48);
      const p1 = { x: p0.x + dx, y: p0.y };
      const p2 = { x: p3.x - dx, y: p3.y };

      this.edgePaths.push({ id: edge.id, p0, p1, p2, p3 });
      edgeCoords.set(edge.id, { p0, p1, p2, p3 });

      const fromNode = nodeMap.get(edge.from);
      const toNode = nodeMap.get(edge.to);
      const c1 = nodeColors[fromNode?.type] || '#38bdf8';
      const c2 = nodeColors[toNode?.type] || '#a855f7';

      const isSelected = edge.id === this.selectedEdgeId;
      const isHovered = edge.id === this.hoveredEdgeId;

      const grad = ctx.createLinearGradient(p0.x, p0.y, p3.x, p3.y);
      grad.addColorStop(0, c1);
      grad.addColorStop(1, c2);

      // Soft outer glow
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
      ctx.strokeStyle = isSelected ? '#f43f5e' : grad;
      ctx.globalAlpha = isSelected || isHovered ? 0.38 : 0.16;
      ctx.lineWidth = isSelected || isHovered ? 9 : 6;
      ctx.stroke();

      // Core cable
      ctx.globalAlpha = isSelected || isHovered ? 1 : 0.85;
      ctx.lineWidth = isSelected ? 3.2 : isHovered ? 2.8 : 2.1;
      ctx.stroke();
      ctx.restore();

      // Subtle continuous ambient flow dot
      const ambientT = ((now * 0.00028) + (edge.id.charCodeAt(edge.id.length - 1) % 10) * 0.1) % 1;
      const apt = cubicPoint(p0, p1, p2, p3, ambientT);
      ctx.beginPath();
      ctx.arc(apt.x, apt.y, 2.3, 0, Math.PI * 2);
      ctx.fillStyle = c1;
      ctx.globalAlpha = 0.65;
      ctx.fill();
      ctx.globalAlpha = 1;

      // Floating ✕ disconnect button on hovered or selected cable midpoint
      if (isHovered || isSelected) {
        const mid = cubicPoint(p0, p1, p2, p3, 0.5);
        this.edgeDeleteButtons.push({ id: edge.id, x: mid.x, y: mid.y });
        ctx.save();
        ctx.beginPath();
        ctx.arc(mid.x, mid.y, 12, 0, Math.PI * 2);
        ctx.fillStyle = isLight ? 'rgba(255,255,255,0.96)' : 'rgba(18, 22, 34, 0.96)';
        ctx.fill();
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = '#fb7185';
        ctx.font = '700 12px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✕', mid.x, mid.y + 0.5);
        ctx.restore();
      }
    }

    // 4. Active Data Pulses shooting along wires
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const pulse = this.pulses[i];
      pulse.t += pulse.speed;
      if (pulse.t >= 1) {
        this.pulses.splice(i, 1);
        continue;
      }
      const coords = edgeCoords.get(pulse.edgeId);
      if (!coords) continue;
      const pt = cubicPoint(coords.p0, coords.p1, coords.p2, coords.p3, pulse.t);

      ctx.save();
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = pulse.color;
      ctx.globalAlpha = 0.35;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.95;
      ctx.fill();
      ctx.restore();
    }

    // 5. Draft wire while dragging a new connection
    if (this.draftWire) {
      const { fromX, fromY, toX, toY, color } = this.draftWire;
      const dx = Math.max(50, Math.abs(toX - fromX) * 0.45);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(fromX, fromY);
      ctx.bezierCurveTo(fromX + dx, fromY, toX - dx, toY, toX, toY);
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = color || '#38bdf8';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
    }

    // 6. Box selection marquee
    if (this.marquee) {
      const { x1, y1, x2, y2 } = this.marquee;
      const rx = Math.min(x1, x2);
      const ry = Math.min(y1, y2);
      const rw = Math.abs(x2 - x1);
      const rh = Math.abs(y2 - y1);
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      ctx.lineWidth = 1.2;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.restore();
    }
  }

  _renderMinimap() {
    if (!this.mctx || !this.minimapCanvas) return;
    const ctx = this.mctx;
    const mw = this.minimapCanvas.width;
    const mh = this.minimapCanvas.height;
    ctx.clearRect(0, 0, mw, mh);

    const { nodes, edges, nodeColors } = this.getState();
    if (!nodes.length) return;

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of nodes) {
      minX = Math.min(minX, n.x - 120);
      minY = Math.min(minY, n.y - 120);
      maxX = Math.max(maxX, n.x + (n.width || 340) + 120);
      maxY = Math.max(maxY, n.y + (n.height || 240) + 120);
    }

    // Also include current viewport bounds
    const tl = this.screenToWorld(0, 0);
    const br = this.screenToWorld(this.width, this.height);
    minX = Math.min(minX, tl.x);
    minY = Math.min(minY, tl.y);
    maxX = Math.max(maxX, br.x);
    maxY = Math.max(maxY, br.y);

    const spanX = Math.max(600, maxX - minX);
    const spanY = Math.max(400, maxY - minY);
    const scale = Math.min((mw - 16) / spanX, (mh - 16) / spanY);
    const ox = (mw - spanX * scale) / 2 - minX * scale;
    const oy = (mh - spanY * scale) / 2 - minY * scale;

    this._minimapTransform = { scale, ox, oy };

    // Edges on minimap
    const map = new Map(nodes.map((n) => [n.id, n]));
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    for (const e of edges) {
      const a = map.get(e.from);
      const b = map.get(e.to);
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo((a.x + (a.width || 340) / 2) * scale + ox, (a.y + 80) * scale + oy);
      ctx.lineTo((b.x + (b.width || 340) / 2) * scale + ox, (b.y + 80) * scale + oy);
      ctx.stroke();
    }

    // Nodes on minimap
    for (const n of nodes) {
      const nx = n.x * scale + ox;
      const ny = n.y * scale + oy;
      const nw = Math.max(6, (n.width || 340) * scale);
      const nh = Math.max(4, (n.height || 200) * scale);
      ctx.fillStyle = nodeColors[n.type] || '#38bdf8';
      ctx.globalAlpha = 0.85;
      ctx.fillRect(nx, ny, nw, nh);
    }
    ctx.globalAlpha = 1;

    // Viewport rectangle
    const vx = tl.x * scale + ox;
    const vy = tl.y * scale + oy;
    const vw = (br.x - tl.x) * scale;
    const vh = (br.y - tl.y) * scale;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.4;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.1)';
    ctx.fillRect(vx, vy, vw, vh);
    ctx.strokeRect(vx, vy, vw, vh);
  }

  jumpFromMinimap(mx, my) {
    if (!this._minimapTransform) return;
    const { scale, ox, oy } = this._minimapTransform;
    const wx = (mx - ox) / scale;
    const wy = (my - oy) / scale;
    const tx = this.width / 2 - wx * this.zoom;
    const ty = this.height / 2 - wy * this.zoom;
    this.flyTo(tx, ty, this.zoom, 360);
  }
}

function cubicPoint(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x: mt2 * mt * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t2 * t * p3.x,
    y: mt2 * mt * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t2 * t * p3.y,
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
