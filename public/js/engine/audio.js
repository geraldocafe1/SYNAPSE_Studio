// Web Audio API Tactile Micro-SFX, Data Sonification Synth & Web Speech Narrator

const PENTATONIC_HZ = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq = 440, duration = 0.08, type = 'sine', volume = 0.045, slideTo = null) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this.tone(520, 0.045, 'triangle', 0.025, 380);
  }

  playConnect() {
    this.tone(440, 0.09, 'sine', 0.04, 660);
    setTimeout(() => this.tone(660, 0.12, 'sine', 0.035, 880), 45);
  }

  playPulse() {
    this.tone(740, 0.04, 'sine', 0.015, 880);
  }

  playChime() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      setTimeout(() => this.tone(f, 0.25, 'sine', 0.045), idx * 90);
    });
  }

  playCamera() {
    this.tone(240, 0.14, 'sine', 0.03, 360);
  }
}

export const sfx = new SoundEngine();

// Continuous Data Sonifier for Sonic Nodes
export class DataSonifier {
  constructor() {
    this.playing = false;
    this.timer = null;
    this.step = 0;
    this.values = [0.2, 0.5, 0.7, 0.4, 0.9, 0.6];
    this.analyser = null;
    this.masterGain = null;
    this.tempo = 180; // ms per note
    this.wave = 'triangle';
  }

  setValues(nums) {
    if (Array.isArray(nums) && nums.length > 0) {
      this.values = nums.slice(0, 64);
    }
  }

  start() {
    if (this.playing) return;
    const ctx = sfx.ensureContext();
    if (!ctx) return;

    if (!this.analyser) {
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = 0.18;
      this.masterGain.connect(this.analyser);
      this.analyser.connect(ctx.destination);
    }

    this.playing = true;
    const tick = () => {
      if (!this.playing) return;
      const vals = this.values;
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const span = max - min || 1;
      const raw = vals[this.step % vals.length];
      const norm = Math.max(0, Math.min(1, (raw - min) / span));
      const idx = Math.min(PENTATONIC_HZ.length - 1, Math.floor(norm * PENTATONIC_HZ.length));
      const freq = PENTATONIC_HZ[idx];

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = this.wave;
      osc.frequency.setValueAtTime(freq, now);

      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.55, now + 0.02);
      env.gain.exponentialRampToValueAtTime(0.001, now + this.tempo / 1000 * 1.4);

      osc.connect(env);
      env.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + this.tempo / 1000 * 1.5);

      this.step = (this.step + 1) % Math.max(1, vals.length);
      this.timer = setTimeout(tick, this.tempo);
    };
    tick();
  }

  stop() {
    this.playing = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  getWaveform(targetArray) {
    if (!this.analyser || !this.playing) return false;
    this.analyser.getByteTimeDomainData(targetArray);
    return true;
  }
}

export function speakText(text, rate = 1.05, onEnd = null) {
  if (!('speechSynthesis' in window)) return false;
  window.speechSynthesis.cancel();
  const clean = String(text || '')
    .replace(/[#*_`>]/g, '')
    .trim();
  if (!clean) return false;

  const utter = new SpeechSynthesisUtterance(clean);
  utter.lang = 'pt-BR';
  utter.rate = rate;
  const voices = window.speechSynthesis.getVoices();
  const ptVoice = voices.find((v) => v.lang.toLowerCase().startsWith('pt'));
  if (ptVoice) utter.voice = ptVoice;
  if (onEnd) utter.onend = onEnd;
  window.speechSynthesis.speak(utter);
  return true;
}

export function stopSpeech() {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
