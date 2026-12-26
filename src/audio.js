// All notes and effects are synthesized locally after a user gesture.
export class Sound {
  constructor() {
    this.levels = [0.34, 0.57];
    this.muted = false;
    this.beat = 0;
    this.next = 0;
  }
  unlock() {
    try {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return;
      }
      const ctx = (this.ctx = new AudioContext());
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.7;
      const limiter = ctx.createDynamicsCompressor();
      this.master.connect(limiter).connect(ctx.destination);
      this.buses = this.levels.map((v) => {
        const g = ctx.createGain();
        g.gain.value = v;
        g.connect(this.master);
        return g;
      });
      for (const hz of [55, 110.7, 164.8]) {
        const hum = ctx.createOscillator(),
          vol = ctx.createGain();
        hum.frequency.value = hz;
        vol.gain.value = 0.022;
        hum.connect(vol).connect(this.buses[0]);
        hum.start();
      }
    } catch {
      this.ctx = null;
    }
  }
  volume(i, value) {
    this.levels[i] = value;
    this.buses?.[i].gain.setTargetAtTime(value, this.ctx.currentTime, 0.02);
  }
  mute() {
    this.muted = !this.muted;
    this.master?.gain.setTargetAtTime(this.muted ? 0 : 0.7, this.ctx.currentTime, 0.018);
  }
  tone(hz, end, length, level, shape = 'sine', wait = 0, bus = 1) {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx,
        t = ctx.currentTime + wait;
      const o = ctx.createOscillator(),
        g = ctx.createGain();
      o.type = shape;
      o.frequency.setValueAtTime(hz, t);
      o.frequency.exponentialRampToValueAtTime(end, t + length);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(level, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + length);
      o.connect(g).connect(this.buses[bus]);
      o.start(t);
      o.stop(t + length + 0.02);
    } catch {}
  }
  score(game) {
    if (!this.ctx || game.frozen || this.muted) return;
    const now = this.ctx.currentTime;
    if (this.next > now) return;
    const live = game.phase === 'wave',
      step = live ? 0.226 - game.wave * 0.005 : 0.355;
    const bass = [110, 146.83, 98, 130.81][Math.floor(this.beat / 16) % 4];
    const i = this.beat % 8;
    const pitch = bass * [2, 3, 4, 4.75, 3, 2.375, 4, 6][i];
    if (i % 4 === 0) this.tone(bass, bass, step * 4, 0.16, 'triangle', 0, 0);
    if (live || i % 2 === 0) this.tone(pitch, pitch, step * 2, 0.065, 'sine', 0, 0);
    if (live && i % 2 === 0) this.tone(160, 42, 0.21, 0.13, 'sine', 0, 0);
    if (live && game.wave >= 5 && i % 2) this.tone(960, 430, 0.044, 0.022, 'triangle', 0, 0);
    this.next = now + step;
    this.beat++;
  }
  effect(key) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (key === 'click') this.tone(580, 370, 0.075, 0.11);
    if (key === 'income') this.tone(1150, 1480, 0.15, 0.065);
    if (key === 'fire' && !(this.zap > t)) {
      this.zap = t + 0.095;
      this.tone(870, 110, 0.12, 0.083, 'triangle');
    }
    if (key === 'breach') this.tone(210, 31, 0.68, 0.23, 'sawtooth');
    if (key === 'pulse') this.tone(110, 1540, 0.7, 0.21, 'triangle');
    if (key === 'alarm')
      for (let n = 0; n < 2; n++) this.tone(455, 920, 0.36, 0.115, 'triangle', n * 0.35);
    const notes = {
      won: [330, 494, 554, 659, 880, 988, 1318],
      lost: [330, 277, 220, 164, 110],
      clear: [330, 494, 660],
      build: [520, 655, 780, 1040],
    }[key];
    notes?.forEach((hz, i) =>
      this.tone(hz, hz, 0.54, 0.18, 'triangle', i * (key === 'build' ? 0.066 : 0.15)),
    );
  }
  dispose() {
    this.ctx?.close().catch(() => {});
  }
}
