/* ============================================================
   Ski de Noël — moteur de jeu, sur le modèle de Subway Surfers.

   Repère du monde
     x : colonnes. 0 = centre de la piste, colonne i -> i - 2.5
     y : hauteur au-dessus de la neige
     z : distance devant le skieur (0 = skieur, >0 = plus bas
         dans la pente, <0 = déjà dépassé)
   1 unité = 1 colonne. La caméra est derrière le skieur et
   regarde vers le bas de la piste.
   ============================================================ */
(function () {
  'use strict';

  const LANES = 6;
  const PX = 1 / 26;            // 26 pixels de dessin = 1 colonne
  const CAM_D = 13;             // recul de la caméra
  const Z_CREST = 62;           // la piste bascule derrière cette crête
  const Z_SPAWN = 90;           // construit hors de vue, derrière la crête
  const V0 = 16;

  /* ---------- paliers : une piste plus raide tous les LEVEL_L mètres ----------
     v : vitesse   d : complexité du parcours (0 à 1)
     ease : temps laissé entre deux rangées (plus petit = plus serré) */
  const LEVEL_L = 500;
  const LEVELS = [
    { name: 'Piste verte', color: '#2f9e5b', edge: '#7cc79b', v: V0, d: 0.03, ease: 1.5 },
    { name: 'Piste bleue', color: '#3f78d8', edge: '#7ea6ea', v: 19.5, d: 0.2, ease: 1.34 },
    { name: 'Piste rouge', color: '#d8322f', edge: '#ea8d8a', v: 23.5, d: 0.45, ease: 1.2 },
    { name: 'Piste noire', color: '#2b2436', edge: '#5b5872', v: 27.5, d: 0.75, ease: 1.09 },
    { name: 'Hors-piste', color: '#e07b2a', edge: '#f0ae73', v: 31, d: 1, ease: 1.02 },
  ];
  const levelNo = (w) => Math.max(0, Math.floor(w / LEVEL_L));
  /* après le hors-piste, la vitesse continue de monter, jusqu'à 40 */
  function levelAt(n) {
    const L = LEVELS[Math.min(n, LEVELS.length - 1)], more = Math.max(0, n - LEVELS.length + 1);
    return more ? Object.assign({}, L, { name: `${L.name} ${more + 1}`, v: Math.min(40, L.v + 1.5 * more), ease: Math.max(0.95, L.ease - 0.02 * more) }) : L;
  }
  const JUMP_T = 1.0, JUMP_H = 2.4, FLY_Y = 3.1, RAMP_L = 2.6, RAMP_H = 0.85;
  const MOVER = 0.45;           // les dameuses remontent la piste
  const GIFT_PTS = 25;
  const DUR = { aimant: 10, double: 10, bouclier: 20, traineau: 6, voilier: 5, ivre: 10 };
  const BAR_L = 10, BAR_H = 1.7;  // le bar : 3 colonnes de large, traversable

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (l) => l[Math.floor(Math.random() * l.length)];
  const ALL = [0, 1, 2, 3, 4, 5];
  const laneX = (i) => i - (LANES - 1) / 2;
  const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  /* la vitesse passe d'un palier à l'autre sur 60 m */
  const speedAt = (w) => {
    const n = levelNo(w), v = levelAt(n).v;
    return n ? lerp(levelAt(n - 1).v, v, clamp((w - n * LEVEL_L) / 60, 0, 1)) : v;
  };

  /* gabarit des obstacles : largeur et hauteur en colonnes */
  const KIND = {
    sapin: { wd: 0.86, h: 1.4 }, bonhomme: { wd: 0.84, h: 1.3 }, rocher: { wd: 0.9, h: 0.7 }, barriere: { wd: 0.94, h: 0.8 },
    chalet: { wd: 0.94, h: 1.12, box: { top: '#ffffff', top2: '#dce8f8', side: '#7d4b28', side2: '#5f381d', cap: '#ffffff' } },
    dameuse: { wd: 0.9, h: 1.0, mover: true, box: { top: '#e8ecf4', top2: '#c4ccdc', side: '#a11f2b', side2: '#7a1620', cap: '#d8322f' } },
  };

  class SkiGame {
    constructor(canvas, hooks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.hooks = hooks || {};
      this.state = 'home';       // home | play | pause | count | crash | over
      this.calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.flakes = [];
      for (let i = 0; i < 70; i++) this.flakes.push({ x: rand(-9, 9), y: rand(0, 9), z: rand(-6, 40), v: rand(0.5, 1.3) });
      this._reset();
      this.resize();
      window.addEventListener('resize', () => this.resize());
      this._bindInput();
      this._last = performance.now();
      const loop = (t) => {
        const dt = Math.min((t - this._last) / 1000, 0.1);
        this._last = t;
        this.tick(dt);
        this.render();
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    _reset() {
      this.level = 0; this.genLevel = 0; this.steep = 0;   // steep : 0 = piste verte, 1 = hors-piste
      if (this.H) this._camera();
      this.time = 0; this.dist = 0; this.score = 0; this.gifts = 0;
      this.lane = 2; this.prevLane = 2;
      this.px = laneX(2); this.vx = 0; this.py = 0;
      this.camX = 0; this.camY = 0; this.shake = 0;
      this.air = null;           // { t, v } pendant un saut
      this.fly = 0;              // temps de vol restant
      this.fx = { aimant: 0, double: 0, bouclier: 0, traineau: 0, voilier: 0, ivre: 0 };
      this.pv = 0; this.tipsy = 0; this.hic = 0; this.hicT = 0; this.inBar = null;
      this.safe = 0;             // invulnérabilité
      this.chase = 0;            // > 0 : le yéti est sur nos talons
      this.yetiZ = -6;
      this.slow = 0;
      this.objs = []; this.parts = []; this.trail = [];
      this.path = 2;             // colonne du passage garanti
      this.genW = 26; this.genN = 0; this.nextPow = 170; this.lastPat = ''; this.open = ALL;
      // bar et voilier : l'un tôt, l'autre un peu après, puis régulièrement
      const first = rand(190, 230), second = first + rand(170, 220), barFirst = Math.random() < 0.5;
      this.nextBar = barFirst ? first : second; this.nextBoat = barFirst ? second : first; this.soft = 0;
      this.stats = { gifts: 0, dist: 0, jumps: 0, pows: 0, score: 0 };
      this.crashT = 0; this.caught = false;
    }

    /* ---------- écran et caméra ---------- */
    resize() {
      const W = window.innerWidth, H = window.innerHeight;
      if (!W || !H) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1.9e6 / (W * H)));
      this.W = W; this.H = H; this.dpr = dpr;
      this.canvas.width = Math.round(W * dpr); this.canvas.height = Math.round(H * dpr);
      this.canvas.style.width = W + 'px'; this.canvas.style.height = H + 'px';
      this.cx = W / 2;
      this.L = Math.min(W, H * 0.62) * 0.152;             // largeur d'une colonne au niveau du skieur
      this._camera();
      this._backdrop();
    }

    /* plus la piste est raide, plus la caméra plonge : la crête remonte,
       les montagnes aussi, et la vallée apparaît loin en contrebas */
    _camera() {
      const H = this.H, feet = H * 0.80, crest = H * lerp(0.335, 0.27, this.steep), a = Z_CREST + CAM_D;
      const drop = Z_CREST * Z_CREST / (a * a - CAM_D * CAM_D);
      const K = CAM_D * (1 + drop) / a;
      this.camH = (feet - crest) / (this.L * (1 - K));
      this.curve = this.camH / (a * a - CAM_D * CAM_D);   // la pente plonge avec la distance
      this.hy = feet - this.L * this.camH;
      this.crestY = crest;
      this.valley = H * 0.12 * this.steep;
    }

    scale(z) { return this.L * CAM_D / (z + CAM_D); }
    sx(x, s) { return this.cx + (x - this.camX) * s + this.ox; }
    sy(y, z, s) { return this.hy + (this.camH + this.camY + (z > 0 ? this.curve * z * z : 0) - y) * s + this.oy; }

    /* ---------- cycle de vie ---------- */
    setPlayer(p) { this.player = p; }
    start() {
      this._reset();
      this.state = 'play';
      this.yetiZ = -2.3; this.yetiHello = 2.2;            // il s'élance derrière nous, puis se fait distancer
      this._emit();
    }
    home() { this._reset(); this.state = 'home'; }
    pause() { if (this.state === 'play' || this.state === 'count') { this.state = 'pause'; this._call('onPause'); } }
    resume() { if (this.state === 'pause') this._count(); }
    togglePause() { if (this.state === 'pause') this.resume(); else this.pause(); }
    revive() {
      this._clear(-3, 34);
      this.state = 'play'; this.crashT = 0; this.caught = false;
      this.chase = 0; this.yetiZ = -6; this.safe = 3; this.py = 0; this.air = null; this.fx.ivre = 0; this.fx.voilier = 0; this.inBar = null;
      this.lane = clamp(Math.round(this.px + 2.5), 0, 5);
      this._count();
    }
    _count() { this.state = 'count'; this.countT = 3; this._call('onCount', 3); }
    _call(n, ...a) { if (this.hooks[n]) this.hooks[n](...a); }
    _snd(n, ...a) { if (window.Sound) Sound[n](...a); }

    /* ---------- commande unique : gauche / droite ---------- */
    move(dir) {
      if (this.state !== 'play') return false;
      const to = clamp(this.lane + dir, 0, LANES - 1);
      if (to === this.lane || this._wall(this.lane, to)) return false;
      this.prevLane = this.lane;
      this.lane = to;
      this._snd('move');
      return true;
    }

    /* ---------- simulation ---------- */
    tick(dt) {
      this.time += dt;
      if (this.state === 'count') {
        const before = Math.ceil(this.countT);
        this.countT -= dt * 1.5;
        const now = Math.ceil(this.countT);
        if (this.countT <= 0) { this.state = 'play'; this._call('onCount', 0); } else if (now !== before) this._call('onCount', now);
        return;
      }
      if (this.state === 'pause' || this.state === 'over') return;
      for (let left = dt; left > 1e-6; left -= 1 / 90) {
        this._step(Math.min(left, 1 / 90));
        // le game over peut survenir au milieu de la sous-boucle : on arrête net
        if (this.state === 'over' || this.state === 'pause') break;
      }
      if (this.state === 'play') this._emit();
    }

    _step(dt) {
      const st = this.state;
      this._ambient(dt);
      if (st === 'over' || st === 'pause') return;   // on ne simule jamais le jeu hors partie
      if (st === 'home') { this.dist += 5 * dt; this.camX = Math.sin(this.time * 0.25) * 0.5; return; }
      if (st === 'crash') return this._stepCrash(dt);

      // vitesse
      this.slow = Math.max(0, this.slow - dt);
      let v = speedAt(this.dist) * (this.slow > 0 ? 0.8 : 1);
      if (this.fly > 0) v *= 1.25; else if (this.fx.voilier > 0) v *= 1.2;
      this.v = v;
      this.dist += v * dt;
      const n = levelNo(this.dist), steep = Math.min(1, n / (LEVELS.length - 1));
      if (n > this.level) { this.level = n; this.shake = Math.max(this.shake, 0.35); this._snd('level', n); this._call('onLevel', levelAt(n)); }
      if (Math.abs(steep - this.steep) > 0.0005) { this.steep += (steep - this.steep) * (1 - Math.exp(-dt * 1.3)); this._camera(); }
      const mult = (this.mult || 1) * (this.fx.double > 0 ? 2 : 1);
      this.score += v * dt * mult;

      // glisse latérale : ressort amorti, identique quel que soit l'écran
      const old = this.px, target = laneX(this.lane);
      this.tipsy += ((this.fx.ivre > 0 ? Math.min(1, this.fx.ivre) : 0) - this.tipsy) * (1 - Math.exp(-dt * 4));
      if (this.fx.ivre > 0) {                               // ivre : ressort mou, on dépasse et on tangue
        const w = 9.5, goal = target + this.tipsy * (0.16 * Math.sin(this.time * 2.3) + 0.06 * Math.sin(this.time * 5.1));
        this.pv += (w * w * (goal - this.px) - 2 * 0.45 * w * this.pv) * dt;
        this.px += this.pv * dt;
      } else {
        this.px += (target - this.px) * (1 - Math.exp(-dt * 15));
        if (Math.abs(target - this.px) < 0.002) this.px = target;
        this.pv = (this.px - old) / dt;
      }
      this.vx = lerp(this.vx, (this.px - old) / dt, 1 - Math.exp(-dt * 25));

      this._height(dt);
      this._timers(dt);
      this._generate();
      this._collide(dt);
      if (this.state !== 'play') return;

      // caméra : suit en souplesse
      this.camX = this.px * 0.32;
      this.camY += ((this.fly > 0 || this.air ? this.py * 0.42 : 0) - this.camY) * (1 - Math.exp(-dt * 6));

      // traces et poudreuse
      const t = this.trail, last = t[t.length - 1];
      if (!last || this.dist - last.w > 0.25) t.push({ w: this.dist, x: this.px, on: this.py < 0.05 });
      while (t.length && t[0].w < this.dist - 5) t.shift();
      if (this.fx.voilier > 0 && this.py < 0.05 && Math.random() < dt * 90) {   // vague d'étrave
        const e = Math.random() < 0.5 ? -1 : 1;
        this._puff(this.px + e * 0.7, 0.05, rand(-0.2, 0.9), 2.5, { vx: e * rand(1.5, 4), vy: rand(1.2, 3), vz: -v * 0.3, life: rand(0.3, 0.6) });
      }
      if (this.py < 0.05 && Math.random() < dt * (18 + Math.abs(this.vx) * 9)) {
        this._puff(this.px + rand(-0.3, 0.3), 0.05, -0.1, 1, { vx: -this.vx * 0.25 + rand(-0.6, 0.6), vy: rand(0.6, 1.8), vz: -v * 0.25, life: rand(0.25, 0.5) });
      }
      this.stats.dist = this.dist; this.stats.score = this.score;
    }

    _ambient(dt) {
      const v = this.state === 'home' ? 5 : this.state === 'crash' ? 0 : this.v || V0;
      for (const f of this.flakes) {
        f.z -= (v * 0.6 + 1) * dt; f.y -= f.v * dt;
        if (f.z < -8 || f.y < 0) { f.x = this.camX + rand(-9, 9); f.y = f.y < 0 ? 9 : rand(0, 9); if (f.z < -8) f.z = rand(30, 44); }
      }
      this.shake = Math.max(0, this.shake - dt * 2.4);
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i];
        p.life -= dt;
        if (p.life <= 0) { this.parts.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y = Math.max(0, p.y + p.vy * dt); p.z += p.vz * dt; p.vy -= 7 * dt;
      }
    }

    _height(dt) {
      if (this.fly > 0) {
        this.fly -= dt; this.fx.traineau = this.fly;
        this.py += (FLY_Y - this.py) * (1 - Math.exp(-dt * 5));
        if (this.fly <= 0) {                               // atterrissage : la zone est dégagée
          this.fly = 0; this.fx.traineau = 0;
          this._clear(-3, speedAt(this.dist) * 1.5, true);
          this.safe = Math.max(this.safe, 1.4);
          this.air = { t: 0, y0: this.py, T: 0.7, h: 0 };
        }
        return;
      }
      if (this.air) {
        const a = this.air;
        a.t += dt;
        const k = a.t / a.T;
        this.py = Math.max(0, a.y0 * (1 - k) + 4 * a.h * k * (1 - k));
        if (k >= 1) { this.py = 0; this.air = null; this._snd('land'); for (let i = 0; i < 10; i++) this._puff(this.px, 0.05, 0, 1); }
      }
    }

    _timers(dt) {
      const sailing = this.fx.voilier > 0;
      for (const k of ['aimant', 'double', 'bouclier', 'voilier', 'ivre']) this.fx[k] = Math.max(0, this.fx[k] - dt);
      if (sailing && this.fx.voilier <= 0) this._ashore();
      this._hiccup(dt);
      this.safe = Math.max(0, this.safe - dt);
      if (this.yetiHello > 0) this.yetiHello -= dt;
      this.chase = Math.max(0, this.chase - dt);
      const near = this.chase > 0 ? -2.1 : this.yetiHello > 0 ? -2.3 : -6;
      this.yetiZ += (near - this.yetiZ) * (1 - Math.exp(-dt * (near > -3 ? 7 : 1.6)));
    }

    /* ---------- parcours ----------
       Chaque rangée laisse des colonnes ouvertes. L'écart qui la
       précède est calculé pour le pire cas : le joueur le plus mal
       placé parmi les colonnes ouvertes de la rangée d'avant
       (this.open) a toujours le temps de rejoindre une ouverture.
       Les cadeaux montrent le bon passage (this.path). */
    _generate() {
      while (this.genW < this.dist + Z_SPAWN) {
        const lv = levelNo(this.genW), d = levelAt(lv).d;
        let name;
        if (this.genN === 0) name = 'ligne';
        else if (lv > this.genLevel) { this.genLevel = lv; name = 'ligne'; }   // répit à l'entrée de chaque piste
        else if (this.genN < 3) name = 'quinconce';
        else if (this.genW > this.nextBar) name = 'bar';
        else if (this.genW > this.nextBoat) name = 'voilier';
        else if (this.genN % 4 === 0 || this.genW > this.nextPow + 60) name = 'ligne';
        else {
          const bag = ['quinconce', 'porte', 'tremplin'];
          if (lv >= 1) bag.push('couloir', 'couloir');
          if (lv >= 2) bag.push('dameuses', 'porte');
          if (lv >= 3) bag.push('dameuses', 'porte');
          do name = pick(bag); while (name === this.lastPat);
        }
        this.lastPat = name; this.genN++;
        this['_p_' + name](d);
      }
    }
    /* avance jusqu'à la prochaine rangée, ouverte sur `open` */
    _delay(open, d) {
      const n = Math.max(...this.open.map((a) => Math.min(...open.map((b) => Math.abs(a - b)))));
      return speedAt(this.genW) * (0.42 + 0.3 * n) * levelAt(levelNo(this.genW)).ease * (this.genW < this.soft ? 1.35 : 1);
    }
    _next(open, d, extra) { this.genW += this._delay(open, d) + (extra || 0); this.open = open; }
    _shift(max, min) {
      const opts = [];
      for (let i = 0; i < LANES; i++) { const n = Math.abs(i - this.path); if (n <= max && n >= (min || 0)) opts.push(i); }
      const to = pick(opts), n = Math.abs(to - this.path);
      this.path = to;
      return n;
    }
    _add(kind, lane, w, len) {
      const K = KIND[kind];
      this.objs.push({ t: 'obs', kind, x: laneX(lane), lane, w, len: len || 0.3, wd: K.wd, h: K.h, box: K.box, mover: K.mover, was: false, seed: Math.random() });
    }
    _gifts(lane, w0, w1, y) {
      const skin = Math.floor(Math.random() * 3);
      for (let w = w0; w <= w1 + 0.01; w += 1.7) this.objs.push({ t: 'gift', x: laneX(lane), y: typeof y === 'function' ? y(w) : y || 0, w, len: 0, skin });
    }
    /* cadeaux en ligne, parfois un bonus : moment de répit */
    _p_ligne() {
      const start = this.genW;
      this.genW += speedAt(start) * 0.55;
      for (let i = 0; i < 2; i++) {
        this._shift(1, i);
        this._gifts(this.path, this.genW, this.genW + 8.5);
        this.genW += 12;
      }
      if (start > this.nextPow - 40) {
        this.lastPow = pick(['aimant', 'double', 'bouclier', 'traineau'].filter((k) => k !== this.lastPow));
        this.objs.push({ t: 'pow', kind: this.lastPow, x: laneX(this.path), y: 0.1, w: this.genW, len: 0 });
        this.genW += 3; this.nextPow = this.genW + rand(260, 360);
      }
      this.open = ALL;
    }
    /* une colonne sur deux, en alternance */
    _p_quinconce(d) {
      const kind = pick(['sapin', 'bonhomme', 'rocher']), rows = 2 + Math.round(d * 2) + (this.genN > 3 ? 1 : 0);
      let par = Math.floor(Math.random() * 2);
      for (let i = 0; i < rows; i++, par ^= 1) {
        if (this.path % 2 === par) this.path = pick([this.path - 1, this.path + 1].filter((l) => l >= 0 && l < LANES));
        this._next(ALL.filter((l) => l % 2 !== par), d);
        for (let l = par; l < LANES; l += 2) this._add(kind, l, this.genW);
        if (i % 2 === 0) this._gifts(this.path, this.genW - 3.4, this.genW + 3.4);
      }
      this.genW += 1.5;
    }
    /* rangée fermée avec une seule ouverture */
    _p_porte(d) {
      const kind = pick(['barriere', 'sapin', 'barriere', 'bonhomme']), rows = 2 + Math.round(d * 1.6), lv = levelNo(this.genW);
      const wide = lv < 2 || this.genW < this.soft ? 3 : lv < 5 ? 2 : pick([1, 2]);
      for (let i = 0; i < rows; i++) {
        this._shift(d < 0.3 ? 2 : 3, 1);
        const from = clamp(this.path - Math.floor(Math.random() * wide), 0, LANES - wide), open = ALL.filter((l) => l >= from && l < from + wide);
        this._next(open, d);
        for (const l of ALL) if (!open.includes(l)) this._add(kind, l, this.genW);
        this._gifts(this.path, this.genW - 5.1, this.genW + 1.7);
      }
      this.genW += 1.5;
    }
    /* longs chalets qui dessinent des couloirs, comme les rames du métro */
    _p_couloir(d) {
      this._shift(2);
      const taken = this._some(d < 0.3 ? 2 : 3), open = ALL.filter((l) => !taken.includes(l)), len = Math.round(rand(9, 13));
      this._next(open, d);
      for (const l of taken) this._add('chalet', l, this.genW, len);
      // un sapin dans un couloir, sauf s'il en faisait un cul-de-sac
      const side = open.filter((l) => l !== this.path && (open.includes(l - 1) || open.includes(l + 1)));
      if (d > 0.12 && side.length) this._add('sapin', pick(side), this.genW + len * 0.65);
      this._gifts(this.path, this.genW, this.genW + len - 1);
      this.genW += len + 0.5;
    }
    /* dameuses qui remontent la piste, phares allumés */
    _p_dameuses(d) {
      this._shift(2);
      const taken = this._some(d < 0.35 ? 2 : 3);
      this._next(ALL.filter((l) => !taken.includes(l)), d, 5);
      taken.forEach((l, i) => this._add('dameuse', l, this.genW + i * 1.5, 3));
      this._gifts(this.path, this.genW - 3.4, this.genW + 5.1);
      this.genW += 26; this.open = ALL;                    // rien d'autre sur leur trajectoire
    }
    /* tremplin : on saute par-dessus un barrage, ou on le contourne */
    _p_tremplin(d) {
      this._shift(2);
      const p = this.path, alt = p < 3 ? p + 2 : p - 3, v0 = speedAt(this.genW);
      // le détour (2 colonnes ouvertes) doit rester possible sans prendre le tremplin
      this.genW += Math.max(this._delay([p, alt, alt + 1], d), this._delay([alt, alt + 1], d) - RAMP_L - v0 * 0.4);
      const v = speedAt(this.genW), w = this.genW, end = w + RAMP_L;
      this.objs.push({ t: 'ramp', x: laneX(p), lane: p, w, len: RAMP_L, wd: 1 });
      for (const k of [0.4, 0.62]) for (const l of ALL) if (l !== alt && l !== alt + 1) this._add(k < 0.5 ? 'barriere' : 'sapin', l, end + v * k);
      this._gifts(p, end + v * 0.12, end + v * 0.88, (q) => { const k = (q - end) / v / JUMP_T; return RAMP_H * (1 - k) + 4 * JUMP_H * k * (1 - k); });
      this.genW = end + v * (JUMP_T + 0.3); this.open = ALL;
    }
    /* le bar : on le traverse ou on le longe ; dedans, trois rangées de cadeaux */
    _p_bar() {
      const v = speedAt(this.genW), c = clamp(this.path, 1, 4);
      const noBar = this.player && this.player.noBar;
      // pour un joueur sans bar, le passage garanti contourne le chalet
      this.path = noBar ? (c <= 2 ? c + 2 : c - 2) : c;
      this.genW += v * 0.9;
      this.objs.push({ t: 'bar', x: laneX(c), lane: c, w: this.genW, len: BAR_L });
      for (const l of [c - 1, c, c + 1]) this._gifts(l, this.genW + 1, this.genW + BAR_L - 1);
      if (noBar) this._gifts(this.path, this.genW + 1, this.genW + BAR_L - 1);   // cadeaux qui guident le contournement
      this.genW += BAR_L + v * 0.7;
      this.soft = this.genW + v * 10.5;                    // obstacles plus espacés le temps de dessoûler
      this.nextBar = this.genW + rand(600, 850); this.nextBoat = Math.max(this.nextBoat, this.genW + 90);
      this.open = ALL;
    }
    /* le voilier attend sur la piste, des cadeaux y mènent */
    _p_voilier() {
      this._shift(1);
      this.genW += speedAt(this.genW) * 0.7;
      this._gifts(this.path, this.genW, this.genW + 6.8);
      this.genW += 9;
      this.objs.push({ t: 'boat', x: laneX(this.path), lane: this.path, w: this.genW, len: 0 });
      this.genW += 3; this.open = ALL;
      this.nextBoat = this.genW + rand(560, 800); this.nextBar = Math.max(this.nextBar, this.genW + 90);
    }
    _some(n) {
      const free = ALL.filter((l) => l !== this.path), out = [];
      while (out.length < n) { const l = pick(free); if (!out.includes(l)) out.push(l); }
      return out;
    }

    _clear(z0, z1, soft, x) {
      for (let i = this.objs.length - 1; i >= 0; i--) {
        const o = this.objs[i];
        if ((o.t !== 'obs' && o.t !== 'ramp') || (x !== undefined && Math.abs(o.x - x) > 0.9)) continue;
        const z = this._z(o);
        if (z < z1 && z + o.len > z0) { this.objs.splice(i, 1); if (!soft || z > 0) for (let k = 0; k < 6; k++) this._puff(o.x, 0.6, z, 2); }
      }
    }
    _z(o) { const z = o.w - this.dist; return o.mover ? z * (1 + MOVER) : z; }

    /* ---------- collisions, sur la position réelle du skieur ---------- */
    _collide(dt) {
      for (let i = this.objs.length - 1; i >= 0; i--) {
        const o = this.objs[i], z = this._z(o);
        if (z + o.len < -5) { this.objs.splice(i, 1); continue; }
        if (z > 16) continue;
        const dx = this.px - o.x;
        if (o.t === 'gift' || o.t === 'pow') {
          if (o.t === 'gift' && this.fx.aimant > 0 && z < 13 && z > -1) o.pull = true;
          if (o.pull) {
            const k = 1 - Math.exp(-dt * 11);
            o.x += (this.px - o.x) * k; o.y += (this.py + 0.3 - o.y) * k; o.w -= this.v * 0.5 * dt;
          }
          if (Math.abs(z) < 0.75 && Math.abs(dx) < 0.62 && Math.abs(o.y - this.py) < 1.1) { this.objs.splice(i, 1); this._take(o); }
          continue;
        }
        if (o.t === 'boat') {
          if (Math.abs(z) < 0.8 && Math.abs(dx) < 0.75 && this.py < 1.1 && this.fly <= 0) { this.objs.splice(i, 1); this._embark(); }
          continue;
        }
        if (o.t === 'bar') { if (this._bar(o, z)) this.objs.splice(i, 1); continue; }
        if (o.t === 'obs' && this.fx.voilier > 0) {         // le voilier pulvérise tout ce qu'il touche
          if (z < 0.9 && z + o.len > -0.6 && Math.abs(dx) < o.wd / 2 + 0.62 && this.py < o.h) { this.objs.splice(i, 1); this._smash(o, z); }
          continue;
        }
        const inZ = z < 0.25 && z + o.len > -0.2;
        if (o.t === 'ramp') {
          if (inZ && Math.abs(dx) < 0.72 && !this.fly && (!this.air || this.py < 0.3)) {
            const k = clamp(-z / o.len, 0, 1);
            this.py = RAMP_H * k; this.onRamp = o;
          } else if (this.onRamp === o) {
            this.onRamp = null;
            if (!this.fly) { this.air = { t: 0, y0: this.py, T: JUMP_T, h: JUMP_H }; this.stats.jumps++; this._snd('jump'); this._call('onEvent', 'jump'); }
          }
          continue;
        }
        const hit = inZ && Math.abs(dx) < o.wd / 2 + (this.fx.ivre > 0 ? 0.12 : 0.2) && this.py < o.h * 0.75;
        if (hit && this.safe <= 0 && this.fly <= 0) {
          const away = dx >= 0 ? 1 : -1, to = clamp(o.lane + away, 0, LANES - 1);
          const front = !o.was && Math.abs(dx) < 0.45;      // de face : chute ; de côté : on trébuche
          if (front || to === o.lane) this._hit(o); else this._stumble(to);
          if (this.state !== 'play') return;
        }
        o.was = inZ;
      }
    }

    _take(o) {
      const n = o.t === 'gift' ? 5 : 14;
      for (let k = 0; k < n; k++) this._puff(o.x, o.y + 0.4, 0, 1, { col: pick(['#ffd84d', '#fff3b0', '#ff8f5a']), vx: rand(-2, 2), vy: rand(1, 4), vz: rand(2, 8), life: rand(0.2, 0.45) });
      if (o.t === 'gift') {
        this.gifts++; this.stats.gifts++;
        this.score += GIFT_PTS * (this.mult || 1) * (this.fx.double > 0 ? 2 : 1);
        this.combo = this.time - (this.lastGift || 0) < 0.5 ? Math.min((this.combo || 0) + 1, 12) : 0;
        this.lastGift = this.time;
        this._snd('pickup', this.combo);
      } else {
        this.stats.pows++;
        this.fx[o.kind] = DUR[o.kind];
        if (o.kind === 'traineau') {
          this.fly = DUR.traineau; this.fx.voilier = 0; this.air = null; this.onRamp = null; this.chase = 0;
          const v = speedAt(this.dist) * 1.25;
          let lane = this.lane, w = this.dist + v * 0.9;
          while (w < this.dist + v * (DUR.traineau - 0.9)) {
            this._gifts(lane, w, w + 10.2, FLY_Y + 0.3); w += 13;
            lane = lane === 0 ? 1 : lane === 5 ? 4 : lane + pick([-1, 1]);
          }
        }
        this._snd('power'); this._call('onPower', o.kind);
      }
    }

    /* ---------- bar ---------- */
    _bar(o, z) {
      const inside = Math.abs(this.lane - o.lane) <= 1 && this.py < 1.2 && this.fly <= 0;
      if (z < 0 && z + o.len > 0) {
        if (!this.inBar && inside && z > -2 && !o.refused) {
          if (this.fx.voilier > 0) { this._smash({ kind: 'chalet', x: o.x, len: o.len, h: 1.6 }, z); this._smash({ kind: 'chalet', x: o.x + 1, len: o.len, h: 1.6 }, z); return true; }
          if (this.player && this.player.noBar) {
            // entrée refusée (moins de 18 ans) : écart latéral, sans chute ni fin de partie
            o.refused = true;
            const sides = this.lane <= o.lane ? [o.lane - 2, o.lane + 2] : [o.lane + 2, o.lane - 2];
            const to = sides.map((l) => clamp(l, 0, LANES - 1)).find((l) => Math.abs(l - o.lane) > 1);
            if (to !== undefined) { this.lane = to; this.prevLane = to; }
            this.slow = Math.max(this.slow, 0.5);
            this.shake = Math.max(this.shake, 0.35);
            this._snd('bump'); this._buzz(30);
            this._call('onEvent', 'noBar');
            return false;
          }
          this.inBar = o; this._snd('cheers');
        }
      } else if (this.inBar === o && z + o.len <= 0) {
        this.inBar = null; this.fx.ivre = DUR.ivre; this.hicT = 2.2; this.pv = 0;
        this._call('onEvent', 'ivre');
      }
      return false;
    }
    /* les murs du bar : on ne les traverse pas, on ne s'y blesse pas non plus */
    _wall(from, to) {
      return this.fly <= 0 && this.fx.voilier <= 0 && this.objs.some((o) => o.t === 'bar' && this._z(o) < 0.6 && this._z(o) + o.len > -0.1 && (Math.abs(from - o.lane) <= 1) !== (Math.abs(to - o.lane) <= 1));
    }
    /* hoquet : un pas de côté involontaire, seulement vers une colonne dégagée */
    _hiccup(dt) {
      this.hic = Math.max(0, this.hic - dt);
      if (window.Sound) Sound.drunk = this.fx.ivre > 0;
      if (this.fx.ivre <= 0 || this.fx.ivre > DUR.ivre - 1 || this.fly > 0 || this.air || this.fx.voilier > 0) return;
      this.hicT -= dt;
      if (this.hicT > 0) return;
      this.hicT = rand(2.6, 3.6);
      const v = this.v || V0, free = [-1, 1].map((d) => this.lane + d).filter((l) => l >= 0 && l < LANES && !this._wall(this.lane, l) &&
        !this.objs.some((o) => (o.t === 'obs' || o.t === 'bar') && Math.abs(o.x - laneX(l)) < 1.4 && this._z(o) < v * 1.7 && this._z(o) + o.len > -1));
      this.hic = 0.9; this._snd('hic');
      if (free.length) this.move(pick(free) - this.lane);
    }

    /* ---------- voilier ---------- */
    _embark() {
      this.fx.voilier = DUR.voilier; this.stats.pows++; this.chase = 0; this.yetiHello = 0; this.shake = 0.4;
      for (let i = 0; i < 22; i++) this._puff(this.px + rand(-0.8, 0.8), 0.1, 0.4, 2, { vx: rand(-4, 4), vy: rand(1, 4) });
      this._snd('horn'); this._call('onPower', 'voilier');
    }
    _ashore() {                                            // on débarque : la voie est libre juste devant
      this.safe = Math.max(this.safe, 1.2);
      this._clear(-3, (this.v || V0) * 1.1, true, laneX(this.lane));
      for (let i = 0; i < 26; i++) this._puff(this.px + rand(-0.8, 0.8), rand(0, 1.6), rand(-0.3, 0.8), 2, { col: pick(['#a5683a', '#fffaf0', '#d8322f', '#ffffff']), vx: rand(-4, 4), vy: rand(1, 5), life: rand(0.3, 0.8) });
      this._snd('land');
    }
    _smash(o, z) {
      const cols = { sapin: ['#2f9e5b', '#1d7043', '#ffd84d'], bonhomme: ['#ffffff', '#c3d6ee', '#3a3448'], rocher: ['#8791a8', '#626b84'], barriere: ['#d8322f', '#ffffff'], chalet: ['#a5683a', '#7d4b28', '#ffffff', '#ffd84d'], dameuse: ['#d8322f', '#f6c945', '#8d97ad'] }[o.kind];
      const n = o.len > 1 ? 26 : 14;
      for (let i = 0; i < n; i++) this._puff(o.x + rand(-0.4, 0.4), rand(0.1, o.h), Math.max(0, z) + rand(0, Math.min(4, o.len)), rand(2, 4), { col: pick(cols), vx: rand(-5, 5), vy: rand(2, 7), vz: rand(2, 12), life: rand(0.35, 0.8) });
      this.shake = Math.max(this.shake, 0.55); this._snd('smash'); this._buzz(20);
    }

    _stumble(to) {
      if (this.fx.bouclier > 0) return this._shield();
      if (this.chase > 0) return this._crash(true);         // deuxième choc : le yéti nous attrape
      this.lane = to; this.prevLane = to;
      this.chase = 6; this.safe = 0.5; this.slow = 0.6; this.shake = 0.5;
      for (let i = 0; i < 10; i++) this._puff(this.px, 0.5, 0.2, 2);
      this._snd('bump'); this._buzz(40); this._call('onEvent', 'stumble');
    }
    _hit() {
      if (this.fx.bouclier > 0) return this._shield();
      this._crash(false);
    }
    _shield() {
      this.fx.bouclier = 0; this.safe = 1.4; this.shake = 0.5;
      this._clear(-3, 9);
      for (let i = 0; i < 24; i++) this._puff(this.px, 0.8, 0, 2, { col: pick(['#8fd3f0', '#eaf9ff', '#ffffff']), vx: rand(-4, 4), vy: rand(1, 6), vz: rand(-3, 6), life: rand(0.3, 0.7) });
      this._snd('bump'); this._buzz(40); this._call('onEvent', 'shield');
    }
    _crash(caught) {
      this.state = 'crash'; this.crashT = 0; this.caught = caught; this.shake = 1;
      for (let i = 0; i < 34; i++) this._puff(this.px, 0.5, 0.2, 3, { vx: rand(-4, 4), vy: rand(1, 6), vz: rand(-3, 4), life: rand(0.4, 0.9) });
      this._snd('crash'); this._buzz([60, 40, 120]);
      this._emit(); this._call('onCrash');
    }
    _stepCrash(dt) {
      this.crashT += dt;
      this.py = Math.max(0, Math.sin(Math.min(1, this.crashT / 0.45) * Math.PI) * 0.6);
      const goal = this.caught ? -0.1 : -1.1;             // il se plante à côté, sans masquer le joueur
      this.yetiZ += (goal - this.yetiZ) * (1 - Math.exp(-dt * 5));
      if (this.crashT > 1.15) { this.state = 'over'; this._call('onOver', { score: Math.floor(this.score), gifts: this.gifts, dist: Math.floor(this.dist), caught: this.caught, stats: this.stats }); }
    }
    _buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* non géré */ } }
    _puff(x, y, z, size, o) {
      if (this.parts.length > 140) return;
      this.parts.push(Object.assign({ x, y, z, size, col: Math.random() < 0.6 ? '#ffffff' : '#c8daf2', vx: rand(-1.6, 1.6), vy: rand(0.8, 3), vz: rand(-3, 1), life: rand(0.25, 0.6) }, o));
    }
    _emit() { this._call('onHud', this); }

    /* ============================================================
       Rendu
       ============================================================ */
    _backdrop() {
      const q = 3, W = Math.ceil(this.W / q) + 24, crest = this.H * 0.335, base = Math.round(crest / q), H = Math.ceil((crest + this.H * 0.12 + 70) / q);
      const layer = (h) => { const c = document.createElement('canvas'); c.width = W; c.height = h; return c; };
      let c = layer(base + 4), g = c.getContext('2d');
      const r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
      const sky = ['#0b1238', '#0f1945', '#152253', '#1d2d63', '#293c76', '#3a4f8a', '#53679f', '#7480b0'];
      sky.forEach((col, i) => r(0, (base * 1.02) * i / sky.length, W, Math.ceil(base / sky.length) + 2, col));
      for (let i = 0; i < W * 0.5; i++) { const y = hash(i) * base * 0.62; r(hash(i + 99) * W, y, 1, 1, hash(i + 7) > 0.75 ? '#ffffff' : '#8ea3d6'); }
      const mx = W * 0.6, my = base * 0.46, mr = Math.max(7, Math.min(W * 0.06, 13));
      for (let y = -mr; y <= mr; y++) { const h = Math.floor(Math.sqrt(mr * mr - y * y)); r(mx - h, my + y, h * 2, 1, '#fff3cf'); }
      r(mx - mr * 0.4, my - mr * 0.3, 3, 2, '#e6d5a4'); r(mx + mr * 0.2, my + mr * 0.25, 4, 3, '#e6d5a4'); r(mx - mr * 0.2, my + mr * 0.5, 2, 2, '#e6d5a4');
      this.sky = c;
      // seconde couche : montagnes et vallée, qui remontent quand la piste se raidit
      c = layer(H); g = c.getContext('2d');
      const ridge = (amp, foot, step, seed, col, snow, line) => {
        const n = Math.ceil(W / step) + 2, pk = [];
        for (let i = 0; i <= n; i++) pk.push((i % 2 ? 1 : 0.35) * (0.6 + 0.4 * hash(i + seed)));
        for (let x = 0; x < W; x++) {
          const u = x / step, i = Math.floor(u), h = Math.round((pk[i] + (pk[i + 1] - pk[i]) * (u - i)) * amp + (hash(x + seed) > 0.6 ? 1 : 0));
          r(x, foot - h, 1, H, col);
          const cap = h - amp * line + Math.floor(hash(x * 3 + seed) * 3);
          if (cap > 0) r(x, foot - h, 1, Math.ceil(cap), pk[i + 1] > pk[i] ? snow : '#a9bbe0');
        }
      };
      ridge(base * 0.36, base * 0.97, 26, 3, '#33467f', '#e8f0ff', 0.55);
      ridge(base * 0.2, base * 0.99, 19, 41, '#24356a', '#c3d2f0', 0.68);
      // la vallée et son village, en contrebas de la piste
      r(0, base * 0.93, W, H, '#1b2a57');
      for (let i = 0; i < W / 5; i++) { const x = i * 5 + hash(i) * 4, h = 3 + hash(i + 5) * 4; for (let k = 0; k < h; k++) r(x - k * 0.5, base * 0.935 - h + k, Math.max(1, k), 1, '#14204a'); }
      for (let i = 0; i < W / 9; i++) {
        const x = i * 9 + hash(i + 50) * 5, y = base * 0.94 + hash(i + 60) * 4;
        r(x, y - 1, 6, 1, '#dbe6fa'); r(x + 1, y - 2, 4, 1, '#dbe6fa'); r(x, y, 6, 4, '#2d2340'); r(x + 1, y + 1, 1, 1, '#ffd84d'); r(x + 4, y + 1, 1, 1, '#ffb84d');
      }
      // le fond de la vallée, visible seulement depuis les pistes raides
      const deep = ['#1a2853', '#18254d', '#162247', '#141f42', '#121c3c'], y0 = base * 0.985, hh = (H - y0) / deep.length;
      deep.forEach((col, k) => r(0, y0 + k * hh, W, Math.ceil(hh) + 1, col));
      for (let row = 0; row < 7; row++) for (let i = 0; i < W / 7; i++) {
        const x = i * 7 + hash(i + row * 31) * 6, y = y0 + 3 + row * (H - y0) / 7.5, h = 2 + Math.floor(row * 0.6 + hash(i * 3 + row) * 2);
        if (hash(i * 5 + row * 17) > 0.8) { r(x, y - 1, 5, 1, '#c3d2f0'); r(x, y, 5, 3, '#2d2340'); r(x + 1, y + 1, 1, 1, '#ffd84d'); r(x + 3, y + 1, 1, 1, '#ffb84d'); }
        else for (let k = 0; k < h; k++) r(x - (k >> 1), y - h + k + 3, 1 + (k >> 1) * 2, 1, row % 2 ? '#0f1a3a' : '#223366');
      }
      for (let i = 0; i < 26; i++) { const t = i / 26; r(W * (0.42 + 0.16 * Math.sin(t * 6) * (1 - t * 0.4)), y0 + t * (H - y0) * 0.9, 1, 1, '#ffd84d'); }   // route éclairée
      for (let k = 0; k < 5; k++) { const y = y0 + 4 + k * 9; g.globalAlpha = 0.16; r(hash(k + 70) * W * 0.6 - 10, y, W * 0.5, 2, '#a9bbe0'); r(hash(k + 80) * W * 0.6, y + 2, W * 0.34, 1, '#a9bbe0'); g.globalAlpha = 1; }
      const ex = W * 0.3; r(ex, base * 0.94 - 7, 4, 9, '#2d2340'); r(ex + 1, base * 0.94 - 11, 2, 4, '#dbe6fa'); r(ex + 1, base * 0.94 - 5, 1, 2, '#ffd84d');
      this.back = c; this.backQ = q;
    }

    render() {
      const g = this.ctx, W = this.W, H = this.H;
      if (!W) return;
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      g.imageSmoothingEnabled = false;
      const sh = this.calm ? 0 : this.shake * this.shake * 7;
      this.ox = sh * Math.sin(this.time * 71); this.oy = sh * Math.cos(this.time * 57);
      const tipsy = this.calm || this.state === 'home' ? 0 : this.tipsy;
      if (tipsy > 0.01) {                                  // le décor tangue doucement
        g.translate(W / 2, H * 0.6); g.rotate(tipsy * 0.032 * Math.sin(this.time * 1.7)); g.scale(1 + tipsy * 0.05, 1 + tipsy * 0.05); g.translate(-W / 2, -H * 0.6);
      }

      // ciel, montagnes, vallée
      const bq = this.backQ, by = this.crestY - this.valley - this.H * 0.335;
      g.drawImage(this.sky, -12 * bq - this.camX * 2, by * 0.35, this.sky.width * bq, this.sky.height * bq);
      const st = (this.time * 0.02 + 0.2) % 1.6;
      if (st < 1) g.drawImage(Sprites.santa, W * 1.1 - st * W * 1.4, H * (0.075 + 0.02 * Math.sin(st * 9)), 92, 28);
      g.drawImage(this.back, -12 * bq - this.camX * 5, by, this.back.width * bq, this.back.height * bq);

      const list = this._collect();
      let i = 0;
      while (i < list.length && list[i].z > Z_CREST) this._item(list[i++]);   // derrière la crête : masqué par la neige
      this._ground();
      for (const o of this.objs) if (o.t === 'bar') this._barFloor(o, this._z(o));
      this._tracks();
      while (i < list.length) this._item(list[i++]);

      g.fillStyle = '#ffffff';
      for (const f of this.flakes) {
        if (f.z < -8) continue;
        const s = this.scale(f.z), k = Math.max(1.5, Math.min(5, s * 0.05));
        g.fillRect(this.sx(f.x, s), this.sy(f.y + 0.5, 0, s), k, k);
      }
      if (this.fly > 0 || this.fx.voilier > 0 || (this.v > 27 && this.state === 'play')) this._speedLines();
      if (tipsy > 0.05) {                                  // et on voit double
        g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.26 * tipsy;
        g.drawImage(this.canvas, 9 * this.dpr * Math.sin(this.time * 2.1), 0); g.globalAlpha = 1;
      }
    }

    /* liste triée du plus loin au plus proche */
    _collect() {
      const l = [], d = this.dist;
      // bord de piste régulier : balises, lampadaires, forêt
      for (let k = Math.floor((d - 5) / 4); k * 4 < d + Z_SPAWN; k++) {
        const z = k * 4 - d;
        if (z < -5) continue;
        for (const s of [-1, 1]) {
          l.push({ z, spr: k % 5 === 0 ? 'lantern' : k % 5 === 2 ? 'pole' : null, lv: levelNo(k * 4), x: s * 3.45 });
          for (let r = 0; r < 5; r++) {
            const n = hash(k * 13 + r * 7 + (s > 0 ? 500 : 0)), big = r === 1 && hash(k * 3 + s) > 0.9;
            l.push({ z: z + n * 2, spr: big ? 'cabin' : 'pin', x: s * (4.6 + r * 1.9 + n * 0.9), sc: big ? 1.5 : 1.15 + n * 0.55 });
          }
        }
      }
      // une arche annonce chaque nouvelle piste
      const a = Math.max(0, Math.ceil((d - 4) / LEVEL_L));
      if (a * LEVEL_L - d < Z_SPAWN && this.state !== 'home') l.push({ z: a * LEVEL_L - d, arch: levelAt(a) });
      for (const o of this.objs) {
        const z = this._z(o);
        if (z > Z_SPAWN) continue;
        if (o.t === 'bar') { for (let b = o.len - 1; b >= 0; b--) l.push({ z: z + b, o, seg: b }); l.push({ z: z - 0.01, o, seg: -1 }); } else if (o.box) for (let b = 0; b < o.len; b += 1) l.push({ z: z + b, o, seg: b });
        else l.push({ z: o.t === 'ramp' ? z + o.len : z, o });   // le skieur passe toujours par-dessus le tremplin
      }
      if (this.player && this.state !== 'home') l.push({ z: 0, me: true });
      if (this.yetiZ > -4.5 && this.state !== 'home') l.push({ z: this.yetiZ, yeti: true });
      for (const p of this.parts) l.push({ z: p.z, p });
      return l.sort((m, n) => n.z - m.z);
    }

    _sprite(spr, x, y, z, k) {
      const s = this.scale(z), u = s * PX * (k || 1), w = spr.width * u, h = spr.height * u, X = this.sx(x, s), Y = this.sy(y, z, s);
      if (X + w < 0 || X - w > this.W || Y - h > this.H) return;
      const g = this.ctx;
      g.imageSmoothingEnabled = u * this.dpr < 0.8;
      g.drawImage(spr, X - w / 2, Y - h + u, w, h);
    }
    _shadow(x, z, w, a) {
      const s = this.scale(z), g = this.ctx;
      g.fillStyle = `rgba(58,84,140,${a || 0.28})`;
      g.beginPath(); g.ellipse(this.sx(x, s), this.sy(0, z, s), w * s, w * s * 0.34, 0, 0, 7); g.fill();
    }

    _item(it) {
      if (it.z < -CAM_D + 2) return;
      const z = it.z;
      if (it.p) {
        const p = it.p, s = this.scale(z), k = Math.max(2, p.size * s * 0.055);
        this.ctx.fillStyle = p.col; this.ctx.fillRect(this.sx(p.x, s), this.sy(p.y, z, s), k, k);
        return;
      }
      if (it.me) return this._me();
      if (it.yeti) {
        const hop = Math.abs(Math.sin(this.time * 9)) * 0.18;
        const down = this.state === 'crash' || this.state === 'over' ? Math.min(1, this.crashT * 3) : 0;
        const x = this.px * 0.9 + (this.px > 0 ? -1 : 1) * down * 1.35;
        this._shadow(x, z, 0.7); this._sprite(Sprites.yeti, x, hop, z, 0.95);
        return;
      }
      if (it.arch) return this._arch(z, it.arch);
      if (!it.o) { if (it.spr) this._sprite(it.spr === 'pole' ? Sprites.poles[Math.min(it.lv, LEVELS.length - 1)] : Sprites[it.spr], it.x, 0, z, it.sc); return; }
      const o = it.o;
      if (o.t === 'gift' || o.t === 'pow') {
        const bob = 0.12 + 0.07 * Math.sin(this.time * 5 + o.w);
        if (o.y < 0.2) this._shadow(o.x, z, o.t === 'gift' ? 0.24 : 0.36, 0.2);
        // variante de cadeau propre au joueur (ex. écuelles de croquettes)
        const set = o.t === 'gift' && this.player && this.player.giftSprite && Sprites[this.player.giftSprite]
          ? Sprites[this.player.giftSprite] : Sprites.gifts;
        this._sprite(o.t === 'gift' ? set[o.skin % set.length] : Sprites[o.kind], o.x, o.y + bob, z, o.t === 'gift' ? 0.86 : 1.05);
        return;
      }
      if (o.t === 'ramp') return this._ramp(o, this._z(o));
      if (o.t === 'bar') return it.seg < 0 ? this._barFront(o, z) : this._barSeg(o, z, it.seg);
      if (o.t === 'boat') {
        const k = 0.86, hop = 0.05 * Math.sin(this.time * 4);
        this._shadow(o.x, z, 0.75, 0.3);
        this._sprite(Sprites.sail, o.x, 0.42 + hop, z, k); this._sprite(Sprites.hull, o.x, hop, z, k);
        return;
      }
      if (o.box) return this._box(o, z, it.seg);
      this._shadow(o.x, z, 0.46);
      this._sprite(Sprites[o.kind], o.x, 0, z);
    }

    _quad(pts, col) {
      const g = this.ctx;
      g.fillStyle = col; g.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const [x, y, z] = pts[i], s = this.scale(z);
        if (i) g.lineTo(this.sx(x, s), this.sy(y, z, s)); else g.moveTo(this.sx(x, s), this.sy(y, z, s));
      }
      g.closePath(); g.fill();
    }

    /* tranche d'un gros obstacle : toit et flanc visible, puis la façade */
    _box(o, z, seg) {
      const near = Math.max(z, -CAM_D + 3), far = Math.min(z + 1, this._z(o) + o.len) + 0.03, w = o.wd / 2, b = o.box, alt = seg % 2;
      if (far <= near) return;
      const side = o.x > this.camX ? o.x - w : o.x + w;
      const s0 = this.scale(near);
      if (Math.abs(o.x - this.camX) > w) {
        this._quad([[side, 0, near], [side, o.h, near], [side, o.h, far], [side, 0, far]], alt ? b.side2 : b.side);
        this._quad([[side, o.h * 0.84, near], [side, o.h, near], [side, o.h, far], [side, o.h * 0.84, far]], b.cap);
      }
      this._quad([[o.x - w, o.h, near], [o.x + w, o.h, near], [o.x + w, o.h, far], [o.x - w, o.h, far]], alt ? b.top2 : b.top);
      if (seg === 0) {
        const spr = Sprites[o.kind], g = this.ctx, W = o.wd * s0, H = o.h * s0;
        g.imageSmoothingEnabled = W * this.dpr < spr.width * 0.8;
        g.drawImage(spr, this.sx(o.x, s0) - W / 2, this.sy(o.h, near, s0), W, H);
        if (o.mover && Math.sin(this.time * 12) > 0) { g.fillStyle = 'rgba(255,190,70,.45)'; g.beginPath(); g.arc(this.sx(o.x, s0), this.sy(o.h, near, s0), 0.22 * s0, 0, 7); g.fill(); }
      }
    }

    /* le bar : plancher sous le skieur, murs et toit par tranches, façade.
       Toit et façade s'effacent à l'approche pour laisser voir l'intérieur. */
    _barFloor(o, z) {
      const a = Math.max(z, -4.2), b = Math.min(z + o.len, Z_CREST);
      if (b <= a) return;
      this._quad([[o.x - 1.5, 0, a], [o.x + 1.5, 0, a], [o.x + 1.5, 0, b], [o.x - 1.5, 0, b]], '#a5683a');
      for (let k = 0; k < o.len; k++) { const q = z + k; if (q > a && q + 0.12 < b) this._quad([[o.x - 1.5, 0, q], [o.x + 1.5, 0, q], [o.x + 1.5, 0, q + 0.12], [o.x - 1.5, 0, q + 0.12]], '#83502b'); }
      this._quad([[o.x - 0.45, 0, a], [o.x + 0.45, 0, a], [o.x + 0.45, 0, b], [o.x - 0.45, 0, b]], 'rgba(161,31,43,.8)');
    }
    _barSeg(o, z, seg) {
      const n = Math.max(z, -CAM_D + 4), f = z + 1.03, H = BAR_H;
      if (f <= n) return;
      const g = this.ctx, roof = clamp((this._z(o) - 1) / 7, 0, 1), bottles = ['#2f9e5b', '#d8322f', '#ffd84d', '#7fd3ff'];
      for (const s of [-1, 1]) {
        const x = o.x + s * 1.5, near = roof < 0.5 && z < 0.5;   // mur côté caméra : rabattu pour ne rien cacher
        const h = near ? 0.55 : H;
        this._quad([[x, 0, n], [x, h, n], [x, h, f], [x, 0, f]], seg % 2 ? '#6b4024' : '#7d4b28');
        if (!near) {
          this._quad([[x, 0.72, n], [x, 0.78, n], [x, 0.78, f], [x, 0.72, f]], '#3b2414');
          for (let k = 0; k < 2; k++) { const q = z + 0.15 + k * 0.5; if (q > -CAM_D + 4) this._quad([[x, 0.78, q], [x, 1.12, q], [x, 1.12, q + 0.24], [x, 0.78, q + 0.24]], bottles[(seg * 2 + k + (s > 0 ? 1 : 0)) % 4]); }
        }
      }
      if (roof < 0.5) {                                    // comptoir et chopes à droite, bouteilles à gauche
        const c = o.x + 1.2, e = o.x + 1.5, w = o.x - 1.5;
        if (seg > 0 && seg < o.len - 1) {
          this._quad([[c, 0, n], [c, 0.5, n], [c, 0.5, f], [c, 0, f]], seg % 2 ? '#5a3218' : '#6b3d1f');
          this._quad([[c - 0.05, 0.5, n], [e, 0.5, n], [e, 0.5, f], [c - 0.05, 0.5, f]], '#d9a066');
          if (seg % 2 && z > -CAM_D + 5) this._sprite(Sprites.mug, o.x + 1.34, 0.48, z + 0.4, 0.62);
        }
        if (z > -CAM_D + 5) for (let k = 0; k < 2; k++) this._quad([[w - 0.02, 0.5, z + 0.2 + k * 0.5], [w + 0.16, 0.5, z + 0.2 + k * 0.5], [w + 0.16, 0.95, z + 0.2 + k * 0.5], [w + 0.07, 1.12, z + 0.2 + k * 0.5], [w - 0.02, 0.95, z + 0.2 + k * 0.5]], bottles[(seg * 2 + k) % 4]);
      }
      if (roof > 0.02) {
        g.globalAlpha = roof;
        this._quad([[o.x - 1.7, H - 0.1, n], [o.x, H + 0.95, n], [o.x, H + 0.95, f], [o.x - 1.7, H - 0.1, f]], seg % 2 ? '#ffffff' : '#eef4ff');
        this._quad([[o.x + 1.7, H - 0.1, n], [o.x, H + 0.95, n], [o.x, H + 0.95, f], [o.x + 1.7, H - 0.1, f]], seg % 2 ? '#dce8f8' : '#cfdff5');
        g.globalAlpha = 1;
      }
    }
    _barFront(o, z) {
      const a = clamp((z + 0.5) / 4.5, 0, 1);
      if (a <= 0) return;
      const g = this.ctx, s = this.scale(z), H = BAR_H, X = (x) => this.sx(o.x + x, s), Y = (y) => this.sy(y, z, s), q = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(X(x), Y(y), w * s, h * s); };
      g.globalAlpha = a;
      for (const x of [-1.62, 1.42]) { q(x, H, 0.2, H, '#2b1a24'); q(x + 0.03, H, 0.14, H, '#8a5631'); }
      const tri = (w, top, base, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(X(-w), Y(base)); g.lineTo(X(0), Y(top)); g.lineTo(X(w), Y(base)); g.fill(); };
      tri(1.95, H + 1.2, H - 0.18, '#2b1a24'); tri(1.86, H + 1.12, H - 0.12, '#ffffff'); tri(1.5, H + 0.86, H - 0.12, '#8a5631');
      q(-0.82, H + 0.46, 1.64, 0.62, '#2b1a24'); q(-0.78, H + 0.42, 1.56, 0.54, '#d8322f');
      for (let k = 0; k < 11; k++) q(-1.42 + k * 0.27, H - 0.12, 0.12, 0.14, (k + Math.floor(this.time * 4)) % 2 ? '#ffd84d' : '#7fd3ff');
      if (s > 7) {
        g.fillStyle = '#fff6ec'; g.font = `${Math.round(0.36 * s)}px "Press Start 2P", monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BAR', X(0), Y(H + 0.14));
        const m = Sprites.mug, k = s * PX * 1.1; g.imageSmoothingEnabled = k * this.dpr < 0.8;
        for (const x of [-1.52, 1.52]) g.drawImage(m, X(x) - m.width * k / 2, Y(1.42), m.width * k, m.height * k);
      }
      g.globalAlpha = 1;
    }

    _ramp(o, z) {
      const x = o.x, w = 0.48, n = z, f = z + o.len;
      if (f < -CAM_D + 3) return;
      const h = (q) => RAMP_H * clamp((q - n) / o.len, 0, 1);
      const side = x > this.camX ? x - w : x + w;
      this._quad([[side, 0, n], [side, RAMP_H, f], [side, 0, f]], '#4f86c6');
      this._quad([[x - w, 0, n], [x + w, 0, n], [x + w, RAMP_H, f], [x - w, RAMP_H, f]], '#8fd3f0');
      for (let k = 0; k < 3; k++) {
        const q = n + 0.35 + k * 0.75, t = 0.32, on = Math.floor(this.time * 8) % 3 === k;
        this._quad([[x - 0.34, h(q), q], [x, h(q + t), q + t], [x + 0.34, h(q), q], [x + 0.34, h(q + t), q + t], [x, h(q + 2 * t), q + 2 * t], [x - 0.34, h(q + t), q + t]], on ? '#ffd84d' : '#ffffff');
      }
      this._quad([[x - w, RAMP_H - 0.02, f - 0.12], [x + w, RAMP_H - 0.02, f - 0.12], [x + w, RAMP_H, f], [x - w, RAMP_H, f]], '#d8322f');
    }

    _arch(z, lv) {
      const s = this.scale(z), g = this.ctx, X = (x) => this.sx(x, s), Y = (y) => this.sy(y, z, s);
      for (const x of [-3.3, 3.3]) for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#ffffff' : lv.color; g.fillRect(X(x - 0.12), Y((k + 1) * 0.45), 0.24 * s, 0.46 * s); }
      const a = clamp((z - 10) / 16, 0, 1);               // la banderole s'efface pour ne jamais cacher la piste
      if (a <= 0) return;
      g.globalAlpha = a;
      g.fillStyle = '#2b1a24'; g.fillRect(X(-3.6), Y(4.4), 7.2 * s, 0.98 * s);
      g.fillStyle = lv.color; g.fillRect(X(-3.52), Y(4.32), 7.04 * s, 0.82 * s);
      g.fillStyle = '#ffffff'; g.fillRect(X(-3.52), Y(4.32), 7.04 * s, 0.13 * s);
      for (let k = 0; k < 14; k++) { g.fillStyle = (k + Math.floor(this.time * 3)) % 2 ? '#ffd84d' : '#7fd3ff'; g.fillRect(X(-3.35 + k * 0.5), Y(3.5), 0.14 * s, 0.16 * s); }
      if (s > 6) { g.fillStyle = '#ffffff'; g.font = `${Math.round(0.42 * s)}px "Press Start 2P", monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lv.name.toUpperCase(), X(0), Y(3.86)); }
      g.globalAlpha = 1;
    }

    _ground() {
      const g = this.ctx, d = this.dist, B = 4, zN = -4.2, s0 = this.scale(Z_CREST), y0 = this.sy(0, Z_CREST, s0);
      g.fillStyle = '#d3e1f5'; g.fillRect(-60, y0, this.W + 120, this.H - y0 + 70);
      const far = [];
      for (let k = Math.ceil((d + Z_CREST) / B); k * B > d + zN - B; k--) {
        const a = clamp(k * B - d, zN, Z_CREST), b = clamp((k + 1) * B - d, zN, Z_CREST);
        if (b <= a) continue;
        const sa = this.scale(a), sb = this.scale(b), ya = this.sy(0, a, sa), yb = this.sy(0, b, sb), odd = k & 1;
        far.push([sa, ya, sb, yb, levelNo(k * B)]);
        if (odd) { g.fillStyle = '#c6d7f0'; g.fillRect(-60, yb, this.W + 120, ya - yb + 1); }
        g.fillStyle = odd ? '#eef5ff' : '#fbfdff';
        g.beginPath(); g.moveTo(this.sx(-3, sb), yb); g.lineTo(this.sx(3, sb), yb); g.lineTo(this.sx(3, sa), ya + 1); g.lineTo(this.sx(-3, sa), ya + 1); g.fill();
      }
      // traces de damage : elles séparent les 6 colonnes
      const lines = (x, w, col, lv) => {
        g.fillStyle = col; g.beginPath();
        for (const [sa, ya, sb, yb, n] of far) {
          if (lv !== undefined && n !== lv) continue;
          g.moveTo(this.sx(x - w, sb), yb); g.lineTo(this.sx(x + w, sb), yb); g.lineTo(this.sx(x + w, sa), ya + 1); g.lineTo(this.sx(x - w, sa), ya + 1); }
        g.fill();
      };
      for (let l = 1; l < LANES; l++) lines(l - 3, 0.028, '#bfd2ee');
      const lo = levelNo(d + zN - B), hi = levelNo(d + Z_CREST + B);   // bords à la couleur de la piste
      for (let n = lo; n <= hi; n++) for (const x of [-3, 3]) lines(x, 0.1, levelAt(n).edge, n);
      // petites bosses fixes sur la neige
      g.fillStyle = '#d5e3f7';
      for (let k = Math.ceil(d - 4); k < d + 44; k++) {
        const z = k - d + hash(k) * 0.8, s = this.scale(z), x = -2.8 + hash(k + 300) * 5.6;
        g.fillRect(this.sx(x, s), this.sy(0, z, s), 0.22 * s, Math.max(1, 0.05 * s));
      }
    }

    _tracks() {
      const g = this.ctx, t = this.trail;
      g.fillStyle = 'rgba(120,150,205,.55)';
      for (let i = 1; i < t.length; i++) {
        if (!t[i].on || !t[i - 1].on) continue;
        const a = t[i - 1].w - this.dist, b = t[i].w - this.dist, sa = this.scale(a), sb = this.scale(b), ya = this.sy(0, a, sa), yb = this.sy(0, b, sb);
        for (const o of [-0.2, 0.2]) {
          g.beginPath(); g.moveTo(this.sx(t[i].x + o - 0.05, sb), yb); g.lineTo(this.sx(t[i].x + o + 0.05, sb), yb);
          g.lineTo(this.sx(t[i - 1].x + o + 0.05, sa), ya + 1); g.lineTo(this.sx(t[i - 1].x + o - 0.05, sa), ya + 1); g.fill();
        }
      }
    }

    _me() {
      const g = this.ctx, s = this.scale(0), P = this.player, down = this.state === 'crash' || this.state === 'over';
      const boat = this.fx.voilier > 0 && !down;
      this._shadow(this.px, 0, (boat ? 0.95 : 0.42) * (1 - Math.min(0.5, this.py * 0.14)), 0.34);
      const X = this.sx(this.px, s), Y = this.sy(this.py, 0, s), u = s * PX * 1.02;
      const blink = this.safe > 0 && this.state === 'play' && Math.floor(this.time * 14) % 2;
      g.save();
      g.imageSmoothingEnabled = false;
      g.translate(X, Y);
      // monture perso du joueur (ex. renne chevauché) à la place du traîneau
      const monture = this.player && this.player.monture && Sprites[this.player.monture] ? Sprites[this.player.monture] : null;
      if (this.fly > 0) {
        if (monture) {
          const R = monture[Math.floor(this.time * 9) % monture.length], k = u * 1.25;
          const bob = Math.sin(this.time * 9) * u * 1.5;
          g.drawImage(R, -R.width * k / 2, -R.height * k * 0.72 + bob, R.width * k, R.height * k);
        } else {
          const S = Sprites.sleigh, k = u * 1.15;
          g.drawImage(S, -S.width * k / 2, -S.height * k * 0.62, S.width * k, S.height * k);
        }
      }
      if (boat) {                                          // mât et voile devant lui, coque derrière
        g.rotate(clamp(this.vx * 0.035, -0.25, 0.25) + 0.045 * Math.sin(this.time * 5));
        if (this.fx.voilier < 1 && Math.floor(this.time * 10) % 2) g.globalAlpha = 0.6;
        const S = Sprites.sail, U = Sprites.hull;
        g.drawImage(S, -S.width * u / 2, -S.height * u - u * 9, S.width * u, S.height * u);
        g.drawImage(P.back, -P.back.width * u * 0.45, -P.back.height * u * 0.9 - u * 13, P.back.width * u * 0.9, P.back.height * u * 0.9);
        g.drawImage(U, -U.width * u / 2, -U.height * u + u * 3, U.width * u, U.height * u);
        g.restore();
        return this._halo(X, Y, s, u);
      }
      const spr = down ? P.front : P.back, w = spr.width * u, h = spr.height * u;
      let rot = clamp(this.vx * 0.045, -0.34, 0.34), sq = 1;
      if (down) rot = Math.min(1, this.crashT / 0.45) * (this.vx < 0 ? -1.45 : 1.45);
      else if (this.air) rot += Math.sin(this.air.t / this.air.T * Math.PI * 2) * 0.12;
      else sq = 1 + Math.sin(this.time * 13) * 0.012;
      g.translate(0, down ? -w * 0.25 : 0); g.rotate(rot); g.scale(1, sq);
      if (blink) g.globalAlpha = 0.45;
      g.drawImage(spr, -w / 2, down ? -h * 0.6 : -h + u * 2 - (this.fly > 0 ? h * (monture ? 0.34 : 0.2) : 0), w, h);
      g.restore();
      if (down) for (let k = 0; k < 3; k++) { const a = this.time * 4 + k * 2.1; g.drawImage(Sprites.star, X + Math.cos(a) * s * 0.55 - 9, Y - s * 0.95 + Math.sin(a) * s * 0.16, 18, 18); }
      if (this.tipsy > 0.2 && !down) {                      // petites bulles, et le hoquet
        for (let k = 0; k < 4; k++) { const t = (this.time * 0.9 + k * 0.27) % 1, r = u * (1.5 + k % 2); g.fillStyle = `rgba(255,216,77,${(1 - t).toFixed(2)})`; g.fillRect(X + Math.sin(k * 2.4 + t * 5) * s * 0.42, Y - s * (1.45 + t * 0.6), r, r); }
        if (this.hic > 0) { const w = 74, x = clamp(X + s * 0.45, 6, this.W - w - 6), y = Y - s * 2.15; g.fillStyle = '#2b1a24'; g.fillRect(x - 3, y - 3, w + 6, 32); g.fillStyle = '#fff6ec'; g.fillRect(x, y, w, 26); g.fillStyle = '#d8322f'; g.font = '13px "Press Start 2P", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HIC !', x + w / 2 + 2, y + 14); }
      }
      if (!down) this._halo(X, Y, s, u);
    }

    _halo(X, Y, s, u) {
      const g = this.ctx;
      if (this.fx.bouclier > 0 && (this.fx.bouclier > 3 || Math.floor(this.time * 8) % 2)) {
        g.strokeStyle = '#8fd3f0'; g.lineWidth = Math.max(2, u); g.fillStyle = 'rgba(190,232,255,.28)';
        g.beginPath(); g.arc(X, Y - s * 0.72, s * 0.92, 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#ffffff'; g.fillRect(X - s * 0.55, Y - s * 1.2, u * 5, u * 2); g.fillRect(X - s * 0.62, Y - s * 1.08, u * 2, u * 4);
      }
      if (this.fx.aimant > 0) {
        const k = (this.time * 1.6) % 1;
        g.strokeStyle = `rgba(216,50,47,${(0.6 * (1 - k)).toFixed(2)})`; g.lineWidth = 3;
        g.beginPath(); g.ellipse(X, Y - s * 0.1, s * (0.5 + k * 1.3), s * (0.2 + k * 0.5), 0, 0, 7); g.stroke();
      }
    }

    _speedLines() {
      const g = this.ctx;
      g.fillStyle = 'rgba(255,255,255,.55)';
      for (let i = 0; i < 10; i++) {
        const t = (this.time * (1.6 + hash(i) * 1.2) + hash(i + 20)) % 1, side = i % 2 ? 1 : -1, x = this.cx + side * this.W * (0.36 + hash(i + 4) * 0.16);
        g.fillRect(x + side * t * 26, this.H * (0.3 + t * 0.75), 2, 18 + 34 * t);
      }
    }

    /* ---------- tactile et clavier ----------
       Un glissé = une colonne, quelle que soit sa longueur. Le virage
       part dès que le geste est franc, sans attendre que le doigt se
       lève ; il faut lever le doigt pour tourner à nouveau. */
    _bindInput() {
      const c = this.canvas, SWIPE = 26, TAP = 7;         // en pixels d'écran
      let id = null, x0 = 0, y0 = 0, t0 = 0, used = false;
      c.addEventListener('pointerdown', (e) => {
        if (id !== null && e.isPrimary === false) return;
        id = e.pointerId; x0 = e.clientX; y0 = e.clientY; t0 = performance.now(); used = false;
        try { c.setPointerCapture(id); } catch (err) { /* sans gravité */ }
      });
      c.addEventListener('pointermove', (e) => {
        if (e.pointerId !== id || used) return;
        const dx = e.clientX - x0, dy = e.clientY - y0;
        if (Math.abs(dx) >= SWIPE && Math.abs(dx) > Math.abs(dy)) { used = true; this.move(Math.sign(dx)); }
      });
      const up = (e) => {
        if (e.pointerId !== id) return;
        id = null;
        if (e.type !== 'pointerup' || used) return;
        const dx = e.clientX - x0, dy = e.clientY - y0;
        // petit glissé : c'est son sens qui compte ; doigt immobile : le côté touché
        if (Math.abs(dx) > TAP * 2 && Math.abs(dx) > Math.abs(dy)) this.move(Math.sign(dx));
        else if (Math.hypot(dx, dy) <= TAP && performance.now() - t0 < 220) this.move(e.clientX < this.W / 2 ? -1 : 1);
      };
      c.addEventListener('pointerup', up);
      c.addEventListener('pointercancel', up);
      c.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
      window.addEventListener('keydown', (e) => {
        if (e.target && e.target.tagName === 'INPUT') return;
        const k = e.key.toLowerCase();
        if (k === 'arrowleft' || k === 'q' || k === 'a') { if (!e.repeat) this.move(-1); e.preventDefault(); }
        else if (k === 'arrowright' || k === 'd') { if (!e.repeat) this.move(1); e.preventDefault(); }
        else if ((k === 'p' || k === 'escape') && !e.repeat) this.togglePause();
      });
    }
  }

  SkiGame.speedAt = speedAt;
  SkiGame.levelAt = levelAt;
  SkiGame.levelNo = levelNo;
  SkiGame.DUR = DUR;
  window.SkiGame = SkiGame;
})();
