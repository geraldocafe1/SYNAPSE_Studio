// Real in-browser Multi-Layer Perceptron (MLP) with Adam optimizer & interactive datasets

function randn() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

export function generateDataset(type = 'spiral', count = 140) {
  const points = [];
  const half = Math.floor(count / 2);

  if (type === 'xor') {
    for (let i = 0; i < count; i++) {
      const x = (Math.random() * 2 - 1) * 0.92;
      const y = (Math.random() * 2 - 1) * 0.92;
      const label = x * y >= 0 ? 1 : 0;
      points.push({ x, y, label });
    }
  } else if (type === 'circle') {
    for (let i = 0; i < half; i++) {
      const r = Math.random() * 0.42;
      const a = Math.random() * Math.PI * 2;
      points.push({ x: r * Math.cos(a), y: r * Math.sin(a), label: 1 });
    }
    for (let i = 0; i < half; i++) {
      const r = 0.62 + Math.random() * 0.32;
      const a = Math.random() * Math.PI * 2;
      points.push({ x: r * Math.cos(a), y: r * Math.sin(a), label: 0 });
    }
  } else if (type === 'gaussian') {
    for (let i = 0; i < half; i++) {
      points.push({
        x: Math.max(-0.98, Math.min(0.98, -0.45 + randn() * 0.24)),
        y: Math.max(-0.98, Math.min(0.98, -0.35 + randn() * 0.24)),
        label: 0,
      });
    }
    for (let i = 0; i < half; i++) {
      points.push({
        x: Math.max(-0.98, Math.min(0.98, 0.45 + randn() * 0.24)),
        y: Math.max(-0.98, Math.min(0.98, 0.35 + randn() * 0.24)),
        label: 1,
      });
    }
  } else {
    // Classic 2-arm spiral
    for (let i = 0; i < half; i++) {
      const t = (i / half) * 1.0;
      const r = t * 0.86;
      const angle = t * 3.2 * Math.PI + randn() * 0.14;
      points.push({
        x: Math.max(-0.98, Math.min(0.98, r * Math.sin(angle))),
        y: Math.max(-0.98, Math.min(0.98, r * Math.cos(angle))),
        label: 1,
      });
    }
    for (let i = 0; i < half; i++) {
      const t = (i / half) * 1.0;
      const r = t * 0.86;
      const angle = t * 3.2 * Math.PI + Math.PI + randn() * 0.14;
      points.push({
        x: Math.max(-0.98, Math.min(0.98, r * Math.sin(angle))),
        y: Math.max(-0.98, Math.min(0.98, r * Math.cos(angle))),
        label: 0,
      });
    }
  }
  return points;
}

function activate(x, fn) {
  if (fn === 'relu') return x > 0 ? x : 0.01 * x; // LeakyReLU for stability
  if (fn === 'sigmoid') return 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, x))));
  return Math.tanh(x);
}

function activateDeriv(a, z, fn) {
  if (fn === 'relu') return z > 0 ? 1 : 0.01;
  if (fn === 'sigmoid') return a * (1 - a);
  return 1 - a * a;
}

function sigmoid(x) {
  return 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, x))));
}

export class NeuralNetwork {
  constructor({ hiddenLayers = [8, 6], activation = 'tanh', learningRate = 0.04, dataset = 'spiral' } = {}) {
    this.hiddenLayers = hiddenLayers;
    this.activation = activation;
    this.learningRate = learningRate;
    this.datasetName = dataset;
    this.points = generateDataset(dataset, 136);
    this.epoch = 0;
    this.loss = 0.693;
    this.accuracy = 0.5;
    this.lossHistory = [];
    this.stepCount = 0;
    this._initWeights();
  }

  _initWeights() {
    // Inputs: [x, y, x^2, y^2, sin(x*pi), sin(y*pi)] -> 6 rich features for rapid spiral convergence
    const sizes = [6, ...this.hiddenLayers, 1];
    this.sizes = sizes;
    this.layers = [];
    this.stepCount = 0;

    for (let l = 0; l < sizes.length - 1; l++) {
      const inSize = sizes[l];
      const outSize = sizes[l + 1];
      const scale = Math.sqrt(2 / (inSize + outSize));
      const W = Array.from({ length: outSize }, () =>
        Array.from({ length: inSize }, () => randn() * scale)
      );
      const b = Array(outSize).fill(0);
      const mW = Array.from({ length: outSize }, () => Array(inSize).fill(0));
      const vW = Array.from({ length: outSize }, () => Array(inSize).fill(0));
      const mb = Array(outSize).fill(0);
      const vb = Array(outSize).fill(0);
      this.layers.push({ W, b, mW, vW, mb, vb });
    }
  }

  features(x, y) {
    return [x, y, x * x, y * y, Math.sin(x * Math.PI), Math.sin(y * Math.PI)];
  }

  reset({ hiddenLayers, activation, learningRate, dataset } = {}) {
    if (hiddenLayers) this.hiddenLayers = hiddenLayers;
    if (activation) this.activation = activation;
    if (typeof learningRate === 'number') this.learningRate = learningRate;
    if (dataset && dataset !== this.datasetName) {
      this.datasetName = dataset;
      this.points = generateDataset(dataset, 136);
    } else if (dataset) {
      this.points = generateDataset(dataset, 136);
    }
    this.epoch = 0;
    this.loss = 0.693;
    this.accuracy = 0.5;
    this.lossHistory = [];
    this._initWeights();
  }

  addPoint(x, y, label) {
    this.points.push({ x, y, label });
    if (this.points.length > 320) this.points.shift();
  }

  forward(x, y) {
    let a = this.features(x, y);
    const activations = [a];
    const zs = [];

    for (let l = 0; l < this.layers.length; l++) {
      const { W, b } = this.layers[l];
      const isLast = l === this.layers.length - 1;
      const z = new Array(W.length);
      const nextA = new Array(W.length);

      for (let i = 0; i < W.length; i++) {
        let sum = b[i];
        const row = W[i];
        for (let j = 0; j < row.length; j++) sum += row[j] * a[j];
        z[i] = sum;
        nextA[i] = isLast ? sigmoid(sum) : activate(sum, this.activation);
      }
      zs.push(z);
      activations.push(nextA);
      a = nextA;
    }

    return { out: a[0], activations, zs };
  }

  predict(x, y) {
    return this.forward(x, y).out;
  }

  trainEpoch() {
    const n = this.points.length;
    if (!n) return { epoch: this.epoch, loss: 0, accuracy: 0 };

    const gradW = this.layers.map((L) => L.W.map((row) => row.map(() => 0)));
    const gradB = this.layers.map((L) => L.b.map(() => 0));

    let totalLoss = 0;
    let correct = 0;
    const reg = 0.0004;

    for (let p = 0; p < n; p++) {
      const pt = this.points[p];
      const { out, activations, zs } = this.forward(pt.x, pt.y);
      const y = pt.label;
      const clipped = Math.max(1e-6, Math.min(1 - 1e-6, out));
      totalLoss += -(y * Math.log(clipped) + (1 - y) * Math.log(1 - clipped));
      if ((out >= 0.5 ? 1 : 0) === y) correct++;

      // Output delta for BCE + sigmoid is simply (out - y)
      let delta = [out - y];

      for (let l = this.layers.length - 1; l >= 0; l--) {
        const aPrev = activations[l];
        const L = this.layers[l];

        for (let i = 0; i < delta.length; i++) {
          gradB[l][i] += delta[i];
          for (let j = 0; j < aPrev.length; j++) {
            gradW[l][i][j] += delta[i] * aPrev[j];
          }
        }

        if (l > 0) {
          const nextDelta = new Array(aPrev.length).fill(0);
          for (let j = 0; j < aPrev.length; j++) {
            let err = 0;
            for (let i = 0; i < delta.length; i++) {
              err += L.W[i][j] * delta[i];
            }
            nextDelta[j] = err * activateDeriv(aPrev[j], zs[l - 1][j], this.activation);
          }
          delta = nextDelta;
        }
      }
    }

    // Adam update
    this.stepCount += 1;
    const beta1 = 0.9;
    const beta2 = 0.999;
    const eps = 1e-8;
    const b1t = 1 - Math.pow(beta1, this.stepCount);
    const b2t = 1 - Math.pow(beta2, this.stepCount);
    const lr = this.learningRate;

    for (let l = 0; l < this.layers.length; l++) {
      const L = this.layers[l];
      for (let i = 0; i < L.W.length; i++) {
        const gb = gradB[l][i] / n;
        L.mb[i] = beta1 * L.mb[i] + (1 - beta1) * gb;
        L.vb[i] = beta2 * L.vb[i] + (1 - beta2) * gb * gb;
        L.b[i] -= (lr * (L.mb[i] / b1t)) / (Math.sqrt(L.vb[i] / b2t) + eps);

        for (let j = 0; j < L.W[i].length; j++) {
          const gw = gradW[l][i][j] / n + reg * L.W[i][j];
          L.mW[i][j] = beta1 * L.mW[i][j] + (1 - beta1) * gw;
          L.vW[i][j] = beta2 * L.vW[i][j] + (1 - beta2) * gw * gw;
          L.W[i][j] -= (lr * (L.mW[i][j] / b1t)) / (Math.sqrt(L.vW[i][j] / b2t) + eps);
        }
      }
    }

    this.epoch += 1;
    this.loss = totalLoss / n;
    this.accuracy = correct / n;

    if (this.epoch === 1 || this.epoch % 2 === 0) {
      this.lossHistory.push({
        epoch: this.epoch,
        loss: Number(this.loss.toFixed(4)),
        accuracy: Number((this.accuracy * 100).toFixed(1)),
      });
      if (this.lossHistory.length > 60) this.lossHistory.shift();
    }

    return { epoch: this.epoch, loss: this.loss, accuracy: this.accuracy };
  }

  renderHeatmap(canvas) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const grid = 44;
    const cellW = w / grid;
    const cellH = h / grid;

    ctx.clearRect(0, 0, w, h);

    for (let gy = 0; gy < grid; gy++) {
      const ny = 1 - (gy + 0.5) / grid * 2;
      for (let gx = 0; gx < grid; gx++) {
        const nx = ((gx + 0.5) / grid) * 2 - 1;
        const p = this.predict(nx, ny);
        // Smooth cyan (#22d3ee) to violet/rose (#f43f5e / #a855f7) gradient
        const r = Math.round(18 + p * 215);
        const g = Math.round(190 * (1 - p) + 65 * p);
        const b = Math.round(230 * (1 - p) + 150 * p);
        const alpha = 0.22 + Math.abs(p - 0.5) * 0.72;
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
        ctx.fillRect(gx * cellW, gy * cellH, Math.ceil(cellW + 0.5), Math.ceil(cellH + 0.5));
      }
    }

    // Subtle axes
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    // Draw data points
    for (const pt of this.points) {
      const px = ((pt.x + 1) / 2) * w;
      const py = ((1 - pt.y) / 2) * h;
      ctx.beginPath();
      ctx.arc(px, py, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = pt.label === 1 ? '#fb7185' : '#38bdf8';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#090b10';
      ctx.stroke();
    }
  }
}
