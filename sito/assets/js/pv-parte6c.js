/* =========================================================================
   pv-parte6c.js — video della Parte 6 (Statistica di base), sezioni 6.24–6.34:
   6.24–6.26 l'intervallo per una proporzione (Wald, Wilson, copertura effettiva),
   6.30–6.31 il ragionamento del test, errori di I e II specie, livello e potenza,
   6.32–6.33 il test z sulla media e il p-value,
   6.34 potenza e dimensione del campione.
   Si appoggia a pv.js: ogni video è un PV.add(id, {...}).
   Tutti i tempi sono in secondi; le coordinate sono nel riquadro 640 × 360.
   ========================================================================= */
(function () {
  'use strict';
  const { f, lerp, seg, E, p, rnd, C, SANS, T, rect, circ, ln, path, g, draw, tx, txc, check, cross, vis, on, bump, heading, pills, brace, wipe } = PV.h;
  const OK = 'var(--verde)', NO = 'var(--rosso)';

  /* numero con d decimali e la virgola (meno tipografico) */
  const nd = (v, d) => v.toFixed(d).replace('.', ',').replace('-', '−');
  /* calcolo pigro: i dati si costruiscono al primo fotogramma, non al caricamento */
  const once = (fn) => { let v; return () => v || (v = fn()); };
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

  /* ---------- numeri: normale, binomiale ---------- */
  const SQ2PI = Math.sqrt(2 * Math.PI);
  const npdf = (x, m = 0, s = 1) => Math.exp(-((x - m) ** 2) / (2 * s * s)) / (s * SQ2PI);
  function erf(x) { // Abramowitz-Stegun 7.1.26 (errore < 1,5·10^-7)
    const s = x < 0 ? -1 : 1, a = Math.abs(x), u = 1 / (1 + 0.3275911 * a);
    return s * (1 - ((((1.061405429 * u - 1.453152027) * u + 1.421413741) * u - 0.284496736) * u + 0.254829592) * u * Math.exp(-a * a));
  }
  const Phi = (z) => 0.5 * (1 + erf(z / Math.SQRT2));
  const LF = [0]; // logaritmi dei fattoriali
  for (let i = 1; i <= 1000; i++) LF[i] = LF[i - 1] + Math.log(i);
  const binP = (n, k, q) => Math.exp(LF[n] - LF[k] - LF[n - k] + k * Math.log(q) + (n - k) * Math.log(1 - q));

  /* ======================================================================
     6.24–6.26 · Wald, Wilson e la copertura effettiva
     Disegno centrale: la «fascia» dei p̂ compatibili con ogni p (|p̂ − p| ≤ z√(p(1−p)/n)).
     Wilson = i p la cui fascia contiene il p̂ osservato; Wald = stessa fascia con la larghezza calcolata in p̂.
     ====================================================================== */
  const WZ = 1.96;
  const wBand = (q, n) => WZ * Math.sqrt(Math.max(0, q * (1 - q)) / n); // semi-larghezza z·√(q(1−q)/n)
  const waldI = (ph, n) => { const h = wBand(ph, n); return [ph - h, ph + h]; };
  const wilsI = (ph, n) => {
    const z2 = WZ * WZ, d = 1 + z2 / n, c = (ph + z2 / (2 * n)) / d, h = (WZ / d) * Math.sqrt((ph * (1 - ph)) / n + z2 / (4 * n * n));
    return [c - h, c + h];
  };
  const WX = (q) => 70 + 4333.33 * q, WY = (q) => 292 - 1666.67 * q; // p → ascissa, p̂ → quota (0 … 0,12)
  const WYT = WY(0.12), WYB = 292; // bordi del riquadro del grafico
  /* la fascia per n dato, per p da 0 a pMax: bordo superiore, inferiore e area */
  function beltD(n, pMax = 0.12) {
    const U = [], L = [], m = Math.max(2, Math.ceil(pMax / 0.0025));
    for (let i = 0; i <= m; i++) {
      const q = (pMax * i) / m, h = wBand(q, n);
      U.push(f(WX(q)) + ' ' + f(WY(q + h)));
      L.push(f(WX(q)) + ' ' + f(WY(q - h)));
    }
    return { up: 'M' + U.join('L'), lo: 'M' + L.join('L'), area: 'M' + U.join('L') + 'L' + L.slice().reverse().join('L') + 'Z' };
  }
  /* il lotto: 600 lampadine in 30 × 20, 42 difettose scelte a caso (deterministico) */
  const LCOLS = 30, LPITCH = 9, LSIDE = 7.4;
  const lampCell = (i) => `M${(i % LCOLS) * LPITCH} ${Math.floor(i / LCOLS) * LPITCH}h${LSIDE}v${LSIDE}h${-LSIDE}z`;
  const LAMPS_ALL = (() => { let s = ''; for (let i = 0; i < 600; i++) s += lampCell(i); return s; })();
  const LAMPS_BAD = (() => {
    const idx = Array.from({ length: 600 }, (_, i) => i);
    idx.sort((a, b) => rnd(a * 3 + 11) - rnd(b * 3 + 11));
    return idx.slice(0, 42).sort((a, b) => a - b).map(lampCell);
  })();
  /* la campana di p̂ del capitolo 1: centro 0,07, errore standard stimato 0,01042, altezza di picco 95 px */
  const W_P0 = 0.07, W_SE = Math.sqrt((W_P0 * (1 - W_P0)) / 600), W_H0 = wBand(W_P0, 600);
  const wBell = (q) => (95 * npdf(q, W_P0, W_SE)) / npdf(W_P0, W_P0, W_SE);
  /* copertura esatta (p vero = 0,02): per ogni k, probabilità e se l'intervallo di Wald/Wilson contiene p */
  const wwCov = once(() => {
    const out = {};
    for (const n of [50, 1000]) {
      const rows = [];
      let cw = 0, cs = 0;
      for (let k = 0; k <= n; k++) {
        const ph = k / n, w = waldI(ph, n), s = wilsI(ph, n), pr = binP(n, k, 0.02);
        const wd = w[0] <= 0.02 && 0.02 <= w[1], ws = s[0] <= 0.02 && 0.02 <= s[1];
        rows.push({ k, pr, wd, ws });
        if (wd) cw += pr;
        if (ws) cs += pr;
      }
      out[n] = { rows, cw, cs };
    }
    return out;
  });
  /* una scena di copertura: due file di barre P(k), colorate quando si sa se l'intervallo contiene p */
  function covScene(t, n, kLo, kHi, t0, dt, op, extra) {
    const D = wwCov()[n], rows = D.rows.filter((r) => r.k >= kLo && r.k <= kHi);
    const pitch = 420 / rows.length, bw = pitch * 0.78, X = (k) => 100 + (k - kLo + 0.5) * pitch;
    const sc = 62 / Math.max(...rows.map((r) => r.pr));
    let s = '';
    [['wd', 'Wald', C.B, 186, D.cw], ['ws', 'Wilson', C.A, 296, D.cs]].forEach(([key, name, col, yb, cov]) => {
      s += ln(96, yb, 524, yb, { stroke: C.soft, sw: 1.6 }) + tx(24, yb - 22, name, { size: 22, fill: col, ta: 'start' });
      let lo = 1e9, hi = -1;
      rows.forEach((r, i) => {
        const u = p(t, t0 + 0.04 * i, t0 + 0.5 + 0.04 * i, E.out), h = r.pr * sc * u;
        if (h < 0.3) return;
        const c = p(t, t0 + 1.6 + dt * i, t0 + 1.9 + dt * i, E.lin), ok = r[key];
        s += rect(X(r.k) - bw / 2, yb - h, bw, h, { rx: pitch > 20 ? 3 : 1, fill: C.soft, fo: 0.3 * (1 - c), stroke: C.soft, sw: 1.4, so: 1 - c });
        if (c > 0.004) s += rect(X(r.k) - bw / 2, yb - h, bw, h, { rx: pitch > 20 ? 3 : 1, fill: ok ? OK : NO, fo: 0.6 * c, stroke: ok ? OK : NO, sw: 1.6, so: c });
        if (ok) { lo = Math.min(lo, r.k); hi = Math.max(hi, r.k); }
      });
      const tb = t0 + 1.9 + dt * rows.length + 0.2, bu = p(t, tb, tb + 0.7);
      if (bu > 0.004) s += brace(X(lo) - bw / 2, X(hi) + bw / 2, yb - 70, OK, bu, -1) + tx((X(lo) + X(hi)) / 2, yb - 82, nd(cov, 3), { size: 26, fill: OK, op: bu });
    });
    (extra || []).forEach((e) => { s += e; });
    /* i valori di k sull'asse */
    rows.forEach((r) => { if (n === 50 || r.k % 5 === 0) s += lb2(X(r.k), 318, r.k); });
    return g({ op }, s);
  }
  const lb2 = (x, y, s) => tx(x, y, s, { ff: SANS, size: 17, fill: C.soft });

  PV.add('waldwilson', {
    sec: '6.24–6.26',
    short: 'Wald e Wilson per una proporzione',
    title: 'L’intervallo per una proporzione: Wald, Wilson e la copertura effettiva',
    alt: 'Animazione: in un lotto di 600 lampadine 42 sono difettose, p̂ = 0,07; Wald sostituisce p con p̂ nell’errore standard e dà [0,0496; 0,0904]. Wilson risolve invece in p la disuguaglianza |p̂ − p| ≤ z√(p(1 − p)/n): per ogni p possibile il p̂ cade in una fascia che si allarga con p, e gli estremi sono i p la cui fascia contiene il p̂ osservato, [0,0522; 0,0933]; la fascia di Wald ha larghezza fissa. Con 200 lampadine e 7 difettose i due intervalli si separano, [0,0095; 0,0605] contro [0,0171; 0,0705]. Sommando le probabilità binomiali dei k per cui l’intervallo contiene p = 0,02, la copertura con n = 50 è 0,635 per Wald e 0,922 per Wilson; con n = 1 000 sono 0,950 e 0,947.',
    dur: 60,
    poster: 36.5,
    chap: [[0, 'Wald: sostituisco p con p̂'], [18.3, 'Wilson: risolvo in p'], [40.5, 'Wald o Wilson?']],
    caps: [
      [0, 'Un lotto di 600 lampadine ne ha 42 difettose: la proporzione stimata è *p̂* = 42/600 = 0,07.'],
      [5.5, 'L’errore standard contiene *p*, l’incognita: Wald la sostituisce con *p̂* e trova 0,01042.'],
      [11.5, 'Intervallo: 0,07 ± 1,96 × 0,01042 = [0,0496; 0,0904]. Regola: almeno 10 successi e 10 insuccessi; qui 42 e 558.'],
      [18.3, 'Wilson non sostituisce: risolve in *p* la disuguaglianza |*p̂* − *p*| ≤ *z*√(*p*(1 − *p*)/*n*).'],
      [23.8, 'Per ogni *p* possibile, il *p̂* cade in questa fascia nel 95% dei campioni; la fascia si allarga con *p*.'],
      [29.5, 'Le soluzioni, di secondo grado, sono i *p* che contengono il *p̂* osservato: [0,0522; 0,0933].'],
      [35.2, 'Wald usa una fascia di larghezza fissa: [0,0496; 0,0904]. Con tanti dati concordano.'],
      [40.5, 'Con 200 lampadine e 7 difettose, *np̂* = 7 < 10. Wald dà [0,0095; 0,0605], Wilson [0,0171; 0,0705].'],
      [46.5, 'Con *p* = 0,02 e *n* = 50 sommo le probabilità dei *k* per cui l’intervallo contiene *p*: Wald 0,635, Wilson 0,922.'],
      [53, 'Con *n* = 1 000 tutti e due sono vicini a 0,95. Con *p* piccolo e *n* modesto, meglio Wilson.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 18, 'Wald: sostituisco *p* con *p̂*', '*p̂* ± *z* √(*p̂*(1 − *p̂*)/*n*)') + heading(t, 18.7, 40, 'Wilson: risolvo in *p*', '|*p̂* − *p*| ≤ *z* √(*p*(1 − *p*)/*n*)') + heading(t, 40.8, 46.3, 'Wald o Wilson?', 'pochi successi: le differenze si vedono') + heading(t, 46.9, 60.6, 'La copertura effettiva', 'dichiarato 0,95: quanto copre davvero?');

      /* asse delle p, comune ai capitoli 1-3 */
      const axP = p(t, 5.8, 6.8) * (1 - p(t, 46.3, 46.9));
      if (axP > 0.004) {
        let a = ln(WX(0) - 8, 292, WX(0.12) + 10, 292, { stroke: C.soft, sw: 1.8 });
        [0, 0.04, 0.08, 0.12].forEach((v) => (a += ln(WX(v), 292, WX(v), 298, { stroke: C.soft, sw: 1.8 }) + lb2(WX(v), 318, v === 0 ? '0' : nd(v, 2))));
        o += g({ op: axP }, a + tx(WX(0.12) + 30, 318, '*p*', { size: 22 }));
      }

      /* capitolo 1: le 600 lampadine, poi la campana di Wald */
      const gOp = p(t, 0.3, 1.1) * (1 - p(t, 18, 18.7));
      if (gOp > 0.004) {
        const su = p(t, 4.2, 5.6, E.io), m = Math.floor(42.999 * p(t, 1.6, 4.2, E.lin));
        const gx = lerp(185, 28, su), gy = lerp(104, 92, su), gs = lerp(1, 0.5, su);
        o += g({ op: gOp, tf: T(gx, gy, gs) }, path(LAMPS_ALL, { fill: C.A, fo: 0.3 }) + (m ? path(LAMPS_BAD.slice(0, m).join(''), { fill: C.C }) : ''));
        const c1 = vis(t, 0.8, 5, 0.5, 0.5);
        o += on(c1, tx(312, 316, 'difettose: ' + m, { size: 22, fill: C.C, ta: 'end', op: c1 }) + tx(328, 316, 'funzionano: ' + (600 - m), { size: 22, fill: C.A, ta: 'start', op: c1 }));
        const l2 = p(t, 5.2, 6) * gOp;
        o += on(l2, tx(176, 118, '42 difettose', { size: 22, fill: C.C, ta: 'start', op: l2 }) + tx(176, 150, '558 funzionano', { size: 22, fill: C.A, ta: 'start', op: l2 }));
        const ck = p(t, 15.8, 16.6, E.lin) * gOp;
        o += on(ck, check(364, 112, 18, p(t, 15.8, 16.4, E.lin), { op: ck }) + check(364, 144, 18, p(t, 16.2, 16.8, E.lin), { op: ck }));
        /* l'errore standard: prima con p incognito, poi con p̂ */
        const s1 = vis(t, 6, 9, 0.5, 0.4), s2 = p(t, 9, 9.8) * (1 - p(t, 17.9, 18.6));
        o += on(s1, tx(515, 102, 'errore standard', { ff: SANS, size: 17, fill: C.soft, op: s1 }) + tx(515, 138, '√(*p*(1 − *p*)/*n*)', { size: 30, op: s1 }) + tx(515, 163, 'ma *p* è l’incognita', { ff: SANS, size: 17, fill: C.B, op: s1 * p(t, 7, 7.8) }));
        o += on(s2, tx(515, 102, 'errore standard', { ff: SANS, size: 17, fill: C.soft, op: s2 }) + txc(515, 138, [['√(', C.ink], ['*p̂*', C.C], ['(1 − ', C.ink], ['*p̂*', C.C], [')/*n*)', C.ink]], { size: 30, op: s2 }) + tx(515, 163, 'noto: viene dai dati', { ff: SANS, size: 17, fill: C.C, op: s2 }));
      }
      /* la campana di p̂ attorno a 0,07 e il 95% centrale */
      const bOp = p(t, 6.6, 7.6) * (1 - p(t, 18, 18.7));
      if (bOp > 0.004) {
        const bu = p(t, 6.8, 8.8, E.io), ar = p(t, 11.8, 13.6, E.io);
        o += path(areaD(wBell, W_P0 - W_H0 * ar, W_P0 + W_H0 * ar, WX, (v) => 292 - v, 292, 50), { fill: C.B, fo: 0.28, stroke: C.B, sw: 2.2, so: ar, op: bOp });
        o += path(curve(wBell, 0, 0.12, WX, (v) => 292 - v, 100), { stroke: C.B, sw: 3, lc: 'round', op: bOp, ...draw(bu) });
        o += ln(WX(W_P0), 292, WX(W_P0), 292 - 95 * bu, { stroke: C.C, sw: 2.2, da: '5 4', op: bOp });
        const pl = p(t, 5.2, 6);
        o += tx(WX(W_P0), 187, '*p̂* = 0,07', { size: 22, fill: C.C, op: Math.min(pl, bOp) });
        const eu = p(t, 12.8, 13.8);
        if (eu > 0.004) for (const v of [W_P0 - W_H0, W_P0 + W_H0]) o += circ(WX(v), 292, 5.5 * eu, { fill: C.B, stroke: C.paper, sw: 1.6, op: bOp });
      }
      /* i numeri di Wald, in fondo */
      const q1 = vis(t, 9, 11.6, 0.4, 0.4), q2 = vis(t, 11.8, 15.6, 0.4, 0.4), q3 = vis(t, 15.6, 18.2, 0.4, 0.4);
      o += on(q1, pills(343, [{ s: '√(0,07 × 0,93/600) = 0,01042', op: q1 }]));
      o += on(q2, pills(343, [{ s: '0,07 ± 1,96 × 0,01042 = [0,0496; 0,0904]', col: C.B, op: q2 }]));
      o += on(q3, pills(343, [{ s: 'regola: 42 ≥ 10 e 558 ≥ 10', icon: 'ok', col: OK, op: q3, u: p(t, 15.9, 16.6, E.lin) }]));

      /* capitoli 2 e 3: la fascia di p̂ per ogni p; l'asse dei p̂ e la diagonale */
      const bt = p(t, 18.6, 19.6) * (1 - p(t, 46.3, 46.9));
      if (bt > 0.004) {
        const u3 = p(t, 41, 44.4, E.io), n = Math.exp(lerp(Math.log(600), Math.log(200), u3)), ph = lerp(0.07, 0.035, u3);
        const pc = t < 28.6 ? 0.12 * p(t, 21, 28.4, E.io) : 0.12, bd = beltD(n, Math.max(pc, 0.002)), [w0, w1] = wilsI(ph, n), h0 = wBand(ph, n);
        let a = ln(WX(0), 292, WX(0), 88, { stroke: C.soft, sw: 1.8 }) + tx(90, 88, '*p̂*', { size: 22 });
        [0.04, 0.08, 0.12].forEach((v) => (a += ln(WX(0) - 6, WY(v), WX(0), WY(v), { stroke: C.soft, sw: 1.8 }) + tx(WX(0) - 10, WY(v) + 6, nd(v, 2), { ff: SANS, size: 17, fill: C.soft, ta: 'end' })));
        a += ln(WX(0), 292, WX(0.12), WY(0.12), { stroke: C.soft, sw: 1.6, da: '6 5', op: p(t, 19.2, 20.4) });
        o += g({ op: bt }, a);
        /* la fascia: cresce da sinistra mentre il valore candidato p scorre */
        const inner = path(bd.area, { fill: C.A, fo: 0.16, stroke: 'none' }) + path(bd.up, { stroke: C.A, sw: 2.6, lj: 'round' }) + path(bd.lo, { stroke: C.A, sw: 2.6, lj: 'round' });
        if (pc > 0.0005) o += `<clipPath id="cp-waldwilson-1">${rect(64, WYT, 540, WYB - WYT)}</clipPath>` + g({ 'clip-path': 'url(#cp-waldwilson-1)', op: bt }, inner);
        /* il p̂ osservato */
        const hl = p(t, 19.6, 20.6, E.out), hop = bt * hl;
        o += on(hop, ln(WX(0), WY(ph), WX(0) + (WX(0.12) + 4 - WX(0)) * hl, WY(ph), { stroke: C.C, sw: 2.4, da: '7 5', op: bt }));
        const lb1 = p(t, 20.4, 21.2) * (1 - p(t, 40.6, 41.2)) * bt, lb3 = p(t, 44.4, 45.1) * bt;
        o += on(lb1, tx(WX(0.12), WY(0.07) + 25, '*p̂* = 0,07', { size: 21, fill: C.C, ta: 'end', op: lb1 }));
        o += on(lb3, tx(WX(0.12), WY(0.035) + 25, '*p̂* = 0,035', { size: 21, fill: C.C, ta: 'end', op: lb3 }));
        /* la striscia sull'asse: rosso = p non compatibile, verde = p compatibile; il candidato che scorre */
        if (pc > 0.0005) {
          const stripe = (x0, x1, col) => (x1 > x0 ? ln(WX(x0), 292, WX(x1), 292, { stroke: col, sw: 6, op: bt, lc: 'butt' }) : '');
          o += stripe(0, Math.min(pc, w0), NO) + stripe(w0, Math.min(pc, w1), OK) + stripe(w1, pc, NO);
          if (t < 28.6) {
            const h = wBand(pc, n), inb = pc - h <= ph && ph <= pc + h, col = inb ? OK : NO;
            o += ln(WX(pc), Math.max(WYT, WY(pc + h)), WX(pc), Math.min(WYB, WY(pc - h)), { stroke: col, sw: 4, lc: 'round', op: bt }) + circ(WX(pc), WY(pc), 5.5, { fill: col, stroke: C.paper, sw: 1.6, op: bt });
          }
        }
        const fl = p(t, 23.2, 24.2) * (1 - p(t, 29.8, 30.8)) * bt;
        o += on(fl, tx(80, 112, 'fascia del 95% di *p̂*', { ff: SANS, size: 17, fill: C.A, ta: 'start', op: fl }));
        /* gli estremi di Wilson: punti sulla fascia e sull'asse */
        const wu = t < 28.6 ? 0 : p(t, 28.6, 29.6);
        if (wu > 0.004) {
          for (const v of [w0, w1]) o += ln(WX(v), WY(ph), WX(v), 292, { stroke: C.A, sw: 2, da: '4 4', op: bt * wu }) + circ(WX(v), WY(ph), 5.5 * wu, { fill: C.A, stroke: C.paper, sw: 1.6, op: bt }) + circ(WX(v), 292, 4.5 * wu, { fill: C.A, stroke: C.paper, sw: 1.4, op: bt });
        }
        /* la fascia di Wald: due rette parallele alla diagonale, larghezza fissa calcolata in p̂ */
        const wd = p(t, 34.6, 35.8) * bt;
        if (wd > 0.004) {
          const up = ln(WX(0), WY(h0), WX(0.12), WY(0.12 + h0), { stroke: C.B, sw: 2.4, da: '8 5' }), lo = ln(WX(h0), WY(0), WX(0.12), WY(0.12 - h0), { stroke: C.B, sw: 2.4, da: '8 5' });
          o += `<clipPath id="cp-waldwilson-2">${rect(64, WYT, 540, WYB - WYT)}</clipPath>` + g({ 'clip-path': 'url(#cp-waldwilson-2)', op: wd }, up + lo);
          for (const v of [ph - h0, ph + h0]) o += circ(WX(v), WY(ph), 5 * wd, { fill: C.B, stroke: C.paper, sw: 1.6, op: bt }) + circ(WX(v), 292, 4 * wd, { fill: C.B, stroke: C.paper, sw: 1.4, op: bt });
        }
        /* il capitolo 3: 200 lampadine, np̂ < 10 */
        const n3 = vis(t, 41.4, 46.3, 0.5, 0.5);
        o += on(n3, tx(80, 126, '200 lampadine, 7 difettose', { size: 21, ta: 'start', op: n3 }) + tx(80, 154, '*np̂* = 7 < 10', { size: 22, fill: NO, ta: 'start', op: n3 * p(t, 42.4, 43.2) }) + cross(226, 147, 17, p(t, 42.6, 43.3, E.lin), { op: n3 }));
        /* i numeri, in fondo */
        const e1 = vis(t, 29.8, 34.6, 0.5, 0.4), e2 = vis(t, 35.4, 40.4, 0.5, 0.4), e3 = vis(t, 44.8, 46.4, 0.5, 0.4);
        o += on(e1, pills(343, [{ s: '(1 + *z*²/*n*)*p*² − (2*p̂* + *z*²/*n*)*p* + *p̂*² ≤ 0', op: e1 }]));
        o += on(e2, pills(343, [{ s: 'Wilson [0,0522; 0,0933]', col: C.A, op: e2 }, { s: 'Wald [0,0496; 0,0904]', col: C.B, op: e2 }]));
        o += on(e3, pills(343, [{ s: 'Wilson [0,0171; 0,0705]', col: C.A, op: e3 }, { s: 'Wald [0,0095; 0,0605]', col: C.B, op: e3 }]));
      }

      /* la copertura effettiva: p vero = 0,02, prima n = 50, poi n = 1 000 */
      const cv = p(t, 46.9, 47.5);
      if (cv > 0.004) {
        const a50 = cv * (1 - p(t, 53, 53.6)), a1k = p(t, 53.6, 54.2);
        const leg = (op) => g({ op }, rect(486, 92, 13, 13, { rx: 3, fill: OK, fo: 0.6, stroke: OK, sw: 1.4 }) + tx(506, 104, 'contiene p', { ff: SANS, size: 17, ta: 'start' }) + rect(486, 116, 13, 13, { rx: 3, fill: NO, fo: 0.6, stroke: NO, sw: 1.4 }) + tx(506, 128, 'non contiene', { ff: SANS, size: 17, ta: 'start' }));
        if (a50 > 0.004) {
          const zr = p(t, 51.6, 52.4) * a50;
          const tag = on(zr, tx(123, 105, '[0, 0]', { size: 22, fill: NO, op: zr }));
          o += covScene(t, 50, 0, 8, 47.3, 0.3, a50, [tag]) + on(p(t, 48.4, 49.2) * a50, leg(p(t, 48.4, 49.2) * a50));
        }
        if (a1k > 0.004) o += covScene(t, 1000, 6, 36, 53.8, 0.05, a1k) + leg(a1k * p(t, 55, 55.6));
        const fin = p(t, 58.4, 59.2);
        o += on(fin, pills(343, [{ s: 'con *p* piccolo e *n* modesto: meglio Wilson', col: C.A, op: fin }]));
      }
      return o;
    },
  });

  /* ======================================================================
     6.30–6.31 · Il ragionamento del test e i due errori
     La vetrina: la frazione di passanti che entrano passa dal 4% al 5,5% (campione di 600 passanti).
     Sotto H0 la frazione è N(0,04; 0,008²), sotto H1 (p = 0,055) è N(0,055; 0,00931²).
     ====================================================================== */
  const TX = (q) => 50 + 9000 * (q - 0.02); // frazione (2% … 8%) → ascissa
  const TN = 600, T0 = 0.04, T1 = 0.055, TB = 290; // passanti, p sotto H0, p sotto H1, asse in basso
  const tSd = (q) => Math.sqrt((q * (1 - q)) / TN), TS0 = tSd(T0);
  const tAlpha = (c) => 1 - Phi((c - T0) / TS0), tBeta = (c, q1) => Phi((c - q1) / tSd(q1));
  const T_C5 = T0 + 1.645 * TS0, T_C1 = T0 + 2.326 * TS0, T_CL = 0.05; // soglie: livello 5%, livello 1%, e una più a sinistra
  const TK = (peak) => peak * TS0 * SQ2PI; // pixel per unità di densità, per un picco di H0 alto «peak»
  const teY = (m, sd, base, k) => (q) => base - k * npdf(q, m, sd); // quota della curva N(m, sd²)
  const teId = (v) => v;
  const teBell = (m, sd, base, k, a, b, n = 90) => curve(teY(m, sd, base, k), a, b, TX, teId, n);
  const teArea = (m, sd, base, k, a, b, n = 60) => areaD(teY(m, sd, base, k), a, b, TX, teId, base, n);
  /* i quaranta campioni con la vecchia vetrina: quantili della normale, in ordine sparso, impilati in colonne da 22 px */
  const teDots = once(() => {
    const zs = [];
    for (let i = 0; i < 40; i++) {
      const u = (i + 0.5) / 40;
      let lo = -4, hi = 4;
      for (let k = 0; k < 50; k++) { const mid = (lo + hi) / 2; if (Phi(mid) < u) lo = mid; else hi = mid; }
      zs.push((lo + hi) / 2);
    }
    const order = zs.map((_, i) => i).sort((a, b) => rnd(a * 7 + 5) - rnd(b * 7 + 5)), cnt = {};
    const dots = order.map((i) => {
      const q = T0 + TS0 * zs[i], col = Math.round((TX(q) - TX(T0)) / 22), st = cnt[col] || 0;
      cnt[col] = st + 1;
      return { q, x: TX(T0) + 22 * col, st, out: q > T_C5 };
    });
    const colN = Math.round((TX(T1) - TX(T0)) / 22);
    return { dots, nw: { x: TX(T0) + 22 * colN, st: cnt[colN] || 0 } };
  });
  const teDotY = (st) => TB - 5.5 - 11 * st;

  PV.add('testerrori', {
    sec: '6.30–6.31',
    short: 'Test d’ipotesi, errori e potenza',
    title: 'Il test d’ipotesi: ragionamento, errori di I e II specie, livello e potenza',
    alt: 'Animazione: la frazione di passanti che entrano in un negozio passa dal 4% al 5,5%. Quaranta campioni di 600 passanti con la vecchia vetrina si impilano in una campana attorno al 4%: è l’ipotesi nulla H0, «nessun effetto». La statistica test è la frazione osservata e la regione di rifiuto, fissata prima, è la coda destra oltre la soglia. Con H0 vera il 5% dei campioni cade nella regione: errore di I specie, probabilità α. Se vale invece H1 (p = 5,5%) la statistica segue una seconda campana: la sua parte a sinistra della soglia è l’errore di II specie, β = 0,42, quella a destra la potenza, 1 − β = 0,58. Spostando la soglia α e β cambiano in senso opposto; spostando il valore vero sotto H1 cambia β ma non α.',
    dur: 60,
    poster: 41,
    chap: [[0, 'Il ragionamento del test'], [22, 'Due modi di sbagliare'], [43.5, 'Livello e potenza']],
    caps: [
      [0, 'Dopo la nuova vetrina, su 600 passanti la frazione che entra passa dal 4% al 5,5%. Miglioramento vero o fluttuazione?'],
      [8, 'Come in un processo, parto da *H*_0, «nessun effetto», e la tengo finché i dati non la rendono troppo poco credibile.'],
      [15, 'La statistica test è la frazione osservata; la regione di rifiuto, fissata prima, i valori troppo lontani da *H*_0.'],
      [22, '«Molto improbabile» non è «impossibile»: con *H*_0 vera, il 5% dei campioni cade nella regione. Errore di I specie, probabilità α.'],
      [29, 'Se la vetrina funziona davvero, la statistica segue la seconda campana: non rifiutare *H*_0 è l’errore di II specie, probabilità β.'],
      [36.5, 'Le altre due decisioni sono giuste. La probabilità 1 − β di rifiutare *H*_0 quando vale *H*_1 si chiama potenza.'],
      [43.5, 'Sposto la soglia: a destra α scende e β sale, a sinistra il contrario. A *n* fissato non si azzerano entrambi.'],
      [50.5, 'Si fissa α prima (0,05 o 0,01); β dipende dai dati e da quanto il vero è lontano da *H*_0. Per questo in *H*_0 va ciò che non vuoi respingere a torto.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 21.8, 'Il ragionamento del test', 'ipotesi nulla, statistica test, regione di rifiuto') + heading(t, 22.3, 43.2, 'Due modi di sbagliare', 'errore di I specie e errore di II specie') + heading(t, 43.8, 60.6, 'Livello e potenza', 'α si fissa in anticipo, β dipende dai dati');
      const D = teDots();

      /* la soglia c e il valore vero sotto H1 cambiano nel capitolo 3 */
      const cs = t < 43.8 ? T_C5 : t < 46.6 ? lerp(T_C5, T_C1, p(t, 43.8, 46.4, E.io)) : t < 48 ? T_C1 : t < 50.4 ? lerp(T_C1, T_CL, p(t, 48, 50.2, E.io)) : lerp(T_CL, T_C5, p(t, 50.6, 52, E.io));
      const q1 = t < 52.6 ? T1 : t < 54.6 ? lerp(T1, 0.046, p(t, 52.6, 54.4, E.io)) : t < 57 ? lerp(0.046, 0.065, p(t, 54.6, 56.8, E.io)) : lerp(0.065, T1, p(t, 57.2, 58.8, E.io));
      const sd1 = tSd(q1), cx = TX(cs);

      /* asse in basso, comune a tutto il video */
      let a0 = ln(TX(0.02) - 8, TB, TX(0.08) + 10, TB, { stroke: C.soft, sw: 1.8 });
      for (let v = 2; v <= 8; v++) a0 += ln(TX(v / 100), TB, TX(v / 100), TB + 6, { stroke: C.soft, sw: 1.8 }) + lb2(TX(v / 100), 316, v + '%');
      o += g({ op: p(t, 0.3, 1.2) }, a0);

      /* capitolo 1: i quaranta campioni con la vecchia vetrina e il passante nuovo; l'asse di H0 sale nel capitolo 2 */
      const lift = p(t, 23.4, 24.8, E.io), base0 = lerp(TB, 178, lift), peak0 = lerp(54, 78, lift), k0 = TK(peak0);
      const dOp = 1 - p(t, 23.2, 24.2), nx = D.nw.x, ny = teDotY(D.nw.st);
      if (dOp > 0.004) {
        D.dots.forEach((d, i) => {
          const t0 = 1.4 + 0.13 * i, u = p(t, t0, t0 + 0.5, E.out);
          if (u <= 0) return;
          o += circ(d.x, lerp(110, teDotY(d.st), u), 5, { fill: C.A, fo: 0.8, stroke: C.A, sw: 1.2, op: Math.min(1, 4 * u) * dOp });
          const flag = d.out ? p(t, 22.2, 22.9) : 0;
          if (flag > 0.004) o += circ(d.x, teDotY(d.st), 5 + 4 * (1 - flag), { stroke: NO, sw: 2.4, so: flag, op: dOp });
        });
        const dl = vis(t, 1.6, 8.2, 0.6, 0.6) * dOp;
        o += on(dl, tx(TX(T0), 214, 'ogni pallino: un campione di 600 passanti', { ff: SANS, size: 17, fill: C.soft, op: dl }));
        const nu = p(t, 7.4, 8.2, E.out);
        if (nu > 0.004) o += circ(nx, lerp(110, ny, nu), 6.5, { fill: C.B, stroke: C.paper, sw: 1.6, op: Math.min(1, 4 * nu) * dOp });
        const fl = vis(t, 22.4, 24, 0.4, 0.5);
        o += on(fl, tx(cx + 74, 258, '2 su 40: il 5%', { size: 21, fill: NO, ta: 'start', op: fl }));
      }
      /* l'etichetta del passante nuovo: prima «nuova vetrina», poi «statistica test» */
      const nl1 = vis(t, 8, 15.2, 0.6, 0.5), nl2 = vis(t, 15, 21.8, 0.6, 0.5);
      o += on(nl1, tx(nx, 196, 'nuova vetrina: 5,5%', { size: 21, fill: C.B, op: nl1 }) + arrow(nx, 204, nx, ny - 12, p(t, 8.4, 9.2), C.B, nl1, 2));
      o += on(nl2, tx(nx, 196, 'statistica test: 5,5%', { size: 21, fill: C.B, op: nl2 }) + arrow(nx, 204, nx, ny - 12, 1, C.B, nl2, 2));

      /* la campana di H0: sulla pila di pallini, poi sale e cresce */
      const h0b = p(t, 8.4, 10, E.io);
      if (h0b > 0.004) {
        const lo = p(t, 23.6, 25);
        o += on(lo, path(teArea(T0, TS0, base0, k0, 0.02, cs, 60), { fill: C.A, fo: 0.14 * lo, stroke: 'none' }));
        o += ln(TX(0.02) - 8, base0, TX(0.08) + 10, base0, { stroke: C.soft, sw: 1.6, op: lift });
        o += path(teBell(T0, TS0, base0, k0, 0.02, 0.08, 100), { stroke: C.A, sw: 3, lc: 'round', ...draw(h0b) });
      }
      /* la regione di rifiuto: fascia, coda sotto la campana e soglia */
      const rg = p(t, 17.4, 18.6, E.out), bandOp = rg * (1 - p(t, 22.4, 23.4));
      if (rg > 0.004) {
        o += on(bandOp, rect(cx, 232, TX(0.08) + 10 - cx, TB - 232, { fill: C.A, fo: 0.08, op: bandOp }));
        o += path(teArea(T0, TS0, base0, k0, cs, 0.08, 40), { fill: C.A, fo: 0.55 * rg, stroke: 'none' });
        o += ln(cx, TB + 8, cx, lerp(TB - 66, lerp(222, 98, lift), p(t, 17.4, 18.2, E.out)), { stroke: C.ink, sw: 2.4, da: '7 5', op: rg });
        const rl = vis(t, 18.2, 22.2, 0.5, 0.5);
        o += on(rl, tx(cx + 72, 262, 'regione di rifiuto', { size: 21, fill: C.A, ta: 'start', op: rl }));
      }

      /* il testo di H0 e H1 (capitolo 1) */
      const h0t = vis(t, 8.4, 22, 0.6, 0.5), h1t = vis(t, 12.8, 22, 0.6, 0.5);
      o += on(h0t, txc(320, 108, [['*H*_0: ', C.A], ['la vetrina non cambia niente (*p* = 4%)', C.ink]], { size: 23, op: h0t }) + tx(320, 130, 'innocente fino a prova contraria', { ff: SANS, size: 17, fill: C.soft, op: h0t * p(t, 9.4, 10.4) }));
      o += on(h1t, txc(320, 160, [['*H*_1: ', C.B], ['la vetrina fa entrare più passanti (*p* > 4%)', C.ink]], { size: 23, op: h1t }));

      /* capitoli 2 e 3: due pannelli, H0 in alto e H1 in basso, con la stessa soglia */
      const pan = p(t, 24.8, 25.8);
      if (pan > 0.004) {
        o += tx(34, 112, 'se *H*_0 è vera', { size: 21, fill: C.A, ta: 'start', op: pan });
        const al = tAlpha(cs), au = p(t, 25.6, 26.6), dr = p(t, 26.4, 27.4);
        const sub = au * p(t, 26.4, 27.2) * (1 - p(t, 52.6, 53.4)), fix = p(t, 52.8, 53.6) * au;
        o += on(au, tx(cx + 84, 134, 'α = ' + nd(al, 2), { size: 24, fill: C.A, op: au }) + arrow(cx + 70, 142, cx + 22, base0 - 8, au, C.A, au, 2));
        o += on(sub, tx(cx + 84, 114, 'errore di I specie', { ff: SANS, size: 17, fill: C.A, op: sub }));
        o += on(fix, tx(cx + 84, 114, 'fissato in anticipo', { ff: SANS, size: 17, fill: C.A, op: fix }));
        o += on(dr, tx(cx - 10, 205, '← non rifiuto *H*_0', { ff: SANS, size: 17, ta: 'end', fill: C.soft, op: dr }) + tx(cx + 10, 205, 'rifiuto *H*_0 →', { ff: SANS, size: 17, ta: 'start', fill: C.soft, op: dr }));
        /* le decisioni giuste di H0: 1 − α */
        const g0 = p(t, 37.4, 38.4);
        o += on(g0, tx(TX(T0), 158, '1 − α = ' + nd(1 - al, 2), { size: 21, op: g0 }) + check(TX(T0) - 84, 152, 17, p(t, 37.8, 38.5, E.lin), { op: g0 }));
      }
      /* il pannello di H1 */
      const h1 = p(t, 29.2, 31, E.io);
      if (h1 > 0.004) {
        const f1 = teY(q1, sd1, TB, k0), bu = p(t, 32.6, 33.6), pu = p(t, 36.8, 37.8), be = tBeta(cs, q1);
        o += on(bu, path(teArea(q1, sd1, TB, k0, 0.02, cs, 60), { fill: C.B, fo: 0.55 * bu, stroke: 'none' }));
        o += on(pu, path(teArea(q1, sd1, TB, k0, cs, 0.08, 60), { fill: C.B, fo: 0.16 * pu, stroke: 'none' }));
        o += path(teBell(q1, sd1, TB, k0, 0.02, 0.08, 100), { stroke: C.B, sw: 3, lc: 'round', ...draw(h1) });
        o += tx(34, 232, 'se *H*_1 è vera: *p* = ' + nd(q1 * 100, 1) + '%', { size: 21, fill: C.B, ta: 'start', op: h1 });
        const bl = p(t, 33.2, 34.2), g1 = p(t, 37.4, 38.4);
        o += on(bl, tx(lerp(100, cx, 0.6), 284, 'β = ' + nd(be, 2), { size: 22, op: bl }));
        o += on(g1, tx(cx + 12, 284, '1 − β = ' + nd(1 - be, 2), { size: 21, ta: 'start', op: g1 }) + check(cx + 170, 278, 17, p(t, 38, 38.7, E.lin), { op: g1 }));
        const eb = p(t, 33.6, 34.4) * (1 - p(t, 44, 44.6));
        o += on(eb, tx(lerp(100, cx, 0.6), 255, 'errore di II specie', { ff: SANS, size: 17, stroke: C.paper, sw: 4, lj: 'round', paint_order: 'stroke', op: eb }));
      }
      /* la soglia attraversa i due pannelli */
      const th = p(t, 24.6, 25.4);
      if (th > 0.004) o += ln(cx, 98, cx, TB + 8, { stroke: C.ink, sw: 2.4, da: '7 5', op: th });
      /* la sintesi del capitolo 3 */
      const sy = p(t, 55.2, 56) ;
      o += on(sy, pills(343, [{ s: 'α è fissato: β cambia con il valore vero', col: C.B, op: sy }]));
      return o;
    },
  });

  /* ======================================================================
     6.32–6.33 · Il test z sulla media e il p-value
     Esempio: tempo di servizio medio storico 120 s, σ = 30 s, n = 36 (errore standard 5 s), media osservata 111 s: z = −1,8.
     ====================================================================== */
  const ZX = (z) => 320 + 80 * z, ZB = 272, ZK = 300; // z (−3,5 … 3,5) → ascissa; asse; pixel per unità di densità
  const zY = (z) => ZB - ZK * npdf(z);
  const Z_OBS = -1.8, Z95 = 1.645, Z99 = 2.326;
  const P_VAL = Phi(Z_OBS); // 0,0359
  const zBellD = curve(zY, -3.5, 3.5, ZX, teId, 100);
  /* le tre regioni di rifiuto: tre piccole campane affiancate */
  const TRC = [107, 320, 533], TRB = 238, TRK = 185, TRS = 28.75;
  const trX = (k) => (z) => TRC[k] + TRS * z, trY = (z) => TRB - TRK * npdf(z);
  const trBell = (k) => curve(trY, -3.2, 3.2, trX(k), teId, 60);
  const trTail = (k, a, b) => areaD(trY, a, b, trX(k), teId, TRB, 24);
  /* il lotto delle 1 000 idee di vetrina: 100 con effetto reale (le prime cinque colonne), 45 falsi allarmi e 80 rifiuti giusti */
  const GP = 8, GS = 6.4, GX0 = 28, GY0 = 112;
  const gCell = (i) => `M${f(GX0 + Math.floor(i / 20) * GP)} ${f(GY0 + (i % 20) * GP)}h${GS}v${GS}h${-GS}z`;
  const gRing = (i) => `M${f(GX0 + Math.floor(i / 20) * GP - 1.3)} ${f(GY0 + (i % 20) * GP - 1.3)}h${GS + 2.6}v${GS + 2.6}h${-(GS + 2.6)}z`;
  const gridData = once(() => {
    const shuf = (a, seed) => a.slice().sort((x, y) => rnd(x * 5 + seed) - rnd(y * 5 + seed));
    const real = shuf(Array.from({ length: 100 }, (_, i) => i), 3).slice(0, 80), none = shuf(Array.from({ length: 900 }, (_, i) => 100 + i), 9).slice(0, 45);
    let a = '', b = '';
    for (let i = 0; i < 100; i++) a += gCell(i);
    for (let i = 100; i < 1000; i++) b += gCell(i);
    return { a, b, real: real.map(gRing), none: none.map(gRing) };
  });
  const pvFmt = (v) => nd(v, 4);

  PV.add('pvalue', {
    sec: '6.32–6.33',
    short: 'Il test z e il p-value',
    title: 'Il test z sulla media e il p-value',
    alt: 'Animazione: il tempo di servizio medio a una cassa è 120 s con σ = 30 s; con il nuovo lettore 36 clienti danno una media di 111 s. Se H0 (μ = 120) è vera la media ha errore standard 5 s e 111 sta a z = −1,8. Le tre regioni di rifiuto, a destra, a sinistra e bilaterale, e la soglia: al 5% −1,645 e rifiuto, all’1% −2,326 e non rifiuto. Il p-value è l’area a sinistra di −1,8, Φ(−1,8) = 0,0359, il più piccolo livello al quale si rifiuta. Non è la probabilità che H0 sia vera: su 1 000 idee di vetrina, 100 con effetto reale, livello 5% e potenza 80%, i rifiuti sono 80 + 45 = 125 e 45, il 36%, sono falsi allarmi.',
    dur: 60,
    poster: 41,
    chap: [[0, 'Il test z sulla media'], [19.5, 'Soglia e decisione'], [32.5, 'Il p-value'], [46, 'Che cosa non è']],
    caps: [
      [0, 'Il tempo di servizio medio storico è 120 s, con σ = 30 s. Con il nuovo lettore, 36 clienti danno una media di 111 s.'],
      [7, 'Con *H*_0: *μ* = 120 la media di 36 clienti ha errore standard 30/√36 = 5 s: 111 sta a *z* = (111 − 120)/5 = −1,8.'],
      [13, 'Se *μ* è più grande di *μ*_0 la *Z* tende a essere positiva, se è più piccola negativa: da qui le tre regioni di rifiuto.'],
      [19.5, 'La domanda è unilaterale, *H*_1: *μ* < 120. Al 5% rifiuto se *Z* < −1,645: poiché −1,8 < −1,645, rifiuto *H*_0.'],
      [26, 'All’1% la soglia è −2,326 e −1,8 non la supera: non rifiuto. Stessi dati, decisioni diverse.'],
      [32.5, 'Il p-value è la probabilità, con *H*_0 vera, di una statistica almeno così estrema: *P*(*Z* ≤ −1,8) = Φ(−1,8) = 0,0359.'],
      [39, 'Si rifiuta se il p-value è minore di α: è il più piccolo livello al quale rifiuteresti. Qui 0,0359: sì al 5%, no all’1%.'],
      [46, 'Ma il p-value non è la probabilità che *H*_0 sia vera: è *P*(dati | *H*_0), non *P*(*H*_0 | dati).'],
      [51, 'Su 1 000 idee di vetrina, 100 hanno un effetto reale; con livello 5% e potenza 80% rifiuti 80 + 45 = 125 volte, e 45 (36%) sono falsi allarmi.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 18.8, 'Il test z sulla media', 'la media standardizzata e le regioni di rifiuto') + heading(t, 19.4, 32.3, 'Soglia e decisione', 'stessi dati, livelli diversi') + heading(t, 32.9, 46, 'Il p-value', 'la coda oltre il valore osservato') + heading(t, 46.5, 60.6, 'Che cosa il p-value non è', 'non è la probabilità che *H*_0 sia vera');
      const tri = p(t, 13.4, 14.2) * (1 - p(t, 19, 19.6)), mainOp = (1 - p(t, 12.6, 13.4) + p(t, 19.8, 20.5)) * (1 - p(t, 50.8, 51.6));
      const cth = t < 26.4 ? Z95 : t < 31.6 ? lerp(Z95, Z99, p(t, 26.4, 31.4, E.io)) : t < 32.6 ? Z99 : lerp(Z99, -Z_OBS, p(t, 32.6, 34, E.io));
      const al = Phi(-cth), cxl = ZX(-cth), xo = ZX(Z_OBS), rej = cth < -Z_OBS;

      /* la scena principale: l'asse dei tempi e dei z, la campana della media sotto H0, il valore osservato, la soglia */
      let m = '';
      const ax = p(t, 0.3, 1.2), zr = p(t, 10.4, 11.4);
      m += g({ op: ax }, ln(ZX(-3.5) - 8, ZB, ZX(3.5) + 10, ZB, { stroke: C.soft, sw: 1.8 }));
      for (let z = -3; z <= 3; z++) m += g({ op: ax }, ln(ZX(z), ZB, ZX(z), ZB + 6, { stroke: C.soft, sw: 1.8 }) + lb2(ZX(z), 296, 120 + 5 * z)) + on(zr, tx(ZX(z), 318, (z < 0 ? '−' : '') + Math.abs(z), { ff: SANS, size: 17, fill: C.A, op: zr }));
      m += g({ op: ax }, tx(ZX(3.5) + 26, 296, 's', { ff: SANS, size: 17, fill: C.soft })) + on(zr, tx(ZX(3.5) + 26, 318, '*z*', { size: 20, fill: C.A, op: zr }));
      /* capitolo 1, prima parte: i due valori sull'asse dei tempi */
      const pa = p(t, 1, 2.2), pb = p(t, 3.2, 4.4), pgo = 1 - p(t, 7.4, 8.4);
      m += on(pa * pgo, ln(ZX(0), ZB, ZX(0), 214, { stroke: C.A, sw: 2.2, op: pa * pgo }) + circ(ZX(0), ZB, 6.5 * pa, { fill: C.A, stroke: C.paper, sw: 1.6, op: pgo }) + tx(ZX(0), 200, 'storico: 120 s (σ = 30 s)', { size: 21, fill: C.A, op: pa * pgo }));
      m += on(pb, tx(xo, 238, '36 clienti: 111 s', { size: 21, fill: C.B, op: pb * (1 - p(t, 8.6, 9.4)) }));
      m += on(pb, ln(xo, ZB, xo, 246, { stroke: C.B, sw: 2.2, op: pb * (1 - p(t, 8.6, 9.4)) }));
      m += circ(xo, ZB, 6.5 * pb, { fill: C.B, stroke: C.paper, sw: 1.6 });
      /* la campana di H0 */
      const bu = p(t, 7, 9, E.io);
      if (bu > 0.004) {
        m += path(areaD(zY, -3.5, 3.5, ZX, teId, ZB, 100), { fill: C.A, fo: 0.1 * bu, stroke: 'none' }) + path(zBellD, { stroke: C.A, sw: 3, lc: 'round', ...draw(bu) });
        m += ln(ZX(0), ZB, ZX(0), zY(0) - 4, { stroke: C.soft, sw: 1.6, da: '5 4', op: bu });
        const ol = p(t, 8.6, 9.4);
        m += on(ol, ln(xo, ZB, xo, zY(Z_OBS), { stroke: C.B, sw: 2.4, da: '5 4', op: ol }));
      }
      /* le scritte in alto del capitolo 1 */
      const ht = vis(t, 4.4, 7.4, 0.5, 0.45), st = vis(t, 8.2, 10.8, 0.5, 0.45), zt = vis(t, 10.6, 12.8, 0.5, 0.45);
      m += on(ht, tx(320, 112, '*H*_0: *μ* = 120   contro   *H*_1: *μ* < 120', { size: 26, op: ht }));
      m += on(st, tx(320, 108, 'errore standard: *σ*/√*n* = 30/√36 = 5 s', { size: 24, op: st }));
      m += on(zt, tx(320, 108, '*z* = (111 − 120)/5 = −1,8', { size: 26, fill: C.B, op: zt }));
      /* soglia, coda e decisione: capitoli 2 e 3 */
      const th = p(t, 20.6, 21.6, E.out), tail = p(t, 21.4, 22.4);
      if (th > 0.004) {
        const gold = p(t, 33.4, 34.4), hold = 1 - gold;
        m += path(areaD(zY, -3.5, -cth, ZX, teId, ZB, 60), { fill: C.A, fo: 0.55 * tail * hold, stroke: 'none' });
        m += on(gold, path(areaD(zY, -3.5, Z_OBS, ZX, teId, ZB, 50), { fill: C.hi, fo: 0.7 * gold, stroke: 'none' }));
        m += ln(cxl, ZB + 6, cxl, lerp(ZB - 20, 134, th), { stroke: C.ink, sw: 2.4, da: '7 5', op: th * (1 - p(t, 34.2, 35)) });
        const tg = p(t, 21.6, 22.4) * (1 - p(t, 32.4, 33.2));
        m += on(tg, tx(cxl, 128, 'soglia', { ff: SANS, size: 17, fill: C.soft, op: tg }));
        const zo = p(t, 21, 21.8) * (1 - p(t, 45.6, 46.4));
        m += on(zo, tx(xo + 24, ZB - 8, '*z* = −1,8', { size: 20, fill: C.B, ta: 'start', op: zo }));
        /* il livello α, con freccia sulla coda */
        const lv = p(t, 22.2, 23.2) * (1 - p(t, 33, 33.8));
        m += on(lv, tx(cxl - 12, 222, 'α = ' + nd(al, 3), { size: 24, fill: C.A, ta: 'end', op: lv }) + arrow(cxl - 44, 230, cxl - 12, ZB - 10, lv, C.A, lv, 2));
        /* la decisione, in alto */
        const dec = p(t, 22.8, 23.6) * (1 - p(t, 32.2, 33));
        m += on(dec, tx(320, 104, '−1,8 ' + (rej ? '<' : '>') + ' ' + nd(-cth, 3) + ': ' + (rej ? 'rifiuto' : 'non rifiuto') + ' *H*_0', { size: 27, fill: rej ? C.A : C.ink, op: dec }));
        /* il p-value: area dorata, scritta e formula */
        const pl = p(t, 34, 35) * (1 - p(t, 45.6, 46.4));
        m += on(pl, tx(30, 196, 'Φ(−1,8) = ' + pvFmt(P_VAL), { size: 24, ta: 'start', op: pl }) + arrow(100, 206, 140, ZB - 10, pl, C.ink, pl, 2));
        const pt = vis(t, 34.4, 37.4, 0.5, 0.5);
        m += on(pt, tx(320, 104, 'p-value = *P*(*Z* ≤ −1,8) = ' + pvFmt(P_VAL), { size: 26, op: pt }));
      }
      /* la barra dei livelli α: sotto il p-value si rifiuta */
      const ab = p(t, 37.2, 38.2) * (1 - p(t, 45.6, 46.4));
      if (ab > 0.004) {
        const AX = (a) => 80 + 8000 * a, yb = 118;
        let s2 = rect(AX(0), yb - 7, AX(P_VAL) - AX(0), 14, { fill: C.soft, fo: 0.35 }) + rect(AX(P_VAL), yb - 7, AX(0.06) - AX(P_VAL), 14, { fill: C.A, fo: 0.55 });
        s2 += ln(AX(P_VAL), yb - 14, AX(P_VAL), yb + 14, { stroke: C.ink, sw: 2.6 });
        s2 += tx(AX(P_VAL), yb - 22, 'p-value = ' + pvFmt(P_VAL), { size: 20 });
        s2 += tx((AX(0) + AX(P_VAL)) / 2, yb + 5, 'non rifiuto', { ff: SANS, size: 17, fill: C.ink });
        s2 += tx(AX(P_VAL) + 38, yb + 5, 'rifiuto', { ff: SANS, size: 17, fill: C.ink });
        for (const [a, tt] of [[0.01, 'α = 1%'], [0.05, 'α = 5%']]) s2 += ln(AX(a), yb + 10, AX(a), yb + 18, { stroke: C.ink, sw: 2 }) + tx(AX(a), yb + 36, tt, { ff: SANS, size: 17, fill: C.ink });
        m += g({ op: ab }, s2);
        const m5 = p(t, 39.4, 40.4) * (1 - p(t, 42.6, 43.2)), m1 = p(t, 42.8, 43.8);
        m += on(m5, circ(AX(0.05), yb, 9 * m5, { fill: C.B, stroke: C.paper, sw: 1.6, op: ab }));
        m += on(m1, circ(AX(0.01), yb, 9 * m1, { fill: C.B, stroke: C.paper, sw: 1.6, op: ab }));
      }
      /* il p-value è P(dati | H0), non P(H0 | dati) */
      const q1 = p(t, 46.8, 47.8), q2 = p(t, 48.6, 49.6), qo = 1 - p(t, 50.6, 51.4);
      m += on(q1 * qo, tx(62, 104, '*p*-value = *P*(dati così estremi | *H*_0) = ' + pvFmt(P_VAL), { size: 22, ta: 'start', op: q1 * qo }) + check(34, 98, 18, p(t, 47.2, 47.9, E.lin), { op: q1 * qo }));
      m += on(q2 * qo, tx(62, 140, '*P*(*H*_0 | dati) = ?', { size: 22, ta: 'start', op: q2 * qo }) + cross(34, 134, 18, p(t, 49, 49.7, E.lin), { op: q2 * qo }) + tx(250, 140, 'servono Bayes e una probabilità a priori', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: q2 * qo }));
      if (mainOp > 0.004) o += g({ op: mainOp }, m);

      /* le tre regioni di rifiuto, affiancate */
      if (tri > 0.004) {
        let r = '';
        const T3 = [['*H*_1: *μ* > *μ*_0', [[1.645, 3.2]], '*Z* > *z*_{1−α}', 14.2], ['*H*_1: *μ* < *μ*_0', [[-3.2, -1.645]], '*Z* < −*z*_{1−α}', 15.9], ['*H*_1: *μ* ≠ *μ*_0', [[-3.2, -1.96], [1.96, 3.2]], '|*Z*| > *z*_{1−α/2}', 17.6]];
        T3.forEach(([title, tails, rule, t0], k) => {
          const u = p(t, t0, t0 + 1), uu = p(t, 13.4, 14.2);
          r += tx(TRC[k], 124, title, { size: 22, op: uu });
          r += ln(TRC[k] - 94, TRB, TRC[k] + 94, TRB, { stroke: C.soft, sw: 1.6, op: uu }) + path(trBell(k), { stroke: C.A, sw: 2.6, lc: 'round', op: uu });
          tails.forEach(([a, b]) => (r += path(trTail(k, a, b), { fill: C.A, fo: 0.6 * u, stroke: 'none' })));
          r += tx(TRC[k], 268, 'rifiuto se', { ff: SANS, size: 17, fill: C.soft, op: u }) + tx(TRC[k], 296, rule, { size: 23, op: u });
        });
        const hl = p(t, 18.3, 19);
        r += on(hl, rect(TRC[1] - 100, 104, 200, 208, { rx: 10, stroke: C.B, sw: 3, so: hl }));
        o += g({ op: tri }, r);
      }

      /* le 1 000 idee di vetrina */
      const gr = p(t, 51.2, 52.2);
      if (gr > 0.004) {
        const G = gridData();
        let q = path(G.b, { fill: C.A, fo: 0.3 }) + path(G.a, { fill: C.B, fo: 0.9 });
        const mr = Math.floor(80.999 * p(t, 53.6, 55.4, E.lin)), mn = Math.floor(45.999 * p(t, 55.6, 57, E.lin));
        if (mr) q += path(G.real.slice(0, mr).join(''), { stroke: OK, sw: 1.2 });
        if (mn) q += path(G.none.slice(0, mn).join(''), { stroke: NO, sw: 1.2 });
        o += g({ op: gr }, q);
        const l1 = p(t, 51.6, 52.4), l2 = p(t, 52.4, 53.2);
        o += on(l1, tx(GX0 + 200, 100, '1 000 idee di vetrina', { size: 22, op: l1 * gr }));
        o += on(l2, tx(GX0, 300, '100 con effetto reale', { size: 20, fill: C.B, ta: 'start', op: l2 * gr }) + ln(GX0 + 20, GY0 + 164, GX0 + 20, 284, { stroke: C.B, sw: 1.6, da: '4 3', op: l2 * gr }));
        const c1 = p(t, 53.4, 54.2), c2 = p(t, 55.4, 56.2), c3 = p(t, 57.2, 58.2);
        o += on(c1, tx(452, 140, 'rifiuti giusti: ' + mr, { size: 21, fill: OK, ta: 'start', op: c1 * gr }));
        o += on(c2, tx(452, 172, 'falsi allarmi: ' + mn, { size: 21, fill: NO, ta: 'start', op: c2 * gr }));
        o += on(c3, ln(452, 190, 612, 190, { stroke: C.soft, sw: 1.4, op: c3 }) + tx(452, 216, '125 rifiuti', { size: 21, ta: 'start', op: c3 }) + tx(452, 246, '45/125 = 36%', { size: 26, fill: NO, ta: 'start', op: c3 }));
        const c4 = p(t, 58.6, 59.4);
        o += on(c4, tx(320, 330, 'livello 5% non vuol dire 5% di rifiuti sbagliati', { ff: SANS, size: 17, fill: C.soft, op: c4 }));
      }
      return o;
    },
  });

  /* ======================================================================
     6.34 · Potenza e dimensione del campione
     n = 36, σ = 30 s (errore standard 5 s), α = 0,05: si rifiuta H0 (μ = 120) quando M < c = 111,775 s.
     ====================================================================== */
  const PNX = (m) => 40 + 12.4 * (m - 90); // media campionaria (90 … 135 s) → ascissa
  const pnSE = (n) => 30 / Math.sqrt(n), pnC = (n) => 120 - 1.645 * pnSE(n), pnPow = (mu, n) => Phi((pnC(n) - mu) / pnSE(n));
  const pnY = (m, sd, base, peak) => (x) => base - peak * Math.exp(-((x - m) ** 2) / (2 * sd * sd));
  const pnBell = (m, sd, base, peak, a = 88, b = 137, n = 110) => curve(pnY(m, sd, base, peak), a, b, PNX, teId, n);
  const pnArea = (m, sd, base, peak, a, b) => areaD(pnY(m, sd, base, peak), a, b, PNX, teId, base, 60);
  const PPX = (mu) => 90 + 28.5 * (mu - 103), PPY = (v) => 316 - 76 * v; // grafico della funzione potenza
  const PN_MU = [120, 118, 115, 112, 110, 105]; // i valori del testo
  const pnCurveD = (mu0) => { // curva potenza(μ) da 120 giù fino a mu0 (n = 36)
    let d = '';
    const k = Math.max(2, Math.ceil((120 - mu0) / 0.25));
    for (let i = 0; i <= k; i++) { const mu = 120 - ((120 - mu0) * i) / k; d += (i ? 'L' : 'M') + f(PPX(mu)) + ' ' + f(PPY(pnPow(mu, 36))); }
    return d;
  };
  /* il valore vero sotto H1 e il numero di dati nel tempo */
  const pnMu = (t) => (t < 24.5 ? 110 : t < 26.4 ? lerp(110, 120, p(t, 24.5, 26.4, E.io)) : t < 27 ? 120 : t < 37.4 ? lerp(120, 105, p(t, 27, 37.4, E.io)) : t < 38 ? 105 : t < 39.5 ? lerp(105, 110, p(t, 38, 39.5, E.io)) : t < 52.9 ? 110 : lerp(110, 115, p(t, 52.9, 54.9, E.io)));
  const pnN = (t) => (t < 40.2 ? 36 : t < 45.4 ? Math.exp(lerp(Math.log(36), Math.log(56), p(t, 40.2, 45.4, E.io))) : t < 55.4 ? 56 : Math.exp(lerp(Math.log(56), Math.log(223), p(t, 55.4, 58.8, E.io))));

  PV.add('potenzan', {
    sec: '6.34',
    short: 'Potenza e dimensione del campione',
    title: 'La potenza del test z e quanti dati servono',
    alt: 'Animazione: con n = 36, σ = 30 (errore standard 5) e α = 0,05 il test rifiuta quando la media campionaria è sotto c = 120 − 1,645 × 5 = 111,775 s. Se la media vera è 110, la media è N(110, 5²) e la potenza è l’area della curva tratteggiata dentro la fascia, Φ(0,355) = 0,639, cioè β = 0,361. Facendo scorrere la media vera si disegna la funzione potenza: 0,05 in 120, 0,11 in 118, 0,26 in 115, 0,48 in 112, 0,64 in 110, 0,91 in 105. Con più dati le due campane si stringono e si separano: n = 56 dà una potenza dell’80% contro un calo di 10 s, e per un effetto metà, 5 s, servono circa quattro volte i dati.',
    dur: 60,
    poster: 18,
    chap: [[0, 'Due campane e una fascia'], [24.5, 'La funzione potenza'], [39, 'Più dati, più potenza']],
    caps: [
      [0, 'Se il lettore ha portato la media a 110 s, il test se ne accorge? Con α = 0,05 rifiuta quando *Z* < −1,645.'],
      [6.5, 'Cioè quando *M*_{36} < *c* = 120 − 1,645 × 5 = 111,775 s: la fascia di rifiuto, di area 0,05 sotto *H*_0.'],
      [12.4, 'Se la media vera è 110, *M*_{36} è N(110, 5²): la potenza è l’area tratteggiata dentro la fascia, Φ(0,355) = 0,639.'],
      [19, 'Solo il 64%: nel 36% dei casi, *β* = 0,361, il test non vede un miglioramento di 10 s.'],
      [24.5, 'Sposto la media vera: la potenza vale 0,05 in *μ* = 120 (è α) e sale al diminuire di *μ*.'],
      [31, '0,11 per *μ* = 118, 0,26 per 115, 0,48 per 112, 0,64 per 110, 0,91 per 105: più grande l’effetto, più facile vederlo.'],
      [39, 'La potenza cresce con *n*: l’errore standard scende e le due curve si separano. Con *n* = 56 si arriva all’80%.'],
      [45.5, 'Quanti dati per l’80%? *n* ≥ (*z*_{1−α} + *z*_{1−β})² *σ*²/*δ*² = ((1,645 + 0,842) × 30/10)² = 55,6: *n* = 56.'],
      [52.5, 'Per rilevare un effetto la metà più piccolo servono circa quattro volte i dati: la precisione costa dati.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 23.8, 'Due campane e una fascia', '*α* = 0,05: rifiuto se la media è sotto *c*') + heading(t, 24.8, 38.6, 'La funzione potenza', 'al variare della media vera') + heading(t, 39.6, 60.6, 'Più dati, più potenza', 'l’errore standard scende, le campane si separano');
      const L = p(t, 23.6, 25, E.io) * (1 - p(t, 39.2, 40.6, E.io)), base = lerp(282, 172, L), peak = lerp(110, 58, L);
      const n = pnN(t), se = pnSE(n), cc = pnC(n), mu = pnMu(t), sd = se * 12.4 / 12.4, pw = pnPow(mu, n);

      /* asse dei tempi, con i valori da 90 a 135 s */
      const ax = p(t, 0.3, 1.2);
      let a0 = ln(PNX(90) - 8, base, PNX(135) + 8, base, { stroke: C.soft, sw: 1.8 });
      for (let v = 90; v <= 135; v += 5) a0 += ln(PNX(v), base, PNX(v), base + 6, { stroke: C.soft, sw: 1.8 }) + lb2(PNX(v), base + 24, v);
      o += g({ op: ax }, a0);
      o += on(ax * (1 - L), tx(PNX(112.5), base + 46, 'media campionaria *M*_{36} (s)', { ff: SANS, size: 17, fill: C.soft, op: ax * (1 - L) * (1 - p(t, 6.2, 7)) }));

      /* H0: la campana continua, e la regione di rifiuto */
      const h0 = p(t, 0.8, 3, E.io);
      if (h0 > 0.004) {
        o += path(pnArea(120, se, base, peak, 88, 137), { fill: C.A, fo: 0.1 * h0, stroke: 'none' });
        o += path(pnBell(120, se, base, peak), { stroke: C.A, sw: 3, lc: 'round', ...draw(h0) });
      }
      const cl = p(t, 7, 8.2, E.out), band = p(t, 7.6, 8.8);
      if (cl > 0.004) {
        const top = base - peak - 12;
        o += on(band, rect(PNX(88), top + 6, PNX(cc) - PNX(88), base - top - 6, { fill: C.A, fo: 0.07 * band }));
        o += path(pnArea(120, se, base, peak, 88, cc), { fill: C.A, fo: 0.6 * band, stroke: 'none' });
        o += ln(PNX(cc), base + 8, PNX(cc), lerp(base, top, cl), { stroke: C.ink, sw: 2.4, da: '7 5', op: cl });
        o += on(band, tx(PNX(cc), top - 6, '*c*', { size: 22, op: band }));
        const rl = p(t, 8.4, 9.4) * (1 - L);
        o += on(rl, tx(PNX(88) + 4, 178, 'regione di rifiuto', { size: 20, fill: C.A, ta: 'start', op: rl }));
        const al = p(t, 9.4, 10.4) * (1 - p(t, 12.4, 13.2)) * (1 - L);
        o += on(al, tx(PNX(104) + 6, 222, 'α = 0,05', { size: 22, fill: C.A, op: al }) + arrow(PNX(104) + 22, 230, PNX(cc) - 12, base - 10, al, C.A, al, 2));
        const fr1 = p(t, 7.6, 8.6) * (1 - L) * (1 - p(t, 12, 12.6));
        o += on(fr1, ln(PNX(120), base + 40, PNX(cc), base + 40, { stroke: C.soft, sw: 1.6, op: fr1 }) + tx(PNX((120 + cc) / 2), base + 64, '1,645 × 5 = 8,225 s', { ff: SANS, size: 17, fill: C.soft, op: fr1 }));
      }
      /* H1: la campana tratteggiata attorno a μ, con la potenza (a sinistra di c) e β (a destra) */
      const h1 = p(t, 12.6, 14.4, E.io);
      if (h1 > 0.004) {
        const kx = 88 + 49 * h1;
        const pu = p(t, 15, 16.2), bu = p(t, 19.4, 20.4);
        o += on(pu, path(pnArea(mu, se, base, peak, 88, cc), { fill: C.B, fo: 0.5 * pu, stroke: 'none' }));
        o += on(bu, path(pnArea(mu, se, base, peak, cc, 137), { fill: C.B, fo: 0.16 * bu, stroke: 'none' }));
        o += path(pnBell(mu, se, base, peak, 88, Math.min(kx, 137)), { stroke: C.B, sw: 3, lc: 'round', da: '9 6' });
        if (pu > 0.004 && t < 24) o += path(pnArea(120, se, base, peak, 88, cc), { fill: C.A, fo: 0.6 * band, stroke: 'none' });
      }
      /* le scritte del capitolo 1: riga alta (formule) e legenda */
      const f1 = vis(t, 1.6, 6.6, 0.5, 0.45), f2 = vis(t, 6.8, 12.4, 0.5, 0.45), f3 = vis(t, 12.6, 19, 0.5, 0.45), f4 = vis(t, 19.2, 24, 0.5, 0.45);
      o += on(f1, tx(320, 104, '*n* = 36, *σ* = 30 s: errore standard 5 s', { size: 25, op: f1 }));
      o += on(f2, tx(320, 104, '*c* = 120 − 1,645 × 5 = 111,775 s', { size: 25, op: f2 }));
      o += on(f3, tx(320, 104, 'potenza = Φ((111,775 − 110)/5) = Φ(0,355) = 0,639', { size: 24, op: f3 }));
      o += on(f4, tx(320, 104, 'potenza 0,639, *β* = 0,361', { size: 28, op: f4 }));
      const lg0 = vis(t, 2.4, 24, 0.5, 0.5), lg1 = vis(t, 13, 24, 0.5, 0.5);
      o += on(lg0, ln(60, 138, 92, 138, { stroke: C.A, sw: 3, op: lg0 }) + tx(100, 144, '*H*_0: *μ* = 120', { size: 20, ta: 'start', op: lg0 }));
      o += on(lg1, ln(350, 138, 382, 138, { stroke: C.B, sw: 3, da: '8 5', op: lg1 }) + tx(390, 144, '*μ* = 110', { size: 20, ta: 'start', op: lg1 }));
      const pl1 = p(t, 15.8, 16.8) * (1 - p(t, 23.2, 24)), pl2 = p(t, 19.8, 20.8) * (1 - p(t, 23.2, 24));
      o += on(pl1, tx(PNX(105.5), base - 14, 'potenza', { size: 21, op: pl1 }));
      o += on(pl2, tx(PNX(117.5), base - 14, '*β*', { size: 24, op: pl2 }));

      /* capitolo 2: la funzione potenza, in basso */
      const gp = p(t, 25.2, 26.2) * (1 - p(t, 39, 39.8));
      if (gp > 0.004) {
        let a1 = ln(PPX(103) - 6, PPY(0), PPX(121) + 8, PPY(0), { stroke: C.soft, sw: 1.8 }) + ln(PPX(103) - 6, PPY(0), PPX(103) - 6, PPY(1) - 4, { stroke: C.soft, sw: 1.8 });
        for (const v of [105, 110, 115, 120]) a1 += ln(PPX(v), PPY(0), PPX(v), PPY(0) + 6, { stroke: C.soft, sw: 1.8 }) + lb2(PPX(v), 338, v);
        for (const v of [0.5, 1]) a1 += ln(PPX(103) - 12, PPY(v), PPX(103) - 6, PPY(v), { stroke: C.soft, sw: 1.8 }) + tx(PPX(103) - 16, PPY(v) + 6, nd(v, v === 1 ? 0 : 1), { ff: SANS, size: 17, fill: C.soft, ta: 'end' });
        a1 += tx(PPX(121) + 22, 338, '*μ*', { size: 22 });
        a1 += ln(PPX(103) - 6, PPY(0.05), PPX(121) + 8, PPY(0.05), { stroke: C.soft, sw: 1.2, da: '3 5', so: 0.7 });
        o += g({ op: gp }, a1);
        /* la curva, disegnata dal 120 fino alla media vera corrente */
        const muSw = t < 27 ? 120 : t < 37.4 ? mu : 105, muD = t > 37.4 ? 105 : Math.max(105, Math.min(120, muSw));
        const dsw = pnCurveD(Math.min(muD, 119.99));
        if (muD < 119.9) o += path(dsw, { stroke: C.B, sw: 3.2, lc: 'round', lj: 'round', op: gp });
        /* i sei valori del testo */
        PN_MU.forEach((v) => {
          const u = Math.min(1, Math.max(0, (v - muD + 0.4) / 0.4)) * gp;
          if (u <= 0.004) return;
          const px = PPX(v), py = PPY(pnPow(v, 36));
          o += circ(px, py, 5.5 * u, { fill: C.B, stroke: C.paper, sw: 1.6, op: gp }) + tx(px + 6, py - 10, nd(pnPow(v, 36), 2), { size: 19, ta: 'start', op: u });
        });
        /* il punto che scorre, con la sua scritta */
        const cur = mu >= 105 && mu <= 120;
        o += circ(PPX(mu), PPY(pnPow(mu, 36)), 7, { fill: C.hi, stroke: C.ink, sw: 1.8, op: gp });
        o += tx(PPX(121) + 8, PPY(1) - 14, '*μ* = ' + nd(mu, 1) + ': potenza ' + nd(pnPow(mu, 36), 2), { size: 20, ta: 'end', op: gp });
      }

      /* capitolo 3: più dati; le scritte in alto, la formula, le due pillole */
      const ro = vis(t, 41, 45.8, 0.5, 0.5) + vis(t, 53, 60.6, 0.5, 0.01), fm = vis(t, 46, 52.6, 0.5, 0.5);
      if (ro > 0.004) {
        o += tx(40, 112, '*n* = ' + Math.round(n), { size: 30, ta: 'start', op: ro });
        o += tx(320, 112, '*δ* = ' + nd(120 - mu, 0) + ' s', { size: 26, op: ro });
        o += tx(600, 112, 'potenza ' + nd(pw, 3), { size: 28, fill: C.B, ta: 'end', op: ro });
      }
      o += on(fm, tx(320, 100, '*n* ≥ (*z*_{1−α} + *z*_{1−β})² *σ*²/*δ*²', { size: 26, op: fm }) + tx(320, 134, '= ((1,645 + 0,842) × 30/10)² = 55,6  →  *n* = 56', { size: 24, op: fm }));
      const pa = vis(t, 45.4, 52.8, 0.5, 0.5), pb = vis(t, 58.6, 60.6, 0.5, 0.01);
      o += on(pa, pills(343, [{ s: 'potenza ≥ 80% con 56 dati', icon: 'ok', col: OK, op: pa, u: p(t, 45.6, 46.4, E.lin) }]));
      o += on(pb, pills(343, [{ s: 'effetto metà: circa quattro volte i dati', col: C.B, op: pb }]));
      return o;
    },
  });

  /* ======================================================================
     6.28 · Quanti dati servono: il sondaggio da mille e la media con il campione pilota
     ====================================================================== */
  const QX = (q) => 70 + 520 * q, QY = (n) => 292 - 0.14 * n; // p → ascissa; persone → quota
  const qnP = (q) => 4268.44 * q * (1 - q); // n ≥ z² p(1 − p)/h², con z = 1,96 e h = 0,03
  const tCF = (df) => { // quantile t di livello 0,975 (sviluppo di Cornish–Fisher, ottimo per df ≥ 30)
    const z = 1.959964;
    return z + (z ** 3 + z) / (4 * df) + (5 * z ** 5 + 16 * z ** 3 + 3 * z) / (96 * df ** 2) + (3 * z ** 7 + 19 * z ** 5 + 17 * z ** 3 - 15 * z) / (384 * df ** 3);
  };
  const qHz = (n) => 58.8 / Math.sqrt(n), qHt = (n) => (tCF(n - 1) * 30) / Math.sqrt(n); // semi-ampiezza con z e con t, S = 30 s
  const QX2 = (n) => 90 + 24 * (n - 130), QY2 = (h) => 292 - 400 * (h - 4.8); // grafico ingrandito: n da 130 a 150, h da 4,8 a 5,25
  const thou2 = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

  PV.add('quantidatistat', {
    sec: '6.28',
    short: 'Quanti dati: sondaggio e media',
    title: 'Quanti dati servono per un intervallo: il sondaggio da mille e la media',
    alt: 'Animazione: per stimare una proporzione con semi-ampiezza h = 0,03 al 95% servono n ≥ z² p(1 − p)/h² persone, una parabola in p; senza idee su p si usa il caso peggiore p = 1/2, p(1 − p) ≤ 1/4, e n ≥ 1,96²/(4 × 0,03²) = 1 067,1, quindi 1 068 persone, il sondaggio da mille; se si sa che p è circa 0,07 ne bastano 277,9, cioè 278. Per la media serve σ, stimata da un campione pilota: con S = 30 s e h = 5 s, (1,96 × 30/5)² = 138,3, cioè 139; ma l’intervallo finale usa la t, e con 139 dati la semi-ampiezza sarebbe 5,03 s: ne servono 141. Dimezzare l’errore da 5 s a 2,5 s richiede il quadruplo dei dati, 554 contro 139.',
    dur: 50,
    poster: 16,
    chap: [[0, 'Il sondaggio da mille'], [22, 'La media: serve σ'], [40.5, 'Dimezzare l’errore']],
    caps: [
      [0, 'Per una proporzione, con semi-ampiezza *h*, servono *n* ≥ *z*² *p*(1 − *p*)/*h*² persone: dipende da *p*, che non conosci.'],
      [7, 'Senza idee su *p* si usa il caso peggiore, *p*(1 − *p*) ≤ 1/4: con *h* = 0,03 e livello 95% fa 1 067,1, quindi 1 068 persone.'],
      [15.5, 'È il sondaggio da circa mille. Se sai che *p* ≈ 0,07 bastano 1,96² × 0,07 × 0,93/0,03² = 277,9: 278.'],
      [22, 'Per la media serve σ: lo stima un campione pilota. Con *S* = 30 s e *h* = 5 s: (1,96 × 30/5)² = 138,3, cioè 139 dati.'],
      [29, 'Ma l’intervallo finale usa la *t*, più grande di *z*: con 139 dati la semi-ampiezza sarebbe *t*_{138; 0,975} × 30/√139 = 5,03 s; per stare sotto 5 s ne servono 141.'],
      [40.5, 'Dimezzare l’errore costa il quadruplo dei dati: da *h* = 5 s a 2,5 s servono 553,2 dati, cioè 554, contro 139.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 21.8, 'Il sondaggio da mille', 'quante persone servono per una proporzione') + heading(t, 22.6, 40, 'La media: serve σ', 'il campione pilota e la *t*') + heading(t, 40.8, 50.6, 'Dimezzare l’errore', 'costa il quadruplo dei dati');

      /* capitolo 1: la parabola n(p) */
      const op1 = p(t, 0.3, 1.1) * (1 - p(t, 21.6, 22.4));
      if (op1 > 0.004) {
        let a = ln(QX(0) - 8, 292, QX(1) + 10, 292, { stroke: C.soft, sw: 1.8 }) + ln(QX(0), 292, QX(0), 126, { stroke: C.soft, sw: 1.8 });
        [0, 0.25, 0.5, 0.75, 1].forEach((v) => (a += ln(QX(v), 292, QX(v), 298, { stroke: C.soft, sw: 1.8 }) + lb2(QX(v), 316, v === 0 ? '0' : v === 1 ? '1' : nd(v, v === 0.5 ? 1 : 2))));
        [500, 1000].forEach((v) => (a += ln(QX(0) - 6, QY(v), QX(0), QY(v), { stroke: C.soft, sw: 1.8 }) + tx(QX(0) - 10, QY(v) + 6, thou2(v), { ff: SANS, size: 17, fill: C.soft, ta: 'end' })));
        a += tx(QX(1) + 30, 316, '*p*', { size: 22 });
        o += g({ op: op1 }, a);
        const u = p(t, 1.2, 6.4, E.io);
        o += path(areaD(qnP, 0, Math.max(u, 0.002), QX, QY, 292, 80), { fill: C.A, fo: 0.1, stroke: 'none', op: op1 });
        o += path(curve(qnP, 0, Math.max(u, 0.002), QX, QY, 80), { stroke: C.A, sw: 3.2, lc: 'round', op: op1 });
        if (u < 0.999) o += circ(QX(u), QY(qnP(u)), 6, { fill: C.hi, stroke: C.ink, sw: 1.6, op: op1 });
        /* i testi in alto */
        const tA = vis(t, 1.2, 7.4, 0.5, 0.45), tB = vis(t, 7.6, 11.4, 0.5, 0.45), tC = vis(t, 11.6, 15.8, 0.5, 0.45), tD = vis(t, 16, 21.8, 0.5, 0.5);
        o += on(tA, tx(320, 102, '*n* ≥ *z*² *p*(1 − *p*)/*h*²', { size: 27, op: tA * op1 }));
        o += on(tB, tx(320, 102, 'caso peggiore: *p*(1 − *p*) ≤ 1/4', { size: 26, op: tB * op1 }));
        o += on(tC, tx(320, 102, '*n* ≥ 1,96²/(4 × 0,03²) = 1 067,1 → 1 068', { size: 25, op: tC * op1 }));
        o += on(tD, tx(320, 102, '*p* ≈ 0,07: *n* ≥ 1,96² × 0,07 × 0,93/0,03² = 277,9 → 278', { size: 22, op: tD * op1 }));
        const lg = p(t, 2, 3) * op1;
        o += on(lg, tx(600, 128, '*h* = 0,03, livello 95%', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: lg }));
        /* il massimo, a p = 1/2 */
        const pk = p(t, 7.8, 8.8, E.out), pl = p(t, 11.8, 12.8);
        if (pk > 0.004) {
          o += ln(QX(0.5), 292, QX(0.5), lerp(292, QY(qnP(0.5)), pk), { stroke: C.B, sw: 2.2, da: '5 4', op: op1 }) + circ(QX(0.5), QY(qnP(0.5)), 6.5 * pk, { fill: C.B, stroke: C.paper, sw: 1.6, op: op1 });
          o += on(pl, tx(QX(0.5), QY(qnP(0.5)) - 14, '1 068 persone', { size: 22, fill: C.B, op: pl * op1 }));
        }
        /* p = 0,07: se sai già dove sta p */
        const q7 = p(t, 16.4, 17.4, E.out), l7 = p(t, 18.4, 19.4);
        if (q7 > 0.004) {
          o += ln(QX(0.07), 292, QX(0.07), lerp(292, QY(qnP(0.07)), q7), { stroke: C.A, sw: 2.2, da: '5 4', op: op1 }) + circ(QX(0.07), QY(qnP(0.07)), 6.5 * q7, { fill: C.A, stroke: C.paper, sw: 1.6, op: op1 });
          o += on(l7, tx(QX(0.07) + 12, 274, '278 persone', { size: 22, fill: C.A, ta: 'start', op: l7 * op1 }));
        }
      }

      /* capitolo 2: la media; il grafico ingrandito della semi-ampiezza, con z e con t */
      const op2 = p(t, 22.8, 23.6) * (1 - p(t, 39.8, 40.6));
      if (op2 > 0.004) {
        let a = ln(QX2(130) - 8, 292, QX2(150) + 10, 292, { stroke: C.soft, sw: 1.8 }) + ln(QX2(130) - 8, 292, QX2(130) - 8, QY2(5.25), { stroke: C.soft, sw: 1.8 });
        for (let v = 130; v <= 150; v += 5) a += ln(QX2(v), 292, QX2(v), 298, { stroke: C.soft, sw: 1.8 }) + lb2(QX2(v), 316, v);
        [[4.8, '4,8'], [5, '5,0'], [5.2, '5,2']].forEach(([v, lab]) => (a += ln(QX2(130) - 14, QY2(v), QX2(130) - 8, QY2(v), { stroke: C.soft, sw: 1.8 }) + tx(QX2(130) - 20, QY2(v) + 6, lab, { ff: SANS, size: 17, fill: C.soft, ta: 'end' })));
        a += tx(QX2(150) + 30, 316, '*n*', { size: 22 }) + tx(600, 128, '*h*: semi-ampiezza dell’intervallo, in secondi', { ff: SANS, size: 17, fill: C.soft, ta: 'end' });
        a += ln(QX2(130) - 8, QY2(5), QX2(150) + 10, QY2(5), { stroke: C.ink, sw: 2, da: '7 5' });
        o += g({ op: op2 }, a);
        o += tx(QX2(150) + 8, QY2(5) - 8, '*h* = 5', { size: 20, ta: 'end', op: op2 });
        const tE = vis(t, 23.2, 29.2, 0.5, 0.45), tF = vis(t, 29.6, 39.8, 0.5, 0.45);
        o += on(tE, tx(320, 102, '*n* ≥ (*zσ*/*h*)² = (1,96 × 30/5)² = 138,3 → 139', { size: 24, op: tE * op2 }));
        o += on(tF, tx(320, 102, 'con la *t*: 139 non bastano, ne servono 141', { size: 25, op: tF * op2 }));
        /* la curva con z */
        const uz = p(t, 24.6, 27.4, E.io);
        o += path(curve(qHz, 130, 130 + 20 * Math.max(uz, 0.01), QX2, QY2, 60), { stroke: C.A, sw: 3.2, lc: 'round', op: op2 });
        const zl = p(t, 25.6, 26.4) * op2;
        o += on(zl, tx(QX2(131.4), QY2(qHz(131.4)) + 26, 'con *z*', { size: 21, fill: C.A, ta: 'start', op: zl }));
        const zc = p(t, 27.4, 28.4, E.out) * op2;
        if (zc > 0.004) {
          const zx = QX2(138.2976);
          o += ln(zx, QY2(5), zx, lerp(QY2(5), 292, zc), { stroke: C.A, sw: 2, da: '4 4', op: op2 }) + circ(zx, QY2(5), 6.5 * zc, { fill: C.A, stroke: C.paper, sw: 1.6, op: op2 });
          o += on(p(t, 28, 28.8) * op2, tx(zx, 338, '138,3 → 139', { size: 21, fill: C.A, op: p(t, 28, 28.8) * op2 }));
        }
        /* la curva con t, sempre un po' più in alto */
        const ut = p(t, 29.8, 32.4, E.io);
        if (ut > 0.004) {
          o += path(curve(qHt, 130, 130 + 20 * Math.max(ut, 0.01), QX2, QY2, 60), { stroke: C.B, sw: 3.2, lc: 'round', op: op2 });
          const tl = p(t, 30.8, 31.6) * op2;
          o += on(tl, tx(QX2(131.4), QY2(qHt(131.4)) - 12, 'con la *t*', { size: 21, fill: C.B, ta: 'start', op: tl }));
        }
        const n139 = p(t, 32.8, 33.8, E.out) * op2;
        if (n139 > 0.004) {
          const x139 = QX2(139), y139 = QY2(qHt(139));
          o += ln(x139, y139, x139, lerp(y139, 292, n139), { stroke: NO, sw: 2, da: '4 4', op: op2 }) + circ(x139, y139, 6.5 * n139, { fill: NO, stroke: C.paper, sw: 1.6, op: op2 });
          const l139 = p(t, 33.6, 34.4) * op2;
          o += on(l139, tx(112, 262, '*n* = 139: 5,03 s', { size: 22, fill: NO, ta: 'start', op: l139 }) + cross(98, 255, 16, p(t, 34, 34.6, E.lin), { op: l139 }));
        }
        const n141 = p(t, 36.4, 37.4, E.out) * op2;
        if (n141 > 0.004) {
          const x141 = QX2(141), y141 = QY2(qHt(141));
          o += ln(x141, y141, x141, lerp(y141, 292, n141), { stroke: OK, sw: 2, da: '4 4', op: op2 }) + circ(x141, y141, 6.5 * n141, { fill: OK, stroke: C.paper, sw: 1.6, op: op2 });
          const l141 = p(t, 37.2, 38) * op2;
          o += on(l141, tx(112, 286, '*n* = 141: 4,99 s', { size: 22, fill: OK, ta: 'start', op: l141 }) + check(98, 279, 16, p(t, 37.6, 38.3, E.lin), { op: l141 }));
        }
      }

      /* capitolo 3: dimezzare l'errore costa il quadruplo dei dati */
      const op3 = p(t, 40.8, 41.6);
      if (op3 > 0.004) {
        const rows = [[150, 5, 139, C.A], [236, 2.5, 554, C.B]];
        rows.forEach(([y, h, n, col], k) => {
          const u = p(t, 41.6 + 3.2 * k, 42.6 + 3.2 * k), bu = p(t, 42.2 + 3.2 * k, 44.2 + 3.2 * k, E.out);
          if (u <= 0.004) return;
          o += tx(30, y + 6, '*h* = ' + nd(h, h === 5 ? 0 : 1) + ' s', { size: 24, ta: 'start', op: u * op3 });
          /* l'intervallo: la sua mezza larghezza è h */
          o += ln(160 - 8 * h, y, 160 + 8 * h, y, { stroke: col, sw: 4, lc: 'round', op: u * op3 }) + ln(160 - 8 * h, y - 9, 160 - 8 * h, y + 9, { stroke: col, sw: 3, lc: 'round', op: u * op3 }) + ln(160 + 8 * h, y - 9, 160 + 8 * h, y + 9, { stroke: col, sw: 3, lc: 'round', op: u * op3 });
          /* i dati necessari */
          o += rect(228, y - 18, 0.5 * n * bu, 36, { rx: 4, fill: col, fo: 0.5, stroke: col, sw: 1.6, op: op3 });
          o += tx(228 + 0.5 * n * bu + 12, y + 8, (n === 554 ? '554' : '139') + ' dati', { size: 26, fill: col, ta: 'start', op: bu * op3 });
        });
        const q4 = p(t, 46, 47) * op3;
        o += on(q4, tx(320, 312, 'metà errore: quattro volte i dati', { size: 26, op: q4 }));
      }
      return o;
    },
  });
})();
