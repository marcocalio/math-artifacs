/* =========================================================================
   pv-parte4c.js — video della Parte 4 (Convergenza e teoremi limite):
   4.17 la legge forte dei grandi numeri (debole contro forte, quaranta storie),
   4.19 senza media non c'è legge (la media corrente di Cauchy),
   4.21 chi implica chi (il diagramma delle quattro convergenze e i controesempi),
   4.22 la campana (somme di dadi e i cento clienti della cassiera),
   4.23 il teorema limite centrale (la somma standardizzata di esponenziali).
   Si appoggia a pv.js: ogni video è un PV.add(id, {...}).
   Tutti i tempi sono in secondi; le coordinate sono nel riquadro 640 × 360.
   ========================================================================= */
(function () {
  'use strict';
  const { f, lerp, seg, E, p, rnd, C, SANS, T, rect, circ, ln, path, g, draw, tx, txc, check, cross, die, vis, on, heading, subline, lb, fr, pills, clamp } = PV.h;
  const OK = 'var(--verde)', NO = 'var(--rosso)';

  /* numeri con la virgola e migliaia separate da uno spazio */
  const fm = (x, d = 2) => x.toFixed(d).replace('.', ',');
  const thou = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ').replace('-', '−');
  /* calcolo pigro: i dati delle simulazioni si costruiscono al primo fotogramma, non al caricamento della pagina */
  const once = (fn) => { let v; return () => v || (v = fn()); };
  /* freccia da (x1,y1) a (x2,y2) che si disegna (u da 0 a 1); la punta compare a fine corsa */
  function arrow(x1, y1, x2, y2, u, col, op = 1, sw = 2.2) {
    const a = Math.atan2(y2 - y1, x2 - x1), h = 8;
    let o = path(`M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`, { stroke: col, sw, op, lc: 'round', ...draw(u) });
    if (u > 0.92) o += path(`M${f(x2)} ${f(y2)}L${f(x2 - h * Math.cos(a - 0.45))} ${f(y2 - h * Math.sin(a - 0.45))}M${f(x2)} ${f(y2)}L${f(x2 - h * Math.cos(a + 0.45))} ${f(y2 - h * Math.sin(a + 0.45))}`, { stroke: col, sw, lc: 'round', op });
    return o;
  }
  /* normale standard: funzione di ripartizione (Abramowitz-Stegun) e densità */
  const SQ2PI = Math.sqrt(2 * Math.PI);
  function erf(x) {
    const s = x < 0 ? -1 : 1, a = Math.abs(x), u = 1 / (1 + 0.3275911 * a);
    return s * (1 - ((((1.061405429 * u - 1.453152027) * u + 1.421413741) * u - 0.284496736) * u + 0.254829592) * u * Math.exp(-a * a));
  }
  const Phi = (z) => 0.5 * (1 + erf(z / Math.SQRT2));
  const npdf = (x, m = 0, s = 1) => Math.exp(-((x - m) ** 2) / (2 * s * s)) / (s * SQ2PI);

  /* ======================================================================
     4.17 · Debole e forte: quaranta storie della frequenza di teste
     I numeri citati nei sottotitoli (13, 4 e 1 storie fuori a N = 100, 300, 600) vengono
     da questo seme: se si cambia LG_SEED vanno riletti.
     ====================================================================== */
  const LG_EPS = 0.05, LG_NH = 40, LG_PH = 13, LG_SEED = 18 * 7919 + 13; // fascia ±0,05, quaranta storie, la storia viola
  const LG_G = []; // istanti in cui si campiona ogni storia (due passi fino a 100, poi dieci)
  for (let n = 2; n <= 100; n += 2) LG_G.push(n);
  for (let n = 110; n <= 1000; n += 10) LG_G.push(n);
  const LGX = (n) => 60 + 0.516 * n, LGY = (v) => 208 - (v - 0.5) * 420; // n → x, frequenza → y
  const G_N = (k) => LG_G[k]; // istante della griglia
  const lgK = (n) => (n <= 100 ? Math.max(0, n / 2 - 1) : 49 + (n - 100) / 10); // indice (frazionario) del punto di griglia
  const r1 = (v) => Math.round(v * 10) / 10; // una cifra decimale: le storie sono molte, i percorsi lunghi
  const lgData = once(() => {
    const NG = LG_G.length, F = [], Y = [], S = [];
    for (let h = 0; h < LG_NH; h++) {
      let s = 0, k = 0;
      const fh = [], yh = [], sh = [];
      for (let n = 1; n <= 1000; n++) {
        s += rnd(LG_SEED + h * 100003 + n * 97) < 0.5 ? 1 : 0;
        if (LG_G[k] === n) {
          fh.push(s / n);
          yh.push(LGY(s / n));
          sh.push(r1(LGX(n)) + ' ' + r1(LGY(s / n)));
          k++;
        }
      }
      F.push(fh); Y.push(yh); S.push(sh);
    }
    const out = F.map((fh) => fh.map((v) => Math.abs(v - 0.5) > LG_EPS)); // sbaglia all'istante n?
    const last = out.map((o) => { let l = -1; o.forEach((b, k) => { if (b) l = k; }); return l; }); // indice dell'ultimo sbaglio
    return { F, Y, S, out, last, X: LG_G.map(LGX), NG };
  });
  /* percorso della storia h fino all'indice (frazionario) kf */
  function lgPath(D, h, kf) {
    const k = Math.floor(kf), pts = D.S[h];
    if (kf < 1) return '';
    if (k >= pts.length - 1) return 'M' + pts.join('L');
    const u = kf - k;
    return 'M' + pts.slice(0, k + 1).join('L') + 'L' + r1(lerp(D.X[k], D.X[k + 1], u)) + ' ' + r1(lerp(D.Y[h][k], D.Y[h][k + 1], u));
  }
  const LG_RANK = []; // posto di ogni storia fra le altre (per la partenza scaglionata)
  { let r = 0; for (let h = 0; h < LG_NH; h++) LG_RANK.push(h === LG_PH ? -1 : r++); }
  /* la fascia, in due versioni di coordinate: y della fascia */
  const LGB0 = LGY(0.5 + LG_EPS), LGB1 = LGY(0.5 - LG_EPS);
  /* posizione del cursore N nei tre capitoli */
  const lgN2 = (t) => (t < 24.6 ? 100 * p(t, 19.8, 20.8, E.out) : t < 29.2 ? lerp(100, 300, p(t, 24.6, 25.8, E.io)) : lerp(300, 600, p(t, 29.2, 30.2, E.io)));
  const lgN3 = (t) => 1000 * p(t, 40, 48, E.lin) ** 1.6;
  const lgSt = (c) => (c === 1 ? 'storia' : 'storie'); // singolare o plurale

  PV.add('lgnforte', {
    sec: '4.17',
    short: 'La legge forte dei grandi numeri',
    title: 'La legge forte dei grandi numeri: debole e forte a confronto',
    alt: 'Animazione: quaranta storie della frequenza di teste di una moneta equa, da 1 a 1 000 lanci, si stringono attorno a 1/2; si traccia la fascia 1/2 ± 0,05. La legge debole guarda un istante N alla volta e conta le storie fuori dalla fascia (13, 4 e 1 su 40 a N = 100, 300 e 600), ma una storia dentro a N = 100 può uscire dopo. La legge forte guarda tutta la coda: ogni storia ha un ultimo sbaglio e, quando N lo supera, la storia non esce più; il numero di storie che escono ancora da N in poi scende a 0. La storia con sempre testa esiste, ma ha probabilità (1/2)^n, che tende a 0.',
    dur: 58,
    poster: 43,
    chap: [[0, 'Una storia: la media corrente'], [14, 'Legge debole: un istante'], [34.5, 'Legge forte: tutta la coda'], [49, 'Quasi tutte, non tutte']],
    caps: [
      [0, 'Lancio una moneta equa e, dopo ogni lancio, aggiorno la frequenza di teste *M*_n: ottengo una «storia», cioè una successione.'],
      [7.5, 'Ripeto 40 volte: ogni curva è una storia. Attorno a *μ* = 1/2 traccio la fascia *μ* ± *ε*, con *ε* = 0,05.'],
      [14, 'La legge debole fotografa un istante *N* alla volta e conta le storie fuori dalla fascia.'],
      [19.5, 'A *N* = 100 sono fuori 13 storie su 40; la storia viola, per ora, è dentro.'],
      [25, 'A *N* = 300 sono fuori 4 storie, e fra loro c’è la viola.'],
      [29.5, 'A *N* = 600 ne resta una sola: la viola. La fotografia non vede il futuro.'],
      [34.5, 'La legge forte guarda la coda: quante storie escono ancora da *N* in poi?'],
      [39, 'Ogni storia ha un ultimo sbaglio (il cerchietto). Quando *N* lo supera, la storia diventa blu e non esce più.'],
      [46.5, 'Alla fine nessuna storia esce più.'],
      [49, 'Quindi *M*_n → *μ* quasi certamente. Quasi, perché «sempre testa» esiste, ma pesa (1/2)*^n* → 0.'],
    ],
    frame(t) {
      const D = lgData(), NG = D.NG, X = D.X;
      let o = heading(t, 0.2, 13.8, 'Una storia: la media corrente', 'moneta equa: *M*_n = frequenza di teste dopo *n* lanci') + heading(t, 14.4, 34.2, 'Legge debole: un istante alla volta', 'a ogni *N*, quante storie sono fuori dalla fascia?') + heading(t, 34.8, 48.6, 'Legge forte: tutta la coda insieme', 'da *N* in poi, quante storie escono ancora?') + heading(t, 49.2, 58.4, 'Quasi tutte, non tutte', 'le storie eccezionali esistono, ma pesano zero');

      /* assi e fascia (la fascia entra quando la nomina il sottotitolo) */
      const ax = p(t, 0.4, 1.4), bd = p(t, 7.6, 8.6);
      o += g({ op: ax }, ln(60, 120, 60, 296, { stroke: C.soft, sw: 1.6 }) + ln(60, 296, 580, 296, { stroke: C.soft, sw: 1.6 }) + [0, 500, 1000].map((n) => ln(LGX(n), 296, LGX(n), 302, { stroke: C.soft, sw: 1.4 }) + lb(LGX(n), 320, n === 1000 ? '1 000' : n)).join('') + [0.4, 0.5, 0.6].map((v) => lb(54, LGY(v) + 6, fm(v, 1), { ta: 'end' })).join('') + tx(602, 322, '*n*', { size: 20, ta: 'start' }) + tx(62, 112, '*M*_n', { size: 20, ta: 'start' }) + ln(60, LGY(0.5), 576, LGY(0.5), { stroke: C.soft, sw: 1.2, da: '2 4', so: 0.8 }));
      o += rect(60, LGB0, 516, LGB1 - LGB0, { fill: C.hi, fo: 0.22 * bd }) + ln(60, LGB0, 576, LGB0, { stroke: C.hi, sw: 1.8, da: '6 4', so: bd }) + ln(60, LGB1, 576, LGB1, { stroke: C.hi, sw: 1.8, da: '6 4', so: bd });
      const bl = p(t, 8.2, 9);
      o += on(bl, tx(584, LGB0 + 6, '*μ*+*ε*', { size: 18, ta: 'start', op: bl }) + tx(584, LGB1 + 6, '*μ*−*ε*', { size: 18, ta: 'start', op: bl }));

      /* le curve: i progressi, lo strato di base, gli strati in evidenza */
      const kP = lgK(1000 * p(t, 1.6, 8.2, E.lin) ** 2.2), cu2 = p(t, 19.4, 20.2) * (1 - p(t, 33.8, 34.5)), w3 = p(t, 35.2, 36) * (1 - p(t, 48.6, 49.4));
      const N2 = lgN2(t), N3 = lgN3(t), kc = Math.round(lgK(N2)), kN = Math.round(lgK(N3)), shN = N3 < 2 ? 0 : LG_G[kN];
      let base = '', ov = '';
      const hot = (h) => (cu2 > 0.004 && D.out[h][kc]) || (w3 > 0.004 && D.last[h] >= kN); // evidenziata in arancione
      for (let h = 0; h < LG_NH; h++) {
        const kf = h === LG_PH ? (t < 8.2 ? kP : NG - 1) : (NG - 1) * p(t, 8.7 + 0.05 * LG_RANK[h], 11.3 + 0.05 * LG_RANK[h], E.io);
        const d = lgPath(D, h, kf);
        if (hot(h)) ov += d;
        else if (!(h === LG_PH && t > 2.2 && t < 34.5)) base += d; // la storia viola ha già il suo tratto
      }
      const pu = p(t, 1.6, 2.2) * (1 - p(t, 34.5, 35.6)), dP = lgPath(D, LG_PH, t < 8.2 ? kP : NG - 1);
      const dim = Math.max(cu2, w3);
      let cv = path(base, { stroke: C.A, sw: 1.3, op: lerp(0.45, 0.28, dim), lj: 'round' });
      if (ov) cv += path(ov, { stroke: C.B, sw: 2, op: 0.92 * dim, lj: 'round' });
      if (dP) cv += path(dP, { stroke: C.C, sw: 3, op: pu, lj: 'round' });
      /* il punto in testa alla prima storia e il contatore del capitolo 1 */
      const tk = p(t, 1.6, 2.2) * (1 - p(t, 8.2, 8.9)), kk = Math.min(NG - 1, Math.round(kP));
      if (tk > 0.004) cv += circ(X[kk], D.Y[LG_PH][kk], 5.5, { fill: C.hi, stroke: C.ink, sw: 1.6, op: tk });
      /* capitolo 2: il cursore e le fotografie (un punto per storia) */
      let lab = '';
      if (cu2 > 0.004) {
        const xc = X[kc], inside = !D.out[LG_PH][kc];
        cv += ln(xc, 120, xc, 296, { stroke: C.ink, sw: 1.8, da: '5 4', op: cu2 });
        for (let h = 0; h < LG_NH; h++) if (h !== LG_PH) cv += circ(xc, D.Y[h][kc], 3.8, { fill: D.out[h][kc] ? C.B : C.A, stroke: C.paper, sw: 1.2, op: cu2 });
        cv += circ(xc, D.Y[LG_PH][kc], 6, { fill: C.C, stroke: C.paper, sw: 1.6, op: cu2 });
        lab = tx(xc + 6, D.Y[LG_PH][kc] + 28, 'viola: ' + (inside ? 'dentro' : 'fuori'), { ff: SANS, size: 17, ta: 'start', fill: C.C, stroke: C.paper, sw: 4, lj: 'round', paint_order: 'stroke', op: cu2 * p(t, 21.4, 22) });
      }
      /* capitolo 3: il «futuro» a destra del cursore e i cerchietti degli ultimi sbagli */
      if (w3 > 0.004) {
        const xc = X[kN];
        cv += rect(xc, 120, 576 - xc, 176, { fill: C.soft, fo: 0.06 * w3 }) + ln(xc, 120, xc, 296, { stroke: C.ink, sw: 1.8, da: '5 4', op: w3 });
      }
      const mk = p(t, 39, 39.8) * (1 - p(t, 49.2, 50));
      if (mk > 0.004) {
        for (let h = 0; h < LG_NH; h++) {
          const l = D.last[h];
          if (l < 0) continue;
          const u = p(t, 39 + 0.03 * h, 39.6 + 0.03 * h, E.back), still = l >= kN;
          cv += circ(X[l], D.Y[h][l], 4.2 * u, { fill: C.paper, stroke: still ? C.B : C.soft, sw: 2, op: mk * (still ? 1 : 0.55) });
        }
      }
      o += `<clipPath id="cp-lgnforte-1">${rect(60, 118, 520, 180)}</clipPath>` + g({ 'clip-path': 'url(#cp-lgnforte-1)' }, cv) + lab;

      /* contatori in alto */
      if (tk > 0.004) o += txc(592, 100, [['*n* = ' + G_N(kk) + ',  ', C.ink], ['*M*_n = ' + fm(D.F[LG_PH][kk], 3), C.C]], { size: 22, ta: 'end', op: tk });
      if (cu2 > 0.004) {
        const c2 = D.out.filter((oo) => oo[kc]).length;
        o += tx(592, 100, '*N* = ' + LG_G[kc] + ':  fuori dalla fascia ' + c2 + ' ' + lgSt(c2) + ' su ' + LG_NH, { size: 22, ta: 'end', op: cu2 });
      }
      if (w3 > 0.004) {
        const c3 = D.last.filter((l) => l >= kN).length;
        o += tx(592, 100, 'da *N* = ' + shN + ' in poi:  ' + c3 + ' ' + lgSt(c3) + ' su ' + LG_NH + (c3 === 1 ? ' esce ancora' : ' escono ancora'), { size: 22, ta: 'end', fill: c3 ? C.B : OK, op: w3 });
      }
      const q = vis(t, 47.2, 49.2, 0.5, 0.5);
      o += on(q, pills(343, [{ s: 'da *N* in poi nessuna storia esce più', icon: 'ok', col: OK, op: q, u: p(t, 47.5, 48.2, E.lin) }]));

      /* capitolo 4: la storia «sempre testa» e la conclusione */
      const c4 = p(t, 49.8, 50.5);
      if (c4 > 0.004) {
        const ua = p(t, 50.4, 52, E.io), xa = LGX(300);
        o += arrow(xa, LGY(0.55) - 4, xa, 182 - 56 * ua, ua, C.C, c4, 3);
        o += tx(xa + 12, 146, 'sempre testa: *f*_n = 1', { size: 20, ta: 'start', fill: C.C, op: c4 * p(t, 51, 51.8) });
        o += tx(xa + 12, 172, 'probabilità (1/2)*^n* → 0', { size: 20, ta: 'start', fill: C.C, op: c4 * p(t, 52.6, 53.4) });
      }
      const fin = p(t, 54.4, 55.2);
      o += on(fin, pills(343, [{ s: '*M*_n → *μ* quasi certamente: *P*(lim *M*_n = *μ*) = 1', col: OK, op: fin }]));
      return o;
    },
  });
  /* ======================================================================
     4.19 · Senza media, niente legge: la media corrente di Cauchy contro quella di normali
     Le storie (tre di osservazioni normali, tre di Cauchy) sono simulate fino a n = 100 000;
     i numeri nei sottotitoli (salti a n = 9 302 e a n = 46 447) vengono da questi semi.
     ====================================================================== */
  const CA_NMAX = 100000;
  const CAX = (v) => 66 + 104 * v, CAY = (m) => 208 - 30 * clamp(m, -60, 60); // log10 n → x, media → y
  const caData = once(() => {
    const mk = (kind, seed) => {
      let s = 0, prev = 0, nextV = 0, lastN = 0;
      const V = [], M = [], S = [], ev = [];
      const push = (n, m) => { V.push(Math.log10(n)); M.push(m); S.push(f(CAX(Math.log10(n))) + ' ' + f(CAY(m))); lastN = n; };
      for (let n = 1; n <= CA_NMAX; n++) {
        let x;
        if (kind === 'c') x = Math.tan(Math.PI * (rnd(seed + n * 31) - 0.5));
        else {
          const u1 = rnd(seed + n * 29) + 1e-12, u2 = rnd(seed + n * 29 + 500009);
          x = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
        }
        s += x;
        const m = s / n, v = Math.log10(n);
        if (n > 1 && Math.abs(m - prev) > 0.04) { // un salto: lo si disegna verticale
          if (lastN !== n - 1) push(n - 1, prev);
          push(n, m);
          nextV = v + 0.02;
          if (n >= 1000 && Math.abs(m - prev) >= 0.5) ev.push({ n, dm: m - prev, x, m });
        } else if (n === 1 || v >= nextV || n === CA_NMAX) {
          push(n, m);
          nextV = v + 0.02;
        }
        prev = m;
      }
      return { V, M, S, ev };
    };
    return { N: [11, 8, 13].map((k) => mk('n', 7001 * k + 3)), C: [0, 1, 2].map((j) => mk('c', 1000003 * 241 + 77 * j + 5)) };
  });
  /* percorso di una storia fino a log10 n = vh, più la posizione della testa */
  function caPath(H, vh) {
    if (vh <= 0) return { d: '', x: CAX(0), y: CAY(H.M[0]) };
    const n = H.V.length;
    let k = 0;
    while (k + 1 < n && H.V[k + 1] <= vh) k++;
    if (k >= n - 1) return { d: 'M' + H.S.join('L'), x: CAX(5), y: CAY(H.M[n - 1]) };
    const m = lerp(H.M[k], H.M[k + 1], (vh - H.V[k]) / (H.V[k + 1] - H.V[k])), x = CAX(vh), y = CAY(m);
    return { d: 'M' + H.S.slice(0, k + 1).join('L') + 'L' + f(x) + ' ' + f(y), x, y };
  }
  const keyv = (t, K) => { // interpolazione lineare fra punti chiave [t, v]
    if (t <= K[0][0]) return K[0][1];
    for (let i = 1; i < K.length; i++) if (t <= K[i][0]) return lerp(K[i - 1][1], K[i][1], (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0]));
    return K[K.length - 1][1];
  };
  const CAK = [[1.8, 0], [11.2, 5]]; // la testa delle storie normali
  const CAKC = [[16, 0], [22.5, 3.3], [26.4, 3.9], [27.2, 4.05], [30.2, 4.6], [30.9, 4.72], [35.5, 5]]; // la testa delle storie di Cauchy (rallenta ai due salti)
  const cnorm = (x, n) => Math.sqrt(n) * npdf(Math.sqrt(n) * x); // densità di M_n per osservazioni normali standard: N(0, 1/n)
  const ccau = (x) => 1 / (Math.PI * (1 + x * x));
  const CPX = (x, c) => c + 43 * x, CPY = (d) => 232 - 26 * d; // pannelli del capitolo 3
  const cpCurve = (fn, a, b, c, n = 160) => {
    let d = '';
    for (let i = 0; i <= n; i++) {
      const x = lerp(a, b, i / n);
      d += (i ? 'L' : 'M') + f(CPX(x, c)) + ' ' + f(CPY(fn(x)));
    }
    return d;
  };
  const cpTail = (fn, a, b, c) => cpCurve(fn, a, b, c, 60) + `L${f(CPX(b, c))} ${CPY(0)}L${f(CPX(a, c))} ${CPY(0)}Z`;
  const cpProb = (p0) => (p0 >= 0.01 ? ' = ' + fm(p0, 2) : p0 >= 0.0005 ? ' = ' + fm(p0, 3) : ' ≈ 0'); // probabilità scritta con la virgola

  PV.add('cauchylgn', {
    sec: '4.19',
    short: 'Senza media, niente legge',
    title: 'Senza media, niente legge dei grandi numeri: la media corrente di Cauchy',
    alt: 'Animazione: la media corrente di osservazioni normali si assesta vicino a 0 dentro la fascia ±1; quella di osservazioni di Cauchy non si assesta: ogni tanto arriva un valore enorme (13 909 a n = 9 302, −62 307 a n = 46 447) e la media salta di colpo, anche con n enorme. Poi due pannelli confrontano la legge di M_n: per le normali si stringe attorno a 0 e P(|M_n| > 1) tende a 0, per la Cauchy è sempre la stessa curva e P(|M_n| > 1) resta 1/2 per ogni n, quindi nemmeno la legge debole vale.',
    dur: 58,
    poster: 31,
    chap: [[0, 'Normali: la media si assesta'], [15, 'Cauchy: la media salta'], [36.5, 'Mediare non serve a niente']],
    caps: [
      [0, 'Prendo osservazioni normali di media 0 e guardo la media corrente *M*_n al crescere di *n*: l’asse è logaritmico, da 1 a 100 000.'],
      [8, 'Le tre storie si assestano: già da *n* = 10 restano dentro la fascia |*M*_n| ≤ 1 e si stringono su 0.'],
      [15, 'Con osservazioni di Cauchy, che non hanno media, è diverso: la media corrente non si assesta.'],
      [22, 'Ogni tanto arriva un valore enorme e la media salta di colpo.'],
      [26.2, 'A *n* = 9 302 arriva 13 909 e la media sale di 1,5.'],
      [30.2, 'A *n* = 46 447 arriva −62 307 e la media scende di 1,3: succede anche con *n* enorme.'],
      [36.5, 'Perché? La media di *n* Cauchy indipendenti ha la stessa legge di una sola Cauchy: mediare non serve a niente.'],
      [44, 'Per le normali la legge di *M*_n si stringe su 0 e *P*(|*M*_n| > 1) tende a 0; per la Cauchy resta 1/2 per ogni *n*.'],
      [52, 'Senza media non c’è legge dei grandi numeri: nemmeno la versione debole.'],
    ],
    frame(t) {
      const D = caData();
      let o = heading(t, 0.2, 14.4, 'Normali: la media si assesta', 'osservazioni normali di media 0; l’asse di *n* è logaritmico') + heading(t, 15, 36, 'Cauchy: la media non si assesta', 'osservazioni di Cauchy, una legge senza valore atteso') + heading(t, 36.6, 58.4, 'Mediare non serve a niente', 'la legge di *M*_n: normali contro Cauchy');

      /* capitoli 1 e 2: il piano (log n, M_n) con la fascia |M| ≤ 1 */
      const pa = p(t, 0.4, 1.2) * (1 - p(t, 35.6, 36.4));
      if (pa > 0.004) {
        let a = '';
        a += rect(66, CAY(1), 520, CAY(-1) - CAY(1), { fill: C.hi, fo: 0.2 }) + ln(66, CAY(1), 586, CAY(1), { stroke: C.hi, sw: 1.8, da: '6 4' }) + ln(66, CAY(-1), 586, CAY(-1), { stroke: C.hi, sw: 1.8, da: '6 4' });
        a += ln(66, 120, 66, 296, { stroke: C.soft, sw: 1.6 }) + ln(66, 296, 590, 296, { stroke: C.soft, sw: 1.6 }) + ln(66, CAY(0), 586, CAY(0), { stroke: C.soft, sw: 1.2, da: '2 4' });
        for (let v = 0; v <= 5; v++) a += ln(CAX(v), 296, CAX(v), 302, { stroke: C.soft, sw: 1.4 }) + lb(CAX(v), 320, v === 0 ? '1' : v === 1 ? '10' : '10^' + v);
        for (const m of [-2, -1, 0, 1, 2]) a += lb(58, CAY(m) + 6, m < 0 ? '−' + -m : m, { ta: 'end' });
        a += tx(600, 322, '*n*', { size: 20, ta: 'start' }) + tx(68, 112, '*M*_n', { size: 20, ta: 'start' });
        const vN = keyv(t, CAK), vC = keyv(t, CAKC);
        let cv = '', hd = '';
        const nOp = lerp(0.95, 0.22, p(t, 14.4, 15.6));
        D.N.forEach((H, i) => {
          const r = caPath(H, vN);
          if (r.d) cv += path(r.d, { stroke: C.A, sw: 2.2, op: nOp * (1 - 0.12 * i), lj: 'round' });
          if (t < 14) hd += circ(r.x, r.y, 5, { fill: C.A, stroke: C.paper, sw: 1.6, op: p(t, 1.8, 2.4) * (1 - p(t, 11.2, 12)) });
        });
        D.C.forEach((H, i) => {
          if (t < 16) return;
          const r = caPath(H, vC);
          if (r.d) cv += path(r.d, { stroke: C.B, sw: i === 0 ? 2.8 : 1.9, op: i === 0 ? 1 : 0.8, lj: 'round' });
          hd += circ(r.x, r.y, 5, { fill: C.B, stroke: C.paper, sw: 1.6, op: p(t, 16, 16.6) * (1 - p(t, 35.2, 36)) });
        });
        a += `<clipPath id="cp-cauchylgn-1">${rect(66, 118, 524, 180)}</clipPath>` + g({ 'clip-path': 'url(#cp-cauchylgn-1)' }, cv + hd);
        /* i due salti (della storia arancione più spessa): scatola con il valore che arriva */
        const evs = D.C[0].ev.filter((e) => e.n >= 5000).sort((p1, p2) => Math.abs(p2.dm) - Math.abs(p1.dm)).slice(0, 2).sort((p1, p2) => p1.n - p2.n);
        evs.forEach((e, i) => {
          const tj = i ? 30.6 : 26.8, u = p(t, tj, tj + 0.5) * (1 - p(t, tj + (i ? 5 : 3.4), tj + (i ? 5.6 : 4)));
          if (!(u > 0.004)) return;
          const xj = CAX(Math.log10(e.n)), yj = CAY(e.m), bw = 232, bh = 50, bx = xj - 16 - bw, by = e.dm > 0 ? 124 : 242;
          a += g({ op: u }, circ(xj, yj, 7, { stroke: C.hi, sw: 3 }) + ln(bx + bw, by + bh / 2, xj - 7, yj, { stroke: C.hi, sw: 1.8 }) + rect(bx, by, bw, bh, { rx: 8, fill: C.paper, stroke: C.B, sw: 2 }) + tx(bx + bw / 2, by + 22, '*n* = ' + thou(e.n) + ':  *X*_n = ' + thou(e.x), { size: 17, fill: C.B }) + tx(bx + bw / 2, by + 42, 'la media ' + (e.dm > 0 ? 'sale' : 'scende') + ' di ' + fm(Math.abs(e.dm), 1), { size: 17 }));
        });
        /* il valore di n e la legenda */
        const cn = vN < 5 && t < 14 ? vN : vC;
        if (t > 1.8) a += tx(592, 100, '*n* = ' + thou(10 ** cn), { size: 22, ta: 'end', op: p(t, 1.8, 2.4) });
        const lg2 = p(t, 15.6, 16.4);
        a += on(lg2, ln(120, 94, 142, 94, { stroke: C.A, sw: 3, op: 0.35 * lg2 }) + tx(148, 100, 'normali', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: lg2 }) + ln(230, 94, 252, 94, { stroke: C.B, sw: 3, op: lg2 }) + tx(258, 100, 'Cauchy', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: lg2 }));
        o += g({ op: pa }, a);
      }

      /* capitolo 3: la legge di M_n per n = 1 … 100, e P(|M_n| > 1) */
      const c3 = p(t, 37.2, 38);
      if (c3 > 0.004) {
        const u = seg(t, 38.6, 50), n = 10 ** (2 * u), pN = 2 * (1 - Phi(Math.sqrt(n))), cx = [170, 470];
        let a = '';
        cx.forEach((c, i) => {
          a += ln(c - 130, 232, c + 130, 232, { stroke: C.soft, sw: 1.6 });
          for (const x of [-1, 0, 1]) a += ln(CPX(x, c), 232, CPX(x, c), 238, { stroke: C.soft, sw: 1.4 }) + lb(CPX(x, c), 256, x < 0 ? '−1' : x);
          for (const x of [-1, 1]) a += ln(CPX(x, c), 134, CPX(x, c), 232, { stroke: C.hi, sw: 1.6, da: '5 4' });
          a += tx(c, 108, i ? '*M*_n di Cauchy' : '*M*_n di normali', { size: 20, fill: i ? C.B : C.A });
          const col = i ? C.B : C.A, fn = i ? ccau : (x) => cnorm(x, n);
          const tails = path(cpTail(fn, -3, -1, c) + cpTail(fn, 1, 3, c), { fill: col, fo: 0.4 });
          a += tails + path(cpCurve(fn, -3, 3, c), { stroke: col, sw: 3, lj: 'round' });
          /* le curve di n = 1 e n = 10 restano come fantasmi nel pannello delle normali */
          if (!i) for (const n0 of [1, 10]) if (n > n0 * 1.05) a += path(cpCurve((x) => cnorm(x, n0), -3, 3, c), { stroke: C.soft, sw: 1.4, da: '4 4', so: 0.8 });
          /* barra della probabilità fuori dalla fascia: 1/2 = tutta la pista */
          const x0 = c - 125, pr = i ? 0.5 : pN;
          a += rect(x0, 268, 250, 16, { rx: 4, stroke: C.line, sw: 1.6 }) + rect(x0, 268, Math.max(0, 500 * pr), 16, { rx: 4, fill: col, fo: 0.85 });
          a += tx(c, 308, '*P*(|*M*_n| > 1)' + (i ? ' = 0,50' : cpProb(pN)), { size: 20 });
        });
        a += tx(320, 108, '*n* = ' + thou(n), { size: 22 });
        o += g({ op: c3 }, a);
        const q1 = vis(t, 44, 52, 0.5, 0.5), q2 = vis(t, 52.4, 58.4, 0.5, 0.01);
        o += on(q1, pills(343, [{ s: 'Cauchy: *M*_n ha la stessa legge di una sola osservazione', col: C.B, op: q1 }]));
        o += on(q2, pills(343, [{ s: 'senza media non vale nemmeno la legge debole', icon: 'no', col: NO, op: q2, u: p(t, 52.8, 53.5, E.lin) }]));
      }
      return o;
    },
  });
  /* ======================================================================
     4.21 · Chi implica chi: il diagramma delle quattro convergenze e i controesempi
     ====================================================================== */
  const LQ = { qc: { sym: '→^{q.c.}', name: 'quasi certa', col: C.A }, L2: { sym: '→^{L²}', name: 'media quadratica', col: C.C, below: true }, P: { sym: '→^P', name: 'probabilità', col: C.B }, d: { sym: '→^d', name: 'legge', col: C.soft } };
  const LQP = { qc: [112, 150], L2: [112, 280], P: [320, 215], d: [528, 215] }, LQW = 124, LQH = 52; // centri dei nodi nel disegno grande
  /* casella di una convergenza: bordo colorato, velo, simbolo */
  const lqNode = (key, cx, cy, w, h, op = 1, sc = 1, sz = 24) => {
    const m = LQ[key];
    return g({ tf: T(cx, cy, sc), op }, rect(-w / 2, -h / 2, w, h, { rx: 10, fill: C.paper, stroke: m.col, sw: 2.4 }) + rect(-w / 2, -h / 2, w, h, { rx: 10, fill: m.col, fo: 0.13 }) + tx(0, sz * 0.34, m.sym, { size: sz }));
  };
  const LQF = [['qc', 'P', 176, 162, 256, 203, '4.13'], ['L2', 'P', 176, 268, 256, 227, '4.12'], ['P', 'd', 384, 215, 464, 215, '']]; // le frecce che valgono
  const LQR = [[256, 192, 176, 142], [256, 238, 176, 292], [100, 180, 100, 252], [126, 252, 126, 180], [464, 232, 384, 232]]; // quelle che mancano (verso opposto)
  /* il disegno grande; st = istanti di comparsa dei nodi (4), delle frecce (3), delle croci (5), della freccia verde */
  function lqBig(t, st, op = 1, labels = true) {
    let o = '';
    ['qc', 'L2', 'P', 'd'].forEach((k, i) => {
      const u = p(t, st.nodes[i], st.nodes[i] + 0.6, E.back);
      if (u <= 0.004) return;
      const [cx, cy] = LQP[k];
      o += lqNode(k, cx, cy, LQW, LQH, Math.min(1, u * 1.5), lerp(0.7, 1, Math.min(u, 1.1)), 26) + tx(cx, LQ[k].below ? cy + LQH / 2 + 24 : cy - LQH / 2 - 9, LQ[k].name, { ff: SANS, size: 17, fill: C.soft, op: p(t, st.nodes[i] + 0.2, st.nodes[i] + 0.8) });
    });
    LQF.forEach(([, , x1, y1, x2, y2, lab], i) => {
      const u = p(t, st.fw[i], st.fw[i] + 1, E.io);
      if (u <= 0.004) return;
      o += arrow(x1, y1, x2, y2, u, C.ink, 1, 2.8);
      if (lab && labels) o += tx((x1 + x2) / 2 + (i ? 6 : -4), (y1 + y2) / 2 + (i ? 28 : -14), lab, { ff: SANS, size: 17, fill: C.soft, op: p(t, st.fw[i] + 0.8, st.fw[i] + 1.4) });
    });
    LQR.forEach(([x1, y1, x2, y2], i) => {
      const u = p(t, st.rv[i], st.rv[i] + 0.45);
      if (u <= 0.004) return;
      o += arrow(x1, y1, x2, y2, u, NO, 0.9, 2.2) + cross((x1 + x2) / 2, (y1 + y2) / 2, 15, p(t, st.rv[i] + 0.3, st.rv[i] + 0.7, E.lin), { sw: 3 });
    });
    const gu = p(t, st.gr, st.gr + 1, E.io);
    if (gu > 0.004) {
      o += path('M528 243V268Q528 272 524 272H324Q320 272 320 268V252', { stroke: OK, sw: 3, lc: 'round', ...draw(gu) });
      if (gu > 0.95) o += path('M320 247l-6 9M320 247l6 9', { stroke: OK, sw: 3, lc: 'round' });
      o += tx(424, 300, 'solo se il limite è una costante', { size: 19, fill: OK, op: p(t, st.gr + 0.8, st.gr + 1.5) });
    }
    return g({ op }, o);
  }
  /* striscia con la freccia da smentire (o confermare): pairs = [[da, a, cx, 'no' | 'ok']] */
  function lqStrip(t, cy, pairs, a, b) {
    const op = vis(t, a, b, 0.5, 0.5);
    if (!(op > 0.004)) return '';
    let o = '';
    pairs.forEach(([from, to, cx, kind], i) => {
      const u = p(t, a + 0.3 + 0.4 * i, a + 1.1 + 0.4 * i), col = kind === 'ok' ? OK : NO;
      o += lqNode(from, cx - 100, cy, 84, 36, op, 1, 22) + lqNode(to, cx + 100, cy, 84, 36, op, 1, 22) + arrow(cx - 55, cy, cx + 55, cy, u, col, op, 2.6);
      if (u > 0.9) o += kind === 'ok' ? check(cx, cy, 20, p(t, a + 1, a + 1.5), { op }) : cross(cx, cy, 18, p(t, a + 1, a + 1.5, E.lin), { op });
    });
    return o;
  }
  /* il «sandwich» di P ⇒ legge: F_n(x) sta fra F(x − ε) e F(x + ε) */
  function lqSqueeze(t, a, b) {
    const op = vis(t, a, b, 0.6, 0.6);
    if (!(op > 0.004)) return '';
    const X = (x) => 440 + 52 * x, Y = (v) => 332 - 66 * v, eps = lerp(1, 0.12, p(t, a + 1.6, b - 1.2, E.io)), x0 = 0.5;
    const Fn = (x) => Phi(x + 0.5 * eps * Math.sin(1.3 * x + 0.4));
    const crv = (fn) => {
      let d = '';
      for (let i = 0; i <= 80; i++) {
        const x = -3 + (6 * i) / 80;
        d += (i ? 'L' : 'M') + f(X(x)) + ' ' + f(Y(fn(x)));
      }
      return d;
    };
    let o = ln(X(-3.2), Y(0), X(3.2), Y(0), { stroke: C.soft, sw: 1.4 });
    o += path(crv((x) => Phi(x - eps)), { stroke: C.soft, sw: 2, da: '5 4' }) + path(crv((x) => Phi(x + eps)), { stroke: C.soft, sw: 2, da: '5 4' }) + path(crv(Phi), { stroke: C.A, sw: 2.6 }) + path(crv(Fn), { stroke: C.B, sw: 3.2 });
    o += ln(X(x0), Y(0), X(x0), Y(1), { stroke: C.hi, sw: 2, da: '4 4' }) + circ(X(x0), Y(Phi(x0 - eps)), 5, { fill: C.soft, stroke: C.paper, sw: 1.4 }) + circ(X(x0), Y(Phi(x0 + eps)), 5, { fill: C.soft, stroke: C.paper, sw: 1.4 }) + circ(X(x0), Y(Fn(x0)), 6.5, { fill: C.B, stroke: C.paper, sw: 1.6 });
    const hl = { stroke: C.paper, sw: 4, lj: 'round', paint_order: 'stroke' };
    o += tx(X(x0) + 14, Y(Phi(x0 + eps)) - 8, '*F*(*x*+*ε*)', { size: 17, ta: 'start', fill: C.ink, ...hl }) + tx(X(x0) - 14, Y(Phi(x0 - eps)) + 18, '*F*(*x*−*ε*)', { size: 17, ta: 'end', fill: C.ink, ...hl });
    o += tx(X(-2.9), Y(0.9), '*F*', { size: 20, fill: C.A, ta: 'start' }) + tx(X(2.9), Y(0.35), '*F*_n', { size: 20, fill: C.B, ta: 'start' });
    return g({ op }, o);
  }
  /* controesempio 1: l'onda. Quattro righe di celle (n = 1 … 15), la retta di ω = 0,3 */
  const LQWY = [180, 218, 256, 294], LQWX0 = 80, LQWW = 440;
  function lqWave(t, a) {
    let o = '';
    const op = vis(t, a, a + 12.5, 0.5, 0.6);
    if (!(op > 0.004)) return '';
    for (let k = 0; k < 4; k++) {
      const ro = p(t, a + 1.6 + 0.35 * k, a + 2.2 + 0.35 * k) * op, cnt = 2 ** k, w = LQWW / cnt;
      if (!(ro > 0.004)) continue;
      for (let j = 0; j < cnt; j++) {
        const n = cnt + j, tn = a + 3.6 + 0.4 * (n - 1), lit = p(t, tn, tn + 0.25), cur = lit * (1 - p(t, tn + 0.5, tn + 0.9)), x = LQWX0 + j * w;
        o += rect(x + 1, LQWY[k] - 14, w - 2, 28, { rx: 5, fill: C.paper, stroke: C.soft, sw: 1.4, op: ro });
        if (lit > 0.01) o += rect(x + 1, LQWY[k] - 14, w - 2, 28, { rx: 5, fill: C.A, fo: 0.2 * lit, op: ro });
        if (cur > 0.01) o += rect(x + 1, LQWY[k] - 14, w - 2, 28, { rx: 5, fill: C.hi, fo: 0.65 * cur, stroke: C.hi, sw: 2.6, so: cur, op: ro });
        o += tx(x + w / 2, LQWY[k] + 6, n, { size: 17, ff: SANS, op: ro });
      }
      o += tx(566, LQWY[k] + 7, k ? '1/' + 2 ** k : '1', { size: 20, fill: C.B, op: ro });
    }
    o += tx(566, 150, '*P*(*X*_n = 1)', { size: 18, fill: C.soft, op: p(t, a + 1.8, a + 2.6) * op });
    /* la retta di ω */
    const xw = LQWX0 + 0.3 * LQWW, wu = p(t, a + 8, a + 9.2, E.io) * op;
    if (wu > 0.004) {
      o += ln(xw, 160, xw, 160 + 148 * wu, { stroke: C.ink, sw: 2, da: '6 4' }) + tx(xw, 152, '*ω* = 0,3', { size: 20, op: wu });
      [0, 0, 1, 2].forEach((j, k) => {
        const u = p(t, a + 9.4 + 0.5 * k, a + 9.9 + 0.5 * k) * op, w = LQWW / 2 ** k;
        if (u > 0.004) o += rect(LQWX0 + j * w + 1, LQWY[k] - 14, w - 2, 28, { rx: 5, stroke: C.hi, sw: 3.4, so: u });
      });
    }
    const q = vis(t, a + 11, a + 12.5, 0.4, 0.4);
    o += on(q, pills(343, [{ s: '*X*_n(0,3) = 1 per *n* = 1, 2, 5, 10, 20, 41, 83, …', op: q }]));
    return g({}, o);
  }
  /* controesempio 2: il picco. X_n = n su [0, 1/n) */
  const LQSX0 = 100, LQSW = 300, LQSB = 300;
  const LQST = [31.6, 32.6, 33.6, 34.6, 35.4, 36, 36.5, 37]; // istanti dei passi n = 1 … 8
  function lqSpike(t, a) {
    const op = vis(t, a, a + 12, 0.5, 0.6);
    if (!(op > 0.004)) return '';
    let o = ln(LQSX0 - 10, LQSB, LQSX0 + LQSW + 14, LQSB, { stroke: C.soft, sw: 1.6 }) + lb(LQSX0, LQSB + 22, '0') + lb(LQSX0 + LQSW, LQSB + 22, '1') + tx(LQSX0 + LQSW / 2, LQSB + 24, '*ω*', { size: 20 });
    let k = -1;
    LQST.forEach((ts, i) => { if (t >= ts) k = i; });
    const big = t >= 37.6 ? Math.round(8 * 8 ** p(t, 37.6, 40.4, E.io)) : 0, n = big || (k + 1);
    for (let m = 1; m <= Math.min(n, 8); m++) {
      const cur = m === n || big, u = p(t, LQST[m - 1], LQST[m - 1] + 0.5, E.out), h = Math.min(18 * m, 150) * u, w = LQSW / m;
      o += rect(LQSX0, LQSB - h, w, h, { fill: C.B, fo: m === n && !big ? 0.45 : 0.1, stroke: C.B, sw: m === n && !big ? 2.6 : 1.4, so: cur ? 1 : 0.55 });
    }
    if (big) {
      const w = LQSW / big;
      o += rect(LQSX0, LQSB - 150, Math.max(w, 2.5), 150, { fill: C.B, fo: 0.5, stroke: C.B, sw: 2.6 });
      o += arrow(LQSX0 + 14, LQSB - 150, LQSX0 + 14, LQSB - 168, 1, C.B, 1, 2.6);
    }
    if (n >= 1) o += tx(LQSX0 + LQSW / 2, 160, '*X*_n = *n* su [0, 1/*n*)', { size: 22, op: p(t, LQST[0], LQST[0] + 0.5) });
    /* la retta di ω e i valori in quel punto */
    const xw = LQSX0 + 0.3 * LQSW, wu = p(t, a + 2, a + 3, E.io);
    o += ln(xw, 176, xw, LQSB, { stroke: C.ink, sw: 2, da: '6 4', op: wu }) + tx(xw + 6, 190, '*ω* = 0,3', { size: 17, ta: 'start', ff: SANS, fill: C.soft, op: wu });
    o += tx(446, 188, '*X*_n(*ω*) per *n* = 1, 2, 3, …', { size: 17, ta: 'start', ff: SANS, fill: C.soft, op: p(t, LQST[0], LQST[0] + 0.5) });
    for (let m = 1; m <= Math.min(8, n); m++) {
      const v = m <= 3 ? m : 0, u = p(t, LQST[m - 1], LQST[m - 1] + 0.4, E.back);
      o += tx(456 + 19 * (m - 1), 226, v, { size: 24, fill: v ? C.B : OK, op: u, ta: 'middle' });
    }
    if (n > 8) o += tx(456 + 19 * 8 - 4, 226, '…', { size: 24, ta: 'start', op: p(t, 37.6, 38.2) });
    const ex = p(t, 35.4, 36.2) * op;
    o += on(ex, tx(446, 268, '*E*[*X*_n²] = *n*', { size: 26, ta: 'start', fill: n >= 4 ? NO : C.ink, op: ex }) + tx(446, 298, '*E*[*X*_n] = 1', { size: 20, ta: 'start', fill: C.soft, op: ex }));
    if (n >= 1 && t >= 37.6) o += tx(446, 328, '*n* = ' + thou(n), { size: 22, ta: 'start', op: p(t, 37.6, 38.2) * op });
    return g({ op }, o);
  }
  /* controesempio 3: la moneta. X_n = 1 − X ha la stessa legge di X, ma sta sempre a distanza 1 */
  function lqCoin(t, a) {
    const op = vis(t, a, a + 7.6, 0.5, 0.6);
    if (!(op > 0.004)) return '';
    let o = '';
    [[170, C.A, '*X*', 0], [470, C.B, '*X*_n = 1 − *X*', 1]].forEach(([cx, col, lab, i]) => {
      const u = p(t, a + 1.2 + 0.6 * i, a + 2 + 0.6 * i, E.out) * op;
      o += on(u, ln(cx - 70, 222, cx + 70, 222, { stroke: C.soft, sw: 1.6, op: u }) + tx(cx, 158, lab, { size: 22, fill: col, op: u }));
      [0, 1].forEach((v) => {
        o += on(u, rect(cx - 50 + 60 * v, 222 - 46 * u, 40, 46 * u, { rx: 3, fill: col, fo: 0.85, op: u }) + tx(cx - 30 + 60 * v, 222 - 17 * u, '1/2', { size: 18, fill: C.paper, op: u }) + tx(cx - 30 + 60 * v, 244, v, { size: 20, fill: C.soft, op: u }));
      });
    });
    const eq = p(t, a + 2.6, a + 3.4) * op;
    o += on(eq, tx(320, 212, '=', { size: 44, fill: OK, op: eq }) + tx(320, 244, 'stessa legge', { ff: SANS, size: 17, fill: OK, op: eq }));
    /* quattro lanci: i due valori sono sempre opposti */
    [[1, 0], [0, 1], [0, 1], [1, 0]].forEach(([x, xn], i) => {
      const t0 = a + 3.4 + i, u = p(t, t0, t0 + 0.5, E.back) * op;
      if (!(u > 0.004)) return;
      const cx = 150 + 120 * i, flip = t < t0 + 0.6 ? (Math.floor(t * 12) + i) % 2 : null;
      const tok = (cx2, col, v) => circ(cx2, 274, 21, { fill: C.paper, stroke: col, sw: 2.6, op: u }) + circ(cx2, 274, 21, { fill: col, fo: 0.15, op: u }) + tx(cx2, 282, v, { size: 24, op: u });
      o += tok(cx - 28, C.A, flip === null ? x : flip) + tok(cx + 28, C.B, flip === null ? xn : 1 - flip);
      o += tx(cx, 312, 'distanza 1', { ff: SANS, size: 17, fill: NO, op: p(t, t0 + 0.5, t0 + 1) * op });
    });
    return g({}, o);
  }
  /* eccezione: se il limite è una costante, F_n(c − ε) → 0 e F_n(c + ε) → 1 */
  const LQEX = [[51.4, 1], [52.8, 4], [54.2, 16], [55.6, 64]]; // [istante, n]
  function lqConst(t, a) {
    const op = vis(t, a, a + 7, 0.5, 0.6);
    if (!(op > 0.004)) return '';
    const X = (x) => 320 + 120 * x, Y = (v) => 300 - 120 * v, eps = 0.5;
    let k = -1;
    LQEX.forEach(([ts], i) => { if (t >= ts) k = i; });
    const crv = (n) => {
      let d = '';
      for (let i = 0; i <= 100; i++) {
        const x = -1.7 + (3.4 * i) / 100;
        d += (i ? 'L' : 'M') + f(X(x)) + ' ' + f(Y(Phi(x * Math.sqrt(n))));
      }
      return d;
    };
    let o = ln(X(-1.8), Y(0), X(1.8), Y(0), { stroke: C.soft, sw: 1.6 }) + ln(X(-1.8), Y(1), X(1.8), Y(1), { stroke: C.line, sw: 1.2, da: '3 5' });
    for (const [x, lab] of [[-eps, '*c*−*ε*'], [0, '*c*'], [eps, '*c*+*ε*']]) o += ln(X(x), Y(0), X(x), Y(0) + 5, { stroke: C.soft, sw: 1.4 }) + tx(X(x), 324, lab, { size: 19, fill: C.soft });
    o += ln(X(-eps), Y(1), X(-eps), Y(0), { stroke: C.hi, sw: 1.8, da: '5 4' }) + ln(X(eps), Y(1), X(eps), Y(0), { stroke: C.hi, sw: 1.8, da: '5 4' });
    /* la ripartizione della costante: un gradino in c */
    o += ln(X(-1.7), Y(0), X(0), Y(0), { stroke: C.ink, sw: 3.4 }) + ln(X(0), Y(1), X(1.7), Y(1), { stroke: C.ink, sw: 3.4 }) + ln(X(0), Y(0), X(0), Y(1), { stroke: C.ink, sw: 1.6, da: '3 4' }) + circ(X(0), Y(0), 5, { fill: C.paper, stroke: C.ink, sw: 2.4 }) + circ(X(0), Y(1), 5, { fill: C.ink });
    LQEX.forEach(([ts, n], i) => {
      if (i > k) return;
      const cur = i === k, u = p(t, ts, ts + 0.6);
      o += path(crv(n), { stroke: cur ? C.B : C.soft, sw: cur ? 3.2 : 1.4, so: cur ? 1 : 0.7, op: u, da: cur ? undefined : '4 4' });
      if (cur) {
        const fL = Phi(-eps * Math.sqrt(n)), fR = 1 - fL;
        o += circ(X(-eps), Y(fL), 5.5, { fill: C.B, stroke: C.paper, sw: 1.4, op: u }) + circ(X(eps), Y(fR), 5.5, { fill: C.B, stroke: C.paper, sw: 1.4, op: u });
        o += tx(X(-eps) - 10, Y(fL) - 10, fm(fL, 2), { size: 20, ta: 'end', fill: C.B, op: u }) + tx(X(eps) + 10, Y(fR) - 10, fm(fR, 2), { size: 20, ta: 'start', fill: C.B, op: u });
        o += tx(320, 148, '*n* = ' + n + ':   *P*(|*X*_n − *c*| > *ε*) ≤ ' + fm(2 * fL, fL < 0.001 ? 4 : 2), { size: 22, op: u });
      }
    });
    return g({ op }, o);
  }
  const LQ_ST1 = { nodes: [0.6, 1.3, 2, 2.7], fw: [5.7, 7.5, 11.3], rv: [999, 999, 999, 999, 999], gr: 999 }; // il disegno del capitolo 1
  const LQ_ST2 = { nodes: [57, 57.15, 57.3, 57.45], fw: [57.3, 57.4, 57.5], rv: [58.6, 58.9, 59.2, 59.5, 59.9], gr: 60.7 }; // il quadro finale

  PV.add('legami', {
    sec: '4.21',
    short: 'Chi implica chi',
    title: 'Chi implica chi: il quadro d’insieme delle quattro convergenze',
    alt: 'Animazione: le quattro convergenze (quasi certa, in media quadratica, in probabilità, in legge) diventano un diagramma che si costruisce freccia per freccia: quasi certa e media quadratica implicano la probabilità, la probabilità implica la legge (F_n(x) resta fra F(x − ε) e F(x + ε)). Poi i controesempi smentiscono i versi opposti: l’onda (probabilità e media quadratica, non quasi certa), il picco (quasi certa, non media quadratica) e la moneta X_n = 1 − X (stessa legge ma distanza sempre 1, quindi legge non implica probabilità). Fa eccezione il limite costante: F_n(c − ε) → 0 e F_n(c + ε) → 1. Il quadro finale mostra tutte le frecce che valgono e quelle che mancano.',
    dur: 63,
    poster: 62,
    chap: [[0, 'Le implicazioni che valgono'], [17.5, 'Le frecce che mancano'], [49.5, 'L’eccezione e il quadro']],
    caps: [
      [0, 'Quattro modi di convergere: quasi certa, in media quadratica, in probabilità, in legge.'],
      [5.5, 'Quasi certa implica probabilità (4.13), e anche la media quadratica implica la probabilità (4.12).'],
      [11.5, 'La probabilità implica la legge: per *n* grande *F*_n(*x*) sta fra *F*(*x* − *ε*) e *F*(*x* + *ε*); poi *ε* → 0.'],
      [17.5, 'L’onda: dove *X*_n vale 1 le celle si restringono, quindi *P*(*X*_n = 1) → 0: converge in probabilità e in media quadratica.'],
      [25, 'Ma ogni *ω* sta in una cella di ogni riga: *X*_n(*ω*) = 1 infinite volte. Non converge quasi certamente.'],
      [30.5, 'Il picco: *X*_n = *n* su [0, 1/*n*). Per ogni *ω* > 0 vale 0 da un certo *n* in poi: converge quasi certamente.'],
      [36.8, 'Ma *E*[*X*_n²] = *n* → ∞: non converge in media quadratica. Le due convergenze non si confrontano.'],
      [42.8, 'La moneta: *X* = 1 se esce testa, 0 se croce, e *X*_n = 1 − *X*. Stessa legge di *X*, ma distanza sempre 1.'],
      [49.7, 'Eccezione: se il limite è una costante *c*, *F*_n(*c* − *ε*) → 0 e *F*_n(*c* + *ε*) → 1: la legge basta.'],
      [56.8, 'La probabilità sta al centro, la legge è la più debole; quasi certa e media quadratica non si confrontano.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 17.2, 'Le implicazioni che valgono', 'quasi certa, media quadratica, probabilità, legge') + heading(t, 17.9, 49.1, 'Le frecce che mancano') + heading(t, 49.7, 56.6, 'L’eccezione: il limite costante', 'se *X* = *c* con probabilità 1, la ripartizione di *X* è un gradino') + heading(t, 57.2, 63.4, 'Il quadro d’insieme', 'la probabilità sta al centro');
      o += subline(t, 17.9, 30, 'l’onda che scorre: probabilità e media quadratica senza q.c.') + subline(t, 30.4, 42.4, 'il picco che si alza: quasi certa senza media quadratica') + subline(t, 42.9, 49.1, 'la moneta rovesciata: stessa legge, distanza sempre 1');
      /* capitolo 1: il diagramma si costruisce freccia per freccia */
      const a1 = 1 - p(t, 16.8, 17.6);
      o += on(a1, lqBig(t, LQ_ST1, a1) + lqSqueeze(t, 12.2, 17.3));
      /* controesempi */
      o += lqStrip(t, 110, [['P', 'qc', 160, 'no'], ['L2', 'qc', 480, 'no']], 17.9, 30) + lqWave(t, 17.5);
      o += lqStrip(t, 110, [['qc', 'L2', 160, 'no'], ['P', 'L2', 480, 'no']], 30.4, 42.4) + lqSpike(t, 30);
      o += lqStrip(t, 110, [['d', 'P', 320, 'no']], 42.9, 49.1) + lqCoin(t, 42.5);
      const q = vis(t, 48.2, 50, 0.4, 0.4);
      o += on(q, pills(343, [{ s: '|*X*_n − *X*| = 1 sempre: non converge in probabilità', icon: 'no', col: NO, op: q, u: p(t, 48.5, 49.1, E.lin) }]));
      /* eccezione */
      o += lqStrip(t, 110, [['d', 'P', 170, 'ok']], 50.2, 57) + on(vis(t, 50.6, 57, 0.5, 0.5), tx(332, 117, 'se il limite è una costante', { size: 20, ta: 'start', fill: OK, op: vis(t, 50.6, 57, 0.5, 0.5) })) + lqConst(t, 50);
      /* quadro finale */
      const a2 = p(t, 56.8, 57.4);
      o += on(a2, lqBig(t, LQ_ST2, a2, false));
      return o;
    },
  });
  /* ======================================================================
     4.22 · La campana: i cento clienti della cassiera, poi le somme di dadi
     I tempi di servizio sono uniformi su [61, 339] secondi (media 200, scarto 80); le tre giornate
     del capitolo 1 sono le prime tre delle 300 che formano l'istogramma del capitolo 3.
     ====================================================================== */
  const CS_LO = 200 - 80 * Math.sqrt(3), CS_SPAN = 160 * Math.sqrt(3);
  const csTimes = (seed) => Array.from({ length: 100 }, (_, i) => CS_LO + CS_SPAN * rnd(seed + i * 13));
  const csData = once(() => {
    const rows = [10, 14, 7].map((k) => {
      const tm = csTimes(k * 1009 + 7), cum = [0];
      tm.forEach((x) => cum.push(cum[cum.length - 1] + x));
      return { tm, cum };
    });
    const days = rows.map((r) => r.cum[100]);
    for (let d = 0; d < 297; d++) days.push(csTimes(900001 + d * 100003).reduce((a, b) => a + b, 0));
    return { rows, days };
  });
  /* legge della somma di n dadi: pm[i] = P(S = n + i), i = 0 … 5n */
  const diceMemo = {};
  const dicePmf = (n) => {
    if (diceMemo[n]) return diceMemo[n];
    let pm = [1];
    for (let k = 0; k < n; k++) {
      const nx = new Array(pm.length + 5).fill(0);
      pm.forEach((v, i) => { for (let fc = 0; fc < 6; fc++) nx[i + fc] += v / 6; });
      pm = nx;
    }
    return (diceMemo[n] = pm);
  };
  const CSX = (T0) => 96 + 0.02 * T0; // secondi → x (capitolo 1)
  const CSRY = [150, 204, 258]; // quota delle tre giornate
  const CSR = [[1.6, 5.6], [5.8, 8.6], [8.8, 11.6]]; // da quando a quando si riempie ogni giornata
  const CSH = 128, CSB = 262, CSX0 = 80, CSW = 480; // istogramma dei dadi
  const CTX = (T0) => 70 + (T0 - 17000) / 12, CTB = 290, CTH = 3.2; // istogramma dei totali (capitolo 3)
  const csMean = (n) => (Number.isInteger(3.5 * n) ? String(3.5 * n) : fm(3.5 * n, 1));
  /* la fila di dadi in alto: dadi veri fino a 10, quadratini per 30 */
  function csDiceRow(n, op) {
    let o = '';
    if (n <= 10) {
      const sz = n <= 2 ? 34 : n <= 4 ? 30 : 24, gap = sz * 1.3;
      for (let i = 0; i < n; i++) o += die(320 + (i - (n - 1) / 2) * gap, 104, sz, 1 + Math.floor(rnd(i * 7 + n) * 6), { op });
    } else {
      for (let i = 0; i < n; i++) o += rect(320 + (i - (n - 1) / 2) * 16 - 6, 98, 12, 12, { rx: 2.5, fill: C.paper, stroke: C.ink, sw: 1.6, op });
    }
    return o;
  }
  /* una scena dei dadi: istogramma esatto della somma di n dadi fra a e b; la finestra è media ± 3,3 scarti, così la forma si confronta da una scena all'altra */
  function csDice(t, n, a, b, hl) {
    const op = vis(t, a, b, 0.5, 0.5);
    if (!(op > 0.004)) return '';
    const pm = dicePmf(n), pmax = Math.max(...pm), mu = 3.5 * n, sg = Math.sqrt((35 * n) / 12), lo = mu - 3.3 * sg, ux = CSW / (6.6 * sg), XS = (v) => CSX0 + (v - lo) * ux;
    let o = csDiceRow(n, op) + ln(CSX0, CSB, CSX0 + CSW, CSB, { stroke: C.soft, sw: 1.8, op });
    const dA = {}; // un percorso per colore
    pm.forEach((v, i) => {
      const sv = n + i;
      if (sv < lo - 0.5 || sv > mu + 3.3 * sg + 0.5) return;
      const dist = Math.abs(sv - mu) / (3.3 * sg), u = p(t, a + 0.6 + 0.7 * dist, a + 1.5 + 0.7 * dist, E.out), h = (CSH * v) / pmax * u, col = hl ? hl(sv, t) : C.A;
      dA[col] = (dA[col] || '') + `M${f(XS(sv) - ux / 2 + ux * 0.04)} ${CSB}h${f(ux * 0.92)}v${f(-h)}h${f(-ux * 0.92)}z`;
    });
    for (const col in dA) o += path(dA[col], { fill: col, fo: 0.85 * op, stroke: C.paper, sw: n > 10 ? 0 : 1, so: 0.6 * op });
    /* tacche sull'asse: gli estremi per pochi dadi, media ± 2 scarti per tanti */
    const ticks = n <= 4 ? [[n, n], [mu, csMean(n)], [6 * n, 6 * n]] : [[mu - 2 * sg, Math.round(mu - 2 * sg)], [mu, csMean(n)], [mu + 2 * sg, Math.round(mu + 2 * sg)]];
    for (const [x, lab] of ticks) o += ln(XS(x), CSB, XS(x), CSB + 6, { stroke: C.soft, sw: 1.4, op }) + lb(XS(x), CSB + 26, lab, { op });
    if (n >= 4) {
      const bs = (1 / (sg * SQ2PI)) / pmax, u = p(t, a + 2.2, a + 3.8, E.io);
      let c = '';
      for (let j = 0; j <= 100; j++) {
        const sv = lo + (6.6 * sg * j) / 100;
        c += (j ? 'L' : 'M') + f(XS(sv)) + ' ' + f(CSB - CSH * Math.exp(-((sv - mu) ** 2) / (2 * sg * sg)) * bs);
      }
      o += path(c, { stroke: C.hi, sw: 3.4, lj: 'round', op, ...draw(u) });
    }
    const io = p(t, a + 2.4, a + 3.2) * op;
    o += on(io, tx(320, 316, '*n* = ' + n + (n === 1 ? ' dado' : ' dadi') + ':  media ' + csMean(n) + ',  scarto ' + fm(sg, 2), { size: 22, op: io }));
    return o;
  }
  /* una giornata della cassiera: i segmenti dei clienti si accodano lungo l'asse del tempo */
  function csRow(t, k, D) {
    const [a, b] = CSR[k], kf = 100 * p(t, a, b, E.lin), r = D.rows[k], y = CSY(k), nk = Math.floor(kf);
    if (kf < 0.05) return '';
    let o = tx(92, y + 6, 'giornata ' + (k + 1), { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: p(t, a, a + 0.5) });
    let d1 = '', d2 = '', d3 = '';
    for (let i = 0; i <= Math.min(nk, 99); i++) {
      const w = (r.tm[i] * (i < nk ? 1 : kf - nk)) * 0.02, x0 = CSX(r.cum[i]), seg1 = `M${f(x0)} ${y - 14}h${f(w)}v28h${f(-w)}z`;
      if (x0 >= 516) d3 += seg1; else if (i % 2) d2 += seg1; else d1 += seg1;
    }
    o += path(d1, { fill: C.A, fo: 0.9 }) + path(d2, { fill: C.A, fo: 0.45 }) + path(d3, { fill: C.B, fo: 0.9 });
    const tot = r.cum[Math.min(nk, 100)] + (nk < 100 ? r.tm[nk] * (kf - nk) : 0);
    o += tx(CSX(tot) + 10, y + 7, thou(tot) + ' s', { size: 20, ta: 'start', fill: tot > 21000 ? C.B : C.ink, stroke: C.paper, sw: 4, lj: 'round', paint_order: 'stroke' });
    return o;
  }
  const CSY = (k) => CSRY[k];

  PV.add('campana', {
    sec: '4.22',
    short: 'Somme di tante variabili: la campana',
    title: 'Somme di tante variabili: la forma di una campana',
    alt: 'Animazione: una cassiera serve 100 clienti indipendenti, ciascuno in media 200 secondi con scarto 80; i tempi si accodano lungo l’asse e il totale cambia da una giornata all’altra (19 784, 20 219 e 21 338 secondi): con che probabilità supera 21 000? Poi gli istogrammi esatti della somma di n dadi per n = 1, 2, 4, 10 e 30: la forma piatta di un dado diventa un triangolo, poi una campana; la media cresce come 3,5 n e lo scarto come 1,71 √n, ma la forma si stabilizza. Infine 300 giornate della cassiera formano una campana centrata su 20 000 secondi, con scarto 800, e la probabilità cercata è l’area a destra di 21 000.',
    dur: 58,
    poster: 56,
    chap: [[0, 'Cento clienti, una somma'], [14.5, 'Somme di dadi'], [44, 'Torno alla cassiera']],
    caps: [
      [0, 'Una cassiera serve 100 clienti indipendenti: ognuno richiede in media 200 secondi, con deviazione standard 80.'],
      [7, 'Il totale cambia da giornata a giornata. Con che probabilità supera 21 000 secondi? Della forma dei tempi non so altro.'],
      [14.5, 'Guardo la somma da vicino con i dadi. Un dado ha forma piatta: non somiglia a una campana.'],
      [20, 'Con due dadi compare una punta: il 7 si fa in sei modi su 36, il 2 e il 12 in uno solo.'],
      [25.5, 'Con quattro dadi la punta si arrotonda e la forma è già una campana.'],
      [31, 'Con 10 dadi la campana è netta, e media e dispersione crescono: media 3,5 *n*, scarto 1,71 √*n*.'],
      [37.5, 'Con 30 dadi la media è 105 e lo scarto 9,35: più a destra e più larga, ma la forma è la stessa.'],
      [44, 'Torno ai 100 clienti. Ripeto la giornata tante volte: i totali si raccolgono in una campana attorno a 20 000 secondi.'],
      [51.5, 'La probabilità cercata è l’area a destra di 21 000: per calcolarla serve il teorema limite centrale.'],
    ],
    frame(t) {
      const D = csData();
      let o = heading(t, 0.2, 14, 'Una somma di cento tempi', 'ogni cliente richiede in media 200 s, scarto 80 s') + heading(t, 14.6, 43.6, 'Somme di dadi', 'istogramma esatto della somma di *n* dadi') + heading(t, 44.2, 58.4, 'La cassiera, di nuovo', 'il totale di 100 clienti: media 20 000 s, scarto 800 s');

      /* capitolo 1: tre giornate */
      const c1 = 1 - p(t, 13.4, 14.2);
      if (c1 > 0.004) {
        let a = ln(96, 296, 540, 296, { stroke: C.soft, sw: 1.6 });
        for (const T0 of [0, 10000, 20000]) a += ln(CSX(T0), 296, CSX(T0), 302, { stroke: C.soft, sw: 1.4 }) + lb(CSX(T0), 320, thou(T0).replace(/(\d) (\d)/, '$1 $2'));
        a += tx(552, 320, 's', { size: 20, ta: 'start' });
        const th = p(t, 0.5, 1.3);
        a += on(th, ln(CSX(21000), 124, CSX(21000), 296, { stroke: C.B, sw: 2, da: '6 4', op: th }) + tx(CSX(21000), 116, '21 000 s', { size: 20, fill: C.B, op: th }));
        for (let k = 0; k < 3; k++) a += csRow(t, k, D);
        const q = vis(t, 11.8, 14.4, 0.5, 0.5);
        a += on(q, pills(343, [{ s: '*P*(totale > 21 000 s) = ?', col: C.B, op: q }]));
        o += g({ op: c1 }, a);
      }

      /* capitolo 2: dadi */
      const hl2 = (sv, tt) => (tt > 22.6 && tt < 25.6 ? (sv === 7 ? C.hi : sv === 2 || sv === 12 ? C.B : C.A) : C.A);
      o += csDice(t, 1, 14.5, 20.2) + csDice(t, 2, 20, 25.7, hl2) + csDice(t, 4, 25.5, 31.2) + csDice(t, 10, 31, 37.7) + csDice(t, 30, 37.5, 44.2);
      const ann = [[16.4, 20, 'ogni faccia 1/6: forma piatta'], [22.4, 25.4, 'il 7 si fa in 6 modi, il 2 in uno'], [27.6, 31, 'la punta si arrotonda'], [33.2, 37.4, 'una campana: la scala si è adattata'], [39.6, 44, 'stessa forma: cambiano posizione e larghezza']];
      ann.forEach(([a0, b0, sA]) => { const q = vis(t, a0, b0, 0.5, 0.5); o += on(q, pills(343, [{ s: sA, op: q }])); });

      /* capitolo 3: 300 giornate */
      const c3 = p(t, 44.4, 45.2);
      if (c3 > 0.004) {
        const m = Math.round(3 + 297 * p(t, 45.6, 51, E.out)), cnt = new Array(24).fill(0);
        let over = 0;
        for (let i = 0; i < m; i++) {
          const T0 = D.days[i], j = Math.floor((T0 - 17000) / 250);
          if (j >= 0 && j < 24) cnt[j]++;
          if (T0 > 21000) over++;
        }
        let a = ln(64, CTB, 580, CTB, { stroke: C.soft, sw: 1.8 });
        for (const T0 of [18000, 20000, 22000]) a += ln(CTX(T0), CTB, CTX(T0), CTB + 6, { stroke: C.soft, sw: 1.4 }) + lb(CTX(T0), CTB + 26, thou(T0));
        let d1 = '', d2 = '';
        cnt.forEach((c, j) => {
          const x = CTX(17000 + 250 * j) + 0.8, h = c * CTH, sg1 = `M${f(x)} ${CTB}h${f(250 / 12 - 1.6)}v${f(-h)}h${f(-(250 / 12 - 1.6))}z`;
          if (j >= 16) d2 += sg1; else d1 += sg1;
        });
        a += path(d1, { fill: C.A, fo: 0.8 }) + path(d2, { fill: C.B, fo: 0.85 });
        a += ln(CTX(21000), CTB, CTX(21000), 128, { stroke: C.B, sw: 2, da: '6 4' }) + tx(CTX(21000) + 6, 124, '21 000 s', { size: 20, ta: 'start', fill: C.B });
        a += tx(592, 100, 'giornate: ' + m + ',  oltre 21 000 s: ' + over, { size: 22, ta: 'end' });
        /* la campana: media 20 000, scarto 800 */
        const bu = p(t, 51.4, 53, E.io), bell = (T0) => 300 * 250 * npdf(T0, 20000, 800) * CTH;
        if (bu > 0.004) {
          let c = '', tail = '';
          for (let j = 0; j <= 120; j++) {
            const T0 = 17000 + (6000 * j) / 120;
            c += (j ? 'L' : 'M') + f(CTX(T0)) + ' ' + f(CTB - bell(T0));
            if (T0 >= 21000) tail += (tail ? 'L' : 'M') + f(CTX(T0)) + ' ' + f(CTB - bell(T0));
          }
          const tu = p(t, 52.8, 54.2);
          a += path(tail + `L${f(CTX(23000))} ${CTB}L${f(CTX(21000))} ${CTB}Z`, { fill: C.B, fo: 0.4 * tu, stroke: 'none' }) + path(c, { stroke: C.hi, sw: 3.6, lj: 'round', ...draw(bu) }) + path(tail, { stroke: C.B, sw: 4, lj: 'round', op: tu });
          const ml = p(t, 53, 53.8);
          a += tx(76, 122, 'media: 100 · 200 = 20 000 s', { size: 20, ta: 'start', op: ml }) + tx(76, 146, 'scarto: 80 · √100 = 800 s', { size: 20, ta: 'start', op: ml });
        }
        const q = vis(t, 54, 58.4, 0.5, 0.01);
        a += on(q, pills(343, [{ s: 'la probabilità cercata è l’area a destra di 21 000 s', col: C.B, op: q }]));
        o += g({ op: c3 }, a);
      }
      return o;
    },
  });
  /* ======================================================================
     4.23 · Il teorema limite centrale: somme di esponenziali di media 1, poi standardizzate.
     S_n ~ Gamma(n, 1); Z_n = (S_n − n)/√n. I numeri P(Z_n ≤ 0) e P(Z_n ≤ 1) sono quelli della tabella di 4.22.
     ====================================================================== */
  const tlLnF = [0, 0];
  for (let k = 2; k <= 130; k++) tlLnF[k] = tlLnF[k - 1] + Math.log(k);
  const tlGam = (n, x) => (x > 0 ? Math.exp((n - 1) * Math.log(x) - x - tlLnF[n - 1]) : 0); // densità Gamma(n, 1)
  const tlCdf = (n, x) => { // P(S_n ≤ x) = 1 − Σ_{k<n} e^{−x} x^k / k!
    if (x <= 0) return 0;
    let sm = 0;
    for (let k = 0; k < n; k++) sm += Math.exp(k * Math.log(x) - x - tlLnF[k]);
    return 1 - sm;
  };
  const tlZ = (n, z) => Math.sqrt(n) * tlGam(n, n + z * Math.sqrt(n)); // densità di Z_n
  const TLC = [C.B, C.C, C.A]; // colori delle tre curve dei capitoli 1 e 2 (n = 4, 16, 36)
  const TLN = [4, 16, 36];
  /* le tre curve «in moto»: u1 = traslazione (sottraggo la media), u2 = scala (divido per lo scarto); c, h = centro e semilarghezza della finestra, K = pixel per unità di densità */
  function tlMorph(n, u1, u2, c, h, K) {
    const sq = Math.sqrt(n), k2 = 1 + u2 * (sq - 1), lo = Math.max(0, n - 4 * sq), hi = n + 5 * sq;
    let d = '', x0 = 0, x1 = 0;
    for (let i = 0; i <= 90; i++) {
      const x = lo + ((hi - lo) * i) / 90, xs = (x - u1 * n) / k2, X = 320 + ((xs - c) / h) * 260;
      d += (i ? 'L' : 'M') + f(X) + ' ' + f(300 - K * tlGam(n, x) * k2);
      if (i === 0) x0 = X;
      x1 = X;
    }
    return { d, area: d + `L${f(x1)} 300L${f(x0)} 300Z` };
  }
  const TLZX = (z) => 320 + ((z - 0.8) / 4) * 260, TLZY = (v) => 300 - 190 * v; // finestra della somma standardizzata: z da −3,2 a 4,8
  const tlCurve = (fn) => {
    let d = '';
    for (let i = 0; i <= 160; i++) {
      const z = -3.2 + (8 * i) / 160;
      d += (i ? 'L' : 'M') + f(TLZX(z)) + ' ' + f(TLZY(fn(z)));
    }
    return d;
  };
  const TLS = [[29, 1], [33.5, 2], [36.5, 5], [39.5, 10], [43, 30], [46.5, 100]]; // [istante, n]

  PV.add('tlcstandard', {
    sec: '4.23',
    short: 'Il teorema limite centrale',
    title: 'Il teorema limite centrale: la somma standardizzata converge alla campana',
    alt: 'Animazione: la somma di n tempi d’attesa esponenziali di media 1 (legge molto asimmetrica) ha media n e scarto √n, quindi si sposta e si allarga al crescere di n. Si standardizza: prima si sottrae la media, poi si divide per lo scarto, e le curve per n = 4, 16 e 36 si sovrappongono con media 0 e varianza 1. Poi la somma standardizzata Z_n = (S_n − n)/√n, per n = 1, 2, 5, 10, 30 e 100, si avvicina alla curva N(0, 1): P(Z_n ≤ 0) passa da 0,6321 a 0,5133 contro 0,5000, e P(Z_n ≤ 1) da 0,8647 a 0,8417 contro 0,8413. Infine l’enunciato: Z_n = (S_n − nμ)/(σ√n) converge in legge a N(0, 1).',
    dur: 58,
    poster: 48,
    chap: [[0, 'La somma si sposta e si allarga'], [15, 'Standardizzare'], [27.5, 'Verso la campana']],
    caps: [
      [0, 'Prendo tempi d’attesa esponenziali di media 1: una legge molto asimmetrica. Ne sommo *n* e guardo la somma *S*_n.'],
      [7.5, 'La somma ha media *n* e scarto √*n*: al crescere di *n* la curva si sposta a destra e si allarga, senza fermarsi.'],
      [15, 'Per fermarla la standardizzo. Prima sottraggo la media: *S*_n − *n* ha media 0 e le curve si centrano.'],
      [21.5, 'Poi divido per lo scarto √*n*: ora tutte hanno media 0 e varianza 1, e la scala non cambia più.'],
      [27.5, 'Ecco *Z*_n. Con *n* = 1 è ancora molto asimmetrica: *P*(*Z*_1 ≤ 0) = 0,6321 contro 0,5 della normale.'],
      [33.5, 'Con *n* = 2 e *n* = 5 la curva si raddrizza e la probabilità scende: 0,5940; 0,5595.'],
      [39.5, 'Con *n* = 10 e *n* = 30: 0,5421 e 0,5243, e la forma è già quasi la campana.'],
      [46.5, 'Con *n* = 100: 0,5133 contro 0,5000. La curva e la campana quasi coincidono.'],
      [51.5, 'Teorema: se le *X* sono iid con media *μ* e varianza *σ*² > 0 finite, *Z*_n converge in legge alla normale standard.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 14.6, 'La somma si sposta e si allarga', 'somma di *n* esponenziali di media 1: media *n*, scarto √*n*') + heading(t, 15.2, 27.7, 'Standardizzo: media 0, scarto 1', '*Z*_n = (*S*_n − *n*) / √*n*') + heading(t, 27.8, 51, 'Verso la campana', 'la somma standardizzata e la curva N(0, 1)') + heading(t, 51.8, 58.4, 'Il teorema limite centrale', 'il limite non dipende dalla legge di partenza');
      const ax = p(t, 0.4, 1.2);
      o += ln(56, 300, 584, 300, { stroke: C.soft, sw: 1.8, op: ax });

      /* capitoli 1 e 2: le tre curve di S_n, che si spostano e si ridimensionano */
      const u1 = p(t, 15.6, 21, E.io), u2 = p(t, 21.6, 26.5, E.io), cm = 30 * (1 - u1) + 0.8 * u2, hw = 30 ** (1 - u2) * 4 ** u2, K = lerp(560, 190, u2);
      const v12 = p(t, 1, 1.8) * (1 - p(t, 27.6, 28.8));
      if (v12 > 0.004) {
        let a = '';
        TLN.forEach((n, i) => {
          const u = p(t, 2 + 2.2 * i, 4.2 + 2.2 * i, E.io), m = tlMorph(n, u1, u2, cm, hw, K);
          a += path(m.area, { fill: TLC[i], fo: 0.16 * u, stroke: 'none' }) + path(m.d, { stroke: TLC[i], sw: 3, lj: 'round', ...draw(u) });
        });
        o += `<clipPath id="cp-tlcstandard-1">${rect(56, 112, 528, 190)}</clipPath>` + g({ 'clip-path': 'url(#cp-tlcstandard-1)', op: v12 }, a);
        /* assi: etichette grezze che escono, etichette standardizzate che entrano */
        const rawT = (1 - p(t, 15.2, 16.2)) * v12, stdT = p(t, 25.4, 26.4) * v12;
        for (const x of [0, 20, 40, 60]) o += on(rawT, lb(60 + (520 / 60) * x, 322, x, { op: rawT }));
        for (let z = -3; z <= 4; z++) o += on(stdT, lb(TLZX(z), 322, z < 0 ? '−' + -z : z, { op: stdT }));
        /* l'esponenziale di partenza e la legenda */
        const ins = vis(t, 0.8, 14.4, 0.6, 0.6);
        if (ins > 0.004) {
          let c = '';
          for (let i = 0; i <= 40; i++) c += (i ? 'L' : 'M') + f(446 + 36 * (4 * i) / 40) + ' ' + f(146 - 52 * Math.exp(-(4 * i) / 40));
          o += g({ op: ins }, ln(446, 146, 598, 146, { stroke: C.soft, sw: 1.5 }) + ln(446, 92, 446, 146, { stroke: C.soft, sw: 1.5 }) + path(c, { stroke: C.hi, sw: 3.2, lj: 'round' }) + tx(522, 168, '*X* esponenziale, media 1', { ff: SANS, size: 17, fill: C.soft }));
          TLN.forEach((n, i) => {
            const u = p(t, 3 + 2.2 * i, 4 + 2.2 * i);
            o += on(u * ins, tx(592, 204 + 24 * i, '*n* = ' + n + ': media ' + n + ', scarto ' + Math.sqrt(n), { size: 19, ta: 'end', fill: TLC[i], op: u * ins }));
          });
        }
        /* i due gesti: sottrarre, dividere */
        const g1 = vis(t, 16, 21.4, 0.5, 0.5), g2 = vis(t, 21.8, 26.6, 0.5, 0.5);
        o += on(g1, tx(320, 112, '*S*_n − *n*   (si sottrae la media)', { size: 24, op: g1 })) + on(g2, tx(320, 112, '(*S*_n − *n*) / √*n*   (si divide per lo scarto)', { size: 24, op: g2 }));
      }

      /* la campana N(0, 1), da quando la scala è fissa */
      const gold = p(t, 25.6, 27);
      if (gold > 0.004) o += path(tlCurve((z) => npdf(z)), { stroke: C.hi, sw: 3.4, da: '8 6', lj: 'round', op: gold });
      if (gold > 0.004) {
        o += on(gold, tx(TLZX(-1.5), 250, 'N(0, 1)', { size: 20, ta: 'end', fill: C.hi, stroke: C.paper, sw: 4, lj: 'round', paint_order: 'stroke', op: gold }));
      }

      /* capitolo 3: Z_n per n = 1, 2, 5, 10, 30, 100 */
      const c3 = p(t, 28.4, 29.2) * (1 - p(t, 51, 51.8));
      if (c3 > 0.004) {
        let k = 0;
        TLS.forEach(([ts], i) => { if (t >= ts) k = i; });
        const nC = TLS[k][1], nP = k ? TLS[k - 1][1] : 0, e = k ? p(t, TLS[k][0], TLS[k][0] + 0.9, E.io) : p(t, TLS[0][0], TLS[0][0] + 0.8);
        let a = '';
        for (let i = 0; i < k; i++) a += path(tlCurve((z) => tlZ(TLS[i][1], z)), { stroke: C.soft, sw: 1.4, da: '4 4', so: 0.7 });
        const yv = (z) => (k ? lerp(tlZ(nP, z), tlZ(nC, z), e) : e * tlZ(nC, z)), dC = tlCurve(yv);
        let left = '';
        for (let i = 0; i <= 160; i++) {
          const z = -3.2 + (8 * i) / 160;
          if (z > 0) break;
          left += (i ? 'L' : 'M') + f(TLZX(z)) + ' ' + f(TLZY(yv(z)));
        }
        a += path(left + `L${f(TLZX(0))} ${TLZY(yv(0))}L${f(TLZX(0))} 300L${f(TLZX(-3.2))} 300Z`, { fill: C.B, fo: 0.3, stroke: 'none' });
        a += ln(TLZX(0), 300, TLZX(0), 150, { stroke: C.ink, sw: 1.4, da: '4 4', so: 0.7 }) + ln(TLZX(1), 300, TLZX(1), 150, { stroke: C.ink, sw: 1.4, da: '4 4', so: 0.7 });
        a += path(dC, { stroke: C.B, sw: 3.4, lj: 'round' });
        for (let z = -3; z <= 4; z++) a += lb(TLZX(z), 322, z < 0 ? '−' + -z : z);
        const nn = e > 0.5 ? nC : nP || nC, p0 = tlCdf(nn, nn), p1 = tlCdf(nn, nn + Math.sqrt(nn));
        a += tx(80, 112, '*n* = ' + nn, { size: 32, ta: 'start' });
        a += tx(596, 104, '*P*(*Z*_n ≤ 0) = ' + fm(p0, 4), { size: 22, ta: 'end', fill: C.B }) + tx(596, 128, 'normale: Φ(0) = 0,5000', { size: 19, ta: 'end', fill: C.soft });
        a += tx(596, 160, '*P*(*Z*_n ≤ 1) = ' + fm(p1, 4), { size: 22, ta: 'end' }) + tx(596, 184, 'normale: Φ(1) = 0,8413', { size: 19, ta: 'end', fill: C.soft });
        o += g({ op: c3 }, a);
      }

      /* conclusione: l'enunciato */
      const fin = p(t, 52.2, 53);
      if (fin > 0.004) {
        o += tx(214, 140, '*Z*_n =', { size: 30, ta: 'end', op: fin }) + fr(284, 130, '*S*_n − *n**μ*', 'σ√*n*', { size: 28, op: fin }) + tx(352, 140, '→^d  N(0, 1)', { size: 30, ta: 'start', op: fin });
        const q = p(t, 54.6, 55.4);
        o += on(q, pills(343, [{ s: 'a somigliare a una campana è la somma, non i dati', col: C.hi, op: q }]));
      }
      return o;
    },
  });
})();
