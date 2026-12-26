/* ============================================================
   Tous les dessins du jeu, en pixel art, générés en canvas.
   Échelle commune : 26 pixels = 1 colonne de piste.
   Même trait sombre que les portraits de avatars/.
   ============================================================ */
(function () {
  'use strict';

  const LINE = '#2b1a24';
  const SNOW = '#ffffff', SNOW2 = '#cfe0f5';

  /* Petite grille de pixels ; x,y,x2,y2 inclus */
  class Art {
    constructor(w, h) { this.w = w; this.h = h; this.d = new Array(w * h).fill(null); }
    get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : null; }
    p(x, y, c) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; return this; }
    r(x, y, x2, y2, c) { for (let j = y; j <= y2; j++) for (let i = x; i <= x2; i++) this.p(i, j, c); return this; }
    pts(list, c) { for (const [x, y] of list) this.p(x, y, c); return this; }
    /* ne peint que sur les pixels déjà posés de couleur `on` */
    on(x, y, on, c) { if (on.includes(this.get(x, y))) this.p(x, y, c); return this; }
    outline(c) {
      const src = this.d.slice(), w = this.w, h = this.h;
      const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && src[y * w + x];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) this.d[y * w + x] = c || LINE;
      }
      return this;
    }
    canvas() {
      const c = document.createElement('canvas');
      c.width = this.w; c.height = this.h;
      const g = c.getContext('2d');
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        const v = this.d[y * this.w + x];
        if (v) { g.fillStyle = v; g.fillRect(x, y, 1, 1); }
      }
      return c;
    }
  }

  /* ---------- Skieur (34 x 42), pieds en bas ---------- */
  function skier(look, view) {
    const a = new Art(34, 42), front = view === 'front';
    const [H, HD, HL] = look.hair, [S, SD] = look.skin, [T, TD] = look.top;
    const [C, CD] = look.scarf, [P, PD] = look.pants, dog = look.style === 'chien';

    // skis (spatules devant, talons derrière) et bâtons
    a.r(10, 28, 12, 40, look.ski).r(21, 28, 23, 40, look.ski);
    a.r(12, 28, 12, 40, LINE).r(23, 28, 23, 40, LINE);
    a.r(10, 38, 11, 38, SNOW).r(21, 38, 22, 38, SNOW);
    for (let i = 0; i < 9; i++) { a.p(5 - (i >> 1), 28 + i, '#8d97ad'); a.p(28 + (i >> 1), 28 + i, '#8d97ad'); }
    a.r(0, 35, 2, 35, '#d8322f').r(31, 35, 33, 35, '#d8322f');

    // jambes et chaussures
    a.r(10, 28, 15, 34, P).r(18, 28, 23, 34, P).r(14, 28, 15, 34, PD).r(22, 28, 23, 34, PD);
    a.r(9, 34, 15, 36, '#3a3448').r(18, 34, 24, 36, '#3a3448').r(9, 34, 15, 34, '#5a5270').r(18, 34, 24, 34, '#5a5270');

    // buste et bras
    a.r(9, 18, 24, 28, T).r(10, 29, 23, 29, TD).r(22, 19, 24, 28, TD);
    a.r(6, 20, 8, 26, T).r(25, 20, 27, 26, TD).r(7, 19, 8, 19, T).r(25, 19, 26, 19, TD);
    a.r(5, 26, 8, 28, C).r(25, 26, 28, 28, CD);
    motif(a, look.motif, [T, TD]);
    if (dog) {
      if (front) a.r(13, 21, 20, 27, '#f8e2b4');
      else { a.r(15, 24, 18, 27, SD); a.r(24, 21, 25, 23, S).r(26, 18, 27, 21, S).r(27, 16, 28, 18, S); }
    }

    // tête
    if (front) face(a, look); else back(a, look);

    // écharpe
    a.r(10, 17, 23, 19, C).r(11, 20, 22, 20, CD);
    for (let x = 11; x <= 22; x++) if (x % 5 < 2) a.p(x, 18, SNOW).p(x + 1, 17, SNOW);
    if (front) a.r(20, 20, 22, 26, C).r(20, 22, 22, 22, SNOW).r(20, 25, 22, 25, SNOW);
    else a.r(11, 20, 13, 25, C).r(11, 22, 13, 22, SNOW).r(11, 25, 13, 25, SNOW);
    if (!front) tail(a, look);
    return a.outline().canvas();

    function back(a) {
      if (dog) {
        a.r(9, 4, 24, 16, S).r(11, 2, 22, 3, S).r(22, 5, 24, 16, SD);
        a.r(5, 5, 8, 14, H).r(6, 4, 9, 5, H).r(25, 5, 28, 14, H).r(24, 4, 27, 5, H).r(5, 13, 7, 14, HD).r(26, 6, 28, 14, HD);
        return;
      }
      a.r(12, 14, 21, 17, SD);                               // nuque
      a.r(7, 9, 8, 12, S).r(25, 9, 26, 12, SD);              // oreilles
      a.r(9, 3, 24, 13, H).r(11, 2, 22, 2, H).r(10, 14, 23, 14, H).r(22, 4, 24, 13, HD).r(10, 13, 23, 13, HD);
      a.r(12, 4, 16, 4, HL).r(10, 6, 13, 6, HL).r(15, 7, 19, 7, HL).r(12, 9, 15, 9, HL).r(17, 10, 20, 10, HL);
      hairTop(a);
      if (look.temples) a.r(9, 11, 24, 13, look.temples).r(11, 14, 22, 14, look.temples).r(14, 11, 19, 12, HD);
      if (look.style === 'milong') a.r(9, 14, 24, 16, H).r(21, 14, 24, 16, HD);
    }
    function hairTop(a) {
      if (look.style === 'pique') a.r(11, 1, 12, 2, H).r(15, 0, 16, 2, H).r(20, 1, 21, 2, H).r(23, 1, 23, 3, H).r(8, 3, 8, 5, H);
      if (look.style === 'boucle') {
        a.r(12, 1, 14, 2, H).r(17, 1, 20, 2, H).r(8, 4, 8, 7, H).r(25, 5, 25, 8, HD).r(22, 2, 23, 3, H);
        a.pts([[11, 4], [16, 5], [20, 4], [13, 8], [18, 8], [21, 7], [11, 10]], HD);
      }
    }
    function flower(a, x, y) { a.r(x + 1, y, x + 2, y + 4, '#ffffff').r(x - 1, y + 1, x + 4, y + 3, '#ffffff').p(x - 1, y + 2, '#d9dff0').r(x + 1, y + 2, x + 2, y + 2, '#ffd84d'); }
    function tail(a) {
      if (look.style === 'long') {
        a.r(9, 13, 24, 19, H).r(10, 20, 23, 24, H).r(11, 25, 21, 26, H).r(13, 27, 19, 27, H).r(22, 13, 24, 23, HD).r(12, 14, 12, 25, HL).r(16, 12, 16, 26, HL).r(19, 15, 19, 25, HD);
        a.r(11, 24, 13, 26, '#96653f').r(17, 25, 18, 27, '#96653f');
      }
      if (look.fleur) flower(a, 25, 7);
      if (look.style === 'queue') a.r(14, 9, 19, 10, '#d8322f').r(14, 11, 19, 20, H).r(15, 21, 18, 24, H).r(16, 25, 17, 25, H).r(15, 12, 15, 21, HL).r(18, 11, 19, 20, HD);
      if (look.style === 'milong') a.r(13, 15, 20, 16, '#2f9e5b').r(13, 17, 20, 20, H).r(12, 18, 12, 19, H).r(14, 21, 20, 22, H).r(15, 23, 18, 23, H).r(15, 17, 15, 21, HL).r(19, 17, 20, 22, HD);
    }
    function face(a) {
      const K = '#2b1f22';
      if (dog) {
        a.r(9, 4, 24, 16, S).r(11, 2, 22, 3, S).r(23, 5, 24, 16, SD);
        a.r(5, 5, 8, 14, H).r(6, 4, 9, 5, H).r(25, 5, 28, 14, H).r(24, 4, 27, 5, H);
        a.r(12, 11, 21, 16, '#f8e2b4').r(12, 8, 13, 10, K).r(20, 8, 21, 10, K).p(12, 8, SNOW).p(20, 8, SNOW);
        a.r(15, 11, 18, 12, K).r(16, 13, 17, 13, K).r(13, 14, 20, 14, K).r(15, 15, 18, 17, '#ef7f86');
        return;
      }
      a.r(7, 9, 8, 12, S).r(25, 9, 26, 12, SD);
      a.r(9, 5, 24, 15, S).r(11, 16, 22, 16, S).r(23, 6, 24, 15, SD);
      a.r(9, 3, 24, 5, H).r(11, 2, 22, 2, H).r(9, 6, 10, 9, H).r(23, 6, 24, 9, HD).r(12, 3, 17, 3, HL);
      if (look.style === 'court' || look.style === 'boucle') a.r(11, 6, 15, 6, H).r(18, 6, 20, 6, H);
      if (look.temples) a.r(9, 6, 10, 9, look.temples).r(23, 6, 24, 9, look.temples);
      hairTop(a);
      if (look.style === 'queue') a.r(25, 11, 28, 19, H).r(28, 12, 28, 18, HD);
      if (look.style === 'long') a.r(6, 7, 8, 24, H).r(25, 7, 27, 24, HD).r(7, 8, 7, 23, HL).r(6, 21, 8, 24, '#96653f').r(9, 6, 9, 12, H).r(24, 6, 24, 12, HD);
      if (look.fleur) flower(a, 25, 6);
      if (look.style === 'milong') a.r(24, 12, 27, 19, H).r(27, 13, 27, 18, HD);
      if (look.beard) {
        const [B, BD] = look.beard;
        a.r(9, 12, 24, 15, B).r(11, 16, 22, 16, B).r(12, 11, 21, 11, B);
        a.pts([[10, 13], [12, 15], [15, 16], [19, 15], [22, 13], [23, 15], [21, 16], [13, 12]], BD);
      }
      a.r(12, 7, 14, 7, HD).r(19, 7, 21, 7, HD);
      a.r(12, 8, 14, 10, SNOW).r(19, 8, 21, 10, SNOW).r(13, 8, 14, 10, look.eyes).r(20, 8, 21, 10, look.eyes);
      if (!look.beard) a.r(10, 11, 11, 11, '#ea9778').r(22, 11, 23, 11, '#ea9778');
      a.r(16, 10, 17, 11, SD).r(13, 13, 20, 13, SNOW).r(14, 14, 19, 14, '#c4605a').p(12, 12, K).p(21, 12, K);
    }
  }

  function motif(a, kind, on) {
    const put = (list, c) => list.forEach(([x, y]) => a.on(x, y, on, c));
    if (kind === 'sapins') for (const x of [16, 21]) { put([[x, 22], [x - 1, 23], [x, 23], [x + 1, 23], [x - 2, 24], [x - 1, 24], [x, 24], [x + 1, 24], [x + 2, 24]], '#2f9e5b'); put([[x, 25]], '#a11f2b'); }
    if (kind === 'flocons') for (const x of [17, 22]) put([[x, 23], [x - 1, 22], [x + 1, 22], [x - 1, 24], [x + 1, 24], [x, 26]], '#dfe6f2');
    if (kind === 'montagnes') put([[14, 25], [15, 24], [16, 23], [17, 22], [18, 23], [19, 24], [20, 23], [21, 24], [22, 25], [17, 25]], '#7fe0cf');
    if (kind === 'homard') ['X.X...X.X', 'XXX...XXX', '.X..X..X.', '..XXXXX..', '..X.X.X..', '...XXX...'].forEach((row, y) => put([...row].map((c, x) => (c === 'X' ? [11 + x, 21 + y] : [-1, -1])), '#d8322f'));
    if (kind === 'zigzag') for (let x = 6; x <= 27; x++) put([[x, x % 2 ? 23 : 24]], '#ffd9f3');
    if (kind === 'leopard') for (const [x, y] of [[7, 22], [10, 26], [15, 22], [18, 25], [21, 22], [14, 27], [22, 27], [26, 23], [19, 21]]) { put([[x, y], [x + 1, y], [x - 1, y + 1]], '#3d2620'); put([[x, y + 1]], '#8a5633'); }
  }

  /* ---------- Yéti poursuivant, vu de dos (42 x 44) ---------- */
  function yeti() {
    const a = new Art(42, 44), F = '#e6f0fb', D = '#b4c8e4', L = '#ffffff';
    a.r(11, 36, 18, 42, D).r(23, 36, 30, 42, D).r(9, 41, 18, 42, F).r(23, 41, 32, 42, F);
    a.r(8, 18, 33, 37, F).r(10, 15, 31, 18, F).r(29, 18, 33, 37, D);
    a.r(3, 14, 7, 24, F).r(1, 9, 5, 16, F).r(34, 14, 38, 24, D).r(36, 9, 40, 16, D);
    a.r(1, 6, 2, 9, F).r(4, 6, 5, 9, F).r(36, 6, 37, 9, D).r(39, 6, 40, 9, D);
    a.r(11, 6, 30, 16, F).r(28, 7, 30, 16, D);
    for (const [x, y] of [[12, 20], [18, 23], [24, 21], [14, 28], [21, 30], [27, 27], [11, 33], [18, 35], [25, 34]]) a.r(x, y, x + 2, y, D).p(x + 1, y + 1, D);
    a.pts([[8, 38], [12, 38], [16, 38], [25, 38], [30, 38], [33, 38]], F);
    // bonnet
    a.r(11, 5, 30, 7, L).r(12, 2, 28, 4, '#d8322f').r(15, 0, 27, 1, '#d8322f').r(26, 1, 31, 3, '#a11f2b').r(31, 3, 34, 6, L);
    return a.outline().canvas();
  }

  /* ---------- Obstacles ---------- */
  function tree(deco) {                                  // 28 x 40
    const a = new Art(28, 40);
    const G = deco ? '#2f9e5b' : '#2c6b5c', D = deco ? '#1d7043' : '#1f4f49', L = deco ? '#4cc47a' : '#3b8370';
    a.r(12, 34, 15, 38, '#6b4423').r(15, 34, 15, 38, '#4a2e17');
    const tier = (y0, h, half0, half1) => {
      for (let i = 0; i < h; i++) {
        const hw = Math.round(half0 + (half1 - half0) * i / (h - 1));
        a.r(14 - hw, y0 + i, 13 + hw, y0 + i, G);
        a.r(13 + Math.ceil(hw * 0.35), y0 + i, 13 + hw, y0 + i, D);
        if (i > 1 && i < h - 1) a.p(14 - hw + 2, y0 + i, L);
      }
      a.r(14 - half1, y0 + h - 1, 13 + half1, y0 + h - 1, D);
    };
    tier(23, 12, 5, 13); tier(14, 11, 3, 10); tier(5, 11, 1, 7);
    const snow = (list) => list.forEach(([x, y, n]) => a.r(x, y, x + n, y, SNOW));
    if (deco) {
      snow([[2, 33, 3], [9, 34, 4], [20, 33, 4], [5, 23, 2], [17, 23, 3], [8, 14, 2]]);
      const balls = [[8, 19, 0], [16, 20, 1], [12, 12, 2], [6, 29, 1], [12, 30, 0], [19, 29, 2], [15, 26, 1], [16, 11, 0]];
      const cols = ['#ff4b4b', '#ffd84d', '#7fd3ff'];
      for (const [x, y, c] of balls) a.r(x, y, x + 1, y + 1, cols[c]);
      a.r(13, 1, 14, 6, '#ffd84d').r(11, 3, 16, 4, '#ffd84d').p(13, 3, '#fff6c9');
    } else {
      a.r(12, 4, 15, 6, SNOW).r(10, 9, 13, 10, SNOW).r(7, 14, 11, 15, SNOW).r(14, 13, 17, 13, SNOW2);
      a.r(5, 21, 9, 22, SNOW).r(16, 22, 21, 22, SNOW2).r(9, 24, 14, 24, SNOW).r(2, 31, 7, 33, SNOW).r(11, 33, 16, 34, SNOW).r(20, 32, 25, 33, SNOW2);
    }
    return a.outline(deco ? LINE : '#17323a').canvas();
  }

  function snowman() {                                   // 28 x 36
    const a = new Art(28, 36), W = '#ffffff', D = '#c3d6ee';
    const ball = (cx, cy, r) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) a.p(cx + x, cy + y, x > r * 0.4 || y > r * 0.6 ? D : W); };
    ball(14, 26, 8); ball(14, 13, 6);
    a.r(1, 18, 6, 19, '#6b4423').r(1, 15, 1, 18, '#6b4423').r(22, 18, 26, 19, '#6b4423').r(26, 15, 26, 18, '#6b4423');
    a.r(8, 6, 20, 7, '#3a3448').r(10, 1, 18, 5, '#3a3448').r(10, 5, 18, 5, '#d8322f');
    a.r(11, 11, 12, 12, LINE).r(16, 11, 17, 12, LINE).r(14, 13, 18, 14, '#f08a2c');
    a.pts([[11, 16], [12, 17], [13, 17], [14, 17], [15, 17], [16, 16]], LINE);
    a.r(8, 18, 20, 20, '#d8322f').r(17, 20, 19, 26, '#d8322f').r(17, 23, 19, 23, W).r(11, 19, 12, 19, W).r(15, 19, 16, 19, W);
    a.r(13, 24, 14, 25, LINE).r(13, 29, 14, 30, LINE);
    return a.outline().canvas();
  }

  function rock() {                                      // 28 x 22
    const a = new Art(28, 22), K = '#8791a8', D = '#626b84', L = '#a9b3c8';
    const rows = [[10, 16], [8, 19], [6, 21], [5, 22], [4, 23], [3, 24], [3, 24], [2, 25], [2, 25], [2, 25], [1, 26], [1, 26], [1, 26], [2, 25]];
    rows.forEach(([x, x2], i) => { a.r(x, 7 + i, x2, 7 + i, K).r(x2 - 5, 7 + i, x2, 7 + i, D); });
    a.r(6, 13, 9, 14, L).r(4, 17, 7, 17, L).r(13, 15, 15, 19, D);
    a.r(10, 5, 16, 7, SNOW).r(8, 7, 18, 8, SNOW).r(6, 9, 20, 9, SNOW).r(5, 10, 9, 10, SNOW).r(13, 10, 16, 11, SNOW).r(19, 10, 22, 10, SNOW2);
    return a.outline().canvas();
  }

  function barrier() {                                   // 28 x 24 : barrière en sucre d'orge
    const a = new Art(28, 24);
    a.r(3, 6, 5, 22, '#ffffff').r(22, 6, 24, 22, '#ffffff');
    for (let y = 6; y < 23; y += 4) { a.r(3, y, 5, y + 1, '#d8322f'); a.r(22, y, 24, y + 1, '#d8322f'); }
    for (let y = 5; y <= 11; y++) for (let x = 1; x <= 26; x++) a.p(x, y, (x + y) % 8 < 4 ? '#d8322f' : '#ffffff');
    for (let y = 14; y <= 17; y++) for (let x = 1; x <= 26; x++) a.p(x, y, (x - y + 40) % 8 < 4 ? '#d8322f' : '#ffffff');
    a.r(1, 11, 26, 11, '#a11f2b').r(1, 17, 26, 17, '#a11f2b');
    a.r(2, 3, 6, 5, '#ffd84d').r(21, 3, 25, 5, '#ffd84d').r(3, 2, 5, 2, '#fff6c9').r(22, 2, 24, 2, '#fff6c9');
    return a.outline().canvas();
  }

  /* faces avant des gros obstacles (leurs flancs et toits sont tracés en 3D) */
  function chaletFront() {                               // 26 x 30
    const a = new Art(26, 30), W = '#a5683a', D = '#83502b', L = '#c08450';
    a.r(0, 0, 25, 29, W);
    for (let y = 9; y < 30; y += 4) a.r(0, y, 25, y, D).r(0, y + 1, 25, y + 1, L);
    a.r(0, 0, 25, 5, SNOW).r(0, 6, 25, 6, SNOW2);
    a.pts([[2, 7], [3, 7], [3, 8], [9, 7], [15, 7], [16, 7], [16, 8], [22, 7]], SNOW);
    a.r(4, 13, 10, 20, LINE).r(5, 14, 9, 19, '#ffd84d').r(7, 14, 7, 19, LINE).r(5, 16, 9, 16, LINE).r(5, 14, 6, 15, '#fff6c9');
    a.r(15, 13, 22, 29, LINE).r(16, 14, 21, 29, '#d8322f').r(20, 14, 21, 29, '#a11f2b').r(17, 17, 20, 20, '#2f9e5b').r(18, 18, 19, 19, '#d8322f').p(17, 23, '#ffd84d');
    for (let x = 1; x < 26; x += 4) a.r(x, 10, x + 1, 11, ['#ff4b4b', '#ffd84d', '#7fd3ff'][(x >> 2) % 3]);
    a.r(0, 0, 0, 29, LINE).r(25, 0, 25, 29, LINE).r(0, 0, 25, 0, LINE);
    return a.canvas();
  }
  function groomerFront() {                              // 28 x 28
    const a = new Art(28, 28), R = '#d8322f', D = '#a11f2b';
    a.r(3, 3, 24, 22, R).r(21, 3, 24, 22, D).r(3, 2, 24, 3, '#ffffff');
    a.r(5, 5, 22, 12, LINE).r(6, 6, 21, 11, '#8fd3f0').r(6, 6, 11, 7, '#d7f2ff').r(13, 6, 14, 11, LINE);
    a.r(4, 14, 8, 17, '#fff3a6').r(19, 14, 23, 17, '#fff3a6').r(5, 15, 7, 16, '#ffffff').r(20, 15, 22, 16, '#ffffff');
    a.r(11, 14, 16, 17, '#ffd84d').r(12, 15, 15, 16, '#f0a92c');
    a.r(11, 0, 16, 1, '#ffa62b');
    a.r(0, 20, 27, 26, '#f6c945').r(0, 25, 27, 26, '#c9922a');
    for (let x = 1; x < 28; x += 6) a.r(x, 21, x + 2, 24, LINE);
    a.r(0, 20, 27, 20, LINE).r(0, 27, 27, 27, LINE).r(0, 20, 0, 27, LINE).r(27, 20, 27, 27, LINE).r(3, 3, 3, 19, LINE).r(24, 3, 24, 19, LINE);
    return a.canvas();
  }

  /* ---------- Cadeaux et bonus ---------- */
  function gift(B, D, Y) {                               // 18 x 19
    const a = new Art(18, 19);
    a.r(2, 8, 15, 16, B).r(13, 8, 15, 16, D).r(1, 6, 16, 8, B).r(14, 6, 16, 8, D);
    a.r(8, 6, 9, 16, Y).r(2, 12, 15, 12, Y).r(4, 2, 7, 5, Y).r(10, 2, 13, 5, Y).r(5, 3, 6, 4, D).r(11, 3, 12, 4, D).r(8, 4, 9, 6, Y);
    a.r(2, 9, 3, 10, '#ffffff');
    return a.outline().canvas();
  }
  const gifts = [['#d8322f', '#a11f2b', '#ffd84d'], ['#2f9e5b', '#1d7043', '#ffd84d'], ['#3f78d8', '#2b559f', '#ffffff']].map((c) => gift(...c));

  function power(kind) {                                 // 26 x 26, sur médaillon
    const a = new Art(26, 26);
    const bg = { aimant: '#fff6ec', double: '#7a4fb0', bouclier: '#d6f3ff', traineau: '#2f9e5b', ivre: '#8a3040', voilier: '#3f78d8' }[kind];
    for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) { const d = (x - 11.5) ** 2 + (y - 11.5) ** 2; if (d <= 140) a.p(x + 1, y + 1, d > 104 ? '#ffd84d' : bg); }
    if (kind === 'aimant') a.r(7, 6, 10, 15, '#d8322f').r(15, 6, 18, 15, '#d8322f').r(8, 15, 17, 18, '#d8322f').r(10, 18, 15, 19, '#a11f2b').r(7, 6, 10, 8, '#8d97ad').r(15, 6, 18, 8, '#8d97ad');
    if (kind === 'double') { a.r(6, 9, 7, 10, '#fff').r(10, 9, 11, 10, '#fff').r(8, 11, 9, 13, '#fff').r(6, 14, 7, 15, '#fff').r(10, 14, 11, 15, '#fff'); a.r(14, 7, 18, 8, '#ffd84d').r(18, 9, 19, 11, '#ffd84d').r(16, 12, 17, 13, '#ffd84d').r(14, 14, 15, 15, '#ffd84d').r(14, 16, 19, 17, '#ffd84d'); }
    if (kind === 'bouclier') { a.r(9, 6, 16, 6, '#8fd3f0').r(7, 7, 18, 15, '#8fd3f0').r(8, 8, 17, 14, '#eaf9ff').r(8, 13, 17, 15, '#fff').r(12, 8, 13, 8, '#2f9e5b').r(11, 9, 14, 10, '#2f9e5b').r(10, 11, 15, 12, '#2f9e5b').r(7, 16, 18, 19, '#d8322f').r(7, 16, 18, 16, '#a11f2b'); a.pts([[9, 9], [16, 10], [15, 8]], '#8fd3f0'); }
    if (kind === 'traineau') a.r(6, 10, 18, 14, '#d8322f').r(6, 7, 8, 10, '#d8322f').r(9, 8, 14, 9, '#a5683a').r(6, 12, 18, 12, '#ffd84d').r(5, 17, 18, 18, '#ffd84d').r(19, 14, 20, 17, '#ffd84d').r(8, 15, 8, 16, '#ffd84d').r(15, 15, 15, 16, '#ffd84d');
    if (kind === 'ivre') a.r(7, 9, 15, 19, '#e0a233').r(14, 9, 15, 19, '#b07d1c').r(16, 11, 18, 12, '#e0a233').r(18, 12, 19, 16, '#e0a233').r(16, 16, 18, 17, '#e0a233').r(6, 6, 16, 9, '#fff').r(8, 5, 10, 5, '#fff').r(13, 5, 14, 5, '#fff').r(9, 11, 9, 17, '#ffd84d').r(12, 11, 12, 17, '#ffd84d');
    if (kind === 'voilier') { a.r(12, 4, 12, 16, '#6b4423'); for (let i = 0; i < 10; i++) { a.r(13, 5 + i, 13 + (i >> 1) + 1, 5 + i, '#fff'); if (i > 2) a.r(11 - (i >> 2) - 1, 5 + i, 10, 5 + i, '#ffd9d2'); } a.r(5, 16, 20, 17, '#d8322f').r(7, 18, 18, 19, '#a11f2b'); }
    return a.outline().canvas();
  }

  /* ---------- Voilier vu de l'arrière : voile (devant le skieur), coque (derrière lui) ---------- */
  function sail() {                                      // 52 x 74
    const a = new Art(52, 74), W = '#fffaf0', D = '#d9e2f2', M = '#7a4a28';
    a.r(25, 4, 27, 72, M).r(27, 4, 27, 72, '#5a3218');
    for (let y = 8; y <= 60; y++) {                      // grand-voile à droite, foc à gauche
      const k = (y - 8) / 52, r = Math.round(3 + 18 * Math.pow(k, 0.8)), l = Math.round(1 + 14 * Math.pow(Math.max(0, k - 0.12), 0.9));
      a.r(28, y, 28 + r, y, W).r(28 + r - 2, y, 28 + r, y, D);
      if (k > 0.12) a.r(24 - l, y, 24, y, '#ffe3dd').r(24 - l, y, 24 - l + 1, y, '#d8322f');
      if (y % 13 === 0) a.r(28, y, 28 + r, y, D);
    }
    a.r(20, 61, 50, 62, M);
    for (const [i, w] of [[0, 0], [1, 1], [2, 2], [3, 1], [4, 2], [5, 3], [6, 4], [7, 2], [8, 4], [9, 5]]) a.r(37 - w, 36 + i, 37 + w, 36 + i, '#2f9e5b');
    a.r(36, 46, 38, 48, '#6b4423').r(36, 34, 38, 35, '#ffd84d');
    a.r(28, 1, 38, 6, '#d8322f').r(36, 3, 38, 4, '#a11f2b').r(25, 1, 27, 4, '#ffd84d');
    for (let i = 0; i < 7; i++) a.r(12 + i * 2 - 2, 56 - i * 7, 13 + i * 2 - 2, 57 - i * 7, ['#ffd84d', '#7fd3ff', '#ff4b4b'][i % 3]);
    return a.outline().canvas();
  }
  function hull() {                                      // 52 x 28
    const a = new Art(52, 28), W = '#a5683a', D = '#83502b';
    for (let y = 3; y <= 19; y++) { const h = 24 - Math.round(Math.pow((y - 3) / 16, 2.2) * 9); a.r(26 - h, y, 25 + h, y, y % 4 === 2 ? D : W).r(25 + h - 4, y, 25 + h, y, D); }
    a.r(2, 2, 49, 4, '#fff6ec').r(3, 7, 48, 9, '#d8322f').r(42, 7, 48, 9, '#a11f2b');
    a.r(15, 11, 36, 16, '#fff6ec');                      // plaque « NOEL »
    const L = { N: ['101', '111', '111', '101'], O: ['111', '101', '101', '111'], E: ['111', '110', '100', '111'], L: ['100', '100', '100', '111'] };
    'NOEL'.split('').forEach((c, i) => L[c].forEach((row, y) => row.split('').forEach((b, x) => { if (b === '1') a.p(18 + i * 4 + x, 12 + y, '#2b559f'); })));
    a.r(25, 17, 26, 24, '#6b4423').r(12, 20, 14, 23, '#c9922a').r(37, 20, 39, 23, '#c9922a').r(8, 24, 18, 25, '#ffd84d').r(33, 24, 43, 25, '#ffd84d');
    for (let x = 5; x < 48; x += 6) a.r(x, 5, x + 1, 6, ['#ffd84d', '#7fd3ff', '#2f9e5b'][(x / 6 | 0) % 3]);
    return a.outline().canvas();
  }
  function mug() {                                       // 16 x 16 : enseigne du bar
    const a = new Art(16, 16);
    a.r(2, 5, 10, 14, '#e0a233').r(9, 5, 10, 14, '#b07d1c').r(11, 7, 13, 8, '#e0a233').r(13, 8, 14, 11, '#e0a233').r(11, 12, 13, 13, '#e0a233').r(1, 3, 11, 5, '#fff').r(3, 1, 5, 2, '#fff').r(7, 2, 9, 2, '#fff').r(4, 7, 4, 12, '#ffd84d').r(7, 7, 7, 12, '#ffd84d');
    return a.outline().canvas();
  }

  function sleigh() {                                    // 40 x 24, vu de dos, sous le skieur
    const a = new Art(40, 24), R = '#d8322f', D = '#a11f2b', Y = '#ffd84d';
    a.r(4, 6, 35, 17, R).r(29, 6, 35, 17, D).r(2, 3, 6, 9, R).r(33, 3, 37, 9, D).r(4, 6, 35, 7, Y).r(4, 16, 35, 17, Y);
    a.r(17, 10, 22, 13, Y).r(18, 9, 21, 14, Y);
    a.r(7, 18, 8, 20, Y).r(31, 18, 32, 20, Y).r(4, 21, 11, 22, '#c9922a').r(28, 21, 35, 22, '#c9922a');
    return a.outline().canvas();
  }

  /* ---------- Écuelle de croquettes (variante de cadeau par joueur) ---------- */
  function ell(a, cx, cy, rx, ry, col) {
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
      if (rx * rx * y * y + ry * ry * x * x <= rx * rx * ry * ry) a.p(cx + x, cy + y, col);
    }
  }
  function ecuelle(B, D, R) {                              // 18 x 14 : écuelle pleine de croquettes
    const a = new Art(18, 14), K = ['#8a5a2b', '#a9713a', '#6b4423'];
    const kib = [[5, 1], [8, 0], [11, 1], [3, 2], [6, 2], [9, 2], [12, 2], [14, 2], [2, 3], [5, 3], [8, 3], [11, 3], [13, 3], [4, 4], [7, 4], [10, 4], [12, 4]];
    kib.forEach(([x, y], i) => a.r(x, y, x + 1, y + 1, K[i % 3]));
    a.r(1, 5, 16, 6, R);                                   // rebord clair
    for (let y = 7; y <= 11; y++) {                        // corps en trapèze
      const w = 7 - Math.floor((y - 7) / 2);
      a.r(9 - w, y, 8 + w, y, B);
      a.r(9 + Math.floor(w / 2), y, 8 + w, y, D);          // ombre à droite
    }
    a.r(6, 12, 11, 13, D);                                 // pied
    return a.outline().canvas();
  }
  const ecuelles = [['#d8322f', '#a11f2b', '#ef6a5a'], ['#3f78d8', '#2b559f', '#7ea6ea'], ['#2f9e5b', '#1d7043', '#7cc79b']].map((c) => ecuelle(...c));

  /* ---------- Renne (monture, 2 frames de trot), vu de dos ---------- */
  function reneFrame(frame) {                             // 36 x 30
    const a = new Art(36, 30), B = '#8a5a2b', b = '#6b4423', L = '#a9713a';
    const A = '#d9b38c', W = '#f4f1ea', R = '#d8322f', Y = '#ffd84d', H = '#2b1a24';
    a.r(13, 2, 14, 6, A).r(10, 0, 11, 3, A).r(15, 1, 16, 2, A);   // bois gauche
    a.r(21, 2, 22, 6, A).r(24, 0, 25, 3, A).r(19, 1, 20, 2, A);   // bois droit
    ell(a, 12, 8, 2, 2, B); ell(a, 24, 8, 2, 2, B);               // oreilles
    ell(a, 18, 9, 5, 4, B); ell(a, 18, 11, 3, 2, L);              // tête
    a.r(15, 12, 21, 14, B);                                       // cou
    ell(a, 18, 18, 11, 7, B);                                     // corps
    ell(a, 18, 21, 9, 4, b);                                      // ombre du ventre
    ell(a, 18, 19, 4, 3, W);                                      // patch clair
    ell(a, 18, 23, 2, 2, W);                                      // queue
    a.r(7, 14, 29, 16, R).r(16, 14, 20, 16, Y);                   // harnais + boucle
    const legs = frame === 0
      ? [[9, 24, 2, 5], [14, 25, 2, 4], [21, 25, 2, 4], [26, 24, 2, 5]]
      : [[8, 25, 2, 4], [15, 24, 2, 5], [20, 24, 2, 5], [27, 25, 2, 4]];
    legs.forEach(([x, y, w, h]) => { a.r(x, y, x + w - 1, y + h - 1, b); a.r(x, y + h - 2, x + w - 1, y + h - 1, H); });
    return a.outline().canvas();
  }
  const rene = [reneFrame(0), reneFrame(1)];

  /* ---------- Bord de piste ---------- */
  function pole(col) {                                   // 8 x 30 : balise à la couleur de la piste
    const a = new Art(8, 30);
    for (let y = 3; y < 29; y++) a.r(3, y, 5, y, (y >> 3) % 2 ? '#ffffff' : col);
    a.r(2, 1, 6, 3, col);
    return a.outline().canvas();
  }
  function disc(col) {                                   // 14 x 14 : pastille de piste
    const a = new Art(14, 14);
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (x * x + y * y <= 34) a.p(6 + x, 6 + y, x * x + y * y > 20 ? '#ffffff' : col);
    return a.outline().canvas();
  }
  const PISTES = ['#2f9e5b', '#3f78d8', '#d8322f', '#2b2436', '#e07b2a'];
  function lantern() {                                   // 14 x 36
    const a = new Art(14, 36);
    a.r(6, 14, 7, 34, '#4a3f5c').r(4, 34, 9, 34, '#4a3f5c').r(3, 3, 10, 13, '#4a3f5c').r(4, 5, 9, 11, '#ffc94d').r(5, 6, 8, 10, '#fff3b0').r(5, 1, 8, 2, '#4a3f5c').r(3, 2, 10, 3, '#ffffff');
    a.r(3, 16, 10, 17, '#2f9e5b').r(6, 16, 7, 18, '#d8322f');
    return a.outline().canvas();
  }
  function cabin() {                                     // 44 x 38 : chalet de décor
    const a = new Art(44, 38), W = '#8a5631', D = '#6b4024';
    a.r(6, 17, 37, 36, W);
    for (let y = 20; y < 37; y += 4) a.r(6, y, 37, y, D);
    for (let i = 0; i < 15; i++) a.r(21 - i - 6 + 5, 4 + i, 22 + i + 1, 4 + i, i < 14 ? SNOW : SNOW2);
    for (let i = 6; i < 14; i++) a.r(21 - i + 4, 8 + i, 22 + i - 4, 8 + i, W);
    a.r(9, 23, 16, 30, LINE).r(10, 24, 15, 29, '#ffd84d').r(12, 24, 12, 29, LINE).r(10, 26, 15, 26, LINE);
    a.r(27, 23, 34, 30, LINE).r(28, 24, 33, 29, '#ffd84d').r(30, 24, 30, 29, LINE).r(28, 26, 33, 26, LINE);
    a.r(19, 26, 24, 36, '#d8322f').r(31, 2, 34, 9, '#7a3d2c').r(30, 1, 35, 2, SNOW);
    return a.outline('#241a2c').canvas();
  }
  function star() {
    const a = new Art(9, 9);
    a.r(4, 1, 4, 7, '#ffd84d').r(1, 4, 7, 4, '#ffd84d').r(3, 3, 5, 5, '#fff3b0');
    return a.outline().canvas();
  }
  function santa() {                                     // 46 x 14, silhouette dans le ciel
    const a = new Art(46, 14), K = '#0b1330';
    a.r(2, 6, 11, 10, K).r(2, 3, 4, 6, K).r(6, 2, 9, 6, K).r(1, 12, 13, 12, K).r(12, 7, 20, 7, K);
    for (const x of [20, 29, 38]) a.r(x, 6, x + 5, 8, K).r(x + 5, 3, x + 6, 6, K).r(x, 9, x, 11, K).r(x + 4, 9, x + 5, 10, K).p(x + 4, 2, K).p(x + 7, 1, K);
    a.p(44, 4, '#ff4b4b');
    return a.canvas();
  }

  /* ---------- Portrait 960 px -> grille native 48 x 48 ---------- */
  function portrait(img) {
    const c = document.createElement('canvas');
    c.width = c.height = 48;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(img, 0, 0, 48, 48);
    return c;
  }

  window.Sprites = {
    skier, portrait,
    yeti: yeti(), sapin: tree(true), pin: tree(false), bonhomme: snowman(), rocher: rock(), barriere: barrier(),
    chalet: chaletFront(), dameuse: groomerFront(), gifts, ecuelles, sleigh: sleigh(), rene,
    aimant: power('aimant'), double: power('double'), bouclier: power('bouclier'), traineau: power('traineau'), ivre: power('ivre'), voilier: power('voilier'),
    sail: sail(), hull: hull(), mug: mug(),
    poles: PISTES.map(pole), discs: PISTES.map(disc), lantern: lantern(), cabin: cabin(), star: star(), santa: santa(),
  };
})();
