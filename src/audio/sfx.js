// Zero-dependency procedural Web Audio API sound synthesizer for crisp action-roguelite combat audio.

const STORAGE_KEY = "undead_slayer_muted";

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem(STORAGE_KEY) === "1";
    this.noiseBuffer = null;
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

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem(STORAGE_KEY, this.muted ? "1" : "0");
    return this.muted;
  }

  buildNoiseBuffer() {
    const rate = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, rate * 0.6, rate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  tone(freq, endFreq, dur, type = "sawtooth", vol = 0.12, delay = 0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  noise(dur, filterFreq, vol = 0.1, delay = 0, q = 1.2) {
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
    src.stop(now + dur + 0.01);
  }

  play(name) {
    if (this.muted || !this.ctx || this.ctx.state !== "running") return;
    switch (name) {
      case "slash1":
        this.noise(0.09, 1300, 0.11, 0, 1.8);
        this.tone(420, 180, 0.08, "triangle", 0.07);
        break;
      case "slash2":
        this.noise(0.1, 1600, 0.12, 0, 2.0);
        this.tone(520, 210, 0.09, "triangle", 0.08);
        break;
      case "slash3":
        this.noise(0.16, 950, 0.16, 0, 1.3);
        this.tone(320, 95, 0.15, "sawtooth", 0.11);
        break;
      case "heavyCleave":
        this.noise(0.24, 650, 0.2, 0, 0.9);
        this.tone(240, 52, 0.26, "sawtooth", 0.16);
        this.tone(110, 38, 0.28, "triangle", 0.18);
        break;
      case "hit":
        this.tone(210, 82, 0.06, "square", 0.08);
        this.noise(0.05, 800, 0.08, 0, 1.5);
        break;
      case "crit":
        this.tone(880, 440, 0.08, "triangle", 0.12);
        this.tone(180, 55, 0.14, "sawtooth", 0.13);
        this.noise(0.12, 2200, 0.14, 0, 2.2);
        break;
      case "parry":
        // Metallic Three Kingdoms blade ring
        this.tone(1480, 1320, 0.28, "triangle", 0.15);
        this.tone(2210, 1980, 0.22, "sine", 0.1);
        this.noise(0.08, 3200, 0.12, 0, 3.0);
        break;
      case "dash":
        this.noise(0.14, 1050, 0.1, 0, 1.0);
        this.tone(280, 640, 0.09, "sine", 0.05);
        break;
      case "fire":
        this.noise(0.28, 420, 0.16, 0, 0.7);
        this.tone(180, 68, 0.22, "sawtooth", 0.09);
        break;
      case "ice":
        this.tone(1350, 720, 0.16, "sine", 0.11);
        this.tone(1920, 1100, 0.12, "triangle", 0.07, 0.02);
        this.noise(0.12, 3400, 0.08, 0, 3.2);
        break;
      case "lightning":
        this.noise(0.22, 2600, 0.18, 0, 1.1);
        this.tone(760, 95, 0.18, "sawtooth", 0.12);
        break;
      case "explosion":
        this.noise(0.35, 320, 0.22, 0, 0.6);
        this.tone(130, 32, 0.34, "sawtooth", 0.18);
        break;
      case "xp":
        this.tone(740, 1080, 0.07, "sine", 0.05);
        break;
      case "levelUp":
        // Pentatonic Chinese chime arpeggio (宫商角徵羽)
        [523.25, 587.33, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this.tone(f, f * 1.01, 0.32, "triangle", 0.11, i * 0.065);
        });
        break;
      case "bossRoar":
        this.tone(98, 42, 0.65, "sawtooth", 0.2);
        this.tone(73, 36, 0.7, "triangle", 0.22);
        this.noise(0.45, 280, 0.14, 0.05, 0.8);
        break;
      case "playerHit":
        this.tone(190, 62, 0.18, "sawtooth", 0.16);
        this.noise(0.14, 520, 0.15, 0, 1.0);
        break;
      case "victory":
        [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this.tone(f, f, 0.45, "triangle", 0.13, i * 0.09);
        });
        break;
      case "defeat":
        [330, 293.66, 261.63, 196].forEach((f, i) => {
          this.tone(f, f * 0.96, 0.45, "sawtooth", 0.1, i * 0.14);
        });
        break;
    }
  }
}
