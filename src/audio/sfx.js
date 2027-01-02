// 《英灵突围 3D / HERO RUSH 3D》V7.0 — Crisp Procedural WebAudio Sound Engine
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastPlayed = new Map();
  }

  setMuted(m) {
    this.muted = Boolean(m);
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      try {
        this.ctx = new AC();
      } catch {
        this.ctx = null;
      }
    }
  }

  tone(freq, dur, type = "triangle", vol = 0.08, slideTo = null) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(dur, vol = 0.09, lowpass = 900) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const len = Math.max(128, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = "lowpass";
    flt.frequency.value = lowpass;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt);
    flt.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
  }

  play(key) {
    if (this.muted || !this.ctx) return;
    const now = performance.now();
    const prev = this.lastPlayed.get(key) ?? 0;
    const minGap = key === "gem" ? 55 : key === "uiClick" ? 30 : 70;
    if (now - prev < minGap) return;
    this.lastPlayed.set(key, now);

    switch (key) {
      case "sword": this.tone(360, 0.11, "sawtooth", 0.045, 160); this.noise(0.08, 0.045, 2200); break;
      case "axe": this.tone(180, 0.14, "sawtooth", 0.055, 85); break;
      case "bow": this.tone(680, 0.09, "triangle", 0.045, 340); break;
      case "dagger": this.tone(920, 0.06, "triangle", 0.04, 480); break;
      case "magic": this.tone(540, 0.14, "sine", 0.05, 880); break;
      case "gem": this.tone(720 + Math.random() * 260, 0.09, "sine", 0.048, 1280); break;
      case "dash": this.noise(0.14, 0.06, 2600); this.tone(320, 0.12, "triangle", 0.05, 680); break;
      case "ult":
        this.tone(260, 0.35, "sawtooth", 0.07, 620);
        setTimeout(() => this.tone(523, 0.35, "triangle", 0.08, 1046), 70);
        break;
      case "levelUp":
        this.tone(523, 0.12, "triangle", 0.075);
        setTimeout(() => this.tone(659, 0.12, "triangle", 0.075), 65);
        setTimeout(() => this.tone(784, 0.22, "triangle", 0.085), 130);
        break;
      case "kegBoom": this.noise(0.32, 0.14, 520); this.tone(110, 0.28, "sine", 0.11, 38); break;
      case "chestBreak":
        this.tone(587, 0.12, "triangle", 0.08);
        setTimeout(() => this.tone(880, 0.24, "sine", 0.08), 80);
        break;
      case "bossRoar": this.noise(0.45, 0.12, 340); this.tone(96, 0.45, "sawtooth", 0.09, 44); break;
      case "hurt": this.tone(175, 0.12, "sawtooth", 0.06, 80); break;
      case "uiClick": this.tone(620, 0.06, "triangle", 0.045, 820); break;
      case "victory":
        [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, "triangle", 0.08), i * 85));
        break;
      case "defeat":
        [330, 294, 247, 196].forEach((f, i) => setTimeout(() => this.tone(f, 0.28, "sawtooth", 0.055), i * 110));
        break;
      default: break;
    }
  }
}
