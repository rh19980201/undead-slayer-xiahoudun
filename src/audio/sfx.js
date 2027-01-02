// Zero-dependency procedural Web Audio tactical SFX synthesizer for 《铁壁防线 / IRON BULWARK》
// Includes per-sound cooldown throttling (>=50ms) so dense squad volleys stay crisp and punchy.

const STORAGE_KEY = "iron_bulwark_muted";

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    try {
      this.muted = localStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      this.muted = false;
    }
    this.noiseBuffer = null;
    this.lastPlayed = new Map();
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.buildNoiseBuffer();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(val) {
    this.muted = Boolean(val);
    try {
      localStorage.setItem(STORAGE_KEY, this.muted ? "1" : "0");
    } catch {
      // Ignore storage errors
    }
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  buildNoiseBuffer() {
    const rate = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, Math.round(rate * 0.5), rate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  canPlay(name, minGapMs = 55) {
    const now = performance.now();
    const prev = this.lastPlayed.get(name) ?? 0;
    if (now - prev < minGapMs) return false;
    this.lastPlayed.set(name, now);
    return true;
  }

  tone(freq, endFreq, dur, type = "sawtooth", vol = 0.08, delay = 0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.015);
  }

  noise(dur, filterFreq, vol = 0.07, delay = 0, q = 1.4) {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(q, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.015);
  }

  play(name) {
    if (this.muted || !this.ctx || this.ctx.state !== "running") return;
    switch (name) {
      case "rifle":
        if (!this.canPlay("rifle", 68)) return;
        this.noise(0.055, 1950, 0.065, 0, 1.8);
        this.tone(360, 120, 0.045, "triangle", 0.04);
        break;
      case "shotgun":
        if (!this.canPlay("shotgun", 110)) return;
        this.noise(0.14, 720, 0.12, 0, 0.9);
        this.tone(180, 52, 0.12, "sawtooth", 0.075);
        break;
      case "sniper":
        if (!this.canPlay("sniper", 120)) return;
        this.noise(0.11, 2400, 0.09, 0, 1.3);
        this.tone(980, 140, 0.15, "sawtooth", 0.085);
        break;
      case "cryo":
        if (!this.canPlay("cryo", 90)) return;
        this.tone(1420, 880, 0.09, "sine", 0.055);
        this.noise(0.06, 3600, 0.04, 0, 2.8);
        break;
      case "tesla":
        if (!this.canPlay("tesla", 95)) return;
        this.tone(680, 190, 0.08, "square", 0.045);
        this.tone(1280, 420, 0.07, "sawtooth", 0.035, 0.015);
        break;
      case "mortar":
        if (!this.canPlay("mortar", 140)) return;
        this.noise(0.24, 380, 0.13, 0, 0.7);
        this.tone(150, 36, 0.25, "triangle", 0.12);
        break;
      case "crateHit":
        if (!this.canPlay("crateHit", 80)) return;
        this.tone(520, 340, 0.04, "triangle", 0.045);
        break;
      case "crateBreak":
        if (!this.canPlay("crateBreak", 90)) return;
        this.tone(523, 784, 0.12, "triangle", 0.1);
        this.tone(784, 1046, 0.16, "triangle", 0.09, 0.06);
        this.noise(0.12, 1600, 0.08, 0, 1.5);
        break;
      case "recruit":
        if (!this.canPlay("recruit", 120)) return;
        this.tone(440, 660, 0.1, "triangle", 0.09);
        this.tone(660, 880, 0.16, "sine", 0.09, 0.06);
        break;
      case "shockwave":
        if (!this.canPlay("shockwave", 200)) return;
        this.noise(0.35, 520, 0.16, 0, 0.65);
        this.tone(240, 42, 0.38, "sawtooth", 0.14);
        this.tone(860, 220, 0.28, "sine", 0.1, 0.03);
        break;
      case "weakpointHit":
        if (!this.canPlay("weakpointHit", 70)) return;
        this.tone(1120, 640, 0.07, "triangle", 0.085);
        this.noise(0.06, 2800, 0.06, 0, 2.5);
        break;
      case "bossInterrupt":
        if (!this.canPlay("bossInterrupt", 200)) return;
        this.tone(330, 880, 0.12, "triangle", 0.12);
        this.tone(880, 1320, 0.2, "sine", 0.11, 0.08);
        this.noise(0.22, 950, 0.13, 0, 1.0);
        break;
      case "wallHit":
        if (!this.canPlay("wallHit", 120)) return;
        this.tone(120, 44, 0.16, "sawtooth", 0.12);
        this.noise(0.14, 340, 0.11, 0, 0.8);
        break;
      case "buy":
        if (!this.canPlay("buy", 70)) return;
        this.tone(620, 930, 0.09, "triangle", 0.085);
        this.tone(930, 1240, 0.12, "sine", 0.07, 0.05);
        break;
      case "uiClick":
        if (!this.canPlay("uiClick", 50)) return;
        this.tone(720, 520, 0.035, "triangle", 0.045);
        break;
      case "victory":
        if (!this.canPlay("victory", 400)) return;
        [523, 659, 784, 1046].forEach((f, idx) => {
          this.tone(f, f * 1.01, 0.22, "triangle", 0.09, idx * 0.09);
        });
        break;
      case "defeat":
        if (!this.canPlay("defeat", 400)) return;
        [330, 277, 220, 165].forEach((f, idx) => {
          this.tone(f, f * 0.94, 0.26, "sawtooth", 0.08, idx * 0.12);
        });
        break;
      default:
        break;
    }
  }
}
