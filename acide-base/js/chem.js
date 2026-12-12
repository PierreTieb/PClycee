/* ===== Les Réactions Acide-Base : modèle chimique =====
   - Le tableau d'avancement, Q_r et x_éq suivent le modèle du cours :
     une seule réaction AH + B ⇆ A⁻ + BH⁺, x_éq tel que Q_r(x_éq) = K.
   - Le pH et la composition détaillée viennent d'un calcul exact
     (électroneutralité + autoprotolyse de l'eau), cohérent avec ce modèle. */
(function () {
  'use strict';
  const KE = 1e-14;

  /* Ions spectateurs (λ en mS·m²·mol⁻¹) */
  const ION = {
    Na: { html: 'Na<sup>+</sup>', txt: 'Na⁺', z: 1, lambda: 5.01, name: 'ion sodium' },
    Cl: { html: 'Cl<sup>−</sup>', txt: 'Cl⁻', z: -1, lambda: 7.63, name: 'ion chlorure' }
  };

  /* Couples acide / base. solvent:true = l'eau (ni quantité, ni concentration).
     counter = ion spectateur apporté avec l'espèce quand on la met en solution. */
  const COUPLES = {
    h3o: { pKa: 0, label: 'H₃O⁺ / H₂O',
      acid: { html: 'H<sub>3</sub>O<sup>+</sup>', txt: 'H₃O⁺', name: 'ion oxonium', z: 1, lambda: 35.0, key: 'H3O',
              sol: 'Acide chlorhydrique (H₃O⁺ + Cl⁻)', counter: 'Cl', strong: true },
      base: { html: 'H<sub>2</sub>O', txt: 'H₂O', name: 'eau', z: 0, solvent: true } },
    ho: { pKa: 14, label: 'H₂O / HO⁻',
      acid: { html: 'H<sub>2</sub>O', txt: 'H₂O', name: 'eau', z: 0, solvent: true },
      base: { html: 'HO<sup>−</sup>', txt: 'HO⁻', name: 'ion hydroxyde', z: -1, lambda: 19.9, key: 'HO',
              sol: 'Soude (Na⁺ + HO⁻)', counter: 'Na', strong: true } },
    hcl: { pKa: -6, approx: true, label: 'HCl / Cl⁻',
      acid: { html: 'HCl', txt: 'HCl', name: 'chlorure d\'hydrogène', z: 0, lambda: 0,
              sol: 'Chlorure d\'hydrogène HCl (gaz dissous)' },
      base: { html: 'Cl<sup>−</sup>', txt: 'Cl⁻', name: 'ion chlorure', z: -1, lambda: 7.63, key: 'Cl',
              sol: 'Chlorure de sodium (Na⁺ + Cl⁻)', counter: 'Na' } },
    clch2: { pKa: 2.85, label: 'ClCH₂COOH / ClCH₂COO⁻',
      acid: { html: 'ClCH<sub>2</sub>COOH', txt: 'ClCH₂COOH', name: 'acide monochloroacétique', z: 0, lambda: 0,
              sol: 'Acide monochloroacétique ClCH₂COOH' },
      base: { html: 'ClCH<sub>2</sub>COO<sup>−</sup>', txt: 'ClCH₂COO⁻', name: 'ion monochloroacétate', z: -1, lambda: 4.0,
              sol: 'Monochloroacétate de sodium (Na⁺ + ClCH₂COO⁻)', counter: 'Na' } },
    hcooh: { pKa: 3.75, label: 'HCOOH / HCOO⁻',
      acid: { html: 'HCOOH', txt: 'HCOOH', name: 'acide méthanoïque', z: 0, lambda: 0,
              sol: 'Acide méthanoïque HCOOH' },
      base: { html: 'HCOO<sup>−</sup>', txt: 'HCOO⁻', name: 'ion méthanoate', z: -1, lambda: 5.46,
              sol: 'Méthanoate de sodium (Na⁺ + HCOO⁻)', counter: 'Na' } },
    ch3cooh: { pKa: 4.8, label: 'CH₃COOH / CH₃COO⁻',
      acid: { html: 'CH<sub>3</sub>COOH', txt: 'CH₃COOH', name: 'acide éthanoïque', z: 0, lambda: 0,
              sol: 'Acide éthanoïque CH₃COOH (vinaigre)' },
      base: { html: 'CH<sub>3</sub>COO<sup>−</sup>', txt: 'CH₃COO⁻', name: 'ion éthanoate', z: -1, lambda: 4.09,
              sol: 'Éthanoate de sodium (Na⁺ + CH₃COO⁻)', counter: 'Na' } },
    c3h7: { pKa: 4.82, label: 'C₃H₇COOH / C₃H₇COO⁻',
      acid: { html: 'C<sub>3</sub>H<sub>7</sub>COOH', txt: 'C₃H₇COOH', name: 'acide butanoïque', z: 0, lambda: 0,
              sol: 'Acide butanoïque C₃H₇COOH' },
      base: { html: 'C<sub>3</sub>H<sub>7</sub>COO<sup>−</sup>', txt: 'C₃H₇COO⁻', name: 'ion butanoate', z: -1, lambda: 3.58,
              sol: 'Butanoate de sodium (Na⁺ + C₃H₇COO⁻)', counter: 'Na' } },
    co2: { pKa: 6.4, label: 'CO₂,H₂O / HCO₃⁻',
      acid: { html: 'CO<sub>2</sub>,H<sub>2</sub>O', txt: 'CO₂', name: 'dioxyde de carbone dissous', z: 0, lambda: 0,
              sol: 'Eau gazeuse (CO₂ dissous)' },
      base: { html: 'HCO<sub>3</sub><sup>−</sup>', txt: 'HCO₃⁻', name: 'ion hydrogénocarbonate', z: -1, lambda: 4.45,
              sol: 'Hydrogénocarbonate de sodium (Na⁺ + HCO₃⁻)', counter: 'Na' } },
    nh4: { pKa: 9.2, label: 'NH₄⁺ / NH₃',
      acid: { html: 'NH<sub>4</sub><sup>+</sup>', txt: 'NH₄⁺', name: 'ion ammonium', z: 1, lambda: 7.34,
              sol: 'Chlorure d\'ammonium (NH₄⁺ + Cl⁻)', counter: 'Cl' },
      base: { html: 'NH<sub>3</sub>', txt: 'NH₃', name: 'ammoniac', z: 0, lambda: 0,
              sol: 'Ammoniac NH₃' } }
  };

  /* Choix proposés selon le mode */
  const LISTS = {
    'acid-water': { acids: ['hcl', 'clch2', 'hcooh', 'ch3cooh', 'c3h7', 'co2', 'nh4'] },
    'base-water': { bases: ['nh4', 'co2', 'ch3cooh', 'c3h7', 'hcooh', 'clch2'] },
    'acid-base': { acids: ['h3o', 'clch2', 'hcooh', 'ch3cooh', 'c3h7', 'co2', 'nh4'],
                   bases: ['ho', 'nh4', 'co2', 'ch3cooh', 'c3h7', 'hcooh', 'clch2'] }
  };
  /* Couples affichés sur l'échelle des pKa */
  const SCALE = ['h3o', 'clch2', 'hcooh', 'ch3cooh', 'c3h7', 'co2', 'nh4', 'ho'];

  /* Valeurs proposées par les curseurs */
  const C_LIST = [1e-4, 2e-4, 5e-4, 1e-3, 2e-3, 5e-3, 1e-2, 2e-2, 5e-2, 0.1, 0.2, 0.5, 1];
  const N_LIST = [0, 1e-6, 2e-6, 5e-6, 1e-5, 2e-5, 5e-5, 1e-4, 2e-4, 5e-4, 1e-3, 2e-3, 5e-3, 1e-2];

  const keyOf = (cid, form) => {
    const sp = COUPLES[cid][form];
    return sp.key || (form === 'acid' ? 'a:' : 'b:') + cid;
  };

  /* Description d'une espèce à partir de sa clé */
  function species(key) {
    if (key === 'H3O') return COUPLES.h3o.acid;
    if (key === 'HO') return COUPLES.ho.base;
    if (key === 'Na') return ION.Na;
    if (key === 'Cl') return ION.Cl;
    const [f, cid] = key.split(':');
    return COUPLES[cid][f === 'a' ? 'acid' : 'base'];
  }

  /* ---------- Calcul complet d'une situation ---------- */
  function compute(st) {
    const ca = st.mode === 'base-water' ? 'ho' : st.acid;   // couple dont l'acide réagit
    const cb = st.mode === 'acid-water' ? 'h3o' : st.base;  // couple dont la base réagit
    const A = COUPLES[ca], B = COUPLES[cb];
    const useS1 = st.mode !== 'base-water', useS2 = st.mode !== 'acid-water';
    const V1 = useS1 ? st.V1 / 1000 : 0, V2 = useS2 ? st.V2 / 1000 : 0;
    const V = V1 + V2;
    const nA = useS1 ? st.c1 * V1 : 0;
    const nB = useS2 ? st.c2 * V2 : 0;

    // Réactifs et produits de la réaction support
    const R1 = { sp: A.acid, key: keyOf(ca, 'acid'), n0: A.acid.solvent ? null : nA, side: 'R' };
    const R2 = { sp: B.base, key: keyOf(cb, 'base'), n0: B.base.solvent ? null : nB, side: 'R' };
    const P1 = { sp: A.base, key: keyOf(ca, 'base'), n0: A.base.solvent ? null : (st.p1 || 0), side: 'P' };
    const P2 = { sp: B.acid, key: keyOf(cb, 'acid'), n0: B.acid.solvent ? null : (st.p2 || 0), side: 'P' };
    const R = [R1, R2], P = [P1, P2];

    const logK = B.pKa - A.pKa;          // K = 10^(pKa(base) − pKa(acide))
    const K = Math.pow(10, logK);

    const solR = R.filter(s => s.n0 !== null), solP = P.filter(s => s.n0 !== null);
    const xmax = Math.min(...solR.map(s => s.n0));
    const xmin = solP.length ? -Math.min(...solP.map(s => s.n0)) : 0;

    // log10 Q(x) (concentrations en mol·L⁻¹, c° = 1 mol·L⁻¹)
    function logQ(x) {
      let s = 0;
      for (const p of solP) { const n = p.n0 + x; if (n <= 0) return -Infinity; s += Math.log10(n / V); }
      for (const r of solR) { const n = r.n0 - x; if (n <= 0) return Infinity; s -= Math.log10(n / V); }
      return s;
    }
    const logQi = logQ(0);

    // x_éq : Q(x_éq) = K, par dichotomie (Q croît avec x)
    let lo = xmin, hi = xmax;
    for (let i = 0; i < 200; i++) {
      const m = (lo + hi) / 2;
      if (m === lo || m === hi) break;
      if (logQ(m) < logK) lo = m; else hi = m;
    }
    const xeq = (lo + hi) / 2;
    const tau = xmax > 0 && xeq >= 0 ? xeq / xmax : null;
    const sens = Math.abs(logQi - logK) < 1e-9 ? 'eq' : (logQi < logK ? 'direct' : 'indirect');

    // ----- Composition exacte (pH) -----
    const spect = { Na: 0, Cl: 0 };
    const addCounter = (sp, n) => { if (sp && sp.counter && n > 0) spect[sp.counter] += n; };
    if (useS1) addCounter(A.acid, nA);
    if (useS2) addCounter(B.base, nB);
    addCounter(A.base, P1.n0 || 0);
    addCounter(B.acid, P2.n0 || 0);

    const tot = {};   // couples faibles (hors couples de l'eau) : quantité totale
    const addTot = (cid, n) => { if (cid === 'h3o' || cid === 'ho' || !(n > 0)) return; tot[cid] = (tot[cid] || 0) + n; };
    addTot(ca, nA + (P1.n0 || 0));
    addTot(cb, nB + (P2.n0 || 0));
    // H3O+ apportés par l'acide chlorhydrique, HO- par la soude : acide/base forts, seuls comptent les ions spectateurs
    const charge = (h) => {
      let q = h - KE / h + (spect.Na - spect.Cl) / V;
      for (const cid in tot) {
        const c = COUPLES[cid], Ka = Math.pow(10, -c.pKa), Ct = tot[cid] / V;
        const aa = h / (h + Ka), ab = Ka / (h + Ka);
        q += Ct * (c.acid.z * aa + c.base.z * ab);
      }
      return q;
    };
    let pLo = -3, pHi = 17;
    for (let i = 0; i < 100; i++) {
      const m = (pLo + pHi) / 2;
      if (charge(Math.pow(10, -m)) > 0) pLo = m; else pHi = m;
    }
    const pH = (pLo + pHi) / 2, h = Math.pow(10, -pH);

    const amounts = {};   // quantités à l'état final (mol)
    const add = (k, n) => { if (n > 0) amounts[k] = (amounts[k] || 0) + n; };
    for (const cid in tot) {
      const c = COUPLES[cid], Ka = Math.pow(10, -c.pKa);
      add(keyOf(cid, 'acid'), tot[cid] * h / (h + Ka));
      add(keyOf(cid, 'base'), tot[cid] * Ka / (h + Ka));
    }
    add('H3O', h * V); add('HO', KE / h * V);
    add('Na', spect.Na); add('Cl', spect.Cl);

    const initial = {};   // composition avant réaction (l'eau n'est pas comptée)
    const addI = (k, n) => { if (n > 0) initial[k] = (initial[k] || 0) + n; };
    for (const s of [R1, R2, P1, P2]) if (s.n0 !== null) addI(s.key, s.n0);
    addI('Na', spect.Na); addI('Cl', spect.Cl);

    return { st, ca, cb, A, B, V, V1, V2, nA, nB, R1, R2, P1, P2, solR, solP,
             K, logK, xmax, xmin, xeq, tau, logQ, logQi, sens, pH, amounts, initial,
             couplesInvolved: [ca, cb].filter(c => c !== 'h3o' && c !== 'ho' && c !== 'hcl') };
  }

  /* Indicateurs colorés : [nom, début, fin, teinte acide, teinte basique] */
  const INDICATORS = [
    { name: 'Hélianthine', a: 3.1, b: 4.4, ca: [214, 48, 49], cb: [246, 196, 48], ta: 'rouge', tb: 'jaune' },
    { name: 'Bleu de bromothymol (BBT)', a: 6.0, b: 7.6, ca: [238, 205, 52], cb: [44, 98, 196], ta: 'jaune', tb: 'bleu' },
    { name: 'Phénolphtaléine', a: 8.2, b: 10.0, ca: [236, 240, 244], cb: [214, 52, 140], ta: 'incolore', tb: 'rose' },
    { name: 'Thymolphtaléine', a: 9.3, b: 10.5, ca: [236, 240, 244], cb: [40, 86, 200], ta: 'incolore', tb: 'bleu' }
  ];
  function indicatorColor(ind, pH) {
    const t = Math.min(1, Math.max(0, (pH - ind.a) / (ind.b - ind.a)));
    return ind.ca.map((v, i) => Math.round(v + (ind.cb[i] - v) * t));
  }

  window.Chem = { KE, ION, COUPLES, LISTS, SCALE, C_LIST, N_LIST, INDICATORS, compute, species, keyOf, indicatorColor };
})();
