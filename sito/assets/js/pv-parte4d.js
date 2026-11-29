/* =========================================================================
   pv-parte4d.js — video della Parte 4 (Limiti): l'approssimazione normale
   (4.25 De Moivre–Laplace, 4.26 correzione di continuità, 4.29 quanti dati servono)
   e il processo di Poisson (4.35 il processo, 4.37 le attese fra gli arrivi).
   Le altre sezioni stanno in pv-parte4.js, pv-parte4b.js e pv-parte4c.js.
   Si appoggia a pv.js: ogni video è un PV.add(id, {...}).
   Tutti i tempi sono in secondi; le coordinate sono nel riquadro 640 × 360.
   ========================================================================= */
(function () {
  'use strict';
  const { f, lerp, seg, E, p, arc, rnd, C, SANS, rect, circ, ln, path, g, draw, tx, txc, check, cross, vis, on, bump, heading, brace, pills } = PV.h;
  const OK = 'var(--verde)', NO = 'var(--rosso)';
  const nz = (v, d = 2) => String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ','); // numero con la virgola, senza zeri inutili
  const nd = (v, d) => v.toFixed(d).replace('.', ','); // numero con d decimali e la virgola
  const sg0 = (v) => (v < 0 ? '−' : '') + Math.abs(v); // intero con segno meno tipografico

  /* freccia da (x1,y1) a (x2,y2) che si disegna (u da 0 a 1); la punta compare a fine corsa */
  function arrow(x1, y1, x2, y2, u, col, op = 1, sw = 2.2) {
    const a = Math.atan2(y2 - y1, x2 - x1), h = 8;
    let o = path(`M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`, { stroke: col, sw, op, lc: 'round', ...draw(u) });
    if (u > 0.92) o += path(`M${f(x2)} ${f(y2)}L${f(x2 - h * Math.cos(a - 0.45))} ${f(y2 - h * Math.sin(a - 0.45))}M${f(x2)} ${f(y2)}L${f(x2 - h * Math.cos(a + 0.45))} ${f(y2 - h * Math.sin(a + 0.45))}`, { stroke: col, sw, lc: 'round', op });
    return o;
  }
  /* poligonale di una funzione fn su [a,b], con X(x) e Y(y) che portano a pixel */
  function curve(fn, a, b, X, Y, n = 90) {
    let d = '';
    for (let i = 0; i <= n; i++) {
      const x = lerp(a, b, i / n);
      d += (i ? 'L' : 'M') + f(X(x)) + ' ' + f(Y(fn(x)));
    }
    return d;
  }
  /* area sotto fn fra a e b, chiusa sulla quota base */
  const areaD = (fn, a, b, X, Y, base, n = 90) => curve(fn, a, b, X, Y, n) + `L${f(X(b))} ${base}L${f(X(a))} ${base}Z`;

  /* ---------- numeri: normale, binomiale, Poisson ---------- */
  const SQ2PI = Math.sqrt(2 * Math.PI);
  const npdf = (x, m = 0, s = 1) => Math.exp(-((x - m) ** 2) / (2 * s * s)) / (s * SQ2PI);
  function erf(x) { // Abramowitz-Stegun 7.1.26 (errore < 1,5·10^-7)
    const s = x < 0 ? -1 : 1, a = Math.abs(x), u = 1 / (1 + 0.3275911 * a);
    return s * (1 - (((((1.061405429 * u - 1.453152027) * u) + 1.421413741) * u - 0.284496736) * u + 0.254829592) * u * Math.exp(-a * a));
  }
  const Phi = (z) => 0.5 * (1 + erf(z / Math.SQRT2));
  const LF = [0]; // logaritmi dei fattoriali
  for (let i = 1; i <= 2000; i++) LF[i] = LF[i - 1] + Math.log(i);
  const binP = (n, k, pr) => (k < 0 || k > n ? 0 : Math.exp(LF[n] - LF[k] - LF[n - k] + k * Math.log(pr) + (n - k) * Math.log(1 - pr)));
  const poiP = (k, m) => (k < 0 ? 0 : Math.exp(-m + k * Math.log(m) - LF[k]));

  /* n che cresce per tappe: sch = [[inizio sosta, fine sosta, n], …]; fra una sosta e l'altra n sale in scala logaritmica;
     lab vale 1 nelle soste e 0 a metà salita (serve a spegnere i numeri sull'asse mentre il disegno si ingrandisce) */
  function ramp(t, sch, step = 1) { // step = 2: solo n pari, così con p = 1/2 la colonna centrale resta al centro
    for (let i = 0; i < sch.length; i++) {
      const [, b, n] = sch[i], nx = sch[i + 1];
      if (!nx || t <= b) return { n, lab: 1 };
      if (t < nx[0]) {
        const u = seg(t, b, nx[0]);
        return { n: Math.max(step, step * Math.round(Math.exp(lerp(Math.log(n), Math.log(nx[2]), E.io(u))) / step)), lab: 1 - Math.sin(Math.PI * u) };
      }
    }
    return { n: sch[0][2], lab: 1 };
  }

  /* ======================================================================
     4.25 · De Moivre–Laplace: le colonne della binomiale diventano una campana
     ====================================================================== */
  const DB = 292, DH = 146, DX = (z) => 320 + 70 * z; // quota dell'asse, altezza massima, ascissa in unità di σ
  const DCURVE = curve((z) => Math.exp((-z * z) / 2), -4.2, 4.2, DX, (v) => DB - DH * v, 84); // la campana, sempre la stessa
  const DTOK = [1, 1, 0, 1, 0, 0, 1, 1, 0, 1]; // dieci lanci, sei teste
  const DCUM = DTOK.map((_, k) => DTOK.slice(0, k + 1).reduce((a, b) => a + b, 0)); // somma corrente
  /* gettone di un lancio: u da 0 (dorso) a 1 (faccia), con giro intorno all'asse verticale */
  function tok(x, y, v, u, op, k = 1) {
    const sx = u <= 0 || u >= 1 ? 1 : Math.abs(Math.cos(Math.PI * u));
    const face = u >= 0.5
      ? (v ? circ(0, 0, 18, { fill: C.A, fo: 0.9, stroke: C.A, sw: 2 }) + tx(0, 7, 1, { ff: SANS, size: 20, fill: C.paper }) : circ(0, 0, 18, { fill: C.paper, stroke: C.soft, sw: 2 }) + tx(0, 7, 0, { ff: SANS, size: 20, fill: C.soft }))
      : circ(0, 0, 18, { fill: C.paper, stroke: C.soft, sw: 1.6, da: '4 3' });
    return g({ op, tf: `translate(${f(x)} ${f(y)}) scale(${f(sx * k)} ${f(k)})` }, face);
  }
  /* colonne di Bin(n, pr) in unità di σ (altezza × σ√(2π): il picco resta della stessa misura), asse e numeri sull'asse */
  function dmBars(n, pr, op, grow, lab, zop) {
    const mu = n * pr, sg = Math.sqrt(n * pr * (1 - pr)), W = 70 / sg, gap = W > 14 ? 1.4 : W > 7 ? 0.7 : 0;
    let s = ln(24, DB, 616, DB, { stroke: C.soft, sw: 1.8 });
    for (let k = Math.max(0, Math.ceil(mu - 4.2 * sg)); k <= Math.min(n, Math.floor(mu + 4.2 * sg)); k++) {
      const u = grow ? grow(k) : 1, h = binP(n, k, pr) * sg * SQ2PI * DH * u;
      if (h < 0.4) continue;
      s += rect(DX((k - mu) / sg) - W / 2 + gap, DB - h, W - 2 * gap, h, { rx: W > 14 ? 2 : 0, fill: C.A, fo: 0.4, stroke: C.A, sw: W > 7 ? 1.4 : 0.8 });
    }
    const step = [1, 2, 5, 10, 20, 50, 100, 200].find((v) => v >= 1.4 * sg);
    for (let k = Math.max(0, Math.ceil((mu - 4 * sg) / step) * step); k <= Math.min(n, mu + 4 * sg + 1e-9); k += step) {
      const x = DX((k - mu) / sg);
      s += ln(x, DB, x, DB + 6, { stroke: C.soft, sw: 1.8 }) + tx(x, DB + 27, k, { ff: SANS, size: 17, fill: C.soft, op: lab * (1 - zop) });
    }
    if (zop > 0.004) {
      for (let z = -3; z <= 3; z++) s += ln(DX(z), DB, DX(z), DB + 6, { stroke: C.soft, sw: 1.8 }) + tx(DX(z), DB + 27, sg0(z), { ff: SANS, size: 17, fill: C.B, op: zop });
      s += tx(DX(3) + 52, DB + 27, '*z*', { size: 20, fill: C.B, op: zop });
    }
    return g({ op }, s);
  }
  const dmLeft = (n, pr, op) => tx(30, 116, 'Bin(' + n + (pr === 0.5 ? ', 1/2)' : '; ' + nz(pr, 4) + ')'), { size: 24, fill: C.A, ta: 'start', op });
  const dmRight = (n, pr, op) => tx(610, 116, 'N(' + nz(n * pr) + '; ' + nz(n * pr * (1 - pr)) + ')', { size: 24, fill: C.B, ta: 'end', op });
  const dmMean = (n, pr, op, u = 1) => ln(DX(0), DB, DX(0), DB - DH - 6, { stroke: C.hi, sw: 2.4, da: '6 4', op, ...draw(u) }) + tx(DX(0), DB - DH - 16, '*np* = ' + nz(n * pr), { size: 22, op: op * u });
  /* geometria della colonna k di Bin(n, pr) */
  const dmGeo = (n, pr, k) => {
    const sg = Math.sqrt(n * pr * (1 - pr)), W = 70 / sg;
    return { x: DX((k - n * pr) / sg) - W / 2, w: W, h: binP(n, k, pr) * sg * SQ2PI * DH };
  };
  const DSCH1 = [[19, 20, 10], [22.5, 25, 40], [28, 30, 160], [33, 39, 640]]; // p = 1/2
  const DSCH2 = [[39, 44.5, 10], [49, 51, 160]]; // p = 0,2
  const DSCH3 = [[51, 52.5, 10], [57, 58.4, 160]]; // np = 2: p = 2/n
  const P2 = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => poiP(k, 2)); // Poisson(2)
  const PXK = (k) => 50 + 37 * (k + 3), PSC = 520; // k da −3 a 12 → pixel; scala delle probabilità

  PV.add('demoivre', {
    sec: '4.25',
    short: 'De Moivre–Laplace: la binomiale',
    title: 'De Moivre–Laplace: Bin(n, p) ≈ N(np, np(1 − p))',
    alt: 'Animazione: dieci lanci di una moneta, uno e zero, si sommano e danno una binomiale; le sue colonne e la curva normale con la stessa media e varianza coincidono sempre di più al crescere di n (10, 40, 160, 640), e la somma standardizzata tende a N(0, 1). Con p = 0,2 le colonne sono storte ma il limite è lo stesso; se invece np resta fisso, per esempio 2, le colonne tendono alla Poisson e non alla campana.',
    dur: 58.4,
    poster: 29.2,
    chap: [[0, 'Una somma di zeri e uni'], [19, 'Più lanci, la stessa campana'], [39, 'E se p non è 1/2?']],
    caps: [
      [0, 'Lancio una moneta 10 volte: ogni lancio vale 1 se esce testa e 0 se esce croce, cioè è una Bernoulli con *p* = 1/2.'],
      [7.2, 'La somma *S**_n* conta le teste: è una binomiale Bin(10, 1/2), con media *np* = 5.'],
      [12.5, 'La curva normale con la stessa media e la stessa varianza, N(5; 2,5), passa già vicino alle colonne.'],
      [19, 'Faccio crescere *n* e ingrandisco il disegno: le colonne si assottigliano, la curva resta la stessa.'],
      [26.5, 'Con *n* = 160 la curva N(80; 40) e le colonne quasi coincidono; con *n* = 640 non si distinguono più.'],
      [33, 'Standardizzata, (*S**_n* − *np*)/√(*np*(1 − *p*)) tende a N(0, 1): è il teorema di De Moivre–Laplace.'],
      [39, 'E se *p* non vale 1/2? Con *p* = 0,2 e *n* = 10 le colonne sono storte e la curva sporge a sinistra.'],
      [45.5, 'Al crescere di *n* la forma si raddrizza: Laplace lo dimostrò per ogni *p* fisso.'],
      [51, 'Ma *p* deve restare fisso. Se *np* resta uguale a 2, le colonne tendono alla Poisson, non alla campana.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 18.6, 'Una somma di zeri e uni', '*S**_n* = *X*_1 + … + *X**_n*, con *X**_k* ~ Bernoulli(*p*)') + heading(t, 19.3, 38.4, 'Più lanci, la stessa campana', 'Bin(*n*, *p*) ≈ N(*np*, *np*(1 − *p*))') + heading(t, 39.2, 58.4, 'E se *p* non è 1/2?', '*p* fisso: la campana arriva; *np* fisso: no');

      /* capitolo 1: dieci lanci e la loro somma */
      const c1 = 1 - p(t, 7.8, 8.6);
      if (c1 > 0.004) {
        DTOK.forEach((v, k) => {
          const x = 320 + (k - 4.5) * 52, t0 = 0.5 + 0.28 * k, ap = p(t, t0, t0 + 0.4, E.back), fl = p(t, t0 + 0.5, t0 + 1, E.io);
          if (ap <= 0) return;
          const cu = p(t, 4 + 0.28 * k, 4.3 + 0.28 * k, E.lin);
          o += tok(x, 140, v, fl, c1 * ap, 1 + 0.2 * Math.sin(Math.PI * cu));
          if (cu > 0) o += tx(x, 186, DCUM[k], { ff: SANS, size: 17, fill: C.soft, op: c1 * cu });
        });
        const lg = p(t, 2.6, 3.4) * c1;
        o += on(lg, tx(320, 100, 'testa = 1, croce = 0', { ff: SANS, size: 17, fill: C.soft, op: lg }));
      }
      const sm = p(t, 6.5, 7.2, E.back) * c1;
      o += on(sm, brace(70, 570, 206, C.hi, sm) + tx(320, 256, '*S*_{10} = 6', { size: 34, op: sm }) + tx(320, 284, 'teste su 10 lanci', { ff: SANS, size: 17, fill: C.soft, op: sm }));

      /* il 6 della somma diventa un pallino, scende sull'asse e sale con la colonna del 6 */
      const dop = p(t, 7.6, 8) * (1 - p(t, 10.3, 10.9));
      if (dop > 0.004) {
        const dp = p(t, 7.7, 8.7, E.io), u6 = p(t, 8.7, 9.7, E.out), q = dmGeo(10, 0.5, 6), yy = lerp(246, DB - 22, dp) - u6 * q.h, x = lerp(366, q.x + q.w / 2, dp);
        o += circ(x, yy, 15, { fill: C.hi, fo: 0.95, stroke: C.ink, sw: 1.6, op: dop }) + tx(x, yy + 7, 6, { ff: SANS, size: 20, op: dop });
      }

      /* le colonne di Bin(n, 1/2) e la curva normale: restano finché p non cambia */
      const b1 = p(t, 8, 8.5) * (1 - p(t, 38.4, 39.2));
      if (b1 > 0.004) {
        const { n, lab } = ramp(t, DSCH1, 2), zop = p(t, 33.4, 34.2);
        o += dmBars(n, 0.5, b1, t < 10.8 ? (k) => p(t, 8.7 + 0.1 * Math.abs(k - 6), 9.7 + 0.1 * Math.abs(k - 6), E.out) : null, lab, zop);
        o += dmLeft(n, 0.5, b1 * p(t, 9.4, 10.2));
        const hl = p(t, 10, 10.5) * (1 - p(t, 12.4, 13));
        if (hl > 0.004) {
          const q = dmGeo(10, 0.5, 6);
          o += rect(q.x + 1.4, DB - q.h, q.w - 2.8, q.h, { rx: 2, fill: C.hi, fo: 0.75 * hl, op: b1 });
        }
        const mn = p(t, 10.8, 11.6, E.io);
        o += on(mn, dmMean(n, 0.5, b1, mn));
        const cu = p(t, 12.6, 14.6, E.io);
        if (cu > 0.004) o += path(DCURVE, { stroke: C.B, sw: 3, lc: 'round', op: b1, ...draw(cu) }) + dmRight(n, 0.5, b1 * p(t, 13.6, 14.4));
        const pl1 = p(t, 19.8, 20.6) * (1 - p(t, 33, 33.8)), pl2 = p(t, 33.8, 34.6);
        o += on(pl1 * b1, pills(342, [{ s: 'Bin(*n*, *p*) ≈ N(*np*, *np*(1 − *p*))', op: pl1 * b1 }]));
        o += on(pl2 * b1, pills(342, [{ s: '(*S**_n* − *np*)/√(*np*(1 − *p*)) → N(0, 1)', col: C.B, op: pl2 * b1 }]));
      }

      /* capitolo 3, prima parte: p = 0,2, con n che cresce */
      const sa = p(t, 39.2, 40) * (1 - p(t, 50.4, 51.2));
      if (sa > 0.004) {
        const { n, lab } = ramp(t, DSCH2);
        o += dmBars(n, 0.2, sa, null, lab, 0) + dmLeft(n, 0.2, sa) + dmRight(n, 0.2, sa) + dmMean(n, 0.2, sa) + path(DCURVE, { stroke: C.B, sw: 3, lc: 'round', op: sa });
        const pl = p(t, 40.4, 41.2) * sa;
        o += on(pl, pills(342, [{ s: '*p* = 0,2: all’inizio le colonne sono storte', op: pl }]));
      }

      /* capitolo 3, seconda parte: np = 2 fisso, p = 2/n */
      const sb = p(t, 51, 51.8);
      if (sb > 0.004) {
        const { n } = ramp(t, DSCH3), pr = 2 / n, sd = Math.sqrt(2 * (1 - pr));
        let s = ln(PXK(-3) - 12, DB, PXK(12) + 12, DB, { stroke: C.soft, sw: 1.8 });
        for (let k = 0; k <= 8; k += 2) s += ln(PXK(k), DB, PXK(k), DB + 6, { stroke: C.soft, sw: 1.8 }) + tx(PXK(k), DB + 27, k, { ff: SANS, size: 17, fill: C.soft });
        for (let k = 0; k <= 9; k++) {
          const h = binP(n, k, pr) * PSC;
          if (h > 0.4) s += rect(PXK(k) - 15, DB - h, 30, h, { rx: 2, fill: C.A, fo: 0.4, stroke: C.A, sw: 1.4 });
        }
        s += path(curve((x) => npdf(x, 2, sd), -3, 9, PXK, (v) => DB - PSC * v, 80), { stroke: C.B, sw: 3, lc: 'round' });
        const mk = p(t, 51.8, 52.6, E.back);
        P2.forEach((v, k) => (s += circ(PXK(k), DB - PSC * v, 6 * mk, { fill: C.hi, stroke: C.ink, sw: 1.5 })));
        s += tx(30, 116, 'Bin(' + n + '; ' + nz(pr, 4) + ')', { size: 24, fill: C.A, ta: 'start' }) + tx(30, 146, '*np* = 2', { size: 22, ta: 'start' });
        s += tx(610, 116, 'N(2; ' + nz(2 * (1 - pr)) + ')', { size: 24, fill: C.B, ta: 'end' });
        s += circ(470, 140, 6 * mk, { fill: C.hi, stroke: C.ink, sw: 1.5 }) + tx(610, 148, 'Poisson(2)', { size: 24, ta: 'end', op: mk });
        o += g({ op: sb }, s);
        const pl = p(t, 54.5, 55.3) * sb;
        o += on(pl, pills(342, [{ s: 'le colonne tendono alla Poisson(2), non a una campana', op: pl }]));
      }
      return o;
    },
  });

  /* ======================================================================
     4.26 · La correzione di continuità: Bin(16, 1/2) e N(8, 2²)
     ====================================================================== */
  const CB = 246, CS = 720, CW = 560 / 17; // asse, scala delle probabilità, larghezza di una colonna
  const CXk = (v) => 40 + CW * (v + 0.5); // v intero = centro della colonna v
  const CPDF = (x) => npdf(x, 8, 2), CY = (d) => CB - CS * d;
  const B16 = Array.from({ length: 17 }, (_, k) => binP(16, k, 0.5));
  const CCURVE = curve(CPDF, -0.5, 16.5, CXk, CY, 100);
  /* colonne k0…k1 colorate d'oro; op(k) = opacità della colonna k */
  const goldBars = (k0, k1, op) => {
    let s = '';
    for (let k = k0; k <= k1; k++) {
      const h = B16[k] * CS, a = op(k);
      if (h > 0.3 && a > 0.004) s += rect(CXk(k) - CW / 2 + 1.2, CB - h, CW - 2.4, h, { rx: 2, fill: C.hi, fo: 0.72 * a });
    }
    return s;
  };
  /* cartellino in basso: titolo e valore, bordo colorato */
  const card = (x, title, val, col, op) => g({ op }, rect(x, 296, 196, 58, { rx: 10, fill: C.paper, stroke: col, sw: 2 }) + tx(x + 98, 316, title, { ff: SANS, size: 17, fill: C.soft }) + tx(x + 98, 343, val, { size: 22, fill: col }));
  /* il confine: retta verticale sul valore v, che si disegna (u da 0 a 1) */
  const cutLine = (v, col, u, op = 1) => ln(CXk(v), CB + 8, CXk(v), 128, { stroke: col, sw: 2.6, da: '7 5', lc: 'round', op, ...draw(u) });
  const CEV = [ // gli esempi della regola: [evento, confine, k0, k1, linee]
    ['*X* ≤ 10', 'confine: 10,5', 0, 10, [10.5]],
    ['*X* < 10 = *X* ≤ 9', 'confine: 9,5', 0, 9, [9.5]],
    ['*X* ≥ 12', 'confine: 11,5', 12, 16, [11.5]],
    ['9 ≤ *X* ≤ 12', 'confini: 8,5 e 12,5', 9, 12, [8.5, 12.5]],
  ];
  const CEVT = [47.6, 50.1, 52.8, 55.4, 58.5]; // quando cambia l'esempio

  PV.add('correzione', {
    sec: '4.26',
    short: 'La correzione di continuità',
    title: 'La correzione di continuità: perché «X ≤ k» diventa k + 1/2',
    alt: 'Animazione: le colonne di Bin(16, 1/2) sono larghe 1 e la curva normale N(8, 2²) le segue; per P(X ≤ 10) il confine va messo a 10,5, dove finisce l’ultima colonna, non a 10 che ne taglia metà. Il valore esatto è 0,8949; senza correzione la normale dà Φ(1) = 0,8413, con la correzione Φ(1,25) = 0,8944. Per P(X = 8) la correzione dà 0,1974 contro 0,1964 esatto; la regola: scrivi l’evento con ≤ o ≥ e allarga di mezza unità.',
    dur: 58.4,
    poster: 36.5,
    chap: [[0, 'Dove fermare la curva?'], [19.5, 'Tre risultati a confronto'], [40.5, 'Un valore solo, e la regola']],
    caps: [
      [0, 'Sedici lanci di una moneta equilibrata: le colonne sono le probabilità di Bin(16, 1/2), che assume solo valori interi.'],
      [7.6, 'La curva N(8, 2²) ne segue le altezze. Voglio *P*(*X* ≤ 10): la somma delle colonne da 0 a 10.'],
      [13.6, 'Se fermo la curva a 10, taglio a metà la colonna del 10. Il confine giusto è dove finisce: 10,5.'],
      [19.5, 'Valore esatto: sommo le undici colonne, 58 651/65 536 = 0,8949.'],
      [24.5, 'Senza correzione fermo la curva a 10: *z* = (10 − 8)/2 = 1 e Φ(1) = 0,8413. Manca mezza colonna.'],
      [31.5, 'Con la correzione la fermo a 10,5: *z* = 1,25 e Φ(1,25) = 0,8944. Errore sotto 0,001, contro 0,05 senza.'],
      [40.5, 'Per un valore solo, senza correzione l’area è 0. Con la correzione: Φ(0,25) − Φ(−0,25) = 0,1974; esatto 0,1964.'],
      [47.5, 'Regola: scrivi l’evento con ≤ o ≥ sugli interi e allarga di mezza unità oltre l’estremo, dove finisce la colonna.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 19.2, 'Dove si ferma la curva?', 'colonne larghe 1, curva continua') + heading(t, 19.9, 40.2, 'Tre risultati a confronto', '*P*(*X* ≤ 10) con 16 lanci') + heading(t, 40.9, 58.4, 'Un valore solo, e la regola', 'allargare di mezza unità');

      /* le colonne di Bin(16, 1/2), l'asse e la curva N(8, 2²) */
      let s = ln(30, CB, 610, CB, { stroke: C.soft, sw: 1.8 });
      for (let k = 0; k <= 16; k++) {
        const u = p(t, 0.5 + 0.12 * k, 1.5 + 0.12 * k, E.out), h = B16[k] * CS * u;
        if (h > 0.3) s += rect(CXk(k) - CW / 2 + 1.2, CB - h, CW - 2.4, h, { rx: 2, fill: C.A, fo: 0.4, stroke: C.A, sw: 1.4 });
        if (k % 2 === 0) s += ln(CXk(k), CB, CXk(k), CB + 6, { stroke: C.soft, sw: 1.8 }) + tx(CXk(k), CB + 27, k, { ff: SANS, size: 17, fill: C.soft, op: u });
      }
      o += s;
      o += tx(30, 116, 'Bin(16, 1/2)', { size: 24, fill: C.A, ta: 'start', op: p(t, 1, 1.8) });
      const cu = p(t, 4, 6.4, E.io);
      if (cu > 0.004) o += path(CCURVE, { stroke: C.B, sw: 3, lc: 'round', ...draw(cu) }) + tx(30, 146, 'N(8, 2²)', { size: 24, fill: C.B, ta: 'start', op: p(t, 5.4, 6.2) });

      /* capitolo 1: l'evento X ≤ 10 e il confine */
      const pm = vis(t, 5.6, 7.6, 0.5, 0.4), pe = vis(t, 10.8, 13.6, 0.5, 0.4), pk = vis(t, 18.4, 19.7, 0.5, 0.3);
      o += on(pm, pills(340, [{ s: '*μ* = 8, *σ*² = 4, *σ* = 2', op: pm }]));
      o += on(pe, pills(340, [{ s: '*P*(*X* ≤ 10) = somma delle colonne da 0 a 10', op: pe }]));
      o += on(pk, pills(340, [{ s: 'la colonna di *k* va da *k* − 1/2 a *k* + 1/2', op: pk }]));
      const gd = 1 - p(t, 24.5, 25.4);
      if (gd > 0.004 && t > 7.7) {
        o += goldBars(0, 10, (k) => p(t, 7.8 + 0.25 * k, 8.3 + 0.25 * k) * gd);
        o += tx(30, 176, 'evento *X* ≤ 10', { size: 22, ta: 'start', op: p(t, 7.8, 8.6) * gd });
      }
      /* il taglio sbagliato, a 10: metà della colonna 10 resta fuori */
      const w1 = p(t, 13.8, 14.6), w0 = w1 * (1 - p(t, 16.6, 17.6));
      const sl = p(t, 16.6, 17.8, E.io), h10 = B16[10] * CS;
      if (w1 > 0.004) {
        o += cutLine(10, NO, w1, w0) + on(w0, tx(CXk(10), 116, '10', { size: 24, fill: NO, op: w0 }) + cross(CXk(10) + 34, 109, 18, p(t, 14.2, 14.9, E.lin), { op: w0 }));
        const hb = p(t, 14.6, 15.4) * (1 - p(t, 16.6, 17.4));
        o += on(hb, rect(CXk(10), CB - h10, CW / 2, h10, { fill: NO, fo: 0.25 * hb, stroke: NO, sw: 2, da: '4 3', op: hb }) + tx(CXk(10.5) + 12, 172, 'metà colonna fuori', { ff: SANS, size: 17, fill: NO, ta: 'start', op: hb }));
        /* il confine giusto, a 10,5 */
        const wg = p(t, 16.4, 17.2) * (1 - p(t, 19.6, 20.4));
        o += on(wg, cutLine(10 + 0.5 * sl, OK, 1, wg) + tx(CXk(10 + 0.5 * sl), 116, '10,5', { size: 24, fill: OK, op: wg * sl }) + check(CXk(10.5) + 40, 108, 18, p(t, 17.2, 17.9, E.lin), { op: wg }));
      }
      const br = p(t, 18, 18.8) * (1 - p(t, 19.6, 20));
      o += on(br, brace(CXk(9.5), CXk(10.5), CB + 34, C.hi, br, -1) + tx(CXk(10), CB + 62, 'larghezza 1', { ff: SANS, size: 17, fill: C.soft, op: br }));

      /* capitolo 2: tre risultati a confronto */
      const c2 = 1 - p(t, 40.5, 41.3);
      if (c2 > 0.004) {
        const k1 = p(t, 20.3, 21.1) * c2;
        o += on(k1, card(18, 'esatto: 58 651/65 536', '0,8949', C.A, k1));
        /* senza correzione: confine a 10 */
        const rd = 1 - p(t, 31.5, 32.3), ra = p(t, 25.4, 27.4, E.io);
        if (rd > 0.004 && t > 24.5) {
          const rr = p(t, 24.8, 25.6);
          o += cutLine(10, NO, rr, rd * c2);
          if (ra > 0.004) o += path(areaD(CPDF, -0.5, lerp(-0.5, 10, ra), CXk, CY, CB, 80), { fill: NO, fo: 0.3, op: rd * c2 });
          const fz = p(t, 26.4, 27.2) * rd * c2;
          o += on(fz, txc(610, 124, [['*z* = (', C.ink], ['10', NO], [' − 8)/2 = 1', C.ink]], { size: 22, ta: 'end', op: fz }));
          const sv = p(t, 29.4, 30.2) * rd * c2;
          o += on(sv, path(areaD(CPDF, 10, 10.5, CXk, CY, CB, 12), { fill: NO, fo: 0.7 * sv, stroke: NO, sw: 1.6 }) + tx(CXk(10.5) + 22, 168, 'manca mezza colonna', { ff: SANS, size: 17, fill: NO, ta: 'start', op: sv }) + arrow(CXk(10.5) + 20, 174, CXk(10.3), CY(CPDF(10.3)) + 2, p(t, 29.6, 30.4), NO, sv, 2));
        }
        const k2 = p(t, 27.4, 28.2) * c2, e2 = p(t, 38, 38.8);
        o += on(k2, card(222, e2 < 0.5 ? 'senza correzione' : 'sbaglia di circa 0,05', 'Φ(1) = 0,8413', NO, k2));
        /* con correzione: confine a 10,5 */
        const gr = p(t, 32.2, 33, E.out), ga = p(t, 32.8, 34.8, E.io);
        if (gr > 0.004) {
          o += cutLine(10.5, OK, gr, c2);
          o += path(areaD(CPDF, -0.5, lerp(-0.5, 10.5, ga), CXk, CY, CB, 80), { fill: OK, fo: 0.28, op: c2 });
          const fz = p(t, 33.8, 34.6) * c2;
          o += on(fz, txc(610, 124, [['*z* = (', C.ink], ['10,5', OK], [' − 8)/2 = 1,25', C.ink]], { size: 21, ta: 'end', op: fz }));
        }
        const k3 = p(t, 34.8, 35.6) * c2;
        o += on(k3, card(426, e2 < 0.5 ? 'con correzione' : 'sbaglia meno di 0,001', 'Φ(1,25) = 0,8944', OK, k3));
      }

      /* capitolo 3, prima parte: un valore solo, P(X = 8) */
      const c3 = p(t, 40.8, 41.6) * (1 - p(t, 47.2, 47.8));
      if (c3 > 0.004) {
        const k1 = p(t, 41.6, 42.4) * c3, h8 = B16[8] * CS;
        o += on(k1, rect(CXk(8) - CW / 2 + 1.2, CB - h8, CW - 2.4, h8, { rx: 2, fill: C.hi, fo: 0.72 * k1 }) + card(18, 'esatto: 12 870/65 536', '0,1964', C.A, k1) + tx(30, 176, 'evento *X* = 8', { size: 22, ta: 'start', op: k1 }));
        const rz = p(t, 43.2, 44), k2 = p(t, 43.8, 44.6) * c3;
        o += on(rz, ln(CXk(8), CB + 8, CXk(8), 128, { stroke: NO, sw: 2.6, lc: 'round', op: rz * c3 }) + card(222, 'senza correzione: area', '0', NO, k2));
        const ga = p(t, 44.8, 46.2, E.io), k3 = p(t, 46, 46.8) * c3;
        o += on(ga, path(areaD(CPDF, 7.5, lerp(7.5, 8.5, ga), CXk, CY, CB, 30), { fill: OK, fo: 0.35, op: c3 }) + ln(CXk(7.5), CB + 8, CXk(7.5), CY(CPDF(7.5)), { stroke: OK, sw: 2.2, da: '5 4', op: ga * c3 }) + ln(CXk(8.5), CB + 8, CXk(8.5), CY(CPDF(8.5)), { stroke: OK, sw: 2.2, da: '5 4', op: ga * c3 }));
        const fz = p(t, 45, 45.8) * c3;
        o += on(fz, txc(610, 124, [['da ', C.ink], ['7,5', OK], [' a ', C.ink], ['8,5', OK], [': *z* = ±0,25', C.ink]], { size: 22, ta: 'end', op: fz }));
        o += on(k3, card(426, 'con correzione', '0,1974', OK, k3));
      }

      /* capitolo 3, seconda parte: la regola, con quattro esempi */
      const c4 = p(t, 47.6, 48.4);
      if (c4 > 0.004) {
        let idx = 0;
        while (idx < CEV.length - 1 && t >= CEVT[idx + 1]) idx++;
        const [ev, cf, k0, k1, lines] = CEV[idx], u = seg(t, CEVT[idx], CEVT[idx] + 0.5), uo = idx < CEV.length - 1 ? 1 - p(t, CEVT[idx + 1] - 0.4, CEVT[idx + 1]) : 1, a = u * uo * c4;
        o += goldBars(k0, k1, () => a * 0.9);
        lines.forEach((v) => (o += ln(CXk(v), CB + 8, CXk(v), 172, { stroke: OK, sw: 2.6, da: '7 5', lc: 'round', op: a })));
        o += tx(610, 124, ev, { size: 26, ta: 'end', op: a }) + tx(610, 152, cf, { size: 22, fill: OK, ta: 'end', op: a });
        const pr = vis(t, 48.4, 55.2, 0.5, 0.4), pf = p(t, 55.6, 56.4);
        o += on(pr, pills(340, [{ s: 'scrivi l’evento con ≤ o ≥, poi allarga di mezza unità', op: pr }]));
        o += on(pf, pills(340, [{ s: 'vale per ogni somma a valori interi', op: pf }]));
      }
      return o;
    },
  });

  /* ======================================================================
     processo di Poisson (4.35 e 4.37): tempi in minuti, 2 arrivi al minuto
     ====================================================================== */
  const TXP = (m) => 56 + 88 * m; // minuti (0…6) → ascissa
  /* gli arrivi di un altro giorno: attese esponenziali (deterministiche), distanziate di almeno gap minuti */
  function arrivals(seed, lam, tmax, gap) {
    const a = [];
    let x = 0;
    for (let i = 0; ; i++) {
      x += -Math.log(1 - rnd(seed * 1000 + i)) / lam;
      if (a.length && x < a[a.length - 1] + gap) x = a[a.length - 1] + gap;
      if (x > tmax) break;
      a.push(x);
    }
    return a;
  }
  const cntIn = (a, x, y) => a.filter((v) => v > x && v <= y).length; // arrivi in (x, y]
  /* poligonale a scalini di N_t fino al tempo tc: X e Y0 portano tempo e conteggio a pixel (u pixel per arrivo) */
  function stairD(arr, tc, X, Y0, U) {
    let d = `M${f(X(0))} ${Y0}`, n = 0;
    for (const a of arr) {
      if (a > tc) break;
      n++;
      d += `H${f(X(a))}V${f(Y0 - U * n)}`;
    }
    return d + `H${f(X(tc))}`;
  }
  const arrDot = (x, y, r, op = 1, col = C.B) => circ(x, y, r, { fill: col, stroke: C.paper, sw: 1.6, op });

  /* ======================================================================
     4.35 · Il processo di Poisson: arrivi, conteggi in una finestra, incrementi indipendenti
     ====================================================================== */
  const ARR1 = [0.45, 1.1, 1.7, 1.95, 2.55, 3.15, 3.4, 3.95, 4.3, 4.55, 5.2, 5.55, 5.85]; // la traiettoria di oggi: 13 arrivi in 6 minuti
  const DAYS = [ARR1, arrivals(20, 2, 6, 0.1), arrivals(16, 2, 6, 0.1), arrivals(10, 2, 6, 0.1), arrivals(5, 2, 6, 0.1), arrivals(22, 2, 6, 0.1), arrivals(24, 2, 6, 0.1)]; // sette giorni
  const poiQ = (u, m) => { let c = 0, k = 0; for (; k < 60; k++) { c += poiP(k, m); if (c >= u) return k; } return k; }; // quantile della Poisson(m)
  const P6 = Array.from({ length: 40 }, (_, j) => poiQ(((j * 17) % 40 + 0.5) / 40, 6)); // i conteggi di 40 giorni (ordine rimescolato)
  const P6S = P6.map((c, j) => P6.slice(0, j).filter((v) => v === c).length); // posto di ogni pallino nella sua colonna
  const XH = (k) => 78 + 38 * k; // istogramma dei conteggi: valore → ascissa
  const DA = [0.18, 0.55, 0.85, 1.2, 1.5, 1.95, 2.3, 2.6, 2.9], DB1 = [0.9, 2.1]; // due giorni: 9 arrivi e 2 arrivi nella prima finestra
  const XPa = (m) => 34 + 44 * m, XPb = (m) => 342 + 44 * m; // minuti → ascissa nei due pannelli del capitolo 3
  const P6B = Array.from({ length: 14 }, (_, k) => poiP(k, 6));

  /* un pannello del capitolo 3: due finestre da 3 minuti su un giorno, la prima con i suoi arrivi, la seconda ancora ignota */
  function panelP(t, X, arr, lab, ts, op) {
    let s = ln(X(0) - 6, 124, X(6) + 6, 124, { stroke: C.soft, sw: 1.8 });
    s += rect(X(0), 106, X(3) - X(0), 36, { rx: 3, fill: C.hi, fo: 0.18, stroke: C.hi, sw: 1.6, da: '5 4' });
    s += rect(X(3), 106, X(6) - X(3), 36, { rx: 3, fill: C.A, fo: 0.12, stroke: C.A, sw: 1.6, da: '5 4' });
    for (const m of [0, 3, 6]) s += ln(X(m), 120, X(m), 128, { stroke: C.soft, sw: 1.6 }) + tx(X(m), 163, m, { ff: SANS, size: 17, fill: C.soft });
    arr.forEach((a, i) => {
      const u = p(t, ts + 0.12 * i, ts + 0.5 + 0.12 * i, E.back);
      if (u > 0) s += arrDot(X(a), 124, 5.2 * u);
    });
    s += tx(X(3) + (X(6) - X(3)) / 2, 134, '?', { size: 26, fill: C.A, op: p(t, ts + 0.8, ts + 1.4) });
    s += tx(X(1.5), 188, lab, { ff: SANS, size: 17, op: p(t, ts + 0.3, ts + 0.9) }) + tx(X(4.5), 188, 'seconda: quanti?', { ff: SANS, size: 17, op: p(t, ts + 0.8, ts + 1.4) });
    return g({ op }, s);
  }

  PV.add('poissonproc', {
    sec: '4.35',
    short: 'Il processo di Poisson',
    title: 'Il processo di Poisson: arrivi, conteggi in una finestra, incrementi indipendenti',
    alt: 'Animazione: i clienti di un negozio arrivano in istanti casuali, due al minuto; il conteggio N_t sale di 1 a ogni arrivo, e gli stessi arrivi si leggono come istanti T_n o come attese X_k. Su sette giorni, il numero di arrivi in una finestra di 3 minuti segue una Poisson di media λt = 6, e la legge dipende solo dalla lunghezza della finestra. Su finestre disgiunte i conteggi sono indipendenti: qualunque cosa sia successa nella prima, la seconda è sempre Poisson(6); da un istante s il processo riparte da capo.',
    dur: 58.4,
    poster: 38.9,
    chap: [[0, 'Arrivi a istanti casuali'], [20.5, 'In una finestra: Poisson(λt)'], [40, 'Il futuro non dipende dal passato']],
    caps: [
      [0, 'Clienti entrano in un negozio in istanti casuali, uno alla volta, in media 2 al minuto.'],
      [6, '*N**_t* conta gli arrivi fino al tempo *t*: sale di 1 a ogni arrivo.'],
      [10.5, 'Gli arrivi si leggono anche come istanti *T**_n* e come attese *X**_k* fra due arrivi.'],
      [15.5, 'In media *N**_t* cresce come *λt*: *λ* è il numero medio di arrivi al minuto.'],
      [20.5, 'In una finestra di 3 minuti conto gli arrivi, su sette giorni diversi: il conteggio cambia di giorno in giorno.'],
      [28, 'Se la finestra scivola altrove la legge non cambia: conta solo la lunghezza.'],
      [33.5, 'I conteggi di 40 giorni disegnano una Poisson di media *λt* = 2 × 3 = 6.'],
      [40, 'Nella prima finestra arrivano 9 clienti, oppure 2. E nella seconda, che non la tocca?'],
      [46, 'Sempre Poisson(6): su finestre disgiunte gli incrementi sono indipendenti.'],
      [51.5, 'Da un istante *s* il processo riparte da capo: di nuovo Poisson di intensità *λ*.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 19.9, 'Arrivi a istanti casuali', '*N**_t*, *T**_n* e *X**_k*: la stessa traiettoria') + heading(t, 20.6, 39.4, 'In una finestra: Poisson(*λt*)', '*N*(*a*, *b*] ~ Poisson(*λt*), con *t* = *b* − *a*') + heading(t, 40.2, 58.4, 'Il futuro non dipende dal passato', 'finestre disgiunte: conteggi indipendenti');

      /* capitolo 1: la traiettoria, il conteggio, gli istanti, le attese */
      const SB = 318, SU = 13, TL = 116, c1 = 1 - p(t, 20, 20.8);
      if (c1 > 0.004) {
        const ax = p(t, 0.3, 1.2) * c1;
        let a0 = ln(TXP(0) - 10, TL, TXP(6) + 10, TL, { stroke: C.soft, sw: 1.8 }) + ln(TXP(0) - 10, SB, TXP(6) + 10, SB, { stroke: C.soft, sw: 1.8 }) + ln(TXP(0), SB, TXP(0), SB - SU * 12.6, { stroke: C.soft, sw: 1.4 });
        for (let m = 0; m <= 6; m++) a0 += ln(TXP(m), TL - 4, TXP(m), TL + 4, { stroke: C.soft, sw: 1.6 }) + ln(TXP(m), SB, TXP(m), SB + 5, { stroke: C.soft, sw: 1.6 }) + tx(TXP(m), SB + 24, m, { ff: SANS, size: 17, fill: C.soft });
        for (const n of [5, 10]) a0 += ln(TXP(0) - 4, SB - SU * n, TXP(0), SB - SU * n, { stroke: C.soft, sw: 1.4 }) + tx(TXP(0) - 10, SB - SU * n + 6, n, { ff: SANS, size: 17, fill: C.soft, ta: 'end' });
        a0 += tx(TXP(6) + 28, SB + 24, 'min', { ff: SANS, size: 17, fill: C.soft, ta: 'start' });
        o += g({ op: ax }, a0);
        const tc = lerp(0, 6, p(t, 1.4, 8.4, E.lin)), cur = p(t, 1.2, 1.6) * (1 - p(t, 8.4, 9)) * c1;
        /* i punti, uno alla volta, e i raccordi verso la scala */
        ARR1.forEach((a, k) => {
          const ts = 1.4 + (7 / 6) * a, u = p(t, ts, ts + 0.35, E.back);
          if (u <= 0) return;
          o += arrDot(TXP(a), TL, 6.5 * u, c1);
          o += ln(TXP(a), TL + 10, TXP(a), SB - SU * (k + 1), { stroke: C.soft, sw: 1.2, da: '2 4', op: 0.55 * c1 * p(t, ts + 0.2, ts + 0.5) });
        });
        o += path(stairD(ARR1, tc, TXP, SB, SU), { stroke: C.A, sw: 3, lj: 'round', op: c1 });
        o += on(cur, ln(TXP(tc), TL - 14, TXP(tc), SB, { stroke: C.hi, sw: 2.4, da: '6 4', op: cur }));
        o += on(p(t, 1.6, 2.4) * c1, tx(TXP(6) + 8, SB - SU * 12.5 + 4, '*N**_t*', { size: 22, fill: C.A, ta: 'start', op: p(t, 1.6, 2.4) * c1 }));
        /* N_t in un istante: N_4 = 8 */
        const n4 = p(t, 8.8, 9.6, E.back) * (1 - p(t, 15.2, 15.9)) * c1, cnt4 = ARR1.filter((a) => a <= 4).length;
        o += on(n4, ln(TXP(4), SB, TXP(4), SB - SU * cnt4, { stroke: C.hi, sw: 2.4, da: '5 4', op: n4 }) + circ(TXP(4), SB - SU * cnt4, 7 * n4, { fill: C.hi, stroke: C.ink, sw: 1.6, op: n4 }) + tx(TXP(4) + 14, SB - 38, '*N*_4 = ' + cnt4, { size: 22, ta: 'start', op: n4 * (1 - p(t, 10.8, 11.4)) }));
        /* gli istanti T_n e le attese X_k */
        [0, 1, 2].forEach((k) => {
          const u = p(t, 11.2 + 0.5 * k, 12 + 0.5 * k, E.back) * c1;
          o += on(u, tx(TXP(ARR1[k]), 96, '*T*_' + (k + 1), { size: 20, fill: C.B, op: u }));
          const x0 = TXP(k ? ARR1[k - 1] : 0), x1 = TXP(ARR1[k]), col = k === 1 ? C.C : C.A, w = p(t, 13 + 0.6 * k, 13.8 + 0.6 * k) * c1;
          o += on(w, brace(x0 + 2, x1 - 2, 142, col, w, -1) + tx((x0 + x1) / 2, 166, '*X*_' + (k + 1), { size: 20, fill: col, op: w }));
        });
        /* la retta N = λt */
        const ln1 = p(t, 15.8, 17.4, E.io) * c1;
        o += on(ln1, path(`M${TXP(0)} ${SB}L${f(lerp(TXP(0), TXP(6), ln1))} ${f(lerp(SB, SB - SU * 12, ln1))}`, { stroke: C.hi, sw: 3, da: '8 5', lc: 'round', op: c1 }) + tx(TXP(4.5), 238, 'in media *λt*', { size: 22, ta: 'start', op: p(t, 17, 17.8) * c1 }));
      }

      /* capitolo 2: sette giorni e una finestra, poi l'istogramma dei conteggi */
      const c2 = p(t, 20.4, 21.2) * (1 - p(t, 39.4, 40.2));
      if (c2 > 0.004) {
        const RY = (k) => 108 + 22 * k, AXY = 266, rw = (1 - p(t, 32.4, 33.2)) * c2;
        if (rw > 0.004) {
          const slide = p(t, 28.6, 31.4, E.io), w0 = lerp(1, 2.5, slide), w1 = w0 + 3, bd = p(t, 22.4, 23.4, E.out);
          let r0 = ln(TXP(0) - 10, AXY, TXP(6) + 10, AXY, { stroke: C.soft, sw: 1.8 });
          for (let m = 0; m <= 6; m++) r0 += ln(TXP(m), AXY, TXP(m), AXY + 5, { stroke: C.soft, sw: 1.6 }) + tx(TXP(m), AXY + 24, m, { ff: SANS, size: 17, fill: C.soft });
          r0 += tx(TXP(6) + 28, AXY + 24, 'min', { ff: SANS, size: 17, fill: C.soft, ta: 'start' });
          o += g({ op: p(t, 20.6, 21.4) * rw }, r0);
          DAYS.forEach((arr, k) => {
            const u = p(t, 21 + 0.15 * k, 21.7 + 0.15 * k), y = RY(k);
            o += ln(TXP(0), y, TXP(6), y, { stroke: C.soft, sw: 1, op: 0.4 * u * rw });
            arr.forEach((a) => {
              const inside = a > w0 && a <= w1 && bd > 0.5;
              o += circ(TXP(a), y, 3.9, { fill: C.B, stroke: inside ? C.ink : C.paper, sw: inside ? 1.7 : 1.1, op: u * rw });
            });
            const cu = p(t, 23.4 + 0.14 * k, 24.2 + 0.14 * k);
            o += on(cu, tx(TXP(6) + 22, y + 6, cntIn(arr, w0, w1), { size: 20, op: cu * rw }));
          });
          o += on(bd, rect(TXP(w0), 94, (TXP(w1) - TXP(w0)) * bd, 158, { rx: 4, fill: C.hi, fo: 0.15, stroke: C.hi, sw: 2, da: '6 4', op: rw }));
          const ab = p(t, 23, 23.8) * rw;
          o += on(ab, brace(TXP(w0), TXP(w1), 300, C.hi, ab, -1) + tx(TXP(w0), 322, '*a*', { size: 22, op: ab }) + tx(TXP(w1), 322, '*b*', { size: 22, op: ab }) + tx((TXP(w0) + TXP(w1)) / 2, 324, '*t* = 3 min', { size: 20, fill: C.soft, op: ab }));
          o += on(p(t, 24.2, 25) * rw, tx(TXP(6) + 22, 92, 'arrivi', { ff: SANS, size: 17, fill: C.soft, op: p(t, 24.2, 25) * rw }));
        }
        /* l'istogramma dei conteggi di 40 giorni */
        const hs = p(t, 33, 33.8) * c2;
        if (hs > 0.004) {
          let h0 = ln(XH(0) - 22, 292, XH(13) + 22, 292, { stroke: C.soft, sw: 1.8 });
          for (let k = 0; k <= 13; k++) h0 += ln(XH(k), 292, XH(k), 297, { stroke: C.soft, sw: 1.6 }) + tx(XH(k), 316, k, { ff: SANS, size: 17, fill: C.soft });
          o += g({ op: hs }, h0 + tx(XH(13) + 22, 340, 'arrivi nella finestra', { ff: SANS, size: 17, fill: C.soft, ta: 'end' }));
          P6.forEach((c, j) => {
            const t0 = 34 + 0.1 * j, u = p(t, t0, t0 + 0.4, E.acc);
            if (u > 0) o += circ(XH(c), lerp(120, 292 - 7 - 13.6 * P6S[j], u), 6.3, { fill: C.B, stroke: C.paper, sw: 1.2, op: hs });
          });
          const ex = p(t, 38.2, 39), mn = p(t, 36.2, 37, E.io);
          o += on(ex, P6B.map((v, k) => rect(XH(k) - 15, 292 - 40 * v * 13.6, 30, 40 * v * 13.6, { stroke: C.hi, sw: 2.2, da: '5 4', so: ex, op: hs })).join(''));
          o += on(mn, ln(XH(6), 292, XH(6), 150, { stroke: C.hi, sw: 2.4, da: '6 4', op: hs, ...draw(mn) }) + tx(XH(6), 138, '*λt* = 6', { size: 24, op: hs * mn }));
          const lg = p(t, 34.4, 35.2) * hs;
          o += on(lg, arrDot(40, 118, 6.3, lg) + tx(54, 124, 'un giorno', { ff: SANS, size: 17, ta: 'start', op: lg }) + on(ex, rect(32, 138, 16, 16, { stroke: C.hi, sw: 2.2, da: '4 3', op: ex * hs }) + tx(54, 152, 'Poisson(6)', { ff: SANS, size: 17, ta: 'start', op: ex * hs })));
        }
      }

      /* capitolo 3: finestre disgiunte; poi il processo che riparte */
      const c3 = p(t, 40, 40.8);
      if (c3 > 0.004) {
        const pan = (1 - p(t, 51, 51.8)) * c3;
        if (pan > 0.004) {
          const pa = p(t, 40.6, 41.4), pb = p(t, 43.6, 44.4);
          o += on(pa, panelP(t, XPa, DA, 'prima: 9 arrivi', 41, pa * pan));
          o += on(pb, panelP(t, XPb, DB1, 'prima: 2 arrivi', 44, pb * pan));
          const bars = (X0, ts, op) => P6B.map((v, k) => { const u = p(t, ts + 0.06 * k, ts + 0.7 + 0.06 * k, E.out); return on(u, rect(X0 + 19.5 * k - 8.5, 322 - 540 * v * u, 17, 540 * v * u, { rx: 2, fill: C.A, fo: 0.4, stroke: C.A, sw: 1.4, op })); }).join('');
          const ba = p(t, 42.4, 43.2) * pan, bb = p(t, 45.4, 46.2) * pan;
          o += on(ba, bars(36, 42.4, pan) + tx(163, 216, 'la sua legge: Poisson(6)', { size: 20, op: ba }) + [0, 5, 10].map((k) => tx(36 + 19.5 * k, 344, k, { ff: SANS, size: 17, fill: C.soft, op: ba })).join(''));
          o += on(bb, bars(344, 45.4, pan) + tx(471, 216, 'la sua legge: Poisson(6)', { size: 20, op: bb }) + [0, 5, 10].map((k) => tx(344 + 19.5 * k, 344, k, { ff: SANS, size: 17, fill: C.soft, op: bb })).join(''));
          const eq = p(t, 46.2, 47) * pan;
          o += on(eq, tx(320, 290, '=', { size: 36, fill: OK, op: eq }));
        }
        /* il processo riparte da s = 3 */
        const rs = p(t, 51.2, 52) * c3;
        if (rs > 0.004) {
          const S = 3, TY = 130, BY = 252;
          let r0 = ln(TXP(0) - 10, TY, TXP(6) + 10, TY, { stroke: C.soft, sw: 1.8 }) + ln(TXP(0) - 10, BY, TXP(3) + 20, BY, { stroke: C.soft, sw: 1.8 });
          for (let m = 0; m <= 6; m++) r0 += ln(TXP(m), TY - 4, TXP(m), TY + 4, { stroke: C.soft, sw: 1.6 }) + tx(TXP(m), TY + 30, m, { ff: SANS, size: 17, fill: C.soft });
          for (let m = 0; m <= 3; m++) r0 += ln(TXP(m), BY, TXP(m), BY + 5, { stroke: C.soft, sw: 1.6 }) + tx(TXP(m), BY + 24, m, { ff: SANS, size: 17, fill: C.soft, op: p(t, 54.4, 55.2) });
          o += g({ op: rs }, r0);
          const cu = p(t, 52.2, 53, E.out);
          o += on(cu, ln(TXP(S), 98, TXP(S), TY + 40, { stroke: C.hi, sw: 2.6, da: '7 5', lc: 'round', op: cu * rs }) + tx(TXP(S), 92, '*s*', { size: 26, op: cu * rs }));
          const og = p(t, 54.2, 55, E.out);
          o += on(og, ln(TXP(0), BY - 26, TXP(0), BY + 8, { stroke: C.hi, sw: 2.6, da: '5 4', lc: 'round', op: og * rs }) + tx(TXP(3) + 30, BY + 24, 'minuti dopo *s*', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: og * rs }));
          ARR1.forEach((a, k) => {
            const past = a <= S, gr = p(t, 52.8, 53.6);
            if (past) o += arrDot(TXP(a), TY, 6.2, rs, gr > 0.5 ? C.soft : C.B);
            else {
              const mv = p(t, 54.2 + 0.14 * (k - 5), 55.4 + 0.14 * (k - 5), E.io), [x, y] = arc(TXP(a), TY, TXP(a - S), BY, mv, -26);
              o += arrDot(x, y, 6.2, rs);
              if (mv < 1) o += on(1 - mv, arrDot(TXP(a), TY, 3, rs * (1 - mv) * 0.5, C.soft));
            }
          });
          o += on(p(t, 53, 53.8) * rs, tx(TXP(1.5), 180, 'passato', { ff: SANS, size: 17, fill: C.soft, op: p(t, 53, 53.8) * rs }) + tx(TXP(4.5), 180, 'futuro', { ff: SANS, size: 17, fill: C.B, op: p(t, 53, 53.8) * rs * (1 - p(t, 54, 54.6)) }));
          const pl = p(t, 56, 56.8) * rs;
          o += on(pl, pills(334, [{ s: 'da *s* è di nuovo un processo di Poisson, intensità *λ*', op: pl }]));
        }
      }
      return o;
    },
  });

  /* ======================================================================
     4.37 · Le attese fra gli arrivi: esponenziali, indipendenti, senza memoria
     ====================================================================== */
  const ARR2 = [1.35, 1.8, 2.3, 2.65, 3.45, 3.8, 4.4, 4.75, 5.5]; // la traiettoria: la prima attesa supera il minuto
  const sp = (b, e) => '*' + b + '**^{' + e + '}*'; // base e apice, entrambi in corsivo
  const WCOL = [C.A, C.C]; // colori alternati delle attese
  const XL5 = (k) => 66 + 34 * k, XR5 = (x) => 350 + 120 * x, YR5 = (v) => 312 - 140 * v; // pannelli del capitolo 1 (Poisson a sinistra, coda a destra)
  const P0 = (t) => Math.exp(-2 * t); // P(N_t = 0) = P(X_1 > t) con λ = 2
  const gam32 = (x) => (x <= 0 ? 0 : 4 * x * x * Math.exp(-2 * x)); // densità Γ(3, 2)
  const SB5 = 312, SU5 = 22; // capitolo 3: asse e altezza di un gradino

  PV.add('attesepoisson', {
    sec: '4.37',
    short: 'Le attese fra gli arrivi',
    title: 'Le attese fra gli arrivi: esponenziali, indipendenti, senza memoria',
    alt: 'Animazione: nel processo di Poisson con λ = 2 al minuto le attese fra arrivi consecutivi sono segmenti colorati; la prima attesa supera 0,7 minuti se nessun cliente arriva in (0; 0,7], e questa probabilità, e^(−1,4) = 0,2466, è la coda dell’esponenziale; le attese sono Exp(λ) e indipendenti. Dopo aver già aspettato un minuto il processo riparte da capo e la probabilità di aspettare altri 0,7 minuti è sempre 0,2466. Infine «almeno 3 arrivi entro t» e «il terzo arrivo entro t» sono lo stesso evento, e il tempo del terzo arrivo è una Gamma con media 3/λ = 1,5 minuti.',
    dur: 58.4,
    poster: 14.2,
    chap: [[0, 'Attese esponenziali e indipendenti'], [21.5, 'Aver già aspettato non conta'], [41, 'Attese e conteggi: lo stesso evento']],
    caps: [
      [0, 'I clienti arrivano come un processo di Poisson, 2 al minuto: le attese *X**_k* sono le lunghezze dei tratti.'],
      [7.2, 'La prima attesa supera *t* se e solo se in (0, *t*] non arriva nessuno: *P*(*X*_1 > *t*) = *P*(*N**_t* = 0) = ' + sp('e', '−λt') + '.'],
      [15.2, 'Le attese *X*_2, *X*_3, … hanno la stessa legge Exp(*λ*) e sono indipendenti fra loro.'],
      [21.5, 'Hai già aspettato 1 minuto e non è arrivato nessuno. Quanto manca al prossimo cliente?'],
      [29, 'Il processo riparte da capo: l’attesa che resta è ancora Exp(*λ*), in media 1/*λ* = 0,5 minuti.'],
      [35.5, 'Stessa probabilità, 0,2466: le finestre (0, 1] e (1; 1,7] sono disgiunte, quindi indipendenti.'],
      [41, '«Almeno 3 arrivi entro *t*» e «il terzo arrivo entro *t*» sono lo stesso evento: {*N**_t* ≥ 3} = {*T*_3 ≤ *t*}.'],
      [50.5, 'Il tempo del terzo arrivo somma tre attese Exp(*λ*) indipendenti: è una Gamma, con media 3/*λ* = 1,5 minuti e varianza 3/4.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 21.1, 'Attese esponenziali e indipendenti', 'fra un cliente e il successivo, *λ* = 2 al minuto') + heading(t, 21.9, 40.6, 'Aver già aspettato non conta', 'il processo riparte da capo') + heading(t, 41.4, 58.4, 'Attese e conteggi', '{*N**_t* ≥ *n*} = {*T**_n* ≤ *t*}');
      const TL = 128;

      /* capitolo 1: le attese come tratti, la prima attesa e la coda, tre curve uguali */
      const c1 = 1 - p(t, 21, 21.8);
      if (c1 > 0.004) {
        const ax = p(t, 0.3, 1.1) * c1;
        let a0 = ln(TXP(0) - 10, TL, TXP(6) + 10, TL, { stroke: C.soft, sw: 1.8 });
        for (let m = 0; m <= 6; m++) a0 += ln(TXP(m), TL - 4, TXP(m), TL + 4, { stroke: C.soft, sw: 1.6 }) + tx(TXP(m), TL + 28, m, { ff: SANS, size: 17, fill: C.soft });
        a0 += tx(TXP(6) + 28, TL + 28, 'min', { ff: SANS, size: 17, fill: C.soft, ta: 'start' });
        o += g({ op: ax }, a0);
        const tc = lerp(0, 6, p(t, 1.2, 7, E.lin));
        /* tratti colorati: dall'arrivo precedente al successivo, che crescono col cursore */
        ARR2.forEach((a, k) => {
          const x0 = k ? ARR2[k - 1] : 0, e = Math.min(a, tc);
          if (e <= x0) return;
          const col = WCOL[k % 2];
          o += rect(TXP(x0), TL - 8, TXP(e) - TXP(x0), 16, { rx: 3, fill: col, fo: 0.4, stroke: col, sw: 1.4, op: c1 });
          if (k < 4) {
            const w = p(t, 1.2 + (5.8 / 6) * a, 1.9 + (5.8 / 6) * a) * c1 * (1 - p(t, 7.4, 8));
            o += on(w, tx((TXP(x0) + TXP(a)) / 2, TL - 20, '*X*_' + (k + 1), { size: 20, fill: col, op: w }));
          }
          /* le stesse attese, una sotto l'altra: lunghezze diverse, tante brevi e poche lunghe */
          const bf = c1 * (1 - p(t, 7.2, 7.9)), yb = 190 + 17 * k;
          if (bf > 0.004) {
            o += rect(TXP(0), yb, TXP(e) - TXP(x0), 12, { rx: 2, fill: col, fo: 0.5, stroke: col, sw: 1.2, op: bf });
            if (e >= a) o += tx(TXP(a - x0) + 8, yb + 11, nz(a - x0, 2), { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: bf * p(t, 1.5 + (5.8 / 6) * a, 2.1 + (5.8 / 6) * a) });
          }
        });
        ARR2.forEach((a) => {
          const ts = 1.2 + (5.8 / 6) * a, u = p(t, ts, ts + 0.35, E.back);
          if (u > 0) o += arrDot(TXP(a), TL, 6.5 * u, c1);
        });
        o += on(p(t, 1.6, 2.4) * c1 * (1 - p(t, 7.2, 7.9)), tx(TXP(0), 178, 'le attese, in minuti', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: p(t, 1.6, 2.4) * c1 * (1 - p(t, 7.2, 7.9)) }));
        const cur = p(t, 1.1, 1.5) * (1 - p(t, 7, 7.6)) * c1;
        o += on(cur, ln(TXP(tc), TL - 18, TXP(tc), TL + 18, { stroke: C.hi, sw: 2.4, da: '5 4', op: cur }));

        /* la prima attesa supera t = 0,7 ⇔ la finestra (0; 0,7] è vuota */
        const tw = 0.7 * p(t, 8.6, 11.6, E.io), pn = p(t, 7.8, 8.6) * (1 - p(t, 15.4, 16.2)) * c1;
        if (pn > 0.004) {
          o += rect(TXP(0), TL - 16, TXP(tw) - TXP(0), 32, { rx: 3, fill: C.hi, fo: 0.25, stroke: C.hi, sw: 2, da: '5 4', op: pn });
          o += on(p(t, 8.8, 9.6) * pn, tx(TXP(0.35), TL - 24, '(0, *t*]', { size: 20, op: p(t, 8.8, 9.6) * pn }));
          /* sinistra: Poisson(2t), colonne; destra: la coda e^{−2t} con il punto che scende */
          let s = ln(XL5(0) - 22, 312, XL5(6) + 22, 312, { stroke: C.soft, sw: 1.8 }) + ln(XR5(0) - 8, 312, XR5(2) + 14, 312, { stroke: C.soft, sw: 1.8 }) + ln(XR5(0), 312, XR5(0), 166, { stroke: C.soft, sw: 1.4 });
          for (let k = 0; k <= 6; k++) s += tx(XL5(k), 334, k, { ff: SANS, size: 17, fill: C.soft });
          for (const x of [0, 1, 2]) s += ln(XR5(x), 312, XR5(x), 317, { stroke: C.soft, sw: 1.6 }) + tx(XR5(x), 334, x, { ff: SANS, size: 17, fill: C.soft });
          for (const v of [0.5, 1]) s += tx(XR5(0) - 8, YR5(v) + 6, nz(v, 1), { ff: SANS, size: 17, fill: C.soft, ta: 'end' });
          o += g({ op: pn }, s);
          for (let k = 0; k <= 6; k++) {
            const h = poiP(k, 2 * tw) * 140;
            if (h > 0.3) o += rect(XL5(k) - 15, 312 - h, 30, h, { rx: 2, fill: k === 0 ? C.hi : C.A, fo: k === 0 ? 0.7 : 0.4, stroke: k === 0 ? C.hi : C.A, sw: 1.4, op: pn });
          }
          o += tx(XL5(3), 196, '*N*(0, *t*] ~ Poisson(*λt*)', { size: 20, op: pn * p(t, 8.8, 9.6) });
          o += path(curve(P0, 0, tw, XR5, YR5, 60), { stroke: C.A, sw: 3, lc: 'round', op: pn });
          const dy = YR5(P0(tw));
          o += circ(XR5(tw), dy, 6.5, { fill: C.hi, stroke: C.ink, sw: 1.6, op: pn });
          o += on(p(t, 11.4, 12.2) * pn, ln(XL5(0) + 18, dy, XR5(tw) - 8, dy, { stroke: C.hi, sw: 2.2, da: '6 4', op: p(t, 11.4, 12.2) * pn }));
          o += tx(XR5(1), 196, '*P*(*X*_1 > *t*) = ' + sp('e', '−λt'), { size: 20, op: pn * p(t, 12.6, 13.4) });
          o += on(p(t, 13, 13.8) * pn, tx(XR5(0.7) + 16, dy - 14, sp('e', '−1,4') + ' = 0,2466', { size: 22, ta: 'start', op: p(t, 13, 13.8) * pn }));
        }
        /* tre curve uguali: ogni attesa è Exp(2) */
        const tr = p(t, 16, 16.8) * c1;
        if (tr > 0.004) {
          [[130, 0, 'X_1'], [320, 1, 'X_2'], [510, 0, 'X_3']].forEach(([cx, ci, lab], k) => {
            const X = (x) => cx - 62 + 78 * x, Y = (d) => 260 - 36 * d, col = WCOL[ci], u = p(t, 16.4 + 0.5 * k, 17.4 + 0.5 * k) * c1;
            o += g({ op: u }, ln(X(0) - 8, 260, X(1.6) + 8, 260, { stroke: C.soft, sw: 1.8 }) + path(areaD((x) => 2 * Math.exp(-2 * x), 0, 1.6, X, Y, 260, 40), { fill: col, fo: 0.22 }) + path(curve((x) => 2 * Math.exp(-2 * x), 0, 1.6, X, Y, 50), { stroke: col, sw: 3, lc: 'round' }) + tx(cx, 292, '*' + lab.slice(0, 1) + '*' + '_' + lab.slice(2), { size: 22, fill: col }));
          });
          const pl = p(t, 18.6, 19.4) * c1;
          o += on(pl, pills(338, [{ s: 'ognuna Exp(*λ*), e indipendenti fra loro', op: pl }]));
        }
      }

      /* capitolo 2: hai già aspettato s = 1 minuto; il processo riparte da capo */
      const c2 = p(t, 21.8, 22.6) * (1 - p(t, 40.4, 41));
      if (c2 > 0.004) {
        const X = (m) => 56 + 176 * m, S = 1, YT = 130, YB = 262;
        const w2 = 1 - p(t, 35.2, 35.9);
        if (w2 > 0.004) {
          let a0 = ln(X(0) - 10, YT, X(3) + 10, YT, { stroke: C.soft, sw: 1.8 });
          for (let m = 0; m <= 3; m++) a0 += ln(X(m), YT - 4, X(m), YT + 4, { stroke: C.soft, sw: 1.6 }) + tx(X(m), YT + 28, m, { ff: SANS, size: 17, fill: C.soft });
          a0 += tx(X(3) + 26, YT + 28, 'min', { ff: SANS, size: 17, fill: C.soft, ta: 'start' });
          o += g({ op: p(t, 22, 22.7) * w2 }, a0);
          /* i punti che arrivano (entro i primi 3 minuti) */
          ARR2.filter((a) => a <= 3).forEach((a, k) => {
            const u = p(t, 22.4 + 0.18 * k, 22.9 + 0.18 * k, E.back);
            if (u > 0) o += arrDot(X(a), YT, 6.5 * u, w2);
          });
          /* il cursore s e il passato senza arrivi */
          const cu = p(t, 22.8, 23.6, E.out), pb = p(t, 23.8, 24.6);
          o += on(cu, ln(X(S), YT - 30, X(S), YT + 22, { stroke: C.hi, sw: 2.6, da: '6 4', lc: 'round', op: cu * w2 }) + tx(X(S) - 8, YT - 24, '*s* = 1', { size: 22, ta: 'end', op: cu * w2 }));
          o += on(pb, rect(X(0), YT - 12, X(S) - X(0), 24, { rx: 3, fill: C.soft, fo: 0.25 * pb, stroke: C.soft, sw: 1.4, da: '4 3', op: w2 }) + brace(X(0), X(S), 184, C.soft, pb * w2, -1) + tx(X(0.5), 208, 'già aspettato: nessun arrivo', { ff: SANS, size: 17, fill: C.soft, op: pb * w2 }));
          /* l'attesa che resta */
          const rr = p(t, 25.4, 26.6, E.out), T1 = ARR2[0];
          o += on(rr, rect(X(S), YT - 9, (X(T1) - X(S)) * rr, 18, { rx: 3, fill: C.A, fo: 0.5, stroke: C.A, sw: 1.6, op: w2 }) + tx(X(S) + 10, YT - 24, 'quanto manca?', { size: 20, ta: 'start', op: p(t, 26, 26.8) * w2 }));
          /* il processo riparte: sotto, un asse con l'origine in s */
          const rb = p(t, 29.2, 30) * w2;
          if (rb > 0.004) {
            let b0 = ln(X(0) - 10, YB, X(2) + 10, YB, { stroke: C.soft, sw: 1.8 });
            for (let m = 0; m <= 2; m++) b0 += ln(X(m), YB - 4, X(m), YB + 4, { stroke: C.soft, sw: 1.6 }) + tx(X(m), YB + 28, m, { ff: SANS, size: 17, fill: C.soft });
            b0 += tx(X(2) + 26, YB + 28, 'minuti dopo *s*', { ff: SANS, size: 17, fill: C.soft, ta: 'start' });
            o += g({ op: rb }, b0);
            o += on(rb, ln(X(0), YB - 24, X(0), YB + 8, { stroke: C.hi, sw: 2.6, da: '5 4', lc: 'round', op: rb }));
            ARR2.filter((a) => a <= 3).forEach((a, k) => {
              const mv = p(t, 29.8 + 0.25 * k, 31 + 0.25 * k, E.io), [x, y] = arc(X(a), YT, X(a - S), YB, mv, -22);
              if (mv > 0 && mv < 1) o += arrDot(x, y, 6.5, w2);
              else if (mv >= 1) o += arrDot(X(a - S), YB, 6.5, w2);
              if (mv > 0 && mv < 1) o += arrDot(X(a), YT, 3, w2 * (1 - mv) * 0.5, C.soft);
            });
            const rs = p(t, 31.6, 32.6, E.out);
            o += on(rs, rect(X(0), YB - 9, (X(T1 - S) - X(0)) * rs, 18, { rx: 3, fill: C.A, fo: 0.5, stroke: C.A, sw: 1.6, op: w2 }) + tx(X(T1 - S) + 14, YB - 20, 'attesa che resta', { ff: SANS, size: 17, ta: 'start', op: p(t, 32.2, 33) * w2 }));
            const pl = p(t, 33.2, 34) * w2;
            o += on(pl, pills(338, [{ s: 'ancora Exp(*λ*): in media 1/*λ* = 0,5 minuti', op: pl }]));
          }
        }
        /* le due probabilità a confronto */
        const cd = p(t, 35.6, 36.4) * (1 - p(t, 40.4, 41));
        if (cd > 0.004) {
          const card2 = (x, title, line, val, col, op) => g({ op }, rect(x, 110, 260, 140, { rx: 12, fill: C.paper, stroke: col, sw: 2 }) + tx(x + 130, 142, title, { ff: SANS, size: 17, fill: C.soft }) + tx(x + 130, 184, line, { size: 22 }) + tx(x + 130, 232, val, { size: 34, fill: col }));
          const ka = p(t, 36, 36.8) * cd, kb = p(t, 37.2, 38) * cd, ke = p(t, 38, 38.8) * cd;
          o += on(ka, card2(40, 'all’inizio', '*P*(attesa > 0,7)', '0,2466', C.A, ka));
          o += on(kb, card2(340, 'dopo 1 minuto senza arrivi', '*P*(restano più di 0,7)', '0,2466', C.A, kb));
          o += on(ke, tx(320, 196, '=', { size: 44, fill: OK, op: ke }));
          const bd = p(t, 38.6, 39.4) * cd;
          o += on(bd, rect(X(0), 286, X(1) - X(0), 32, { rx: 4, fill: C.soft, fo: 0.2, stroke: C.soft, sw: 1.6, da: '5 4', op: bd }) + tx((X(0) + X(1)) / 2, 308, '(0, 1]', { size: 22, op: bd }) + rect(X(1), 286, (X(1.7) - X(1)), 32, { rx: 4, fill: C.A, fo: 0.2, stroke: C.A, sw: 1.6, da: '5 4', op: bd }) + tx((X(1) + X(1.7)) / 2, 308, '(1; 1,7]', { size: 22, op: bd }) + tx(X(1.7) + 20, 308, 'disgiunte', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: bd }));
        }
      }

      /* capitolo 3: «almeno 3 arrivi entro t» e «il terzo arrivo entro t» sono lo stesso evento; poi T_3 è una Gamma */
      const c3 = p(t, 41.4, 42.2);
      if (c3 > 0.004) {
        const sc = (1 - p(t, 50.2, 51)) * c3;
        if (sc > 0.004) {
          const Y = (n) => SB5 - SU5 * n, T3 = ARR2[2], tcur = lerp(0.2, 5.6, p(t, 43, 49.2, E.lin));
          let a0 = ln(TXP(0) - 10, SB5, TXP(6) + 10, SB5, { stroke: C.soft, sw: 1.8 }) + ln(TXP(0), SB5, TXP(0), Y(9.6), { stroke: C.soft, sw: 1.4 });
          for (let m = 0; m <= 6; m++) a0 += ln(TXP(m), SB5, TXP(m), SB5 + 5, { stroke: C.soft, sw: 1.6 }) + tx(TXP(m), SB5 + 24, m, { ff: SANS, size: 17, fill: C.soft });
          for (const n of [3, 6, 9]) a0 += ln(TXP(0) - 4, Y(n), TXP(0), Y(n), { stroke: C.soft, sw: 1.4 }) + tx(TXP(0) - 10, Y(n) + 6, n, { ff: SANS, size: 17, fill: n === 3 ? C.hi : C.soft, ta: 'end' });
          a0 += tx(TXP(6) + 28, SB5 + 24, 'min', { ff: SANS, size: 17, fill: C.soft, ta: 'start' });
          o += g({ op: p(t, 41.6, 42.4) * sc }, a0);
          /* la scala N_t, tutta (si vede subito), e il livello n = 3 */
          const st = p(t, 42, 43);
          o += path(stairD(ARR2, 6, TXP, SB5, SU5), { stroke: C.A, sw: 3, lj: 'round', op: st * sc, ...draw(st) });
          o += ln(TXP(0), Y(3), TXP(6), Y(3), { stroke: C.hi, sw: 2, da: '7 5', op: p(t, 42.6, 43.4) * sc });
          /* la striscia sull'asse: rossa prima di T_3, verde dopo */
          o += on(p(t, 42.8, 43.6) * sc, ln(TXP(0), SB5, TXP(T3), SB5, { stroke: NO, sw: 5, op: 0.55 * p(t, 42.8, 43.6) * sc }) + ln(TXP(T3), SB5, TXP(6), SB5, { stroke: OK, sw: 5, op: 0.55 * p(t, 42.8, 43.6) * sc }));
          o += on(p(t, 43.4, 44.2) * sc, tx(TXP(T3) - 10, Y(3) - 12, '*T*_3', { size: 22, fill: C.B, ta: 'end', op: p(t, 43.4, 44.2) * sc }) + arrDot(TXP(T3), Y(3), 6.5, p(t, 43.4, 44.2) * sc));
          /* il cursore t */
          const nT = ARR2.filter((a) => a <= tcur).length, yes = tcur >= T3, cp = p(t, 43, 43.6) * (1 - p(t, 49.2, 50)) * sc;
          o += on(cp, ln(TXP(tcur), SB5, TXP(tcur), Y(nT), { stroke: C.hi, sw: 2.6, da: '5 4', op: cp }) + circ(TXP(tcur), Y(nT), 6.5, { fill: C.hi, stroke: C.ink, sw: 1.6, op: cp }) + circ(TXP(tcur), SB5, 5, { fill: C.hi, stroke: C.ink, sw: 1.4, op: cp }));
          const fl = bump(t, 43 + (T3 - 0.2) / 5.4 * 6.2, 1.2) * cp;
          const q = (txt, y) => pills(y, [{ s: txt, icon: yes ? 'ok' : 'no', col: yes ? OK : NO, op: cp, u: 1 }], 150);
          o += on(cp, q('*N**_t* ≥ 3', 108) + q('*T*_3 ≤ *t*', 150) + on(fl, rect(60, 86, 180, 88, { rx: 14, stroke: C.hi, sw: 3, so: fl, op: fl })));
        }
        /* T_3 = X_1 + X_2 + X_3 e la sua densità Γ(3, 2) */
        const gm = p(t, 50.6, 51.4) * c3;
        if (gm > 0.004) {
          const GB = 306, GY = (d) => GB - 170 * d, T3 = ARR2[2], TY = 128;
          let a0 = ln(TXP(0) - 10, GB, TXP(6) + 10, GB, { stroke: C.soft, sw: 1.8 }) + ln(TXP(0) - 10, TY, TXP(6) + 10, TY, { stroke: C.soft, sw: 1.8 });
          for (let m = 0; m <= 6; m++) a0 += ln(TXP(m), GB, TXP(m), GB + 5, { stroke: C.soft, sw: 1.6 }) + tx(TXP(m), GB + 24, m, { ff: SANS, size: 17, fill: C.soft });
          o += g({ op: gm }, a0 + tx(TXP(6) + 28, GB + 24, 'min', { ff: SANS, size: 17, fill: C.soft, ta: 'start' }));
          [0, 1, 2].forEach((k) => {
            const x0 = k ? ARR2[k - 1] : 0, a = ARR2[k], u = p(t, 51.6 + 0.5 * k, 52.4 + 0.5 * k, E.out), col = WCOL[k % 2];
            o += rect(TXP(x0), TY - 8, (TXP(a) - TXP(x0)) * u, 16, { rx: 3, fill: col, fo: 0.4, stroke: col, sw: 1.4, op: gm });
            o += on(u > 0.9, arrDot(TXP(a), TY, 6.5, gm * p(t, 52 + 0.5 * k, 52.6 + 0.5 * k)) + tx((TXP(x0) + TXP(a)) / 2, TY - 20, '*X*_' + (k + 1), { size: 20, fill: col, op: gm * p(t, 52 + 0.5 * k, 52.6 + 0.5 * k) }));
          });
          const bt = p(t, 53.4, 54.2) * gm;
          o += on(bt, brace(TXP(0) + 2, TXP(T3) - 2, TY + 16, C.B, bt, -1) + tx(TXP(T3 / 2), TY + 46, '*T*_3 = *X*_1 + *X*_2 + *X*_3', { size: 20, op: bt }));
          const lk = p(t, 54.6, 55.6, E.out);
          o += on(lk, ln(TXP(T3), TY + 14, TXP(T3), GB - 7 * lk, { stroke: C.B, sw: 1.8, da: '3 4', op: gm * lk }) + circ(TXP(T3), GB, 6.5 * lk, { fill: C.B, stroke: C.paper, sw: 1.6, op: gm }));
          const dn = p(t, 54.4, 56, E.io);
          o += on(dn, path(areaD(gam32, 0, 6, TXP, GY, GB, 100), { fill: C.A, fo: 0.2 * dn, op: gm }) + path(curve(gam32, 0, 6, TXP, GY, 100), { stroke: C.A, sw: 3, lc: 'round', op: gm, ...draw(dn) }));
          const mm = p(t, 56, 56.8, E.back) * gm;
          o += on(mm, path(`M${TXP(1.5)} ${GB}l-8 15h16z`, { fill: C.hi, fo: 0.95, stroke: C.ink, sw: 1.2, op: mm }) + ln(TXP(1.5), GB, TXP(1.5), GY(gam32(1.5)), { stroke: C.hi, sw: 2.2, da: '5 4', op: mm }) + tx(TXP(2.55), GB - 104, 'media 3/*λ* = 1,5', { size: 22, ta: 'start', op: mm * p(t, 56.2, 57) }));
          const fm = p(t, 57, 57.8) * gm;
          o += on(fm, tx(TXP(3.2), GB - 70, 'Γ(3, *λ*)', { size: 24, fill: C.A, ta: 'start', op: fm }) + tx(TXP(3.2), GB - 40, 'varianza 3/*λ*² = 3/4', { size: 22, ta: 'start', op: fm }));
        }
      }
      return o;
    },
  });

  /* ======================================================================
     4.29 · Quanti dati servono: il teorema limite centrale a confronto con Chebyshev
     ====================================================================== */
  /* n che passa per i punti [[t, n], …] in scala logaritmica, con ease fra l'uno e l'altro */
  const lgN = (t, pts) => {
    if (t <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) return Math.exp(lerp(Math.log(pts[i - 1][1]), Math.log(pts[i][1]), E.io(seg(t, pts[i - 1][0], pts[i][0]))));
    return pts[pts.length - 1][1];
  };
  const thou = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); // migliaia con lo spazio
  const pcf = (v) => (v < 0.995 ? nd(100 * v, 0) : v < 0.9999 ? nd(100 * v, 2) : '99,999') + '%';
  const qIn = (n, e, s) => 2 * Phi((e * Math.sqrt(n)) / s) - 1; // probabilità di stare entro e dalla media, con deviazione standard s di un dato
  const QX = (f) => 320 + 2800 * (f - 0.5), QB = 290, QS = 2.1; // frequenza → pixel, asse, scala della densità
  const Q3X = (d) => 320 + 14 * d, Q3S = 1100; // batterie: scarto in minuti → pixel, scala della densità
  const QPAIR = [ // [titolo, valore Chebyshev, valore teorema, valore in lettere]
    ['pezzi da controllare, caso peggiore (σ = 1/2)', 12500, 2401],
    ['pezzi da controllare, se si sa che p ≤ 0,1', 4500, 865],
    ['Monte Carlo di π: punti per |4f_n − π| < 0,01', 540000, 104000],
  ];

  PV.add('quantidati', {
    sec: '4.29',
    short: 'Quanti dati servono',
    title: 'Quanti dati servono: il teorema limite centrale a confronto con Chebyshev',
    alt: 'Animazione: la curva della frequenza dei pezzi difettosi si stringe al crescere di n e l’area nella fascia p ± 0,02 sale dal 31% con n = 100 al 95% con n = 2 401, il numero (1,96 × 0,5/0,02)² = 49² dato dal teorema limite centrale; Chebyshev ne chiedeva 12 500, circa cinque volte tanti, e lo stesso rapporto vale per i pezzi con p ≤ 0,1 (865 contro 4 500) e per il Monte Carlo di π (104 000 contro 540 000). Per stimare la durata media delle batterie con σ = 80 minuti e errore 10 minuti servono 246 prove, per 5 minuti 984, il quadruplo.',
    dur: 57,
    poster: 19.4,
    chap: [[0, 'Rovesciare la formula'], [22.5, 'Un quinto di Chebyshev'], [41.2, 'Le batterie: σ nota']],
    caps: [
      [0, 'Voglio stimare la frazione *p* di pezzi difettosi con la frequenza *f**_n*: errore sotto 0,02 con probabilità 0,95.'],
      [7.5, 'Con *n* = 100 nella fascia *p* ± 0,02 cade il 31% dell’area; più *n* cresce, più la curva si stringe.'],
      [14.5, 'Serve *ε*√*n*/*σ* ≥ *z*: nel caso peggiore *σ* = 1/2 e *z* = 1,96, quindi *n* ≥ (1,96 × 0,5/0,02)² = 49² = 2 401.'],
      [22.5, 'Chebyshev garantiva *n* ≥ 12 500, molto più del necessario: il teorema ne chiede circa un quinto, 2 401.'],
      [29.8, 'Se so che *p* ≤ 0,1, bastano 865 pezzi, contro i 4 500 di Chebyshev.'],
      [35.2, 'Lo stesso rapporto vale per il Monte Carlo di π: circa 104 000 punti contro 540 000.'],
      [41.2, 'Batterie, con *σ* = 80 minuti da misure precedenti: durata media a meno di 10 minuti, con probabilità 0,95.'],
      [49.2, 'Servono *n* ≥ (1,96 × 80/10)² = 15,68² = 245,9, cioè 246 batterie. Per 5 minuti ne servono 984, il quadruplo.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 22, 'Rovesciare la formula', '*n* ≥ (*zσ*/*ε*)²: quanti pezzi controllare') + heading(t, 22.9, 40.6, 'Un quinto di Chebyshev', 'stessa garanzia, molti meno dati') + heading(t, 41.5, 57, 'Una media con *σ* nota', 'le batterie: *σ* = 80 minuti');

      /* capitolo 1 (e inizio del 2): la curva di f_n che si stringe dentro la fascia p ± 0,02 */
      const c1 = 1 - p(t, 24, 24.8);
      if (c1 > 0.004) {
        const n = lgN(t, [[7.5, 100], [14, 2401], [19.4, 2401], [22.4, 12500]]), sd = 0.5 / Math.sqrt(n), Y = (d) => QB - QS * d, fn = (f) => npdf(f, 0.5, sd);
        const ax = p(t, 0.3, 1.1) * c1;
        let a0 = ln(30, QB, 610, QB, { stroke: C.soft, sw: 1.8 });
        [0.4, 0.45, 0.5, 0.55, 0.6].forEach((v) => (a0 += ln(QX(v), QB, QX(v), QB + 6, { stroke: C.soft, sw: 1.8 }) + tx(QX(v), QB + 27, v === 0.5 ? '*p* = 0,5' : nd(v, 2), { ff: SANS, size: 17, fill: C.soft })));
        o += g({ op: ax }, a0);
        const bd = p(t, 1.4, 2.4, E.out) * c1;
        o += on(bd, rect(QX(0.48), 100, QX(0.52) - QX(0.48), QB - 100, { fill: C.hi, fo: 0.1, op: bd }) + [0.48, 0.52].map((v) => ln(QX(v), QB + 4, QX(v), 108, { stroke: C.hi, sw: 2.4, da: '6 4', op: bd })).join('') + tx(QX(0.5), 94, '*p* ± 0,02', { size: 20, op: bd * p(t, 2, 2.8) }));
        const cu = p(t, 2.8, 4.6, E.io);
        if (cu > 0.004) {
          o += path(areaD(fn, 0.48, 0.52, QX, Y, QB, 40), { fill: C.hi, fo: 0.45, op: cu * c1 });
          o += path(curve(fn, 0.4, 0.6, QX, Y, 130), { stroke: C.A, sw: 3, lc: 'round', op: c1, ...draw(cu) });
        }
        const lb = p(t, 4.4, 5.2) * c1, pc = qIn(n, 0.02, 0.5);
        o += on(lb, tx(30, 124, '*n* = ' + thou(n), { size: 30, ta: 'start', op: lb }) + tx(610, 124, '*P*(|*f**_n* − *p*| ≤ 0,02)', { size: 20, ta: 'end', op: lb }) + tx(610, 160, pcf(pc), { size: 34, fill: pc > 0.9499 ? OK : C.ink, ta: 'end', op: lb }));
        /* la formula */
        [['*ε*√*n*/*σ* ≥ *z*', 14.6], ['*n* ≥ (*zσ*/*ε*)²', 15.8], ['= (1,96 × 0,5/0,02)²', 17.4], ['= 49² = 2 401', 18.8]].forEach(([s2, t0], i) => {
          const u = p(t, t0, t0 + 0.7) * c1;
          o += on(u, tx(30, 176 + 30 * i, s2, { size: 22, ta: 'start', fill: i === 3 ? OK : C.ink, op: u }));
        });
        const ch = p(t, 22.6, 23.4) * c1;
        o += on(ch, pills(344, [{ s: '12 500 pezzi: la fascia ha quasi tutta l’area', op: ch }]));
      }

      /* capitolo 2: il confronto con Chebyshev, tre coppie di barre */
      const c2 = p(t, 24.6, 25.4) * (1 - p(t, 40.4, 41.2));
      if (c2 > 0.004) {
        const lg = p(t, 25, 25.8) * c2;
        o += on(lg, rect(40, 96, 14, 14, { rx: 3, fill: C.soft, fo: 0.5, stroke: C.soft, sw: 1.4, op: lg }) + tx(62, 109, 'Chebyshev', { ff: SANS, size: 17, ta: 'start', op: lg }) + rect(190, 96, 14, 14, { rx: 3, fill: C.A, fo: 0.5, stroke: C.A, sw: 1.4, op: lg }) + tx(212, 109, 'teorema limite centrale', { ff: SANS, size: 17, ta: 'start', op: lg }));
        QPAIR.forEach(([tit, a, b], k) => {
          const y0 = 142 + 76 * k, t0 = [25.6, 30, 35.4][k], u1 = p(t, t0, t0 + 0.8) * c2, u2 = p(t, t0 + 1.2, t0 + 2.2, E.out), u3 = p(t, t0 + 2.2, t0 + 3) * c2;
          const L = 380, wa = L, wb = (L * b) / a;
          o += on(u1, tx(40, y0, tit, { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: u1 }));
          o += on(u1, rect(40, y0 + 10, wa * p(t, t0 + 0.4, t0 + 1.4, E.out), 18, { rx: 3, fill: C.soft, fo: 0.45, stroke: C.soft, sw: 1.4, op: u1 }));
          o += on(u1, tx(40 + wa + 12, y0 + 25, thou(a), { size: 22, ta: 'start', op: u1 * p(t, t0 + 1.2, t0 + 1.8) }));
          o += on(u2, rect(40, y0 + 34, wb * u2, 18, { rx: 3, fill: C.A, fo: 0.5, stroke: C.A, sw: 1.4, op: c2 }));
          o += on(u3, tx(40 + wb + 12, y0 + 49, thou(b), { size: 22, fill: C.A, ta: 'start', op: u3 }) + tx(40 + wb + 24 + 11.5 * thou(b).length, y0 + 49, '≈ ' + nd(a / b, 1) + ' volte meno', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: u3 * p(t, t0 + 2.6, t0 + 3.3) }));
        });
      }

      /* capitolo 3: le batterie, σ = 80 minuti */
      const c3 = p(t, 41.4, 42.2);
      if (c3 > 0.004) {
        const e3 = lerp(10, 5, p(t, 49.4, 51, E.io)), n3 = lgN(t, [[51.2, 246], [54.4, 984]]), sd3 = 80 / Math.sqrt(n3), fn3 = (d) => npdf(d, 0, sd3), Y3 = (d) => QB - Q3S * d;
        let a0 = ln(30, QB, 610, QB, { stroke: C.soft, sw: 1.8 });
        [-20, -10, 0, 10, 20].forEach((d) => (a0 += ln(Q3X(d), QB, Q3X(d), QB + 6, { stroke: C.soft, sw: 1.8 }) + tx(Q3X(d), QB + 27, d === 0 ? '*μ*' : '*μ* ' + (d < 0 ? '−' : '+') + ' ' + Math.abs(d), { ff: SANS, size: 17, fill: C.soft })));
        o += g({ op: p(t, 41.6, 42.4) * c3 }, a0);
        const bd = p(t, 42.4, 43.4, E.out) * c3;
        o += on(bd, rect(Q3X(-e3), 100, Q3X(e3) - Q3X(-e3), QB - 100, { fill: C.hi, fo: 0.1, op: bd }) + [-e3, e3].map((d) => ln(Q3X(d), QB + 4, Q3X(d), 108, { stroke: C.hi, sw: 2.4, da: '6 4', op: bd })).join(''));
        const cu = p(t, 43, 44.8, E.io);
        if (cu > 0.004) {
          o += path(areaD(fn3, -e3, e3, Q3X, Y3, QB, 50), { fill: C.hi, fo: 0.45, op: cu * c3 });
          o += path(curve(fn3, -20, 20, Q3X, Y3, 130), { stroke: C.A, sw: 3, lc: 'round', op: c3, ...draw(cu) });
        }
        const lb = p(t, 44.6, 45.4) * c3, pc = qIn(n3, e3, 80);
        o += on(lb, tx(30, 124, '*n* = ' + Math.round(n3), { size: 30, ta: 'start', op: lb }) + tx(610, 124, '*P*(|*M**_n* − *μ*| ≤ ' + nz(e3, 1) + ')', { size: 20, ta: 'end', op: lb }) + tx(610, 160, pcf(pc), { size: 34, fill: pc > 0.9499 ? OK : C.ink, ta: 'end', op: lb }));
        const fa = p(t, 45.6, 46.4) * (1 - p(t, 50.4, 51.2)) * c3, fb = p(t, 51.4, 52.2) * (1 - p(t, 54.8, 55.4)) * c3, fc = p(t, 55.4, 56.2) * c3;
        o += on(fa, pills(342, [{ s: '*n* ≥ (*zσ*/*ε*)² = (1,96 × 80/10)² = 15,68² = 245,9 ≈ 246', op: fa }]));
        o += on(fb, pills(342, [{ s: '*ε* = 5: *n* ≥ (1,96 × 80/5)² = 31,36² = 983,4 ≈ 984', op: fb }]));
        o += on(fc, pills(342, [{ s: '*ε* dimezza: servono quattro volte i dati', op: fc }]));
      }
      return o;
    },
  });
})();
