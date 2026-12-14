/* ===== Les Titrages : interface ===== */
(function () {
  'use strict';
  const C = window.Chem, T = window.Titr;
  const $ = (s, r = document) => r.querySelector(s);
  const pick = a => a[Math.floor(Math.random() * a.length)];

  /* ---------- Formatage des nombres (à la française) ---------- */
  const dec = (v, d) => v.toFixed(d).replace('.', ',').replace(/^-/, '−');
  function sci(v, s = 2) {
    if (v === null || v === undefined || Number.isNaN(v)) return '—';
    if (v === 0) return '0';
    let e = Math.floor(Math.log10(Math.abs(v)));
    let m = +(v / Math.pow(10, e)).toFixed(s - 1);
    if (Math.abs(m) >= 10) { m /= 10; e++; }
    if (e >= -2 && e <= 2) return dec(v, Math.max(0, s - 1 - e));
    return dec(m, s - 1) + ' × 10<sup>' + (e < 0 ? '−' : '') + Math.abs(e) + '</sup>';
  }
  const sig = (v, s) => v === 0 ? 0 : +v.toPrecision(s);
  const fr = (a, b) => '<span class="fr"><span>' + a + '</span><span>' + b + '</span></span>';
  const mL = (v, d = 1) => dec(v, d) + ' mL';
  const unitOf = g => g === 'ph' ? '' : g === 'cond' ? ' mS·m<sup>−1</sup>' : '';
  const fmtVal = (v, g) => g === 'ph' ? dec(v, 2) : g === 'cond' ? dec(v, v < 100 ? 1 : 0) : dec(v, 3);
  const GNAME = { ph: 'pH', cond: 'σ', abs: 'A', col: 'couleur' };
  const SUIVI = { ph: 'pH-métrie', cond: 'Conductimétrie', abs: 'Absorbance', col: 'Couleur' };
  const retenir = html => '<div class="retenir"><b>À retenir.</b> ' + html + '</div>';
  const isPhone = () => matchMedia('(max-width: 820px)').matches;

  /* ---------- État ---------- */
  const VMAX = 25;                                           // burette de 25 mL
  const C0_LIST = [1e-3, 2e-3, 5e-3, 1e-2, 2e-2, 5e-2, 0.1, 0.2, 0.5];
  const V0_LIST = [5, 10, 20, 25];
  const VEAU_LIST = [0, 10, 20, 40, 50, 100, 150, 200];
  const S = { act: 'titr', reac: 'ch3cooh', suivi: 'ph', c0: 0.1, V0: 10, ct: 0.1, Veau: 0, ind: 3, thiod: false,
              Vv: 0, pts: [], tools: {}, etal: 'e131', cS: 6e-6, etool: true };
  const R = () => T.REAC[S.reac];
  const VE = () => T.veq(S);
  const meas = V => T.state(S, V);
  /* Constructions graphiques mises en cache (elles ne dépendent que des réglages du titrage) */
  const memo = {};
  function cached(name, fn) {
    const k = name + '|' + [S.reac, S.suivi, S.c0, S.V0, S.ct, S.Veau].join('|');
    if (!(k in memo)) memo[k] = fn();
    return memo[k];
  }
  const tanC = () => cached('tan', () => T.tangents(S, VMAX));
  const linesC = () => cached('lines', () => T.twoLines(S, VMAX));
  const derC = () => cached('der', () => T.derivative(S, VMAX, 0.1));

  /* Bruit de mesure (mode guidé seulement) */
  function noisy(V, g, i) {
    const v = T.value(meas(V), g);
    if (!G.on) return v;
    const n = T.noise(G.seed, i);
    return g === 'ph' ? v + 0.02 * n : g === 'cond' ? v * (1 + 0.006 * n) : Math.max(0, v + 0.006 * n);
  }

  /* ---------- Graphiques ---------- */
  function niceAxis(max, n = 6) {
    const raw = max / n, p = Math.pow(10, Math.floor(Math.log10(raw)));
    let lead = 10; for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= raw - 1e-12) { lead = m; break; }
    const step = lead * p, minor = step / (lead === 2 ? 4 : 5);
    return { max: Math.ceil(max * 1.04 / step) * step, step, minor };
  }
  const yAxisFor = (g, maxV) => g === 'ph' ? { min: 0, max: 14, step: 1, minor: 0.5, lab: 2 } : Object.assign({ min: 0 }, niceAxis(maxV));
  function decimalsOf(step) { return step >= 1 ? 0 : Math.min(4, Math.ceil(-Math.log10(step) - 1e-9)); }
  /* o : { x0, x1, xs (pas principal), xm (secondaire), xl (pas des nombres), y0, y1, ys, ym, yl, xLab, yLab, W, H, draw(X, Y) } */
  function plot(o) {
    const W = o.W || 720, H = o.H || 400, L = 60, Rm = 18, Tm = 16, B = 50, pw = W - L - Rm, ph = H - Tm - B;
    const X = x => L + (x - o.x0) / (o.x1 - o.x0) * pw, Y = y => Tm + ph - (y - o.y0) / (o.y1 - o.y0) * ph;
    const id = 'c' + Math.random().toString(36).slice(2, 8);
    let s = '<svg class="plot" viewBox="0 0 ' + W + ' ' + H + '" data-map="' + [L, Tm, pw, ph].join(',') + '" role="img">' +
      '<defs><clipPath id="' + id + '"><rect x="' + L + '" y="' + Tm + '" width="' + pw + '" height="' + ph + '"/></clipPath></defs>' +
      '<rect x="' + L + '" y="' + Tm + '" width="' + pw + '" height="' + ph + '" fill="#fff"/>';
    const xl = o.xl || o.xs, yl = o.yl || o.ys, dx = decimalsOf(xl), dy = decimalsOf(yl);
    const near = (v, st) => Math.abs(v / st - Math.round(v / st)) < 1e-6;
    for (let x = o.x0; x <= o.x1 + 1e-9; x += o.xm) s += '<line x1="' + X(x) + '" x2="' + X(x) + '" y1="' + Tm + '" y2="' + (Tm + ph) + '" class="' + (near(x, o.xs) ? 'gM' : 'gm') + '"/>';
    for (let y = o.y0; y <= o.y1 + 1e-9; y += o.ym) s += '<line y1="' + Y(y) + '" y2="' + Y(y) + '" x1="' + L + '" x2="' + (L + pw) + '" class="' + (near(y, o.ys) ? 'gM' : 'gm') + '"/>';
    for (let x = o.x0; x <= o.x1 + 1e-9; x += xl) s += '<text x="' + X(x) + '" y="' + (Tm + ph + 18) + '" text-anchor="middle" class="tk">' + dec(x, dx) + '</text>';
    for (let y = o.y0; y <= o.y1 + 1e-9; y += yl) s += '<text x="' + (L - 7) + '" y="' + (Y(y) + 4.5) + '" text-anchor="end" class="tk">' + dec(y, dy) + '</text>';
    s += '<rect x="' + L + '" y="' + Tm + '" width="' + pw + '" height="' + ph + '" fill="none" class="ax"/>';
    s += '<text x="' + (L + pw) + '" y="' + (H - 8) + '" text-anchor="end" class="al">' + o.xLab + '</text>';
    s += '<text x="' + (L + 6) + '" y="' + (Tm + 16) + '" class="al al--y">' + o.yLab + '</text>';
    s += '<g clip-path="url(#' + id + ')">' + o.draw(X, Y) + '</g><g class="ruler"></g></svg>';
    return s;
  }
  const pathOf = (pts, X, Y) => 'M' + pts.map(p => X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('L');
  const curveSvg = (pts, X, Y, cls = 'cv') => '<path d="' + pathOf(pts, X, Y) + '" class="' + cls + '"/>';
  const dotsSvg = (pts, X, Y, cls = 'pt') => pts.map(p => '<circle cx="' + X(p[0]).toFixed(1) + '" cy="' + Y(p[1]).toFixed(1) + '" r="3.6" class="' + cls + '"/>').join('');
  const lineSvg = (l, xa, xb, X, Y, cls) => '<line x1="' + X(xa) + '" y1="' + Y(l.a * xa + l.b) + '" x2="' + X(xb) + '" y2="' + Y(l.a * xb + l.b) + '" class="' + cls + '"/>';
  const vAxisOpts = (g, ymax, W, H) => {
    const ya = yAxisFor(g, ymax);
    return { x0: 0, x1: VMAX, xs: 1, xm: 0.5, xl: 2, y0: ya.min, y1: ya.max, ys: ya.step, ym: ya.minor, yl: ya.lab || ya.step,
      xLab: 'V versé (mL)', yLab: g === 'ph' ? 'pH' : g === 'cond' ? 'σ (mS·m⁻¹)' : 'A', W, H };
  };
  function modelCurve(g, step = 0.05) { const pts = []; for (let V = 0; V <= VMAX + 1e-9; V += step) pts.push([V, T.value(meas(V), g)]); return pts; }
  const maxOf = pts => Math.max(...pts.map(p => p[1]));

  /* Repères en pointillés quand on touche un graphique (sans valeur affichée : la lecture reste à faire) */
  function bindRulers(root) {
    root.querySelectorAll('svg.plot').forEach(svg => svg.addEventListener('click', e => {
      const [L, Tm, pw, ph] = svg.dataset.map.split(',').map(Number);
      const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      const p = pt.matrixTransform(svg.getScreenCTM().inverse());
      const g = $('.ruler', svg);
      if (p.x < L || p.x > L + pw || p.y < Tm || p.y > Tm + ph) { g.innerHTML = ''; return; }
      g.innerHTML = '<line x1="' + L + '" y1="' + p.y + '" x2="' + p.x + '" y2="' + p.y + '" class="rl"/><line x1="' + p.x + '" y1="' + p.y + '" x2="' + p.x + '" y2="' + (Tm + ph) + '" class="rl"/><circle cx="' + p.x + '" cy="' + p.y + '" r="4" class="rp"/>';
    }));
  }
  const RULER_HINT = '<p class="note">Touche le graphique pour tracer des repères en pointillés jusqu\'aux axes (touche en dehors pour les effacer).</p>';

  /* ---------- Réglages ---------- */
  const setRange = (id, list, val) => { const el = $('#' + id); el.max = list.length - 1; el.value = Math.max(0, list.indexOf(val)); };
  function defaultsFor(reac, suivi) {
    const r = T.REAC[reac], t = T.TITRANTS[r.titrant];
    S.ct = r.kind === 'ab' ? 0.1 : r.id === 'fe' ? (suivi === 'abs' ? 1e-3 : 5e-3) : 1e-2;
    if (!t.cList.includes(S.ct)) S.ct = t.cList[2];
    S.c0 = r.kind === 'ab' ? 0.1 : r.id === 'fe' ? (suivi === 'abs' ? 5e-3 : 2e-2) : S.ct / 2;
    S.V0 = 10;
    S.Veau = suivi === 'cond' ? 150 : suivi === 'abs' ? 100 : 0;        // beaucoup d'eau : dilution négligeable, portions de droites
    S.thiod = false;
  }
  function syncControls() {
    const r = R(), t = T.TITRANTS[r.titrant];
    document.querySelectorAll('#act button').forEach(b => b.classList.toggle('on', b.dataset.act === S.act));
    $('#setTitr').hidden = S.act !== 'titr'; $('#setEtal').hidden = S.act !== 'etal';
    $('#reac').value = S.reac;
    document.querySelectorAll('#suivi button').forEach(b => { b.classList.toggle('on', b.dataset.s === S.suivi); b.disabled = !r.suivis.includes(b.dataset.s) || G.frozen; });
    $('#titreName').innerHTML = T.titreSp(r).sol || T.titreSp(r).html;
    $('#titrantName').textContent = t.sol;
    setRange('c0', C0_LIST, S.c0); setRange('V0', V0_LIST, S.V0); setRange('ct', t.cList, S.ct); setRange('Veau', VEAU_LIST, S.Veau);
    $('#indRow').hidden = !(S.suivi === 'col' && r.kind === 'ab');
    $('#thiodRow').hidden = !(S.suivi === 'col' && r.id === 'i2');
    $('#ind').value = S.ind; $('#thiod').checked = S.thiod;
    $('#etal').value = S.etal;
    const e = T.ETAL[S.etal];
    $('#cS').max = 8; $('#cS').value = Math.round((S.cS - e.sample[0]) / (e.sample[1] - e.sample[0]) * 8);
  }
  function bindControls() {
    $('#reac').innerHTML = T.REACTIONS.map(r => '<option value="' + r.id + '">' + r.label + '</option>').join('');
    $('#ind').innerHTML = T.INDICATORS.map((d, i) => '<option value="' + i + '">' + d.name + ' (' + dec(d.a, 1) + ' – ' + dec(d.b, 1) + ')</option>').join('');
    $('#etal').innerHTML = T.ETALONS.map(e => '<option value="' + e.id + '">' + e.name + '</option>').join('');
    document.querySelectorAll('#act button').forEach(b => b.addEventListener('click', () => {
      if (G.on) return;
      S.act = b.dataset.act; syncControls(); update(true);
    }));
    $('#reac').addEventListener('change', e => {
      S.reac = e.target.value; const r = R();
      if (!r.suivis.includes(S.suivi)) S.suivi = r.suivis[0];
      defaultsFor(S.reac, S.suivi); resetRun(); syncControls(); update(true);
    });
    document.querySelectorAll('#suivi button').forEach(b => b.addEventListener('click', () => {
      S.suivi = b.dataset.s; defaultsFor(S.reac, S.suivi); resetRun(); syncControls(); update(true);
    }));
    const slider = (id, list, key) => $('#' + id).addEventListener('input', e => { S[key] = list()[+e.target.value]; resetRun(); update(false); });
    slider('c0', () => C0_LIST, 'c0'); slider('V0', () => V0_LIST, 'V0'); slider('Veau', () => VEAU_LIST, 'Veau');
    slider('ct', () => T.TITRANTS[R().titrant].cList, 'ct');
    $('#ind').addEventListener('change', e => { S.ind = +e.target.value; update(false); });
    $('#thiod').addEventListener('change', e => { S.thiod = e.target.checked; update(false); });
    $('#etal').addEventListener('change', e => { S.etal = e.target.value; const s = T.ETAL[S.etal].sample; S.cS = sig((s[0] + s[1]) / 2, 2); syncControls(); update(true); });
    $('#cS').addEventListener('input', e => { const s = T.ETAL[S.etal].sample; S.cS = sig(s[0] + (s[1] - s[0]) * (+e.target.value) / 8, 2); update(false); });
    $('#guideBtn').addEventListener('click', startGuided);
    $('#openAll').addEventListener('click', () => PANELS.forEach(p => setOpen(p, true)));
    $('#closeAll').addEventListener('click', () => PANELS.forEach(p => setOpen(p, false)));
    $('#lockBtn').addEventListener('click', lockSituation);
  }
  function resetRun() { S.Vv = 0; S.pts = [0]; }
  /* Titrage complet : un point tous les 0,5 mL, resserré (0,2 mL) autour de l'équivalence */
  function fullRun() {
    S.pts = []; for (let V = 0; V <= VMAX + 1e-9; V += 0.5) S.pts.push(Math.round(V * 100) / 100);
    const ve = VE(); for (let V = Math.ceil((ve - 1.5) * 5) / 5; V <= ve + 1.5; V += 0.2) if (V > 0 && V < VMAX) S.pts.push(Math.round(V * 100) / 100);
    S.pts = [...new Set(S.pts)]; S.Vv = VMAX;
  }

  /* ---------- Mise à jour générale ---------- */
  function update(structural) {
    const r = R(), t = T.TITRANTS[r.titrant];
    $('#c0o').innerHTML = sci(S.c0, 1) + ' mol/L'; $('#V0o').textContent = mL(S.V0, 0); $('#cto').innerHTML = sci(S.ct, 1) + ' mol/L'; $('#Veauo').textContent = mL(S.Veau, 0);
    $('#n0').innerHTML = 'n<sub>0</sub> = c × V<sub>0</sub> = ' + sci(S.c0 * S.V0 / 1000) + ' mol';
    const ve = VE();
    $('#warnVE').innerHTML = S.act === 'titr' && ve > VMAX - 1 ? 'L\'équivalence (' + mL(ve) + ') n\'est pas atteinte avec une burette de 25 mL : diminue V<sub>0</sub> ou la concentration titrée, ou augmente celle du titrant.' : (ve < 3 ? 'Équivalence très tôt (' + mL(ve) + ') : augmente V<sub>0</sub> ou diminue la concentration du titrant.' : '');
    const e = T.ETAL[S.etal];
    $('#cSo').innerHTML = sci(S.cS, 2) + ' mol/L';
    $('#etalInfo').innerHTML = e.grandeur === 'abs' ? 'Mesure : absorbance A à λ = ' + e.lambda + ' nm (cuve de 1 cm).' : 'Mesure : conductivité σ (conductimètre étalonné).';
    renderSummary();
    applyVisibility();
    PANELS.forEach(p => { if (p.open && p.st !== 'hide') p.render(p.body, structural); });
    if (G.on && G.task && !G.checked) refreshGuideGraph();
  }

  /* ---------- Résumé (colonne de gauche) et barre du bas ---------- */
  function renderSummary() {
    renderDock();
    if (G.on) return renderData();
    let h;
    if (S.act === 'titr') {
      const st = meas(S.Vv), g = S.suivi, r = R();
      h = '<h2>Le titrage</h2><div class="eqn">' + T.equation(r) + '</div><div class="kv">' +
        '<div><b>' + mL(S.Vv, 2) + '</b><span>volume versé</span></div>' +
        (g === 'col' ? '<div><b><span class="swatch" style="background:rgb(' + st.color.join(',') + ')"></span></b><span>couleur</span></div>'
                     : '<div><b>' + fmtVal(T.value(st, g), g) + unitOf(g) + '</b><span>' + GNAME[g] + ' mesuré' + (g === 'cond' ? 'e' : '') + '</span></div>') +
        '<div><b>' + mL(VE()) + '</b><span>V<sub>E</sub> théorique</span></div></div>';
    } else {
      const e = T.ETAL[S.etal];
      h = '<h2>Le dosage par étalonnage</h2><p>' + e.name + '</p><div class="kv">' +
        '<div><b>' + yS().toFixed(e.grandeur === 'abs' ? 3 : 1).replace('.', ',') + '</b><span>' + (e.grandeur === 'abs' ? 'A' : 'σ (mS·m<sup>−1</sup>)') + ' de S</span></div>' +
        '<div><b>' + sci(S.cS, 2) + '</b><span>c de S (mol/L)</span></div><div><b>' + sci(e.k, 2) + '</b><span>k</span></div></div>';
    }
    $('#summary').innerHTML = h;
  }
  function renderDock() {
    const b = document.body;
    if (G.on && !G.edit) b.classList.remove('sheet-setup'); else b.classList.remove('sheet-data');
    dockLabel();
    let info;
    if (G.on) info = '<b>Mode guidé</b> · situation n° ' + G.n + (G.edit ? ' · <b>modification</b>' : '');
    else if (S.act === 'titr') { const st = meas(S.Vv), g = S.suivi; info = '<span class="dock__eq">' + T.equation(R()) + '</span><span class="dock__kv">V = ' + mL(S.Vv, 2) + (g === 'col' ? '' : ' · ' + GNAME[g] + ' = ' + fmtVal(T.value(st, g), g)) + '</span>'; }
    else info = '<span class="dock__eq">Dosage par étalonnage</span><span class="dock__kv">' + T.ETAL[S.etal].name + '</span>';
    $('#dockInfo').innerHTML = info;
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
    montage: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 2h2v10h-2z"/><path d="M12 12v3"/><path d="M6 15h12l-1 7H7z"/></svg>',
    courbe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 3v18h18"/><path d="M5 17c5 0 6-1 7-5s2-6 8-6"/></svg>',
    equiv: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 9h14M5 15h14"/></svg>',
    especes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 20h18"/><path d="M4 6l8 12M20 6l-8 12"/></svg>',
    ind: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/></svg>',
    beer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12h5M17 12h5"/><rect x="8" y="5" width="8" height="14" rx="1"/></svg>',
    etal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 3v18h18"/><path d="M5 19L20 5"/><circle cx="9" cy="15" r="1.3" fill="currentColor"/><circle cx="14" cy="10" r="1.3" fill="currentColor"/></svg>',
    loi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 4h14v16H5z"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>'
  };
  const PLUS = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M8 2v12M2 8h12"/></svg>';
  const LOCK = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg>';

  /* ---------- 1. Le montage ---------- */
  function montageSvg() {
    const st = meas(S.Vv), r = R(), g = S.suivi;
    const col = (g === 'col' || r.kind === 'redox') ? st.color : [226, 236, 246];
    const lvl = 30 + (S.Vv / VMAX) * 170;                  // haut du liquide dans la burette
    let s = '<svg viewBox="0 0 340 400" class="montage">';
    // potence et burette
    s += '<rect x="40" y="380" width="140" height="10" rx="3" fill="#8D99A6"/><rect x="52" y="20" width="7" height="362" fill="#8D99A6"/><rect x="56" y="110" width="74" height="7" rx="3" fill="#8D99A6"/>';
    s += '<rect x="118" y="22" width="22" height="190" rx="4" fill="#fff" stroke="#5E6A76" stroke-width="2.5"/>';
    s += '<rect x="121" y="' + lvl + '" width="16" height="' + (209 - lvl) + '" fill="' + (r.kind === 'redox' && r.titrant === 'mno4' ? '#9C2A86' : '#BFD6F2') + '"/>';
    for (let i = 0; i <= 25; i++) { const y = 30 + i * 6.8; s += '<line x1="140" x2="' + (i % 5 ? 135 : 131) + '" y1="' + y + '" y2="' + y + '" stroke="#5E6A76" stroke-width="1"/>'; if (i % 5 === 0) s += '<text x="146" y="' + (y + 4) + '" font-size="10" fill="#5E6A76">' + i + '</text>'; }
    s += '<path d="M123 212h12l-3 14h-6z" fill="#fff" stroke="#5E6A76" stroke-width="2"/><rect x="113" y="214" width="8" height="6" rx="2" fill="#5E6A76"/>';
    s += '<path d="M129 226v10" stroke="#5E6A76" stroke-width="2"/>';
    // bécher
    const fill = 'rgb(' + col.join(',') + ')';
    const h = Math.min(92, 40 + (S.V0 + S.Veau + S.Vv) / 4);
    s += '<path d="M70 270h118v96q0 10-10 10H80q-10 0-10-10z" fill="#fff" stroke="#5E6A76" stroke-width="3"/>';
    s += '<path d="M73 ' + (373 - h) + 'h112v' + (h - 7) + 'q0 7-7 7H80q-7 0-7-7z" fill="' + fill + '" opacity=".95"/>';
    s += '<rect x="112" y="360" width="26" height="6" rx="3" fill="#6B7783"/>';
    // sonde ou cuve
    if (g === 'ph' || g === 'cond') {
      s += '<path d="M168 150v' + (340 - 150) + '" stroke="#38424D" stroke-width="7" stroke-linecap="round"/><path d="M168 150q0-30 50-30h40" fill="none" stroke="#38424D" stroke-width="3"/>';
      s += '<rect x="230" y="70" width="100" height="70" rx="10" fill="#2E3A46"/><rect x="238" y="80" width="84" height="34" rx="5" fill="#CFE8D8"/>';
      s += '<text x="280" y="104" text-anchor="middle" font-size="19" font-weight="800" fill="#1F3A2A">' + fmtVal(T.value(st, g), g) + '</text>';
      s += '<text x="280" y="132" text-anchor="middle" font-size="11" fill="#D3DAE1">' + (g === 'ph' ? 'pH-mètre' : 'σ en mS·m⁻¹') + '</text>';
    } else if (g === 'abs') {
      s += '<rect x="226" y="250" width="104" height="80" rx="10" fill="#2E3A46"/><rect x="234" y="260" width="88" height="32" rx="5" fill="#CFE8D8"/>';
      s += '<text x="278" y="283" text-anchor="middle" font-size="18" font-weight="800" fill="#1F3A2A">A = ' + fmtVal(st.A, 'abs') + '</text>';
      s += '<text x="278" y="318" text-anchor="middle" font-size="11" fill="#D3DAE1">spectro. λ = ' + r.lambda + ' nm</text>';
      s += '<rect x="272" y="226" width="14" height="30" fill="' + fill + '" stroke="#5E6A76" stroke-width="1.5"/>';
    }
    return s + '</svg>';
  }
  function renderMontage(body) {
    const g = S.suivi, r = R();
    const rows = S.pts.slice().sort((a, b) => a - b);
    const prev = $('.mtab', body), prevTop = prev ? prev.scrollTop : 0;
    body.innerHTML = '<div class="mont">' + montageSvg() + '<div class="mont__ctl">' +
      '<p class="mont__v">V versé : <b>' + mL(S.Vv, 2) + '</b></p>' +
      '<div class="addbtns"><button type="button" class="btn btn--small" data-add="0.05">+ 1 goutte</button><button type="button" class="btn btn--small" data-add="0.5">+ 0,5 mL</button>' +
      '<button type="button" class="btn btn--small" data-add="1">+ 1 mL</button><button type="button" class="btn btn--small" data-add="2">+ 2 mL</button></div>' +
      '<div class="addbtns"><button type="button" class="btn btn--accent" id="auto">Titrage automatique (0 → 25 mL)</button><button type="button" class="btn btn--small" id="reset">Recommencer</button></div>' +
      (g === 'col' ? '<p class="note">Observe la couleur : l\'équivalence est repérée par le changement de teinte' + (r.kind === 'redox' ? (r.id === 'fe' ? ' (la teinte violette du permanganate persiste).' : (S.thiod ? ' (la teinte bleu-noir due au thiodène disparaît).' : ' (la teinte jaune du diiode disparaît : le thiodène rend le repérage plus net).')) : ' de l\'indicateur.') + '</p>'
        : '<div class="mtab"><table class="ions"><thead><tr><th>V (mL)</th><th>' + GNAME[g] + (g === 'cond' ? ' (mS·m<sup>−1</sup>)' : '') + '</th></tr></thead><tbody>' +
          rows.map(V => '<tr><td>' + dec(V, 2) + '</td><td>' + fmtVal(T.value(meas(V), g), g) + '</td></tr>').join('') + '</tbody></table></div>') +
      '</div></div>' +
      retenir('Le réactif titrant (concentration connue, dans la burette) réagit avec l\'espèce titrée (dans le bécher). La réaction support du titrage doit être <b>rapide</b>, <b>totale</b> et <b>unique</b>.');
    // la liste des mesures descend doucement pour toujours montrer la dernière
    const mt = $('.mtab', body);
    if (mt) { mt.scrollTop = prevTop; requestAnimationFrame(() => mt.scrollTo({ top: mt.scrollHeight, behavior: 'smooth' })); }
    body.querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', () => {
      S.Vv = Math.min(VMAX, Math.round((S.Vv + +b.dataset.add) * 100) / 100);
      if (!S.pts.includes(S.Vv)) S.pts.push(S.Vv);
      update(false);
    }));
    $('#auto', body).addEventListener('click', () => { fullRun(); update(false); });
    $('#reset', body).addEventListener('click', () => { resetRun(); update(false); });
  }

  /* ---------- 2. La courbe ---------- */
  function renderCourbe(body) {
    const g = S.suivi, ve = VE(), r = R();
    if (g === 'col') { body.innerHTML = '<p>Avec un suivi par la <b>couleur</b>, on ne trace pas de courbe : on repère l\'équivalence au changement de teinte.</p><p class="note">Choisis la pH-métrie, la conductimétrie ou l\'absorbance pour tracer une courbe.</p>'; return; }
    const pts = S.pts.slice().sort((a, b) => a - b).map(V => [V, T.value(meas(V), g)]);
    const full = modelCurve(g), past = Math.max(...S.pts) >= Math.min(VMAX, ve * 1.35);
    const tools = g === 'ph' ? [['tan', 'Méthode des tangentes'], ['der', 'Courbe dérivée']].concat(r.kind === 'ab' && !['h3o', 'ho'].includes(r.titre.cid) ? [['half', 'Demi-équivalence']] : [])
                             : [['lines', 'Droites modélisées']];
    const o = vAxisOpts(g, maxOf(full));
    let info = '';
    o.draw = (X, Y) => {
      let s = '';
      if (S.tools.model) s += curveSvg(full, X, Y, 'cv cv--soft');
      s += dotsSvg(pts, X, Y);
      if (!past) return s;
      if (g === 'ph' && (S.tools.tan || S.tools.half)) {
        const t = tanC();
        if (S.tools.tan) {
          s += lineSvg(t.t1, Math.max(0, t.V1 - 6), t.V1 + 6, X, Y, 'tg') + lineSvg(t.t2, t.V2 - 6, Math.min(VMAX, t.V2 + 6), X, Y, 'tg') + lineSvg(t.tm, t.V1 - 3, t.V2 + 3, X, Y, 'tg tg--m');
          s += dotsSvg([[t.V1, t.pH1], [t.V2, t.pH2]], X, Y, 'pt pt--tg') + '<circle cx="' + X(t.VE) + '" cy="' + Y(t.pHE) + '" r="6" class="pE"/>' +
            '<path d="M' + X(t.VE) + ' ' + Y(t.pHE) + 'V' + Y(0) + 'M' + X(t.VE) + ' ' + Y(t.pHE) + 'H' + X(0) + '" class="proj"/>';
          info += '<p><b>Méthode des tangentes :</b> V<sub>E</sub> ≈ ' + mL(t.VE) + ' et pH<sub>E</sub> ≈ ' + dec(t.pHE, 1) + '.</p>';
        }
        if (S.tools.half) {
          const vh = t.VE / 2, ph = T.value(meas(vh), 'ph');
          s += '<path d="M' + X(vh) + ' ' + Y(0) + 'V' + Y(ph) + 'H' + X(0) + '" class="proj proj--h"/><circle cx="' + X(vh) + '" cy="' + Y(ph) + '" r="5" class="pH2"/>';
          info += '<p><b>Demi-équivalence :</b> V = V<sub>E</sub>/2 ≈ ' + mL(vh) + ' ; on lit pH ≈ ' + dec(ph, 1) + ' = pK<sub>A</sub> du couple (pK<sub>A</sub> tabulé : ' + dec(C.COUPLES[r.titre.cid].pKa, 2) + ').</p>';
        }
      }
      if (g !== 'ph' && S.tools.lines) {
        const l = linesC();
        s += lineSvg(l.l1, 0, Math.min(VMAX, l.VE + 4), X, Y, 'tg') + lineSvg(l.l2, Math.max(0, l.VE - 4), VMAX, X, Y, 'tg');
        s += '<circle cx="' + X(l.VE) + '" cy="' + Y(l.yE) + '" r="6" class="pE"/><path d="M' + X(l.VE) + ' ' + Y(l.yE) + 'V' + Y(0) + '" class="proj"/>';
        info += '<p><b>Intersection des droites :</b> V<sub>E</sub> ≈ ' + mL(l.VE) + '.</p>';
      }
      return s;
    };
    let html = '<div class="toolbar">' + tools.map(([k, l]) => '<label class="chk"><input type="checkbox" data-tool="' + k + '"' + (S.tools[k] ? ' checked' : '') + (past ? '' : ' disabled') + '> ' + l + '</label>').join('') +
      '<label class="chk"><input type="checkbox" data-tool="model"' + (S.tools.model ? ' checked' : '') + '> Courbe complète</label></div>' +
      (past ? '' : '<p class="note">Verse au-delà de l\'équivalence (ou lance le titrage automatique) pour pouvoir utiliser les outils de lecture.</p>') +
      plot(o);
    if (g === 'ph' && S.tools.der && past) {
      const d = derC(), dmax = Math.max(...d.pts.map(p => Math.abs(p[1])));
      const sgn = d.pts.reduce((a, p) => Math.abs(p[1]) > Math.abs(a) ? p[1] : a, 0) < 0 ? -1 : 1;
      const ya = niceAxis(dmax);
      html += plot({ x0: 0, x1: VMAX, xs: 1, xm: 0.5, xl: 2, y0: 0, y1: ya.max, ys: ya.step, ym: ya.minor, xLab: 'V versé (mL)', yLab: (sgn < 0 ? '−' : '') + 'dpH/dV (mL⁻¹)', H: 260,
        draw: (X, Y) => curveSvg(d.pts.map(p => [p[0], sgn * p[1]]), X, Y, 'cv cv--der') + '<path d="M' + X(d.Vpeak) + ' ' + Y(0) + 'V' + Y(ya.max) + '" class="proj"/>' });
      info += '<p><b>Courbe dérivée :</b> son extremum est obtenu pour V<sub>E</sub> ≈ ' + mL(d.Vpeak) + '.</p>';
    }
    body.innerHTML = html + info + RULER_HINT + retenir(g === 'ph' ? 'L\'équivalence correspond au <b>saut de pH</b>. Méthode des tangentes : deux tangentes parallèles de part et d\'autre du saut, puis la parallèle équidistante ; elle coupe la courbe au point d\'équivalence E. La dérivée dpH/dV est extrémale à l\'équivalence.'
      : 'La courbe est formée de deux portions de droites : l\'équivalence correspond au <b>changement de pente</b>, à l\'intersection des deux droites.');
    body.querySelectorAll('[data-tool]').forEach(c => c.addEventListener('change', () => { S.tools[c.dataset.tool] = c.checked; renderCourbe(body); }));
    bindRulers(body);
  }

  /* ---------- 3. L'équivalence ---------- */
  const relationHTML = r => r.a === r.b ? 'c × V<sub>0</sub> = c<sub>t</sub> × V<sub>E</sub>' : r.a === 5 ? 'c × V<sub>0</sub> = 5 c<sub>t</sub> × V<sub>E</sub>' : 'c × V<sub>0</sub> = ' + fr('c<sub>t</sub> × V<sub>E</sub>', '2');
  const nRelHTML = r => r.a === r.b ? 'n<sub>titré</sub> = n<sub>titrant, E</sub>' : 'n(' + T.titreSp(r).html + ')<sub>0</sub> / ' + r.a + ' = n(' + T.TITRANTS[r.titrant].sp + ')<sub>E</sub> / ' + r.b;
  function renderEquiv(body) {
    const r = R(), ve = VE(), t = T.TITRANTS[r.titrant], sp = T.titreSp(r);
    const n0 = S.c0 * S.V0 / 1000, nE = S.ct * ve / 1000;
    body.innerHTML = '<div class="eqline">' + T.equation(r) + '</div>' +
      '<p><b>Définition.</b> À l\'équivalence, les réactifs ont été introduits dans les proportions stœchiométriques de l\'équation : ils sont alors <b>entièrement consommés</b>. Avant l\'équivalence, le réactif titrant est limitant ; après, c\'est l\'espèce titrée.</p>' +
      '<div class="formula">' + nRelHTML(r) + ' &nbsp;⇔&nbsp; ' + relationHTML(r) + '</div>' +
      '<table class="tav"><thead><tr><th>État</th><th>' + sp.html + '</th><th>' + t.sp + '</th></tr></thead><tbody>' +
      '<tr><td>Initial (dans le bécher)</td><td>' + sci(n0, 3) + ' mol</td><td>' + sci(nE, 3) + ' mol versées à l\'équivalence</td></tr>' +
      '<tr class="eqrow"><td>À l\'équivalence</td><td>0</td><td>0</td></tr></tbody></table>' +
      '<p>Ici : V<sub>E</sub> = ' + fr((r.b !== 1 ? r.b + ' ' : '') + 'c × V<sub>0</sub>', (r.a !== 1 ? r.a + ' ' : '') + 'c<sub>t</sub>') + ' = ' + fr((r.b !== 1 ? r.b + ' × ' : '') + sci(S.c0) + ' × ' + dec(S.V0, 1), (r.a !== 1 ? r.a + ' × ' : '') + sci(S.ct)) + ' = <b>' + mL(ve, 2) + '</b></p>' +
      retenir('On mesure V<sub>E</sub>, puis on en déduit la concentration inconnue : ' + relationHTML(r) + ' (les volumes dans la même unité).');
  }

  /* ---------- 4. Les espèces au cours du titrage ---------- */
  const REDOX_SP = { MnO4: ['MnO<sub>4</sub><sup>−</sup>', '#9C2A86'], Fe2: ['Fe<sup>2+</sup>', '#2E8B57'], Fe3: ['Fe<sup>3+</sup>', '#D9A21B'], Mn2: ['Mn<sup>2+</sup>', '#C77DB5'],
    I2: ['I<sub>2</sub>', '#A85C12'], S2O3: ['S<sub>2</sub>O<sub>3</sub><sup>2−</sup>', '#2F6FD6'], I: ['I<sup>−</sup>', '#7B8794'], S4O6: ['S<sub>4</sub>O<sub>6</sub><sup>2−</sup>', '#12A193'] };
  const AB_COL = { H3O: '#EE8A2B', HO: '#7B4FD0', Na: '#9AA5B1', Cl: '#5C6875' };
  function spInfo(k) {
    if (REDOX_SP[k]) return { html: REDOX_SP[k][0], col: REDOX_SP[k][1], lambda: null };
    const sp = C.species(k);
    return { html: sp.html, col: AB_COL[k] || (k.startsWith('a:') ? '#D9463B' : '#2F6FD6'), lambda: sp.lambda };
  }
  function renderEspeces(body) {
    const r = R(), series = {};
    for (let V = 0; V <= VMAX + 1e-9; V += 0.25) { const am = meas(V).amounts; for (const k in am) (series[k] = series[k] || []).push([V, am[k] * 1000]); }
    let gmax = 0; for (const k in series) gmax = Math.max(gmax, maxOf(series[k]));
    const keys = Object.keys(series).filter(k => maxOf(series[k]) > gmax * 0.02);
    const ya = niceAxis(gmax);
    const svg = plot({ x0: 0, x1: VMAX, xs: 1, xm: 0.5, xl: 5, y0: 0, y1: ya.max, ys: ya.step, ym: ya.minor, xLab: 'V versé (mL)', yLab: 'n (mmol)', H: 340,
      draw: (X, Y) => keys.map(k => '<path d="' + pathOf(series[k], X, Y) + '" fill="none" stroke="' + spInfo(k).col + '" stroke-width="3"/>').join('') +
        '<path d="M' + X(VE()) + ' ' + Y(0) + 'V' + Y(ya.max) + '" class="proj"/>' });
    const legend = '<div class="leg">' + keys.map(k => '<span><i style="background:' + spInfo(k).col + '"></i>' + spInfo(k).html + '</span>').join('') + '</div>';
    let extra = '';
    if (r.kind === 'ab') {
      const ions = keys.filter(k => spInfo(k).lambda);
      extra = '<table class="ions" style="max-width:520px"><thead><tr><th>Ion</th><th>λ (mS·m<sup>2</sup>·mol<sup>−1</sup>)</th></tr></thead><tbody>' +
        ions.map(k => '<tr><td>' + spInfo(k).html + '</td><td>' + dec(spInfo(k).lambda, 2) + '</td></tr>').join('') + '</tbody></table>' +
        '<p><b>Avant l\'équivalence :</b> ' + condWhy(r).avant + '<br><b>Après l\'équivalence :</b> ' + condWhy(r).apres + '</p>' +
        retenir('σ = Σ λ<sub>i</sub>[X<sub>i</sub>]. Pour expliquer une pente, on regarde quels ions apparaissent, disparaissent ou s\'accumulent, et on compare leurs λ. On ajoute beaucoup d\'eau dans le bécher pour que la dilution soit négligeable (portions de droites).');
    } else extra = retenir('Avant l\'équivalence, le réactif titrant versé est entièrement consommé ; après l\'équivalence, il s\'accumule dans le bécher.');
    body.innerHTML = svg + legend + '<p class="note">Trait vertical : équivalence (V<sub>E</sub> = ' + mL(VE()) + ').</p>' + extra;
  }
  /* Explications des pentes en conductimétrie (bonne réponse + pièges) */
  function condWhy(r) {
    const tit = r.titrant === 'soude';
    const W = {
      hcl: 'chaque ion H<sub>3</sub>O<sup>+</sup> consommé est remplacé par un ion Na<sup>+</sup>, beaucoup moins conducteur : σ diminue.',
      ch3cooh: 'il se forme des ions éthanoate et on ajoute des ions Na<sup>+</sup> (l\'acide, peu dissocié, conduit peu) : σ augmente lentement.',
      hcooh: 'il se forme des ions méthanoate et on ajoute des ions Na<sup>+</sup> (l\'acide, peu dissocié, conduit peu) : σ augmente lentement.',
      nh4: 'chaque ion NH<sub>4</sub><sup>+</sup> consommé est remplacé par un ion Na<sup>+</sup>, un peu moins conducteur : σ diminue légèrement.',
      soude: 'chaque ion HO<sup>−</sup> consommé est remplacé par un ion Cl<sup>−</sup>, beaucoup moins conducteur : σ diminue.',
      nh3: 'il se forme des ions NH<sub>4</sub><sup>+</sup> et on ajoute des ions Cl<sup>−</sup> : σ augmente.',
      hco3: 'chaque ion HCO<sub>3</sub><sup>−</sup> consommé est remplacé par un ion Cl<sup>−</sup>, plus conducteur : σ augmente légèrement.'
    };
    return { avant: W[r.id], apres: tit ? 'les ions Na<sup>+</sup> et HO<sup>−</sup> versés s\'accumulent (λ(HO<sup>−</sup>) élevée) : σ augmente fortement.' : 'les ions H<sub>3</sub>O<sup>+</sup> et Cl<sup>−</sup> versés s\'accumulent (λ(H<sub>3</sub>O<sup>+</sup>) très élevée) : σ augmente fortement.', all: W };
  }

  /* ---------- 5. Les indicateurs colorés ---------- */
  function suitableInd(phE) { return T.INDICATORS.map((d, i) => (phE >= d.a - 0.25 && phE <= d.b + 0.25) ? i : -1).filter(i => i >= 0); }
  function renderInd(body) {
    const t = tanC(), ok = suitableInd(t.pHE), full = modelCurve('ph');
    const o = vAxisOpts('ph', 14); o.H = 380;
    o.draw = (X, Y) => T.INDICATORS.map((d, i) => {
      const id = 'ig' + i;
      return '<defs><linearGradient id="' + id + '" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="rgb(' + d.ca.join(',') + ')"/><stop offset="1" stop-color="rgb(' + d.cb.join(',') + ')"/></linearGradient></defs>' +
        '<rect x="' + X(VMAX - 1.2 - (T.INDICATORS.length - 1 - i) * 1.4) + '" y="' + Y(d.b) + '" width="' + (X(1.1) - X(0)) + '" height="' + (Y(d.a) - Y(d.b)) + '" fill="url(#' + id + ')" stroke="#5E6A76" stroke-width=".8"/>';
    }).join('') + curveSvg(full, X, Y) + '<circle cx="' + X(t.VE) + '" cy="' + Y(t.pHE) + '" r="6" class="pE"/><path d="M' + X(0) + ' ' + Y(t.pHE) + 'H' + X(VMAX) + '" class="proj"/>';
    body.innerHTML = plot(o) + '<table class="ions" style="max-width:700px"><thead><tr><th>Indicateur</th><th>Teinte acide</th><th>Zone de virage</th><th>Teinte basique</th><th>Adapté ?</th></tr></thead><tbody>' +
      T.INDICATORS.map((d, i) => '<tr' + (i === S.ind && S.suivi === 'col' ? ' class="hl"' : '') + '><td>' + d.name + '</td><td>' + d.ta + '</td><td>' + dec(d.a, 1) + ' – ' + dec(d.b, 1) + '</td><td>' + d.tb + '</td><td>' + (ok.includes(i) ? '<b class="ok">oui</b>' : 'non') + '</td></tr>').join('') +
      '</tbody></table><p class="note">Bandes colorées à droite : zones de virage dans l\'ordre du tableau (de gauche à droite). pH à l\'équivalence ≈ ' + dec(t.pHE, 1) + '.</p>' +
      retenir('Un indicateur coloré convient si sa <b>zone de virage contient le pH à l\'équivalence</b> (elle est alors comprise dans le saut de pH).');
  }

  /* ---------- 6. L'absorbance ---------- */
  function renderBeer(body) {
    const r = R(), st = meas(S.Vv), eps = r.id === 'fe' ? T.EPS.mno4 : T.EPS.i2;
    body.innerHTML = '<div class="formula">A = ε × ℓ × [' + r.absorber + ']</div>' +
      '<p>À λ = ' + r.lambda + ' nm, seule l\'espèce <b>' + r.absorber + '</b> absorbe (les autres espèces : ' + r.others.join(', ') + ' n\'absorbent pratiquement pas).<br>' +
      'ε = ' + sci(eps, 2) + ' L·mol<sup>−1</sup>·cm<sup>−1</sup> ; ℓ = 1,0 cm.</p>' +
      '<p>Maintenant (V = ' + mL(S.Vv, 2) + ') : [' + r.absorber + '] = ' + sci(st.A / eps, 2) + ' mol·L<sup>−1</sup>, donc A = ' + fmtVal(st.A, 'abs') + '.</p>' +
      '<p>' + (r.id === 'fe' ? 'Avant l\'équivalence, MnO<sub>4</sub><sup>−</sup> versé est consommé dès qu\'il tombe : A ≈ 0. Après, il s\'accumule : A augmente.' : 'Avant l\'équivalence, le diiode est consommé peu à peu : A diminue. Après, il n\'y a plus de diiode : A = 0.') + '</p>' +
      retenir('Loi de Beer-Lambert : l\'absorbance est proportionnelle à la concentration de l\'espèce colorée. Le titrage suivi par absorbance donne deux portions de droites : l\'équivalence est à leur intersection.');
  }

  /* ---------- 7. Dosage par étalonnage ---------- */
  function etalData() {
    const e = T.ETAL[S.etal];
    return e.cs.map((c, i) => [c, e.k * c * (G.on ? 1 + 0.015 * T.noise(G.seed, i + 40) : 1)]);
  }
  function yS() { const e = T.ETAL[S.etal]; return e.k * S.cS * (G.on ? 1 + 0.01 * T.noise(G.seed, 99) : 1); }
  function etalFit(pts) { let sxy = 0, sxx = 0; pts.forEach(p => { sxy += p[0] * p[1]; sxx += p[0] * p[0]; }); return sxy / sxx; }   // droite passant par l'origine
  function etalPlot(opts) {
    const e = T.ETAL[S.etal], pts = etalData(), k = etalFit(pts);
    const cmax = e.cs[e.cs.length - 1] * 1.1, ymax = k * cmax;
    const p10 = Math.pow(10, Math.floor(Math.log10(e.cs[e.cs.length - 1] * 0.999)));   // unité de l'axe : celle des étalons (ex. 10⁻⁶ pour 2,0 × 10⁻⁶ … 1,0 × 10⁻⁵)
    const xa = niceAxis(cmax / p10, 10), ya = niceAxis(ymax, 8);      // graduations fines : la lecture se fait à la petite division près
    const xs = xa.step, xm = xa.minor;
    return { k, pts, svg: plot({ x0: 0, x1: xa.max, xs, xm, xl: xs, y0: 0, y1: ya.max, ys: ya.step, ym: ya.minor, H: opts.H || 380, W: opts.W,
      xLab: 'c (× 10' + supE(Math.log10(p10)) + ' mol·L⁻¹)', yLab: e.grandeur === 'abs' ? 'A' : 'σ (mS·m⁻¹)',
      draw: (X, Y) => {
        let s = '<line x1="' + X(0) + '" y1="' + Y(0) + '" x2="' + X(xa.max) + '" y2="' + Y(k * xa.max * p10) + '" class="tg"/>' + dotsSvg(pts.map(p => [p[0] / p10, p[1]]), X, Y);
        if (opts.sample) { const y = yS(); s += '<path d="M' + X(0) + ' ' + Y(y) + 'H' + X(y / k / p10) + 'V' + Y(0) + '" class="proj"/><circle cx="' + X(y / k / p10) + '" cy="' + Y(y) + '" r="6" class="pE"/>'; }
        if (opts.yline) s += '<path d="M' + X(0) + ' ' + Y(yS()) + 'H' + X(xa.max) + '" class="proj proj--h"/>';
        return s;
      } }), p10, xminor: xa.minor * p10 };
  }
  const supE = e => { const m = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' }; return String(Math.round(e)).split('').map(c => m[c]).join(''); };
  function renderEtal(body) {
    const e = T.ETAL[S.etal], P = etalPlot({ sample: S.etool }), g = e.grandeur;
    body.innerHTML = '<p>Solutions étalons de ' + e.sp + ' (concentrations connues), mesurées dans les mêmes conditions que la solution S.</p>' +
      '<table class="ions" style="max-width:640px"><thead><tr><th>Étalon</th>' + P.pts.map((p, i) => '<th>' + (i + 1) + '</th>').join('') + '<th>S</th></tr></thead><tbody>' +
      '<tr><td>c (mol·L<sup>−1</sup>)</td>' + P.pts.map(p => '<td>' + sci(p[0], 2) + '</td>').join('') + '<td>?</td></tr>' +
      '<tr><td>' + (g === 'abs' ? 'A' : 'σ (mS·m<sup>−1</sup>)') + '</td>' + P.pts.map(p => '<td>' + (g === 'abs' ? dec(p[1], 3) : dec(p[1], 1)) + '</td>').join('') + '<td><b>' + (g === 'abs' ? dec(yS(), 3) : dec(yS(), 1)) + '</b></td></tr></tbody></table>' +
      '<label class="chk"><input type="checkbox" id="etool"' + (S.etool ? ' checked' : '') + '> Montrer la lecture pour la solution S</label>' + P.svg +
      (S.etool ? '<p>Lecture : c<sub>S</sub> ≈ ' + sci(yS() / P.k, 2) + ' mol·L<sup>−1</sup>.</p>' : '') + RULER_HINT +
      retenir('On trace la <b>droite d\'étalonnage</b> ' + (g === 'abs' ? 'A' : 'σ') + ' = f(c) : c\'est une droite passant par l\'origine. On reporte la mesure de S sur la droite et on lit c<sub>S</sub> sur l\'axe des abscisses (ou on calcule c<sub>S</sub> = ' + (g === 'abs' ? 'A' : 'σ') + '<sub>S</sub> / k).');
    $('#etool', body).addEventListener('change', ev => { S.etool = ev.target.checked; renderEtal(body); });
    bindRulers(body);
  }
  function renderLoi(body) {
    const e = T.ETAL[S.etal];
    body.innerHTML = e.grandeur === 'abs'
      ? '<div class="formula">A = ε × ℓ × c = k × c</div><p>Pour ' + e.sp + ' à λ = ' + e.lambda + ' nm (longueur d\'onde du maximum d\'absorption), ℓ = 1,0 cm : k = ε × ℓ ≈ ' + sci(e.k, 2) + ' L·mol<sup>−1</sup>.</p><p class="note">La loi est valable pour des solutions diluées (A inférieure à 2 environ).</p>' + retenir('Loi de Beer-Lambert : l\'absorbance est proportionnelle à la concentration de l\'espèce colorée.')
      : '<div class="formula">σ = λ(Na<sup>+</sup>)[Na<sup>+</sup>] + λ(Cl<sup>−</sup>)[Cl<sup>−</sup>] = (λ(Na<sup>+</sup>) + λ(Cl<sup>−</sup>)) × c = k × c</div><p>λ(Na<sup>+</sup>) = ' + dec(C.ION.Na.lambda, 2) + ' mS·m<sup>2</sup>·mol<sup>−1</sup> ; λ(Cl<sup>−</sup>) = ' + dec(C.ION.Cl.lambda, 2) + ' mS·m<sup>2</sup>·mol<sup>−1</sup>. Avec c en mol·L<sup>−1</sup> : k ≈ ' + sci(e.k, 3) + ' mS·m<sup>−1</sup>·L·mol<sup>−1</sup>.</p><p class="note">La loi est valable pour des solutions diluées (c inférieure à 10<sup>−2</sup> mol·L<sup>−1</sup> environ) : on dilue le sérum avant la mesure.</p>' + retenir('Loi de Kohlrausch : la conductivité d\'une solution ionique diluée est proportionnelle à sa concentration.');
  }

  /* ---------- Construction des fenêtres ---------- */
  const PANELS = [
    { id: 'montage', act: 'titr', icon: 'montage', title: 'Le montage', desc: 'Burette, bécher, appareil de mesure : verse le titrant', render: renderMontage },
    { id: 'courbe', act: 'titr', icon: 'courbe', title: 'La courbe du titrage', desc: 'Les mesures et les méthodes de lecture de l\'équivalence', render: renderCourbe },
    { id: 'equiv', act: 'titr', icon: 'equiv', title: 'L\'équivalence', desc: 'Définition, relation à l\'équivalence et concentration', render: renderEquiv },
    { id: 'especes', act: 'titr', icon: 'especes', title: 'Les espèces au cours du titrage', desc: 'Quantités de matière et explication des pentes', render: renderEspeces },
    { id: 'ind', act: 'titr', icon: 'ind', title: 'Les indicateurs colorés', desc: 'Choisir un indicateur adapté au saut de pH', render: renderInd, show: () => R().kind === 'ab' && S.suivi !== 'cond' },
    { id: 'beer', act: 'titr', icon: 'beer', title: 'L\'absorbance', desc: 'Loi de Beer-Lambert et espèce colorée', render: renderBeer, show: () => R().kind === 'redox' },
    { id: 'etal', act: 'etal', icon: 'etal', title: 'La droite d\'étalonnage', desc: 'Solutions étalons, droite et lecture de la concentration', render: renderEtal },
    { id: 'loi', act: 'etal', icon: 'loi', title: 'La loi utilisée', desc: 'Beer-Lambert ou Kohlrausch', render: renderLoi }
  ];
  function stateOf(p) {
    if (p.act !== S.act || (p.show && !p.show())) return 'hide';
    if (!G.on || G.checked) return 'open';
    if (p.id === 'montage' && runTask()) return 'open';     // contexte : l'élève réalise lui-même le titrage
    return 'lock';
  }
  function applyVisibility() {
    PANELS.forEach(p => {
      const st = stateOf(p); p.st = st;
      p.el.classList.toggle('win--hide', st === 'hide');
      p.el.classList.toggle('win--locked', st === 'lock');
      p.plusEl.innerHTML = st === 'lock' ? LOCK : PLUS;
      p.descEl.innerHTML = st === 'lock' ? (G.task ? 'Verrouillée jusqu\'à la vérification : elle donnerait la réponse.' : 'Choisis d\'abord une tâche dans le guide.') : p.desc;
      if (st !== 'open' && p.open) { p.open = false; p.el.classList.remove('open'); }
    });
  }
  function setOpen(p, open) {
    if (open && p.st === 'lock') { p.el.animate([{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 220 }); return; }
    if (p.st === 'hide' || p.open === open) return;
    p.open = open; p.el.classList.toggle('open', open); p.head.setAttribute('aria-expanded', open);
    if (open) p.render(p.body, false);
  }
  function buildPanels() {
    PANELS.forEach(p => {
      const el = document.createElement('section');
      el.className = 'win win--' + p.id;
      el.innerHTML = '<button type="button" class="win__head" aria-expanded="false"><span class="win__ico">' + ICON[p.icon] + '</span>' +
        '<span class="win__txt"><span class="win__title">' + p.title + '</span><span class="win__desc">' + p.desc + '</span></span>' +
        '<span class="win__plus" aria-hidden="true">' + PLUS + '</span></button><div class="win__body"></div>';
      $('#colA').appendChild(el);
      p.el = el; p.head = $('.win__head', el); p.body = $('.win__body', el); p.open = false;
      p.descEl = $('.win__desc', el); p.plusEl = $('.win__plus', el);
      p.head.addEventListener('click', () => setOpen(p, !p.open));
    });
  }

  /* ================== MODE GUIDÉ ================== */
  const G = { model: false, on: false, n: 0, edit: false, mod: false, frozen: false, seed: 1, task: null, checked: false, inputs: {}, fields: null, res: null, VEcol: 0 };
  const weak = () => R().kind === 'ab' && !['h3o', 'ho'].includes(R().titre.cid);

  /* Valeurs « lues » sur les constructions tracées */
  const readTan = tanC;
  const readDer = () => derC().Vpeak;
  const readLines = () => linesC().VE;
  function readVE() { return S.suivi === 'ph' ? readTan().VE : S.suivi === 'col' ? G.VEcol : readLines(); }
  const relFactor = r => r.b / r.a;                                   // c = relFactor × ct × VE / V0
  function shuffle(a) { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; }
  let rndState = 1; const rnd = () => { rndState = (rndState * 16807) % 2147483647; return rndState / 2147483647; };
  const runTask = () => G.on && !G.edit && S.act === 'titr' && G.task === 'ctx' && S.suivi !== 'col';   // l'élève fait lui-même le titrage
  const ran = () => Math.max(...S.pts) >= Math.min(VMAX, VE() * 1.35);                                   // équivalence dépassée
  const cOf = (r, ve) => relFactor(r) * S.ct * ve / S.V0;
  // c de la solution titrée : V_E lu à ± 0,3 mL près (seule la réponse finale est demandée)
  function cField() {
    const r = R(), col = S.suivi === 'col';
    return { id: 'c', label: 'c =', unit: 'mol·L<sup>−1</sup>', kind: 'sf2', exp: () => cOf(r, col ? G.VEcol : readVE()),
      range: col ? null : () => [cOf(r, readVE() - 0.3), cOf(r, readVE() + 0.3)] };
  }
  const veField = (exp, label) => ({ id: 'VE', label: label || 'V<sub>E</sub> =', unit: 'mL', kind: 'read', tol: 0.3, d: 1, exp });

  const TASKS_TITR = [
    { id: 'eq', title: 'Écrire la réaction support', sub: 'Identifier l\'équation du titrage',
      avail: () => '', graph: null,
      steps: () => ['Repère l\'espèce titrée (dans le bécher) et le réactif titrant (dans la burette).', R().kind === 'ab'
        ? 'Place les couples des données sur une échelle de pK<sub>A</sub> (règle du gamma) : trouve l\'acide et la base qui réagissent.'
        : 'Repère l\'oxydant et le réducteur parmi l\'espèce titrée et le titrant (couples dans les données), puis combine les demi-équations.'],
      fields: () => { rndState = G.seed; return [{ id: 'eq', label: 'Équation support', kind: 'choice', opts: shuffle([['g', T.equation(R())]].concat(T.wrongEquations(R()).map((w, i) => ['b' + i, w]))), exp: () => 'g' }]; } },

    { id: 'tan', title: 'Méthode des tangentes', sub: 'Lire V<sub>E</sub> et pH<sub>E</sub> sur la construction',
      avail: () => S.suivi !== 'ph' ? 'Il faut un suivi pH-métrique.' : '', graph: 'tan',
      steps: () => ['Les deux tangentes parallèles et la parallèle équidistante sont tracées.', 'Repère le point E où la parallèle équidistante coupe la courbe.', 'Lis son abscisse V<sub>E</sub> et son ordonnée pH<sub>E</sub> sur les axes.'],
      fields: () => [veField(() => readTan().VE), { id: 'pHE', label: 'pH<sub>E</sub> =', kind: 'read', tol: 0.25, d: 1, exp: () => readTan().pHE },
        { id: 'nat', label: 'À l\'équivalence, la solution est', kind: 'choice', opts: [['a', 'acide'], ['n', 'neutre'], ['b', 'basique']], exp: () => { const p = readTan().pHE; return p < 6.6 ? 'a' : p > 7.4 ? 'b' : 'n'; } }] },

    { id: 'der', title: 'Méthode de la dérivée', sub: 'Lire V<sub>E</sub> à l\'extremum de dpH/dV',
      avail: () => S.suivi !== 'ph' ? 'Il faut un suivi pH-métrique.' : '', graph: 'der',
      steps: () => ['La courbe dérivée dpH/dV est tracée sous la courbe pH = f(V).', 'L\'équivalence correspond à l\'extremum (le pic) de la dérivée : lis son abscisse.'],
      fields: () => [veField(() => readDer())] },

    { id: 'cond', title: 'Titrage conductimétrique', sub: 'Lire V<sub>E</sub> au changement de pente et l\'expliquer',
      avail: () => S.suivi !== 'cond' ? 'Il faut un suivi conductimétrique.' : '', graph: 'lines',
      steps: () => ['Les deux droites qui modélisent les mesures sont tracées : lis l\'abscisse de leur point d\'intersection.', 'Explique la pente avant l\'équivalence à l\'aide des ions présents et des conductivités molaires ioniques λ (données).'],
      fields: () => { rndState = G.seed + 7; const W = condWhy(R()); const others = Object.keys(W.all).filter(k => k !== R().id && W.all[k] !== W.avant);
        return [veField(() => readLines()), { id: 'why', label: 'Avant l\'équivalence', kind: 'choice', opts: shuffle([['g', W.avant], ['b1', W.all[others[0]]], ['b2', W.all[others[3]]]]), exp: () => 'g' }]; } },

    { id: 'abs', title: 'Titrage suivi par absorbance', sub: 'Espèce qui absorbe et lecture de V<sub>E</sub>',
      avail: () => S.suivi !== 'abs' ? 'Il faut un suivi par absorbance.' : '', graph: 'lines',
      steps: () => ['À λ = ' + R().lambda + ' nm, une seule espèce absorbe : identifie-la grâce à l\'allure de la courbe.', 'Lis l\'abscisse du point d\'intersection des deux droites tracées.'],
      fields: () => { rndState = G.seed + 3; return [{ id: 'sp', label: 'Espèce qui absorbe', kind: 'choice', opts: shuffle([['g', R().absorber]].concat(R().others.map((o, i) => ['b' + i, o]))), exp: () => 'g' }, veField(() => readLines())]; } },

    { id: 'conc', title: 'Concentration de la solution titrée', sub: 'Relation à l\'équivalence',
      avail: () => '', graph: 'auto',
      steps: () => [S.suivi === 'col' ? 'Repère V<sub>E</sub> dans les données (changement de teinte).' : 'Détermine V<sub>E</sub> à partir du graphique.', 'Utilise la relation à l\'équivalence pour calculer la concentration c de la solution titrée.'],
      fields: () => [cField()] },

    { id: 'pka', title: 'pK<sub>A</sub> à la demi-équivalence', sub: 'Lire le pH pour V = V<sub>E</sub>/2',
      avail: () => S.suivi !== 'ph' ? 'Il faut un suivi pH-métrique.' : !weak() ? 'Il faut un acide faible (ou une base faible) titré(e).' : '', graph: 'tan',
      steps: () => ['Détermine V<sub>E</sub> par la méthode des tangentes (tracée).', 'Utilise la propriété de la demi-équivalence pour lire le pK<sub>A</sub> du couple.'],
      fields: () => [{ id: 'pKa', label: 'pK<sub>A</sub> =', kind: 'read', tol: 0.2, d: 1, exp: () => T.value(meas(readTan().VE / 2), 'ph'), alt: () => C.COUPLES[R().titre.cid].pKa }] },

    { id: 'ind', title: 'Choisir un indicateur coloré', sub: 'Zone de virage et pH à l\'équivalence',
      avail: () => S.suivi !== 'ph' ? 'Il faut un suivi pH-métrique.' : !suitableInd(readTan().pHE).length ? 'Aucun indicateur ne convient pour ce saut de pH.' : '', graph: 'tan',
      steps: () => ['Détermine pH<sub>E</sub> par la méthode des tangentes (tracée).', 'Choisis l\'indicateur adapté à l\'aide du tableau des indicateurs (données).'],
      fields: () => [{ id: 'i', label: 'Indicateur adapté', kind: 'choice', opts: T.INDICATORS.map((d, i) => ['' + i, d.name]), exp: () => suitableInd(readTan().pHE).map(String) }] },

    { id: 'ctx', title: 'Exploiter le titrage dans un contexte', sub: 'Du titrage à la composition du produit',
      avail: () => !R().ctx ? 'Pas de produit de la vie courante pour cette réaction.' : '', graph: 'auto',
      steps: () => { const x = R().ctx; return (S.suivi === 'col' ? ['Repère V<sub>E</sub> dans les données (changement de teinte).']
          : ['Réalise le titrage dans la fenêtre « Le montage » (ouverte ci-dessous) : la courbe se trace ici au fur et à mesure.', 'Une fois l\'équivalence dépassée, la construction apparaît : détermine V<sub>E</sub>.'])
        .concat(['Calcule la concentration c de la solution titrée.', x.mass ? 'Déduis-en la masse de fer contenue dans un comprimé (en mg).' : 'Déduis-en la concentration en masse C<sub>m</sub> du produit commercial.']); },
      fields: () => { const x = R().ctx, f = [cField()];
        if (x.mass) f.push({ id: 'm', label: 'm(Fe) dans un comprimé =', unit: 'mg', kind: 'sf2', exp: v => v('c') * x.Vfiole * x.M * 1000 });
        else f.push({ id: 'cm', label: 'C<sub>m</sub> du produit =', unit: 'g·L<sup>−1</sup>', kind: 'sf2', exp: v => v('c') * x.F * x.M });
        return f; } }
  ];
  const TASKS_ETAL = [
    { id: 'lect', title: 'Lecture graphique', sub: 'Lire c<sub>S</sub> sur la droite d\'étalonnage', avail: () => '', graph: 'etal',
      steps: () => { const e = T.ETAL[S.etal]; return ['Place la mesure de la solution S (' + (e.grandeur === 'abs' ? 'A' : 'σ') + '<sub>S</sub>, dans les données) sur l\'axe des ordonnées.', 'Rejoins la droite d\'étalonnage, puis descends sur l\'axe des abscisses : lis c<sub>S</sub> (attention à la puissance de 10 de l\'axe).'].concat(e.F > 1 ? ['Tiens compte de la dilution : c<sub>produit</sub> = ' + e.F + ' × c<sub>S</sub>.'] : []); },
      fields: () => { const e = T.ETAL[S.etal], P = etalPlot({});
        return [e.F > 1 ? { id: 'cp', label: 'c<sub>produit</sub> =', unit: 'mol·L<sup>−1</sup>', kind: 'reads', tol: e.F * P.xminor * 0.75, exp: () => e.F * yS() / P.k }
                        : { id: 'cS', label: 'c<sub>S</sub> =', unit: 'mol·L<sup>−1</sup>', kind: 'reads', tol: P.xminor * 0.75, exp: () => yS() / P.k }]; } },
    { id: 'calc', title: 'Par le calcul', sub: 'Coefficient directeur k, puis la concentration cherchée', avail: () => '', graph: 'etal',
      steps: () => { const e = T.ETAL[S.etal], y = e.grandeur === 'abs' ? 'A' : 'σ'; return ['La droite passe par l\'origine : ' + y + ' = k × c. Calcule k avec un point de la droite (par exemple un étalon bien placé).', 'Calcule c<sub>S</sub> = ' + y + '<sub>S</sub> / k.'].concat(e.F > 1 ? ['Tiens compte de la dilution (facteur ' + e.F + ').'] : []).concat(e.ctx.M ? ['Calcule la concentration en masse C<sub>m</sub> = c × M' + (e.ctx.unitMg ? ' en mg·L<sup>−1</sup>.' : '.')] : []); },
      fields: () => { const e = T.ETAL[S.etal], P = etalPlot({}), f = [
          { id: 'k', label: 'k =', unit: e.grandeur === 'abs' ? 'L·mol<sup>−1</sup>' : 'mS·m<sup>−1</sup>·L·mol<sup>−1</sup>', kind: 'sf2', exp: () => P.k, tolRel: 0.05 }];
        if (e.ctx.M) f.push({ id: 'cm', label: 'C<sub>m</sub> du produit =', unit: e.ctx.unitMg ? 'mg·L<sup>−1</sup>' : 'g·L<sup>−1</sup>', kind: 'sf2', exp: v => yS() / v('k') * e.F * e.ctx.M * (e.ctx.unitMg ? 1000 : 1) });
        else if (e.F > 1) f.push({ id: 'cp', label: 'c<sub>produit</sub> =', unit: 'mol·L<sup>−1</sup>', kind: 'sf2', exp: v => yS() / v('k') * e.F });
        else f.push({ id: 'cS', label: 'c<sub>S</sub> =', unit: 'mol·L<sup>−1</sup>', kind: 'sf2', exp: v => yS() / v('k') });
        return f; } }
  ];
  const TASKS = () => S.act === 'titr' ? TASKS_TITR : TASKS_ETAL;
  const curTask = () => TASKS().find(t => t.id === G.task);

  /* Situation tirée au hasard (keep : garder les réglages choisis par l'élève, ne tirer que la concentration inconnue) */
  function guidedSituation(keep) {
    G.seed = 1 + Math.floor(Math.random() * 100000);
    if (S.act === 'etal') {
      if (!keep) S.etal = pick(T.ETALONS).id;
      const s = T.ETAL[S.etal].sample; S.cS = sig(s[0] + Math.random() * (s[1] - s[0]), 2);
      return;
    }
    for (let k = 0; k < 200; k++) {
      if (!keep) {
        const r = pick(T.REACTIONS); S.reac = r.id; S.suivi = pick(r.suivis);
        defaultsFor(S.reac, S.suivi);
        S.V0 = pick([10, 20]);
        const t = T.TITRANTS[r.titrant];
        S.ct = r.kind === 'ab' ? pick([0.02, 0.05, 0.1]) : r.id === 'fe' ? (S.suivi === 'abs' ? pick([1e-3, 2e-3]) : pick([2e-3, 5e-3, 1e-2])) : pick([5e-3, 1e-2]);
        if (!t.cList.includes(S.ct)) S.ct = t.cList[2];
        S.thiod = r.id === 'i2' && S.suivi === 'col';
      }
      const r = R();
      S.c0 = sig((9 + Math.random() * 8) * r.a * S.ct / (r.b * S.V0), 2);
      const ve = VE();
      if (ve < 6 || ve > 19) { if (keep) break; continue; }
      if (S.suivi === 'col' && r.kind === 'ab') {
        const ok = suitableInd(readTan().pHE);
        if (!ok.length) { if (keep) { S.suivi = 'ph'; } else continue; }
        else S.ind = keep && ok.includes(S.ind) ? S.ind : pick(ok);
      }
      break;
    }
    G.VEcol = Math.round((VE() + 0.1 * T.noise(G.seed, 7)) * 10) / 10;
    // l'expérience « faite » : points de mesure
    fullRun(); S.tools = {};
  }

  function freeze(on) {
    G.frozen = on;
    document.querySelectorAll('.setup input, .setup select, .setup button:not(.sheet__close)').forEach(e => { e.disabled = on; });
    $('.setup').classList.toggle('frozen', on);
    $('.setup').classList.toggle('guided', G.on);
    $('#lockBtn').hidden = !(G.on && G.edit);
    document.querySelectorAll('#act button').forEach(b => { b.disabled = G.on; });
    syncControls();
  }
  function startGuided() {
    Object.assign(G, { on: true, edit: false, mod: false, task: null, checked: false, inputs: {}, fields: null, res: null });
    G.n++;
    guidedSituation(false);
    syncControls(); update(true);
    freeze(true);
    renderGuide();
    $('#guideBtn').textContent = 'Nouvelle situation';
  }
  function stopGuided() {
    G.on = false; G.edit = false; freeze(false); resetRun();
    $('#guideBtn').textContent = 'Mode guidé';
    renderGuide(); update(true);
  }
  function editSituation() {
    Object.assign(G, { edit: true, task: null, checked: false, inputs: {}, fields: null, res: null });
    freeze(false); applyVisibility(); renderGuide(); renderSummary();
    if (isPhone()) { document.body.classList.add('sheet-setup'); dockLabel(); }
  }
  function lockSituation() {
    Object.assign(G, { edit: false, mod: true, task: null, checked: false, inputs: {}, fields: null, res: null });
    document.body.classList.remove('sheet-setup');
    guidedSituation(true);
    syncControls(); update(true); freeze(true); renderGuide();
  }
  function selectTask(id) {
    Object.assign(G, { task: id, checked: false, inputs: {}, res: null, autofocus: true });
    if (S.act === 'titr') { if (runTask()) resetRun(); else fullRun(); }   // contexte : titrage à faire ; sinon, titrage déjà fait
    G.fields = curTask().fields();
    renderGuide(); update(false);
    if (runTask()) setOpen(PANELS.find(p => p.id === 'montage'), true);
  }

  /* Couples mis en jeu : avec leur pK_A en acide-base (règle du gamma) ; sans E° en oxydoréduction (hors programme) */
  function couplesData(r) {
    if (r.kind === 'redox') return r.couples;
    const fmt = k => { const c = C.COUPLES[k]; return c.acid.html + ' / ' + c.base.html + ' (pK<sub>A</sub> = ' + String(c.pKa).replace('.', ',') + ')'; };
    return [r.titre.cid, r.titrant === 'soude' ? 'ho' : 'h3o'].map(fmt).join(' ; ');
  }

  /* Données de la situation (colonne de gauche en mode guidé) */
  function renderData() {
    const li = [];
    if (S.act === 'titr') {
      const r = R(), t = T.TITRANTS[r.titrant];
      li.push('<b>Bécher :</b> V<sub>0</sub> = ' + mL(S.V0, 1) + ' de ' + (T.titreSp(r).sol || T.titreSp(r).html) + ' de concentration c <b>inconnue</b>' + (S.Veau ? ', plus ' + mL(S.Veau, 0) + ' d\'eau' : '') + '.');
      li.push('<b>Burette :</b> ' + t.html + ', c<sub>t</sub> = ' + sci(S.ct, 2) + ' mol·L<sup>−1</sup>.');
      if (G.task && G.task !== 'eq') li.push('<b>Réaction support :</b> ' + T.equation(r));
      if (G.task === 'eq') li.push('<b>Couples :</b> ' + couplesData(r) + '.');
      li.push('<b>Suivi :</b> ' + (S.suivi === 'ph' ? 'pH-métrie' : SUIVI[S.suivi].toLowerCase()) + (S.suivi === 'abs' ? ' à λ = ' + r.lambda + ' nm' : '') + '.');
      if (S.suivi === 'col') li.push(r.kind === 'ab' ? 'Indicateur : ' + T.INDICATORS[S.ind].name + ' ; changement de teinte observé pour <b>V = ' + mL(G.VEcol) + '</b>.'
        : (r.id === 'fe' ? 'La teinte violette persiste' : 'La teinte bleu-noir (thiodène) disparaît') + ' pour <b>V = ' + mL(G.VEcol) + '</b>.');
      if (S.suivi === 'cond') {
        const ks = new Set(); for (let V = 0; V <= VMAX; V += 5) Object.keys(meas(V).amounts).forEach(k => { if (spInfo(k).lambda) ks.add(k); });
        li.push('λ (mS·m<sup>2</sup>·mol<sup>−1</sup>) : ' + [...ks].map(k => spInfo(k).html + ' : ' + dec(spInfo(k).lambda, 2)).join(' ; ') + '.');
      }
      if (G.task === 'ind') li.push('Indicateurs : ' + T.INDICATORS.map(d => d.name + ' (' + dec(d.a, 1) + ' – ' + dec(d.b, 1) + ')').join(' ; ') + '.');
      if (G.task === 'ctx' && r.ctx) li.push(r.ctx.txt + ' ' + r.ctx.Mhtml + '.');
      if (G.checked) li.push('<b>Concentration réelle :</b> c = ' + sci(S.c0, 2) + ' mol·L<sup>−1</sup> (V<sub>E</sub> théorique = ' + mL(VE(), 2) + ').');
    } else {
      const e = T.ETAL[S.etal];
      li.push('<b>Espèce dosée :</b> ' + e.name + '.');
      li.push('<b>Mesure de la solution S :</b> ' + (e.grandeur === 'abs' ? 'A<sub>S</sub> = ' + dec(yS(), 3) + ' (λ = ' + e.lambda + ' nm, ℓ = 1,0 cm)' : 'σ<sub>S</sub> = ' + dec(yS(), 1) + ' mS·m<sup>−1</sup>') + '.');
      li.push(e.ctx.txt + (e.ctx.Mhtml ? ' ' + e.ctx.Mhtml + '.' : ''));
      li.push('Étalons : voir le tableau sous le graphique.');
      if (G.checked) li.push('<b>Concentration réelle :</b> c<sub>S</sub> = ' + sci(S.cS, 2) + ' mol·L<sup>−1</sup>.');
    }
    $('#summary').innerHTML = '<h2>Données de la situation</h2><ul class="data">' + li.map(x => '<li>' + x + '</li>').join('') + '</ul>';
  }

  /* Graphique de l'exercice (constructions tracées, lecture à faire) */
  function guideGraph(kind) {
    const W = isPhone() ? 460 : 780, H = isPhone() ? 400 : 470;
    if (kind === 'etal') {
      const P = etalPlot({ yline: false, W, H }), e = T.ETAL[S.etal];
      return P.svg + '<table class="ions" style="max-width:640px"><thead><tr><th>Étalon</th>' + P.pts.map((p, i) => '<th>' + (i + 1) + '</th>').join('') + '</tr></thead><tbody>' +
        '<tr><td>c (mol·L<sup>−1</sup>)</td>' + P.pts.map(p => '<td>' + sci(p[0], 2) + '</td>').join('') + '</tr><tr><td>' + (e.grandeur === 'abs' ? 'A' : 'σ (mS·m<sup>−1</sup>)') + '</td>' +
        P.pts.map(p => '<td>' + (e.grandeur === 'abs' ? dec(p[1], 3) : dec(p[1], 1)) + '</td>').join('') + '</tr></tbody></table>';
    }
    if (kind === 'auto') kind = S.suivi === 'ph' ? 'tan' : S.suivi === 'col' ? null : 'lines';
    if (!kind) return '';
    const done = ran();
    // par défaut : seulement les points de mesure (la « courbe complète » du modèle est une option)
    let html = '<div class="toolbar"><label class="chk"><input type="checkbox" id="g-model"' + (G.model ? ' checked' : '') + '> Courbe complète</label></div>' +
      (done ? '' : '<p class="note">La courbe se trace au fur et à mesure du titrage (fenêtre « Le montage »). Dépasse l\'équivalence pour faire apparaître la construction.</p>');
    if (kind === 'tan' || kind === 'der') {
      const pts = S.pts.slice().sort((a, b) => a - b).map(V => [V, T.value(meas(V), 'ph')]);
      const o = vAxisOpts('ph', 14, W, H);
      o.draw = (X, Y) => {
        let s = (G.model ? curveSvg(modelCurve('ph', 0.05), X, Y, 'cv cv--soft') : '') + dotsSvg(pts, X, Y);
        if (kind === 'tan' && done) {
          const t = readTan();
          s += lineSvg(t.t1, Math.max(0, t.V1 - 7), t.V1 + 7, X, Y, 'tg') + lineSvg(t.t2, t.V2 - 7, Math.min(VMAX, t.V2 + 7), X, Y, 'tg') + lineSvg(t.tm, t.V1 - 4, t.V2 + 4, X, Y, 'tg tg--m');
        }
        return s;
      };
      html += plot(o);
      if (kind === 'der' && done) {
        const d = derC(), dmax = Math.max(...d.pts.map(p => Math.abs(p[1])));
        const sgn = d.pts.reduce((a, p) => Math.abs(p[1]) > Math.abs(a) ? p[1] : a, 0) < 0 ? -1 : 1, ya = niceAxis(dmax);
        html += plot({ x0: 0, x1: VMAX, xs: 1, xm: 0.5, xl: 2, y0: 0, y1: ya.max, ys: ya.step, ym: ya.minor, xLab: 'V versé (mL)', yLab: (sgn < 0 ? '−' : '') + 'dpH/dV (mL⁻¹)', W, H: Math.round(H * 0.6),
          draw: (X, Y) => curveSvg(d.pts.map(p => [p[0], sgn * p[1]]), X, Y, 'cv cv--der') });
      }
      return html;
    }
    // droites : points de mesure (avec l'imprécision des mesures) et droites modélisées
    const g = S.suivi, pts = S.pts.map((V, i) => [V, noisy(V, g, i + 1)]), l = linesC(), full = modelCurve(g);
    const o = vAxisOpts(g, Math.max(maxOf(full), l.yE) * 1.05, W, H);
    o.draw = (X, Y) => (G.model ? curveSvg(full, X, Y, 'cv cv--soft') : '') +
      (done ? lineSvg(l.l1, 0, Math.min(VMAX, l.VE + 5), X, Y, 'tg') + lineSvg(l.l2, Math.max(0, l.VE - 5), VMAX, X, Y, 'tg') : '') + dotsSvg(pts, X, Y);
    return html + plot(o);
  }
  function refreshGuideGraph() {
    const gg = $('#ggraph'), t = curTask();
    if (!gg || !t || !t.graph) return;
    gg.innerHTML = guideGraph(t.graph) + RULER_HINT; bindGraph(gg);
  }
  function bindGraph(gg) {
    bindRulers(gg);
    const m = $('#g-model', gg); if (m) m.addEventListener('change', () => { G.model = m.checked; refreshGuideGraph(); });
  }

  /* ---------- Vérification ---------- */
  function parseNum(m, e) {
    m = String(m == null ? '' : m).trim().replace(/\s/g, '').replace(',', '.').replace(/[−–]/g, '-');
    if (m === '' || !/^[-+]?(\d+\.?\d*|\.\d+)$/.test(m)) return NaN;
    let ee = String(e == null ? '' : e).trim().replace(/[−–]/g, '-');
    if (ee === '') ee = '0';
    if (!/^[-+]?\d+$/.test(ee)) return NaN;
    return Number(m) * Math.pow(10, +ee);
  }
  function okSf2(s, v, tolRel) {
    if (!Number.isFinite(s) || !Number.isFinite(v)) return false;
    if (tolRel && Math.abs(s - v) <= Math.abs(v) * tolRel) return true;
    const v2 = sig(v, 2);
    if (v2 === 0) return Math.abs(s) < 1e-30;
    const unit = Math.pow(10, Math.floor(Math.log10(Math.abs(v2))) - 1);
    return Math.abs(s - v2) <= unit * 1.0001;
  }
  // valeur calculée à partir d'une lecture graphique : tout l'intervalle de lecture est accepté (à l'arrondi près)
  function inRange(s, [lo, hi], v) {
    if (!Number.isFinite(s)) return false;
    const u = Math.pow(10, Math.floor(Math.log10(Math.abs(sig(v, 2)))) - 1) * 1.0001;
    return s >= Math.min(lo, hi) - u && s <= Math.max(lo, hi) + u;
  }
  const sciField = f => f.kind === 'sf2' || f.kind === 'reads';
  function check() {
    const fs = G.fields, exact = {}, stud = {}, ok = {};
    fs.forEach(f => { exact[f.id] = f.kind === 'choice' ? f.exp() : f.exp(id => exact[id]); });
    fs.forEach(f => {
      const inp = G.inputs[f.id] || {};
      if (f.kind === 'choice') { const ex = exact[f.id]; ok[f.id] = Array.isArray(ex) ? ex.includes(inp.c) : inp.c === ex; return; }
      const s = sciField(f) ? parseNum(inp.m, inp.e) : parseNum(inp.m, '');
      stud[f.id] = s;
      const chain = f.exp(id => ok[id] ? stud[id] : exact[id]);    // tient compte des valeurs (justes) de l'élève
      if (f.kind === 'sf2') ok[f.id] = okSf2(s, exact[f.id], f.tolRel) || okSf2(s, chain, f.tolRel) || (f.range ? inRange(s, f.range(), exact[f.id]) : false);
      else {
        const near = v => Number.isFinite(s) && Number.isFinite(v) && Math.abs(s - v) <= f.tol + 1e-9;
        ok[f.id] = near(exact[f.id]) || near(chain) || (f.alt ? near(f.alt()) : false);
      }
    });
    G.res = { exact, ok, score: fs.filter(f => ok[f.id]).length };
    G.checked = true;
    applyVisibility(); renderGuide(); renderSummary();
  }
  function expText(f, v) {
    if (f.kind === 'choice') { const vv = Array.isArray(v) ? v : [v]; return vv.map(x => f.opts.find(o => o[0] === x)[1]).join(' ou '); }
    if (f.kind === 'read') return dec(v, f.d) + (f.unit ? ' ' + f.unit : '') + ' (± ' + dec(f.tol, 2).replace(/0$/, '') + ')';
    return sci(v, 2) + (f.unit ? ' ' + f.unit : '');
  }
  function fieldHTML(f) {
    const inp = G.inputs[f.id] || {}, done = G.checked, ok = done && G.res.ok[f.id];
    const mark = done ? '<span class="mark ' + (ok ? 'mark--ok' : 'mark--ko') + '">' + (ok ? '✓' : '✗') + '</span>' : '';
    const exp = done ? '<span class="expv' + (ok ? ' expv--ok' : '') + '">' + (ok ? '' : 'Attendu : ') + expText(f, G.res.exact[f.id]) + '</span>' : '';
    const dis = done ? ' disabled' : '', esc = v => (v == null ? '' : String(v).replace(/"/g, '&quot;'));
    let ctl;
    if (f.kind === 'choice') ctl = '<span class="opts">' + f.opts.map(([v, l]) => {
      let cls = inp.c === v ? 'sel' : '';
      if (done) { const ex = G.res.exact[f.id], good = Array.isArray(ex) ? ex.includes(v) : v === ex; if (good) cls = 'good'; else if (inp.c === v) cls = 'bad'; }
      return '<button type="button" data-v="' + v + '" class="' + cls + '"' + dis + '>' + l + '</button>';
    }).join('') + '</span>';
    else if (!sciField(f)) ctl = '<input class="in-m" data-k="m" inputmode="decimal" value="' + esc(inp.m) + '"' + dis + '>' + (f.unit ? ' <span class="unit">' + f.unit + '</span>' : '');
    else ctl = '<input class="in-m" data-k="m" inputmode="decimal" value="' + esc(inp.m) + '"' + dis + '> × 10<sup><input class="in-e" data-k="e" type="number" step="1" value="' + esc(inp.e) + '"' + dis + '></sup>' + (f.unit ? ' <span class="unit">' + f.unit + '</span>' : '');
    return '<div class="fld q" data-f="' + f.id + '"><label>' + f.label + '</label>' + ctl + mark + exp + '</div>';
  }

  function renderGuide() {
    const el = $('#guide');
    el.hidden = !G.on;
    if (!G.on) { el.innerHTML = ''; return; }
    const t = curTask();
    let html = '<div class="guide__head"><span class="guide__badge">Mode guidé</span><span class="note">' + (S.act === 'titr' ? 'Titrage' : 'Dosage par étalonnage') + ' — situation n° ' + G.n + (G.mod ? ' (modifiée)' : '') + ' — les données sont <span class="pc-only">dans la colonne de gauche</span><span class="tel-only">en haut de la page (ou bouton « Données » en bas)</span>.</span>' +
      (G.edit ? '' : '<button type="button" class="btn btn--small" id="g-edit">Modifier la situation</button>') +
      '<button type="button" class="btn btn--small" id="g-quit">Quitter le mode guidé</button></div>';
    if (G.edit) {
      html += '<p class="guide__ask">Modifie les réglages <span class="pc-only">dans la colonne de gauche</span><span class="tel-only">(bouton « Réglages » en bas)</span>, puis bloque la situation : la concentration inconnue est tirée à nouveau, et les tâches possibles et les valeurs attendues sont recalculées.</p>' +
        '<div class="row"><button type="button" class="btn btn--accent" id="g-lock">Bloquer</button></div>';
    } else if (!t) {
      html += '<p class="guide__ask">Choisis une tâche :</p><div class="tasks">' + TASKS().map((x, i) => {
        const why = x.avail();
        return '<button type="button" class="task" data-t="' + x.id + '"' + (why ? ' disabled' : '') + '><span class="task__n">' + (i + 1) + '</span><span><b>' + x.title + '</b><span class="task__sub">' + (why || x.sub) + '</span></span></button>';
      }).join('') + '</div>';
    } else {
      html += '<div class="guide__task"><b>' + t.title + '</b> <span class="note">' + t.sub + '</span> <button type="button" class="linkbtn" id="g-change">Changer de tâche</button></div>';
      html += '<ol class="steps">' + t.steps().map(s => '<li>' + s + '</li>').join('') + '</ol>';
      if (t.graph) { const gr = guideGraph(t.graph); if (gr) html += '<div class="ggraph" id="ggraph">' + gr + RULER_HINT + '</div>'; }
      html += '<div class="fields">' + G.fields.map(fieldHTML).join('') + '</div>';
      if (!G.checked) html += '<div class="row"><button type="button" class="btn btn--accent" id="g-check">Vérifier</button><span class="note">Lectures graphiques : 1 décimale (V en mL). Calculs : 2 chiffres significatifs ; écris 3,9 × 10<sup>−4</sup> en tapant 3,9 puis −4.</span></div>';
      else html += '<div class="guide__res"><span class="score">' + G.res.score + ' / ' + G.fields.length + '</span> ' + (G.res.score === G.fields.length ? 'Bravo, tout est juste !' : 'Regarde les valeurs attendues ci-dessus.') +
        '<br><span class="note">Les fenêtres sont maintenant déverrouillées : compare avec ton raisonnement. « Nouvelle situation » pour recommencer.</span>' +
        ' <button type="button" class="linkbtn" id="g-again">Refaire une autre tâche sur cette situation</button></div>';
    }
    el.innerHTML = html;
    $('#g-quit', el).addEventListener('click', stopGuided);
    const ed = $('#g-edit', el); if (ed) ed.addEventListener('click', editSituation);
    const lk = $('#g-lock', el); if (lk) lk.addEventListener('click', lockSituation);
    el.querySelectorAll('.task').forEach(b => b.addEventListener('click', () => selectTask(b.dataset.t)));
    const reset = () => { Object.assign(G, { task: null, checked: false, fields: null, res: null, inputs: {} }); applyVisibility(); renderGuide(); renderSummary(); };
    const ch = $('#g-change', el); if (ch) ch.addEventListener('click', reset);
    const ag = $('#g-again', el); if (ag) ag.addEventListener('click', reset);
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
    else if (G.autofocus && flat[0] && !isPhone()) flat[0].focus({ preventScroll: true });
    G.autofocus = false;
    const gg = $('#ggraph', el); if (gg) bindGraph(gg);
  }

  /* ---------- Démarrage ---------- */
  buildPanels();
  bindControls();
  bindDock();
  resetRun();
  syncControls();
  update(true);
  if (location.hash === '#tout') PANELS.forEach(p => setOpen(p, true));
})();
