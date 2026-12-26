/* Sons et musique générés en WebAudio (aucun fichier audio). */
(function () {
  'use strict';

  /* « Vive le vent » / Jingle Bells (J. Pierpont, 1857, domaine public).
     [note MIDI ou 0 pour un silence, durée en croches] */
  const TUNE = [
    [76, 2], [76, 2], [76, 4], [76, 2], [76, 2], [76, 4], [76, 2], [79, 2], [72, 3], [74, 1], [76, 6], [0, 2],
    [77, 2], [77, 2], [77, 3], [77, 1], [77, 2], [76, 2], [76, 2], [76, 1], [76, 1], [76, 2], [74, 2], [74, 2], [76, 2], [74, 4], [79, 4],
    [76, 2], [76, 2], [76, 4], [76, 2], [76, 2], [76, 4], [76, 2], [79, 2], [72, 3], [74, 1], [76, 6], [0, 2],
    [77, 2], [77, 2], [77, 3], [77, 1], [77, 2], [76, 2], [76, 2], [76, 1], [76, 1], [79, 2], [79, 2], [77, 2], [74, 2], [72, 6], [0, 2],
  ];
  const BASS = [48, 48, 48, 48, 53, 48, 50, 55, 48, 48, 48, 48, 53, 48, 55, 48]; // une par mesure
  const BEAT = 0.145;            // une croche, en secondes ; accélère avec la piste
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  const Sound = {
    ctx: null, muted: false, playing: false, tempo: 1,

    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 1;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    },
    setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 1; },

    tone(freq, dur, type, vol, at, to) {
      if (!this.ctx) return;
      if (this.drunk) freq *= 1 + 0.035 * Math.sin((at || this.ctx.currentTime) * 3.1);
      const t0 = Math.max(this.ctx.currentTime, at || 0), o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t0);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
      g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(g); g.connect(this.master); o.start(t0); o.stop(t0 + dur + 0.02);
    },
    noise(dur, vol, freq) {
      if (!this.ctx) return;
      const n = Math.floor(this.ctx.sampleRate * dur), b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol;
      s.connect(f); f.connect(g); g.connect(this.master); s.start();
    },
    _t(d) { return this.ctx ? this.ctx.currentTime + d : 0; },

    pickup(n) { const f = 880 * Math.pow(2, (n || 0) / 12); this.tone(f, 0.08, 'square', 0.06); this.tone(f * 1.5, 0.12, 'square', 0.06, this._t(0.06)); },
    move() { this.noise(0.12, 0.16, 2600); },
    jump() { this.tone(300, 0.3, 'triangle', 0.16, 0, 900); },
    land() { this.noise(0.18, 0.3, 900); },
    power() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.14, 'square', 0.07, this._t(i * 0.07))); },
    bump() { this.tone(180, 0.18, 'square', 0.12, 0, 80); this.noise(0.15, 0.3, 700); },
    crash() { this.tone(240, 0.5, 'sawtooth', 0.14, 0, 50); this.noise(0.45, 0.5, 600); },
    cheers() { [1568, 2093, 1760, 2349].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.1, this._t(i * 0.11))); },
    hic() { this.tone(340, 0.09, 'square', 0.08, 0, 820); },
    horn() { this.tone(147, 0.7, 'sawtooth', 0.09); this.tone(185, 0.7, 'sawtooth', 0.07); },
    smash() { this.noise(0.22, 0.45, 480); this.tone(130, 0.14, 'square', 0.09, 0, 55); },
    click() { this.tone(660, 0.06, 'square', 0.06); },
    level(n) { this.tempo = Math.min(1.35, 1 + n * 0.06); [392, 523, 659, 1047].forEach((f, i) => this.tone(f, i === 3 ? 0.35 : 0.12, 'square', 0.07, this._t(i * 0.1))); },
    tick(last) { this.tone(last ? 1047 : 523, last ? 0.25 : 0.1, 'square', 0.08); },
    win() { [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.16, 'square', 0.07, this._t(i * 0.09))); },

    /* musique : quelques notes programmées à l'avance, jamais plus */
    music(on) {
      this.playing = on;
      if (!on || !this.ctx) { clearInterval(this._iv); this._iv = 0; return; }
      if (this._iv) return;
      this._i = 0; this._e = 0; this._next = this.ctx.currentTime + 0.1;
      this._iv = setInterval(() => {
        if (this.ctx.currentTime > this._next + 0.5) this._next = this.ctx.currentTime + 0.05;
        while (this._next < this.ctx.currentTime + 0.35) {
          const [m, n] = TUNE[this._i], EIGHTH = BEAT / this.tempo;
          if (m) this.tone(hz(m), n * EIGHTH * 0.85, 'square', 0.026, this._next);
          for (let k = 0; k < n; k++) {
            const e = this._e + k, at = this._next + k * EIGHTH, b = BASS[Math.floor(e / 8) % BASS.length];
            if (e % 4 === 0) this.tone(hz(b), 0.2, 'triangle', 0.075, at);
            if (e % 4 === 2) { this.tone(hz(b + 12), 0.1, 'triangle', 0.045, at); this.tone(6200, 0.03, 'square', 0.006, at); }
          }
          this._e = (this._e + n) % 128; this._next += n * EIGHTH; this._i = (this._i + 1) % TUNE.length;
        }
      }, 90);
    },
  };
  window.Sound = Sound;
})();
