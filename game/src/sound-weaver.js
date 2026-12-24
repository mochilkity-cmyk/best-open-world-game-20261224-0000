// sound-weaver.js — every sound in Lantern Terraces is woven from WebAudio
// oscillators at runtime: a pentatonic gamelan-ish loop, footsteps, splashes,
// cart putter, delivery chimes. No audio files, no network.

export class ValleySoundWeaver {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicTimer = 0;
    this.stepIndex = 0;
    this.muted = false;
  }

  unlockValleyAudio() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.ctx = new AudioCtor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  tone(freq, dur, type = "sine", gain = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    osc.connect(env).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noiseBurst(dur, gain = 0.1, filterFreq = 900, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28;
      data[i] = last;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = filterFreq;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(gain, t0);
    env.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    src.connect(filter).connect(env).connect(this.master);
    src.start(t0);
  }

  playFootstep(onPath) { this.noiseBurst(0.07, onPath ? 0.05 : 0.035, onPath ? 1400 : 700); }
  playSplash() { this.noiseBurst(0.28, 0.12, 1100); this.tone(320, 0.22, "sine", 0.05, 140); }
  playCartPutter() { this.tone(74, 0.09, "square", 0.045, 52); this.noiseBurst(0.05, 0.03, 500); }
  playBoatCreak() { this.tone(180, 0.3, "triangle", 0.05, 120); this.noiseBurst(0.2, 0.04, 600); }
  playCollectChime() { this.tone(880, 0.35, "sine", 0.14); this.tone(1318, 0.4, "sine", 0.1, null, 0.09); }
  playDeliverFanfare() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.5, "triangle", 0.16, null, i * 0.11));
    this.noiseBurst(0.4, 0.05, 3200, 0.1);
  }
  playDiscoveryBell() { this.tone(1046, 0.9, "sine", 0.12); this.tone(1568, 0.7, "sine", 0.06, null, 0.05); }
  playFireflySparkle() { this.tone(1568, 0.25, "sine", 0.1, 2093); }
  playDeniedBuzz() { this.tone(160, 0.18, "sawtooth", 0.06, 110); }
  playWinChoir() {
    [392, 523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 1.1, "triangle", 0.15, null, i * 0.16));
  }
  playLoseDusk() { [440, 392, 330, 262].forEach((f, i) => this.tone(f, 0.8, "triangle", 0.13, null, i * 0.24)); }

  updateValleyMusic(dt, playing) {
    if (!this.ctx || this.muted || !playing) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.42;
    // Slendro-flavoured pentatonic plucks over a soft gong every eight steps.
    const scale = [262, 294, 330, 392, 440, 523, 587, 659];
    const pattern = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 3, 2];
    const note = scale[pattern[this.stepIndex % pattern.length]];
    this.tone(note, 0.65, "triangle", 0.055);
    this.tone(note * 2, 0.3, "sine", 0.018);
    if (this.stepIndex % 8 === 0) this.tone(131, 1.8, "sine", 0.09);
    if (this.stepIndex % 4 === 2) this.noiseBurst(0.04, 0.015, 5200);
    this.stepIndex++;
  }
}
