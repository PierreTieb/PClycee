/* ===== Les Réactions Acide-Base : interface ===== */
(function () {
  'use strict';
  const C = window.Chem;
  const $ = (s, r = document) => r.querySelector(s);

  /* ---------- Formatage des nombres (à la française) ---------- */
  const SUPD = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻', ',': '‚' };
  const dec = (v, d) => v.toFixed(d).replace('.', ',').replace(/^-/, '−');
  function sci(v, s = 2, html = true) {
    if (v === null || v === undefined || Number.isNaN(v)) return '—';
    if (!Number.isFinite(v)) return v > 0 ? '+∞' : '−∞';
    if (v === 0) return '0';
    let e = Math.floor(Math.log10(Math.abs(v)));
    let m = +(v / Math.pow(10, e)).toFixed(s - 1);
    if (Math.abs(m) >= 10) { m /= 10; e++; }
    if (e >= -2 && e <= 2) return dec(v, Math.max(0, s - 1 - e));
    const ms = dec(m, s - 1);
    return html ? ms + ' × 10<sup>' + (e < 0 ? '−' : '') + Math.abs(e) + '</sup>'
                : ms + '×10' + String(e).split('').map(c => SUPD[c]).join('');
  }
  const pw = (p) => { // 10^p affiché proprement (exposant à 2 décimales max)
    let t = (Math.round(p * 100) / 100).toString().replace('.', ',').replace('-', '−');
    return '10<sup>' + t + '</sup>';
  };
  const fr = (a, b) => '<span class="fr"><span>' + a + '</span><span>' + b + '</span></span>';
  const mL = v => dec(v, 0) + ' mL';

  /* ---------- État ---------- */
  const S = { mode: 'acid-water', acid: 'ch3cooh', base: 'nh4', c1: 1e-2, V1: 100, c2: 1e-2, V2: 100, p1: 0, p2: 0, ind: 1, tabUnit: 'mol', qx: 0, distCouple: 0 };
  let R = null;   // résultat du calcul courant

  /* ---------- Réglages ---------- */
  function fillSelects() {
    const L = C.LISTS[S.mode];
    if (L.acids) {
      if (!L.acids.includes(S.acid)) S.acid = L.acids.includes('ch3cooh') ? 'ch3cooh' : L.acids[0];
      $('#acid').innerHTML = L.acids.map(id => '<option value="' + id + '">' + optLabel(id, 'acid') + '</option>').join('');
      $('#acid').value = S.acid;
    }
    if (L.bases) {
      let bases = L.bases.filter(id => !(S.mode === 'acid-base' && id === S.acid));
      if (!bases.includes(S.base)) S.base = bases.includes('nh4') ? 'nh4' : bases[0];
      $('#base').innerHTML = bases.map(id => '<option value="' + id + '">' + optLabel(id, 'base') + '</option>').join('');
      $('#base').value = S.base;
    }
  }
  function optLabel(id, form) {
    const c = C.COUPLES[id], sp = c[form];
    const pk = c.approx ? 'acide fort' : (id === 'h3o' ? 'acide fort' : id === 'ho' ? 'base forte' : 'pKa = ' + dec(c.pKa, 2).replace(/0$/, ''));
    return sp.sol + ' — ' + pk;
  }
  function syncControls() {
    document.querySelectorAll('#mode button').forEach(b => b.classList.toggle('on', b.dataset.mode === S.mode));
    $('#sol1').hidden = S.mode === 'base-water';
    $('#sol2').hidden = S.mode === 'acid-water';
    $('#c1').value = C.C_LIST.indexOf(S.c1); $('#c2').value = C.C_LIST.indexOf(S.c2);
    $('#V1').value = S.V1; $('#V2').value = S.V2;
    fillSelects();
  }
  function prodRows() {
    const rows = [];
    const add = (sp, k) => {
      if (sp.solvent) return;
      const i = C.N_LIST.indexOf(S[k]);
      rows.push('<div class="sl"><span>n(' + sp.html + ')</span><input type="range" data-p="' + k + '" min="0" max="' + (C.N_LIST.length - 1) + '" step="1" value="' + (i < 0 ? 0 : i) + '"><output>' + (S[k] ? sci(S[k]) + ' mol' : '0') + '</output></div>');
    };
    add(R.P1.sp, 'p1'); add(R.P2.sp, 'p2');
    $('#prodRows').innerHTML = rows.length ? rows.join('') : '<p class="prod__hint">Les deux produits sont de l\'eau : rien à ajouter.</p>';
    $('#prodRows').querySelectorAll('input').forEach(inp => inp.addEventListener('input', () => {
      S[inp.dataset.p] = C.N_LIST[+inp.value]; update(false);
    }));
  }

  function bindControls() {
    document.querySelectorAll('#mode button').forEach(b => b.addEventListener('click', () => {
      S.mode = b.dataset.mode; S.p1 = 0; S.p2 = 0; syncControls(); update(true);
    }));
    $('#acid').addEventListener('change', e => { S.acid = e.target.value; S.p1 = S.p2 = 0; fillSelects(); update(true); });
    $('#base').addEventListener('change', e => { S.base = e.target.value; S.p1 = S.p2 = 0; update(true); });
    ['c1', 'c2'].forEach(k => $('#' + k).addEventListener('input', e => { S[k] = C.C_LIST[+e.target.value]; update(false); }));
    ['V1', 'V2'].forEach(k => $('#' + k).addEventListener('input', e => { S[k] = +e.target.value; update(false); }));
    $('#random').addEventListener('click', () => { randomize(); });
    $('#lockBtn').addEventListener('click', lockSituation);
    $('#guideBtn').addEventListener('click', startGuided);
    $('#openAll').addEventListener('click', () => PANELS.forEach(p => setOpen(p, true)));
    $('#closeAll').addEventListener('click', () => PANELS.forEach(p => setOpen(p, false)));
  }
  const pick = a => a[Math.floor(Math.random() * a.length)];
  function randomize() {
    S.mode = pick(['acid-water', 'base-water', 'acid-base', 'acid-base']);
    const L = C.LISTS[S.mode];
    if (L.acids) S.acid = pick(L.acids);
    if (L.bases) S.base = pick(L.bases.filter(b => !(S.mode === 'acid-base' && b === S.acid)));
    S.c1 = pick(C.C_LIST.slice(3, 11)); S.c2 = pick(C.C_LIST.slice(3, 11));
    S.V1 = pick([20, 50, 100]); S.V2 = pick([10, 20, 50, 100]);
    S.p1 = S.p2 = 0;
    syncControls(); update(true);
  }

  /* ---------- Mise à jour générale ---------- */
  function update(structural) {
    R = C.compute(S);
    $('#c1o').textContent = sci(S.c1, 1, false) + ' mol/L';
    $('#c2o').textContent = sci(S.c2, 1, false) + ' mol/L';
    $('#V1o').textContent = mL(S.V1); $('#V2o').textContent = mL(S.V2);
    $('#n1').innerHTML = 'n<sub>A</sub> = c<sub>A</sub> × V<sub>A</sub> = ' + sci(R.nA) + ' mol';
    $('#n2').innerHTML = 'n<sub>B</sub> = c<sub>B</sub> × V<sub>B</sub> = ' + sci(R.nB) + ' mol';
    if (structural) prodRows();
    else $('#prodRows').querySelectorAll('input').forEach(inp => { inp.nextElementSibling.innerHTML = S[inp.dataset.p] ? sci(S[inp.dataset.p]) + ' mol' : '0'; });
    renderSummary();
    PANELS.forEach(p => { if (p.open) p.render(p.body, structural); });
  }

  /* ---------- Outils d'affichage communs ---------- */
  const arrow = () => (G.on && !G.checked) ? '=' : R.logK > 4 ? '→' : '⇆';
  function eqHTML(withStates) {
    const s = (sp) => sp.html + (withStates ? '<sub>' + (sp.solvent ? '(ℓ)' : '(aq)') + '</sub>' : '');
    return s(R.R1.sp) + ' + ' + s(R.R2.sp) + ' &nbsp;' + arrow() + '&nbsp; ' + s(R.P1.sp) + ' + ' + s(R.P2.sp);
  }
  function verdictK() {
    if (R.logK > 4) return { cls: 'tot', txt: 'Réaction quasi totale', short: 'quasi totale' };
    if (R.logK < -4) return { cls: 'nul', txt: 'Équilibre très peu avancé', short: 'très peu avancé' };
    return { cls: 'eq', txt: 'Équilibre : réaction partielle', short: 'équilibre' };
  }
  const isStrongPkA = (cid) => cid === 'h3o' || cid === 'ho' || cid === 'hcl';
  function pkaTxt(cid) {
    const c = C.COUPLES[cid];
    return c.approx ? '≈ ' + dec(c.pKa, 0) + ' (indicatif)' : dec(c.pKa, 2).replace(/0$/, '').replace(/,$/, '');
  }
  function colorOf(key) {
    if (key === 'H3O') return '#EE8A2B';
    if (key === 'HO') return '#7B4FD0';
    if (key === 'Na') return '#B5BEC8';
    if (key === 'Cl') return '#5C6875';
    const [f, cid] = key.split(':');
    const first = cid === R.ca;
    if (f === 'a') return first ? '#D9463B' : '#D84C8A';
    return first ? '#2F6FD6' : '#12A193';
  }
  function speciesOrder() {
    const keys = [R.R1, R.R2, R.P1, R.P2].filter(s => !s.sp.solvent).map(s => s.key);
    ['H3O', 'HO', 'Na', 'Cl'].forEach(k => keys.push(k));
    return [...new Set(keys)];
  }

  function renderSummary() {
    renderDock();
    if (G.on) return renderData();
    const v = verdictK();
    $('#summary').innerHTML = '<h2>La réaction étudiée</h2><div class="eqn">' + eqHTML(false) + '</div>' +
      '<div class="kv"><div><b>' + sci(R.K, 2) + '</b><span>constante K</span></div>' +
      '<div><b>' + (R.tau === null ? '—' : dec(R.tau * 100, R.tau * 100 < 10 || (R.tau > .995 && R.tau < 1) ? 1 : 0) + ' %') + '</b><span>taux τ</span></div>' +
      '<div><b>' + dec(R.pH, 2) + '</b><span>pH final</span></div></div>' +
      '<span class="chip chip--' + v.cls + '">' + v.txt + '</span>';
  }

  /* ---------- Téléphone : barre du bas et panneaux coulissants ---------- */
  function renderDock() {
    const b = document.body;
    if (G.on && !G.edit) b.classList.remove('sheet-setup'); else b.classList.remove('sheet-data');
    dockLabel();
    $('#dockInfo').innerHTML = G.on
      ? '<b>Mode guidé</b> · situation n° ' + G.n + (G.edit ? ' · <b>modification</b>' : '')
      : '<span class="dock__eq">' + eqHTML(false) + '</span><span class="dock__kv">pH = ' + dec(R.pH, 2) + ' · K = ' + sci(R.K, 2) + '</span>';
  }
  function dockLabel() {
    const b = document.body;
    $('#dockBtn').textContent = (b.classList.contains('sheet-setup') || b.classList.contains('sheet-data')) ? 'Fermer' : (G.on && !G.edit ? 'Données' : 'Réglages');
  }
  function bindDock() {
    const b = document.body;
    const close = () => { b.classList.remove('sheet-setup', 'sheet-data'); dockLabel(); };
    $('#dockBtn').addEventListener('click', () => {
      const cls = G.on && !G.edit ? 'sheet-data' : 'sheet-setup', open = !b.classList.contains(cls);
      close(); if (open) b.classList.add(cls); dockLabel();
    });
    $('#sheetBg').addEventListener('click', close);
    document.querySelectorAll('.sheet__close').forEach(x => x.addEventListener('click', close));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  }

  /* ================== LES FENÊTRES ================== */
  const ICON = {
    beaker: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 3h12M7 3v15a3 3 0 0 0 3 3h4a3 3 0 0 0 3-3V3"/><path d="M7 12h10" stroke-dasharray="2 2"/><circle cx="10" cy="16" r="1.2" fill="currentColor"/><circle cx="14" cy="14.5" r="1.2" fill="currentColor"/></svg>',
    eq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 9h16l-3-3M21 15H5l3 3"/></svg>',
    table: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 4v16"/></svg>',
    q: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 20h18M4 18C9 17 11 7 20 5"/><path d="M3 11h18" stroke-dasharray="2 2"/></svg>',
    tau: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4-5"/></svg>',
    ph: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="7" y="2" width="10" height="13" rx="2"/><path d="M12 15v6"/><path d="M9.5 6h5M9.5 9h5"/></svg>',
    scale: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v18M8 6h8M8 12h8M8 18h8"/></svg>',
    pred: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12h20"/><path d="M12 8v8"/><path d="M19 9l3 3-3 3"/></svg>',
    dist: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 5c6 0 7 14 18 14M3 19c6 0 7-14 18-14"/></svg>',
    cond: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M13 2L5 13h6l-1 9 8-11h-6z"/></svg>',
    ind: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/></svg>',
    quiz: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/></svg>'
  };
  const PLUS = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M8 2v12M2 8h12"/></svg>';
  const retenir = (html) => '<div class="retenir"><b>À retenir.</b> ' + html + '</div>';

  /* ---------- 1. Le bécher ---------- */
  const Beaker = {
    parts: [], raf: 0, queue: [], timer: 0, scale: 1, svg: null, layer: null,
    geom() { const V = R.V * 1000, top = 268 - 226 * Math.min(1, V / 200); return { x0: 66, x1: 254, top, bottom: 264 }; },
    countsFor(amounts) { const out = {}; for (const k in amounts) out[k] = Math.round(amounts[k] / this.scale); return out; },
    computeScale() {
      let mx = 0; for (const src of [R.amounts, R.initial]) for (const k in src) mx = Math.max(mx, src[k]);
      this.scale = mx / 34 || 1;
    },
    spawn(key) {
      const g = this.geom();
      const p = { key, x: g.x0 + 10 + Math.random() * (g.x1 - g.x0 - 20), y: g.top + 10 + Math.random() * Math.max(4, g.bottom - g.top - 20),
                  vx: (Math.random() - .5) * .6, vy: (Math.random() - .5) * .6, el: null };
      p.el = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      this.layer.appendChild(p.el); this.paint(p); this.parts.push(p); return p;
    },
    paint(p) {
      const sp = C.species(p.key), col = colorOf(p.key);
      const sign = sp.z > 0 ? '+' : sp.z < 0 ? '−' : '';
      p.el.innerHTML = '<circle r="8" fill="' + col + '" stroke="rgba(0,0,0,.28)" stroke-width="1.2"/>' +
        (sign ? '<text y="4" text-anchor="middle" font-size="12" fill="#fff">' + sign + '</text>' : '');
    },
    current() { const c = {}; this.parts.forEach(p => c[p.key] = (c[p.key] || 0) + 1); return c; },
    plan(target) { // liste d'opérations pour passer des particules actuelles à la cible
      const cur = this.current(), ops = [];
      const sur = k => Math.max(0, (cur[k] || 0) - (target[k] || 0));
      const def = k => Math.max(0, (target[k] || 0) - (cur[k] || 0));
      const pairs = [[R.R1.key, R.P1.key], [R.R2.key, R.P2.key], [R.P1.key, R.R1.key], [R.P2.key, R.R2.key]];
      const lists = pairs.map(([s, d]) => { const n = Math.min(sur(s), def(d)); cur[s] = (cur[s] || 0) - n; cur[d] = (cur[d] || 0) + n; return Array.from({ length: n }, () => ({ t: 'conv', s, d })); });
      // on alterne les conversions des deux couples (transfert de H+)
      const longest = Math.max(0, ...lists.map(l => l.length));
      for (let i = 0; i < longest; i++) lists.forEach(l => { if (l[i]) ops.push(l[i]); });
      const keys = new Set([...Object.keys(cur), ...Object.keys(target)]);
      keys.forEach(k => { for (let i = 0; i < sur(k); i++) ops.push({ t: 'del', s: k }); for (let i = 0; i < def(k); i++) ops.push({ t: 'add', d: k }); });
      return ops;
    },
    apply(op) {
      if (op.t === 'add') { this.spawn(op.d); return; }
      const cands = this.parts.filter(p => p.key === op.s);
      if (!cands.length) { if (op.t === 'conv') this.spawn(op.d); return; }
      const p = cands[Math.floor(Math.random() * cands.length)];
      if (op.t === 'del') { p.el.remove(); this.parts.splice(this.parts.indexOf(p), 1); return; }
      p.key = op.d; this.paint(p);
      try { p.el.firstChild.animate([{ r: '13px' }, { r: '8px' }], { duration: 350 }); } catch (e) { /* animation facultative */ }
    },
    sync(target, animate) {
      clearInterval(this.timer); this.queue = this.plan(target);
      if (!animate) { this.queue.forEach(op => this.apply(op)); this.queue = []; return; }
      const per = Math.max(1, Math.ceil(this.queue.length / 45));
      this.timer = setInterval(() => {
        for (let i = 0; i < per && this.queue.length; i++) this.apply(this.queue.shift());
        if (!this.queue.length) { clearInterval(this.timer); setStatus('Équilibre atteint : la composition ne change plus.'); }
      }, 55);
    },
    run() {
      clearInterval(this.timer);
      this.sync(this.countsFor(R.initial), false);
      setStatus('État initial : les réactifs viennent d\'être mélangés…');
      setTimeout(() => { setStatus('La réaction se produit…'); this.sync(this.countsFor(R.amounts), true); }, 900);
    },
    loop() {
      const g = this.geom();
      this.parts.forEach(p => {
        p.vx += (Math.random() - .5) * .12; p.vy += (Math.random() - .5) * .12;
        p.vx = Math.max(-.7, Math.min(.7, p.vx)); p.vy = Math.max(-.7, Math.min(.7, p.vy));
        p.x += p.vx; p.y += p.vy;
        if (p.x < g.x0 + 9) { p.x = g.x0 + 9; p.vx = Math.abs(p.vx); }
        if (p.x > g.x1 - 9) { p.x = g.x1 - 9; p.vx = -Math.abs(p.vx); }
        if (p.y < g.top + 9) { p.y = g.top + 9; p.vy = Math.abs(p.vy); }
        if (p.y > g.bottom - 9) { p.y = g.bottom - 9; p.vy = -Math.abs(p.vy); }
        p.el.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ',' + p.y.toFixed(1) + ')');
      });
      this.raf = requestAnimationFrame(() => this.loop());
    },
    stop() { cancelAnimationFrame(this.raf); clearInterval(this.timer); this.raf = 0; }
  };
  let statusEl = null;
  const setStatus = (t) => { if (statusEl) statusEl.textContent = t; };

  function liquidColor() {
    if (S.ind >= 0) { const c = C.indicatorColor(C.INDICATORS[S.ind], R.pH); return 'rgba(' + c.join(',') + ',.42)'; }
    return 'rgba(120,180,230,.28)';
  }
  function renderBeaker(body, structural) {
    if (!body.dataset.built) {
      body.dataset.built = '1';
      body.innerHTML =
        '<div class="beaker-wrap"><svg class="beaker" viewBox="0 0 320 290" aria-label="Bécher et espèces chimiques">' +
        '<path id="bk-liq" d=""/>' +
        '<g id="bk-parts"></g>' +
        '<path d="M58 14 L62 22 L62 258 Q62 272 76 272 L244 272 Q258 272 258 258 L258 22 L262 14" fill="none" stroke="#7C8894" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>' +
        [50, 100, 150, 200].map(v => { const y = 268 - 226 * v / 200; return '<path d="M258 ' + y + 'h-14" stroke="#7C8894" stroke-width="2"/><text x="238" y="' + (y + 4) + '" font-size="10" fill="#7C8894" text-anchor="end">' + v + ' mL</text>'; }).join('') +
        '</svg><div><div class="legend" id="bk-leg"></div><p class="note" id="bk-scale"></p></div></div>' +
        '<div class="row"><button type="button" class="btn btn--accent" id="bk-run">▶ Lancer la réaction</button><span class="note" id="bk-status"></span></div>' +
        retenir('L\'eau (solvant) n\'est pas dessinée. Les ions <b>spectateurs</b> (Na<sup>+</sup>, Cl<sup>−</sup>) ne réagissent pas mais ils sont bien présents et conduisent le courant. Pour un acide faible, peu de particules d\'acide se transforment : c\'est un <b>équilibre</b>.');
      Beaker.svg = $('.beaker', body); Beaker.layer = $('#bk-parts', body); Beaker.parts = [];
      statusEl = $('#bk-status', body);
      $('#bk-run', body).addEventListener('click', () => Beaker.run());
    }
    const g = Beaker.geom();
    $('#bk-liq', body).setAttribute('d', 'M64 ' + g.top + ' L256 ' + g.top + ' L256 258 Q256 270 244 270 L76 270 Q64 270 64 258 Z');
    $('#bk-liq', body).setAttribute('fill', liquidColor());
    Beaker.computeScale();
    const target = Beaker.countsFor(R.amounts);
    if (structural) { Beaker.parts.forEach(p => p.el.remove()); Beaker.parts = []; }
    Beaker.sync(target, false);
    setStatus('');
    $('#bk-scale', body).innerHTML = 'Une particule représente ≈ ' + sci(Beaker.scale) + ' mol. Volume total : ' + mL(R.V * 1000) + '.' + (S.ind >= 0 ? ' Couleur de la solution : ' + C.INDICATORS[S.ind].name + ' (fenêtre « Indicateur coloré »).' : '');
    $('#bk-leg', body).innerHTML = speciesOrder().filter(k => R.amounts[k] || R.initial[k]).map(k => {
      const sp = C.species(k), n = R.amounts[k] || 0, cnt = Math.round(n / Beaker.scale);
      return '<div class="it" title="' + (sp.name || '') + '"><span class="dot" style="background:' + colorOf(k) + '"></span><span>' + sp.html + '</span><span class="n">' + sci(n) + ' mol' + (n > 0 && cnt === 0 ? ' · traces' : '') + '</span></div>';
    }).join('');
    if (!Beaker.raf) Beaker.loop();
  }

  /* ---------- 2. Équation et constante K ---------- */
  function renderEq(body) {
    if (inst('eq')) return renderEqInst(body);
    const a = R.ca, b = R.cb, pa = C.COUPLES[a].pKa, pb = C.COUPLES[b].pKa, v = verdictK();
    let spec = '';
    if (S.mode === 'acid-water') spec = a === 'hcl' ? 'HCl est un <b>acide fort</b> : son pK<sub>A</sub> est négatif (la valeur −6 est indicative). Sa réaction avec l\'eau est totale.' : 'Pour la réaction d\'un acide avec l\'eau, K est la <b>constante d\'acidité K<sub>A</sub></b> du couple ' + C.COUPLES[a].label + ' : K = K<sub>A</sub> = ' + pw(-pa) + '.';
    else if (S.mode === 'base-water') spec = 'Pour la réaction d\'une base avec l\'eau : K = ' + fr('K<sub>e</sub>', 'K<sub>A</sub>') + ' = ' + pw(pb - 14) + ' (couple ' + C.COUPLES[b].label + ').';
    else if (a === 'h3o' && b === 'ho') spec = 'Acide fort + base forte : K = ' + fr('1', 'K<sub>e</sub>') + ' = 10<sup>14</sup>.';
    else if (a === 'h3o') spec = 'Avec les ions oxonium (acide fort) : K = ' + fr('1', 'K<sub>A</sub>') + ' = ' + pw(pb) + '.';
    else if (b === 'ho') spec = 'Avec les ions hydroxyde (base forte) : K = ' + fr('K<sub>A</sub>', 'K<sub>e</sub>') + ' = ' + pw(14 - pa) + '.';
    else spec = 'Entre deux couples : K = ' + fr('K<sub>A1</sub>', 'K<sub>A2</sub>') + ' (couple de l\'acide sur couple de la base).';
    const lk = Math.max(-16, Math.min(16, R.logK)), X = v2 => 20 + (v2 + 16) / 32 * 460;
    body.innerHTML =
      '<div class="eqline">' + eqHTML(true) + '</div>' +
      '<p>Acide qui réagit : ' + R.R1.sp.html + ' (couple ' + C.COUPLES[a].label + ', pK<sub>A1</sub> = ' + pkaTxt(a) + ')<br>' +
      'Base qui réagit : ' + R.R2.sp.html + ' (couple ' + C.COUPLES[b].label + ', pK<sub>A2</sub> = ' + pkaTxt(b) + ')</p>' +
      '<div class="formula">K = 10<sup>pK<sub>A</sub>(base) − pK<sub>A</sub>(acide)</sup> = 10<sup>' + dec(pb, 2) + ' − (' + dec(pa, 2) + ')</sup> = ' + pw(R.logK) + ' = ' + sci(R.K, 2) + '</div>' +
      '<p class="note">' + spec + '</p>' +
      '<svg viewBox="0 0 500 70" width="100%">' +
      '<rect x="' + X(-16) + '" y="22" width="' + (X(-4) - X(-16)) + '" height="16" fill="#ECEFF2"/>' +
      '<rect x="' + X(-4) + '" y="22" width="' + (X(4) - X(-4)) + '" height="16" fill="#FFF1D6"/>' +
      '<rect x="' + X(4) + '" y="22" width="' + (X(16) - X(4)) + '" height="16" fill="#DFF3E7"/>' +
      [-16, -8, -4, 0, 4, 8, 16].map(t => '<path d="M' + X(t) + ' 38v5" stroke="#7C8894"/><text x="' + X(t) + '" y="55" font-size="10" text-anchor="middle" fill="#5E6A76">10' + (t < 0 ? '⁻' : '') + String(Math.abs(t)).split('').map(c => SUPD[c]).join('') + '</text>').join('') +
      '<text x="' + X(-10) + '" y="16" font-size="10.5" text-anchor="middle" fill="#56626E">très peu avancée</text>' +
      '<text x="' + X(0) + '" y="16" font-size="10.5" text-anchor="middle" fill="#9A6608">équilibre</text>' +
      '<text x="' + X(10) + '" y="16" font-size="10.5" text-anchor="middle" fill="#1E7A47">quasi totale</text>' +
      '<path d="M' + X(lk) + ' 18 l-6 -8 h12 z" fill="#2E3A46" transform="translate(0,4)"/><path d="M' + X(lk) + ' 22v16" stroke="#2E3A46" stroke-width="3"/>' +
      '</svg>' +
      '<div class="verdict verdict--' + v.cls + '">' + v.txt + ' : K = ' + sci(R.K, 2) + (R.logK > 4 ? ' &gt; 10<sup>4</sup>' : R.logK < -4 ? ' &lt; 10<sup>−4</sup>' : ' est compris entre 10<sup>−4</sup> et 10<sup>4</sup>') + '.</div>' +
      retenir('K ne dépend <b>que de la température</b>. K &gt; 10<sup>4</sup> : réaction considérée totale (→) ; 10<sup>−4</sup> &lt; K &lt; 10<sup>4</sup> : équilibre (⇆) ; K &lt; 10<sup>−4</sup> : réaction très limitée (équilibre très peu avancé). Si pK<sub>A</sub>(base) &gt; pK<sub>A</sub>(acide), alors K &gt; 1.');
  }

  /* ---------- 3. Tableau d'avancement ---------- */
  function renderTable(body) {
    if (inst('table')) return renderTableInst(body);
    const conc = S.tabUnit === 'conc', V = R.V, u = conc ? 'mol·L<sup>−1</sup>' : 'mol';
    const cols = [R.R1, R.R2, R.P1, R.P2];
    const limKeys = R.solR.filter(s => s.n0 === R.xmax).map(s => s.key);
    const val = (s, x) => {
      if (s.n0 === null) return '<span class="solv">' + (s.side === 'R' ? 'excès' : 'solvant') + '</span>';
      let n = s.side === 'R' ? s.n0 - x : s.n0 + x;
      if (Math.abs(n) < Math.max(s.n0, Math.abs(x)) * 1e-9) n = 0;
      if (n === 0 && x !== 0) return '≈ 0';
      return sci(conc ? n / V : n, 2);
    };
    const expr = (s) => {
      if (s.n0 === null) return '<span class="solv">' + (s.side === 'R' ? 'excès' : 'solvant') + '</span>';
      const base = s.n0 ? sci(conc ? s.n0 / V : s.n0, 2) : '';
      const xs = conc ? fr('x', 'V') : 'x';
      if (s.side === 'R') return base + ' − ' + xs;
      return base ? base + ' + ' + xs : xs;
    };
    const head = cols.map((s, i) => '<th' + (limKeys.includes(s.key) ? ' class="lim"' : '') + '>' + (i === 2 ? '' : '') + s.sp.html + '</th>').join('');
    const row = (lab, xs, x, cls) => '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + lab + '</td><td>' + xs + '</td>' + cols.map(s => '<td' + (limKeys.includes(s.key) && cls !== 'eqrow' ? ' class="lim"' : '') + '>' + (x === null ? expr(s) : val(s, x)) + '</td>').join('') + '</tr>';
    const limTxt = R.solR.filter(s => limKeys.includes(s.key)).map(s => s.sp.html).join(' et ');
    body.innerHTML =
      '<div class="row" style="justify-content:space-between"><span class="note">Quantités en ' + u + (conc ? ' (V = ' + mL(V * 1000) + ')' : '') + '</span>' +
      '<span class="tabs"><button type="button" data-u="mol" class="' + (!conc ? 'on' : '') + '">Quantités (mol)</button><button type="button" data-u="conc" class="' + (conc ? 'on' : '') + '">Concentrations</button></span></div>' +
      '<table class="tav"><thead><tr><th colspan="2">Équation</th><th colspan="4">' + eqHTML(true) + '</th></tr>' +
      '<tr><th>État</th><th>Avancement</th>' + head + '</tr></thead><tbody>' +
      row('État initial', 'x = 0', 0) +
      row('En cours', 'x', null) +
      row('Final si la réaction était totale', 'x<sub>max</sub> = ' + sci(R.xmax, 2), R.xmax) +
      row('État final (équilibre)', 'x<sub>éq</sub> = ' + (R.xeq > 0 && R.xmax - R.xeq < R.xmax * 1e-9 ? '≈ x<sub>max</sub>' : sci(R.xeq, 2)), R.xeq, 'eqrow') +
      '</tbody></table>' +
      '<p class="note">Réactif limitant : ' + limTxt + ' (case jaune) — x<sub>max</sub> = ' + sci(R.xmax, 2) + ' mol. ' +
      'x<sub>éq</sub> est la valeur de x pour laquelle Q<sub>r</sub> = K (voir la fenêtre « Quotient de réaction »).' +
      (R.xeq < 0 ? ' Ici x<sub>éq</sub> &lt; 0 : la réaction a lieu dans le <b>sens indirect</b>.' : '') + '</p>' +
      retenir('x<sub>max</sub> : avancement si la réaction était totale (réactif limitant épuisé). x<sub>éq</sub> : avancement réellement atteint. Si x<sub>éq</sub> &lt; x<sub>max</sub>, réactifs et produits coexistent : c\'est un <b>équilibre</b>.');
    body.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => { S.tabUnit = b.dataset.u; renderTable(body); }));
  }

  /* ---------- 4. Quotient de réaction ---------- */
  function qrFormula() {
    const num = R.solP.map(s => '[' + s.sp.html + ']').join(' × ') || '1';
    const den = R.solR.map(s => '[' + s.sp.html + ']').join(' × ');
    const nc = R.solP.length - R.solR.length; // puissance de c°
    let d2 = den, n2 = num;
    if (nc > 0) d2 += ' × ' + (nc === 1 ? 'c°' : 'c°<sup>' + nc + '</sup>');
    if (nc < 0) n2 += ' × ' + (nc === -1 ? 'c°' : 'c°<sup>' + (-nc) + '</sup>');
    return 'Q<sub>r</sub> = ' + fr(n2, d2);
  }
  function renderQr(body, structural) {
    if (structural) S.qx = 0;
    const span = R.xmax - R.xmin;
    const xAt = t => R.xmin + span * t;
    const x0t = -R.xmin / span; // position de x = 0
    if (!body.dataset.built || structural) {
      body.dataset.built = '1';
      body.innerHTML =
        '<div class="formula">' + qrFormula() + ' &nbsp; <span class="note">(l\'eau n\'apparaît pas)</span></div>' +
        '<svg id="qr-svg" viewBox="0 0 520 250" width="100%"></svg>' +
        '<div class="sl" style="grid-template-columns:120px 1fr 140px"><span>Avancement x</span><input type="range" id="qr-x" min="0" max="1000" step="1"><output id="qr-xo"></output></div>' +
        '<div class="row"><button type="button" class="btn btn--small" id="qr-0">x = 0 (état initial)</button><button type="button" class="btn btn--small" id="qr-eq">x = x<sub>éq</sub></button></div>' +
        '<div id="qr-read"></div>' +
        retenir('On compare Q<sub>r,i</sub> à K : si Q<sub>r,i</sub> &lt; K, le système évolue dans le <b>sens direct</b> ; si Q<sub>r,i</sub> &gt; K, dans le <b>sens indirect</b> ; si Q<sub>r,i</sub> = K, il est à l\'équilibre. L\'évolution s\'arrête quand Q<sub>r</sub> = K : Q<sub>r,éq</sub> = K.');
      $('#qr-x', body).addEventListener('input', e => { S.qx = +e.target.value / 1000; drawQr(body); });
      $('#qr-0', body).addEventListener('click', () => { S.qx = x0t; drawQr(body); });
      $('#qr-eq', body).addEventListener('click', () => { S.qx = (R.xeq - R.xmin) / span; drawQr(body); });
      if (structural || S.qx === 0) S.qx = x0t;
    }
    drawQr(body);
  }
  function drawQr(body) {
    const span = R.xmax - R.xmin, t = Math.min(1, Math.max(0, S.qx));
    $('#qr-x', body).value = Math.round(t * 1000);
    const W = 520, H = 250, L = 58, Rr = 14, T = 14, B = 40;
    const samples = [];
    for (let i = 1; i < 400; i++) { const tt = i / 400; samples.push([tt, R.logQ(R.xmin + span * tt)]); }
    const fin = samples.filter(s => Number.isFinite(s[1])).map(s => s[1]);
    let ylo = Math.max(Math.min(...fin), R.logK - 12), yhi = Math.min(Math.max(...fin), R.logK + 12);
    ylo = Math.min(ylo, R.logK - 2); yhi = Math.max(yhi, R.logK + 2);
    ylo = Math.floor(ylo); yhi = Math.ceil(yhi);
    const X = tt => L + tt * (W - L - Rr), Y = y => T + (yhi - Math.max(ylo, Math.min(yhi, y))) / (yhi - ylo) * (H - T - B);
    let path = '', pen = false;
    samples.forEach(([tt, y]) => { if (!Number.isFinite(y) || y < ylo - 1 || y > yhi + 1) { pen = false; return; } path += (pen ? 'L' : 'M') + X(tt).toFixed(1) + ' ' + Y(y).toFixed(1) + ' '; pen = true; });
    const ticks = []; const step = Math.max(1, Math.ceil((yhi - ylo) / 8));
    for (let y = Math.ceil(ylo / step) * step; y <= yhi; y += step) ticks.push(y);
    const xcur = R.xmin + span * t, lq = R.logQ(xcur);
    const teq = (R.xeq - R.xmin) / span, t0 = -R.xmin / span;
    const sup = n => String(n).replace('-', '⁻').split('').map(c => SUPD[c] || c).join('');
    $('#qr-svg', body).innerHTML =
      '<rect x="' + L + '" y="' + T + '" width="' + (W - L - Rr) + '" height="' + (H - T - B) + '" fill="#FAFBFC" stroke="#DCE2E8"/>' +
      ticks.map(y => '<path d="M' + L + ' ' + Y(y) + 'h' + (W - L - Rr) + '" stroke="#EEF1F4"/><text x="' + (L - 6) + '" y="' + (Y(y) + 4) + '" font-size="10" text-anchor="end" fill="#5E6A76">10' + sup(y) + '</text>').join('') +
      '<path d="M' + L + ' ' + Y(R.logK) + 'h' + (W - L - Rr) + '" stroke="#B5452F" stroke-width="2" stroke-dasharray="6 4"/>' +
      '<text x="' + (W - Rr - 4) + '" y="' + (Y(R.logK) - 6) + '" font-size="12" text-anchor="end" fill="#B5452F">K = ' + sci(R.K, 2, false) + '</text>' +
      '<path d="' + path + '" fill="none" stroke="#2E3A46" stroke-width="2.5"/>' +
      (t0 > 0.001 ? '<path d="M' + X(t0) + ' ' + T + 'v' + (H - T - B) + '" stroke="#B5BEC8" stroke-dasharray="3 3"/>' : '') +
      '<path d="M' + X(teq) + ' ' + T + 'v' + (H - T - B) + '" stroke="#B5452F" stroke-dasharray="2 3"/>' +
      '<text x="' + X(teq) + '" y="' + (H - B + 28) + '" font-size="11" text-anchor="middle" fill="#B5452F">x<tspan baseline-shift="sub" font-size="8">éq</tspan></text>' +
      '<text x="' + X(0) + '" y="' + (H - B + 14) + '" font-size="10" fill="#5E6A76">' + sci(R.xmin, 2, false) + '</text>' +
      '<text x="' + X(1) + '" y="' + (H - B + 14) + '" font-size="10" text-anchor="end" fill="#5E6A76">x<tspan baseline-shift="sub" font-size="8">max</tspan> = ' + sci(R.xmax, 2, false) + '</text>' +
      (t0 > 0.03 && t0 < .9 ? '<text x="' + X(t0) + '" y="' + (H - B + 14) + '" font-size="10" text-anchor="middle" fill="#5E6A76">0</text>' : '') +
      '<text x="' + (L + (W - L - Rr) / 2) + '" y="' + (H - 2) + '" font-size="11" text-anchor="middle" fill="#5E6A76">avancement x (mol)</text>' +
      '<text x="12" y="' + (T + 10) + '" font-size="11" fill="#5E6A76">Q<tspan baseline-shift="sub" font-size="8">r</tspan></text>' +
      (Number.isFinite(lq) ? '<circle cx="' + X(t) + '" cy="' + Y(lq) + '" r="7" fill="#EE8A2B" stroke="#fff" stroke-width="2"/>' : '');
    $('#qr-xo', body).innerHTML = 'x = ' + sci(xcur, 2);
    const Q = Math.pow(10, lq);
    let msg, cls;
    if (Math.abs(lq - R.logK) < 0.02) { msg = 'Q<sub>r</sub> = K : le système est à l\'équilibre, il n\'évolue plus.'; cls = 'tot'; }
    else if (lq < R.logK) { msg = 'Q<sub>r</sub> &lt; K : le système évolue dans le <b>sens direct</b> (x augmente).'; cls = 'dir'; }
    else { msg = 'Q<sub>r</sub> &gt; K : le système évolue dans le <b>sens indirect</b> (x diminue).'; cls = 'ind'; }
    $('#qr-read', body).innerHTML =
      '<div class="verdict verdict--' + cls + '">Q<sub>r</sub>(x) = ' + (Number.isFinite(lq) ? sci(Q, 2) : (lq < 0 ? '0' : '+∞')) + ' &nbsp;et&nbsp; K = ' + sci(R.K, 2) + ' — ' + msg + '</div>' +
      '<p class="note">État initial : Q<sub>r,i</sub> = ' + (Number.isFinite(R.logQi) ? sci(Math.pow(10, R.logQi), 2) : '0') + (R.sens === 'direct' ? ' &lt; K : évolution dans le sens direct.' : R.sens === 'indirect' ? ' &gt; K : évolution dans le sens indirect.' : ' = K : pas d\'évolution.') + '</p>';
  }

  /* ---------- 5. Taux d'avancement ---------- */
  function renderTau(body) {
    let html;
    if (R.tau === null) {
      html = '<div class="verdict verdict--ind">La réaction évolue dans le sens indirect (x<sub>éq</sub> &lt; 0) : le taux d\'avancement du sens direct n\'a pas de sens ici.</div>';
    } else {
      const p = R.tau * 100, total = R.tau > 0.99;
      html = '<div class="formula">τ = ' + fr('x<sub>éq</sub>', 'x<sub>max</sub>') + ' = ' + fr(sci(R.xeq, 2), sci(R.xmax, 2)) + ' = ' + (total && R.tau < 1 ? dec(R.tau, 4) : sci(R.tau, 2)) + '</div>' +
        '<svg viewBox="0 0 500 60" width="100%"><rect x="10" y="14" width="480" height="22" rx="11" fill="#EEF1F4"/>' +
        '<rect x="10" y="14" width="' + Math.max(4, 4.8 * p) + '" height="22" rx="11" fill="' + (total ? '#2F9E5E' : '#E0A100') + '"/>' +
        [0, 25, 50, 75, 100].map(v => '<text x="' + (10 + 4.8 * v) + '" y="54" font-size="10" text-anchor="middle" fill="#5E6A76">' + v + ' %</text>').join('') +
        '<text x="250" y="30" font-size="13" text-anchor="middle" fill="#2E3A46">τ = ' + dec(p, p > 99 && p < 100 ? 2 : p < 1 ? 3 : 1) + ' %</text></svg>' +
        '<div class="verdict verdict--' + (total ? 'tot' : 'eq') + '">' + (total ? 'τ ≈ 1 : la transformation est (quasi) totale.' : 'τ &lt; 1 : la transformation n\'est pas totale, l\'état final est un équilibre.') + '</div>';
      if (S.mode !== 'acid-base' && !total) html += '<p class="note">Essaie de <b>diluer</b> la solution (diminue la concentration) : pour un acide ou une base faible, τ augmente alors que K ne change pas.</p>';
    }
    body.innerHTML = html + retenir('τ = x<sub>f</sub> / x<sub>max</sub>, entre 0 et 1. τ = 1 : transformation totale ; τ &lt; 1 : équilibre. τ dépend de K <b>et</b> de l\'état initial (concentrations).');
  }

  /* ---------- 6. Le pH ---------- */
  function phGradient() {
    const cols = ['#D7263D', '#E8562A', '#F29E2E', '#F7D038', '#C8D94A', '#7DC75A', '#3FAF6E', '#2E9C8F', '#2E7FB8', '#3561C2', '#4B45B2', '#5E35A3', '#6B2B8F', '#72247C', '#6A1E6E'];
    return cols.map((c, i) => '<stop offset="' + (i / (cols.length - 1)) + '" stop-color="' + c + '"/>').join('');
  }
  function renderPH(body) {
    if (inst('ph')) return renderPHInst(body);
    const h = Math.pow(10, -R.pH), oh = C.KE / h, X = p => 20 + p / 14 * 460;
    const nat = R.pH < 6.95 ? 'acide' : R.pH > 7.05 ? 'basique' : 'neutre';
    let cmp = '';
    if (S.mode === 'acid-water' && R.P2.n0 === 0 && R.P1.n0 === 0) {
      const pf = -Math.log10(S.c1);
      cmp = '<p>Si l\'acide était <b>fort</b> : [H<sub>3</sub>O<sup>+</sup>] = c<sub>A</sub> et pH = −log c<sub>A</sub> = ' + dec(pf, 2) + '. ' +
        (R.pH > pf + 0.05 ? 'Le pH réel est plus grand : <b>l\'acide est faible</b>.' : 'Le pH réel est égal : <b>l\'acide est fort</b>.') + '</p>';
    }
    if (S.mode === 'base-water' && R.P1.n0 === 0 && R.P2.n0 === 0) {
      const pf = 14 + Math.log10(S.c2);
      cmp = '<p>Si la base était <b>forte</b> : [HO<sup>−</sup>] = c<sub>B</sub> et pH = 14 + log c<sub>B</sub> = ' + dec(pf, 2) + '. ' +
        (R.pH < pf - 0.05 ? 'Le pH réel est plus petit : <b>la base est faible</b>.' : 'Le pH réel est égal : <b>la base est forte</b>.') + '</p>';
    }
    body.innerHTML =
      '<div class="row" style="align-items:flex-end;gap:18px"><div><span class="note">pH de la solution finale</span><div class="big">' + dec(R.pH, 2) + '</div></div>' +
      '<div class="note">Solution <b>' + nat + '</b> à 25 °C</div></div>' +
      '<svg viewBox="0 0 500 64" width="100%"><defs><linearGradient id="phg">' + phGradient() + '</linearGradient></defs>' +
      '<rect x="20" y="16" width="460" height="18" rx="9" fill="url(#phg)"/>' +
      Array.from({ length: 15 }, (_, i) => '<text x="' + X(i) + '" y="52" font-size="10" text-anchor="middle" fill="#5E6A76">' + i + '</text>').join('') +
      '<path d="M' + X(Math.max(0, Math.min(14, R.pH))) + ' 12 l-7 -10 h14 z" fill="#2E3A46"/><path d="M' + X(Math.max(0, Math.min(14, R.pH))) + ' 14v22" stroke="#2E3A46" stroke-width="3"/></svg>' +
      '<div class="formula">[H<sub>3</sub>O<sup>+</sup>] = c° × 10<sup>−pH</sup> = ' + sci(h, 2) + ' mol·L<sup>−1</sup> &nbsp;&nbsp; [HO<sup>−</sup>] = ' + fr('K<sub>e</sub>', '[H<sub>3</sub>O<sup>+</sup>]') + ' = ' + sci(oh, 2) + ' mol·L<sup>−1</sup></div>' +
      cmp +
      retenir('pH = −log([H<sub>3</sub>O<sup>+</sup>]/c°) ⇔ [H<sub>3</sub>O<sup>+</sup>] = c° × 10<sup>−pH</sup>. K<sub>e</sub> = [H<sub>3</sub>O<sup>+</sup>] × [HO<sup>−</sup>] = 10<sup>−14</sup> à 25 °C. Acide fort : pH = −log c ; acide faible : pH &gt; −log c.');
  }

  /* ---------- 7. Échelle des pKa ---------- */
  function renderScale(body) {
    const ins = inst('scale');
    const W = 520, H = 400, Y = p => 370 - (p + 0.5) / 15 * 350, xa = 260;
    const items = C.SCALE.map(id => ({ id, p: C.COUPLES[id].pKa, y: Y(C.COUPLES[id].pKa) }));
    items.sort((a, b) => a.p - b.p);
    for (let i = 1; i < items.length; i++) if (items[i - 1].y - items[i].y < 16) items[i].y = items[i - 1].y - 16; // évite les chevauchements
    const used = [R.ca, R.cb];
    const lines = items.map(it => {
      const c = C.COUPLES[it.id], on = used.includes(it.id);
      const isA = !ins && it.id === R.ca, isB = !ins && it.id === R.cb;
      const ac = isA ? '#D9463B' : '#2E3A46', bc = isB ? '#2F6FD6' : '#2E3A46';
      const op = on || ins ? 1 : .45, y0 = Y(it.p);
      return '<g opacity="' + op + '"><path d="M' + (xa - 10) + ' ' + y0 + 'h20" stroke="#2E3A46" stroke-width="2"/>' +
        '<path d="M' + (xa - 12) + ' ' + y0 + 'L' + (xa - 30) + ' ' + it.y + 'M' + (xa + 12) + ' ' + y0 + 'L' + (xa + 30) + ' ' + it.y + '" stroke="#B5BEC8"/>' +
        '<text x="' + (xa - 36) + '" y="' + (it.y + 4) + '" font-size="' + (on ? 13 : 11.5) + '" text-anchor="end" fill="' + ac + '"' + (isA ? ' font-weight="800"' : '') + '>' + c.acid.txt + '</text>' +
        '<text x="' + (xa + 36) + '" y="' + (it.y + 4) + '" font-size="' + (on ? 13 : 11.5) + '" fill="' + bc + '"' + (isB ? ' font-weight="800"' : '') + '>' + c.base.txt + '</text>' +
        '<text x="' + (xa + 150) + '" y="' + (it.y + 4) + '" font-size="11" fill="#5E6A76">' + dec(c.pKa, 2).replace(/0$/, '').replace(/,$/, '') + '</text></g>';
    }).join('');
    let arrowSvg = '';
    if (!ins && R.ca !== R.cb && R.ca !== 'hcl') {
      const ya = Y(C.COUPLES[R.ca].pKa), yb = Y(C.COUPLES[R.cb].pKa);
      arrowSvg = '<path d="M' + (xa - 110) + ' ' + ya + ' C ' + (xa - 10) + ' ' + ya + ', ' + (xa + 10) + ' ' + yb + ', ' + (xa + 110) + ' ' + yb + '" fill="none" stroke="#EE8A2B" stroke-width="2.5" marker-end="url(#arr)"/>';
    }
    const fav = R.logK > 0;
    body.innerHTML =
      '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%"><defs><marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#EE8A2B"/></marker></defs>' +
      '<path d="M' + xa + ' 380V22" stroke="#2E3A46" stroke-width="3"/>' +
      '<text x="' + xa + '" y="14" font-size="12" text-anchor="middle" fill="#2E3A46">pK<tspan baseline-shift="sub" font-size="8">A</tspan></text>' +
      '<path d="M40 40V360" stroke="#D9463B" stroke-width="3"/><path d="M40 360l-6 -12h12z" fill="#D9463B"/>' +
      '<text x="30" y="200" font-size="11" fill="#D9463B" transform="rotate(-90 30 200)" text-anchor="middle">acide de plus en plus fort</text>' +
      '<path d="M480 360V40" stroke="#2F6FD6" stroke-width="3"/><path d="M480 40l-6 12h12z" fill="#2F6FD6"/>' +
      '<text x="494" y="200" font-size="11" fill="#2F6FD6" transform="rotate(90 494 200)" text-anchor="middle">base de plus en plus forte</text>' +
      lines + arrowSvg + '</svg>' +
      '<div class="verdict verdict--' + (fav ? 'tot' : 'nul') + '">' + (R.ca === 'hcl' ? 'HCl est un acide fort : son pK<sub>A</sub> (négatif) est hors de l\'échelle de l\'eau.' :
        'pK<sub>A</sub>(base) − pK<sub>A</sub>(acide) = ' + dec(C.COUPLES[R.cb].pKa - C.COUPLES[R.ca].pKa, 2) + (fav ? ' &gt; 0 : K &gt; 1, la réaction est favorisée.' : ' &lt; 0 : K &lt; 1, la réaction est peu favorisée.')) + '</div>' +
      retenir('Plus le pK<sub>A</sub> est petit, plus l\'acide est fort ; plus le pK<sub>A</sub> est grand, plus la base est forte. L\'acide le plus fort réagit avec la base la plus forte. Dans l\'eau, les acides faibles ont un pK<sub>A</sub> entre 0 et 14.');
    if (ins) { const v = body.querySelector('.verdict'); if (v) v.remove(); }
  }

  /* ---------- 8. Prédominance ---------- */
  function renderPred(body) {
    const cs = R.couplesInvolved;
    if (!cs.length) { body.innerHTML = '<p>Les couples mis en jeu sont ceux de l\'eau (acide fort, base forte) : pas de diagramme de prédominance à tracer.</p>' + retenir('Le diagramme de prédominance concerne un couple acide faible / base faible.'); return; }
    const X = p => 30 + p / 14 * 440;
    body.innerHTML = cs.map(cid => {
      const c = C.COUPLES[cid], pk = c.pKa, px = X(pk), ph = Math.max(0, Math.min(14, R.pH));
      const ratio = Math.pow(10, R.pH - pk);
      const who = Math.abs(R.pH - pk) < 0.005 ? 'les deux formes sont en quantités égales' : (R.pH < pk ? '<b style="color:#D9463B">' + c.acid.html + '</b> prédomine' : '<b style="color:#2F6FD6">' + c.base.html + '</b> prédomine');
      return '<h4 style="margin:12px 0 2px">Couple ' + c.acid.html + ' / ' + c.base.html + ' (pK<sub>A</sub> = ' + pkaTxt(cid) + ')</h4>' +
        '<svg viewBox="0 0 500 86" width="100%"><rect x="30" y="34" width="' + (px - 30) + '" height="14" fill="#FCE6E3"/><rect x="' + px + '" y="34" width="' + (470 - px) + '" height="14" fill="#E2ECFB"/>' +
        '<path d="M30 48H482" stroke="#2E3A46" stroke-width="2"/><path d="M482 44l8 4-8 4z" fill="#2E3A46"/>' +
        '<text x="' + ((30 + px) / 2) + '" y="26" font-size="13" text-anchor="middle" fill="#B0362E">' + c.acid.txt + ' prédomine</text>' +
        '<text x="' + ((px + 470) / 2) + '" y="26" font-size="13" text-anchor="middle" fill="#2257AE">' + c.base.txt + ' prédomine</text>' +
        '<path d="M' + px + ' 30v24" stroke="#D9463B" stroke-width="2.5"/><text x="' + px + '" y="68" font-size="12" text-anchor="middle" fill="#D9463B">pK<tspan baseline-shift="sub" font-size="8">A</tspan> = ' + dec(pk, 2) + '</text>' +
        '<text x="30" y="64" font-size="10" text-anchor="middle" fill="#5E6A76">0</text><text x="470" y="64" font-size="10" text-anchor="middle" fill="#5E6A76">14</text><text x="496" y="64" font-size="10" text-anchor="end" fill="#5E6A76">pH</text>' +
        '<path d="M' + X(ph) + ' 52l-6 10h12z" fill="#EE8A2B" transform="translate(0,22)"/><text x="' + X(ph) + '" y="84" font-size="0">.</text></svg>' +
        '<p class="note" style="margin-top:0">Pour pH = ' + dec(R.pH, 2) + ' (triangle orange) : ' + who + '. ' + fr('[' + c.base.html + ']', '[' + c.acid.html + ']') + ' = 10<sup>pH − pK<sub>A</sub></sup> = ' + sci(ratio, 2) + '.</p>';
    }).join('') +
      retenir('pH = pK<sub>A</sub> + log' + fr('[A<sup>−</sup>]', '[AH]') + '. Si pH &lt; pK<sub>A</sub> : la forme acide AH prédomine ; si pH &gt; pK<sub>A</sub> : la forme basique A<sup>−</sup> prédomine ; si pH = pK<sub>A</sub> : [AH] = [A<sup>−</sup>].');
  }

  /* ---------- 9. Distribution ---------- */
  function renderDist(body) {
    const cs = R.couplesInvolved;
    if (!cs.length) { body.innerHTML = '<p>Pas de couple acide faible / base faible dans cette réaction.</p>'; return; }
    if (S.distCouple >= cs.length) S.distCouple = 0;
    const cid = cs[S.distCouple], c = C.COUPLES[cid], pk = c.pKa;
    const L = 46, W = 500, T = 12, H = 220, B = 30, X = p => L + p / 14 * (W - L - 10), Y = v => T + (1 - v) * (H - T - B);
    let pa = '', pb = '';
    for (let i = 0; i <= 280; i++) { const p = i / 20, fa = 1 / (1 + Math.pow(10, p - pk)); pa += (i ? 'L' : 'M') + X(p).toFixed(1) + ' ' + Y(fa).toFixed(1); pb += (i ? 'L' : 'M') + X(p).toFixed(1) + ' ' + Y(1 - fa).toFixed(1); }
    const ph = Math.max(0, Math.min(14, R.pH)), fa = 1 / (1 + Math.pow(10, R.pH - pk));
    body.innerHTML =
      (cs.length > 1 ? '<span class="tabs">' + cs.map((id, i) => '<button type="button" data-i="' + i + '" class="' + (i === S.distCouple ? 'on' : '') + '">' + C.COUPLES[id].acid.html + ' / ' + C.COUPLES[id].base.html + '</button>').join('') + '</span>' : '') +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%"><rect x="' + L + '" y="' + T + '" width="' + (W - L - 10) + '" height="' + (H - T - B) + '" fill="#FAFBFC" stroke="#DCE2E8"/>' +
      [0, .25, .5, .75, 1].map(v => '<path d="M' + L + ' ' + Y(v) + 'h' + (W - L - 10) + '" stroke="#EEF1F4"/><text x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" font-size="10" text-anchor="end" fill="#5E6A76">' + v * 100 + ' %</text>').join('') +
      Array.from({ length: 8 }, (_, i) => '<text x="' + X(2 * i) + '" y="' + (H - B + 14) + '" font-size="10" text-anchor="middle" fill="#5E6A76">' + 2 * i + '</text>').join('') +
      '<text x="' + (W - 12) + '" y="' + (H - 4) + '" font-size="11" text-anchor="end" fill="#5E6A76">pH</text>' +
      '<path d="' + pa + '" fill="none" stroke="#D9463B" stroke-width="2.5"/><path d="' + pb + '" fill="none" stroke="#2F6FD6" stroke-width="2.5"/>' +
      '<path d="M' + X(pk) + ' ' + Y(.5) + 'V' + (H - B) + '" stroke="#5E6A76" stroke-dasharray="3 3"/><text x="' + (X(pk) + 4) + '" y="' + (H - B - 6) + '" font-size="11" fill="#5E6A76">pH = pK<tspan baseline-shift="sub" font-size="8">A</tspan></text>' +
      '<path d="M' + X(ph) + ' ' + T + 'V' + (H - B) + '" stroke="#EE8A2B" stroke-width="2"/>' +
      '<circle cx="' + X(ph) + '" cy="' + Y(fa) + '" r="5" fill="#D9463B"/><circle cx="' + X(ph) + '" cy="' + Y(1 - fa) + '" r="5" fill="#2F6FD6"/>' +
      '<text x="' + (L + 8) + '" y="' + (T + 16) + '" font-size="12" fill="#D9463B">' + c.acid.txt + '</text><text x="' + (W - 18) + '" y="' + (T + 16) + '" font-size="12" text-anchor="end" fill="#2F6FD6">' + c.base.txt + '</text></svg>' +
      '<p>Au pH de la solution (' + dec(R.pH, 2) + ') : <b style="color:#D9463B">' + dec(fa * 100, 1) + ' %</b> de ' + c.acid.html + ' et <b style="color:#2F6FD6">' + dec((1 - fa) * 100, 1) + ' %</b> de ' + c.base.html + '.</p>' +
      retenir('Les courbes se croisent à 50 % : à cet endroit [AH] = [A<sup>−</sup>], donc <b>pH = pK<sub>A</sub></b>. C\'est ainsi qu\'on lit un pK<sub>A</sub> sur un diagramme de distribution.');
    body.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => { S.distCouple = +b.dataset.i; renderDist(body); }));
  }

  /* ---------- 10. Conductivité ---------- */
  function renderCond(body) {
    if (inst('cond')) return renderCondInst(body);
    const rows = [];
    let sigma = 0;
    speciesOrder().forEach(k => {
      const sp = C.species(k), n = R.amounts[k] || 0;
      if (!n) return;
      const cm3 = n / R.V * 1000; // mol·m⁻³
      const lam = sp.lambda || 0, contrib = lam * cm3; // mS·m⁻¹
      sigma += contrib;
      rows.push({ sp, cm3, lam, contrib });
    });
    const mx = Math.max(...rows.map(r => r.contrib), 1e-12);
    body.innerHTML =
      '<div class="formula">σ = Σ λ<sub>i</sub> × [X<sub>i</sub>] &nbsp; <span class="note">σ en S·m<sup>−1</sup>, λ en S·m<sup>2</sup>·mol<sup>−1</sup>, [X<sub>i</sub>] en mol·m<sup>−3</sup></span></div>' +
      '<table class="ions"><thead><tr><th>Espèce</th><th>[X] (mol·m<sup>−3</sup>)</th><th>λ (mS·m<sup>2</sup>·mol<sup>−1</sup>)</th><th>λ × [X] (mS·m<sup>−1</sup>)</th><th style="width:30%"></th></tr></thead><tbody>' +
      rows.map(r => '<tr><td>' + r.sp.html + '</td><td>' + sci(r.cm3, 2) + '</td><td>' + (r.lam ? dec(r.lam, 2) : '<span class="note">molécule : 0</span>') + '</td><td>' + (r.lam ? sci(r.contrib, 2) : '0') + '</td><td><div class="bar" style="width:' + (100 * r.contrib / mx).toFixed(1) + '%"></div></td></tr>').join('') +
      '</tbody></table>' +
      '<div class="verdict verdict--dir">σ = ' + sci(sigma, 3) + ' mS·m<sup>−1</sup> = ' + sci(sigma / 1000, 3) + ' S·m<sup>−1</sup></div>' +
      '<p class="note">Rappel : 1 mol·L<sup>−1</sup> = 10<sup>3</sup> mol·m<sup>−3</sup>. Les ions H<sub>3</sub>O<sup>+</sup> (35,0) et HO<sup>−</sup> (19,9) conduisent beaucoup mieux que les autres ions.</p>' +
      retenir('Loi de Kohlrausch : seuls les <b>ions</b> conduisent le courant, chacun selon sa conductivité molaire ionique λ. Pour un seul soluté dilué : σ = k × c (droite d\'étalonnage).');
  }

  /* ---------- 11. Indicateur coloré ---------- */
  function renderInd(body) {
    if (inst('ind')) return renderIndInst(body);
    const X = p => 20 + p / 14 * 460;
    const opts = '<option value="-1">Aucun indicateur</option>' + C.INDICATORS.map((d, i) => '<option value="' + i + '">' + d.name + ' (' + dec(d.a, 1) + ' – ' + dec(d.b, 1) + ')</option>').join('');
    let content = '';
    if (S.ind >= 0) {
      const d = C.INDICATORS[S.ind], col = C.indicatorColor(d, R.pH), rgb = c => 'rgb(' + c.join(',') + ')';
      const zone = R.pH < d.a ? 'teinte acide (' + d.ta + ')' : R.pH > d.b ? 'teinte basique (' + d.tb + ')' : 'zone de virage : teinte sensible (mélange)';
      content = '<div class="row" style="gap:16px"><div style="width:70px;height:70px;border-radius:16px;border:2px solid #C9D1DA;background:' + rgb(col) + '"></div>' +
        '<div><b>pH = ' + dec(R.pH, 2) + '</b><br>' + zone + '</div></div>' +
        '<svg viewBox="0 0 500 70" width="100%"><defs><linearGradient id="indg"><stop offset="0" stop-color="' + rgb(d.ca) + '"/><stop offset="' + (d.a / 14) + '" stop-color="' + rgb(d.ca) + '"/><stop offset="' + (d.b / 14) + '" stop-color="' + rgb(d.cb) + '"/><stop offset="1" stop-color="' + rgb(d.cb) + '"/></linearGradient></defs>' +
        '<rect x="20" y="18" width="460" height="18" rx="9" fill="url(#indg)" stroke="#C9D1DA"/>' +
        '<path d="M' + X(d.a) + ' 40v8M' + X(d.b) + ' 40v8M' + X(d.a) + ' 44H' + X(d.b) + '" stroke="#2E3A46"/><text x="' + ((X(d.a) + X(d.b)) / 2) + '" y="62" font-size="11" text-anchor="middle" fill="#2E3A46">zone de virage</text>' +
        '<path d="M' + X(Math.max(0, Math.min(14, R.pH))) + ' 14 l-7 -10 h14 z" fill="#2E3A46"/></svg>';
    }
    body.innerHTML = '<select class="sel" id="ind-sel">' + opts + '</select>' + content +
      '<p class="note">La couleur choisie colore aussi la solution dans la fenêtre « Le bécher ».</p>' +
      retenir('Un indicateur coloré est un couple IndH / Ind<sup>−</sup> dont les deux formes ont des couleurs différentes. Zone de virage ≈ [pK<sub>A</sub> − 1 ; pK<sub>A</sub> + 1]. Il convient pour un titrage si le pH à l\'équivalence est dans sa zone de virage.');
    $('#ind-sel', body).value = S.ind;
    $('#ind-sel', body).addEventListener('change', e => { S.ind = +e.target.value; renderInd(body); const bk = PANELS.find(p => p.id === 'beaker'); if (bk.open) bk.render(bk.body, false); });
  }

  /* ---------- 12. Prédis puis vérifie ---------- */
  const QZ = { sig: '', ans: {}, checked: false };
  function quizQuestions() {
    const qs = [];
    const v = verdictK();
    qs.push({ id: 'k', text: 'Que va-t-il se passer ?', opts: [['tot', 'Réaction quasi totale'], ['eq', 'Équilibre (réaction partielle)'], ['nul', 'Équilibre très peu avancé']], good: v.cls,
      expl: 'K = ' + sci(R.K, 2) + ' (K = 10<sup>pK<sub>A</sub>(base) − pK<sub>A</sub>(acide)</sup>). ' + (v.cls === 'tot' ? 'K &gt; 10<sup>4</sup> : réaction quasi totale.' : v.cls === 'nul' ? 'K &lt; 10<sup>−4</sup> : équilibre très peu avancé.' : 'K est entre 10<sup>−4</sup> et 10<sup>4</sup> : équilibre.') + (R.tau !== null ? ' Ici τ = ' + dec(R.tau * 100, 1) + ' %.' : '') });
    if (Number.isFinite(R.logQi)) qs.push({ id: 's', text: 'Des produits sont présents dès le départ. Dans quel sens le système évolue-t-il ?', opts: [['direct', 'Sens direct'], ['indirect', 'Sens indirect'], ['eq', 'Pas d\'évolution']], good: R.sens,
      expl: 'Q<sub>r,i</sub> = ' + sci(Math.pow(10, R.logQi), 2) + ' et K = ' + sci(R.K, 2) + '.' });
    qs.push({ id: 'ph', text: 'Le pH final sera…', opts: [['a', 'inférieur à 6,5'], ['n', 'entre 6,5 et 7,5'], ['b', 'supérieur à 7,5']], good: R.pH < 6.5 ? 'a' : R.pH > 7.5 ? 'b' : 'n',
      expl: 'pH final = ' + dec(R.pH, 2) + '.' });
    const cid = R.couplesInvolved[0];
    if (cid) { const c = C.COUPLES[cid]; qs.push({ id: 'pr', text: 'À la fin, quelle forme du couple ' + c.acid.html + ' / ' + c.base.html + ' prédomine ?', opts: [['a', c.acid.html], ['b', c.base.html]], good: R.pH < c.pKa ? 'a' : 'b',
      expl: 'pH = ' + dec(R.pH, 2) + (R.pH < c.pKa ? ' &lt; ' : ' &gt; ') + 'pK<sub>A</sub> = ' + pkaTxt(cid) + '.' }); }
    return qs;
  }
  function renderQuiz(body) {
    const sig = JSON.stringify([S.mode, S.acid, S.base, S.c1, S.c2, S.V1, S.V2, S.p1, S.p2]);
    if (sig !== QZ.sig) { QZ.sig = sig; QZ.ans = {}; QZ.checked = false; }
    const qs = quizQuestions();
    const score = qs.filter(q => QZ.ans[q.id] === q.good).length;
    body.innerHTML = '<p class="note">Fais tes prédictions <b>avant</b> d\'ouvrir les autres fenêtres, puis vérifie. « Situation au hasard » propose une nouvelle réaction.</p>' +
      qs.map(q => '<div class="q' + (QZ.checked ? ' done' : '') + '" data-q="' + q.id + '"><p>' + q.text + '</p><div class="opts">' +
        q.opts.map(([v, l]) => { let cls = QZ.ans[q.id] === v ? 'sel' : ''; if (QZ.checked) { if (v === q.good) cls = 'good'; else if (QZ.ans[q.id] === v) cls = 'bad'; } return '<button type="button" data-v="' + v + '" class="' + cls + '">' + l + '</button>'; }).join('') +
        '</div><div class="expl">' + q.expl + '</div></div>').join('') +
      '<div class="row"><button type="button" class="btn btn--accent" id="qz-check">Vérifier</button><button type="button" class="btn btn--small" id="qz-new">Nouvelle situation</button>' +
      (QZ.checked ? '<span class="score">' + score + ' / ' + qs.length + '</span>' : '') + '</div>';
    body.querySelectorAll('.q').forEach(qe => qe.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      if (QZ.checked) return; QZ.ans[qe.dataset.q] = b.dataset.v; renderQuiz(body);
    })));
    $('#qz-check', body).addEventListener('click', () => { QZ.checked = true; renderQuiz(body); });
    $('#qz-new', body).addEventListener('click', () => randomize());
  }

  /* ================== MODE GUIDÉ ================== */
  const G = { on: false, n: 0, edit: false, mod: false, task: null, method: null, checked: false, inputs: {}, fields: null, res: null };
  const sig = (v, s) => v === 0 ? 0 : +v.toPrecision(s);
  const pHd = () => +R.pH.toFixed(2);                       // pH affiché par le pH-mètre
  function sigmaMeas() {                                     // σ affichée (mS·m⁻¹, 3 chiffres)
    let s = 0;
    for (const k in R.amounts) s += (C.species(k).lambda || 0) * R.amounts[k] / R.V * 1000;
    return sig(s, 3);
  }
  // [H3O+] (acide + eau) ou [HO-] (base + eau) en mol/L, déduite de la mesure affichée
  function measConc(m) {
    if (m === 'cond') return sigmaMeas() / (R.A.base.lambda + 35.0) / 1000;
    return S.mode === 'base-water' ? Math.pow(10, pHd() - 14) : Math.pow(10, -pHd());
  }
  const noProd = () => !S.p1 && !S.p2;
  const aw = () => S.mode === 'acid-water', bw = () => S.mode === 'base-water';
  const condOK = () => aw() && R.ca !== 'nh4';             // pas d'ion spectateur : σ = (λ1 + λ2) [H3O+]
  const METHOD = { ph: 'Avec le pH-mètre', cond: 'Avec le conductimètre' };
  const xfStep = m => m === 'cond'
    ? 'Lis σ et les λ dans la fenêtre conductivité : σ = (λ(H<sub>3</sub>O<sup>+</sup>) + λ(A<sup>−</sup>)) × ' + fr('x<sub>f</sub>', 'V') + ', donc x<sub>f</sub> = ' + fr('σ × V', 'λ(H<sub>3</sub>O<sup>+</sup>) + λ(A<sup>−</sup>)') + ' (attention : V en m<sup>3</sup>, [X] en mol·m<sup>−3</sup>).'
    : (bw() ? 'Lis le pH : [HO<sup>−</sup>]<sub>f</sub> = 10<sup>pH − 14</sup>, puis x<sub>f</sub> = [HO<sup>−</sup>]<sub>f</sub> × V.'
            : 'Lis le pH : [H<sub>3</sub>O<sup>+</sup>]<sub>f</sub> = 10<sup>−pH</sup>, puis x<sub>f</sub> = [H<sub>3</sub>O<sup>+</sup>]<sub>f</sub> × V.');
  const hStep = m => m === 'cond'
    ? 'Lis σ et les λ : [H<sub>3</sub>O<sup>+</sup>]<sub>f</sub> = ' + fr('σ', 'λ(H<sub>3</sub>O<sup>+</sup>) + λ(A<sup>−</sup>)') + ' en mol·m<sup>−3</sup>, à convertir en mol·L<sup>−1</sup> (÷ 1000).'
    : 'Lis le pH : [H<sub>3</sub>O<sup>+</sup>]<sub>f</sub> = c° × 10<sup>−pH</sup>.';
  const methodsFor = (cond) => cond ? ['ph', 'cond'] : ['ph'];
  const reactantSol = () => aw() ? R.R1 : R.R2;   // le soluté qui réagit avec l'eau

  const TASKS = [
    { id: 'k', title: 'La réaction est-elle totale ?', sub: 'Méthode : constante d\'équilibre K',
      avail: () => R.ca === 'hcl' ? 'HCl est un acide fort sans pK<sub>A</sub> dans l\'eau : utilise la méthode τ.' : '',
      wins: () => ({ scale: 'inst', eq: 'inst' }), spoil: ['tau', 'table', 'qr', 'beaker', 'pred', 'dist'],
      steps: () => ['Repère l\'acide qui réagit et la base qui réagit, puis lis les pK<sub>A</sub> de leurs couples sur l\'échelle des pK<sub>A</sub>.',
        'Calcule K = 10<sup>pK<sub>A</sub>(couple de la base) − pK<sub>A</sub>(couple de l\'acide)</sup>.',
        'Compare K à 10<sup>4</sup> et à 10<sup>−4</sup>.'],
      fields: () => [
        { id: 'K', label: 'K =', kind: 'sf2', exp: () => R.K },
        { id: 'v', label: 'Conclusion', kind: 'choice', opts: [['tot', 'Réaction quasi totale'], ['eq', 'Équilibre'], ['nul', 'Équilibre très peu avancé']], exp: () => verdictK().cls }] },

    { id: 'tau', title: 'La réaction est-elle totale ?', sub: 'Méthode : taux d\'avancement τ',
      avail: () => S.mode === 'acid-base' ? 'Méthode prévue ici pour la réaction d\'un acide ou d\'une base avec l\'eau.' : (!noProd() ? 'Il ne faut pas de produits au départ pour cette méthode.' : ''),
      methods: () => methodsFor(condOK()),
      wins: m => m === 'cond' ? { cond: 'inst', table: 'inst' } : { ph: 'inst', table: 'inst' }, spoil: ['tau', 'table', 'qr', 'beaker', 'eq', 'ph', 'cond'],
      steps: m => ['Calcule x<sub>max</sub> : le réactif limitant (' + reactantSol().sp.html + ') est entièrement consommé.', xfStep(m), 'Calcule τ = ' + fr('x<sub>f</sub>', 'x<sub>max</sub>') + ' et conclus.'],
      fields: m => [
        { id: 'xmax', label: 'x<sub>max</sub> =', unit: 'mol', kind: 'sf2', exp: () => R.xmax },
        { id: 'xf', label: 'x<sub>f</sub> =', unit: 'mol', kind: 'sf2', exp: () => measConc(m) * R.V },
        { id: 'tau', label: 'τ =', kind: 'sf2', exp: v => v('xf') / v('xmax') },
        { id: 'v', label: 'Conclusion', kind: 'choice', opts: [['tot', 'Transformation totale'], ['eq', 'Transformation non totale (équilibre)']], exp: () => R.tau >= 0.99 ? 'tot' : 'eq' }] },

    { id: 'force', title: 'Fort ou faible ?', sub: 'Comparer le pH mesuré au pH d\'un acide (ou d\'une base) fort',
      avail: () => S.mode === 'acid-base' ? 'Il faut un acide ou une base seul(e) dans l\'eau.' : (!noProd() ? 'Il ne faut pas de produits au départ.' : ''),
      wins: () => ({ ph: 'inst' }), spoil: ['ph', 'tau', 'eq', 'scale', 'table', 'qr', 'beaker', 'cond', 'pred', 'dist'],
      steps: () => aw()
        ? ['Si l\'acide était <b>fort</b>, sa réaction avec l\'eau serait totale : [H<sub>3</sub>O<sup>+</sup>] = c et pH = −log c.', 'Calcule cette valeur, puis compare-la au pH mesuré.', 'pH mesuré &gt; −log c ⇒ acide faible ; pH mesuré = −log c ⇒ acide fort.']
        : ['Si la base était <b>forte</b> : [HO<sup>−</sup>] = c et pH = 14 + log c.', 'Calcule cette valeur, puis compare-la au pH mesuré.', 'pH mesuré &lt; 14 + log c ⇒ base faible ; pH mesuré = 14 + log c ⇒ base forte.'],
      fields: () => {
        const ref = aw() ? -Math.log10(S.c1) : 14 + Math.log10(S.c2);
        return [
          { id: 'ref', label: aw() ? 'pH si l\'acide était fort : −log c =' : 'pH si la base était forte : 14 + log c =', kind: 'dec1', exp: () => ref },
          { id: 'v', label: 'Conclusion', kind: 'choice', opts: aw() ? [['fort', 'Acide fort'], ['faible', 'Acide faible']] : [['fort', 'Base forte'], ['faible', 'Base faible']],
            exp: () => aw() ? (pHd() > ref + 0.05 ? 'faible' : 'fort') : (pHd() < ref - 0.05 ? 'faible' : 'fort') }];
      } },

    { id: 'ph', title: 'Calculer le pH d\'un acide faible', sub: 'À partir de K<sub>A</sub> et de c (équation du second degré)',
      avail: () => !aw() ? 'Il faut un acide faible seul dans l\'eau.' : R.ca === 'hcl' ? 'HCl est un acide fort : pH = −log c directement.' : (!noProd() ? 'Il ne faut pas de produits au départ.' : ''),
      wins: () => ({ scale: 'inst', table: 'inst' }), spoil: ['ph', 'beaker', 'table', 'tau', 'qr', 'cond', 'pred', 'dist'],
      steps: () => ['Lis le pK<sub>A</sub> du couple sur l\'échelle des pK<sub>A</sub> : K<sub>A</sub> = 10<sup>−pK<sub>A</sub></sup>.',
        'Tableau d\'avancement : [A<sup>−</sup>] = [H<sub>3</sub>O<sup>+</sup>] = x et [AH] = c − x, donc K<sub>A</sub> = ' + fr('x<sup>2</sup>', 'c − x') + '.',
        'Résous x<sup>2</sup> + K<sub>A</sub>·x − K<sub>A</sub>·c = 0 et garde la solution positive.', 'pH = −log x.'],
      fields: () => {
        const Ka = Math.pow(10, -R.A.pKa), c = S.c1;
        return [
          { id: 'h', label: '[H<sub>3</sub>O<sup>+</sup>]<sub>éq</sub> =', unit: 'mol·L<sup>−1</sup>', kind: 'sf2', exp: () => (-Ka + Math.sqrt(Ka * Ka + 4 * Ka * c)) / 2 },
          { id: 'pH', label: 'pH =', kind: 'dec1', exp: v => -Math.log10(v('h')) }];
      } },

    { id: 'sens', title: 'Dans quel sens le système évolue-t-il ?', sub: 'Comparer Q<sub>r,i</sub> à K',
      avail: () => (!noProd() && Number.isFinite(R.logQi)) ? '' : 'Il faut des produits présents au départ : clique à nouveau sur « Nouvelle situation ».',
      wins: () => ({ scale: 'inst', eq: 'open', table: 'inst' }), spoil: ['qr', 'table', 'beaker', 'tau'],
      steps: () => ['Calcule les concentrations initiales de chaque espèce dissoute (n / V<sub>total</sub>, V<sub>total</sub> = ' + mL(R.V * 1000) + ').',
        'Écris Q<sub>r</sub> (sans l\'eau) et calcule Q<sub>r,i</sub>.', 'Compare Q<sub>r,i</sub> à K (fenêtre « L\'équation et sa constante K »).'],
      fields: () => [
        { id: 'Q', label: 'Q<sub>r,i</sub> =', kind: 'sf2', exp: () => Math.pow(10, R.logQi) },
        { id: 'v', label: 'Sens d\'évolution', kind: 'choice', opts: [['direct', 'Sens direct'], ['indirect', 'Sens indirect'], ['eq', 'Pas d\'évolution']], exp: () => R.sens }] },

    { id: 'ka', title: 'Retrouver le K<sub>A</sub> d\'un couple', sub: 'À partir d\'une mesure (type « acide butanoïque »)',
      avail: () => !aw() ? 'Il faut un acide faible seul dans l\'eau.' : R.ca === 'hcl' ? 'HCl est un acide fort : pas de K<sub>A</sub> mesurable dans l\'eau.' : (!noProd() ? 'Il ne faut pas de produits au départ.' : ''),
      methods: () => methodsFor(condOK()),
      wins: m => m === 'cond' ? { cond: 'inst', table: 'inst' } : { ph: 'inst', table: 'inst' }, spoil: ['scale', 'eq', 'pred', 'dist', 'qr', 'tau', 'beaker', 'ph', 'cond'],
      steps: m => [hStep(m), 'Tableau d\'avancement : [A<sup>−</sup>]<sub>f</sub> = [H<sub>3</sub>O<sup>+</sup>]<sub>f</sub> et [AH]<sub>f</sub> = c − [H<sub>3</sub>O<sup>+</sup>]<sub>f</sub>.',
        'À l\'équilibre : K<sub>A</sub> = Q<sub>r,éq</sub> = ' + fr('[H<sub>3</sub>O<sup>+</sup>]<sub>f</sub><sup>2</sup>', 'c° × (c − [H<sub>3</sub>O<sup>+</sup>]<sub>f</sub>)') + '.', 'pK<sub>A</sub> = −log K<sub>A</sub>.'],
      fields: m => [
        { id: 'h', label: '[H<sub>3</sub>O<sup>+</sup>]<sub>f</sub> =', unit: 'mol·L<sup>−1</sup>', kind: 'sf2', exp: () => measConc(m) },
        { id: 'Ka', label: 'K<sub>A</sub> =', kind: 'sf2', exp: v => v('h') * v('h') / (S.c1 - v('h')) },
        { id: 'pKa', label: 'pK<sub>A</sub> =', kind: 'dec1', exp: v => -Math.log10(v('Ka')) }] },

    { id: 'xeq', title: 'Déterminer x<sub>éq</sub> et la composition finale', sub: 'À partir d\'une mesure (type « dermatologie »)',
      avail: () => S.mode === 'acid-base' ? 'Il faut un acide ou une base seul(e) dans l\'eau.' : (aw() && R.ca === 'hcl') ? 'HCl réagit totalement : choisis une autre situation.' : (!noProd() ? 'Il ne faut pas de produits au départ.' : ''),
      methods: () => methodsFor(condOK()),
      wins: m => m === 'cond' ? { cond: 'inst', table: 'inst' } : { ph: 'inst', table: 'inst' }, spoil: ['table', 'beaker', 'tau', 'qr', 'eq', 'ph', 'cond'],
      steps: m => [xfStep(m).replace(/x<sub>f<\/sub>/g, 'x<sub>éq</sub>'), 'Complète la ligne « équilibre » du tableau : n(' + reactantSol().sp.html + ')<sub>éq</sub> = n<sub>0</sub> − x<sub>éq</sub>.'],
      fields: m => {
        const s = reactantSol();
        return [
          { id: 'x', label: 'x<sub>éq</sub> =', unit: 'mol', kind: 'sf2', exp: () => measConc(m) * R.V },
          { id: 'n', label: 'n(' + s.sp.html + ')<sub>éq</sub> =', unit: 'mol', kind: 'sf2', exp: v => s.n0 - v('x') }];
      } },

    { id: 'pred', title: 'Quelle espèce prédomine ?', sub: 'Comparer le pH au pK<sub>A</sub>',
      avail: () => { const c = R.couplesInvolved[0]; if (!c) return 'Il faut un couple acide faible / base faible.'; return Math.abs(R.pH - C.COUPLES[c].pKa) < 0.2 ? 'pH trop proche du pK<sub>A</sub> : nouvelle situation conseillée.' : ''; },
      wins: () => ({ ph: 'inst', scale: 'inst' }), spoil: ['pred', 'dist', 'beaker'],
      steps: () => { const c = C.COUPLES[R.couplesInvolved[0]]; return ['Lis le pH de la solution et le pK<sub>A</sub> du couple ' + c.acid.html + ' / ' + c.base.html + '.', 'pH &lt; pK<sub>A</sub> : la forme acide prédomine ; pH &gt; pK<sub>A</sub> : la forme basique prédomine.']; },
      fields: () => { const cid = R.couplesInvolved[0], c = C.COUPLES[cid]; return [
        { id: 'v', label: 'Espèce qui prédomine', kind: 'choice', opts: [['a', c.acid.html], ['b', c.base.html]], exp: () => R.pH < c.pKa ? 'a' : 'b' }]; } },

    { id: 'ind', title: 'Prévoir la couleur de l\'indicateur', sub: 'Comparer le pH à la zone de virage',
      avail: () => '',
      wins: () => ({ ph: 'inst', ind: 'inst' }), spoil: ['beaker', 'ind'],
      steps: () => ['Lis le pH de la solution.', 'Compare-le à la zone de virage de l\'indicateur ajouté (' + C.INDICATORS[S.ind].name + ') : avant la zone, teinte acide ; après, teinte basique ; dedans, teinte sensible.'],
      fields: () => { const d = C.INDICATORS[S.ind]; return [
        { id: 'v', label: 'Couleur de la solution', kind: 'choice', opts: [['a', d.ta], ['b', d.tb], ['s', 'teinte sensible (mélange)']], exp: () => R.pH < d.a ? 'a' : R.pH > d.b ? 'b' : 's' }]; } }
  ];
  const curTask = () => TASKS.find(t => t.id === G.task);

  /* État d'une fenêtre : open | inst (version instrument) | lock | hide */
  function stateOf(id) {
    if (!G.on) return 'open';
    if (id === 'quiz') return 'hide';
    if (G.checked) return 'open';
    const t = curTask();
    if (!t || (t.methods && !G.method)) return 'lock';
    return t.wins(G.method)[id] || 'lock';
  }
  const inst = id => stateOf(id) === 'inst';
  function lockReason(id) {
    const t = curTask();
    if (!t) return 'Choisis d\'abord une tâche dans le guide.';
    if (t.methods && !G.method) return 'Choisis d\'abord une méthode.';
    return t.spoil.includes(id) ? 'Verrouillée : elle donnerait la réponse.' : 'Verrouillée : inutile pour cette méthode.';
  }
  const LOCK = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg>';
  function applyStates() {
    PANELS.forEach(p => {
      const st = stateOf(p.id), prev = p.st;
      p.st = st;
      p.el.classList.toggle('win--locked', st === 'lock');
      p.el.classList.toggle('win--hide', st === 'hide');
      p.el.classList.toggle('win--inst', st === 'inst');
      p.plusEl.innerHTML = st === 'lock' ? LOCK : PLUS;
      p.descEl.innerHTML = st === 'lock' ? lockReason(p.id) : st === 'inst' ? p.descHTML + ' — <b>version instrument</b>' : p.descHTML;
      if ((st === 'lock' || st === 'hide') && p.open) { p.open = false; p.el.classList.remove('open'); if (p.onClose) p.onClose(); }
      else if (p.open && prev !== st) p.render(p.body, true);
    });
  }

  /* Situation tirée au hasard */
  function guidedSituation() {
    for (let k = 0; k < 300; k++) {
      const r = Math.random();
      S.mode = r < .45 ? 'acid-water' : r < .62 ? 'base-water' : 'acid-base';
      if (S.mode === 'acid-water') S.acid = Math.random() < .15 ? 'hcl' : pick(['clch2', 'hcooh', 'ch3cooh', 'c3h7', 'co2', 'nh4']);
      if (S.mode === 'base-water') S.base = pick(['nh4', 'co2', 'ch3cooh']);
      if (S.mode === 'acid-base') { S.acid = pick(C.LISTS['acid-base'].acids); S.base = pick(C.LISTS['acid-base'].bases.filter(b => b !== S.acid)); }
      S.c1 = pick(C.C_LIST.slice(3, 10)); S.c2 = pick(C.C_LIST.slice(3, 10));
      S.V1 = pick([50, 100]); S.V2 = pick([20, 50, 100]);
      S.p1 = S.p2 = 0;
      if (Math.random() < .3) {
        const t = C.compute(S);
        if (!t.P1.sp.solvent) S.p1 = pick(C.N_LIST.slice(4, 12));
        if (!t.P2.sp.solvent) S.p2 = pick(C.N_LIST.slice(4, 12));
      }
      S.ind = Math.floor(Math.random() * C.INDICATORS.length);
      const t = C.compute(S);
      if (!noProd() && (!Number.isFinite(t.logQi) || Math.abs(t.logQi - t.logK) < 0.5)) continue;
      const d = C.INDICATORS[S.ind];
      if (Math.abs(t.pH - d.a) < .2 || Math.abs(t.pH - d.b) < .2) continue;
      return;
    }
  }

  function freeze(on) {
    document.querySelectorAll('.setup input, .setup select, .setup button').forEach(e => { e.disabled = on; });
    $('.setup').classList.toggle('frozen', on);
    $('#prod').hidden = on && noProd();
    if (on && !noProd()) $('#prod').open = true;
    $('#random').hidden = G.on;                 // en mode guidé, on garde la situation (« Nouvelle situation » pour en tirer une autre)
    $('#lockBtn').hidden = !(G.on && G.edit);
  }
  function startGuided() {
    Object.assign(G, { on: true, edit: false, mod: false, task: null, method: null, checked: false, inputs: {}, fields: null, res: null });
    G.n++;
    guidedSituation();
    syncControls(); update(true);
    freeze(true);
    applyStates(); renderGuide();
    $('#guideBtn').textContent = 'Nouvelle situation';
  }
  function stopGuided() {
    G.on = false; G.edit = false; freeze(false);
    $('#guideBtn').textContent = 'Mode guidé';
    applyStates(); renderGuide(); update(true);
  }
  /* Modifier la situation tirée : les réglages se débloquent, puis « Bloquer » recalcule les tâches et les valeurs attendues */
  function editSituation() {
    Object.assign(G, { edit: true, task: null, method: null, checked: false, inputs: {}, fields: null, res: null });
    freeze(false);
    applyStates(); renderGuide(); renderSummary();
    if (matchMedia('(max-width: 820px)').matches) { document.body.classList.add('sheet-setup'); dockLabel(); }
  }
  function lockSituation() {
    Object.assign(G, { edit: false, mod: true, task: null, method: null, checked: false, inputs: {}, fields: null, res: null });
    document.body.classList.remove('sheet-setup');
    update(true); freeze(true);               // update recrée les curseurs des produits : on bloque après
    applyStates(); renderGuide();
  }
  function selectTask(id) {
    const t = TASKS.find(x => x.id === id);
    const ms = t.methods ? t.methods() : null;
    Object.assign(G, { task: id, method: ms && ms.length === 1 ? ms[0] : null, checked: false, inputs: {}, res: null });
    G.autofocus = true;
    G.fields = (!t.methods || G.method) ? t.fields(G.method) : null;
    applyStates(); renderGuide(); renderSummary();
  }
  function selectMethod(m) {
    Object.assign(G, { method: m, checked: false, inputs: {}, res: null });
    G.autofocus = true;
    G.fields = curTask().fields(m);
    applyStates(); renderGuide();
  }

  /* Vérification : 2 chiffres significatifs, ±1 sur le 2e chiffre (pH et pK_A : ±0,1) */
  function parseNum(m, e) {
    m = String(m == null ? '' : m).trim().replace(/\s/g, '').replace(',', '.').replace(/[−–]/g, '-');
    if (m === '' || !/^[-+]?(\d+\.?\d*|\.\d+)$/.test(m)) return NaN;
    let ee = String(e == null ? '' : e).trim().replace(/[−–]/g, '-');
    if (ee === '') ee = '0';
    if (!/^[-+]?\d+$/.test(ee)) return NaN;
    return Number(m) * Math.pow(10, +ee);
  }
  function okSf2(s, v) {
    if (!Number.isFinite(s) || !Number.isFinite(v)) return false;
    const v2 = sig(v, 2);
    if (v2 === 0) return Math.abs(s) < 1e-30;
    const unit = Math.pow(10, Math.floor(Math.log10(Math.abs(v2))) - 1);
    return Math.abs(s - v2) <= unit * 1.0001;
  }
  const okDec1 = (s, v) => Number.isFinite(s) && Number.isFinite(v) && Math.abs(s - Math.round(v * 10) / 10) <= 0.1001;
  function check() {
    const fs = G.fields, exact = {}, stud = {}, ok = {};
    fs.forEach(f => { exact[f.id] = f.kind === 'choice' ? f.exp() : f.exp(id => exact[id]); });
    fs.forEach(f => {
      const inp = G.inputs[f.id] || {};
      if (f.kind === 'choice') { ok[f.id] = inp.c === exact[f.id]; return; }
      const s = f.kind === 'dec1' ? parseNum(inp.m, '') : parseNum(inp.m, inp.e);
      stud[f.id] = s;
      const chain = f.exp(id => ok[id] ? stud[id] : exact[id]);   // tient compte des arrondis de l'élève
      const t = f.kind === 'dec1' ? okDec1 : okSf2;
      ok[f.id] = t(s, exact[f.id]) || t(s, chain);
    });
    G.res = { exact, ok, score: fs.filter(f => ok[f.id]).length };
    G.checked = true;
    applyStates(); renderGuide(); renderSummary();
  }
  function expText(f, v) {
    if (f.kind === 'choice') return f.opts.find(o => o[0] === v)[1];
    if (f.kind === 'dec1') return dec(Math.round(v * 10) / 10, 1);
    return sci(v, 2) + (f.unit ? ' ' + f.unit : '');
  }

  function renderGuide() {
    const el = $('#guide');
    el.hidden = !G.on;
    if (!G.on) { el.innerHTML = ''; return; }
    const t = curTask();
    let html = '<div class="guide__head"><span class="guide__badge">Mode guidé</span><span class="note">Situation n° ' + G.n + (G.mod ? ' (modifiée)' : '') + ' — les données sont <span class="pc-only">dans la colonne de gauche</span><span class="tel-only">en haut de la page (ou bouton « Données » en bas)</span>.</span>' +
      (G.edit ? '' : '<button type="button" class="btn btn--small" id="g-edit">Modifier la situation</button>') +
      '<button type="button" class="btn btn--small" id="g-quit">Quitter le mode guidé</button></div>';
    if (G.edit) {
      html += '<p class="guide__ask">Modifie les réglages <span class="pc-only">dans la colonne de gauche</span><span class="tel-only">(bouton « Réglages » en bas)</span>, puis bloque la situation : les tâches possibles et les valeurs attendues seront recalculées.</p>' +
        '<div class="row"><button type="button" class="btn btn--accent" id="g-lock">Bloquer</button></div>';
    } else if (!t) {
      html += '<p class="guide__ask">Choisis une tâche :</p><div class="tasks">' + TASKS.map((x, i) => {
        const why = x.avail();
        return '<button type="button" class="task" data-t="' + x.id + '"' + (why ? ' disabled' : '') + '><span class="task__n">' + (i + 1) + '</span><span><b>' + x.title + '</b><span class="task__sub">' + (why || x.sub) + '</span></span></button>';
      }).join('') + '</div>';
    } else {
      html += '<div class="guide__task"><b>' + t.title + '</b> <span class="note">' + t.sub + '</span> <button type="button" class="linkbtn" id="g-change">Changer de tâche</button></div>';
      const ms = t.methods ? t.methods() : null;
      if (ms && ms.length > 1) html += '<div class="meth"><span>Méthode :</span>' + ms.map(m => '<button type="button" data-m="' + m + '" class="' + (G.method === m ? 'on' : '') + '"' + (G.checked ? ' disabled' : '') + '>' + METHOD[m] + '</button>').join('') + '</div>';
      if (!t.methods || G.method) {
        html += '<ol class="steps">' + t.steps(G.method).map(s => '<li>' + s + '</li>').join('') + '</ol>';
        html += '<div class="fields">' + G.fields.map(f => fieldHTML(f)).join('') + '</div>';
        if (!G.checked) html += '<div class="row"><button type="button" class="btn btn--accent" id="g-check">Vérifier</button><span class="note">Réponses à 2 chiffres significatifs (pH et pK<sub>A</sub> : 1 décimale). Écris 3,9 × 10<sup>−4</sup> en tapant 3,9 puis −4.</span></div>';
        else html += '<div class="guide__res"><span class="score">' + G.res.score + ' / ' + G.fields.length + '</span> ' + (G.res.score === G.fields.length ? 'Bravo, tout est juste !' : 'Regarde les valeurs attendues ci-dessus.') +
          '<br><span class="note">Toutes les fenêtres sont maintenant déverrouillées : compare avec ton raisonnement. « Nouvelle situation » pour recommencer.</span>' +
          ' <button type="button" class="linkbtn" id="g-again">Refaire une autre tâche sur cette situation</button></div>';
      } else html += '<p class="guide__ask">Choisis la méthode : elle détermine les fenêtres disponibles.</p>';
    }
    el.innerHTML = html;
    $('#g-quit', el).addEventListener('click', stopGuided);
    const ed = $('#g-edit', el); if (ed) ed.addEventListener('click', editSituation);
    const lk = $('#g-lock', el); if (lk) lk.addEventListener('click', lockSituation);
    el.querySelectorAll('.task').forEach(b => b.addEventListener('click', () => selectTask(b.dataset.t)));
    const ch = $('#g-change', el); if (ch) ch.addEventListener('click', () => { Object.assign(G, { task: null, method: null, checked: false, fields: null, res: null, inputs: {} }); applyStates(); renderGuide(); renderSummary(); });
    const ag = $('#g-again', el); if (ag) ag.addEventListener('click', () => { Object.assign(G, { task: null, method: null, checked: false, fields: null, res: null, inputs: {} }); applyStates(); renderGuide(); renderSummary(); update(false); });
    el.querySelectorAll('.meth button').forEach(b => b.addEventListener('click', () => selectMethod(b.dataset.m)));
    const ck = $('#g-check', el); if (ck) ck.addEventListener('click', check);
    el.querySelectorAll('.fld').forEach(fe => {
      const id = fe.dataset.f, inp = G.inputs[id] = G.inputs[id] || {};
      fe.querySelectorAll('input').forEach(i => {
        i.addEventListener('input', () => { inp[i.dataset.k] = i.value; });
        if (i.type === 'number') i.addEventListener('wheel', e => { if (document.activeElement === i) e.preventDefault(); }, { passive: false });
      });
      fe.querySelectorAll('.opts button').forEach(b => b.addEventListener('click', () => { if (G.checked) return; inp.c = b.dataset.v; G.focus = [id, b.dataset.v]; renderGuide(); }));
    });
    // Navigation au clavier : ← → d'une case à l'autre, ↑ ↓ d'une ligne à l'autre, Entrée = vérifier
    const rows = [...el.querySelectorAll('.fld')].map(fe => [...fe.querySelectorAll('input:not([disabled]), .opts button:not([disabled])')]).filter(r => r.length);
    const flat = rows.flat();
    flat.forEach(ctrl => ctrl.addEventListener('keydown', e => {
      const r = rows.findIndex(row => row.includes(ctrl)), c = rows[r].indexOf(ctrl), isIn = ctrl.tagName === 'INPUT' && ctrl.selectionStart !== null;
      let target = null;
      if (e.key === 'ArrowRight' && (!isIn || (ctrl.selectionStart === ctrl.value.length && ctrl.selectionEnd === ctrl.value.length))) target = flat[flat.indexOf(ctrl) + 1];
      else if (e.key === 'ArrowLeft' && (!isIn || (ctrl.selectionStart === 0 && ctrl.selectionEnd === 0))) target = flat[flat.indexOf(ctrl) - 1];
      else if (e.key === 'ArrowDown') target = rows[r + 1] && rows[r + 1][Math.min(c, rows[r + 1].length - 1)];
      else if (e.key === 'ArrowUp') target = rows[r - 1] && rows[r - 1][Math.min(c, rows[r - 1].length - 1)];
      else if (e.key === 'Enter' && ctrl.tagName === 'INPUT' && ck) { e.preventDefault(); check(); return; }
      if (e.key.startsWith('Arrow') && (e.key === 'ArrowUp' || e.key === 'ArrowDown' || target)) e.preventDefault();
      if (target) { target.focus(); if (target.select) target.select(); }
    }));
    if (G.focus) { const [fid, v] = G.focus; const b = el.querySelector('.fld[data-f="' + fid + '"] button[data-v="' + v + '"]'); if (b) b.focus(); G.focus = null; }
    else if (G.autofocus && flat[0]) { flat[0].focus({ preventScroll: true }); }
    G.autofocus = false;
  }
  function fieldHTML(f) {
    const inp = G.inputs[f.id] || {}, done = G.checked, ok = done && G.res.ok[f.id];
    const mark = done ? '<span class="mark ' + (ok ? 'mark--ok' : 'mark--ko') + '">' + (ok ? '✓' : '✗') + '</span>' : '';
    const exp = done && !ok ? '<span class="expv">Attendu : ' + expText(f, G.res.exact[f.id]) + '</span>' : (done ? '<span class="expv expv--ok">' + expText(f, G.res.exact[f.id]) + '</span>' : '');
    const dis = done ? ' disabled' : '';
    const esc = v => (v == null ? '' : String(v).replace(/"/g, '&quot;'));
    let ctl;
    if (f.kind === 'choice') ctl = '<span class="opts">' + f.opts.map(([v, l]) => {
      let cls = inp.c === v ? 'sel' : '';
      if (done) { if (v === G.res.exact[f.id]) cls = 'good'; else if (inp.c === v) cls = 'bad'; }
      return '<button type="button" data-v="' + v + '" class="' + cls + '"' + dis + '>' + l + '</button>';
    }).join('') + '</span>';
    else if (f.kind === 'dec1') ctl = '<input class="in-m" data-k="m" inputmode="decimal" value="' + esc(inp.m) + '"' + dis + '>';
    else ctl = '<input class="in-m" data-k="m" inputmode="decimal" value="' + esc(inp.m) + '"' + dis + '> × 10<sup><input class="in-e" data-k="e" type="number" step="1" value="' + esc(inp.e) + '"' + dis + '></sup>' + (f.unit ? ' <span class="unit">' + f.unit + '</span>' : '');
    return '<div class="fld q" data-f="' + f.id + '"><label>' + f.label + '</label>' + ctl + mark + exp + '</div>';
  }

  /* Colonne de gauche en mode guidé : seulement les données */
  function renderData() {
    const li = [];
    if (S.mode !== 'base-water') li.push('<b>' + C.COUPLES[R.ca].acid.sol + '</b><br>c<sub>A</sub> = ' + sci(S.c1) + ' mol·L<sup>−1</sup> ; V<sub>A</sub> = ' + mL(S.V1));
    if (S.mode !== 'acid-water') li.push('<b>' + C.COUPLES[R.cb].base.sol + '</b><br>c<sub>B</sub> = ' + sci(S.c2) + ' mol·L<sup>−1</sup> ; V<sub>B</sub> = ' + mL(S.V2));
    if (S.p1) li.push('Présent au départ : n(' + R.P1.sp.html + ') = ' + sci(S.p1) + ' mol');
    if (S.p2) li.push('Présent au départ : n(' + R.P2.sp.html + ') = ' + sci(S.p2) + ' mol');
    li.push('Volume total : V = ' + mL(R.V * 1000));
    if (G.task === 'ind') li.push('Indicateur ajouté : ' + C.INDICATORS[S.ind].name);
    li.push('K<sub>e</sub> = 1,0 × 10<sup>−14</sup> ; c° = 1 mol·L<sup>−1</sup> (25 °C)');
    $('#summary').innerHTML = '<h2>Données de la situation</h2><ul class="data">' + li.map(x => '<li>' + x + '</li>').join('') + '</ul>' +
      '<p class="note">Les pK<sub>A</sub>, le pH, σ… se lisent dans les fenêtres déverrouillées.</p>';
  }

  /* ----- Versions « instrument » des fenêtres (données sans conclusion) ----- */
  function renderPHInst(body) {
    const X = p => 20 + p / 14 * 460, ph = pHd();
    body.innerHTML = '<div class="row" style="gap:18px;align-items:flex-end"><div><span class="note">pH-mètre</span><div class="big">' + dec(ph, 2) + '</div></div></div>' +
      '<svg viewBox="0 0 500 64" width="100%"><defs><linearGradient id="phg2">' + phGradient() + '</linearGradient></defs><rect x="20" y="16" width="460" height="18" rx="9" fill="url(#phg2)"/>' +
      Array.from({ length: 15 }, (_, i) => '<text x="' + X(i) + '" y="52" font-size="10" text-anchor="middle" fill="#5E6A76">' + i + '</text>').join('') +
      '<path d="M' + X(Math.max(0, Math.min(14, ph))) + ' 12 l-7 -10 h14 z" fill="#2E3A46"/><path d="M' + X(Math.max(0, Math.min(14, ph))) + ' 14v22" stroke="#2E3A46" stroke-width="3"/></svg>' +
      retenir('pH = −log([H<sub>3</sub>O<sup>+</sup>]/c°) ⇔ [H<sub>3</sub>O<sup>+</sup>] = c° × 10<sup>−pH</sup> ; [HO<sup>−</sup>] = K<sub>e</sub> / [H<sub>3</sub>O<sup>+</sup>].');
  }
  function renderEqInst(body) {
    body.innerHTML = '<div class="eqline">' + eqHTML(true) + '</div>' +
      '<p>Acide qui réagit : ' + R.R1.sp.html + ' (couple ' + C.COUPLES[R.ca].label + ')<br>Base qui réagit : ' + R.R2.sp.html + ' (couple ' + C.COUPLES[R.cb].label + ')</p>' +
      '<p class="note">La constante K n\'est pas affichée : calcule-la avec les pK<sub>A</sub> de l\'échelle.</p>' +
      retenir('K = 10<sup>pK<sub>A</sub>(base) − pK<sub>A</sub>(acide)</sup>. K &gt; 10<sup>4</sup> : quasi totale ; 10<sup>−4</sup> &lt; K &lt; 10<sup>4</sup> : équilibre ; K &lt; 10<sup>−4</sup> : très limitée.');
  }
  function renderTableInst(body) {
    const cols = [R.R1, R.R2, R.P1, R.P2];
    const cell = (s, sym) => {
      if (s.n0 === null) return '<span class="solv">' + (s.side === 'R' ? 'excès' : 'solvant') + '</span>';
      if (sym === null) return sci(s.n0, 2);
      const base = s.n0 ? sci(s.n0, 2) : '';
      return s.side === 'R' ? base + ' − ' + sym : (base ? base + ' + ' + sym : sym);
    };
    const row = (lab, av, sym) => '<tr><td>' + lab + '</td><td>' + av + '</td>' + cols.map(s => '<td>' + cell(s, sym) + '</td>').join('') + '</tr>';
    body.innerHTML = '<table class="tav"><thead><tr><th colspan="2">Équation</th><th colspan="4">' + eqHTML(true) + '</th></tr>' +
      '<tr><th>État</th><th>Avancement</th>' + cols.map(s => '<th>' + s.sp.html + '</th>').join('') + '</tr></thead><tbody>' +
      row('État initial', 'x = 0', null) + row('En cours', 'x', 'x') +
      row('Final si la réaction était totale', 'x<sub>max</sub>', 'x<sub>max</sub>') + row('État final (équilibre)', 'x<sub>éq</sub>', 'x<sub>éq</sub>') +
      '</tbody></table><p class="note">Quantités en mol. À toi de trouver x<sub>max</sub> et x<sub>éq</sub>.</p>' +
      retenir('x<sub>max</sub> : le réactif limitant est entièrement consommé. x<sub>éq</sub> se détermine grâce à une mesure (pH, conductivité…).');
  }
  function renderCondInst(body) {
    const ions = speciesOrder().filter(k => (R.amounts[k] || 0) > 0 && C.species(k).lambda);
    body.innerHTML = '<div class="row" style="gap:18px;align-items:flex-end"><div><span class="note">Conductimètre</span><div class="big">' + sci(sigmaMeas(), 3) + ' <span style="font-size:1.1rem">mS·m<sup>−1</sup></span></div></div></div>' +
      '<table class="ions" style="max-width:520px"><thead><tr><th>Ion</th><th>λ (mS·m<sup>2</sup>·mol<sup>−1</sup>)</th></tr></thead><tbody>' +
      ions.map(k => '<tr><td>' + C.species(k).html + '</td><td>' + dec(C.species(k).lambda, 2) + '</td></tr>').join('') + '</tbody></table>' +
      '<p class="note">On néglige la contribution des ions HO<sup>−</sup> en solution acide. 1 mS = 10<sup>−3</sup> S ; 1 mL = 10<sup>−6</sup> m<sup>3</sup>.</p>' +
      retenir('σ = Σ λ<sub>i</sub> × [X<sub>i</sub>] avec σ en S·m<sup>−1</sup>, λ en S·m<sup>2</sup>·mol<sup>−1</sup> et [X<sub>i</sub>] en <b>mol·m<sup>−3</sup></b>.');
  }
  function renderIndInst(body) {
    const rgb = c => 'rgb(' + c.join(',') + ')', sw = c => '<span class="dot" style="display:inline-block;vertical-align:middle;width:14px;height:14px;border-radius:50%;border:1px solid #aaa;background:' + rgb(c) + '"></span> ';
    body.innerHTML = '<p>Indicateur ajouté : <b>' + C.INDICATORS[S.ind].name + '</b></p>' +
      '<table class="ions" style="max-width:640px"><thead><tr><th>Indicateur</th><th>Teinte acide</th><th>Zone de virage</th><th>Teinte basique</th></tr></thead><tbody>' +
      C.INDICATORS.map((d, i) => '<tr' + (i === S.ind ? ' style="background:#FFF6DD"' : '') + '><td>' + d.name + '</td><td>' + sw(d.ca) + d.ta + '</td><td>' + dec(d.a, 1) + ' – ' + dec(d.b, 1) + '</td><td>' + sw(d.cb) + d.tb + '</td></tr>').join('') + '</tbody></table>' +
      retenir('Avant la zone de virage : teinte acide ; après : teinte basique ; dans la zone : teinte sensible (mélange des deux).');
  }

  /* ---------- Construction des fenêtres ---------- */
  const PANELS = [
    { id: 'beaker', icon: 'beaker', title: 'Le bécher', desc: 'Les espèces chimiques présentes, particule par particule', render: renderBeaker, onClose: () => Beaker.stop() },
    { id: 'eq', icon: 'eq', title: 'L\'équation et sa constante K', desc: 'Les deux couples, K = 10^(pKa₂ − pKa₁), totale ou équilibre ?', render: renderEq },
    { id: 'table', icon: 'table', title: 'Le tableau d\'avancement', desc: 'État initial, x, x_max et x_éq', render: renderTable },
    { id: 'qr', icon: 'q', title: 'Le quotient de réaction Q_r', desc: 'Fais avancer la réaction et compare Q_r à K', render: renderQr },
    { id: 'tau', icon: 'tau', title: 'Le taux d\'avancement τ', desc: 'τ = x_éq / x_max : totale ou non ?', render: renderTau },
    { id: 'ph', icon: 'ph', title: 'Le pH', desc: 'pH, [H₃O⁺], [HO⁻] et produit ionique de l\'eau', render: renderPH },
    { id: 'scale', icon: 'scale', title: 'L\'échelle des pKa', desc: 'Classer les acides et les bases selon leur force', render: renderScale },
    { id: 'pred', icon: 'pred', title: 'Les diagrammes de prédominance', desc: 'Quelle forme domine au pH de la solution ?', render: renderPred },
    { id: 'dist', icon: 'dist', title: 'Le diagramme de distribution', desc: 'Pourcentages de l\'acide et de sa base selon le pH', render: renderDist },
    { id: 'cond', icon: 'cond', title: 'La conductivité (loi de Kohlrausch)', desc: 'σ = Σ λᵢ [Xᵢ] ion par ion', render: renderCond },
    { id: 'ind', icon: 'ind', title: 'L\'indicateur coloré', desc: 'Couleur de la solution et zone de virage', render: renderInd },
    { id: 'quiz', icon: 'quiz', title: 'Prédis puis vérifie', desc: 'Teste tes prévisions sur la réaction choisie', render: renderQuiz }
  ];
  function setOpen(p, open) {
    if (open && p.st && p.st !== 'open' && p.st !== 'inst') { p.el.animate([{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 220 }); return; }
    if (p.open === open) return;
    p.open = open; p.el.classList.toggle('open', open);
    p.head.setAttribute('aria-expanded', open);
    if (open) p.render(p.body, false);
    else if (p.onClose) p.onClose();
  }
  function buildPanels() {
    PANELS.forEach((p, i) => {
      const el = document.createElement('section');
      el.className = 'win win--' + p.id; el.id = 'win-' + p.id;
      el.innerHTML = '<button type="button" class="win__head" aria-expanded="false"><span class="win__ico">' + ICON[p.icon] + '</span>' +
        '<span class="win__txt"><span class="win__title">' + p.title.replace('Q_r', 'Q<sub>r</sub>') + '</span><span class="win__desc">' + p.desc.replace(/x_max/g, 'x<sub>max</sub>').replace(/x_éq/g, 'x<sub>éq</sub>').replace(/Q_r/g, 'Q<sub>r</sub>') + '</span></span>' +
        '<span class="win__plus" aria-hidden="true">' + PLUS + '</span></button><div class="win__body"></div>';
      $('#colA').appendChild(el);
      p.el = el; p.head = $('.win__head', el); p.body = $('.win__body', el); p.open = false;
      p.descEl = $('.win__desc', el); p.plusEl = $('.win__plus', el); p.descHTML = p.descEl.innerHTML;
      p.head.addEventListener('click', () => setOpen(p, !p.open));
    });
  }

  /* ---------- Démarrage ---------- */
  buildPanels();
  bindControls();
  bindDock();
  syncControls();
  update(true);
  if (location.hash === '#tout') PANELS.forEach(p => setOpen(p, true));
})();
