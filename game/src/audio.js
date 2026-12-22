// Procedural WebAudio: engine hum that tracks speed, drift hiss, item
// arpeggios, countdown beeps and a little podium fanfare. No audio files.
// Everything is created lazily on the first user gesture (browser policy).

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
    this.driftGain = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);

    // engine: two detuned saws through a lowpass, pitch set per frame
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineSub = this.ctx.createOscillator();
    this.engineSub.type = 'square';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter);
    this.engineSub.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    this.engineSub.start();

    // drift: filtered noise loop, gain raised while sliding
    const len = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const band = this.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1400;
    band.Q.value = 0.8;
    this.driftGain = this.ctx.createGain();
    this.driftGain.gain.value = 0;
    noise.connect(band);
    band.connect(this.driftGain);
    this.driftGain.connect(this.master);
    noise.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  /** Per-frame: speedPct 0..1.4, drifting bool, racing bool. */
  update(speedPct, drifting, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const freq = 55 + speedPct * 165;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    this.engineSub.frequency.setTargetAtTime(freq / 2, t, 0.05);
    this.engineGain.gain.setTargetAtTime(racing ? 0.045 + speedPct * 0.05 : 0, t, 0.08);
    this.driftGain.gain.setTargetAtTime(drifting ? 0.11 : 0, t, 0.05);
  }

  tone(freq, dur = 0.14, type = 'sine', gain = 0.16, delay = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  beep(final) { this.tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.12); }
  pickup() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.15, i * 0.06)); }
  boost() { this.tone(220, 0.45, 'sawtooth', 0.1, 0, 980); }
  rocket() { this.tone(300, 0.6, 'sawtooth', 0.09, 0, 1600); }
  banana() { this.tone(900, 0.25, 'sine', 0.14, 0, 300); }
  shield() { this.tone(520, 0.3, 'sine', 0.13, 0, 780); }
  spin() { this.tone(700, 0.55, 'triangle', 0.15, 0, 140); }
  bump() { this.tone(120, 0.12, 'square', 0.14); }
  lap(final) {
    const notes = final ? [784, 988, 1175, 1568] : [784, 1047];
    notes.forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.15, i * 0.09));
  }
  fanfare(win) {
    const notes = win ? [523, 659, 784, 1047, 784, 1047] : [392, 523, 659, 784];
    notes.forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.17, i * 0.16));
  }
}
