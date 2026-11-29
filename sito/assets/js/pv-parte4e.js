/* =========================================================================
   pv-parte4e.js — video della Parte 4 (Limiti): le operazioni sui processi di Poisson
   (4.39 sovrapposizione, 4.40 assottigliamento, 4.41 dato il numero di arrivi,
   4.42 simulazione).
   Le altre sezioni stanno in pv-parte4.js, pv-parte4b.js, pv-parte4c.js e pv-parte4d.js.
   Si appoggia a pv.js: ogni video è un PV.add(id, {...}).
   Tutti i tempi sono in secondi; le coordinate sono nel riquadro 640 × 360.
   ========================================================================= */
(function () {
  'use strict';
  const { f, lerp, seg, E, p, arc, rnd, C, SANS, T, rect, circ, ln, path, g, draw, tx, cross, vis, on, heading, subline, brace, vbrace, pills } = PV.h;
  const OK = 'var(--verde)', NO = 'var(--rosso)';
  const nd = (v, d) => v.toFixed(d).replace('.', ','); // numero con d decimali e la virgola

  /* arrivo: pallino colorato con il bordo del colore del fondo (come nelle clip 4.35 e 4.37) */
  const arrDot = (x, y, r, op = 1, col = C.B) => circ(x, y, r, { fill: col, stroke: C.paper, sw: 1.6, op });
  /* cursore del tempo: tratteggio dorato */
  const cursor = (x, y0, y1, op = 1) => ln(x, y0, x, y1, { stroke: C.hi, sw: 2.4, da: '6 4', op });
  /* vertici della scala N_t fino al tempo tc: ev = istanti di arrivo (ognuno aggiunge 1), base y0, u pixel per arrivo */
  function stairPts(ev, tc, X, y0, u) {
    const pts = [[X(0), y0]];
    let n = 0;
    for (const a of ev) {
      if (a > tc) break;
      pts.push([X(a), y0 - u * n]);
      n++;
      pts.push([X(a), y0 - u * n]);
    }
    pts.push([X(tc), y0 - u * n]);
    return pts;
  }
  const ptsD = (pts) => pts.map(([x, y], i) => (i ? 'L' : 'M') + f(x) + ' ' + f(y)).join('');
  /* fascia fra due scale: sopra (up) e sotto (dn) hanno vertici che finiscono alla stessa ascissa */
  const bandD = (up, dn) => ptsD(up) + dn.slice().reverse().map(([x, y]) => 'L' + f(x) + ' ' + f(y)).join('') + 'Z';

  /* ---------- numeri: Poisson e binomiale ---------- */
  const LF = [0]; // logaritmi dei fattoriali
  for (let i = 1; i <= 600; i++) LF[i] = LF[i - 1] + Math.log(i);
  const poiP = (k, m) => (k < 0 ? 0 : Math.exp(-m + k * Math.log(m) - LF[k]));
  const binP = (n, k, pr) => (k < 0 || k > n ? 0 : Math.exp(LF[n] - LF[k] - LF[n - k] + k * Math.log(pr) + (n - k) * Math.log(1 - pr)));

  /* ======================================================================
     4.39 · Sovrapposizione: due flussi di Poisson indipendenti, uno solo di intensità λ₁ + λ₂
     ====================================================================== */
  const SX = (m) => 76 + 158 * m; // minuti (0…3) → ascissa
  const SITO = [0.12, 0.43, 0.66, 1.57, 1.8, 1.93, 2.32, 2.43, 2.69]; // ordini dal sito: 3 al minuto
  const APPA = [0.29, 0.95, 1.68, 2.17, 2.58, 2.87]; // ordini dall'app: 2 al minuto
  const ALL = [...SITO.map((a) => [a, 0]), ...APPA.map((a) => [a, 1])].sort((x, y) => x[0] - y[0]); // [istante, sorgente]
  const ALLT = ALL.map((x) => x[0]);
  const SCOL = [C.A, C.B]; // sito = blu, app = arancio
  const YS = 124, YA = 190, YM = 272; // quote delle tre linee
  /* nome e intensità a sinistra di una linea */
  const tag = (y, name, rate, col, op) => tx(SX(0) - 20, y - 4, name, { size: 20, fill: col, ta: 'end', op }) + (rate ? tx(SX(0) - 20, y + 17, rate, { size: 17, fill: col, ta: 'end', op }) : '');
  /* le due gare del capitolo 2: da s, vince l'arrivo a «win»; l'altra sorgente arriverebbe in «lose» */
  const R1 = { s: 1.0, t0: 24, t1: 27, win: 1.57, ws: 0, lose: 1.68 };
  const R2 = { s: 2.0, t0: 32.6, t1: 33.9, win: 2.17, ws: 1, lose: 2.32 };
  const SNOW = (t) => (t < 31.5 ? R1.s : t < 32.5 ? lerp(R1.s, R2.s, E.io(seg(t, 31.5, 32.5))) : R2.s); // l'istante «adesso»
  const CLK = (t) => { // orologio del mondo (in minuti): arrivi già successi = pallini visibili
    if (t < R1.t0) return R1.s;
    if (t < R1.t1) return lerp(R1.s, R1.win, (t - R1.t0) / (R1.t1 - R1.t0));
    if (t < R1.t1 + 0.4) return R1.win + (0.1 * (t - R1.t1)) / 0.4; // il pallino che vince compare
    if (t < R2.t0) return Math.max(R1.win + 0.1, SNOW(t));
    if (t < R2.t1) return lerp(R2.s, R2.win, (t - R2.t0) / (R2.t1 - R2.t0));
    if (t < R2.t1 + 0.4) return R2.win + (0.1 * (t - R2.t1)) / 0.4;
    return R2.win + 0.1;
  };
  const GARE = [0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 1]; // venti gare: 1 = vince il sito (12 volte)
  const WCNT = [3, 2, 0, 4, 3, 3]; // ordini in ciascuna delle sei finestre da mezzo minuto
  const P25 = Array.from({ length: 11 }, (_, k) => poiP(k, 2.5));

  PV.add('sovrapposizione', {
    sec: '4.39',
    short: 'Sovrapposizione: sommare due flussi',
    title: 'Sovrapposizione: la somma di due flussi di Poisson indipendenti è un flusso di Poisson',
    alt: 'Animazione: gli ordini del sito (3 al minuto) e dell’app (2 al minuto) scendono su un’unica linea del tempo e il conteggio totale, somma dei due, cresce di 5 al minuto. Da un istante fissato si fa una gara fra l’attesa del sito e quella dell’app: vince la più breve, cioè il minimo, che è un’esponenziale Exp(5); su venti gare il sito vince circa 3 volte su 5. Esempio: in mezzo minuto il numero di ordini è Poisson(2,5), quindi almeno un ordine con probabilità 1 − e^−2,5 = 0,9179, e il prossimo ordine viene dall’app con probabilità 2/5 = 0,4.',
    dur: 60,
    poster: 19.6,
    chap: [[0, 'Due flussi in uno'], [21.3, 'Chi arriva per primo?'], [42.3, 'Un esempio con i numeri']],
    caps: [
      [0, 'Gli ordini arrivano da due sorgenti indipendenti: il sito, 3 al minuto, e l’app, 2 al minuto.'],
      [6.3, 'Li metto sulla stessa linea del tempo: ogni ordine scende e conserva il suo colore.'],
      [11.3, 'Anche i conteggi si sommano: il blu cresce di 3 al minuto, l’arancio di 2.'],
      [16.5, 'Insieme: 5 al minuto. È un processo di Poisson di intensità *λ*_1 + *λ*_2.'],
      [21.3, 'Da un istante fissato, chi arriva per primo? Parte l’attesa del sito, parte quella dell’app.'],
      [27.3, 'Arriva prima l’attesa più corta: il minimo, che è Exp(3 + 2) = Exp(5).'],
      [31.5, 'Da un altro istante la gara riparte: stavolta vince l’app.'],
      [36, 'Ripeto la gara 20 volte: il sito vince 12 volte, circa 3 su 5, cioè *λ*_1/(*λ*_1 + *λ*_2).'],
      [42.3, 'In mezzo minuto arrivano in media 5 × 0,5 = 2,5 ordini. Li conto in sei finestre da 30 secondi.'],
      [48.6, 'Il conteggio è Poisson(2,5): nessun ordine con probabilità *e*^{−2,5} = 0,0821, quindi almeno uno con 0,9179.'],
      [56, 'Il prossimo ordine viene dall’app con probabilità 2/5 = 0,4.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 20.9, 'Due flussi che si fondono') + subline(t, 0.2, 11.0, 'sito e app, indipendenti') + subline(t, 11.0, 20.9, '*N**_t* = *N*^{(1)}*_t* + *N*^{(2)}*_t*');
      o += heading(t, 21.7, 41.9, 'Chi arriva per primo?', 'la gara fra due attese esponenziali');
      o += heading(t, 42.7, 60.5, 'Un esempio con i numeri', 'sito 3 al minuto, app 2 al minuto');

      /* capitolo 1, prima scena: i due flussi scendono su una sola linea */
      const a1 = vis(t, 0.3, 11.3, 0.6, 0.8);
      if (a1 > 0.004) {
        let s = '';
        for (const y of [YS, YA, YM]) s += ln(SX(0) - 12, y, SX(3) + 14, y, { stroke: C.soft, sw: 1.8 });
        for (let m = 0; m <= 3; m++) s += ln(SX(m), YM - 4, SX(m), YM + 4, { stroke: C.soft, sw: 1.6 }) + tx(SX(m), YM + 32, m, { ff: SANS, size: 17, fill: C.soft });
        s += tx(SX(3) + 28, YM + 32, 'min', { ff: SANS, size: 17, fill: C.soft, ta: 'start' });
        o += g({ op: a1 }, s);
        const lg = p(t, 0.5, 1.3) * a1, lt = p(t, 9.4, 10.1) * a1;
        o += on(lg, tag(YS, 'sito', '*λ*_1 = 3', C.A, lg) + tag(YA, 'app', '*λ*_2 = 2', C.B, lg) + tag(YM, 'tutti', '', C.ink, lg));
        o += on(lt, tx(SX(0) - 20, YM + 17, '*λ* = 5', { size: 17, ta: 'end', op: lt }));
        const ta = 1.2, da = 4.6, tb = 6.4, db = 2.6; // prima passata: gli ordini arrivano; seconda: scendono sulla linea unica
        const tcur = 3 * (t < tb - 0.3 ? seg(t, ta, ta + da) : seg(t, tb, tb + db));
        const cu = (p(t, ta - 0.2, ta + 0.1) * (1 - p(t, ta + da, ta + da + 0.4)) + p(t, tb - 0.2, tb + 0.1) * (1 - p(t, tb + db, tb + db + 0.5))) * a1;
        o += on(cu, cursor(SX(tcur), 112, t < tb - 0.3 ? YA + 16 : YM + 10, cu));
        ALL.forEach(([a, src]) => {
          const ts = ta + (da / 3) * a, u = p(t, ts, ts + 0.3, E.back);
          if (u < 0.004) return;
          const col = SCOL[src], y0 = src ? YA : YS, tf = tb + (db / 3) * a, fl = p(t, tf, tf + 0.6, E.io);
          o += arrDot(SX(a), y0, 6.2 * u, a1 * lerp(1, 0.3, fl), col);
          if (fl > 0) {
            const yy = lerp(y0, YM, fl);
            o += ln(SX(a), y0 + 8, SX(a), yy, { stroke: col, sw: 1.2, da: '2 4', so: 0.5, op: a1 }) + arrDot(SX(a), yy, 6.2, a1, col);
          }
        });
        const tt = p(t, 9.4, 10.1) * a1;
        o += on(tt, tx(320, 342, 'tutti gli ordini: un solo flusso', { size: 22, op: tt }));
      }

      /* capitolo 1, seconda scena: i conteggi si sommano, N_t = N¹_t + N²_t */
      const a2 = vis(t, 11, 21.3, 0.7, 0.8);
      if (a2 > 0.004) {
        const Y1 = 108, YB = 318, UB = 11;
        let s = ln(SX(0) - 12, Y1, SX(3) + 14, Y1, { stroke: C.soft, sw: 1.8 }) + ln(SX(0) - 12, YB, SX(3) + 14, YB, { stroke: C.soft, sw: 1.8 }) + ln(SX(0), YB, SX(0), YB - UB * 15.8, { stroke: C.soft, sw: 1.4 });
        for (let m = 0; m <= 3; m++) s += ln(SX(m), Y1 - 4, SX(m), Y1 + 4, { stroke: C.soft, sw: 1.6 }) + ln(SX(m), YB, SX(m), YB + 5, { stroke: C.soft, sw: 1.6 }) + tx(SX(m), YB + 25, m, { ff: SANS, size: 17, fill: C.soft });
        for (const n of [5, 10, 15]) s += ln(SX(0) - 4, YB - UB * n, SX(0), YB - UB * n, { stroke: C.soft, sw: 1.4 }) + tx(SX(0) - 10, YB - UB * n + 6, n, { ff: SANS, size: 17, fill: C.soft, ta: 'end' });
        s += tx(SX(3) + 28, YB + 25, 'min', { ff: SANS, size: 17, fill: C.soft, ta: 'start' });
        o += g({ op: a2 }, s);
        const t0 = 12.2, sd = 4, tcur = 3 * seg(t, t0, t0 + sd);
        const cu = p(t, t0 - 0.2, t0 + 0.1) * (1 - p(t, t0 + sd, t0 + sd + 0.5)) * a2;
        o += on(cu, cursor(SX(tcur), 94, YB + 6, cu));
        const up = stairPts(ALLT, tcur, SX, YB, UB), dn = stairPts(SITO, tcur, SX, YB, UB);
        o += path(bandD(up, dn), { fill: C.B, fo: 0.3 * a2 }) + path(ptsD(dn) + `L${f(SX(tcur))} ${YB}L${f(SX(0))} ${YB}Z`, { fill: C.A, fo: 0.32 * a2 });
        o += path(ptsD(dn), { stroke: C.A, sw: 2.2, lj: 'round', op: a2 }) + path(ptsD(up), { stroke: C.ink, sw: 2.8, lj: 'round', op: a2 });
        ALL.forEach(([a, src]) => {
          const ts = t0 + (sd / 3) * a, u = p(t, ts, ts + 0.3, E.back);
          if (u > 0.004) o += arrDot(SX(a), Y1, 6.2 * u, a2, SCOL[src]);
        });
        /* i conteggi alla fine: 9 + 6 = 15, e la retta dei 5 al minuto */
        const bk = p(t, 16.4, 17.2) * a2;
        o += on(bk, vbrace(SX(3) + 12, YB - UB * 9, YB, C.A, bk) + vbrace(SX(3) + 12, YB - UB * 15, YB - UB * 9, C.B, bk) + tx(SX(3) + 28, YB - UB * 4.5 + 7, '9', { size: 24, fill: C.A, ta: 'start', op: bk }) + tx(SX(3) + 28, YB - UB * 12 + 7, '6', { size: 24, fill: C.B, ta: 'start', op: bk }));
        const lq = p(t, 17.4, 19.2, E.io) * a2;
        o += on(lq, path(`M${SX(0)} ${YB}L${f(lerp(SX(0), SX(3), lq))} ${f(lerp(YB, YB - UB * 15, lq))}`, { stroke: C.hi, sw: 3, da: '8 5', lc: 'round', op: a2 }));
        const l1 = p(t, 17.6, 18.2) * a2, l2 = p(t, 18.4, 19) * a2, l3 = p(t, 19.2, 19.8) * a2;
        o += on(l1, tx(96, 178, 'sito: 3 al minuto', { size: 20, fill: C.A, ta: 'start', op: l1 }));
        o += on(l2, tx(96, 206, 'app: 2 al minuto', { size: 20, fill: C.B, ta: 'start', op: l2 }));
        o += on(l3, tx(96, 234, 'insieme: 3 + 2 = 5', { size: 20, ta: 'start', op: l3 }));
      }

      /* capitolo 2, prima scena: la gara fra le due attese, da un istante fissato */
      const b1 = vis(t, 21.5, 36.6, 0.7, 0.8);
      if (b1 > 0.004) {
        const V = CLK(t), sn = SNOW(t);
        let s = '';
        for (const y of [YS, YA, YM]) s += ln(SX(0) - 12, y, SX(3) + 14, y, { stroke: C.soft, sw: 1.8 });
        for (let m = 0; m <= 3; m++) s += ln(SX(m), YM - 4, SX(m), YM + 4, { stroke: C.soft, sw: 1.6 }) + tx(SX(m), YM + 32, m, { ff: SANS, size: 17, fill: C.soft });
        s += tx(SX(3) + 28, YM + 32, 'min', { ff: SANS, size: 17, fill: C.soft, ta: 'start' });
        o += g({ op: b1 }, s + tag(YS, 'sito', '*λ*_1 = 3', C.A, 1) + tag(YA, 'app', '*λ*_2 = 2', C.B, 1) + tag(YM, 'tutti', '*λ* = 5', C.ink, 1));
        /* le gare: due barre che crescono insieme dall'istante s; l'altra sorgente arriverebbe dopo (tratteggio) */
        [[R1, 29.9], [R2, 36.2]].forEach(([r, tOut]) => {
          if (t < r.t0) return;
          const vr = Math.min(r.win, lerp(r.s, r.win, (t - r.t0) / (r.t1 - r.t0))), ro = (1 - p(t, tOut - 0.5, tOut)) * b1, ended = t >= r.t1;
          if (!(ro > 0.004)) return;
          [[YS, 0], [YA, 1]].forEach(([y, src]) => {
            const col = SCOL[src];
            o += rect(SX(r.s), y - 7, Math.max(0, SX(vr) - SX(r.s)), 14, { rx: 3, fill: col, fo: 0.45, stroke: col, sw: 1.4, op: ro });
            if (src !== r.ws && ended) {
              const gz = p(t, r.t1 + 0.2, r.t1 + 0.9);
              o += on(gz, rect(SX(r.win), y - 7, (SX(r.lose) - SX(r.win)) * gz, 14, { rx: 3, stroke: col, sw: 1.4, da: '4 3', op: ro * 0.8 }) + circ(SX(r.lose), y, 6.2, { stroke: col, sw: 1.8, da: '3 3', op: ro * gz }));
            }
          });
          o += rect(SX(r.s), YM - 7, Math.max(0, SX(vr) - SX(r.s)), 14, { rx: 3, fill: C.C, fo: 0.4, stroke: C.C, sw: 1.4, op: ro });
          if (ended) {
            const pg = p(t, r.t1, r.t1 + 0.9, E.lin);
            if (pg < 1) o += circ(SX(r.win), YM, 8 + 12 * pg, { stroke: C.hi, sw: 3, so: 1 - pg, op: ro });
            const who = r.ws ? 'viene dall’app' : 'viene dal sito', wc = SCOL[r.ws], wl = p(t, r.t1 + 0.5, r.t1 + 1.2) * ro;
            o += on(wl, tx(SX(r.win), YM + 56, who, { size: 20, fill: wc, op: wl }));
          }
        });
        /* i pallini già arrivati (≤ orologio), poi la scritta delle esponenziali */
        ALL.forEach(([a, src]) => {
          const u = p(V, a, a + 0.07, E.back);
          if (u < 0.004) return;
          o += arrDot(SX(a), src ? YA : YS, 6.2 * u, b1, SCOL[src]) + arrDot(SX(a), YM, 6.2 * u, b1, SCOL[src]);
        });
        const cu = p(t, 22.3, 22.9) * b1;
        o += on(cu, cursor(SX(sn), 106, YM + 10, cu) + tx(SX(sn), 98, 'adesso', { size: 19, op: cu }));
        const w1 = p(t, 27.2, 27.9) * (1 - p(t, 29.4, 29.9)) * b1, w2 = p(t, 28.3, 29) * (1 - p(t, 29.4, 29.9)) * b1;
        o += on(w1, tx(SX(R1.lose) + 22, YS - 14, 'attesa Exp(3)', { size: 19, fill: C.A, ta: 'start', op: w1 }) + tx(SX(R1.lose) + 22, YA - 14, 'attesa Exp(2)', { size: 19, fill: C.B, ta: 'start', op: w1 }));
        o += on(w2, tx(SX(R1.win) + 22, YM - 14, 'primo arrivo: Exp(5)', { size: 19, fill: C.C, ta: 'start', op: w2 }));
      }

      /* capitolo 2, seconda scena: venti gare, e chi vince */
      const b2 = vis(t, 36.2, 42, 0.5, 0.6);
      if (b2 > 0.004) {
        let n1 = 0, n0 = 0;
        GARE.forEach((w, i) => {
          const ts = 36.8 + 0.12 * i, u = p(t, ts, ts + 0.3, E.back), c = i % 5, r = Math.floor(i / 5);
          if (u < 0.004) return;
          if (w) n1++; else n0++;
          o += g({ tf: T(104 + c * 42, 132 + r * 42, u), op: b2 }, rect(-17, -17, 34, 34, { rx: 6, fill: w ? C.A : C.B, fo: 0.4, stroke: w ? C.A : C.B, sw: 1.8 }));
        });
        const ct = p(t, 36.9, 37.7) * b2;
        o += on(ct, tx(340, 150, 'vince il sito', { size: 22, fill: C.A, ta: 'start', op: ct }) + tx(560, 154, n1, { size: 34, fill: C.A, ta: 'end', op: ct }) + tx(340, 206, 'vince l’app', { size: 22, fill: C.B, ta: 'start', op: ct }) + tx(560, 210, n0, { size: 34, fill: C.B, ta: 'end', op: ct }) + tx(340, 250, 'su 20 gare', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: ct }));
        const fm = p(t, 39.6, 40.4) * b2;
        o += on(fm, pills(334, [{ s: '*λ*_1/(*λ*_1 + *λ*_2) = 3/5', op: fm }]));
      }

      /* capitolo 3, prima scena: sei finestre da 30 secondi, poi la legge Poisson(2,5) */
      const c1 = vis(t, 42.4, 55.9, 0.6, 0.8);
      if (c1 > 0.004) {
        const Y3 = lerp(204, 132, E.io(seg(t, 48.6, 49.5))), HB = 322, HX = (k) => 92 + 38 * k, HS = 440; // linea, base dell'istogramma, ascissa di k, scala
        const tw0 = 43.6, dw = 0.85, wj = (j) => seg(t, tw0 + j * dw, tw0 + (j + 1) * dw);
        let s = ln(SX(0) - 12, Y3, SX(3) + 14, Y3, { stroke: C.soft, sw: 1.8 });
        for (let m = 0; m <= 6; m++) s += ln(SX(m / 2), Y3 - (m % 2 ? 4 : 6), SX(m / 2), Y3 + (m % 2 ? 4 : 6), { stroke: C.soft, sw: 1.6 });
        for (let m = 0; m <= 3; m++) s += tx(SX(m), Y3 + 48, m, { ff: SANS, size: 17, fill: C.soft });
        s += tx(SX(3) + 28, Y3 + 48, 'min', { ff: SANS, size: 17, fill: C.soft, ta: 'start' });
        o += g({ op: c1 }, s);
        ALL.forEach(([a, src], i) => {
          const u = p(t, 42.9 + 0.04 * i, 43.3 + 0.04 * i, E.back);
          if (u > 0.004) o += arrDot(SX(a), Y3, 6.2 * u, c1, SCOL[src]);
        });
        const hw = (1 - p(t, 48.6, 49.2)) * c1;
        for (let j = 0; j < 6; j++) {
          const x0 = SX(0.5 * j), x1 = SX(0.5 * (j + 1)), u = wj(j), act = u > 0 && u < 1 ? 1 : 0;
          if (u <= 0) continue;
          o += rect(x0 + 1, Y3 - 22, x1 - x0 - 2, 44, { rx: 4, fill: C.hi, fo: act ? 0.28 : 0.08, stroke: C.hi, sw: act ? 2.2 : 1.2, da: '6 4', op: c1 });
          const cu = p(t, tw0 + j * dw + 0.25, tw0 + j * dw + 0.65, E.back);
          if (cu > 0.004) o += tx((x0 + x1) / 2, Y3 - 30, WCNT[j], { size: 28, fill: C.ink, op: c1 * Math.min(1, cu) });
          if (act) o += brace(x0 + 2, x1 - 2, Y3 + 26, C.hi, hw) + tx((x0 + x1) / 2, Y3 + 48, '30 s', { ff: SANS, size: 17, fill: C.soft, op: hw });
        }
        /* la legge del conteggio in 30 secondi: Poisson(2,5) */
        const hb = p(t, 49.3, 50);
        if (hb > 0.004) {
          let ax = ln(HX(0) - 22, HB, HX(10) + 22, HB, { stroke: C.soft, sw: 1.8 });
          for (let k = 0; k <= 10; k++) ax += tx(HX(k), HB + 22, k, { ff: SANS, size: 17, fill: C.soft });
          o += g({ op: hb * c1 }, ax) + tx(HX(10) + 22, HB + 22, 'ordini', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: hb * c1 });
          for (let k = 0; k <= 10; k++) {
            const u = p(t, 49.7 + 0.1 * k, 50.4 + 0.1 * k, E.out), h = P25[k] * HS * u, z = k === 0 ? p(t, 51.4, 52) : 0;
            if (h > 0.4) o += rect(HX(k) - 15, HB - h, 30, h, { rx: 2, fill: z > 0.5 ? C.hi : C.A, fo: z > 0.5 ? 0.8 : 0.4, stroke: z > 0.5 ? C.hi : C.A, sw: 1.4, op: c1 });
          }
          const pl = p(t, 50.4, 51.1) * c1;
          o += on(pl, tx(332, 224, 'Poisson(2,5)', { size: 24, fill: C.A, ta: 'start', op: pl }));
          const z0 = p(t, 51.6, 52.4) * c1, z1 = p(t, 53.6, 54.4) * c1, y0 = HB - P25[0] * HS - 6, y1 = HB - P25[2] * HS - 8;
          o += on(z0, rect(332, 240, 15, 15, { rx: 3, fill: C.hi, fo: 0.8, stroke: C.hi, sw: 1.4, op: z0 }) + tx(356, 255, 'nessuno: *e*^{−2,5} = 0,0821', { size: 22, ta: 'start', op: z0 }) + brace(HX(0) - 15, HX(0) + 15, y0, C.hi, z0, -1));
          o += on(z1, rect(332, 270, 15, 15, { rx: 3, fill: C.A, fo: 0.4, stroke: C.A, sw: 1.4, op: z1 }) + tx(356, 285, 'almeno uno: 0,9179', { size: 22, ta: 'start', op: z1 }) + brace(HX(1) - 15, HX(10) + 15, y1, C.A, z1, -1));
        }
      }

      /* capitolo 3, seconda scena: il prossimo ordine, 2 celle su 5 */
      const c2 = vis(t, 55.6, 60.5, 0.5, 0.01);
      if (c2 > 0.004) {
        const CX = (i) => 161 + 66 * i + 27, CY = 186;
        const FL = [1, 4, 0, 2, 3, 1, 4, 0, 3, 4]; // la cella accesa, una dopo l'altra: si ferma sull'app
        const ft = seg(t, 56.6, 58), fi = Math.min(FL.length - 1, Math.floor(ft * FL.length)), lit = ft >= 1 ? 4 : FL[fi];
        for (let i = 0; i < 5; i++) {
          const col = i < 3 ? C.A : C.B, u = p(t, 55.9 + 0.1 * i, 56.5 + 0.1 * i, E.back), on1 = i === lit && t >= 56.6 ? 1 : 0;
          if (u > 0.004) o += g({ tf: T(CX(i), CY, u), op: c2 }, rect(-27, -27, 54, 54, { rx: 9, fill: col, fo: on1 ? 0.85 : 0.35, stroke: col, sw: on1 ? 3.2 : 1.8 }));
        }
        const fin = p(t, 58, 58.6, E.back);
        o += on(fin, circ(CX(4), CY, 38, { stroke: C.hi, sw: 3.4, op: fin * c2 }) + tx(CX(4), CY - 46, 'il prossimo ordine', { ff: SANS, size: 17, fill: C.soft, op: fin * c2 }));
        const bl = p(t, 56.6, 57.3) * c2;
        o += on(bl, brace(CX(0) - 27, CX(2) + 27, CY + 38, C.A, bl) + tx(CX(1), CY + 68, 'sito: 3', { size: 22, fill: C.A, op: bl }) + brace(CX(3) - 27, CX(4) + 27, CY + 38, C.B, bl) + tx((CX(3) + CX(4)) / 2, CY + 68, 'app: 2', { size: 22, fill: C.B, op: bl }));
        const pf = p(t, 58.7, 59.4) * c2;
        o += on(pf, pills(320, [{ s: '*P*(app) = *λ*_2/(*λ*_1 + *λ*_2) = 2/5 = 0,4', op: pf }]));
      }
      return o;
    },
  });

  /* ======================================================================
     4.40 · Assottigliamento: ogni veicolo del casello è un camion con probabilità 0,02
     ====================================================================== */
  const QX = (u) => 120 + 440 * u; // frazione di minuto (0…1) → ascissa
  const VEH = (() => { // un minuto di traffico: 100 veicoli, attese esponenziali di parametro 100
    const a = [];
    let x = 0;
    for (let i = 0; ; i++) {
      x += -Math.log(1 - rnd(1136 * 1000 + i)) / 100;
      if (x > 1) break;
      a.push(x);
    }
    return a;
  })();
  const ISTR = VEH.map((_, i) => rnd(1136 * 7 + i + 500000) < 0.02); // la moneta di ogni veicolo: true = camion
  const YT = 140, YK = 204, YC = 268; // quote: tutti i veicoli, camion, auto
  const PO2 = Array.from({ length: 21 }, (_, k) => poiP(k, 2));
  const B100 = Array.from({ length: 21 }, (_, k) => binP(100, k, 0.02));
  const B500 = Array.from({ length: 21 }, (_, k) => binP(500, k, 0.02));

  PV.add('assottigliamento', {
    sec: '4.40',
    short: 'Assottigliamento: filtrare un flusso',
    title: 'Assottigliamento: filtrando un flusso di Poisson si ottengono due flussi di Poisson indipendenti',
    alt: 'Animazione: al casello passano 100 veicoli al minuto; ogni veicolo, con una moneta, è un camion con probabilità 0,02 e scende sulla linea dei camion, altrimenti su quella delle auto. I camion sono un flusso di Poisson di intensità 2 al minuto e le auto di 98, e i due flussi sono indipendenti. In un minuto almeno un camion passa con probabilità 1 − e^−2 = 0,8647. Sapere che sono passate 90 auto non cambia la legge dei camion, Poisson(2); sapere che i veicoli in tutto sono 100 la cambia in Bin(100; 0,02), e con 500 in tutto in Bin(500; 0,02).',
    dur: 57,
    poster: 13.5,
    chap: [[0, 'Una moneta per ogni veicolo'], [18.5, 'Due flussi di Poisson'], [28.5, 'Le auto, o il totale?']],
    caps: [
      [0, 'Un casello riceve 100 veicoli al minuto, come un processo di Poisson. Guardiamo un minuto.'],
      [6, 'Una moneta decide per ogni veicolo, indipendentemente dagli altri: camion con probabilità 0,02.'],
      [12, 'I camion sono un processo di Poisson di intensità 100 × 0,02 = 2 al minuto, le auto di 98.'],
      [18.5, 'In un minuto il numero di camion è Poisson(2): nessun camion con probabilità *e*^{−2} = 0,1353.'],
      [24, 'Quindi almeno un camion passa con probabilità 1 − *e*^{−2} = 0,8647.'],
      [28.5, 'La parte sorprendente è l’indipendenza. Se so che sono passate 90 auto, i camion restano Poisson(2).'],
      [35, 'La probabilità di nessun camion resta 0,1353: le auto non dicono nulla sui camion.'],
      [40.2, 'Se so invece che in tutto sono passati 100 veicoli, i camion sono Bin(100; 0,02).'],
      [45.7, 'La risposta cambia: *P*(nessun camion) = 0,98^{100} = 0,1326.'],
      [49.7, 'Con 500 veicoli in tutto i camion sono Bin(500; 0,02), e *P*(nessuno) = 0,98^{500} = 0,00004.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 18.2, 'Una moneta per ogni veicolo', 'camion con probabilità *p* = 0,02, auto con 1 − *p*');
      o += heading(t, 18.9, 28.2, 'Quanti camion in un minuto?', 'Poisson(*pλ*) con *pλ* = 2');
      o += heading(t, 28.9, 57.6, 'Che cosa cambia se so qualcosa?', 'il numero di camion in un minuto');

      /* capitolo 1: i veicoli scendono su due linee, camion e auto */
      const a1 = vis(t, 0.3, 18.6, 0.6, 0.8);
      if (a1 > 0.004) {
        let s = '';
        for (const y of [YT, YK, YC]) s += ln(QX(0) - 12, y, QX(1) + 12, y, { stroke: C.soft, sw: 1.8 });
        [[0, '0'], [0.5, '30 s'], [1, '1 min']].forEach(([u, l]) => (s += ln(QX(u), YC - 4, QX(u), YC + 4, { stroke: C.soft, sw: 1.6 }) + tx(QX(u), YC + 32, l, { ff: SANS, size: 17, fill: C.soft })));
        o += g({ op: a1 }, s);
        const lg = p(t, 0.5, 1.3) * a1;
        o += on(lg, tx(QX(0) - 20, YT - 4, 'veicoli', { size: 20, ta: 'end', op: lg }) + tx(QX(0) - 20, YT + 17, '*λ* = 100', { size: 17, ta: 'end', op: lg }) + tx(QX(0) - 20, YK - 4, 'camion', { size: 20, fill: C.A, ta: 'end', op: lg }) + tx(QX(0) - 20, YK + 17, '*p* = 0,02', { size: 17, fill: C.A, ta: 'end', op: lg }) + tx(QX(0) - 20, YC - 4, 'auto', { size: 20, fill: C.B, ta: 'end', op: lg }) + tx(QX(0) - 20, YC + 17, '1 − *p* = 0,98', { size: 17, fill: C.B, ta: 'end', op: lg }));
        const ta = 1.6, da = 4.4, tb = 6.4, db = 5; // prima passata: arrivano i veicoli; seconda: la moneta li smista
        const tcur = t < tb - 0.3 ? seg(t, ta, ta + da) : seg(t, tb, tb + db);
        const cu = (p(t, ta - 0.2, ta + 0.1) * (1 - p(t, ta + da, ta + da + 0.4)) + p(t, tb - 0.2, tb + 0.1) * (1 - p(t, tb + db, tb + db + 0.5))) * a1;
        o += on(cu, cursor(QX(tcur), 116, t < tb - 0.3 ? YT + 16 : YC + 12, cu));
        let nAll = 0, nCar = 0, nTr = 0;
        VEH.forEach((a, i) => {
          const ts = ta + da * a, u = p(t, ts, ts + 0.1, E.lin);
          if (u <= 0) return;
          nAll++;
          o += ln(QX(a), YT - 8, QX(a), YT + 8, { stroke: C.soft, sw: 2, op: a1 * 0.6 * u });
          const tf = tb + db * a;
          if (ISTR[i]) {
            const fl = p(t, tf + 0.5, tf + 1.4, E.io), yy = lerp(YT, YK, fl);
            if (fl > 0) { if (fl >= 1) nTr++; o += ln(QX(a), YT + 10, QX(a), yy - 8, { stroke: C.A, sw: 1.2, da: '2 4', so: 0.6, op: a1 }) + arrDot(QX(a), yy, 7.5, a1, C.A); }
          } else {
            const fl = p(t, tf + 0.1, tf + 0.6, E.io);
            if (fl > 0) { if (fl >= 1) nCar++; o += ln(QX(a), lerp(YT, YC, fl) - 7, QX(a), lerp(YT, YC, fl) + 7, { stroke: C.B, sw: 2.2, op: a1 }); }
          }
        });
        const ct = p(t, 1.8, 2.4) * a1;
        o += on(ct, tx(QX(1) + 22, YT + 8, nAll, { size: 24, ta: 'start', op: ct }) + tx(QX(1) + 22, YK + 8, nTr, { size: 24, fill: C.A, ta: 'start', op: ct }) + tx(QX(1) + 22, YC + 8, nCar, { size: 24, fill: C.B, ta: 'start', op: ct }));
        const pm = vis(t, 6.2, 11.8, 0.5, 0.5) * a1, pr = p(t, 12.4, 13.1) * a1;
        o += on(pm, pills(98, [{ s: 'ogni veicolo: camion con probabilità *p* = 0,02', op: pm }]));
        o += on(pr, pills(340, [{ s: '100 × 0,02 = 2 camion', col: C.A, op: pr }, { s: '100 × 0,98 = 98 auto', col: C.B, op: pr }]));
      }

      /* capitolo 2: i camion in un minuto sono Poisson(2) */
      const a2 = vis(t, 18.6, 28.8, 0.7, 0.8);
      if (a2 > 0.004) {
        const Y2 = 122, HB = 318, HX = (k) => 120 + 44 * k, HS = 520;
        let s = ln(QX(0) - 12, Y2, QX(1) + 12, Y2, { stroke: C.soft, sw: 1.8 });
        [[0, '0'], [1, '1 min']].forEach(([u, l]) => (s += ln(QX(u), Y2 - 4, QX(u), Y2 + 4, { stroke: C.soft, sw: 1.6 }) + tx(QX(u), Y2 + 30, l, { ff: SANS, size: 17, fill: C.soft })));
        o += g({ op: a2 }, s + tx(QX(0) - 20, Y2 - 4, 'camion', { size: 20, fill: C.A, ta: 'end' }) + tx(QX(0) - 20, Y2 + 17, '*pλ* = 2', { size: 17, fill: C.A, ta: 'end' }) + tx(QX(1) + 22, Y2 + 8, 2, { size: 24, fill: C.A, ta: 'start' }));
        VEH.forEach((a, i) => { if (ISTR[i]) o += arrDot(QX(a), Y2, 7.5, a2, C.A); });
        let ax = ln(HX(0) - 24, HB, HX(9) + 24, HB, { stroke: C.soft, sw: 1.8 });
        for (let k = 0; k <= 9; k++) ax += tx(HX(k), HB + 22, k, { ff: SANS, size: 17, fill: C.soft });
        const hb = p(t, 19.4, 20.1) * a2;
        o += g({ op: hb }, ax + tx(HX(9) + 28, HB + 22, 'camion', { ff: SANS, size: 17, fill: C.soft, ta: 'start' }));
        for (let k = 0; k <= 9; k++) {
          const u = p(t, 19.8 + 0.1 * k, 20.5 + 0.1 * k, E.out), h = PO2[k] * HS * u, z = k === 0 ? p(t, 22, 22.6) : 0;
          if (h > 0.4) o += rect(HX(k) - 17, HB - h, 34, h, { rx: 2, fill: z > 0.5 ? C.hi : C.A, fo: z > 0.5 ? 0.8 : 0.4, stroke: z > 0.5 ? C.hi : C.A, sw: 1.4, op: a2 });
        }
        const pl = p(t, 20.8, 21.5) * a2, z0 = p(t, 22.4, 23.2) * a2, z1 = p(t, 24.4, 25.2) * a2, y0 = HB - PO2[0] * HS - 6, y1 = HB - PO2[1] * HS - 8;
        o += on(pl, tx(330, 196, 'Poisson(2)', { size: 24, fill: C.A, ta: 'start', op: pl }));
        o += on(z0, rect(330, 214, 15, 15, { rx: 3, fill: C.hi, fo: 0.8, stroke: C.hi, sw: 1.4, op: z0 }) + tx(354, 229, 'nessuno: *e*^{−2} = 0,1353', { size: 20, ta: 'start', op: z0 }) + brace(HX(0) - 17, HX(0) + 17, y0, C.hi, z0, -1));
        o += on(z1, rect(330, 246, 15, 15, { rx: 3, fill: C.A, fo: 0.4, stroke: C.A, sw: 1.4, op: z1 }) + tx(354, 261, 'almeno uno: 1 − *e*^{−2} = 0,8647', { size: 20, ta: 'start', op: z1 }) + brace(HX(1) - 17, HX(9) + 17, y1, C.A, z1, -1));
      }

      /* capitolo 3: a sinistra la legge dei camion senza informazioni, a destra quella che si ottiene sapendo qualcosa */
      const a3 = vis(t, 28.8, 57.8, 0.7, 0.01);
      if (a3 > 0.004) {
        const BB = 290, PX0 = [38, 342], PIT = 13, PS = 540, T1 = 31.2, T2 = 40.6, T3 = 50.2;
        const bx = (pi, k) => PX0[pi] + PIT * k + PIT / 2;
        /* un pannello: colonne k = 0…20 con le altezze h(k) (probabilità); la colonna 0 è dorata */
        const panel = (pi, h, op) => {
          let r = ln(PX0[pi] - 4, BB, PX0[pi] + PIT * 21 + 4, BB, { stroke: C.soft, sw: 1.8 });
          for (let k = 0; k <= 20; k += 5) r += ln(bx(pi, k), BB, bx(pi, k), BB + 5, { stroke: C.soft, sw: 1.6 }) + tx(bx(pi, k), BB + 24, k, { ff: SANS, size: 17, fill: C.soft });
          for (let k = 0; k <= 20; k++) {
            const hh = h(k) * PS;
            if (hh > 0.4) r += rect(bx(pi, k) - 5, BB - hh, 10, hh, { rx: 1.5, fill: k === 0 ? C.hi : C.A, fo: k === 0 ? 0.85 : 0.4, stroke: k === 0 ? C.hi : C.A, sw: 1.2 });
          }
          return g({ op }, r);
        };
        const gl = (k) => PO2[k] * p(t, 29.3 + 0.05 * k, 30 + 0.05 * k, E.out);
        const lp = p(t, 29.2, 29.9) * a3;
        o += on(lp, pills(112, [{ s: 'nessuna informazione', op: lp }], 174) + panel(0, gl, lp) + tx(236, 172, 'Poisson(2)', { size: 22, fill: C.A, op: lp }));
        /* il pannello di destra: tre momenti, 90 auto, 100 in tutto, 500 in tutto */
        const rp = p(t, T1, T1 + 0.7) * a3;
        if (rp > 0.004) {
          const m2 = E.io(seg(t, T2 + 0.4, T2 + 1.8)), m3 = E.io(seg(t, T3 + 0.4, T3 + 2));
          const hr = (k) => (t < T2 ? PO2[k] * p(t, T1 + 0.2 + 0.05 * k, T1 + 0.9 + 0.05 * k, E.out) : t < T3 ? lerp(PO2[k], B100[k], m2) : lerp(B100[k], B500[k], m3));
          o += panel(1, hr, rp);
          const i1 = vis(t, T1, T2 - 0.1, 0.5, 0.4) * a3, i2 = vis(t, T2 + 0.1, T3 - 0.1, 0.5, 0.4) * a3, i3 = vis(t, T3 + 0.1, 57.8, 0.5, 0.01) * a3;
          o += on(i1, pills(112, [{ s: 'so che: 90 auto', col: C.B, op: i1 }], 478));
          o += on(i2, pills(112, [{ s: 'so che: 100 veicoli in tutto', op: i2 }], 478));
          o += on(i3, pills(112, [{ s: 'so che: 500 veicoli in tutto', op: i3 }], 478));
          const l1 = vis(t, T1 + 1.4, T2 + 0.5, 0.5, 0.4) * a3, l2 = vis(t, T2 + 0.9, T3 + 0.5, 0.5, 0.4) * a3, l3 = vis(t, T3 + 1.2, 57.8, 0.5, 0.01) * a3;
          o += on(l1, tx(540, 172, 'Poisson(2)', { size: 22, fill: C.A, op: l1 }));
          o += on(l2, tx(540, 172, 'Bin(100; 0,02)', { size: 22, fill: C.A, op: l2 }));
          o += on(l3, tx(540, 172, 'Bin(500; 0,02)', { size: 22, fill: C.A, op: l3 }));
        }
        /* i numeri: la probabilità di nessun camion, e il segno fra i due pannelli */
        const rl = p(t, 29.8, 30.6) * a3;
        o += on(rl, tx(174, 346, '*P*(nessuno) = *e*^{−2} = 0,1353', { size: 20, op: rl }));
        const r1 = vis(t, 35, T2 + 0.4, 0.5, 0.4) * a3, r2 = vis(t, 43.2, T3 + 0.4, 0.5, 0.4) * a3, r3 = vis(t, 53.8, 57.8, 0.5, 0.01) * a3;
        o += on(r1, tx(478, 346, '*P*(nessuno) = *e*^{−2} = 0,1353', { size: 20, op: r1 }));
        o += on(r2, tx(478, 346, '*P*(nessuno) = 0,98^{100} = 0,1326', { size: 20, op: r2 }));
        o += on(r3, tx(478, 346, '*P*(nessuno) = 0,98^{500} = 0,00004', { size: 20, op: r3 }));
        const s1 = vis(t, 35.3, T2 + 0.3, 0.5, 0.4) * a3, s2 = vis(t, 44.4, 57.8, 0.5, 0.01) * a3;
        o += on(s1, tx(326, 200, '=', { size: 40, fill: OK, op: s1 }));
        o += on(s2, tx(326, 200, '≠', { size: 40, fill: NO, op: s2 }));
      }
      return o;
    },
  });

  /* ======================================================================
     4.41 · Dato il numero di arrivi, dove cadono? Punti uniformi, messi in ordine
     ====================================================================== */
  /* i giorni sono veri: processo di Poisson (attese esponenziali), tenuti solo quelli con il numero di telefonate voluto */
  const DAYS1 = (() => { // 48 giorni con una sola telefonata nell'ora (minuti dalle 14:00)
    const out = [];
    for (let d = 0; out.length < 48; d++) {
      const w1 = -60 * Math.log(1 - rnd(971 * 100000 + 2 * d)), w2 = -60 * Math.log(1 - rnd(971 * 100000 + 2 * d + 1));
      if (w1 <= 60 && w1 + w2 > 60) out.push(w1);
    }
    return out;
  })();
  const DAYS3 = (() => { // 13 giorni con 3 telefonate nell'ora
    const out = [];
    for (let d = 0; out.length < 13; d++) {
      const a = [];
      let x = 0;
      for (let i = 0; i < 12; i++) {
        x += -20 * Math.log(1 - rnd(9 * 100000 + 20 * d + i));
        if (x > 60) break;
        a.push(x);
      }
      if (a.length === 3) out.push(a);
    }
    return out;
  })();
  const UNI3 = Array.from({ length: 5 }, (_, d) => [0, 1, 2].map((i) => 60 * rnd(128 * 1000 + 3 * d + i)).sort((x, y) => x - y)); // 3 punti uniformi, ordinati
  const X1 = (m) => 76 + 8.6 * m; // minuti dalle 14:00 → ascissa (scena dei giorni con un solo arrivo)
  const STK = (() => { // posto di ogni giorno nella pila: colonna da 5 minuti e livello
    const cnt = Array(12).fill(0);
    return DAYS1.map((m) => { const b = Math.min(11, Math.floor(m / 5)); return { b, j: cnt[b]++ }; });
  })();
  const T1 = (i) => (i < 4 ? [2.6, 3.7, 4.7, 5.6][i] : 6.3 + 0.16 * (i - 4)); // quando arriva il giorno i
  const ORE = [[0, '14:00'], [15, '14:15'], [30, '14:30'], [45, '14:45'], [60, '15:00']];
  const BIN3 = [27 / 64, 27 / 64, 9 / 64, 1 / 64];

  PV.add('condpunti', {
    sec: '4.41',
    short: 'Dato il numero di arrivi, dove cadono?',
    title: 'Dato il numero di arrivi in un intervallo, gli istanti sono punti uniformi messi in ordine',
    alt: 'Animazione: tra i giorni in cui il registro del centralino riporta una sola telefonata nell’ora 14:00–15:00, i pallini che segnano l’ora si dispongono in modo uniforme, e nel primo quarto d’ora ne cade circa 1/4. Con 3 telefonate, gli istanti sono 3 punti lanciati a caso sull’ora e messi in ordine, e i giorni del processo non si distinguono da 3 punti uniformi. Il numero di telefonate nel primo quarto d’ora è Bin(3; 1/4): esattamente una con probabilità 27/64 = 0,4219, tutte e tre con 1/64.',
    dur: 57.5,
    poster: 17.05,
    chap: [[0, 'Un solo arrivo: dove cade?'], [18, 'Tre arrivi, tre punti a caso'], [37, 'Quanti nel primo quarto d’ora?']],
    caps: [
      [0, 'Il registro dell’ora 14:00–15:00 riporta una sola telefonata. A che ora è arrivata?'],
      [5.5, 'Guardo tanti giorni così: ogni pallino è la telefonata di un giorno, a un’ora diversa.'],
      [11.5, 'Si dispongono in modo uniforme: nel primo quarto d’ora ne cade 1/4, qualunque sia l’intensità.'],
      [18, 'Se il registro ne riporta 3: tre punti scelti a caso, indipendenti, uniformi sull’ora.'],
      [24.5, 'Li metto in ordine: il primo a sinistra è *T*_1, poi *T*_2 e *T*_3, gli istanti di arrivo.'],
      [30.5, 'Nei giorni con 3 telefonate il processo ha la stessa legge: non si distingue da 3 punti a caso.'],
      [37, 'Se il registro ne riporta 3, quante cadono nel primo quarto d’ora? Cambia da giorno a giorno.'],
      [43.5, 'Ogni telefonata cade lì con probabilità 15/60 = 1/4, indipendentemente: il conteggio è Bin(3; 1/4).'],
      [50.5, 'Esattamente una: 3 × 1/4 × (3/4)^{2} = 27/64 = 0,4219. Tutte e tre: (1/4)^{3} = 1/64.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 17.7, 'Un solo arrivo: dove cade?', 'tanti giorni con una sola telefonata');
      o += heading(t, 18.4, 36.7, 'Tre arrivi: tre punti a caso', 'dato *N**_t* = 3');
      o += heading(t, 37.4, 58, 'Quanti nel primo quarto d’ora?', 'dato *N**_t* = 3');

      /* capitolo 1: un giorno dopo l'altro, ogni telefonata unica cade a un'ora diversa e i pallini si impilano */
      const a1 = vis(t, 0.3, 18.1, 0.6, 0.8);
      if (a1 > 0.004) {
        const YA1 = 304, LV = (j) => 284 - 13 * j;
        let s = ln(X1(0) - 12, YA1, X1(60) + 12, YA1, { stroke: C.soft, sw: 1.8 });
        for (let m = 0; m <= 60; m += 5) s += ln(X1(m), YA1 - (m % 15 ? 3 : 6), X1(m), YA1 + (m % 15 ? 3 : 6), { stroke: C.soft, sw: m % 15 ? 1.2 : 1.6 });
        for (const [m, l] of ORE) s += tx(X1(m), YA1 + 30, l, { ff: SANS, size: 17, fill: C.soft });
        o += g({ op: a1 }, s);
        const rg = vis(t, 0.8, 12.2, 0.5, 0.6) * a1;
        o += on(rg, pills(100, [{ s: 'registro 14:00–15:00: una sola telefonata', op: rg }]));
        let nd = 0;
        DAYS1.forEach((m, i) => {
          const ts = T1(i), u = p(t, ts, ts + 0.3, E.back), fd = i < 4 ? 0.9 : 0.42, fl = p(t, ts + 0.35, ts + 0.35 + fd, E.io);
          if (u < 0.004) return;
          nd++;
          const { b, j } = STK[i], bx = X1(5 * b + 2.5), by = LV(j);
          o += ln(X1(m), YA1 - 5, X1(m), YA1 + 5, { stroke: C.B, sw: 1.4, so: 0.45, op: a1 * fl });
          if (fl < 1) { const [x, y] = arc(X1(m), YA1 - 8, bx, by, fl, 22); o += arrDot(x, y, 6.4 * Math.min(1, u), a1); } else o += arrDot(bx, by, 6.2, a1);
        });
        const cn = p(t, 2.6, 3.2) * a1;
        o += on(cn, tx(X1(60) + 12, 150, 'giorno ' + nd, { size: 20, fill: C.soft, ta: 'end', op: cn }));
        /* la densità piatta, il primo quarto d'ora */
        const fy = LV(3) - 6.5, fl1 = p(t, 13.2, 14.2) * a1, qb = p(t, 14.6, 15.4) * a1, qn = p(t, 15.2, 16) * a1, ci = p(t, 16.6, 17.4) * a1;
        o += on(fl1, ln(X1(0), fy, X1(60), fy, { stroke: C.hi, sw: 2.6, da: '8 5', lc: 'round', op: fl1 }) + tx(X1(34), fy - 10, 'uniforme', { size: 20, op: fl1 }));
        o += on(qb, rect(X1(0), 190, X1(15) - X1(0), YA1 - 190, { rx: 4, fill: C.hi, fo: 0.2, stroke: C.hi, sw: 2, da: '6 4', op: qb }));
        o += on(qn, tx((X1(0) + X1(15)) / 2, 178, 'primo quarto d’ora: 12 su 48 = 1/4', { size: 20, ta: 'start', op: qn }));
        o += on(ci, pills(100, [{ s: 'qualunque sia l’intensità *λ*', op: ci }]));
      }

      /* capitolo 2, prima scena: tre punti a caso, poi in ordine */
      const a2 = vis(t, 18.2, 31.2, 0.6, 0.8);
      if (a2 > 0.004) {
        const YA2 = 232, PTS = [[41, C.A], [9, C.B], [27, C.C]]; // l'ordine di lancio e i colori
        let s = ln(X1(0) - 12, YA2, X1(60) + 12, YA2, { stroke: C.soft, sw: 1.8 });
        for (let m = 0; m <= 60; m += 5) s += ln(X1(m), YA2 - (m % 15 ? 3 : 6), X1(m), YA2 + (m % 15 ? 3 : 6), { stroke: C.soft, sw: m % 15 ? 1.2 : 1.6 });
        for (const [m, l] of ORE) s += tx(X1(m), YA2 + 30, l, { ff: SANS, size: 17, fill: C.soft });
        o += g({ op: a2 }, s);
        const order = [1, 2, 0]; // U_2 è il primo a sinistra, poi U_3, poi U_1
        PTS.forEach(([m, col], k) => {
          const t0 = 19.4 + 1.5 * k, fall = p(t, t0, t0 + 0.9, E.lin), land = fall >= 1 ? p(t, t0 + 0.9, t0 + 1.5, E.lin) : 0;
          if (fall <= 0) return;
          const hop = 12 * Math.sin(Math.PI * seg(t, 26 + 0.25 * order.indexOf(k), 26.6 + 0.25 * order.indexOf(k))), y = lerp(128, YA2, E.acc(fall)) - (land > 0 ? 26 * Math.sin(Math.PI * land) * (1 - land) : 0) - hop;
          o += arrDot(X1(m), y, 9, a2, col);
          const lu = p(t, t0 + 1.0, t0 + 1.5) * (1 - p(t, 25.4, 26)) * a2, lt = p(t, 26, 26.7) * a2;
          o += on(lu, tx(X1(m), YA2 - 26, '*U*_' + (k + 1), { size: 24, fill: col, op: lu }));
          o += on(lt, tx(X1(m), YA2 - 26, '*T*_' + (order.indexOf(k) + 1), { size: 24, fill: col, op: lt }));
        });
        const nt = p(t, 19.2, 20) * (1 - p(t, 24.2, 24.8)) * a2, ot = p(t, 25.4, 26.2) * a2;
        o += on(nt, pills(104, [{ s: '3 punti a caso, indipendenti e uniformi su (0, *t*)', op: nt }]));
        o += on(ot, pills(104, [{ s: 'in ordine: *T*_1 < *T*_2 < *T*_3', op: ot }]));
        const ar = p(t, 26.8, 27.8) * a2;
        o += on(ar, tx(320, 340, 'sono gli istanti di arrivo del processo', { ff: SANS, size: 17, fill: C.soft, op: ar }));
      }

      /* capitolo 2, seconda scena: i giorni del processo e i punti a caso non si distinguono */
      const a3 = vis(t, 30.8, 37.1, 0.6, 0.7);
      if (a3 > 0.004) {
        const XL = (m) => 48 + 4.2 * m, XR = (m) => 340 + 4.2 * m, RY = (i) => 140 + 30 * i;
        [[XL, DAYS3, C.B, 'il processo (giorni con 3 arrivi)', 174], [XR, UNI3, C.A, '3 punti a caso, in ordine', 466]].forEach(([X, data, col, lab, cx], pi) => {
          const pt = p(t, 31.2 + 0.4 * pi, 31.9 + 0.4 * pi) * a3;
          o += on(pt, tx(cx, 110, lab, { size: 19, op: pt }));
          for (let i = 0; i < 5; i++) {
            const u = p(t, 31.8 + 0.4 * i + 0.2 * pi, 32.4 + 0.4 * i + 0.2 * pi) * a3;
            if (u < 0.004) continue;
            o += ln(X(0), RY(i), X(60), RY(i), { stroke: C.soft, sw: 1.2, op: u * 0.7 }) + ln(X(0), RY(i) - 5, X(0), RY(i) + 5, { stroke: C.soft, sw: 1.4, op: u }) + ln(X(60), RY(i) - 5, X(60), RY(i) + 5, { stroke: C.soft, sw: 1.4, op: u });
            data[i].forEach((m) => (o += arrDot(X(m), RY(i), 5.6, u, col)));
          }
          o += on(pt, tx(X(0) - 6, 296, '14:00', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: pt }) + tx(X(60) + 6, 296, '15:00', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: pt }));
        });
        const eq = p(t, 34.6, 35.4) * a3;
        o += on(eq, pills(336, [{ s: 'stessa legge: non si distinguono', icon: 'ok', col: OK, op: eq, u: p(t, 34.9, 35.6, E.lin) }]));
      }

      /* capitolo 3, prima scena: otto giorni con 3 telefonate, e quante cadono nel primo quarto d'ora */
      const a4 = vis(t, 37.1, 45.6, 0.6, 0.8);
      if (a4 > 0.004) {
        const X3 = (m) => 70 + 8.4 * m, RY3 = (i) => 122 + 22.5 * i, AX3 = 296;
        const qb = p(t, 37.5, 38.3) * a4;
        o += on(qb, rect(X3(0), 106, X3(15) - X3(0), AX3 - 106, { rx: 4, fill: C.hi, fo: 0.2, stroke: C.hi, sw: 2, da: '6 4', op: qb }) + tx(X3(0), 98, 'primo quarto d’ora', { size: 19, ta: 'start', op: qb }));
        let s = ln(X3(0) - 10, AX3, X3(60) + 10, AX3, { stroke: C.soft, sw: 1.8 });
        for (const [m, l] of ORE) s += ln(X3(m), AX3 - 4, X3(m), AX3 + 5, { stroke: C.soft, sw: 1.6 }) + tx(X3(m), AX3 + 26, l, { ff: SANS, size: 17, fill: C.soft });
        o += g({ op: a4 * p(t, 37.4, 38) }, s);
        for (let i = 0; i < 8; i++) {
          const t0 = 38.1 + 0.62 * i, u = p(t, t0, t0 + 0.4) * a4, d = DAYS3[5 + i], c = d.filter((m) => m < 15).length;
          if (u < 0.004) continue;
          o += ln(X3(0), RY3(i), X3(60), RY3(i), { stroke: C.soft, sw: 1.2, op: 0.7 * u });
          d.forEach((m, k) => { const pu = p(t, t0 + 0.15 + 0.12 * k, t0 + 0.5 + 0.12 * k, E.back); if (pu > 0.004) o += circ(X3(m), RY3(i), 5.6 * pu, { fill: C.B, stroke: m < 15 ? C.ink : C.paper, sw: m < 15 ? 1.8 : 1.2, op: a4 }); });
          const cu = p(t, t0 + 0.6, t0 + 1, E.back) * a4;
          o += on(cu, tx(X3(60) + 34, RY3(i) + 7, c, { size: 22, op: cu }));
        }
        const cl = p(t, 38.8, 39.6) * a4;
        o += on(cl, tx(X3(60) + 34, 98, 'quante', { ff: SANS, size: 17, fill: C.soft, op: cl }));
      }

      /* capitolo 3, seconda scena: la legge del conteggio, Bin(3; 1/4) */
      const a5 = vis(t, 45, 58, 0.7, 0.01);
      if (a5 > 0.004) {
        const BX = (k) => 78 + 76 * k, BB = 296, BS = 300;
        let s = ln(BX(0) - 36, BB, BX(3) + 36, BB, { stroke: C.soft, sw: 1.8 });
        for (let k = 0; k <= 3; k++) s += tx(BX(k), BB + 24, k, { ff: SANS, size: 17, fill: C.soft });
        s += tx((BX(0) + BX(3)) / 2, BB + 48, 'telefonate nel primo quarto d’ora', { ff: SANS, size: 17, fill: C.soft });
        const ab = p(t, 45.4, 46) * a5;
        o += on(ab, g({ op: ab }, s));
        const FR = ['27/64', '27/64', '9/64', '1/64'];
        for (let k = 0; k <= 3; k++) {
          const u = p(t, 45.8 + 0.2 * k, 46.6 + 0.2 * k, E.out), h = BIN3[k] * BS * u, hl = k === 1 ? p(t, 51.2, 51.8) : k === 3 ? p(t, 54.4, 55) : 0, col = k === 1 && hl > 0.5 ? C.hi : k === 3 && hl > 0.5 ? C.C : C.A;
          if (h > 0.4) o += rect(BX(k) - 24, BB - h, 48, h, { rx: 3, fill: col, fo: col === C.A ? 0.4 : 0.8, stroke: col, sw: 1.6, op: a5 });
          const fu = p(t, 47 + 0.15 * k, 47.7 + 0.15 * k) * a5;
          o += on(fu, tx(BX(k), BB - BIN3[k] * BS - 10, FR[k], { size: 22, op: fu }));
        }
        const bl = p(t, 47.6, 48.4) * a5;
        o += on(bl, tx(362, 150, 'Bin(3; 1/4)', { size: 26, fill: C.A, ta: 'start', op: bl }));
        const l1 = p(t, 51.4, 52.2) * a5, l2 = p(t, 54.6, 55.4) * a5;
        o += on(l1, rect(362, 184, 15, 15, { rx: 3, fill: C.hi, fo: 0.8, stroke: C.hi, sw: 1.4, op: l1 }) + tx(386, 198, 'esattamente una:', { size: 20, ta: 'start', op: l1 }) + tx(386, 226, '3 × 1/4 × (3/4)^{2}', { size: 20, ta: 'start', op: l1 }) + tx(386, 254, '= 27/64 = 0,4219', { size: 20, ta: 'start', op: l1 }));
        o += on(l2, rect(362, 276, 15, 15, { rx: 3, fill: C.C, fo: 0.8, stroke: C.C, sw: 1.4, op: l2 }) + tx(386, 290, 'tutte e tre:', { size: 20, ta: 'start', op: l2 }) + tx(386, 318, '(1/4)^{3} = 1/64', { size: 20, ta: 'start', op: l2 }));
      }
      return o;
    },
  });

  /* ======================================================================
     4.42 · Simulare un processo di Poisson: attese esponenziali cumulate, oppure conteggio e punti uniformi
     ====================================================================== */
  const MX = (u) => 52 + 50 * u; // tempo (0…11) → ascissa; λ = 2, T = 10
  const SM1 = (() => { // prima ricetta: numeri uniformi U (a due decimali), attese X = −ln(1 − U)/2, istanti cumulati
    const us = [], xs = [], cum = [];
    let x = 0;
    for (let k = 0; k < 40; k++) {
      const u = Math.round(100 * rnd(182450 * 100 + k)) / 100, w = -Math.log(1 - u) / 2;
      us.push(u);
      xs.push(w);
      x += w;
      cum.push(x);
      if (x > 10) break;
    }
    return { us, xs, cum, n: cum.length - 1 }; // n = arrivi in (0, T]; l'ultimo istante supera T
  })();
  const SM2 = (() => { // seconda ricetta: N = 22 punti uniformi su (0, 10), nell'ordine di lancio e in ordine crescente
    const draw = Array.from({ length: 22 }, (_, i) => 10 * rnd(3076 * 100 + i)), srt = draw.slice().sort((a, b) => a - b);
    return { draw, srt, rank: draw.map((v) => srt.indexOf(v)) };
  })();
  const SM3 = (() => { // 10 000 prove della prima ricetta: quante volte esce ogni conteggio, media e varianza
    const cnt = Array(80).fill(0);
    for (let r = 0; r < 10000; r++) {
      let x = 0, n = 0;
      for (let i = 0; ; i++) {
        x += -Math.log(1 - rnd(35 * 10000000 + r * 64 + i)) / 2;
        if (x > 10) break;
        n++;
      }
      cnt[n]++;
    }
    let m = 0, v = 0;
    cnt.forEach((c, k) => (m += (k * c) / 10000));
    cnt.forEach((c, k) => (v += (c * (k - m) ** 2) / 10000));
    return { freq: cnt.map((c) => c / 10000), m, v };
  })();
  const WC = [C.A, C.C]; // colori alternati delle attese
  const stepT = (k) => (k < 4 ? 2.4 + 2.1 * k : k < 19 ? 11.2 + 0.33 * (k - 4) : 16.4); // quando comincia il passo k della prima ricetta
  const slowStep = (k) => k < 4 || k === 19;

  PV.add('simulaproc', {
    sec: '4.42',
    short: 'Simulare un processo di Poisson',
    title: 'Simulare un processo di Poisson: attese esponenziali cumulate, oppure conteggio e punti uniformi',
    alt: 'Animazione: prima ricetta. Da numeri uniformi U si ricavano attese esponenziali X = −ln(1 − U)/λ con λ = 2; si sommano all’istante corrente, un arrivo dopo l’altro, finché si supera T = 10; l’ultimo viene scartato e gli arrivi in (0, T] sono 19. Seconda ricetta: si estrae N da una Poisson(20), si lanciano N = 22 punti uniformi su (0, 10) e si mettono in ordine. Le due traiettorie sono dello stesso tipo, e su 10 000 prove della prima ricetta il conteggio ha media e varianza vicine a λT = 20.',
    dur: 58,
    poster: 21,
    chap: [[0, 'Prima ricetta: sommare attese'], [22.5, 'Seconda ricetta: conteggio e punti'], [40, 'Stessa traiettoria, stessa legge']],
    caps: [
      [0, 'Prima ricetta, la definizione per attese: genero attese esponenziali e le sommo.'],
      [5.5, 'Ogni attesa nasce da un numero uniforme *U*: *X* = −ln(1 − *U*)/*λ*, con *λ* = 2.'],
      [11.5, 'Sommo ogni attesa all’istante corrente: ecco gli arrivi, uno dopo l’altro.'],
      [16.8, 'Quando l’istante supera *T* = 10 mi fermo e scarto l’ultimo: gli arrivi in (0, *T*] sono 19.'],
      [22.5, 'Seconda ricetta, equivalente: prima il numero di arrivi *N* ~ Poisson(*λT*) = Poisson(20).'],
      [28.5, 'Poi *N* punti scelti uniformi e indipendenti in (0, *T*): li lancio a caso.'],
      [34.5, 'Infine li metto in ordine: sono gli istanti di arrivo.'],
      [40, 'Le due ricette producono lo stesso tipo di traiettoria: un conteggio che sale di 1 a ogni arrivo.'],
      [46.5, 'Per controllare il codice: 10 000 prove, il conteggio medio deve essere vicino a *λT* = 20.'],
      [52.5, 'Anche la varianza è circa 20: il conteggio è una Poisson(20).'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 22.1, 'Prima ricetta: sommare attese', '*X* = −ln(1 − *U*)/*λ*, poi *t* ← *t* + *X*');
      o += heading(t, 22.9, 39.6, 'Seconda ricetta: conteggio e punti', '*N* ~ Poisson(*λT*), poi *N* punti uniformi');
      o += heading(t, 40.4, 58.9, 'Stessa traiettoria, stessa legge', '*λ* = 2, *T* = 10, *λT* = 20');

      /* capitolo 1: le attese si sommano finché si supera T */
      const a1 = vis(t, 0.3, 22.4, 0.6, 0.8);
      if (a1 > 0.004) {
        const YX = 262, YW = 232, { us, xs, cum, n } = SM1;
        let s = ln(MX(0) - 10, YX, MX(11), YX, { stroke: C.soft, sw: 1.8 });
        for (let m = 0; m <= 10; m++) s += ln(MX(m), YX - 3, MX(m), YX + 3, { stroke: C.soft, sw: 1.4 }) + (m % 2 ? '' : tx(MX(m), YX + 28, m, { ff: SANS, size: 17, fill: C.soft }));
        o += g({ op: a1 }, s);
        const tl = p(t, 0.8, 1.6) * a1;
        o += on(tl, ln(MX(10), 156, MX(10), YX + 8, { stroke: C.hi, sw: 2.6, da: '7 5', lc: 'round', op: tl }) + tx(MX(10), 148, '*T* = 10', { size: 20, op: tl }));
        /* il passo in corso: il numero U sul righello, la formula, la barra, l'arrivo */
        let kk = -1;
        for (let k = 0; k <= 19; k++) if (t >= stepT(k)) kk = k;
        let cnt = 0;
        for (let k = 0; k <= 19; k++) {
          const ts = stepT(k), sl = slowStep(k), gs = sl ? ts + 0.9 : ts + 0.05, ge = sl ? ts + 1.6 : ts + 0.3, gr = p(t, gs, ge, E.out);
          if (gr < 0.004) continue;
          const x0 = k ? cum[k - 1] : 0, x1 = cum[k], col = k === 19 ? C.soft : WC[k % 2];
          const cur = k === kk && sl && t < ge + 0.7;
          o += rect(MX(x0), YW - 9, (MX(x1) - MX(x0)) * gr, 18, { rx: 3, fill: col, fo: k === 19 ? 0.18 : 0.4, stroke: cur ? C.hi : col, sw: cur ? 3 : 1.4, da: k === 19 ? '4 3' : false, op: a1 });
          const du = p(t, ge, ge + 0.3, E.back);
          if (du > 0.004) {
            if (k < 19) { cnt++; o += arrDot(MX(x1), YX, 6 * du, a1); } else o += circ(MX(x1), YX, 6 * du, { stroke: C.soft, sw: 2, da: '3 3', op: a1 });
          }
        }
        const wd = p(t, 1.8, 2.4) * a1;
        if (wd > 0.004 && kk >= 0) {
          const u = us[kk], sl = slowStep(kk), ts = stepT(kk), slot = sl ? seg(t, ts, ts + 0.5) : 1;
          const mu = slot < 1 ? rnd(Math.floor(t * 14) + 77 * kk) : u, fx = p(t, ts + 0.5, ts + 0.9), fo = sl ? fx : 1;
          let w = ln(60, 112, 190, 112, { stroke: C.soft, sw: 1.8 }) + ln(60, 106, 60, 118, { stroke: C.soft, sw: 1.6 }) + ln(190, 106, 190, 118, { stroke: C.soft, sw: 1.6 });
          w += tx(60, 138, '0', { ff: SANS, size: 17, fill: C.soft }) + tx(190, 138, '1', { ff: SANS, size: 17, fill: C.soft });
          w += circ(60 + 130 * mu, 112, 7.5, { fill: C.hi, stroke: C.ink, sw: 1.4 });
          w += tx(125, 94, '*U* = ' + nd(u, 2), { size: 20, op: slot < 1 ? 0.35 : 1 });
          w += g({ op: fo }, path('M204 112h24m-7 -6 7 6 -7 6', { stroke: C.soft, sw: 2, lc: 'round', lj: 'round' }) + tx(244, 119, '*X* = −ln(1 − ' + nd(u, 2) + ')/2 = ' + nd(xs[kk], 2), { size: 21, ta: 'start' }));
          o += g({ op: wd }, w);
        }
        const cn = p(t, 3.8, 4.4) * a1;
        o += on(cn, tx(MX(11) + 24, 120, '*N* = ' + cnt, { size: 24, ta: 'end', op: cn }));
        const sx = p(t, 18.2, 18.8) * a1, pf = p(t, 19.6, 20.4) * a1;
        o += on(sx, cross(MX(cum[19]), YX, 24, p(t, 18.2, 18.9, E.lin), { op: sx }) + tx(MX(cum[19]), YX + 54, '*t* > *T*: stop', { size: 20, fill: NO, op: sx }));
        o += on(pf, pills(340, [{ s: 'gli arrivi in (0, *T*] sono *N* = ' + n, op: pf }]));
      }

      /* capitolo 2: prima il conteggio N, poi N punti uniformi, poi in ordine */
      const a2 = vis(t, 22.4, 40.2, 0.6, 0.8);
      if (a2 > 0.004) {
        const HB = 190, HS = 800, HK = (k) => 56 + 16 * (k - 8), YX = 300;
        let ax = ln(HK(8) - 14, HB, HK(34) + 14, HB, { stroke: C.soft, sw: 1.8 }) + ln(MX(0) - 10, YX, MX(10) + 10, YX, { stroke: C.soft, sw: 1.8 });
        for (const k of [10, 20, 30]) ax += tx(HK(k), HB + 22, k, { ff: SANS, size: 17, fill: C.soft });
        for (let m = 0; m <= 10; m++) ax += ln(MX(m), YX - 3, MX(m), YX + 3, { stroke: C.soft, sw: 1.4 }) + (m % 2 ? '' : tx(MX(m), YX + 28, m, { ff: SANS, size: 17, fill: C.soft }));
        o += g({ op: a2 * p(t, 22.8, 23.6) }, ax);
        for (let k = 8; k <= 34; k++) {
          const u = p(t, 23.4 + 0.04 * (k - 8), 24.2 + 0.04 * (k - 8), E.out), h = poiP(k, 20) * HS * u, hit = k === 22 ? p(t, 27.2, 27.6) : 0;
          if (h > 0.4) o += rect(HK(k) - 6, HB - h, 12, h, { rx: 1.5, fill: hit > 0.5 ? C.hi : C.A, fo: hit > 0.5 ? 0.85 : 0.4, stroke: hit > 0.5 ? C.hi : C.A, sw: 1.2, op: a2 });
        }
        const pl = p(t, 24.8, 25.5) * a2;
        o += on(pl, tx(556, 146, 'Poisson(20)', { size: 22, fill: C.A, op: pl }));
        const bf = p(t, 26, 27.2, E.acc), by = lerp(94, HB - poiP(22, 20) * HS - 8, bf), bd = bf >= 1 ? p(t, 27.2, 27.8, E.lin) : 0;
        if (bf > 0 && t < 28.6) o += circ(HK(22), by - 14 * Math.sin(Math.PI * bd) * (1 - bd), 8, { fill: C.hi, stroke: C.ink, sw: 1.4, op: a2 * (1 - p(t, 28, 28.6)) });
        const nl = p(t, 27.4, 28.1) * a2;
        o += on(nl, tx(HK(22) + 20, 134, '*N* = 22', { size: 24, ta: 'start', op: nl }));
        /* N punti lanciati a caso, poi messi in ordine: il cursore li numera e li colora */
        const t0 = 29, dt = 0.13, sw = seg(t, 34.7, 38.3);
        SM2.draw.forEach((v, i) => {
          const ts = t0 + dt * i, fl = p(t, ts, ts + 0.45, E.acc);
          if (fl < 0.004) return;
          const rk = SM2.rank[i], got = MX(v) <= MX(0) + (MX(10) - MX(0)) * sw && t >= 34.7, y = lerp(226, YX, fl);
          o += circ(MX(v), y, 5.2, { fill: got ? C.B : C.A, stroke: C.paper, sw: 1.4, op: a2 });
        });
        const cu = p(t, 34.5, 34.8) * (1 - p(t, 38.3, 38.7)) * a2, passed = SM2.srt.filter((v) => v <= 10 * sw).length;
        o += on(cu, cursor(MX(10 * sw), 262, YX + 10, cu) + (passed ? tx(MX(10 * sw), 254, passed + '°', { size: 24, op: cu }) : ''));
        const q1 = p(t, 28.9, 29.6) * (1 - p(t, 34.2, 34.7)) * a2;
        o += on(q1, tx(556, 206, '22 punti lanciati', { size: 20, op: q1 }) + tx(556, 232, 'a caso su (0, 10)', { size: 20, op: q1 }));
        const q2 = p(t, 38.4, 39) * a2;
        o += on(q2, tx(320, 262, 'i punti, in ordine, sono gli istanti di arrivo', { ff: SANS, size: 17, fill: C.soft, op: q2 }));
      }

      /* capitolo 3, prima scena: le due traiettorie */
      const a3 = vis(t, 39.9, 46.8, 0.6, 0.8);
      if (a3 > 0.004) {
        const YB = 300, UB = 9, tc = 10 * seg(t, 41.2, 45);
        let s = ln(MX(0) - 10, YB, MX(10) + 10, YB, { stroke: C.soft, sw: 1.8 }) + ln(MX(0), YB, MX(0), YB - UB * 23, { stroke: C.soft, sw: 1.4 });
        for (let m = 0; m <= 10; m += 2) s += ln(MX(m), YB, MX(m), YB + 5, { stroke: C.soft, sw: 1.6 }) + tx(MX(m), YB + 25, m, { ff: SANS, size: 17, fill: C.soft });
        for (const k of [5, 10, 15, 20]) s += ln(MX(0) - 4, YB - UB * k, MX(0), YB - UB * k, { stroke: C.soft, sw: 1.4 }) + tx(MX(0) - 10, YB - UB * k + 6, k, { ff: SANS, size: 17, fill: C.soft, ta: 'end' });
        o += g({ op: a3 * p(t, 40.4, 41.2) }, s);
        const c1 = SM1.cum.slice(0, SM1.n);
        o += path(ptsD(stairPts(c1, tc, MX, YB, UB)), { stroke: C.A, sw: 3, lj: 'round', op: a3 }) + path(ptsD(stairPts(SM2.srt, tc, MX, YB, UB)), { stroke: C.B, sw: 3, lj: 'round', op: a3 });
        const cu = p(t, 41, 41.3) * (1 - p(t, 45, 45.4)) * a3;
        o += on(cu, cursor(MX(tc), 96, YB + 6, cu));
        const l1 = p(t, 41.6, 42.3) * a3, l2 = p(t, 42.2, 42.9) * a3;
        o += on(l1, tx(MX(0) + 24, 124, 'prima ricetta: 19 arrivi', { size: 20, fill: C.A, ta: 'start', op: l1 }));
        o += on(l2, tx(MX(0) + 24, 152, 'seconda ricetta: 22 arrivi', { size: 20, fill: C.B, ta: 'start', op: l2 }));
        const lq = p(t, 45, 45.9, E.io) * a3;
        o += on(lq, path(`M${MX(0)} ${YB}L${f(lerp(MX(0), MX(10), lq))} ${f(lerp(YB, YB - UB * 20, lq))}`, { stroke: C.hi, sw: 3, da: '8 5', lc: 'round', op: a3 }) + tx(MX(6.2), YB - UB * 12 - 22, 'in media *λt* = 2*t*', { size: 20, ta: 'start', op: lq }));
      }

      /* capitolo 3, seconda scena: 10 000 prove, media e varianza */
      const a4 = vis(t, 46.4, 58.6, 0.6, 0.01);
      if (a4 > 0.004) {
        const HB = 296, HS = 1800, HK = (k) => 56 + 16 * (k - 8);
        let ax = ln(HK(8) - 14, HB, HK(34) + 14, HB, { stroke: C.soft, sw: 1.8 });
        for (const k of [10, 15, 20, 25, 30]) ax += tx(HK(k), HB + 24, k, { ff: SANS, size: 17, fill: C.soft });
        o += g({ op: a4 * p(t, 46.8, 47.4) }, ax + tx(HK(34) + 26, HB + 24, 'arrivi', { ff: SANS, size: 17, fill: C.soft, ta: 'start' }));
        for (let k = 8; k <= 34; k++) {
          const u = p(t, 47 + 0.04 * (k - 8), 47.8 + 0.04 * (k - 8), E.out), h = SM3.freq[k] * HS * u;
          if (h > 0.4) o += rect(HK(k) - 6, HB - h, 12, h, { rx: 1.5, fill: C.A, fo: 0.4, stroke: C.A, sw: 1.2, op: a4 });
        }
        const tl = p(t, 48.6, 49.4) * a4;
        o += on(tl, tx(560, 128, '10 000 prove', { size: 22, op: tl }));
        const mn = p(t, 49.6, 50.6, E.io), ml = p(t, 50.4, 51.2) * a4;
        o += on(mn, ln(HK(SM3.m), HB, HK(SM3.m), HB - 184, { stroke: C.hi, sw: 2.6, da: '7 5', lc: 'round', op: a4, ...draw(mn) }) + tx(HK(SM3.m), HB - 194, '*λT* = 20', { size: 22, op: ml }));
        const t1 = p(t, 50.6, 51.4) * a4, t2 = p(t, 53.4, 54.2) * a4;
        o += on(t1, tx(560, 166, 'media ' + nd(SM3.m, 1), { size: 22, ta: 'middle', op: t1 }));
        o += on(t2, tx(560, 200, 'varianza ' + nd(SM3.v, 1), { size: 22, ta: 'middle', op: t2 }));
        const ex = p(t, 54.6, 55.6) * a4;
        o += on(ex, g({ op: ex }, Array.from({ length: 27 }, (_, i) => { const k = 8 + i, h = poiP(k, 20) * HS; return rect(HK(k) - 6, HB - h, 12, h, { stroke: C.hi, sw: 2, da: '4 3', so: 0.95 }); }).join('')) + rect(430, 222, 15, 15, { rx: 3, stroke: C.hi, sw: 2, da: '4 3', op: ex }) + tx(452, 236, 'Poisson(20)', { size: 20, ta: 'start', op: ex }));
      }
      return o;
    },
  });
})();
