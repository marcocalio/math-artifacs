/* =========================================================================
   pv-parte6d.js — video della Parte 6 (Statistica di base), sezioni 6.35-6.40:
   6.36-6.37 un test su una proporzione e l'A/B test fra due vetrine,
   6.39 la dualità fra test e intervalli di confidenza,
   6.40 le tre trappole (guardare i dati più volte, tanti test, significativo non è importante),
   6.35 il test t sulla media (la lavanderia).
   Si appoggia a pv.js: ogni video è un PV.add(id, {...}).
   Tutti i tempi sono in secondi; le coordinate sono nel riquadro 640 × 360.
   ========================================================================= */
(function () {
  'use strict';
  const { f, lerp, clamp, seg, E, p, rnd, C, SANS, T, rect, circ, ell, ln, path, g, draw, tx, txc, tile, check, cross, vis, on, bump, heading, subline, lb, brace, pills } = PV.h;
  const OK = 'var(--verde)', NO = 'var(--rosso)';
  const PH = 'p̂'; // p con il cappello
  const nc = (v, d = 1) => v.toFixed(d).replace('.', ',').replace('-', '−'); // numero con la virgola
  const thou = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); // 2 400
  const once = (fn) => { let v; return () => v || (v = fn()); }; // calcolo pigro per i dati delle simulazioni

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
  /* normale standard: densità e funzione di ripartizione (Abramowitz-Stegun) */
  const SQ2PI = Math.sqrt(2 * Math.PI);
  function erf(x) {
    const s = x < 0 ? -1 : 1, a = Math.abs(x), u = 1 / (1 + 0.3275911 * a);
    return s * (1 - ((((1.061405429 * u - 1.453152027) * u + 1.421413741) * u - 0.284496736) * u + 0.254829592) * u * Math.exp(-a * a));
  }
  const Phi = (z) => 0.5 * (1 + erf(z / Math.SQRT2));
  const npdf = (x, m = 0, s = 1) => Math.exp(-((x - m) ** 2) / (2 * s * s)) / (s * SQ2PI);

  /* ======================================================================
     6.36-6.37 · Un test su una proporzione (il cartellone), poi l'A/B test fra due vetrine.
     Tutti i numeri sono quelli del testo: 96 su 1 000 contro 8%; 96 su 2 400 contro 132 su 2 400.
     ====================================================================== */
  const BX0 = 60, BW = 520, BY = 152, BH = 34, BP = BW / 1000; // la barra dei 1 000 passanti
  const PAS = (() => { // indici dei 96 passanti che entrano: i 96 valori più piccoli di rnd (posti sparsi nella barra)
    const r = [];
    for (let i = 0; i < 1000; i++) r.push([rnd(7001 + 13 * i), i]);
    r.sort((a, b) => a[0] - b[0]);
    return r.slice(0, 96).map((q) => q[1]).sort((a, b) => a - b);
  })();
  const A1X = (v) => 300 + (v - 8) * 100, A1Y = (d) => 292 - d * 290; // campana di p̂ sotto H0: percento → x, densità → y
  const S1 = Math.sqrt((0.08 * 0.92) / 1000) * 100; // errore standard in punti percentuali: 0,858
  const pdf1 = (v) => npdf(v, 8, S1);
  const OBS1 = 9.6, TH5 = 8 + 1.6449 * S1, TH1 = 8 + 2.3263 * S1; // il dato (9,6%) e le soglie al 5% e all'1% (9,41% e 9,995%)
  const CAL = 'BAABABBABAABBABABBAA'; // le 20 giornate: quale vetrina (10 e 10)
  const B2Y = (v) => 288 - 30 * v; // capitolo 2: percentuale → quota (30 pixel per punto)
  const B3X = (d) => 320 + 110 * d, B3Y = (v) => 290 - v * 235; // capitolo 3: differenza (punti) → x; densità per punto → y
  const SE3 = 0.61403; // errore standard della differenza sotto H0, in punti percentuali
  const pdf3 = (d) => npdf(d, 0, SE3);
  const LX = (d) => 452 + (d - 1.2) * 100, LY = (v) => 188 - v * 600; // lente sulla coda destra della differenza
  const CI3 = (d) => 100 + (d + 0.5) * 110; // intervalli sulla retta delle differenze (da −0,5 a 3,5 punti)

  /* scena 1: la barra dei 1 000 passanti e i 96 che entrano */
  function abBar(t, op) {
    let o = '';
    const a0 = p(t, 0.4, 1.1) * op;
    o += rect(BX0, BY, BW, BH, { rx: 3, fill: C.paper, stroke: C.ink, sw: 1.8, op: a0 });
    o += tx(BX0 + BW, BY - 14, '1 000 passanti', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: a0 });
    const a1 = p(t, 0.9, 1.6) * op;
    o += on(a1, path(`M${BX0} ${BY - 4}v-8H${f(BX0 + 80 * BP)}v8`, { stroke: C.soft, sw: 2, op: a1 }) + tx(BX0, BY - 24, 'vecchio cartellone: 8%, cioè 80', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: a1 }));
    const sc = p(t, 1.6, 3.4, E.lin), c = 1000 * sc, m = p(t, 3.6, 4.4, E.io);
    const cu = (sc > 0.001 && sc < 0.999 ? 1 : 0) * op;
    o += on(cu, ln(BX0 + c * BP, BY - 6, BX0 + c * BP, BY + BH + 6, { stroke: C.ink, sw: 2, op: cu }));
    let d = '', cnt = 0;
    PAS.forEach((i, k) => {
      if (i > c) return;
      cnt++;
      const w = lerp(2.4, BP + 0.2, m), x = lerp(BX0 + (i + 0.5) * BP, BX0 + (k + 0.5) * BP, m);
      d += `M${f(x - w / 2)} ${BY}h${f(w)}v${BH}h${f(-w)}z`;
    });
    if (d) o += path(d, { fill: C.A, fo: 0.9, op });
    const cn = p(t, 1.6, 2.2) * (1 - p(t, 3.6, 4.2)) * op;
    o += on(cn, txc(320, 268, [['passanti ' + thou(c) + '    ', C.ink], ['entrano ' + cnt, C.A]], { size: 24, op: cn }));
    const a2 = p(t, 4.2, 5.0) * op;
    o += on(a2, path(`M${BX0} ${BY + BH + 4}v8H${f(BX0 + 96 * BP)}v-8`, { stroke: C.A, sw: 2.2, op: a2 }) + tx(BX0, BY + BH + 42, 'nuovo cartellone: 96 su 1 000 = 9,6%', { size: 24, fill: C.A, ta: 'start', op: a2 }));
    return o;
  }

  /* scena 2: la campana di p̂ sotto H0, l'errore standard, z e il p-value */
  function abBell(t, op) {
    let o = '';
    const ax = p(t, 6.2, 6.8) * op;
    if (ax > 0.004) {
      o += ln(20, 292, 600, 292, { stroke: C.soft, sw: 1.8, op: ax });
      [6, 7, 8, 9, 10].forEach((v) => (o += ln(A1X(v), 292, A1X(v), 298, { stroke: C.soft, sw: 1.6, op: ax }) + tx(A1X(v), 316, v + '%', { ff: SANS, size: 17, fill: v === 8 ? C.C : C.soft, op: ax })));
    }
    const bu = p(t, 6.8, 9.0, E.io);
    if (bu > 0.004) {
      o += path(areaD(pdf1, 5.2, 10.8, A1X, A1Y, 292, 100), { fill: C.C, fo: 0.14 * bu, stroke: 'none', op });
      o += path(curve(pdf1, 5.2, 10.8, A1X, A1Y, 100), { stroke: C.C, sw: 3.2, lj: 'round', op, ...draw(bu) });
      const lb1 = p(t, 8.4, 9.4) * op;
      o += on(lb1, tx(36, 168, 'campana di *' + PH + '*', { size: 22, fill: C.C, ta: 'start', op: lb1 }) + tx(36, 194, 'se *H*_0 è vera', { size: 22, fill: C.C, ta: 'start', op: lb1 }));
    }
    const se = p(t, 11.4, 12.2) * op;
    if (se > 0.004) {
      const y = A1Y(pdf1(8 + S1)), xa = A1X(8 - S1), xb = A1X(8 + S1);
      o += path(`M${f(xa)} ${f(y - 6)}v12M${f(xa)} ${f(y)}H${f(xb)}M${f(xb)} ${f(y - 6)}v12`, { stroke: C.ink, sw: 2, op: se });
      o += tx(300, y + 28, '± 0,0086', { size: 22, op: se });
    }
    const fo = vis(t, 11.4, 16.6, 0.5, 0.5) * op;
    o += on(fo, txc(320, 104, [['errore standard:  √(', C.ink], ['0,08', C.C], [' × ', C.ink], ['0,92', C.C], [' / 1 000) = 0,0086', C.ink]], { size: 22, op: fo }));
    const cd = vis(t, 9.2, 11.4, 0.4, 0.4) * op;
    o += on(cd, pills(342, [{ s: 'condizione: 80 e 920 sono almeno 10', icon: 'ok', col: OK, op: cd, u: p(t, 9.5, 10.2, E.lin) }]));
    const pp = vis(t, 13.4, 16.6, 0.5, 0.5) * op;
    o += on(pp, pills(342, [{ s: 'nell’errore standard c’è *p*_0, non *' + PH + '*: stai supponendo *H*_0', col: C.C, op: pp }]));
    const ob = p(t, 17.2, 18.0, E.back) * op;
    if (ob > 0.004) {
      const xo = A1X(OBS1);
      o += ln(xo, 176, xo, 292, { stroke: C.ink, sw: 2, op: ob }) + circ(xo, 292, 7.5, { fill: C.hi, stroke: C.ink, sw: 2, op: ob });
      o += tx(xo, 166, '9,6%', { size: 22, op: ob });
    }
    const zt = vis(t, 17.4, 21.6, 0.5, 0.5) * op;
    o += on(zt, tx(320, 104, '*z* = (0,096 − 0,08) / 0,0086 = 1,865', { size: 24, op: zt }));
    const tl = p(t, 18.4, 19.4) * op;
    if (tl > 0.004) {
      o += path(areaD(pdf1, OBS1, 10.8, A1X, A1Y, 292, 40), { fill: C.hi, fo: 0.75 * tl, stroke: 'none', op });
      o += path(curve(pdf1, OBS1, 10.8, A1X, A1Y, 40), { stroke: C.hi, sw: 3.4, lj: 'round', op: tl });
      o += tx(606, 226, 'p-value', { size: 22, ta: 'end', op: tl }) + tx(606, 252, '0,031', { size: 26, ta: 'end', op: tl });
      o += arrow(584, 260, 562, 283, tl, C.ink, op, 1.8);
    }
    const th = p(t, 19.4, 20.2) * op;
    if (th > 0.004) {
      o += ln(A1X(TH5), 292, A1X(TH5), 206, { stroke: C.soft, sw: 1.8, da: '5 4', op: th }) + tx(A1X(TH5), 198, '5%', { ff: SANS, size: 17, fill: C.soft, op: th });
      o += ln(A1X(TH1), 292, A1X(TH1), 206, { stroke: C.soft, sw: 1.8, da: '5 4', op: th }) + tx(A1X(TH1), 198, '1%', { ff: SANS, size: 17, fill: C.soft, op: th });
    }
    const d1 = p(t, 20.0, 20.8) * op, d2 = p(t, 20.8, 21.6) * op;
    o += on(Math.max(d1, d2), pills(342, [{ s: '5%: rifiuto *H*_0 (1,865 > 1,645)', col: C.hi, op: d1 }, { s: '1%: non rifiuto (1,865 < 2,326)', op: d2 }]));
    return o;
  }

  /* capitolo 2: il calendario delle vetrine, le due barre, la stima combinata */
  function abCal(t, op) {
    let o = '';
    for (let i = 0; i < 20; i++) {
      const t0 = 23.2 + 0.1 * i, e = p(t, t0, t0 + 0.5, E.back), u = p(t, t0, t0 + 0.3) * op;
      if (u < 0.004) continue;
      const col = CAL[i] === 'A' ? C.A : C.B;
      o += tile(100 + (i % 10) * 49, 112 + Math.floor(i / 10) * 48, 38, CAL[i], { op: u, sc: Math.max(0.01, e), size: 22, veil: col, vo: 0.22, ring: col, ro: 0.9 });
    }
    const c1 = p(t, 25.6, 26.4) * op, c2 = p(t, 26.6, 27.4) * op;
    o += on(c1, tx(190, 244, 'vetrina A (attuale)', { size: 22, fill: C.A, op: c1 }) + tx(190, 274, '2 400 passanti', { size: 22, op: c1 }) + tx(190, 304, '96 entrano', { size: 22, fill: C.A, op: c1 }));
    o += on(c2, tx(450, 244, 'vetrina B (nuova)', { size: 22, fill: C.B, op: c2 }) + tx(450, 274, '2 400 passanti', { size: 22, op: c2 }) + tx(450, 304, '132 entrano', { size: 22, fill: C.B, op: c2 }));
    return o;
  }
  function abBars(t, op) {
    let o = '';
    const ax = p(t, 28.6, 29.2) * op;
    o += on(ax, ln(80, 288, 480, 288, { stroke: C.soft, sw: 1.8, op: ax }));
    const m = p(t, 34.4, 36.4, E.io); // le due barre si avvicinano e si portano al livello comune
    const hA = lerp(4.0, 4.75, m), hB = lerp(5.5, 4.75, m), xA = lerp(170, 250, m), xB = lerp(330, 350, m);
    const uA = p(t, 28.8, 29.8, E.out), uB = p(t, 29.8, 30.8, E.out);
    const bar = (x, h, u, col) => {
      let r = rect(x - 50, 288 - 30 * h * u, 100, 30 * h * u, { fill: col, fo: 0.85, op });
      if (m > 0.004) r += rect(x - 50, 288 - 30 * h * u, 100, 30 * h * u, { fill: C.C, fo: 0.85 * m, op });
      return r;
    };
    if (uA > 0.004) o += bar(xA, hA, uA, C.A);
    if (uB > 0.004) o += bar(xB, hB, uB, C.B);
    const gone = 1 - p(t, 33.9, 34.4); // prima del livello comune spariscono conteggi, fasce e differenza
    const k1 = p(t, 29.4, 30.0) * gone * op, k2 = p(t, 30.4, 31.0) * gone * op;
    o += on(k1, tx(170, 258, '96', { size: 28, fill: C.paper, op: k1 }) + tx(170, 278, 'su 2 400', { ff: SANS, size: 17, fill: C.paper, op: k1 }));
    o += on(k2, tx(330, 258, '132', { size: 28, fill: C.paper, op: k2 }) + tx(330, 278, 'su 2 400', { ff: SANS, size: 17, fill: C.paper, op: k2 }));
    const e1 = p(t, 29.8, 30.4) * gone * op, e2 = p(t, 30.8, 31.4) * gone * op;
    const band = (x, h, se, e) => rect(x - 50, 288 - 30 * (h + se), 100, 60 * se, { fill: C.hi, fo: 0.55, stroke: C.ink, sw: 1.4, so: 0.7, op: e });
    o += on(e1, band(170, 4.0, 0.4, e1) + tx(170, 288 - 30 * 4.4 - 8, '4,0%', { size: 24, op: e1 }));
    o += on(e2, band(330, 5.5, 0.4654, e2) + tx(330, 288 - 30 * 5.9654 - 8, '5,5%', { size: 24, op: e2 }));
    const lg = p(t, 31.6, 32.2) * gone * op;
    o += on(lg, rect(424, 206, 22, 14, { fill: C.hi, fo: 0.55, stroke: C.ink, sw: 1.4, so: 0.7, op: lg }) + tx(454, 219, '± errore', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: lg }) + tx(454, 239, 'standard', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: lg }));
    const gp = p(t, 32.6, 33.4) * gone * op;
    if (gp > 0.004) {
      o += ln(220, B2Y(4.0), 410, B2Y(4.0), { stroke: C.ink, sw: 1.6, da: '5 4', op: gp }) + ln(380, B2Y(5.5), 410, B2Y(5.5), { stroke: C.ink, sw: 1.6, da: '5 4', op: gp });
      o += path(`M410 ${B2Y(5.5)}h6V${B2Y(4.0)}h-6`, { stroke: C.ink, sw: 2, op: gp });
      o += tx(424, (B2Y(5.5) + B2Y(4.0)) / 2 + 8, '+1,5 punti', { size: 22, ta: 'start', op: gp });
    }
    const nm = p(t, 28.8, 29.4) * (1 - p(t, 34.4, 35.0)) * op, nm2 = p(t, 36.0, 36.8) * op;
    o += on(nm, tx(xA, 312, 'vetrina A', { ff: SANS, size: 17, fill: C.A, op: nm }) + tx(xB, 312, 'vetrina B', { ff: SANS, size: 17, fill: C.B, op: nm }));
    if (m > 0.004) {
      const pa = p(t, 35.6, 36.4) * op, lev = 288 - 30 * 4.75;
      o += on(pa, ln(190, lev, 410, lev, { stroke: C.C, sw: 2.4, da: '7 5', op: pa }) + tx(300, lev - 12, '*' + PH + '* = 228 / 4 800 = 4,75%', { size: 24, fill: C.C, op: pa }));
      o += on(nm2, tx(300, 312, 'i due gruppi insieme: 4 800 passanti', { ff: SANS, size: 17, fill: C.C, op: nm2 }));
    }
    const hyp = vis(t, 30.0, 33.9, 0.5, 0.5) * op;
    o += on(hyp, pills(342, [{ s: '*H*_0: *p*_A = *p*_B   contro   *H*_1: *p*_A ≠ *p*_B', op: hyp }]));
    return o;
  }

  /* capitolo 3: la campana della differenza sotto H0, z, p-value, decisione e intervallo */
  function abDiff(t, op) {
    let o = '';
    const ax = p(t, 40.0, 40.8) * op;
    if (ax > 0.004) {
      o += ln(20, 290, 620, 290, { stroke: C.soft, sw: 1.8, op: ax });
      [-2, -1, 0, 1, 2].forEach((d) => (o += ln(B3X(d), 290, B3X(d), 296, { stroke: C.soft, sw: 1.6, op: ax }) + tx(B3X(d), 314, (d > 0 ? '+' : d < 0 ? '−' : '') + Math.abs(d), { ff: SANS, size: 17, fill: d === 0 ? C.C : C.soft, op: ax })));
    }
    const bu = p(t, 40.8, 42.8, E.io);
    if (bu > 0.004) {
      o += path(areaD(pdf3, -2.7, 2.7, B3X, B3Y, 290, 110), { fill: C.C, fo: 0.14 * bu, stroke: 'none', op });
      o += path(curve(pdf3, -2.7, 2.7, B3X, B3Y, 110), { stroke: C.C, sw: 3.2, lj: 'round', op, ...draw(bu) });
    }
    const sp = vis(t, 41.0, 45.0, 0.5, 0.5) * op;
    o += on(sp, pills(342, [{ s: 'errore standard: √(0,0475 × 0,9525 × (1/2 400 + 1/2 400)) = 0,00614', col: C.C, op: sp }]));
    const se = p(t, 42.2, 43.0) * op;
    if (se > 0.004) {
      const y = B3Y(pdf3(SE3)), xa = B3X(-SE3), xb = B3X(SE3);
      o += path(`M${f(xa)} ${f(y - 6)}v12M${f(xa)} ${f(y)}H${f(xb)}M${f(xb)} ${f(y - 6)}v12`, { stroke: C.ink, sw: 2, op: se });
      o += tx(320, y + 28, '± 0,00614', { size: 20, op: se });
    }
    const ob = p(t, 43.0, 43.8, E.back) * op, lb15 = ob * (1 - p(t, 45.4, 46.0));
    if (ob > 0.004) {
      const xo = B3X(1.5);
      o += ln(xo, 226, xo, 290, { stroke: C.ink, sw: 2, op: ob }) + circ(xo, 290, 7.5, { fill: C.hi, stroke: C.ink, sw: 2, op: ob }) + on(lb15, tx(xo, 216, '+1,5', { size: 22, op: lb15 }));
    }
    const zt = vis(t, 43.6, 51.0, 0.5, 0.5) * op;
    o += on(zt, tx(36, 112, '*z* = 0,015 / 0,00614 = 2,443', { size: 24, ta: 'start', op: zt }));
    /* le due code, e la lente che ingrandisce quella destra */
    const tl = p(t, 45.8, 46.8) * op;
    if (tl > 0.004) {
      o += path(areaD(pdf3, 1.5, 2.7, B3X, B3Y, 290, 30), { fill: C.hi, fo: 0.8 * tl, stroke: 'none', op }) + path(areaD(pdf3, -2.7, -1.5, B3X, B3Y, 290, 30), { fill: C.hi, fo: 0.8 * tl, stroke: 'none', op });
      o += path(curve(pdf3, 1.5, 2.7, B3X, B3Y, 30), { stroke: C.hi, sw: 3.4, lj: 'round', op: tl }) + path(curve(pdf3, -2.7, -1.5, B3X, B3Y, 30), { stroke: C.hi, sw: 3.4, lj: 'round', op: tl });
      o += ell(545, 284, 78, 11, { stroke: C.soft, sw: 1.6, da: '4 3', op: tl });
      o += ln(470, 276, 436, 188, { stroke: C.soft, sw: 1.4, da: '4 3', op: tl }) + ln(620, 280, 620, 188, { stroke: C.soft, sw: 1.4, da: '4 3', op: tl });
      o += rect(436, 84, 184, 104, { rx: 8, fill: C.paper, stroke: C.soft, sw: 1.6, op: tl });
      o += ln(446, 188, 610, 188, { stroke: C.soft, sw: 1.4, op: tl });
      o += path(areaD(pdf3, 1.5, 2.7, LX, LY, 188, 30), { fill: C.hi, fo: 0.8 * tl, stroke: 'none', op }) + path(curve(pdf3, 1.2, 2.7, LX, LY, 40), { stroke: C.C, sw: 2.6, lj: 'round', op: tl });
      o += ln(LX(1.5), 188, LX(1.5), 150, { stroke: C.ink, sw: 1.6, op: tl });
      o += tx(528, 106, 'coda ingrandita', { ff: SANS, size: 17, fill: C.soft, op: tl }) + tx(560, 158, '0,0073', { size: 22, op: tl });
    }
    const pv = vis(t, 46.6, 51.0, 0.5, 0.5) * op;
    o += on(pv, tx(36, 146, 'p-value = 2 × 0,0073', { size: 22, ta: 'start', op: pv }) + tx(36, 178, '= 0,0146', { size: 28, ta: 'start', op: pv }));
    const th = p(t, 47.8, 48.6) * op;
    if (th > 0.004) {
      for (const s of [-1, 1]) {
        o += ln(B3X(s * 1.2035), 290, B3X(s * 1.2035), 232, { stroke: C.soft, sw: 1.8, da: '5 4', op: th });
        o += ln(B3X(s * 1.5817), 290, B3X(s * 1.5817), 232, { stroke: C.soft, sw: 1.8, da: '5 4', op: th });
      }
      o += tx(B3X(1.2035) - 4, 238, '5%', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: th }) + tx(B3X(1.5817) + 4, 238, '1%', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: th });
      o += tx(B3X(-1.2035) + 4, 238, '5%', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: th }) + tx(B3X(-1.5817) - 4, 238, '1%', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: th });
    }
    const d1 = p(t, 49.0, 49.8) * op, d2 = p(t, 49.8, 50.6) * op;
    o += on(Math.max(d1, d2), pills(342, [{ s: 'al 5%: rifiuto *H*_0', col: C.hi, op: d1 }, { s: 'all’1%: non rifiuto', op: d2 }]));
    return o;
  }
  function abCI(t, op) {
    let o = '';
    const ax = p(t, 51.3, 51.9) * op;
    if (ax > 0.004) {
      o += ln(60, 290, 600, 290, { stroke: C.soft, sw: 1.8, op: ax });
      [0, 1, 2, 3].forEach((d) => (o += ln(CI3(d), 290, CI3(d), 296, { stroke: C.soft, sw: 1.6, op: ax }) + tx(CI3(d), 314, (d > 0 ? '+' : '') + d, { ff: SANS, size: 17, fill: d === 0 ? C.C : C.soft, op: ax })));
      o += ln(CI3(0), 118, CI3(0), 290, { stroke: C.C, sw: 2.2, da: '6 4', op: ax }) + tx(CI3(0) + 8, 126, '0: nessuna differenza', { ff: SANS, size: 17, fill: C.C, ta: 'start', op: ax });
    }
    const row = (y, lo, hi, lab, t0, txt) => {
      const u = p(t, t0, t0 + 0.9, E.out);
      if (u < 0.004) return '';
      const xa = CI3(lo), xb = CI3(hi), a = Math.min(1, u * 2) * op, b = a * p(u, 0.6, 1);
      let r = path(`M${f(xa)} ${y}H${f(lerp(xa, xb, u))}`, { stroke: C.ink, sw: 4, lc: 'round', op: a }) + path(`M${f(xa)} ${y - 9}v18M${f(xb)} ${y - 9}v18`, { stroke: C.ink, sw: 3, op: a * p(u, 0.7, 1) });
      r += circ(CI3(1.5), y, 6.5, { fill: C.hi, stroke: C.ink, sw: 1.8, op: a });
      r += tx(xb + 12, y + 7, lab, { size: 22, ta: 'start', op: b });
      return r + tx(CI3(0) + 14, y + 38, txt, { size: 20, ta: 'start', op: b });
    };
    o += row(168, 0.3, 2.7, '95%', 52.4, '[0,30; 2,70]: senza lo 0, rifiuto al 5%');
    o += row(236, -0.08, 3.08, '99%', 54.4, '[−0,08; 3,08]: con lo 0, non rifiuto all’1%');
    const fin = vis(t, 57.4, 62.4, 0.5, 0.01) * op;
    o += on(fin, pills(342, [{ s: 'il test dice se c’è una differenza, l’intervallo di quanto', col: C.hi, op: fin }]));
    return o;
  }

  PV.add('abtest', {
    sec: '6.36–6.37',
    short: 'Il test su proporzioni, l’A/B test',
    title: 'Un test su una proporzione e il confronto fra due proporzioni: l’A/B test',
    alt: 'Animazione: il cartellone del negozio, con 96 ingressi su 1 000 passanti contro l’8% storico, si valuta sulla campana di p̂ sotto H0 (errore standard 0,0086 calcolato con p0, non con p̂): z = 1,865, p-value 0,031, rifiuto al 5% ma non all’1%. Poi due vetrine A e B esposte in giorni scelti a caso: 4% contro 5,5% con fasce di errore, stima combinata 4,75%, errore standard 0,00614, z = 2,443 sulla campana, p-value bilaterale 0,0146 (rifiuto al 5%, non all’1%) e intervallo per la differenza: [0,3; 2,7] punti al 95%, che esclude lo 0, e [−0,08; 3,08] al 99%, che lo include.',
    dur: 62,
    poster: 50.2,
    chap: [[0, 'Un test su una proporzione'], [22.4, 'Due vetrine, A contro B'], [39.4, 'z, p-value e intervallo']],
    caps: [
      [0, 'Con il vecchio cartellone entra l’8% dei passanti; con il nuovo, 96 su 1 000: il 9,6%.'],
      [5.6, 'Sotto *H*_0, *' + PH + '* oscilla attorno a 0,08. Con 80 e 920 attesi (almeno 10) la campana normale va bene.'],
      [11.4, 'Errore standard 0,0086: nella formula c’è *p*_0, non *' + PH + '*, perché nel test supponi che *H*_0 sia vera.'],
      [16.8, '*z* = 1,865 e p-value 0,031: rifiuto al 5% (soglia 1,645), ma non all’1% (soglia 2,326).'],
      [22.4, 'Due vetrine, A (attuale) e B (nuova), esposte in giorni scelti a caso, con passanti diversi.'],
      [28, 'A: 96 su 2 400 (4%). B: 132 su 2 400 (5,5%), ciascuno con la sua fascia d’errore. Differenza: 1,5 punti.'],
      [34.2, 'Sotto *H*_0 le vetrine hanno lo stesso *p*: lo stimo con i gruppi insieme, 228/4 800 = 4,75%.'],
      [39.4, 'L’errore standard della differenza è 0,00614: quella osservata, 0,015, vale *z* = 2,443.'],
      [45.4, 'Il p-value bilaterale è 0,0146: rifiuto al 5% (0,0146 < 0,05), ma non all’1% (0,0146 > 0,01).'],
      [51.4, 'L’intervallo al 95% è [0,3; 2,7] punti: senza lo 0, come il test. Al 99% contiene lo 0.'],
      [57.4, 'Il test dice se c’è una differenza, l’intervallo di quanto.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 22.2, 'Un test su una proporzione') + subline(t, 0.8, 5.8, 'il cartellone del negozio') + subline(t, 6.4, 21.9, '*H*_0: *p* = 0,08 contro *H*_1: *p* > 0,08');
      o += heading(t, 22.8, 39.2, 'Due vetrine: l’A/B test') + subline(t, 23.4, 39.0, 'due versioni assegnate a caso a due gruppi');
      o += heading(t, 39.8, 62.4, 'La statistica, il p-value, l’intervallo') + subline(t, 40.4, 51.2, 'la differenza fra le due frazioni (B − A), in punti percentuali') + subline(t, 51.3, 62.4, 'intervallo di confidenza per la differenza');
      const c1a = 1 - p(t, 5.9, 6.4), c1b = p(t, 6.0, 6.4) * (1 - p(t, 21.8, 22.4));
      o += on(c1a, abBar(t, c1a)) + on(c1b, abBell(t, c1b));
      const c2 = vis(t, 22.8, 39.2, 0.5, 0.5), cal = c2 * (1 - p(t, 27.8, 28.4)), bars = c2 * p(t, 28.2, 28.6);
      o += on(cal, abCal(t, cal)) + on(bars, abBars(t, bars));
      const c3 = vis(t, 39.8, 51.3, 0.5, 0.5), ci = p(t, 51.0, 51.5);
      o += on(c3, abDiff(t, c3)) + on(ci, abCI(t, ci));
      return o;
    },
  });

  /* ======================================================================
     6.39 · La dualità: il test bilaterale rifiuta μ0 se e solo se μ0 è fuori dall'intervallo.
     Il tempo di servizio di 6.21: media 212 s su 25 clienti, σ = 20 s, errore standard 4 s, intervallo [204,16; 219,84].
     L'altezza della barra in μ0 è |z| = |M − μ0|/(σ/√n): la soglia 1,96 la taglia dove l'intervallo finisce.
     ====================================================================== */
  const DM = 212, DSE = 4, DTH = 1.96, DLO = DM - DTH * DSE, DHI = DM + DTH * DSE; // 204,16 e 219,84
  const DX = (m) => 56 + (m - 200) * 22, DY = (z) => 292 - 48 * z; // μ0 (s) → x; |z| → y
  const dzf = (m) => Math.abs(DM - m) / DSE;
  const dm2 = (v) => nc(v, 2);
  /* il cursore: scorre da 200 a 224, torna indietro e poi attraversa piano il confine di sinistra */
  function duCur(t) {
    if (t < 17.2) return 200;
    if (t < 25.2) return 200 + 24 * p(t, 17.2, 25.2, E.lin);
    if (t < 33.0) return 224;
    if (t < 33.9) return lerp(224, 203.4, p(t, 33.0, 33.9, E.io));
    return lerp(203.4, 205.0, p(t, 34.1, 38.3, E.lin));
  }
  /* un riquadro con titolo, verdetto e riga di conti; il bordo è arancio se rifiuta, blu se non rifiuta */
  function duCard(x, w, title, verdict, line, rej, op) {
    const col = rej ? C.B : C.A;
    return rect(x, 82, w, 52, { rx: 8, fill: C.paper, stroke: col, sw: 2.2, op }) + tx(x + 12, 102, title, { ff: SANS, size: 17, fill: C.soft, ta: 'start', op }) + tx(x + w - 12, 102, verdict, { ff: SANS, size: 17, fill: col, ta: 'end', op }) + tx(x + w / 2, 126, line, { size: 21, op });
  }
  /* una riga del capitolo 3: due cose che si corrispondono (⇔) dentro un riquadro arrotondato */
  const duRow = (y, str, col, u, dash) => g({ op: u, tf: T(-36 * (1 - u), 0) }, rect(70, y - 24, 500, 48, { rx: 24, fill: C.paper, stroke: col, sw: 2.2, da: dash }) + tx(320, y + 8, str, { size: 24 }));

  function duScene(t) {
    let o = '';
    /* asse, media e dati */
    const ax = p(t, 0.3, 1.0);
    const axo = 1 - p(t, 46.0, 46.8); // l'asse esce quando arrivano le corrispondenze
    o += ln(30, 292, 610, 292, { stroke: C.soft, sw: 1.8, op: ax * axo });
    const tick = (m, s, col, op) => ln(DX(m), 292, DX(m), 298, { stroke: C.soft, sw: 1.6, op }) + tx(DX(m), 316, s, { ff: SANS, size: 17, fill: col, op });
    o += g({ op: axo }, tick(212, '212', C.soft, ax) + tick(200, '200', C.soft, ax * p(t, 5.8, 6.4)) + tick(215, '215', C.soft, ax * p(t, 11.2, 11.8) * (1 - p(t, 39.5, 40.2))) + tx(610, 316, '*μ*_0 (s)', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: ax }));
    const mk = p(t, 0.9, 1.6, E.back);
    o += circ(DX(DM), 292, 9 * Math.max(0.01, mk), { fill: C.hi, stroke: C.ink, sw: 2, op: Math.min(1, mk) * axo });
    const dr = vis(t, 1.0, 5.4, 0.5, 0.5);
    o += on(dr, tx(320, 104, '25 clienti:  *M* = 212 s,  *σ* = 20 s,  errore standard 20/√25 = 4 s', { size: 21, op: dr }));
    const sb = p(t, 3.2, 4.0) * (1 - p(t, 5.2, 5.8));
    o += on(sb, path(`M${DX(DM)} 266v-8M${DX(DM)} 262H${DX(DM + DSE)}M${DX(DM + DSE)} 266v-8`, { stroke: C.ink, sw: 2, op: sb }) + tx(DX(DM + 2), 248, '1 errore standard = 4 s', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: sb }));

    /* soglia 1,96: dal capitolo 1 fino alla fine del capitolo 2 */
    const th = p(t, 8.0, 8.8) * (1 - p(t, 38.9, 39.5));
    o += on(th, ln(34, DY(DTH), 606, DY(DTH), { stroke: C.soft, sw: 1.8, da: '6 5', op: th }) + tx(320, DY(DTH) + 20, 'soglia 1,96', { ff: SANS, size: 17, fill: C.soft, op: th }));

    /* capitolo 1: due ipotesi a una a una */
    const c1 = 1 - p(t, 16.4, 17.0);
    if (c1 > 0.004) {
      const pa = p(t, 5.8, 6.5, E.back), br = p(t, 6.4, 7.6, E.io);
      o += circ(DX(200), 292, 8 * Math.max(0.01, pa), { fill: C.B, stroke: C.ink, sw: 2, op: Math.min(1, pa) * c1 });
      if (br > 0.004) {
        o += path(`M${DX(200)} 262H${f(lerp(DX(200), DX(DM), br))}`, { stroke: C.ink, sw: 2, op: c1 });
        for (let k = 0; k <= 3; k++) if (br > k / 3 - 0.01) o += ln(DX(200) + 88 * k, 256, DX(200) + 88 * k, 268, { stroke: C.ink, sw: 2, op: c1 });
        o += tx(DX(200) + 132, 246, '12 s = 3 errori standard', { ff: SANS, size: 17, fill: C.ink, op: c1 * p(br, 0.6, 1) });
      }
      const ub = p(t, 8.4, 9.6, E.out);
      o += on(ub, rect(DX(200) - 7, DY(3) + 144 * (1 - ub), 14, 144 * ub, { fill: C.B, fo: 0.85, op: c1 }) + tx(DX(200) + 14, DY(3) + 4, '3,00', { size: 24, fill: C.B, ta: 'start', op: c1 * p(ub, 0.8, 1) }));
      const v1 = vis(t, 9.4, 10.9, 0.4, 0.4) * c1;
      o += on(v1, pills(342, [{ s: '*μ*_0 = 200:   |*z*| = 3,00 > 1,96   →   rifiuto', col: C.B, op: v1 }]));
      const pb = p(t, 11.2, 11.9, E.back), br2 = p(t, 11.8, 12.6, E.io);
      o += circ(DX(215), 292, 8 * Math.max(0.01, pb), { fill: C.A, stroke: C.ink, sw: 2, op: Math.min(1, pb) * c1 });
      if (br2 > 0.004) {
        o += path(`M${DX(DM)} 262H${f(lerp(DX(DM), DX(215), br2))}`, { stroke: C.ink, sw: 2, op: c1 });
        o += ln(DX(DM), 256, DX(DM), 268, { stroke: C.ink, sw: 2, op: c1 }) + ln(DX(215), 256, DX(215), 268, { stroke: C.ink, sw: 2, op: c1 * p(br2, 0.9, 1) });
        o += tx(DX(215) + 12, 228, '3 s = 0,75 errori standard', { ff: SANS, size: 17, fill: C.ink, ta: 'start', op: c1 * p(br2, 0.6, 1) });
      }
      const ub2 = p(t, 13.2, 14.2, E.out);
      o += on(ub2, rect(DX(215) - 7, DY(0.75) + 36 * (1 - ub2), 14, 36 * ub2, { fill: C.A, fo: 0.85, op: c1 }) + tx(DX(215) + 14, DY(0.75) + 4, '0,75', { size: 24, fill: C.A, ta: 'start', op: c1 * p(ub2, 0.8, 1) }));
      const v2 = vis(t, 14.0, 16.4, 0.4, 0.4) * c1;
      o += on(v2, pills(342, [{ s: '*μ*_0 = 215:   |*z*| = 0,75 < 1,96   →   non rifiuto', col: C.A, op: v2 }]));
    }

    /* capitolo 2: il cursore, la V di |z|, le due letture e la fascia dell'intervallo */
    const c2 = vis(t, 16.8, 39.5, 0.5, 0.6);
    if (c2 > 0.004) {
      const mc = duCur(t), z = dzf(mc), rej = z > DTH, col = rej ? C.B : C.A, prog = p(t, 17.2, 25.2, E.lin), mp = 200 + 24 * prog;
      const piece = (m1, z1, m2, z2, cc) => {
        if (mp <= m1) return '';
        const me = Math.min(m2, mp), ze = lerp(z1, z2, (me - m1) / (m2 - m1));
        return path(`M${f(DX(m1))} ${f(DY(z1))}L${f(DX(me))} ${f(DY(ze))}`, { stroke: cc, sw: 3.6, lc: 'round', op: c2 });
      };
      o += piece(200, 3, DLO, DTH, C.B) + piece(DLO, DTH, DM, 0, C.A) + piece(DM, 0, DHI, DTH, C.A) + piece(DHI, DTH, 224, 3, C.B);
      o += rect(DX(mc) - 7, DY(z), 14, 48 * z, { fill: col, fo: 0.85, op: c2 }) + circ(DX(mc), 292, 8, { fill: col, stroke: C.ink, sw: 2, op: c2 });
      const cs = p(t, 17.6, 18.4) * c2;
      o += on(cs, duCard(20, 300, 'test', rej ? 'rifiuto' : 'non rifiuto', '|*z*| = ' + dm2(z) + (rej ? ' > ' : ' < ') + '1,96', rej, cs) + duCard(324, 296, 'intervallo', rej ? 'rifiuto' : 'non rifiuto', nc(mc, 2) + (rej ? ' ∉ ' : ' ∈ ') + '[204,16; 219,84]', rej, cs));
      const bd = p(t, 26.0, 27.4);
      if (bd > 0.004) {
        o += ln(DX(DLO), DY(DTH), DX(DLO), 292, { stroke: C.A, sw: 1.8, da: '5 4', op: bd * c2 }) + ln(DX(DHI), DY(DTH), DX(DHI), 292, { stroke: C.A, sw: 1.8, da: '5 4', op: bd * c2 });
        const tt = p(t, 27.6, 28.4) * (1 - p(t, 32.6, 33.2)) * c2;
        o += on(tt, tx(DX(DM), DY(DTH) - 16, 'intervallo di confidenza', { size: 20, fill: C.A, op: tt }));
      }
      const fz = vis(t, 17.6, 25.4, 0.5, 0.5) * c2;
      o += on(fz, pills(342, [{ s: 'altezza della barra:  |*z*| = |*M* − *μ*_0| / (*σ*/√*n*)', op: fz }]));
      const eq = vis(t, 34.4, 39.3, 0.6, 0.5) * c2;
      o += on(eq, pills(342, [{ s: '|*M* − *μ*_0| / (*σ*/√*n*) > 1,96   ⇔   *μ*_0 fuori da *M* ± 1,96 *σ*/√*n*', col: C.hi, op: eq }]));
    }
    /* la fascia dell'intervallo sull'asse: nasce nel capitolo 2 e resta nel capitolo 3 */
    const bd2 = p(t, 26.0, 27.4) * axo;
    if (bd2 > 0.004) {
      o += path(`M${f(lerp(DX(DM), DX(DLO), p(t, 26.0, 27.4)))} 292H${f(lerp(DX(DM), DX(DHI), p(t, 26.0, 27.4)))}`, { stroke: C.A, sw: 9, lc: 'butt', so: 0.55, op: axo });
      const lbo = p(t, 26.8, 27.6) * axo;
      o += on(lbo, tx(DX(DLO), 316, '204,16', { ff: SANS, size: 17, fill: C.A, op: lbo }) + tx(DX(DHI), 316, '219,84', { ff: SANS, size: 17, fill: C.A, op: lbo }));
    }

    /* capitolo 3: che cosa dice in più l'intervallo, e dove vale la stessa dualità */
    const c3 = vis(t, 40.0, 46.4, 0.5, 0.6);
    if (c3 > 0.004) {
      const pc = p(t, 40.2, 40.9, E.back);
      o += circ(DX(200), 292, 8 * Math.max(0.01, pc), { fill: C.B, stroke: C.ink, sw: 2, op: Math.min(1, pc) * c3 });
      const b1 = p(t, 41.4, 42.4, E.io), b2 = p(t, 42.6, 43.8, E.io);
      if (b1 > 0.004) o += path(`M${DX(200)} 274v-8M${DX(200)} 270H${f(lerp(DX(200), DX(DLO), b1))}`, { stroke: C.ink, sw: 2, op: c3 }) + path(`M${DX(DLO)} 274v-8`, { stroke: C.ink, sw: 2, op: c3 * p(b1, 0.9, 1) }) + tx((DX(200) + DX(DLO)) / 2, 256, '+4,2 s', { size: 20, op: c3 * p(b1, 0.6, 1) });
      if (b2 > 0.004) o += path(`M${DX(200)} 230v-8M${DX(200)} 226H${f(lerp(DX(200), DX(DHI), b2))}`, { stroke: C.ink, sw: 2, op: c3 }) + path(`M${DX(DHI)} 230v-8`, { stroke: C.ink, sw: 2, op: c3 * p(b2, 0.9, 1) }) + tx((DX(200) + DX(DHI)) / 2, 210, '+19,8 s', { size: 20, op: c3 * p(b2, 0.6, 1) });
      const s1 = p(t, 40.6, 41.4) * c3, s2 = p(t, 43.2, 44.0) * c3;
      o += on(s1, tx(320, 116, 'test: *μ*_0 = 200 è rifiutata', { size: 24, fill: C.B, op: s1 }));
      o += on(s2, tx(320, 152, 'intervallo: la media è 4,2–19,8 s sopra 200', { size: 24, fill: C.A, op: s2 }));
    }
    const r1 = p(t, 46.8, 47.8), r2 = p(t, 49.0, 50.0), r3 = p(t, 52.6, 53.6), r4 = p(t, 55.4, 56.4);
    o += on(r1, duRow(124, 'test *t*   ⇔   intervallo *t*', C.soft, r1)) + on(r2, duRow(188, 'test unilaterale   ⇔   limite unilaterale', C.soft, r2));
    o += on(r3, duRow(252, 'proporzione: test   ⇔   intervallo di Wilson', C.hi, r3)) + on(r4, duRow(316, 'test   ≈   intervallo di Wald (non del tutto)', C.soft, r4, '6 5'));
    return o;
  }

  PV.add('dualita', {
    sec: '6.39',
    short: 'La dualità test–intervallo',
    title: 'Test e intervalli di confidenza: la dualità',
    alt: 'Animazione: con il tempo di servizio di 6.21 (25 clienti, media 212 s, σ = 20 s, errore standard 4 s) si provano due ipotesi: μ0 = 200 dista 3 errori standard e il test bilaterale al 5% la rifiuta, μ0 = 215 dista 0,75 e non la rifiuta. Un cursore fa scorrere μ0 e disegna |z| = |M − μ0|/(σ/√n): la soglia 1,96 lo taglia esattamente agli estremi dell’intervallo di confidenza [204,16; 219,84], e le due letture (test e intervallo) cambiano verdetto insieme. L’intervallo dice anche di quanto: 200 è 4,2–19,8 secondi sotto la media. Lo stesso vale per il test t, per i limiti unilaterali e, per le proporzioni, per l’intervallo di Wilson.',
    dur: 58.5,
    poster: 24.4,
    chap: [[0, 'Due ipotesi, una alla volta'], [16.5, 'Tutti i valori di μ₀ insieme'], [39.5, 'Che cosa dice in più l’intervallo'], [46, 'La stessa dualità, in altri casi']],
    caps: [
      [0, 'Tempo di servizio: 25 clienti, media 212 s, *σ* = 20 s. L’errore standard è *σ*/√*n* = 20/5 = 4 s.'],
      [5.6, 'Provo *μ*_0 = 200: dista 12 s, cioè 3 errori standard. Supera 1,96, quindi il test rifiuta.'],
      [11, 'Provo *μ*_0 = 215: dista 3 s, cioè 0,75 errori standard. Resta sotto 1,96: il test non rifiuta.'],
      [16.5, 'E gli altri valori? Faccio scorrere *μ*_0 e disegno la barra |*z*| = |*M* − *μ*_0|/(*σ*/√*n*).'],
      [21.5, 'Dove la barra supera 1,96 il test rifiuta: succede fuori da 212 ± 1,96 · 4 = 212 ± 7,84.'],
      [27.4, 'I valori non rifiutati formano l’intervallo di confidenza al 95%: [204,16; 219,84].'],
      [33, 'Test e intervallo hanno lo stesso confine: |*M* − *μ*_0|/(*σ*/√*n*) > 1,96 equivale a *μ*_0 fuori da *M* ± 1,96 *σ*/√*n*.'],
      [39.5, 'Il test dice solo che 200 è escluso. L’intervallo dice anche di quanto: la media è 4–20 s sopra 200.'],
      [46, 'Vale anche per il test *t* con l’intervallo *t*, e per i test unilaterali con i limiti unilaterali.'],
      [52, 'Per le proporzioni la corrispondenza è esatta con l’intervallo di Wilson, non del tutto con quello di Wald.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 16.8, 'Due ipotesi sulla media', 'tempo di servizio: *M* = 212 s su 25 clienti') + heading(t, 17.0, 39.1, 'Tutti i valori di *μ*_0 insieme', 'il test rifiuta quando |*z*| supera 1,96') + heading(t, 39.8, 46.6, 'Che cosa dice in più l’intervallo', 'la dimensione dell’effetto') + heading(t, 46.8, 58.9, 'La stessa dualità, in altri casi', 'test e intervallo si corrispondono');
      o += duScene(t);
      return o;
    },
  });

  /* ======================================================================
     6.40 · Tre trappole: guardare i dati più volte, tanti test, significativo non è importante.
     Simulazione 1: 100 esperimenti con H0 vera, 10 controlli, soglia fissa 1,96. Con TR_SEED = 51 rifiutano
     in almeno un controllo 19 esperimenti su 100 e all'ultimo controllo 5 su 100 (i numeri nei sottotitoli:
     se si cambia il seme vanno riletti). Il «19%» del testo è 0,193 (simulazione di 2 milioni di esperimenti).
     Simulazione 2: 10 giri di 20 test con H0 vera, ciascuno rifiuta con probabilità 0,05 (7 giri su 10 hanno almeno un falso positivo).
     Esempio 3: pagine con 5,0% e 5,1% di clic (scarto 0,1 punti), n = 10^4 … 10^7 per pagina.
     ====================================================================== */
  const TR_SEED = 51, TR_NE = 100, TR_K = 10, TR_DEMO = 5; // seme, esperimenti, controlli, l'esperimento mostrato per primo
  const trGauss = (i) => { const u1 = Math.max(1e-12, rnd(2 * i + 1)), u2 = rnd(2 * i + 2); return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); };
  const trData = once(() => {
    const Z = [], first = [];
    for (let e = 0; e < TR_NE; e++) {
      let sm = 0, fc = -1;
      const z = [];
      for (let k = 1; k <= TR_K; k++) {
        sm += trGauss(TR_SEED * 100003 + e * 101 + k);
        z.push(sm / Math.sqrt(k)); // z dopo k giorni di dati, con H0 vera
        if (fc < 0 && Math.abs(z[k - 1]) > 1.96) fc = k;
      }
      Z.push(z);
      first.push(fc);
    }
    const lastOut = Z.map((z) => Math.abs(z[TR_K - 1]) > 1.96);
    return { Z, first, lastOut, anyN: first.filter((v) => v > 0).length, lastN: lastOut.filter(Boolean).length };
  });
  const T1X = (k) => 90 + (k - 1) * 56, T1Y = (z) => 190 - 29 * z; // giorno → x; z → y
  const DEMO_T = [2.0, 2.5, 3.0, 3.5, 4.0, 6.0, 8.0, 8.6, 9.2, 9.8]; // istanti in cui compare il punto del giorno k
  const TR_RT = [26.2, 28.8, 29.4, 30.0, 30.6, 31.2, 31.8, 32.4, 33.0, 33.6, 34.4]; // inizio dei 10 giri (e fine dell'ultimo)
  const trRed = (r, j) => rnd(55 * 7919 + r * 1009 + j * 31) < 0.05; // il test j del giro r rifiuta (falso positivo)
  const T3X = (d) => 330 + 260 * d; // differenza in punti percentuali → x
  const T3R = [[0.607, '10 000', '0,75'], [0.1919, '100 000', '0,31'], [0.0607, '1 milione', '0,0012'], [0.0192, '10 milioni', '1,8×10^{−24}']]; // semi-ampiezza al 95%, n, p-value

  /* capitolo 1: i controlli ripetuti */
  function trWalk(t, op) {
    let o = '';
    const D = trData();
    const ax = p(t, 0.3, 1.2) * op;
    o += rect(70, 86, 540, T1Y(1.96) - 86, { fill: NO, fo: 0.07 * ax }) + rect(70, T1Y(-1.96), 540, 296 - T1Y(-1.96), { fill: NO, fo: 0.07 * ax });
    for (let k = 1; k <= TR_K; k++) o += ln(T1X(k), 86, T1X(k), 296, { stroke: C.line, sw: 1, op: ax * 0.9 }) + tx(T1X(k), 318, k, { ff: SANS, size: 17, fill: C.soft, op: ax });
    o += tx(22, 318, 'giorno', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: ax });
    o += ln(70, T1Y(0), 610, T1Y(0), { stroke: C.soft, sw: 1.4, op: ax });
    const th = p(t, 0.8, 1.6) * op;
    o += ln(70, T1Y(1.96), 610, T1Y(1.96), { stroke: C.ink, sw: 1.8, da: '6 5', op: th * 0.75 }) + ln(70, T1Y(-1.96), 610, T1Y(-1.96), { stroke: C.ink, sw: 1.8, da: '6 5', op: th * 0.75 });
    o += tx(66, T1Y(1.96) - 6, '1,96', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: th }) + tx(66, T1Y(-1.96) + 20, '−1,96', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: th });
    const zl = { ff: SANS, size: 17, fill: NO, ta: 'start', stroke: C.paper, sw: 4, lj: 'round', paint_order: 'stroke', op: th };
    o += tx(76, 106, 'rifiuto', zl) + tx(76, 290, 'rifiuto', zl);
    o += tx(66, T1Y(0) + 6, '0', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: th });

    /* l'esperimento mostrato per primo */
    const zd = D.Z[TR_DEMO], dm = 1 - p(t, 11.0, 11.6);
    if (dm > 0.004 && t > 1.4) {
      const P = zd.map((z, i) => [T1X(i + 1), T1Y(z)]);
      for (let k = 1; k < TR_K; k++) {
        const u = p(t, DEMO_T[k] - 0.4, DEMO_T[k], E.io);
        if (u < 0.004) continue;
        const [x0, y0] = P[k - 1], [x1, y1] = P[k];
        o += path(`M${f(x0)} ${f(y0)}L${f(lerp(x0, x1, u))} ${f(lerp(y0, y1, u))}`, { stroke: k < 6 ? C.ink : C.soft, sw: k < 6 ? 3 : 2.4, da: k < 6 ? undefined : '6 5', lc: 'round', op: op * dm });
      }
      for (let k = 0; k < TR_K; k++) {
        const u = p(t, DEMO_T[k] - 0.1, DEMO_T[k] + 0.3, E.back);
        if (u < 0.004) continue;
        const hot = k === 5, rr = 5.5 * Math.max(0.01, u);
        o += circ(P[k][0], P[k][1], rr, { fill: hot ? NO : k > 5 ? C.paper : C.ink, stroke: k > 5 ? C.soft : hot ? C.ink : C.paper, sw: 1.8, op: Math.min(1, u) * op * dm });
      }
      const al = p(t, 6.1, 6.9);
      if (al > 0.004) {
        const r = 10 + 6 * bump(t, 6.1, 1.2);
        o += circ(P[5][0], P[5][1], r, { stroke: NO, sw: 3, op: al * op * dm }) + tx(P[5][0] + 20, P[5][1] - 14, '2,07: rifiuto!', { size: 20, fill: NO, ta: 'start', op: al * op * dm });
      }
      const ed = p(t, 9.8, 10.6);
      o += on(ed, tx(P[9][0] - 6, P[9][1] + 34, '1,58: dentro', { size: 20, ta: 'end', op: ed * op * dm }));
      const st = vis(t, 6.8, 8.8, 0.4, 0.4) * op * dm;
      o += on(st, pills(342, [{ s: 'mi fermo al sesto giorno: ma *H*_0 era vera', col: NO, op: st }]));
      const wt = vis(t, 9.2, 11.0, 0.4, 0.4) * op * dm;
      o += on(wt, pills(342, [{ s: 'al decimo giorno non avrei rifiutato', op: wt }]));
    }

    /* cento esperimenti con H0 vera: i giorni avanzano insieme */
    const sw = p(t, 11.6, 16.0, E.lin), dd = 1 + 9 * sw, kk = Math.floor(dd + 1e-9);
    if (t > 11.5) {
      const open = p(t, 11.6, 12.2) * op;
      let dg = '', dr = '', nr = 0;
      for (let e = 0; e < TR_NE; e++) {
        const z = D.Z[e], red = D.first[e] > 0 && D.first[e] <= kk;
        if (red) nr++;
        let d = 'M' + f(T1X(1)) + ' ' + f(T1Y(z[0]));
        for (let k = 2; k <= kk; k++) d += 'L' + f(T1X(k)) + ' ' + f(T1Y(z[k - 1]));
        if (kk < TR_K) {
          const u = dd - kk;
          d += 'L' + f(lerp(T1X(kk), T1X(kk + 1), u)) + ' ' + f(lerp(T1Y(z[kk - 1]), T1Y(z[kk]), u));
        }
        if (red) dr += d; else dg += d;
      }
      o += path(dg, { stroke: C.soft, sw: 1.3, so: 0.55, lj: 'round', op: open }) + path(dr, { stroke: NO, sw: 1.8, so: 0.85, lj: 'round', op: open });
      const nx = T1X(dd);
      if (sw < 0.999) o += ln(nx, 86, nx, 296, { stroke: C.ink, sw: 1.6, op: open * 0.5 });
      const fin = p(t, 16.0, 16.8) * op;
      if (fin > 0.004 && D.lastN) D.lastOut.forEach((b, e) => { if (b) o += circ(T1X(10), T1Y(D.Z[e][9]), 8, { stroke: C.ink, sw: 2.2, op: fin }); });
      const lv = vis(t, 11.8, 16.4, 0.4, 0.4) * op;
      o += on(lv, pills(342, [{ s: 'rifiutano almeno una volta: ' + nr + ' su 100', col: NO, op: lv }]));
      const p1 = p(t, 16.4, 17.2) * op, p2 = p(t, 17.2, 18.0) * op, pf = 1 - p(t, 19.4, 19.9);
      o += on(Math.max(p1, p2) * pf, pills(342, [{ s: 'guardando solo alla fine: 5 su 100', op: p1 * pf }, { s: 'ogni giorno: 19 su 100', col: NO, op: p2 * pf }]));
      const p3 = vis(t, 19.8, 22.2, 0.5, 0.01) * op;
      o += on(p3, pills(342, [{ s: 'fissa *n* in anticipo e guarda il risultato una volta', col: C.hi, op: p3 }]));
    }
    return o;
  }

  /* capitolo 2: venti test con H0 vera, ripetuti */
  function trTests(t, op) {
    let o = '';
    const TX = (c) => 60 + 52 * c, TY = (r) => 132 + 52 * r;
    let round = -1;
    for (let r = 0; r < 10; r++) if (t >= TR_RT[r]) round = r;
    const showRound = t < TR_RT[10] + 0.2 ? round : -1; // dopo l'ultimo giro le caselle tornano neutre
    for (let j = 0; j < 20; j++) {
      const t0 = 23.2 + 0.08 * j, u = p(t, t0, t0 + 0.5, E.back), uo = p(t, t0, t0 + 0.3) * op;
      if (uo < 0.004) continue;
      const red = showRound >= 0 && trRed(showRound, j), fl = red ? 1 + 0.12 * bump(t, TR_RT[showRound], 0.6) : 1;
      o += tile(TX(j % 5), TY(Math.floor(j / 5)), 42, red ? '!' : '', { op: uo, sc: Math.max(0.01, u) * fl, size: 26, tc: NO, veil: red ? NO : undefined, vo: 0.3, ring: red ? NO : undefined, ro: 1 });
    }
    const lab = p(t, 24.6, 25.4) * op;
    o += on(lab, tx(36, 100, '20 idee, nessuna con effetto reale', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: lab }));
    const hd = p(t, 25.8, 26.6) * op;
    o += on(hd, tx(350, 118, 'esito di ogni giro', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: hd }));
    let nAny = 0, nDone = 0;
    for (let r = 0; r < 10; r++) {
      let cnt = 0;
      for (let j = 0; j < 20; j++) if (trRed(r, j)) cnt++;
      const t0 = TR_RT[r] + 0.15, u = p(t, t0, t0 + 0.4, E.back);
      if (u < 0.004) continue;
      nDone++;
      if (cnt > 0) nAny++;
      const cx = 372 + 52 * (r % 5), cy = 152 + 48 * Math.floor(r / 5);
      o += circ(cx, cy, 17 * Math.max(0.01, u), { fill: cnt > 0 ? NO : C.paper, fo: cnt > 0 ? 0.9 : 1, stroke: cnt > 0 ? NO : C.soft, sw: 2, op: Math.min(1, u) * op }) + tx(cx, cy + 7, cnt, { size: 22, fill: cnt > 0 ? C.paper : C.soft, op: Math.min(1, u) * op });
    }
    const cn = p(t, 26.8, 27.6) * (1 - p(t, 34.4, 35.0)) * op;
    o += on(cn, tx(350, 256, 'almeno un falso positivo', { size: 20, ta: 'start', op: cn }) + tx(350, 286, 'in ' + nAny + (nDone === 1 ? ' giro su ' : ' giri su ') + nDone, { size: 26, fill: NO, ta: 'start', op: cn }));
    const pb = p(t, 34.6, 35.4) * op;
    if (pb > 0.004) {
      const w = 0.64 * 250 * p(t, 35.0, 36.4, E.io);
      o += tx(350, 244, 'probabilità di almeno uno', { size: 20, ta: 'start', op: pb }) + rect(350, 258, 250, 22, { rx: 3, fill: C.paper, stroke: C.ink, sw: 1.6, op: pb }) + rect(350, 258, w, 22, { rx: 3, fill: NO, fo: 0.85, op: pb });
      o += on(p(t, 36.0, 36.8), tx(350, 312, '64%', { size: 30, fill: NO, ta: 'start', op: p(t, 36.0, 36.8) * op }));
    }
    const f1 = vis(t, 35.2, 38.4, 0.5, 0.5) * op;
    o += on(f1, pills(342, [{ s: 'almeno un falso positivo:  1 − 0,95^{20} = 0,64', col: NO, op: f1 }]));
    const f2 = vis(t, 38.2, 40.8, 0.5, 0.01) * op;
    o += on(f2, pills(342, [{ s: 'Bonferroni: 0,05/20 = 0,0025 per test: rischio totale ≤ 0,05', col: C.hi, op: f2 }]));
    return o;
  }

  /* capitolo 3: lo stesso scarto di 0,1 punti con n sempre più grande */
  function trSize(t, op) {
    let o = '';
    const ax = p(t, 41.4, 42.2) * op;
    o += ln(130, 288, 530, 288, { stroke: C.soft, sw: 1.8, op: ax });
    [-0.5, 0, 0.5].forEach((d) => (o += ln(T3X(d), 288, T3X(d), 294, { stroke: C.soft, sw: 1.6, op: ax }) + tx(T3X(d), 312, (d > 0 ? '+' : d < 0 ? '−' : '') + nc(Math.abs(d), d === 0 ? 0 : 1), { ff: SANS, size: 17, fill: d === 0 ? C.C : C.soft, op: ax })));
    o += tx(540, 312, 'punti', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: ax });
    o += ln(T3X(0), 104, T3X(0), 288, { stroke: C.C, sw: 2.2, da: '6 4', op: ax }) + tx(T3X(0) - 8, 98, 'nessuna differenza', { ff: SANS, size: 17, fill: C.C, ta: 'end', op: ax });
    o += ln(T3X(0.1), 104, T3X(0.1), 288, { stroke: C.hi, sw: 2.2, da: '2 4', lc: 'round', op: ax }) + tx(T3X(0.1) + 8, 98, 'scarto: +0,1', { ff: SANS, size: 17, fill: C.ink, ta: 'start', op: ax });
    o += tx(30, 98, 'visite per pagina', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: ax }) + tx(612, 98, 'p-value', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: ax });
    const T0 = [42.0, 44.4, 46.8, 49.2];
    T3R.forEach(([hw, nl, pv], i) => {
      const y = 132 + 44 * i, u = p(t, T0[i], T0[i] + 1.0, E.out), a = Math.min(1, u * 2) * op;
      if (u < 0.004) return;
      const xa = T3X(0.1 - hw), xb = T3X(0.1 + hw), sig = i >= 2;
      o += tx(30, y + 7, nl, { size: 22, ta: 'start', op: a });
      o += path(`M${f(xa)} ${y}H${f(xb)}`, { stroke: C.ink, sw: 4, lc: 'round', op: a, ...draw(u) }) + path(`M${f(xa)} ${y - 9}v18M${f(xb)} ${y - 9}v18`, { stroke: C.ink, sw: 3, op: a * p(u, 0.8, 1) });
      o += circ(T3X(0.1), y, 6.5, { fill: C.hi, stroke: C.ink, sw: 1.8, op: a });
      o += tx(612, y + 7, 'p = ' + pv, { size: 22, ta: 'end', fill: sig ? C.B : C.soft, op: a * p(u, 0.5, 1) });
    });
    const dl = p(t, 50.4, 51.2) * op;
    o += on(dl, tx(T3X(0.1) + 16, 247, '[0,08; 0,12]', { size: 20, fill: C.ink, ta: 'start', stroke: C.paper, sw: 5, lj: 'round', paint_order: 'stroke', op: dl }));
    const fin = vis(t, 51.6, 58.4, 0.5, 0.01) * op;
    o += on(fin, pills(342, [{ s: 'lo scarto resta 0,1 punti: un clic in più ogni 1 000 visite', col: C.hi, op: fin }]));
    return o;
  }

  PV.add('trappole', {
    sec: '6.40',
    short: 'Le tre trappole dei test',
    title: 'Tre trappole: guardare i dati più volte, tanti test, significativo non vuol dire importante',
    alt: 'Animazione: tre trappole nell’uso dei test. Primo, guardare i dati più volte: cento esperimenti con H0 vera e dieci controlli con soglia fissa 1,96, in 19 su 100 il test rifiuta almeno una volta (contro 5 su 100 se si guarda solo alla fine), e si rimedia fissando n in anticipo. Secondo, tanti test: venti test con H0 vera, ripetuti più volte, danno quasi sempre un falso positivo, con probabilità 1 − 0,95^20 = 0,64; Bonferroni usa il livello 0,05/20. Terzo, significativo non vuol dire importante: con lo stesso scarto di 0,1 punti e n da 10 000 a 10 milioni l’intervallo si stringe e il p-value scende da 0,75 a 10^−24, ma l’effetto resta piccolo.',
    dur: 58,
    poster: 17.8,
    chap: [[0, 'Guardare i dati più volte'], [22.4, 'Tanti test'], [41, 'Significativo non è importante']],
    caps: [
      [0, 'Controllo il test ogni giorno: *z* si ricalcola con i dati nuovi e, con *H*_0 vera, oscilla.'],
      [5.6, 'Al sesto giorno *z* supera 1,96: mi fermo e rifiuto, ma *H*_0 era vera. Al decimo *z* sarebbe già rientrato.'],
      [11.6, 'Ripeto 100 esperimenti con *H*_0 vera: 19 rifiutano in qualche controllo, solo 5 se guardo alla fine.'],
      [17.4, 'Il livello reale sale dal 5% al 19%: fissa *n* in anticipo e guarda il risultato una volta.'],
      [22.8, 'Venti idee di vetrina, nessuna con un effetto reale: ogni test sbaglia con probabilità 0,05.'],
      [28.6, 'Ripeto l’esperimento: a ogni giro qualche idea risulta «significativa» per caso, quasi sempre una.'],
      [34.4, 'Almeno un falso positivo: 1 − 0,95^{20} = 0,64. Con Bonferroni, livello 0,05/20 per test, il rischio resta sotto 0,05.'],
      [41, 'Due pagine con 5,0% e 5,1% di clic: lo scarto è sempre 0,1 punti, comunque cresca *n*.'],
      [46.6, 'Con più dati l’intervallo si stringe e il p-value crolla: da 0,75 a 0,0012, fino a 10^{−24}.'],
      [52.6, 'Un p-value minuscolo non dice se 0,1 punti contano: serve l’intervallo.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 22.2, 'Guardare i dati più volte', 'controlli ripetuti, con la soglia fissa 1,96');
      o += heading(t, 22.8, 40.8, 'Tanti test', 'venti test, tutti con *H*_0 vera');
      o += heading(t, 41.2, 58.4, 'Significativo non vuol dire importante', 'stesso scarto, sempre più dati');
      const c1 = vis(t, 0.2, 22.4, 0.3, 0.5), c2 = vis(t, 23.0, 40.9, 0.4, 0.5), c3 = vis(t, 41.3, 58.4, 0.4, 0.01);
      o += on(c1, trWalk(t, c1)) + on(c2, trTests(t, c2)) + on(c3, trSize(t, c3));
      return o;
    },
  });

  /* ======================================================================
     6.35 · Il test t sulla media: la lavanderia (10 consegne, H0: μ = 2,0 contro H1: μ > 2,0).
     M = 2,26, S = 0,406, S/√10 = 0,1284, t = 2,02 con 9 gradi di libertà; soglie t9: 1,833 (5%), 2,821 (1%), 2,262 (bilaterale al 5%).
     ====================================================================== */
  const TT_V = [2.0, 2.6, 2.1, 2.9, 1.8, 2.4, 2.2, 2.7, 2.3, 1.6]; // le dieci consegne (giorni)
  const TT_M = 2.26, TT_S = 0.40607, TT_SE = 0.12841, TT_T = 2.0248; // media, S, S/√10, statistica t
  const ttD = (d) => 60 + (d - 1.4) * 300; // capitolo 1: giorni → x
  const ttX = (x) => 320 + 66 * x, ttY = (d) => 288 - 330 * d; // capitoli 2-3: valore di t → x; densità → y
  const ttLX = (x) => 410 + (x - 1.6) * 108, ttLY = (d) => 192 - 800 * d; // lente sulla coda destra
  const ttPdf9 = (x) => 0.38803 * Math.pow(1 + (x * x) / 9, -5); // densità t con 9 gradi di libertà
  const ttN1 = (v) => nc(v, 1);

  function ttData(t, op) {
    let o = '';
    const ax = p(t, 0.3, 1.0) * op;
    o += ln(40, 262, 610, 262, { stroke: C.soft, sw: 1.8, op: ax });
    [1.5, 2, 2.5, 3].forEach((d) => (o += ln(ttD(d), 262, ttD(d), 268, { stroke: C.soft, sw: 1.6, op: ax }) + tx(ttD(d), 286, ttN1(d), { ff: SANS, size: 17, fill: C.soft, op: ax })));
    o += tx(610, 306, 'giorni di consegna', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: ax });
    const m0 = p(t, 0.6, 1.4) * op;
    o += ln(ttD(2.0), 150, ttD(2.0), 262, { stroke: C.C, sw: 2.2, da: '6 4', op: m0 }) + tx(ttD(2.0), 140, 'dichiarato: 2,0', { ff: SANS, size: 17, fill: C.C, op: m0 });
    /* le dieci consegne cadono una dopo l'altra */
    let nd = 0;
    TT_V.forEach((v, i) => {
      const t0 = 1.2 + 0.38 * i, u = p(t, t0, t0 + 0.5, E.out);
      if (u < 0.004) return;
      nd++;
      o += circ(ttD(v), 222 - 70 * (1 - u), 8, { fill: C.A, fo: 0.9, stroke: C.ink, sw: 1.6, op: Math.min(1, u * 2) * op });
    });
    const dl = vis(t, 1.0, 5.8, 0.4, 0.5) * op;
    o += on(dl, tx(36, 104, TT_V.slice(0, nd).map(ttN1).join('  ·  '), { size: 22, ta: 'start', op: dl }) + tx(36, 76, '', { size: 17 }));
    /* la media, lo scarto S, l'errore standard e la distanza da 2,0 */
    const fm = p(t, 5.6, 6.4, E.back) * op;
    o += on(fm, path(`M${f(ttD(TT_M))} 262l-9 16h18z`, { fill: C.hi, fo: 0.95, stroke: C.ink, sw: 1.5, op: Math.min(1, fm) }));
    const r2 = vis(t, 5.6, 8.0, 0.4, 0.4) * op, r3 = vis(t, 7.8, 11.2, 0.4, 0.4) * op, r4 = vis(t, 11.0, 13.8, 0.4, 0.4) * op, r5 = vis(t, 13.6, 16.8, 0.4, 0.3) * op;
    o += on(r2, tx(320, 104, '*M* = 22,6 / 10 = 2,26 giorni', { size: 24, op: r2 }));
    o += on(r3, tx(320, 104, '*S*² = 1,484 / 9 = 0,1649,   *S* = 0,406', { size: 24, op: r3 }));
    o += on(r4, tx(320, 104, 'errore standard:  *S*/√10 = 0,406 / 3,162 = 0,1284', { size: 22, op: r4 }));
    o += on(r5, tx(320, 104, '*t* = (2,26 − 2,0) / 0,1284 = 2,02', { size: 26, op: r5 }));
    const sb = p(t, 7.8, 8.8) * op;
    if (sb > 0.004) {
      const xa = ttD(TT_M - TT_S), xb = ttD(TT_M + TT_S);
      o += rect(xa, 196, xb - xa, 52, { fill: C.A, fo: 0.1 * sb, stroke: C.A, sw: 1.6, da: '5 4', so: 0.8 * sb, op });
      o += tx(xb + 8, 214, '± *S*', { size: 20, fill: C.A, ta: 'start', op: sb });
    }
    const se = p(t, 11.2, 12.0) * op;
    if (se > 0.004) {
      o += path(`M${f(ttD(TT_M - TT_SE))} 262H${f(ttD(TT_M + TT_SE))}`, { stroke: C.hi, sw: 9, lc: 'butt', op: se }) + tx(ttD(TT_M + TT_SE) + 10, 306, '± *S*/√10', { size: 20, ta: 'start', op: se });
    }
    const br = p(t, 13.6, 14.8, E.io);
    if (br > 0.004) {
      const x0 = ttD(2.0), x1 = ttD(TT_M);
      o += path(`M${f(x1)} 172H${f(lerp(x1, x0, br))}`, { stroke: C.ink, sw: 2, op });
      o += ln(x1, 166, x1, 178, { stroke: C.ink, sw: 2, op }) + ln(lerp(x1, x0, br), 166, lerp(x1, x0, br), 178, { stroke: C.ink, sw: 2, op: op * p(br, 0.9, 1) });
      for (let k = 1; k <= 2; k++) o += ln(x1 - TT_SE * 300 * k, 168, x1 - TT_SE * 300 * k, 176, { stroke: C.soft, sw: 1.6, op: op * p(br, 0.5, 1) });
      o += tx(x1 + 14, 178, '2,02 errori standard', { size: 20, ta: 'start', op: op * p(br, 0.6, 1) });
    }
    return o;
  }

  /* la t con 9 gradi di libertà, i verdetti unilaterale e bilaterale */
  function ttCurves(t, op) {
    let o = '';
    const ax = p(t, 17.0, 17.8) * op, c3 = p(t, 35.4, 36.2); // c3: dal capitolo 3 spariscono lente e soglie unilaterali
    o += ln(30, 288, 610, 288, { stroke: C.soft, sw: 1.8, op: ax });
    for (let v = -3; v <= 3; v++) o += ln(ttX(v), 288, ttX(v), 294, { stroke: C.soft, sw: 1.6, op: ax }) + tx(ttX(v), 312, v < 0 ? '−' + -v : v, { ff: SANS, size: 17, fill: C.soft, op: ax });
    const un = p(t, 17.4, 19.2, E.io), ut = p(t, 17.8, 19.8, E.io), unil0 = 1 - c3;
    if (ut > 0.004) o += path(areaD(ttPdf9, -4, 4, ttX, ttY, 288, 120), { fill: C.C, fo: 0.1 * ut, stroke: 'none', op });
    if (un > 0.004) o += path(curve((x) => npdf(x), -4, 4, ttX, ttY, 120), { stroke: C.soft, sw: 2.4, da: '6 5', lj: 'round', op: op * unil0, ...(un < 0.999 ? draw(un) : {}) });
    if (ut > 0.004) o += path(curve(ttPdf9, -4, 4, ttX, ttY, 120), { stroke: C.C, sw: 3.4, lj: 'round', op, ...(ut < 0.999 ? draw(ut) : {}) });
    /* legenda a sinistra */
    const lg = (y, a, sample, str, extra) => on(a, sample + str + (extra || ''));
    const l1 = p(t, 19.2, 20.0) * op * unil0, l2 = p(t, 19.6, 20.4) * op * unil0;
    o += on(l1, ln(36, 118, 64, 118, { stroke: C.C, sw: 3.4, op: l1 }) + tx(72, 124, '*t* con 9 gradi di libertà', { size: 20, ta: 'start', op: l1 }));
    o += on(l2, ln(36, 146, 64, 146, { stroke: C.soft, sw: 2.4, da: '6 5', op: l2 }) + tx(72, 152, 'normale', { size: 20, ta: 'start', fill: C.soft, op: l2 }));
    const unil = 1 - c3;
    /* lente sulle code */
    const ln1 = p(t, 20.6, 21.6) * unil * op;
    if (ln1 > 0.004) {
      o += rect(396, 84, 226, 116, { rx: 8, fill: C.paper, stroke: C.soft, sw: 1.6, op: ln1 });
      o += ln(404, 192, 612, 192, { stroke: C.soft, sw: 1.4, op: ln1 });
      const tl5 = p(t, 23.4, 24.2), tlp = p(t, 26.0, 26.8);
      if (tl5 > 0.004) o += path(areaD(ttPdf9, 1.833, 3.4, ttLX, ttLY, 192, 30), { fill: C.hi, fo: 0.7 * tl5, stroke: 'none', op: unil * op });
      if (tlp > 0.004) o += path(areaD(ttPdf9, TT_T, 3.4, ttLX, ttLY, 192, 30), { fill: C.B, fo: 0.7 * tlp, stroke: 'none', op: unil * op });
      o += path(curve((x) => npdf(x), 1.6, 3.4, ttLX, ttLY, 40), { stroke: C.soft, sw: 2.2, da: '5 4', op: ln1 }) + path(curve(ttPdf9, 1.6, 3.4, ttLX, ttLY, 40), { stroke: C.C, sw: 2.8, lj: 'round', op: ln1 });
      o += tx(612, 104, 'code ingrandite', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: ln1 });
      o += ell(ttX(2.6), 284, 64, 10, { stroke: C.soft, sw: 1.6, da: '4 3', op: ln1 }) + ln(ttX(2.6) - 62, 276, 396, 200, { stroke: C.soft, sw: 1.4, da: '4 3', op: ln1 }) + ln(ttX(2.6) + 62, 276, 622, 200, { stroke: C.soft, sw: 1.4, da: '4 3', op: ln1 });
      const pl = p(t, 32.4, 33.2) * ln1;
      o += on(pl, tx(612, 134, 'p-value', { size: 20, ta: 'end', op: pl }) + tx(612, 160, '0,037', { size: 26, ta: 'end', op: pl }));
    }
    /* capitolo 2: soglie unilaterali sul grafico principale */
    const s5 = p(t, 23.4, 24.2) * unil * op, so = p(t, 25.4, 26.2, E.back), s1 = p(t, 29.8, 30.6) * unil * op;
    if (s5 > 0.004) {
      o += path(areaD(ttPdf9, 1.833, 4, ttX, ttY, 288, 40), { fill: C.hi, fo: 0.6 * s5, stroke: 'none', op: 1 });
      o += ln(ttX(1.833), 288, ttX(1.833), 236, { stroke: C.C, sw: 2.2, op: s5 }) + ln(ttX(1.645), 288, ttX(1.645), 262, { stroke: C.soft, sw: 1.8, da: '4 3', op: s5 });
      o += ln(36, 188, 64, 188, { stroke: C.C, sw: 2.2, op: s5 }) + tx(72, 194, 'soglia 5%: 1,833', { size: 20, ta: 'start', op: s5 }) + tx(72, 214, '(normale: 1,645)', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: s5 });
    }
    if (so > 0.004 && unil > 0.004) {
      const tlp = p(t, 26.0, 26.8) * unil;
      o += on(tlp, path(areaD(ttPdf9, TT_T, 4, ttX, ttY, 288, 40), { fill: C.B, fo: 0.7 * tlp, stroke: 'none', op: op }));
      o += ln(ttX(TT_T), 288, ttX(TT_T), 236, { stroke: C.ink, sw: 2.4, op: Math.min(1, so) * unil * op }) + circ(ttX(TT_T), 288, 7.5 * Math.max(0.01, so), { fill: C.hi, stroke: C.ink, sw: 2, op: Math.min(1, so) * unil * op });
      o += ln(36, 242, 64, 242, { stroke: C.ink, sw: 2.4, op: Math.min(1, so) * unil * op }) + tx(72, 248, 'dato: *t* = 2,02', { size: 20, ta: 'start', op: Math.min(1, so) * unil * op });
    }
    if (s1 > 0.004) o += ln(ttX(2.821), 288, ttX(2.821), 236, { stroke: C.C, sw: 2.2, da: '6 4', op: s1 }) + tx(ttX(2.821) + 8, 246, '1%: 2,821', { size: 20, ta: 'start', op: s1 });
    const v5 = vis(t, 26.8, 35.2, 0.4, 0.4) * unil * op, v1 = p(t, 30.8, 31.6) * unil * op;
    o += on(Math.max(v5, v1), pills(342, [{ s: '5%: rifiuto (2,02 > 1,833)', col: C.hi, op: v5 }, { s: '1%: non rifiuto (2,02 < 2,821)', op: Math.min(v1, v5 > 0.004 ? 1 : 0) }]));

    /* capitolo 3: la stessa t con due code */
    const b3 = p(t, 35.8, 36.6) * op;
    if (b3 > 0.004) {
      const lt = p(t, 37.0, 38.0), tl = 1 - p(t, 47.8, 48.8);
      o += path(areaD(ttPdf9, TT_T, 4, ttX, ttY, 288, 40), { fill: C.B, fo: 0.7 * b3, stroke: 'none' });
      o += path(areaD(ttPdf9, -4, -TT_T, ttX, ttY, 288, 40), { fill: C.B, fo: 0.7 * lt * (0.25 + 0.75 * tl), stroke: 'none', op: op });
      o += ln(ttX(2.262), 288, ttX(2.262), 236, { stroke: C.C, sw: 2.2, op: b3 }) + ln(ttX(-2.262), 288, ttX(-2.262), 236, { stroke: C.C, sw: 2.2, op: b3 });
      o += ln(ttX(TT_T), 288, ttX(TT_T), 236, { stroke: C.ink, sw: 2.4, op: b3 }) + circ(ttX(TT_T), 288, 7.5, { fill: C.hi, stroke: C.ink, sw: 2, op: b3 });
      o += ln(36, 124, 64, 124, { stroke: C.C, sw: 2.2, op: b3 }) + tx(72, 130, 'soglia 5%: ±2,262', { size: 20, ta: 'start', op: b3 });
      o += ln(36, 152, 64, 152, { stroke: C.ink, sw: 2.4, op: b3 }) + tx(72, 158, 'dato: *t* = 2,02', { size: 20, ta: 'start', op: b3 });
      const pv = p(t, 37.8, 38.6) * (1 - p(t, 47.6, 48.2)) * op;
      o += on(pv, tx(612, 118, 'p-value', { size: 20, ta: 'end', op: pv }) + tx(612, 146, '0,037 + 0,037', { size: 24, ta: 'end', op: pv }) + tx(612, 176, '= 0,074', { size: 28, ta: 'end', op: pv }));
      const pw2 = p(t, 48.2, 49.0) * op;
      o += on(pw2, tx(612, 118, 'p-value', { size: 20, ta: 'end', op: pw2 }) + tx(612, 150, '0,074 → 0,037', { size: 26, fill: NO, ta: 'end', op: pw2 }));
      const cr = p(t, 48.0, 48.8) * op;
      o += on(cr, cross(ttX(-2.9), 262, 26, cr, { op: cr }));
    }
    const q1 = vis(t, 38.6, 41.8, 0.4, 0.4) * op;
    o += on(q1, pills(342, [{ s: 'bilaterale: non rifiuto (2,02 < 2,262)', op: q1 }]));
    const q2a = p(t, 42.0, 42.8) * (1 - p(t, 47.4, 48.0)) * op, q2b = p(t, 43.0, 43.8) * (1 - p(t, 47.4, 48.0)) * op;
    o += on(Math.max(q2a, q2b), pills(342, [{ s: '*μ* > 2,0: rifiuto (0,037)', col: C.hi, op: q2a }, { s: '*μ* ≠ 2,0: non rifiuto (0,074)', op: q2b }]));
    const q3 = vis(t, 48.4, 54.0, 0.5, 0.01) * op;
    o += on(q3, pills(342, [{ s: 'unilaterale scelto dopo aver visto i dati: livello falsato', col: NO, op: q3 }]));
    return o;
  }

  PV.add('testt', {
    sec: '6.35',
    short: 'Il test t sulla media',
    title: 'Il test t sulla media: le dieci consegne della lavanderia',
    alt: 'Animazione: una lavanderia dichiara 2,0 giorni di consegna; dieci consegne (2,0; 2,6; 2,1; 2,9; 1,8; 2,4; 2,2; 2,7; 2,3; 1,6) danno media 2,26 e S = 0,406, errore standard 0,1284 e t = 2,02. La statistica ha legge t con 9 gradi di libertà, a code più pesanti della normale (lente sulle code): con H1 unilaterale la soglia al 5% è 1,833 (la normale darebbe 1,645) e 2,02 la supera, all’1% la soglia è 2,821 e non la supera, p-value 0,037. Con H1 bilaterale la soglia è 2,262, non si rifiuta e il p-value raddoppia a 0,074: il verso di H1 si sceglie prima di vedere i dati.',
    dur: 53.6,
    poster: 28.6,
    chap: [[0, 'Dieci consegne, S e t'], [16.8, 'La legge t con 9 gradi di libertà'], [35.6, 'Il verso di H₁ si sceglie prima']],
    caps: [
      [0, 'Una lavanderia dichiara 2,0 giorni di consegna in media. Tu ne cronometri 10: ecco i tempi.'],
      [5.4, 'La media è 2,26. Non conosco *σ*, uso *S*: da 1,484/9 = 0,1649 si ricava *S* = 0,406.'],
      [10.8, 'Errore standard *S*/√10 = 0,1284: la media dista da 2,0 di *t* = 0,26/0,1284 = 2,02 errori standard.'],
      [16.8, 'Con *S* al posto di *σ* la statistica ha legge *t* con 9 gradi di libertà: code più pesanti della normale.'],
      [22.8, 'Con *H*_1: *μ* > 2,0 la soglia al 5% è 1,833 (la normale darebbe 1,645): 2,02 la supera, rifiuto.'],
      [29.4, 'All’1% la soglia è 2,821 e 2,02 non la supera: non rifiuto. Il p-value sta fra 0,01 e 0,05; esatto, 0,037.'],
      [35.6, 'Con *H*_1: *μ* ≠ 2,0 la soglia al 5% è 2,262: 2,02 non la supera. Il p-value raddoppia a 0,074.'],
      [41.6, 'Stessi dati, conclusioni opposte: il verso di *H*_1 si sceglie prima di guardare i dati.'],
      [47.6, 'Scegliere «unilaterale» dopo aver visto la media sopra 2,0 dimezza il p-value e falsa il livello.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 16.4, 'Dieci consegne della lavanderia', 'dichiara 2,0 giorni in media: secondo te è più lenta');
      o += heading(t, 17.0, 35.2, 'La legge *t* con 9 gradi di libertà', '*H*_0: *μ* = 2,0 contro *H*_1: *μ* > 2,0') + heading(t, 35.8, 54.0, 'Alternativa bilaterale', '*H*_1: *μ* ≠ 2,0, stessi dati');
      const c1 = 1 - p(t, 16.2, 16.9), c2 = vis(t, 16.9, 54.0, 0.5, 0.01);
      o += on(c1, ttData(t, c1)) + on(c2, ttCurves(t, c2));
      return o;
    },
  });
})();
