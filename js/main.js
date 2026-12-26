/* ============================================================
   Écrans, identification par prénom, records, missions.
   Tout est enregistré sur l'appareil, par joueur.
   ============================================================ */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const norm = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  /* Empreinte FNV-1a 32 bits (base 36) : les prénoms ne sont jamais
     stockés en clair, seulement comparés par empreinte (voir players.js). */
  const nameHash = (s) => {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(36);
  };
  /* Affichage : on réutilise le texte saisi (1re lettre en majuscule). */
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
  const fmt = (n) => String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* navigation privée */ } },
  };
  const saveOf = (p) => {
    const s = Object.assign({ best: 0, bank: 0, set: 0, prog: [0, 0, 0] }, store.get('sn2_' + p.h, {}));
    // une sauvegarde peut venir d'une ancienne version : on assainit sa forme
    if (!Array.isArray(s.prog) || s.prog.length !== 3) s.prog = [0, 0, 0];
    s.prog = s.prog.map((v) => (isFinite(v) && v > 0 ? v : 0));
    for (const k of ['best', 'bank', 'set']) if (!isFinite(s[k]) || s[k] < 0) s[k] = 0;
    return s;
  };
  const saveTo = (p, s) => store.set('sn2_' + p.h, s);

  /* Les versions précédentes stockaient les records sous 'sn2_<prénom>' :
     on migre vers la clé par empreinte pour ne perdre aucun record. */
  function migrateLegacySave(p, typedName) {
    try {
      const oldKey = 'sn2_' + norm(typedName), newKey = 'sn2_' + p.h;
      if (oldKey !== newKey && localStorage.getItem(oldKey) !== null && localStorage.getItem(newKey) === null) {
        localStorage.setItem(newKey, localStorage.getItem(oldKey));
        localStorage.removeItem(oldKey);
      }
    } catch (e) { /* navigation privée */ }
  }

  /* ---------- missions : 3 à la fois, chaque série finie = multiplicateur +1 ---------- */
  const TYPES = [
    { stat: 'gifts', sum: true, n: (k) => 40 + 40 * k, txt: (n) => `Ramasse ${n} cadeaux` },
    { stat: 'dist', n: (k) => 400 + 250 * k, txt: (n) => `Descends ${fmt(n)} m d'un coup` },
    { stat: 'jumps', sum: true, n: (k) => 2 + 2 * k, txt: (n) => `Prends ${n} tremplins` },
    { stat: 'pows', sum: true, n: (k) => 2 + k, txt: (n) => `Attrape ${n} bonus` },
    { stat: 'score', n: (k) => 2500 * (k + 1) * (k + 1), txt: (n) => `Marque ${fmt(n)} points` },
  ];
  const missionsOf = (set) => [0, 1, 2].map((i) => {
    const t = TYPES[(set * 3 + i) % TYPES.length], n = t.n(set);
    return { t, n, txt: t.txt(n) };
  });

  let player = null, save = null, counted = null, toldDone = [], reviveCost = 50;

  /* ---------- joueurs ---------- */
  const findPlayer = (name) => {
    const h = nameHash(norm(name));
    return PLAYERS.find((p) => p.h === h) || null;
  };
  PLAYERS.forEach((p) => {
    p.back = Sprites.skier(p.look, 'back');
    p.front = Sprites.skier(p.look, 'front');
    p.portrait = p.front;
    const img = new Image();
    img.onload = () => { p.portrait = Sprites.portrait(img); if (player === p) showPlayer(); };
    img.src = 'avatars/' + p.photo;
  });
  function paint(canvas, spr) {
    canvas.width = spr.width; canvas.height = spr.height;
    canvas.getContext('2d').drawImage(spr, 0, 0);
  }
  /* Variantes visuelles par joueur (cadeaux, monture) — voir players.js */
  const giftSet = () => (player && player.giftSprite && Sprites[player.giftSprite]) || Sprites.gifts;
  const motCadeaux = () => (player && player.giftSprite ? 'croquettes' : 'cadeaux');
  function paintPlayerIcons() {
    document.querySelectorAll('canvas[data-spr="gift"]').forEach((c) => paint(c, giftSet()[0]));
    const fxT = $('fx-traineau').querySelector('canvas');
    if (fxT) paint(fxT, player && player.monture && Sprites[player.monture] ? Sprites[player.monture][0] : Sprites.traineau);
    const lg = $('lbl-gifts'), lb = $('lbl-bank');
    if (lg) lg.textContent = cap(motCadeaux());
    if (lb) lb.textContent = cap(motCadeaux()) + ' en réserve';
  }
  document.querySelectorAll('canvas[data-spr]').forEach((c) => { const k = c.dataset.spr; paint(c, k === 'gift' ? Sprites.gifts[0] : Sprites[k]); });

  /* ---------- jeu ---------- */
  const game = new SkiGame($('game'), {
    onHud: hud,
    onCount(n) {
      $('count').textContent = n || '';
      $('count').hidden = !n;
      if (n) $('ov-pause').hidden = true;
      Sound.tick(!n);
      Sound.music(true);
    },
    onPause() { missions($('pause-missions')); $('ov-pause').hidden = false; Sound.music(false); },
    onPower(k) {
      const monture = player && player.monture && Sprites[player.monture];
      const txt = { aimant: 'Aimant à ' + motCadeaux(), double: 'Score doublé', bouclier: 'Boule à neige : un choc paré', voilier: 'Voilier : fonce dans le tas !' }[k]
        || (monture ? 'Renne : en selle !' : 'Traîneau du Père Noël');
      toast(txt, k === 'traineau' && monture ? monture[0] : k);
    },
    onEvent(k) { if (k === 'stumble') toast('Le yéti est sur tes talons !', 'yeti'); if (k === 'shield') toast('Boule à neige brisée', 'bouclier'); if (k === 'ivre') toast('Vin chaud : ça tangue !', 'ivre'); if (k === 'noBar') toast('Moins de 18 ans : on contourne le bar !', 'mug'); },
    onLevel(lv) { toast(lv.name + ' : ça se raidit !', disc(game.level)); },
    onCrash() { Sound.music(false); },
    onOver: over,
  });
  window.skiGame = game;

  /* ---------- HUD ---------- */
  const shown = {};
  function put(id, v) { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } }
  function hud(g) {
    put('hud-score', String(Math.floor(g.score)).padStart(6, '0'));
    put('hud-gifts', String(g.gifts));
    put('hud-dist', Math.floor(g.dist) + ' m');
    if (shown.level !== g.level) { shown.level = g.level; paint($('hud-piste'), disc(g.level)); }
    put('hud-mult', 'x' + (g.mult || 1) * (g.fx.double > 0 ? 2 : 1));
    for (const k in g.fx) {
      const el = $('fx-' + k), on = g.fx[k] > 0;
      if (shown[k] !== on) { shown[k] = on; el.hidden = !on; }
      if (on) el.lastElementChild.style.transform = `scaleX(${(g.fx[k] / SkiGame.DUR[k]).toFixed(3)})`;
    }
    if (g.dist > 40 && !$('hint').hidden) $('hint').hidden = true;
    if (player && counted) missionsOf(save.set).forEach((m, i) => {
      if (!toldDone[i] && progress(m, i, g.stats) >= m.n) { toldDone[i] = true; Sound.win(); toast('Mission réussie : ' + m.txt.replace(/cadeaux/g, motCadeaux()), 'star'); }
    });
  }
  function progress(m, i, stats) {
    const now = stats && isFinite(stats[m.t.stat]) ? stats[m.t.stat] : 0;
    const before = counted && isFinite(counted[m.t.stat]) ? counted[m.t.stat] : 0;
    const done = Array.isArray(save.prog) && isFinite(save.prog[i]) ? save.prog[i] : 0;
    return m.t.sum ? done + (stats ? now - before : 0) : Math.max(done, now);
  }
  const disc = (n) => Sprites.discs[Math.min(n, Sprites.discs.length - 1)];
  let toastT = 0;
  function toast(text, icon) {
    paint($('toast-ico'), typeof icon === 'string' ? Sprites[icon] : icon);
    $('toast-txt').textContent = text;
    const t = $('toast'); t.hidden = false; t.classList.remove('in'); void t.offsetWidth; t.classList.add('in');
    clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 1900);
  }
  function missions(box, stats) {
    box.textContent = '';
    missionsOf(save.set).forEach((m, i) => {
      const v = Math.min(m.n, Math.floor(progress(m, i, stats || (game.state === 'home' || !counted ? null : game.stats)))), li = document.createElement('li');
      const a = document.createElement('span'), b = document.createElement('b');
      a.textContent = m.txt.replace(/cadeaux/g, motCadeaux()); b.textContent = v >= m.n ? 'OK' : `${fmt(v)}/${fmt(m.n)}`;
      li.className = v >= m.n ? 'done' : ''; li.append(a, b); box.append(li);
    });
  }

  /* ---------- parties ---------- */
  function play() {
    if (!player) return;
    Sound.ensure(); Sound.click(); Sound.music(true);
    save = saveOf(player);
    counted = { gifts: 0, jumps: 0, pows: 0 }; toldDone = missionsOf(save.set).map((m, i) => save.prog[i] >= m.n);
    reviveCost = 50;
    game.setPlayer(player); game.mult = save.set + 1;
    $('home').hidden = true; $('ov-over').hidden = true; $('ov-pause').hidden = true; $('toast').hidden = true; $('hud').hidden = false;
    paint($('hud-face'), player.portrait);
    paintPlayerIcons();
    $('hint').hidden = false;
    Sound.tempo = 1;
    game.start();
  }
  /* enregistre la partie : cumul des missions et des cadeaux, sans
     recompter ce qui l'a déjà été avant un « Continuer » */
  function commit(score, stats) {
    const ms = missionsOf(save.set), isRecord = score > save.best;
    ms.forEach((m, i) => { save.prog[i] = Math.floor(progress(m, i, stats)); });
    save.bank += stats.gifts - counted.gifts;
    counted = { gifts: stats.gifts, jumps: stats.jumps, pows: stats.pows };
    save.best = Math.max(save.best, score);
    const done = ms.every((m, i) => save.prog[i] >= m.n);
    return { isRecord, done, store() {
      if (done) { save.set++; save.prog = [0, 0, 0]; toldDone = [false, false, false]; }
      saveTo(player, save); store.set('sn_last', player.name);
    } };
  }
  function over(r) {
    // quoi qu'il arrive (sauvegarde illisible, erreur isolée), l'écran de fin
    // doit s'afficher avec ses compteurs : on isole la partie "comptable".
    let isRecord = false, done = false;
    try {
      const res = commit(r.score, r.stats);
      isRecord = res.isRecord; done = res.done;
      missions($('over-missions'), r.stats);
      res.store();
    } catch (e) { if (window.showErr) showErr('fin de partie : ' + (e && e.message)); }
    if (done) Sound.win();

    paint($('over-face'), player.portrait);
    $('over-title').textContent = r.caught ? 'Le yéti t\'a eu\u00a0!' : 'Belle gamelle\u00a0!';
    $('over-record').hidden = !isRecord;
    $('over-level').hidden = !done; $('over-level').textContent = `Missions finies : multiplicateur x${save.set + 1}`;
    $('over-score').textContent = fmt(r.score);
    $('over-dist').textContent = fmt(r.dist) + ' m';
    const n = SkiGame.levelNo(r.dist);
    paint($('over-piste'), disc(n)); $('over-level-name').textContent = SkiGame.levelAt(n).name;
    $('over-gifts').textContent = fmt(r.gifts);
    $('over-best').textContent = fmt(save.best);
    $('btn-revive').hidden = done || save.bank < reviveCost;
    $('revive-cost').textContent = reviveCost;
    $('over-bank').textContent = fmt(save.bank);
    $('ov-over').hidden = false;
    shown.over = performance.now();
  }
  function revive() {
    if (save.bank < reviveCost) return;
    save.bank -= reviveCost; reviveCost *= 2; saveTo(player, save);
    $('ov-over').hidden = true;
    game.revive();
  }
  function quit() { const r = commit(Math.floor(game.score), game.stats); r.store(); goHome(); }
  function goHome() {
    Sound.music(false);
    game.home();
    ['ov-over', 'ov-pause', 'hud', 'toast', 'count'].forEach((id) => { $(id).hidden = true; });
    $('home').hidden = false;
    if (player) { save = saveOf(player); counted = null; showPlayer(); }
  }

  /* ---------- accueil ---------- */
  function showPlayer() {
    paint($('home-face'), player.portrait);
    paintPlayerIcons();
    $('home-name').textContent = 'Salut ' + player.name + '\u00a0!';
    $('home-best').textContent = save.best ? 'Record ' + fmt(save.best) : 'Première descente';
    $('home-mult').textContent = 'x' + (save.set + 1);
    missions($('home-missions'));
  }
  function identify() {
    const name = $('inp-name').value.trim(), p = findPlayer(name);
    player = p;
    $('home-card').hidden = !p; $('home-help').hidden = !!p;
    $('btn-play').disabled = !p;
    const wrong = !p && name.length > 1;
    $('home-help').textContent = wrong ? 'Ce prénom n\'est pas reconnu. Vérifie l\'orthographe.' : 'Écris ton prénom pour retrouver ton skieur.';
    $('home-help').classList.toggle('bad', wrong);
    if (p) {
      p.name = cap(name);          // affichage : texte saisi, aucune donnée stockée
      migrateLegacySave(p, name); // récupère les records des versions précédentes
      save = saveOf(p); counted = null; showPlayer();
    }
  }
  $('inp-name').addEventListener('input', identify);
  $('home-form').addEventListener('submit', (e) => { e.preventDefault(); $('inp-name').blur(); play(); });

  /* ---------- boutons ---------- */
  const click = (id, fn) => $(id).addEventListener('click', () => { Sound.ensure(); Sound.click(); fn(); });
  click('btn-pause', () => game.pause());
  click('pause-resume', () => game.resume());
  click('pause-home', quit);
  click('btn-again', play);
  click('btn-revive', revive);
  click('over-home', goHome);
  function mute(m) {
    Sound.setMuted(m); store.set('sn2_mute', m);
    document.querySelectorAll('.mute').forEach((b) => { b.textContent = m ? 'Son coupé' : 'Son activé'; b.setAttribute('aria-pressed', String(!m)); });
  }
  document.querySelectorAll('.mute').forEach((b) => b.addEventListener('click', () => { mute(!Sound.muted); Sound.ensure(); Sound.click(); }));
  mute(!!store.get('sn2_mute', false));

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target.tagName === 'BUTTON' || e.target.tagName === 'INPUT') return;
    if (!$('ov-over').hidden && performance.now() - shown.over > 400) { e.preventDefault(); play(); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) game.pause(); });

  /* ---------- filet de sécurité : toute erreur JS devient visible à l'écran ----------
     (sur iOS la console est inaccessible : sans cela un bug reste silencieux) */
  function showErr(msg) {
    const b = $('errbar');
    if (!b) return;
    b.hidden = false;
    b.textContent = String(msg && msg.message || msg).slice(0, 300);
  }
  window.showErr = showErr;
  window.addEventListener('error', (e) => showErr((e.message || 'erreur JS') + (e.lineno ? ' — ligne ' + e.lineno : '')));
  window.addEventListener('unhandledrejection', (e) => showErr('promesse rejetée : ' + (e.reason && e.reason.message || e.reason)));

  /* le dernier joueur est déjà rempli (l'ancienne version stockait du texte brut) */
  let last = store.get('sn_last', null);
  if (last === null) { try { last = localStorage.getItem('sn_last'); } catch (e) { last = null; } }
  if (last) $('inp-name').value = last;
  identify();
})();
