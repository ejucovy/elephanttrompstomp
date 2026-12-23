// Everything you hear is synthesised here.
export class Sound {
  constructor() { this.on = true; this.step = 0; }
  start() {
    if (this.c) { this.c.resume?.().catch?.(() => {}); return; }
    try {
      const c = this.c = new (self.AudioContext || self.webkitAudioContext)(), k = c.createDynamicsCompressor(); this.out = c.createGain(); this.out.gain.value = this.on ? 0.7 : 0; this.out.connect(k); k.connect(c.destination);
      const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
      const r = c.createBuffer(2, c.sampleRate * 1.8, c.sampleRate); for (let q = 0; q < 2; q++) { const e = r.getChannelData(q); for (let i = 0; i < e.length; i++) e[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / e.length, 3); }
      this.rev = c.createConvolver(); this.rev.buffer = r; const g = c.createGain(); g.gain.value = 0.25; this.rev.connect(g); g.connect(this.out);
      this.mus = c.createGain(); this.mus.gain.value = 0.34; this.mus.connect(this.out); this.mus.connect(this.rev); this.next = c.currentTime + 0.1;
    } catch { this.c = null; }
  }
  mute(m) { this.on = !m; if (this.c) this.out.gain.setTargetAtTime(m ? 0 : 0.7, this.c.currentTime, 0.05); }
  tone(f0, f1, dur, vol, type = 'sine', at = 0, dst) { const c = this.c; if (!c) return; const t = Math.max(c.currentTime, at || 0), o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(dst || this.out); o.start(t); o.stop(t + dur + 0.05); }
  hiss(f, q, dur, vol, type = 'lowpass', at = 0, dst) { const c = this.c; if (!c) return; const t = Math.max(c.currentTime, at || 0), s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b); b.connect(g); g.connect(dst || this.out); g.connect(this.rev); s.start(t, Math.random()); s.stop(t + dur + 0.05); }
  stomp(p = 1) { this.tone(110, 28, 0.35 + 0.25 * p, 0.8 * p); this.hiss(500 + 500 * p, 0.7, 0.25 + 0.2 * p, 0.5 * p); }
  crunch(s = 1) { for (let i = 0; i < 3; i++) this.hiss(900 + Math.random() * 1800 / Math.max(s, 0.4), 2, 0.08, 0.22, 'bandpass', this.c ? this.c.currentTime + i * 0.035 : 0); }
  gulp(n = 0) { const f = 190 * Math.pow(1.045, Math.min(n, 24)); this.tone(f, f * 2.1, 0.1, 0.22); this.tone(f * 0.7, f * 0.5, 0.12, 0.18, 'sine', this.c ? this.c.currentTime + 0.09 : 0); }
  shot() { this.tone(900, 200, 0.12, 0.08, 'square'); }
  hurt() { this.tone(240, 90, 0.22, 0.2, 'sawtooth'); }
  no() { this.tone(130, 90, 0.18, 0.18, 'triangle'); }
  trumpet(size = 1) {
    const c = this.c; if (!c) return; const t = c.currentTime, g = c.createGain(), b = c.createBiquadFilter(), d = 1.1; b.type = 'bandpass'; b.frequency.setValueAtTime(700, t); b.frequency.linearRampToValueAtTime(1500, t + 0.25); b.frequency.linearRampToValueAtTime(800, t + d); b.Q.value = 1.4;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.08); g.gain.setValueAtTime(0.45, t + 0.6); g.gain.exponentialRampToValueAtTime(0.001, t + d); b.connect(g); g.connect(this.out); g.connect(this.rev);
    const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 27; lg.gain.value = 26; l.connect(lg); l.start(t); l.stop(t + d);
    for (const m of [1, 1.503, 2.01]) { const o = c.createOscillator(), f = 330 * m / Math.pow(size, 0.35); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.7, t); o.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.18); o.frequency.exponentialRampToValueAtTime(f * 1.25, t + 0.6); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + d); lg.connect(o.frequency); o.connect(b); o.start(t); o.stop(t + d); }
  }
  at(t) { return this.c ? this.c.currentTime + t : 0; }
  boom(k = 1) { this.tone(150, 22, .5 + .4 * k, .9 * k); this.hiss(1400, .5, .5 + .5 * k, .6 * k); this.hiss(300, .6, .9 + .6 * k, .5 * k); }
  creak(k = 1) { for (let i = 0; i < 4; i++) this.tone(140 - i * 14, 90 - i * 8, .1, .06 + .04 * Math.min(1, k), 'sawtooth', this.at(i * .09)); }
  clack(n) { const f = 260 * Math.pow(1.07, Math.min(n, 24)); this.tone(f, f * 1.5, .1, .25, 'triangle'); }
  fart() { const f = 70 + Math.random() * 70; for (let i = 0; i < 5; i++) this.tone(f * (1 + Math.random() * .5), f * .6, .07, .16, 'sawtooth', this.at(i * .045)); this.hiss(500, 1.5, .3, .22, 'bandpass'); }
  burp() { for (let i = 0; i < 9; i++) this.tone(95 + 25 * Math.sin(i) , 70, .075, .26, 'sawtooth', this.at(i * .05)); this.hiss(420, 2, .5, .3, 'bandpass'); }
  squeak(k = 1) { for (let i = 0; i < 3; i++) this.tone(1500 * k, 2600 * k, .09, .12, 'triangle', this.at(i * .11)); }
  pop() { this.tone(500, 1300, .12, .16); this.tone(900, 1900, .1, .1, 'sine', this.at(.1)); }
  cheer(n = 10) { const N = Math.min(7, 3 + (n / 12 | 0)); for (let i = 0; i < N; i++) this.tone(392 * Math.pow(2, [0, 4, 7, 12, 16, 19, 24][i] / 12), 392 * Math.pow(2, [0, 4, 7, 12, 16, 19, 24][i] / 12), .22, .16, 'triangle', this.at(i * .07)); }
  power() { for (let i = 0; i < 8; i++) this.tone(196 * Math.pow(2, i / 6), 196 * Math.pow(2, (i + 2) / 6), .14, .14, 'square', this.at(i * .045)); this.trumpet(.8); }
  evolve() { for (let i = 0; i < 14; i++) this.tone(110 * Math.pow(2, [0, 3, 7, 10, 12][i % 5] / 12 + (i / 5 | 0)), 112 * Math.pow(2, [0, 3, 7, 10, 12][i % 5] / 12 + (i / 5 | 0)), 0.5, 0.1, 'triangle', this.c ? this.c.currentTime + i * 0.09 : 0, this.mus); this.hiss(3000, 0.5, 1.6, 0.18); }
  // stomping percussion and a walking bass that gets slower, lower and stranger as you grow
  music(stage, heat, rush = 1) {
    const c = this.c; if (!c || c.state !== 'running') return; if (this.next < c.currentTime - 1) this.next = c.currentTime;
    const bpm = [112, 118, 108, 96, 84, 72][stage] * rush, root = [55, 55, 49, 43.65, 41.2, 36.7][stage], sc = stage < 3 ? [0, 3, 5, 7, 10] : [0, 2, 3, 7, 8];
    while (this.next < c.currentTime + 0.15) {
      const t = this.next, s = this.step++ % 32, bar = this.step / 32 | 0, n = k => root * Math.pow(2, k / 12), h = (s * 7 + bar * 5) % 11, m = this.mus;
      if (s % 8 === 0 || (s % 16 === 11)) this.tone(95, 38, 0.3, 0.75, 'sine', t, m);
      if (s % 8 === 4) this.hiss(1600, 0.8, 0.12, 0.28, 'bandpass', t, m); if (s % 2 && stage < 4) this.hiss(7000, 1, 0.03, 0.1, 'highpass', t, m);
      if ([0, 3, 6, 10, 14, 16, 19, 22, 26, 28].includes(s)) this.tone(n(sc[(s >> 2) % 3]), n(sc[(s >> 2) % 3]) * 0.99, 0.24, 0.34, 'triangle', t, m);
      if (h < 3 + heat * 4 && s % 2 === 0) this.tone(n(24 + sc[h % 5] + (h > 5 ? 12 : 0)), n(24 + sc[h % 5]) , stage > 3 ? 0.9 : 0.22, 0.1, stage > 3 ? 'sine' : 'triangle', t, m);
      if (s === 0 && stage > 2) for (const k of [12, 19, 27]) this.tone(n(k), n(k) * 1.003, 3.4, 0.06, 'sawtooth', t, m);
      this.next += 60 / bpm / 4;
    }
  }
}
