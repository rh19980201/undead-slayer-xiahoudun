// Zero-dependency procedural Web Audio SFX for 《圣堡守望 3D / CITADEL WATCH 3D》
const STORAGE_KEY = "citadel_watch_muted";

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    try { this.muted = localStorage.getItem(STORAGE_KEY) === "1"; } catch {}
    this.noiseBuffer = null;
    this.lastPlayed = new Map();
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const rate = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, Math.round(rate * 0.5), rate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
  }

  setMuted(v) {
    this.muted = Boolean(v);
    try { localStorage.setItem(STORAGE_KEY, this.muted ? "1" : "0"); } catch {}
    return this.muted;
  }

  toggleMute() { return this.setMuted(!this.muted); }

  can(name, ms = 60) {
    const now = performance.now();
    if (now - (this.lastPlayed.get(name) ?? 0) < ms) return false;
    this.lastPlayed.set(name, now);
    return true;
  }

  tone(f0, f1, dur, type = "triangle", vol = 0.08, delay = 0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(24, f0), now);
    o.frequency.exponentialRampToValueAtTime(Math.max(24, f1), now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(now); o.stop(now + dur + 0.02);
  }

  noise(dur, freq, vol = 0.08, delay = 0, q = 1.2) {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = "bandpass"; f.frequency.setValueAtTime(freq, now); f.Q.setValueAtTime(q, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    s.connect(f); f.connect(g); g.connect(this.ctx.destination);
    s.start(now); s.stop(now + dur + 0.02);
  }

  play(name) {
    if (this.muted || !this.ctx || this.ctx.state !== "running") return;
    switch (name) {
      case "sword": if (!this.can("sword", 80)) return; this.noise(0.11, 1400, 0.08, 0, 1.8); this.tone(520, 180, 0.09, "sawtooth", 0.05); break;
      case "axe": if (!this.can("axe", 100)) return; this.noise(0.14, 720, 0.09, 0, 1.0); this.tone(240, 90, 0.12, "triangle", 0.07); break;
      case "bow": if (!this.can("bow", 70)) return; this.tone(680, 220, 0.07, "triangle", 0.06); this.noise(0.05, 2200, 0.05, 0, 2.2); break;
      case "magic": if (!this.can("magic", 90)) return; this.tone(860, 420, 0.11, "sine", 0.06); this.tone(420, 980, 0.09, "triangle", 0.04, 0.02); break;
      case "dagger": if (!this.can("dagger", 65)) return; this.noise(0.06, 2600, 0.06, 0, 2.4); this.tone(920, 340, 0.05, "triangle", 0.045); break;
      case "spikes": if (!this.can("spikes", 120)) return; this.noise(0.1, 1800, 0.09, 0, 1.6); this.tone(310, 80, 0.1, "square", 0.06); break;
      case "kegBoom": if (!this.can("kegBoom", 100)) return; this.noise(0.36, 380, 0.18, 0, 0.6); this.tone(150, 34, 0.34, "sawtooth", 0.14); break;
      case "merge": this.tone(523, 784, 0.14, "triangle", 0.1); this.tone(784, 1046, 0.22, "sine", 0.1, 0.07); this.tone(1046, 1568, 0.24, "triangle", 0.09, 0.14); break;
      case "chestBreak": this.tone(587, 880, 0.14, "triangle", 0.11); this.tone(880, 1174, 0.22, "triangle", 0.1, 0.08); this.noise(0.14, 1600, 0.09); break;
      case "meteor": this.noise(0.4, 340, 0.18, 0, 0.6); this.tone(180, 42, 0.38, "sawtooth", 0.14); break;
      case "blizzard": this.tone(1450, 620, 0.25, "sine", 0.1); this.noise(0.32, 3200, 0.08, 0, 1.4); break;
      case "aegis": this.tone(392, 587, 0.22, "triangle", 0.11); this.tone(587, 784, 0.28, "sine", 0.1, 0.08); break;
      case "bossRoar": this.tone(130, 56, 0.45, "sawtooth", 0.15); this.noise(0.35, 320, 0.12, 0.05, 0.8); break;
      case "gateHit": if (!this.can("gateHit", 120)) return; this.tone(110, 42, 0.18, "sawtooth", 0.13); this.noise(0.14, 360, 0.12); break;
      case "uiClick": if (!this.can("uiClick", 45)) return; this.tone(720, 540, 0.04, "triangle", 0.045); break;
      case "victory": [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f * 1.01, 0.26, "triangle", 0.1, i * 0.1)); break;
      case "defeat": [330, 277, 220, 165].forEach((f, i) => this.tone(f, f * 0.94, 0.28, "sawtooth", 0.08, i * 0.12)); break;
      default: break;
    }
  }
}
