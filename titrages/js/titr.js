/* ===== Les Titrages : modèle chimique =====
   - Titrages acide-base : pH exact (électroneutralité + autoprotolyse de l'eau), avec les couples
     et les λ de l'appli Les Réactions Acide-Base (../acide-base/js/chem.js, chargé avant ce fichier).
   - Titrages d'oxydoréduction (suivi par absorbance ou par la couleur) : réaction totale.
   - Constructions graphiques : méthode des tangentes parallèles, dérivée, droites (conductimétrie, absorbance).
   - Dosages par étalonnage : loi de Beer-Lambert et loi de Kohlrausch. */
(function () {
  'use strict';
  const C = window.Chem, KE = C.KE, COUPLES = C.COUPLES;

  /* ---------- Indicateurs colorés (ceux de l'appli acide-base + rouge de méthyle), par zone de virage croissante ---------- */
  const INDICATORS = [C.INDICATORS[0],
    { name: 'Rouge de méthyle', a: 4.2, b: 6.2, ca: [214, 40, 60], cb: [242, 200, 40], ta: 'rouge', tb: 'jaune' },
    C.INDICATORS[1], C.INDICATORS[2], C.INDICATORS[3]];

  /* ---------- Solutions titrantes ---------- */
  const TITRANTS = {
    soude: { sol: 'Soude (Na⁺ + HO⁻)', html: 'soude (Na<sup>+</sup> + HO<sup>−</sup>)', sp: 'HO<sup>−</sup>', ion: 'Na', cList: [0.01, 0.02, 0.05, 0.1, 0.2] },
    hcl: { sol: 'Acide chlorhydrique (H₃O⁺ + Cl⁻)', html: 'acide chlorhydrique (H<sub>3</sub>O<sup>+</sup> + Cl<sup>−</sup>)', sp: 'H<sub>3</sub>O<sup>+</sup>', ion: 'Cl', cList: [0.01, 0.02, 0.05, 0.1, 0.2] },
    mno4: { sol: 'Permanganate de potassium (K⁺ + MnO₄⁻)', html: 'permanganate de potassium (K<sup>+</sup> + MnO<sub>4</sub><sup>−</sup>)', sp: 'MnO<sub>4</sub><sup>−</sup>', cList: [1e-3, 2e-3, 5e-3, 1e-2, 2e-2] },
    thio: { sol: 'Thiosulfate de sodium (2 Na⁺ + S₂O₃²⁻)', html: 'thiosulfate de sodium (2 Na<sup>+</sup> + S<sub>2</sub>O<sub>3</sub><sup>2−</sup>)', sp: 'S<sub>2</sub>O<sub>3</sub><sup>2−</sup>', cList: [2e-3, 5e-3, 1e-2, 2e-2, 5e-2] }
  };

  /* Coefficients d'absorption molaire (L·mol⁻¹·cm⁻¹), cuve de 1 cm : valeurs données dans les énoncés */
  const EPS = { mno4: 2.3e3, i2: 7.0e2 };

  /* ---------- Réactions de titrage ----------
     titre : couple et forme de l'espèce titrée (acide-base) ; a, b : nombres stœchiométriques (a titré + b titrant)
     ctx : contexte « vie courante » pour la tâche de concentration du produit */
  const REACTIONS = [
    { id: 'hcl', kind: 'ab', titre: { cid: 'h3o', form: 'acid' }, titrant: 'soude', a: 1, b: 1, suivis: ['ph', 'cond', 'col'],
      label: 'Acide chlorhydrique titré par la soude',
      ctx: { what: 'Le détartrant', txt: 'La solution titrée est un détartrant dilué 50 fois.', F: 50, M: 36.5, Mhtml: 'M(HCl) = 36,5 g·mol<sup>−1</sup>' } },
    { id: 'ch3cooh', kind: 'ab', titre: { cid: 'ch3cooh', form: 'acid' }, titrant: 'soude', a: 1, b: 1, suivis: ['ph', 'cond', 'col'],
      label: 'Acide éthanoïque (vinaigre) titré par la soude',
      ctx: { what: 'Le vinaigre', txt: 'La solution titrée est un vinaigre dilué 10 fois.', F: 10, M: 60.0, Mhtml: 'M(CH<sub>3</sub>COOH) = 60,0 g·mol<sup>−1</sup>' } },
    { id: 'hcooh', kind: 'ab', titre: { cid: 'hcooh', form: 'acid' }, titrant: 'soude', a: 1, b: 1, suivis: ['ph', 'cond', 'col'],
      label: 'Acide méthanoïque titré par la soude' },
    { id: 'nh4', kind: 'ab', titre: { cid: 'nh4', form: 'acid' }, titrant: 'soude', a: 1, b: 1, suivis: ['ph', 'cond'],
      label: 'Ion ammonium titré par la soude' },
    { id: 'soude', kind: 'ab', titre: { cid: 'ho', form: 'base' }, titrant: 'hcl', a: 1, b: 1, suivis: ['ph', 'cond', 'col'],
      label: 'Soude titrée par l\'acide chlorhydrique',
      ctx: { what: 'Le déboucheur', txt: 'La solution titrée est un déboucheur de canalisations dilué 100 fois.', F: 100, M: 40.0, Mhtml: 'M(NaOH) = 40,0 g·mol<sup>−1</sup>' } },
    { id: 'nh3', kind: 'ab', titre: { cid: 'nh4', form: 'base' }, titrant: 'hcl', a: 1, b: 1, suivis: ['ph', 'cond', 'col'],
      label: 'Ammoniac titré par l\'acide chlorhydrique',
      ctx: { what: 'Le produit ménager', txt: 'La solution titrée est un produit ménager ammoniaqué dilué 20 fois.', F: 20, M: 17.0, Mhtml: 'M(NH<sub>3</sub>) = 17,0 g·mol<sup>−1</sup>' } },
    { id: 'hco3', kind: 'ab', titre: { cid: 'co2', form: 'base' }, titrant: 'hcl', a: 1, b: 1, suivis: ['ph', 'cond', 'col'],
      label: 'Ion hydrogénocarbonate titré par l\'acide chlorhydrique' },
    { id: 'fe', kind: 'redox', titrant: 'mno4', a: 5, b: 1, suivis: ['abs', 'col'],
      label: 'Ions fer(II) titrés par le permanganate de potassium',
      sol: 'Sulfate de fer(II) acidifié (Fe²⁺ + SO₄²⁻)', sp: 'Fe<sup>2+</sup>',
      eq: 'MnO<sub>4</sub><sup>−</sup> + 5 Fe<sup>2+</sup> + 8 H<sup>+</sup> → Mn<sup>2+</sup> + 5 Fe<sup>3+</sup> + 4 H<sub>2</sub>O',
      wrong: ['MnO<sub>4</sub><sup>−</sup> + Fe<sup>2+</sup> + 8 H<sup>+</sup> → Mn<sup>2+</sup> + Fe<sup>3+</sup> + 4 H<sub>2</sub>O',
               'Mn<sup>2+</sup> + 5 Fe<sup>3+</sup> + 4 H<sub>2</sub>O → MnO<sub>4</sub><sup>−</sup> + 5 Fe<sup>2+</sup> + 8 H<sup>+</sup>'],
      absorber: 'MnO<sub>4</sub><sup>−</sup>', others: ['Fe<sup>2+</sup>', 'Fe<sup>3+</sup>', 'Mn<sup>2+</sup>'], lambda: 525,
      couples: 'MnO<sub>4</sub><sup>−</sup> / Mn<sup>2+</sup> et Fe<sup>3+</sup> / Fe<sup>2+</sup>',
      ctx: { what: 'Le comprimé', txt: 'Un comprimé de complément alimentaire a été dissous dans une fiole jaugée de 100,0 mL : c\'est la solution titrée.', Vfiole: 0.100, M: 55.8, Mhtml: 'M(Fe) = 55,8 g·mol<sup>−1</sup>', mass: true } },
    { id: 'i2', kind: 'redox', titrant: 'thio', a: 1, b: 2, suivis: ['abs', 'col'],
      label: 'Diiode titré par le thiosulfate de sodium',
      sol: 'Solution de diiode (I₂)', sp: 'I<sub>2</sub>',
      eq: 'I<sub>2</sub> + 2 S<sub>2</sub>O<sub>3</sub><sup>2−</sup> → 2 I<sup>−</sup> + S<sub>4</sub>O<sub>6</sub><sup>2−</sup>',
      wrong: ['I<sub>2</sub> + S<sub>2</sub>O<sub>3</sub><sup>2−</sup> → 2 I<sup>−</sup> + S<sub>4</sub>O<sub>6</sub><sup>2−</sup>',
               '2 I<sup>−</sup> + S<sub>4</sub>O<sub>6</sub><sup>2−</sup> → I<sub>2</sub> + 2 S<sub>2</sub>O<sub>3</sub><sup>2−</sup>'],
      absorber: 'I<sub>2</sub>', others: ['I<sup>−</sup>', 'S<sub>2</sub>O<sub>3</sub><sup>2−</sup>', 'S<sub>4</sub>O<sub>6</sub><sup>2−</sup>'], lambda: 470,
      couples: 'I<sub>2</sub> / I<sup>−</sup> et S<sub>4</sub>O<sub>6</sub><sup>2−</sup> / S<sub>2</sub>O<sub>3</sub><sup>2−</sup>',
      ctx: { what: 'La solution antiseptique', txt: 'La solution titrée est une solution antiseptique iodée diluée 10 fois.', F: 10, M: 253.8, Mhtml: 'M(I<sub>2</sub>) = 253,8 g·mol<sup>−1</sup>' } }
  ];
  const REAC = {}; REACTIONS.forEach(r => { REAC[r.id] = r; });

  /* Espèce titrée et équation support d'une réaction acide-base */
  function titreSp(r) {
    if (r.kind === 'redox') return { html: r.sp, sol: r.sol };
    const c = COUPLES[r.titre.cid];
    return c[r.titre.form];
  }
  function equation(r) {
    if (r.kind === 'redox') return r.eq;
    const c = COUPLES[r.titre.cid];
    if (r.titre.cid === 'h3o' || r.titre.cid === 'ho') return 'H<sub>3</sub>O<sup>+</sup> + HO<sup>−</sup> → 2 H<sub>2</sub>O';
    if (r.titre.form === 'acid') return c.acid.html + ' + HO<sup>−</sup> → ' + c.base.html + ' + H<sub>2</sub>O';
    return c.base.html + ' + H<sub>3</sub>O<sup>+</sup> → ' + c.acid.html + ' + H<sub>2</sub>O';
  }
  // Équations fausses mais plausibles (pour la tâche « réaction support »)
  function wrongEquations(r) {
    if (r.kind === 'redox') return r.wrong;
    const c = COUPLES[r.titre.cid];
    if (r.titre.cid === 'h3o' || r.titre.cid === 'ho') return [
      (r.titre.cid === 'h3o' ? 'Cl<sup>−</sup> + Na<sup>+</sup> → NaCl' : 'Na<sup>+</sup> + Cl<sup>−</sup> → NaCl'),
      '2 H<sub>2</sub>O → H<sub>3</sub>O<sup>+</sup> + HO<sup>−</sup>'];
    if (r.titre.form === 'acid') return [
      c.acid.html + ' + H<sub>2</sub>O → ' + c.base.html + ' + H<sub>3</sub>O<sup>+</sup>',
      c.base.html + ' + H<sub>2</sub>O → ' + c.acid.html + ' + HO<sup>−</sup>'];
    return [
      c.base.html + ' + H<sub>2</sub>O → ' + c.acid.html + ' + HO<sup>−</sup>',
      c.acid.html + ' + HO<sup>−</sup> → ' + c.base.html + ' + H<sub>2</sub>O'];
  }

  /* Volume à l'équivalence (mL) : n(titré)/a = n(titrant)/b */
  const veq = sit => { const r = REAC[sit.reac]; return sit.c0 * sit.V0 * r.b / (r.a * sit.ct); };

  /* ---------- État du bécher après ajout de Vv mL de titrant ---------- */
  function state(sit, Vv) {
    const r = REAC[sit.reac];
    const VL = (sit.V0 + sit.Veau + Vv) / 1000;           // volume total (L)
    const n0 = sit.c0 * sit.V0 / 1000, nt = sit.ct * Vv / 1000;
    const out = { V: Vv, VL, amounts: {} };
    if (r.kind === 'ab') {
      const spect = { Na: 0, Cl: 0 }, tot = {};
      const sp = COUPLES[r.titre.cid][r.titre.form];
      if (sp.counter) spect[sp.counter] += n0;
      if (r.titre.cid !== 'h3o' && r.titre.cid !== 'ho') tot[r.titre.cid] = n0;
      spect[TITRANTS[r.titrant].ion] += nt;
      const charge = h => {
        let q = h - KE / h + (spect.Na - spect.Cl) / VL;
        for (const cid in tot) {
          const c = COUPLES[cid], Ka = Math.pow(10, -c.pKa), Ct = tot[cid] / VL;
          q += Ct * (c.acid.z * h / (h + Ka) + c.base.z * Ka / (h + Ka));
        }
        return q;
      };
      let lo = -3, hi = 17;
      for (let i = 0; i < 70; i++) { const m = (lo + hi) / 2; if (charge(Math.pow(10, -m)) > 0) lo = m; else hi = m; }
      const pH = (lo + hi) / 2, h = Math.pow(10, -pH);
      const am = out.amounts, add = (k, n) => { if (n > 1e-15) am[k] = (am[k] || 0) + n; };
      for (const cid in tot) {
        const Ka = Math.pow(10, -COUPLES[cid].pKa);
        add(C.keyOf(cid, 'acid'), tot[cid] * h / (h + Ka));
        add(C.keyOf(cid, 'base'), tot[cid] * Ka / (h + Ka));
      }
      add('H3O', h * VL); add('HO', KE / h * VL); add('Na', spect.Na); add('Cl', spect.Cl);
      let s = 0;
      for (const k in am) s += (C.species(k).lambda || 0) * am[k] / VL * 1000;   // λ (mS·m²·mol⁻¹) × [X] (mol·m⁻³)
      out.pH = pH; out.sigma = s;
      if (sit.suivi === 'col') out.color = indColor(INDICATORS[sit.ind], pH);
    } else if (r.id === 'fe') {
      const x = Math.min(nt, n0 / 5), mn = nt - x, fe2 = n0 - 5 * x, fe3 = 5 * x;
      out.amounts = { 'MnO4': mn, 'Fe2': fe2, 'Fe3': fe3, 'Mn2': x };
      out.A = EPS.mno4 * mn / VL;
      // teinte : jaune pâle des ions fer(III), puis violet du permanganate en excès
      out.color = mix(mix([246, 248, 250], [236, 214, 120], Math.min(.35, fe3 / VL / 0.04)), [150, 30, 120], 1 - Math.pow(10, -out.A * 1.6));
    } else {
      const x = Math.min(n0, nt / 2), i2 = n0 - x;
      out.amounts = { 'I2': i2, 'S2O3': nt - 2 * x, 'I': 2 * x, 'S4O6': x };
      out.A = EPS.i2 * i2 / VL;
      const k = 1 - Math.pow(10, -out.A * 1.4);
      out.color = sit.thiod ? mix([246, 248, 250], [28, 30, 80], Math.min(1, (i2 / VL) / 2e-5)) : mix([246, 248, 250], [168, 92, 18], k);
    }
    return out;
  }
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * Math.max(0, Math.min(1, t))));
  function indColor(ind, pH) {
    const t = Math.min(1, Math.max(0, (pH - ind.a) / (ind.b - ind.a)));
    return mix(ind.ca, ind.cb, t);
  }
  const value = (st, g) => g === 'ph' ? st.pH : g === 'cond' ? st.sigma : st.A;

  /* ---------- Constructions graphiques (sur le modèle, donc sur la courbe tracée) ---------- */
  // Méthode des tangentes parallèles
  function tangents(sit, Vmax) {
    const VE = veq(sit), f = V => state(sit, V).pH, hh = 0.01;
    const s = f(Math.min(Vmax, VE * 1.3)) > f(VE * 0.7) ? 1 : -1;      // courbe croissante ou décroissante
    const g = V => s * f(V), d = V => (g(V + hh) - g(V - hh)) / (2 * hh);
    let Vp = VE, dp = -Infinity;
    for (let V = Math.max(0.05, VE - 1.5); V <= Math.min(Vmax - 0.05, VE + 1.5); V += 0.005) { const dv = d(V); if (dv > dp) { dp = dv; Vp = V; } }
    const m = Math.max(d(0.75 * VE), d(Math.min(Vmax - 0.2, 1.3 * VE)));
    let V1 = Vp, V2 = Vp;
    while (V1 > 0.05 && d(V1) > m) V1 -= 0.005;
    while (V2 < Vmax - 0.05 && d(V2) > m) V2 += 0.005;
    const b1 = g(V1) - m * V1, b2 = g(V2) - m * V2, bm = (b1 + b2) / 2;
    let lo = V1, hi = V2;
    for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (g(mid) - (m * mid + bm) < 0) lo = mid; else hi = mid; }
    const VEr = (lo + hi) / 2;
    const L = b => ({ a: s * m, b: s * b });                            // droite y = a V + b (en pH)
    return { V1, V2, pH1: f(V1), pH2: f(V2), t1: L(b1), t2: L(b2), tm: L(bm), VE: VEr, pHE: f(VEr), Vpeak: Vp };
  }
  // Courbe dérivée dpH/dV
  function derivative(sit, Vmax, step) {
    const f = V => state(sit, V).pH, pts = [], VE = veq(sit);
    for (let V = step; V <= Vmax - step / 2; V += step) pts.push([V, (f(V + 0.02) - f(V - 0.02)) / 0.04]);
    // pic cherché autour de l'équivalence (au tout début, la courbe peut aussi être raide)
    const zone = pts.filter(p => p[0] > 0.5 * VE && p[0] < 1.5 * VE);
    let best = zone[0] || pts[0];
    zone.forEach(p => { if (Math.abs(p[1]) > Math.abs(best[1])) best = p; });
    // sommet précis
    let Vp = best[0], dp = 0;
    for (let V = best[0] - step; V <= best[0] + step; V += 0.005) { const dv = Math.abs(f(V + 0.01) - f(V - 0.01)) / 0.02; if (dv > dp) { dp = dv; Vp = V; } }
    return { pts, Vpeak: Vp };
  }
  // Deux droites modélisant la courbe avant et après l'équivalence (conductimétrie, absorbance)
  function twoLines(sit, Vmax) {
    const VE = veq(sit), g = sit.suivi === 'cond' ? 'cond' : 'abs';
    const fit = (a, b) => {
      const xs = [], ys = [];
      for (let i = 0; i <= 20; i++) { const V = a + (b - a) * i / 20; xs.push(V); ys.push(value(state(sit, V), g)); }
      const n = xs.length, mx = xs.reduce((p, q) => p + q) / n, my = ys.reduce((p, q) => p + q) / n;
      let sxy = 0, sxx = 0; xs.forEach((x, i) => { sxy += (x - mx) * (ys[i] - my); sxx += (x - mx) * (x - mx); });
      const k = sxy / sxx; return { a: k, b: my - k * mx };
    };
    // points éloignés de l'équivalence (au voisinage, et au tout début pour un acide faible, les mesures s'écartent des droites)
    const l1 = fit(0.3 * VE, 0.8 * VE), l2 = fit(Math.min(1.2 * VE, Vmax - 2), Math.min(Vmax, 1.8 * VE));
    const VEr = (l2.b - l1.b) / (l1.a - l2.a);
    return { l1, l2, VE: VEr, yE: l1.a * VEr + l1.b };
  }

  /* ---------- Bruit de mesure reproductible (mode guidé) ---------- */
  function noise(seed, i) {
    let x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
    x -= Math.floor(x);
    let y = Math.sin(seed * 39.3468 + i * 11.135) * 24634.6345;
    y -= Math.floor(y);
    return (x + y - 1);                                            // entre −1 et 1, centré
  }

  /* ---------- Dosages par étalonnage ---------- */
  const ETALONS = [
    { id: 'e131', grandeur: 'abs', name: 'Bleu patenté E131 (sirop de menthe)', sp: 'E131', lambda: 640, k: 1.0e5,
      cs: [2e-6, 4e-6, 6e-6, 8e-6, 10e-6], sample: [3e-6, 9e-6], F: 50,
      ctx: { what: 'Le sirop de menthe', txt: 'Le sirop de menthe a été dilué 50 fois pour obtenir la solution S.' } },
    { id: 'kmno4', grandeur: 'abs', name: 'Permanganate de potassium (eau de Dakin)', sp: 'MnO<sub>4</sub><sup>−</sup>', lambda: 525, k: 2.3e3,
      cs: [2e-5, 4e-5, 6e-5, 8e-5, 10e-5], sample: [3e-5, 9e-5], F: 1,
      ctx: { what: 'L\'eau de Dakin', txt: 'L\'eau de Dakin est mesurée sans dilution (solution S).', M: 158.0, Mhtml: 'M(KMnO<sub>4</sub>) = 158,0 g·mol<sup>−1</sup>', unitMg: true } },
    { id: 'nacl', grandeur: 'cond', name: 'Chlorure de sodium (sérum physiologique)', sp: 'NaCl', k: (C.ION.Na.lambda + C.ION.Cl.lambda) * 1000,
      cs: [1e-3, 2e-3, 3e-3, 4e-3, 5e-3], sample: [2.2e-3, 4.6e-3], F: 50,
      ctx: { what: 'Le sérum physiologique', txt: 'Le sérum physiologique a été dilué 50 fois pour obtenir la solution S.', M: 58.5, Mhtml: 'M(NaCl) = 58,5 g·mol<sup>−1</sup>' } }
  ];
  const ETAL = {}; ETALONS.forEach(e => { ETAL[e.id] = e; });

  window.Titr = { INDICATORS, TITRANTS, EPS, REACTIONS, REAC, ETALONS, ETAL,
    titreSp, equation, wrongEquations, veq, state, value, tangents, derivative, twoLines, noise, indColor, mix };
})();
