// Cinematic Camera Director & Live Presentation Mode (Prezi-style smooth flight over live nodes)

import { sfx } from '../engine/audio.js';

export class CinematicPresenter {
  constructor({ stripEl, hudEl, canvas, getScenes, setScenes, onDirty }) {
    this.stripEl = stripEl;
    this.hudEl = hudEl;
    this.canvas = canvas;
    this.getScenes = getScenes;
    this.setScenes = setScenes;
    this.onDirty = onDirty;

    this.presenting = false;
    this.currentIndex = 0;

    this._bindHud();
  }

  _bindHud() {
    this.hudEl.querySelector('[data-pres="prev"]')?.addEventListener('click', () => this.prev());
    this.hudEl.querySelector('[data-pres="next"]')?.addEventListener('click', () => this.next());
    this.hudEl.querySelector('[data-pres="exit"]')?.addEventListener('click', () => this.stop());
  }

  captureCurrentView() {
    const scenes = this.getScenes();
    const nextNum = scenes.length + 1;
    const scene = {
      id: `sc_${Date.now().toString(36)}`,
      name: `Cena ${nextNum}`,
      x: Math.round(this.canvas.x),
      y: Math.round(this.canvas.y),
      zoom: Number(this.canvas.zoom.toFixed(3)),
    };
    scenes.push(scene);
    this.setScenes(scenes);
    this.currentIndex = scenes.length - 1;
    sfx.playCamera();
    this.renderStrip();
    this.onDirty();
  }

  goToScene(index) {
    const scenes = this.getScenes();
    if (!scenes.length) return;
    const clamped = ((index % scenes.length) + scenes.length) % scenes.length;
    this.currentIndex = clamped;
    const sc = scenes[clamped];
    this.canvas.flyTo(sc.x, sc.y, sc.zoom, 820);
    sfx.playCamera();
    this.renderStrip();
    this._updateHud();
  }

  next() {
    this.goToScene(this.currentIndex + 1);
  }

  prev() {
    this.goToScene(this.currentIndex - 1);
  }

  start() {
    const scenes = this.getScenes();
    if (!scenes.length) {
      this.captureCurrentView();
    }
    this.presenting = true;
    document.body.classList.add('is-presenting');
    this.hudEl.classList.add('open');
    this.goToScene(0);
  }

  stop() {
    if (!this.presenting) return;
    this.presenting = false;
    document.body.classList.remove('is-presenting');
    this.hudEl.classList.remove('open');
  }

  _updateHud() {
    const scenes = this.getScenes();
    const sc = scenes[this.currentIndex];
    const titleEl = this.hudEl.querySelector('[data-pres-title]');
    const counterEl = this.hudEl.querySelector('[data-pres-counter]');
    const progEl = this.hudEl.querySelector('[data-pres-progress]');
    if (titleEl) titleEl.textContent = sc?.name || 'Apresentação';
    if (counterEl) counterEl.textContent = `${this.currentIndex + 1} / ${scenes.length}`;
    if (progEl) progEl.style.width = `${((this.currentIndex + 1) / Math.max(1, scenes.length)) * 100}%`;
  }

  renderStrip() {
    const scenes = this.getScenes();
    const listEl = this.stripEl.querySelector('.scenes-list');
    if (!listEl) return;

    if (!scenes.length) {
      listEl.innerHTML = '<span class="scenes-empty">Nenhuma cena ainda — clique em "+ Capturar Cena"</span>';
      return;
    }

    listEl.innerHTML = scenes
      .map(
        (sc, idx) => `
        <div class="scene-pill ${idx === this.currentIndex ? 'active' : ''}" data-sc-idx="${idx}">
          <span class="scene-num">${idx + 1}</span>
          <span class="scene-name" title="Clique para voar até esta cena">${sc.name}</span>
          <button class="scene-del" data-sc-del="${idx}" title="Remover cena">×</button>
        </div>`
      )
      .join('');

    listEl.querySelectorAll('.scene-pill').forEach((pill) => {
      pill.addEventListener('click', (e) => {
        if (e.target.closest('.scene-del')) return;
        this.goToScene(Number(pill.dataset.scIdx));
      });
    });

    listEl.querySelectorAll('.scene-del').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.scDel);
        scenes.splice(idx, 1);
        this.setScenes(scenes);
        if (this.currentIndex >= scenes.length) this.currentIndex = Math.max(0, scenes.length - 1);
        this.renderStrip();
        this.onDirty();
      });
    });
  }
}
