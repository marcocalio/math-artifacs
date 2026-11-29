/* =========================================================================
   pv-parte6.js — video della Parte 6 (Statistica di base), sezioni 6.1-6.12:
   6.1 il modello statistico e il campione casuale (maiuscole e minuscole, il film dei campioni),
   6.4-6.5 la media campionaria è una variabile aleatoria e la sua legge (σ/√n, normale esatta, TLC),
   6.6-6.7 il chi-quadro e la t di Student (code più pesanti, ν crescente),
   6.11 il bersaglio: distorsione, errore quadratico medio, consistenza,
   6.12 perché si divide per n − 1 (media e varianza campionaria come stimatori).
   Si appoggia a pv.js: ogni video è un PV.add(id, {...}).
   Tutti i tempi sono in secondi; le coordinate sono nel riquadro 640 × 360.
   ========================================================================= */
(function () {
  'use strict';
  const { f, lerp, seg, E, p, rnd, C, SANS, T, rect, circ, ln, path, g, draw, tx, txc, lb, vis, on, heading, brace, pills, fr, clamp } = PV.h;
  const OK = 'var(--verde)', NO = 'var(--rosso)';

  /* ---------- aiuti comuni ---------- */
  /* numero con la virgola e il segno meno tipografico */
  const fm = (x, d = 2) => x.toFixed(d).replace('.', ',').replace('-', '−');
  /* calcolo pigro: i dati delle simulazioni si costruiscono al primo fotogramma, non al caricamento della pagina */
  const once = (fn) => { let v; return () => v || (v = fn()); };
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  /* normale standard deterministica (Box-Muller): lo stesso i dà sempre lo stesso valore */
  const gauss = (i) => Math.sqrt(-2 * Math.log(rnd(2 * i + 1) + 1e-12)) * Math.cos(2 * Math.PI * rnd(2 * i + 2));
  const SQ2PI = Math.sqrt(2 * Math.PI);
  const npdf = (x, m = 0, s = 1) => Math.exp(-((x - m) ** 2) / (2 * s * s)) / (s * SQ2PI);
  function erf(x) { // Abramowitz-Stegun 7.1.26 (errore < 1,5·10^-7)
    const s = x < 0 ? -1 : 1, a = Math.abs(x), u = 1 / (1 + 0.3275911 * a);
    return s * (1 - (((((1.061405429 * u - 1.453152027) * u) + 1.421413741) * u - 0.284496736) * u + 0.254829592) * u * Math.exp(-a * a));
  }
  const Phi = (z) => 0.5 * (1 + erf(z / Math.SQRT2));
  /* poligonale di una funzione fn su [a, b], con X(x) e Y(y) che portano a pixel */
  function curve(fn, a, b, X, Y, n = 90) {
    let d = '';
    for (let i = 0; i <= n; i++) {
      const x = lerp(a, b, i / n);
      d += (i ? 'L' : 'M') + f(X(x)) + ' ' + f(Y(fn(x)));
    }
    return d;
  }
  /* area sotto fn fra a e b, chiusa sulla quota base */
  const areaD = (fn, a, b, X, Y, base, n = 90) => curve(fn, a, b, X, Y, n) + `L${f(X(b))} ${f(base)}L${f(X(a))} ${f(base)}Z`;
  /* freccia da (x1,y1) a (x2,y2) che si disegna (u da 0 a 1); la punta compare a fine corsa */
  function arrow(x1, y1, x2, y2, u, col, op = 1, sw = 2.2) {
    const a = Math.atan2(y2 - y1, x2 - x1), h = 8;
    let o = path(`M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`, { stroke: col, sw, op, lc: 'round', ...draw(u) });
    if (u > 0.92) o += path(`M${f(x2)} ${f(y2)}L${f(x2 - h * Math.cos(a - 0.45))} ${f(y2 - h * Math.sin(a - 0.45))}M${f(x2)} ${f(y2)}L${f(x2 - h * Math.cos(a + 0.45))} ${f(y2 - h * Math.sin(a + 0.45))}`, { stroke: col, sw, lc: 'round', op });
    return o;
  }
  /* triangolo con la punta in su (▲) centrato in x, con la punta a quota y: il segnaposto di una media */
  const tri = (x, y, s, col, op = 1) => path(`M${f(x)} ${f(y)}L${f(x - s)} ${f(y + 1.5 * s)}L${f(x + s)} ${f(y + 1.5 * s)}Z`, { fill: col, stroke: C.paper, sw: 1.2, op });
  const OBS = [42, 51, 47, 39, 56]; // i cinque tempi di servizio di 6.1 e 6.2 (media 47, S² = 46,5)

  /* ======================================================================
     6.1 · Il modello statistico e il campione casuale
     ====================================================================== */
  const C1X = (v) => 70 + 8.5 * (v - 20); // tempo di servizio in secondi (da 20 a 80) → quota orizzontale
  const C1_S2 = [44, 38, 52, 41, 50]; // un altro campione di cinque: media 45
  const C1_S3 = [55, 49, 58, 46, 52]; // e un altro ancora: media 52
  const C1_NM = 64; // medie nel film
  const C1_SB = 166, C1_PK = 58, C1_SY = 186, C1_PB = 280; // base della campana, altezza del picco, riga del campione, base del mucchio
  /* il film: campioni da N(50, 8²); i primi tre sono quelli del capitolo 1; ogni media ha il suo posto nel mucchio (caselle larghe 1 s) */
  const c1Film = once(() => {
    const D = [], cnt = {};
    for (let k = 0; k < C1_NM; k++) {
      const xs = k === 0 ? OBS : k === 1 ? C1_S2 : k === 2 ? C1_S3 : [0, 1, 2, 3, 4].map((j) => clamp(50 + 8 * gauss(31436 + 5 * k + j), 22, 78));
      const m = mean(xs), b = Math.floor(m), st = cnt[b] || 0;
      cnt[b] = st + 1;
      D.push({ xs, m, x: C1X(b + 0.5), y: C1_PB - 4.2 - 8.4 * st });
    }
    return D;
  });
  /* indice (frazionario) del campione in corso nel film: la parte intera è il campione, la frazione la fase */
  const C1_FB = [[45, 0], [48.2, 1], [49.7, 2], [50.8, 3], [51.6, 4]];
  function c1Idx(t) {
    if (t < C1_FB[0][0]) return -1;
    for (let i = 1; i < C1_FB.length; i++) if (t < C1_FB[i][0]) return lerp(C1_FB[i - 1][1], C1_FB[i][1], (t - C1_FB[i - 1][0]) / (C1_FB[i][0] - C1_FB[i - 1][0]));
    return 4 + (C1_NM - 4) * clamp((t - 51.6) / 5.6) ** 1.7;
  }
  /* la campana N(c, 8²), con picco C1_PK: poligonale e area fra c − 3σ e c + 3σ, tagliata sull'asse (20-80 s) */
  const c1Bell = (c) => {
    const a = Math.max(20, c - 24), b = Math.min(80, c + 24), fn = (x) => Math.exp(-((x - c) ** 2) / 128), X = C1X, Y = (v) => C1_SB - C1_PK * v;
    return { line: curve(fn, a, b, X, Y, 70), area: areaD(fn, a, b, X, Y, C1_SB, 70) };
  };
  /* scheda: simbolo in alto, valore in basso */
  const c1Card = (cx, cy, sym, val, a = {}) => {
    const { stroke = C.soft, dash, op = 1, vc = C.ink, sc = C.A, veil, sk = 1 } = a;
    return g({ op, tf: T(cx, cy, sk) }, rect(-39, -27, 78, 54, { rx: 9, fill: C.paper, stroke, sw: 1.8, da: dash }) + (veil ? rect(-39, -27, 78, 54, { rx: 9, fill: veil, fo: 0.13 }) : '') + tx(0, -5, sym, { size: 20, fill: sc }) + tx(0, 20, val, { size: 22, fill: vc }));
  };
  const C1CX = (k) => 74 + 96 * k; // ascisse delle cinque schede; la sesta (la media) sta a 570

  PV.add('campionecasuale', {
    sec: '6.1',
    short: 'Il campione casuale',
    title: 'Il modello statistico e il campione casuale: numeri osservati e variabili aleatorie',
    alt: 'Animazione: cinque tempi di servizio a una cassa (42, 51, 47, 39, 56 secondi, media 47) e altri campioni di cinque con medie diverse (45, 52). Prima di misurare i cinque valori sono variabili aleatorie X_1, …, X_5 (maiuscole, i numeri cambiano a ogni ripetizione); dopo aver misurato sono numeri x_1, …, x_5 (minuscole, fissi), e una frase di probabilità vale solo per le prime. Poi una campana con parametro μ ignoto ma fisso: ogni campione casuale pesca cinque tempi, ha la sua media, e le medie di molti campioni si ammucchiano attorno a μ senza spostarlo.',
    dur: 58,
    poster: 57.8,
    chap: [[0, 'Cinque misure, una media'], [14.5, 'Maiuscole e minuscole'], [38, 'Il modello e il film']],
    caps: [
      [0, 'Misuro il tempo di servizio di cinque clienti alla cassa: 42, 51, 47, 39 e 56 secondi.'],
      [5.6, 'La media di queste cinque misure è 47 secondi.'],
      [9, 'Domani ne misuro altri cinque e la media viene diversa: 45. Il giorno dopo, 52.'],
      [14.5, 'Vedo le cinque misure come l’esito di un esperimento che posso ripetere: è un passo di astrazione.'],
      [21, 'Prima di misurare sono variabili aleatorie, con la maiuscola: ogni ripetizione darebbe valori diversi.'],
      [27.5, 'Dopo aver misurato sono numeri, con la minuscola: *x*_1 = 42, …, *x*_5 = 56.'],
      [32, 'Una frase di probabilità riguarda le maiuscole: sui numeri osservati non c’è più niente di aleatorio.'],
      [38, 'Un modello statistico è una famiglia di leggi con un parametro ignoto: qui la media *μ* dei tempi.'],
      [44.5, 'Il valore vero di *μ* è uno solo, fisso. Un campione casuale pesca cinque tempi indipendenti da quella legge.'],
      [51.6, 'Ogni campione ha la sua media: nel film *μ* resta fermo, cambiano dati e medie.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 14.2, 'Cinque misure, una media', 'tempi di servizio a una cassa di supermercato') + heading(t, 14.9, 37.6, 'Prima e dopo aver misurato', 'maiuscole: variabili aleatorie · minuscole: numeri') + heading(t, 38.3, 58.4, 'Il modello e il film dei campioni', 'il parametro è fisso, il campione e la sua media cambiano');

      /* asse dei tempi (comune ai capitoli 1 e 3) */
      const axis = (y, op) => {
        let s = ln(C1X(20), y, C1X(80), y, { stroke: C.soft, sw: 1.8 });
        for (let v = 20; v <= 80; v += 10) s += ln(C1X(v), y, C1X(v), y + 6, { stroke: C.soft, sw: 1.8 }) + lb(C1X(v), y + 25, v);
        return g({ op }, s + tx(C1X(80) + 24, y + 25, 's', { size: 20, fill: C.soft, ta: 'start' }));
      };

      /* capitolo 1: tre giorni, tre campioni, tre medie */
      const c1 = vis(t, 0.2, 14.8, 0.6, 0.6);
      if (c1 > 0.004) {
        let a = axis(300, 1);
        const R1 = [
          { xs: OBS, y: lerp(188, 126, E.io(seg(t, 8.6, 9.5))), lab: 'oggi', t0: 1.2, dt: 0.6, tm: 5.4, num: true },
          { xs: C1_S2, y: 190, lab: 'domani', t0: 9.4, dt: 0.16, tm: 10.9, num: false },
          { xs: C1_S3, y: 254, lab: 'dopodomani', t0: 11.9, dt: 0.16, tm: 13.2, num: false },
        ];
        R1.forEach((r) => {
          const ro = p(t, r.t0 - 0.2, r.t0 + 0.3);
          if (ro <= 0) return;
          a += ln(70, r.y, 580, r.y, { stroke: C.line, sw: 1.4, op: ro }) + tx(74, r.y - 12, r.lab, { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: ro });
          r.xs.forEach((v, k) => {
            const u = p(t, r.t0 + k * r.dt, r.t0 + k * r.dt + 0.45, E.back);
            if (u <= 0) return;
            a += circ(C1X(v), r.y, 9 * u, { fill: C.A, fo: 0.9, stroke: C.paper, sw: 1.4 });
            if (r.num) a += tx(C1X(v), r.y - 18, v, { size: 19, op: clamp(u) });
          });
          const m = mean(r.xs), um = p(t, r.tm, r.tm + 0.5, E.back);
          if (um > 0) a += g({ tf: T(C1X(m), r.y + 12, um) }, path('M0 0L-9 14H9Z', { fill: C.B, stroke: C.paper, sw: 1.2 })) + txc(C1X(m) + 16, r.y + 29, [['media ', C.soft], [String(m), C.B]], { size: 20, ta: 'start', op: clamp(um) });
        });
        o += g({ op: c1 }, a);
      }

      /* capitolo 2: prima e dopo la misura: le maiuscole cambiano, le minuscole restano */
      const c2 = vis(t, 14.9, 37.6, 0.6, 0.6);
      if (c2 > 0.004) {
        let a = '';
        const fl = (k) => 30 + Math.floor(rnd(Math.floor(t * 7) * 17 + k * 101 + 3) * 41); // il numero che «potrebbe uscire»
        const vals = [0, 1, 2, 3, 4].map(fl), mf = Math.round(mean(vals));
        const lab1 = p(t, 21, 21.8), dyT = 46 * (1 - E.io(seg(t, 26.2, 27.2)));
        a += on(lab1, tx(252, 108 + dyT, 'prima di misurare: variabili aleatorie', { ff: SANS, size: 17, fill: C.A, op: lab1 }));
        for (let k = 0; k < 5; k++) {
          const u = p(t, 15.2 + 0.18 * k, 15.8 + 0.18 * k, E.back);
          if (u > 0) a += c1Card(C1CX(k), 146 + dyT, '*X*_' + (k + 1), vals[k], { stroke: C.A, dash: '5 4', vc: C.soft, sk: u, op: clamp(u * 2) });
        }
        const um = p(t, 16.4, 17, E.back);
        if (um > 0) a += c1Card(570, 146 + dyT, '*M*_5', mf, { stroke: C.B, dash: '5 4', vc: C.soft, sc: C.B, sk: um, op: clamp(um * 2) });
        /* dopo la misura */
        const ar = p(t, 26.6, 27.4, E.io);
        a += on(ar, arrow(320, 178, 320, 200, ar, C.ink, 1, 2.4) + tx(334, 195, 'misuro', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: ar }));
        const lab2 = p(t, 27.4, 28.2);
        a += on(lab2, tx(252, 218, 'dopo aver misurato: numeri, i dati', { ff: SANS, size: 17, fill: C.soft, op: lab2 }));
        for (let k = 0; k < 5; k++) {
          const u = p(t, 27.6 + 0.16 * k, 28.2 + 0.16 * k, E.back);
          if (u > 0) a += c1Card(C1CX(k), 252, '*x*_' + (k + 1), OBS[k], { stroke: C.A, veil: C.A, sc: C.A, sk: u, op: clamp(u * 2) });
        }
        const um2 = p(t, 28.5, 29.1, E.back);
        if (um2 > 0) a += c1Card(570, 252, 'media', 47, { stroke: C.B, veil: C.B, sc: C.B, vc: C.ink, sk: um2, op: clamp(um2 * 2) });
        /* la frase: ha senso per la maiuscola, non per il numero */
        const q1 = p(t, 33.2, 34), q2 = p(t, 35.2, 36);
        a += on(q1, pills(304, [{ s: '*M*_5 sta entro 5 s da *μ* con probabilità 0,9', icon: 'ok', col: OK, op: q1, u: p(t, 33.5, 34.2, E.lin) }]));
        a += on(q2, pills(341, [{ s: '47 sta entro 5 s da *μ* con probabilità 0,9', icon: 'no', col: NO, op: q2, u: p(t, 35.5, 36.2, E.lin) }]));
        o += g({ op: c2 }, a);
      }

      /* capitolo 3: una famiglia di campane con il parametro ignoto, il campione casuale, il film delle medie */
      const c3 = vis(t, 38.3, 58.4, 0.6, 0.01);
      if (c3 > 0.004) {
        let a = axis(284, 1);
        /* la campana si sposta: «μ» non si conosce; poi si ferma sul valore vero */
        const cs = t < 40.6 ? lerp(50, 59, E.io(seg(t, 39, 40.6))) : t < 43 ? lerp(59, 41, E.io(seg(t, 40.6, 43))) : lerp(41, 50, E.io(seg(t, 43, 44.4)));
        const B = c1Bell(cs), gh = p(t, 40.4, 40.9) * (1 - p(t, 44.4, 45.2)), gh2 = p(t, 42.8, 43.3) * (1 - p(t, 44.4, 45.2));
        if (gh > 0.004) a += path(c1Bell(59).line, { stroke: C.soft, sw: 1.6, da: '3 4', op: 0.7 * gh });
        if (gh2 > 0.004) a += path(c1Bell(41).line, { stroke: C.soft, sw: 1.6, da: '3 4', op: 0.7 * gh2 });
        const bo = p(t, 38.6, 39.4);
        a += path(B.area, { fill: C.A, fo: 0.16 * bo, stroke: 'none' }) + path(B.line, { stroke: C.A, sw: 3, lj: 'round', op: bo });
        const q = p(t, 38.8, 39.6) * (1 - p(t, 44.4, 44.9));
        a += on(q, tx(C1X(cs), 100, '*μ* = ?', { size: 24, fill: C.C, op: q }));
        a += on(bo, tx(C1X(cs + 13), 140, 'legge dei tempi', { ff: SANS, size: 17, fill: C.A, ta: 'start', op: bo }));
        /* il valore vero: una retta fissa */
        const mu = p(t, 44, 45, E.io);
        if (mu > 0.004) a += ln(C1X(50), 94, C1X(50), 284, { stroke: C.C, sw: 2.4, da: '6 5', ...draw(mu) }) + on(p(t, 44.6, 45.2), tx(C1X(50) + 8, 100, '*μ*: fisso, ignoto', { size: 21, fill: C.C, ta: 'start', op: p(t, 44.6, 45.2) }));
        /* il film dei campioni */
        const D = c1Film(), s = c1Idx(t), K = Math.floor(s), uu = s - K;
        let pile = '';
        for (let i = 0; i < Math.min(K, C1_NM); i++) pile += circ(D[i].x, D[i].y, 3.9, { fill: C.B, fo: 0.92, stroke: C.paper, sw: 0.8 });
        a += pile;
        if (K >= 0 && K < C1_NM) {
          const d = D[K];
          const dots = d.xs.map((v, j) => {
            const u = p(uu, 0.02 + 0.035 * j, 0.2 + 0.035 * j, E.back), xx = C1X(v), y0 = C1_SB - C1_PK * Math.exp(-((v - 50) ** 2) / 128);
            return u > 0 ? circ(xx, lerp(y0, C1_SY, clamp(u)), 5.6 * clamp(u, 0, 1.2), { fill: C.A, fo: 0.9, stroke: C.paper, sw: 1.2, op: 1 - p(uu, 0.78, 0.98) }) : '';
          }).join('');
          a += dots;
          const um = p(uu, 0.3, 0.46, E.back), fall = p(uu, 0.56, 0.97, E.acc);
          if (um > 0) a += tri(lerp(C1X(d.m), d.x, fall), lerp(C1_SY + 12, d.y - 6, fall), 8 * clamp(um, 0, 1.2) * (1 - 0.4 * fall), C.B, 1);
          if (K === 0 && uu > 0.3 && uu < 0.57) a += tx(C1X(d.m) - 14, C1_SY + 32, 'media 47', { size: 20, fill: C.B, ta: 'end', op: p(uu, 0.32, 0.45) });
        }
        const fl = p(t, 52.6, 53.4);
        a += on(fl, tx(590, 236, 'medie di', { ff: SANS, size: 17, fill: C.B, ta: 'end', op: fl }) + tx(590, 256, 'molti campioni', { ff: SANS, size: 17, fill: C.B, ta: 'end', op: fl }));
        o += g({ op: c3 }, a);
        const pl = p(t, 55.2, 56);
        o += on(pl, pills(340, [{ s: '*μ* fisso: cambiano il campione e la sua media', op: pl }]));
      }
      return o;
    },
  });

  /* ======================================================================
     6.4-6.5 · La media campionaria è una variabile aleatoria: la sua legge si stringe come σ/√n
     Tempi di servizio con media μ = 50 s e scarto σ = 20 s. Tutto è simulato con semi fissi:
     i numeri nei sottotitoli (errore standard 4, 2, 1 s) sono quelli teorici, che le simulazioni confermano.
     ====================================================================== */
  const M2X1 = (v) => 60 + 5.2 * v; // capitolo 1: tempi da 0 a 100 s
  const M2X2 = (v) => 60 + 13 * (v - 30); // capitolo 2: finestra da 30 a 70 s attorno a μ = 50
  const M2_NS = 40, M2_S1 = 168, M2_PB = 297; // campioni nel capitolo 1, base della riga dei dati, base del mucchio
  const M2_M = 400, M2_N = [25, 100, 400], M2_SEED = [115838, 305894, 115838];
  const M2_BY = 290, M2_H = 400; // base degli istogrammi e pixel per unità di densità
  /* capitolo 1: quaranta campioni di 25 tempi; ogni media ha il suo posto nel mucchio (caselle larghe 2 s) */
  const m2A = once(() => {
    const D = [], cnt = {};
    for (let k = 0; k < M2_NS; k++) {
      const raw = [];
      for (let j = 0; j < 25; j++) raw.push(50 + 20 * gauss(235127 + 25 * k + j));
      const m = mean(raw), b = Math.floor(m / 2), st = cnt[b] || 0, sc = {};
      cnt[b] = st + 1;
      const dots = raw.map((v) => {
        const x = clamp(v, 3, 97), bb = Math.floor(x / 3), s2 = sc[bb] || 0;
        sc[bb] = s2 + 1;
        return { x: M2X1(x), y: M2_S1 - 5 - 8.6 * s2 };
      });
      D.push({ m, dots, x: M2X1(2 * b + 1), y: M2_PB - 4.5 - 9 * st });
    }
    return D;
  });
  /* capitolo 2: per ogni n, 400 medie di campioni di n tempi (colonne larghe 0,5 s) */
  const m2B = once(() => M2_N.map((n, i) => {
    const ms = [], rank = [], cnt = new Array(80).fill(0);
    for (let k = 0; k < M2_M; k++) {
      let s = 0;
      for (let j = 0; j < n; j++) s += 50 + 20 * gauss(M2_SEED[i] + n * k + j);
      const m = s / n, b = clamp(Math.floor((m - 30) / 0.5), 0, 79);
      ms.push(m);
      rank.push(cnt[b]);
      cnt[b]++;
    }
    return { n, ms, rank, se: 20 / Math.sqrt(n), inBand: ms.filter((m) => Math.abs(m - 50) < 5).length };
  }));
  /* capitolo 3: medie standardizzate di n tempi asimmetrici (30 s + esponenziale di media 20 s): Z = √n (media di esponenziali − 1) */
  const M2_ZN = [2, 10, 50], M2_ZB = 27, M2_ZW = 0.3, M2_ZM = 2000; // 27 colonne larghe 0,3 da −3,6 a 4,5; 2000 medie per ogni n
  const m2C = once(() => M2_ZN.map((n, i) => {
    const cnt = new Array(M2_ZB).fill(0);
    for (let k = 0; k < M2_ZM; k++) {
      let s = 0;
      for (let j = 0; j < n; j++) s += -Math.log(1 - rnd(9001 + 977 * i + n * k + j));
      const b = Math.floor((Math.sqrt(n) * (s / n - 1) + 3.6) / M2_ZW);
      if (b >= 0 && b < M2_ZB) cnt[b]++;
    }
    return cnt;
  }));
  const M2ZX = (z) => 60 + 65 * (z + 3.5); // capitolo 3: z da −3,5 a 4,5
  const M2ZH = 300; // pixel per unità di densità
  /* colonne affiancate: una sola path; counts[b] colonne alte counts[b]·h1, la b-esima parte da x0 + b·bw */
  function m2Bars(counts, x0, bw, base, h1, gap = 0.6) {
    let d = '';
    for (let b = 0; b < counts.length; b++) if (counts[b] > 0) d += `M${f(x0 + b * bw + gap)} ${f(base)}v${f(-counts[b] * h1)}h${f(bw - 2 * gap)}v${f(counts[b] * h1)}z`;
    return d;
  }
  /* pioggia di medie: il capitolo 2 ha tre fasi (n = 25, 100, 400), ciascuna con [inizio, fine, esponente] */
  const M2R = [[16.9, 20.4, 2.4], [31.7, 33.3, 2], [35.6, 37.2, 2]], M2_TAU = 0.4;
  const m2S = (i, t) => M2_M * clamp((t - M2R[i][0]) / (M2R[i][1] - M2R[i][0])) ** M2R[i][2]; // medie «lasciate cadere» fino a t
  const m2Rel = (i, j) => M2R[i][0] + (M2R[i][1] - M2R[i][0]) * ((j + 1) / M2_M) ** (1 / M2R[i][2]); // istante in cui parte la j-esima
  /* campioni del capitolo 1: indice (frazionario) del campione in corso */
  const M2_FB = [[0.4, 0], [3.4, 1], [5.6, 2], [7.2, 3], [8.2, 4]];
  function m2Idx(t) {
    if (t < M2_FB[0][0]) return -1;
    for (let i = 1; i < M2_FB.length; i++) if (t < M2_FB[i][0]) return lerp(M2_FB[i - 1][1], M2_FB[i][1], (t - M2_FB[i - 1][0]) / (M2_FB[i][0] - M2_FB[i - 1][0]));
    return 4 + (M2_NS - 4) * clamp((t - 8.2) / 5) ** 1.6;
  }

  PV.add('mediacampionaria', {
    sec: '6.4–6.5',
    short: 'La legge della media campionaria',
    title: 'La media campionaria è una variabile aleatoria: la sua legge si stringe come σ/√n',
    alt: 'Animazione: tempi di servizio con media 50 s e scarto 20 s; ogni campione di 25 clienti ha la sua media (triangolo arancione) e le medie di quaranta campioni si ammucchiano attorno a μ, molto meno disperse dei dati (scarto 4 s contro 20 s). Poi le medie di 400 campioni per n = 25, 100 e 400 formano campane sempre più strette, esattamente normali con scarto σ/√n = 4, 2 e 1 s: con n = 25 la probabilità di stare entro 5 s da μ è 0,789, e quadruplicare i dati dimezza l’errore. Infine, con dati asimmetrici, la media standardizzata per n = 2, 10 e 50 si avvicina alla normale standard: teorema limite centrale.',
    dur: 58,
    poster: 38.9,
    chap: [[0, 'La media cambia da campione a campione'], [16.5, 'Si stringe come σ/√n'], [40, 'Dati non normali']],
    caps: [
      [0, 'Un campione di 25 clienti: tempi molto dispersi, con scarto *σ* = 20 s. Il triangolo è la loro media.'],
      [5.8, 'Con altri 25 clienti la media cambia: le medie si accumulano sotto, una per campione.'],
      [10.8, 'Si ammucchiano attorno a *μ*, molto meno disperse dei dati: la media varia di soli 4 secondi.'],
      [16.5, 'Ingrandisco attorno a *μ*: con 25 dati per campione, 400 medie formano una campana.'],
      [22, 'Con dati normali è esattamente *N*(*μ*, *σ*²/*n*): lo scarto è *σ*/√*n* = 20/5 = 4 s.'],
      [27, 'Quindi *M*_{25} dista da *μ* meno di 5 s con probabilità 2Φ(1,25) − 1 = 0,789.'],
      [31.5, 'Con 100 dati la campana si stringe: lo scarto è 20/√100 = 2 secondi.'],
      [35.5, 'Con 400 dati: 1 secondo. Per dimezzare l’errore servono quattro volte i dati.'],
      [40, 'Se i dati non sono normali, per esempio asimmetrici, la legge di *M*_n non è più esatta.'],
      [46.5, 'Con *n* = 2 è ancora asimmetrica; con *n* = 10 la coda si accorcia, con *n* = 50 è quasi normale.'],
      [53, 'Teorema limite centrale: per *n* grande *M*_n è approssimativamente normale.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 16, 'Ogni campione, la sua media', '25 clienti per campione, tempi con scarto *σ* = 20 s') + heading(t, 16.9, 39.5, 'La legge di *M*_n si stringe', 'errore standard *σ*/√*n*: più dati, media più precisa') + heading(t, 40.3, 58.4, 'E se i dati non sono normali?', 'tempi asimmetrici: la legge di *M*_n dipende da *n*');

      /* capitolo 1: i dati sono dispersi, le medie no */
      const c1 = vis(t, 0.2, 16.6, 0.6, 0.6);
      if (c1 > 0.004) {
        let a = ln(60, 300, 580, 300, { stroke: C.soft, sw: 1.8 });
        for (let v = 0; v <= 100; v += 20) a += ln(M2X1(v), 300, M2X1(v), 306, { stroke: C.soft, sw: 1.8 }) + lb(M2X1(v), 325, v);
        a += tx(604, 325, 's', { size: 20, fill: C.soft, ta: 'start' });
        const bo = p(t, 0.3, 1);
        a += ln(60, M2_S1, 580, M2_S1, { stroke: C.line, sw: 1.4, op: bo });
        a += path(areaD((x) => Math.exp(-((x - 50) ** 2) / 800), 0, 100, M2X1, (v) => M2_S1 - 34 * v, M2_S1, 80), { fill: C.A, fo: 0.13 * bo, stroke: 'none' });
        const mu = p(t, 0.6, 1.6, E.io);
        a += ln(M2X1(50), 126, M2X1(50), 300, { stroke: C.C, sw: 2.2, da: '6 5', ...draw(mu) }) + tx(M2X1(50), 326, '*μ*', { size: 22, fill: C.C, op: mu });
        const D = m2A(), s = m2Idx(t), K = Math.floor(s), uu = s - K;
        let pile = '';
        for (let i = 0; i < Math.min(K, M2_NS); i++) pile += circ(D[i].x, D[i].y, 4.5, { fill: C.B, fo: 0.92, stroke: C.paper, sw: 0.8 });
        a += pile;
        if (K >= 0 && K < M2_NS) {
          const d = D[K];
          a += d.dots.map((q, j) => {
            const u = p(uu, 0.02 + 0.012 * j, 0.14 + 0.012 * j, E.back);
            return u > 0 ? circ(q.x, q.y, 4.2 * clamp(u, 0, 1.2), { fill: C.A, fo: 0.9, stroke: C.paper, sw: 1, op: 1 - p(uu, 0.8, 0.98) }) : '';
          }).join('');
          const um = p(uu, 0.3, 0.46, E.back), fall = p(uu, 0.56, 0.97, E.acc);
          if (um > 0) a += tri(lerp(M2X1(d.m), d.x, fall), lerp(M2_S1 + 9, d.y - 6, fall), 8 * clamp(um, 0, 1.2) * (1 - 0.4 * fall), C.B, 1);
          if (K === 0 && uu > 0.3 && uu < 0.57) a += tx(M2X1(d.m) - 14, M2_S1 + 31, 'media del campione', { size: 20, fill: C.B, ta: 'end', op: p(uu, 0.32, 0.45) });
        }
        /* parentesi: dati dispersi (±20 s), medie strette (±4 s) */
        const b1 = p(t, 12.6, 13.4), b2 = p(t, 14, 14.8);
        a += on(b1, brace(M2X1(30), M2X1(70), 122, C.A, b1, -1) + tx(M2X1(50), 108, 'dati: scarto *σ* = 20 s', { size: 21, fill: C.A, op: b1 }));
        a += on(b2, brace(M2X1(46), M2X1(54), 204, C.B, b2, -1) + tx(M2X1(54) + 12, 200, 'medie: scarto 4 s', { size: 21, fill: C.B, ta: 'start', op: b2 }));
        o += g({ op: c1 }, a);
      }

      /* capitolo 2: la legge di M_n per n = 25, 100, 400 */
      const c2 = vis(t, 16.9, 39.9, 0.6, 0.6);
      if (c2 > 0.004) {
        const B = m2B();
        let a = ln(60, M2_BY, 580, M2_BY, { stroke: C.soft, sw: 1.8 });
        for (let v = 30; v <= 70; v += 5) if (v !== 50) a += ln(M2X2(v), M2_BY, M2X2(v), M2_BY + 6, { stroke: C.soft, sw: 1.8 }) + lb(M2X2(v), M2_BY + 25, v);
        a += ln(M2X2(50), M2_BY, M2X2(50), M2_BY + 6, { stroke: C.C, sw: 2 }) + tx(M2X2(50), M2_BY + 25, '*μ* = 50', { size: 19, fill: C.C }) + tx(604, M2_BY + 25, 's', { size: 20, fill: C.soft, ta: 'start' });
        const mu = p(t, 17, 17.8, E.io);
        a += ln(M2X2(50), 124, M2X2(50), M2_BY, { stroke: C.C, sw: 2.2, da: '6 5', op: 0.85, ...draw(mu) });
        const TO = [31.1, 35.1, 99]; // quando l'istogramma della fase i esce
        const CT = [20.4, 33.3, 37.2]; // quando si disegna la curva della fase i
        const BT = [21.9, 33.9, 37.8]; // quando compare la parentesi dell'errore standard
        for (let i = 0; i < 3; i++) {
          const { n, ms, rank, se } = B[i], h1 = M2_H / (M2_M * 0.5);
          const hop = p(t, M2R[i][0] - 0.2, M2R[i][0] + 0.3) * (1 - p(t, TO[i], TO[i] + 0.6));
          const Kl = Math.floor(m2S(i, t - M2_TAU)), Kf = Math.floor(m2S(i, t));
          if (hop > 0.004) {
            const cnt = new Array(80).fill(0), band = new Array(80).fill(0), bd = p(t, 27, 27.8) * (1 - p(t, 31.1, 31.7));
            for (let j = 0; j < Math.min(Kl, M2_M); j++) {
              const b = clamp(Math.floor((ms[j] - 30) / 0.5), 0, 79);
              if (i === 0 && Math.abs(M2X2(30 + 0.5 * b + 0.25) - M2X2(50)) < 65) band[b]++; else cnt[b]++;
            }
            a += path(m2Bars(cnt, M2X2(30), 6.5, M2_BY, h1), { fill: C.B, fo: 0.6 * hop, stroke: C.B, sw: 0.8, so: 0.7 * hop });
            if (i === 0) a += path(m2Bars(band, M2X2(30), 6.5, M2_BY, h1), { fill: bd > 0.004 ? C.hi : C.B, fo: (bd > 0.004 ? 0.85 * bd + 0.6 * (1 - bd) : 0.6) * hop, stroke: bd > 0.004 ? C.hi : C.B, sw: 0.8, so: 0.7 * hop });
            for (let j = Kl; j < Math.min(Kf, M2_M); j++) {
              const u = (t - m2Rel(i, j)) / M2_TAU;
              if (u < 0 || u > 1) continue;
              const ty = M2_BY - h1 * (rank[j] + 1);
              a += circ(M2X2(ms[j]), lerp(96, ty, E.acc(u)), 3.2, { fill: C.B, op: hop * 0.9 });
            }
          }
          /* la curva esatta N(μ, σ²/n) e la sua parentesi; a fase conclusa restano i due punti di flesso e il valore */
          const fn = (x) => npdf(x, 50, se), Y = (d) => M2_BY - M2_H * d, ytop = Y(fn(50));
          const cu = p(t, CT[i], CT[i] + 1.1, E.io), later = i < 2 && t > TO[i] + 0.6 ? 1 : 0;
          if (cu > 0.004) a += path(curve(fn, 50 - 4.2 * se, 50 + 4.2 * se, M2X2, Y, 90), { stroke: C.hi, sw: later ? 2 : 3.4, lj: 'round', op: later ? 0.7 : 1, da: later ? '6 4' : undefined, ...(later ? {} : draw(cu)) });
          const bnd = i === 0 ? p(t, 26.6, 27.6) : 0; // la fascia di ±5 s prende il posto della parentesi, e questa non torna più
          const bo2 = p(t, BT[i], BT[i] + 0.7) * (1 - bnd) * (i < 2 ? 1 - p(t, TO[i], TO[i] + 0.4) : 1);
          a += on(bo2, brace(M2X2(50 - se), M2X2(50 + se), ytop - 8, C.ink, bo2, -1) + tx(M2X2(50), ytop - 24, '20/√' + n + ' = ' + (20 / Math.sqrt(n)) + ' s', { size: 21, stroke: C.paper, sw: 4, lj: 'round', paint_order: 'stroke', op: bo2 }));
          const lm = later ? p(t, TO[i] + 0.4, TO[i] + 1.2) : 0;
          if (lm > 0.004) a += circ(M2X2(50 + se), Y(fn(50 + se)), 4.5, { fill: C.paper, stroke: C.hi, sw: 2, op: lm }) + circ(M2X2(50 - se), Y(fn(50 - se)), 4.5, { fill: C.paper, stroke: C.hi, sw: 2, op: lm }) + tx(M2X2(50 + se) + 10, Y(fn(50 + se)) - 6, '±' + 20 / Math.sqrt(n) + ' s', { size: 19, ta: 'start', fill: C.soft, op: lm });
        }
        /* etichetta di n e fascia di ±5 s per n = 25 */
        const nl = t < 31.1 ? 0 : t < 35.1 ? 1 : 2, nlab = [25, 100, 400][nl];
        a += tx(60, 112, '*n* = ' + nlab, { size: 32, ta: 'start', fill: C.B, op: p(t, 17.4, 18.2) });
        const bd = p(t, 26.6, 27.6) * (1 - p(t, 31.1, 31.7));
        if (bd > 0.004) {
          const fn = (x) => npdf(x, 50, 4), Y = (d) => M2_BY - M2_H * d;
          a += path(areaD(fn, 45, 55, M2X2, Y, M2_BY, 40), { fill: C.hi, fo: 0.4 * bd, stroke: 'none' }) + tx(M2X2(50), Y(fn(50)) - 24, '±5 s = 1,25 errori standard', { size: 20, fill: C.ink, stroke: C.paper, sw: 4, lj: 'round', paint_order: 'stroke', op: bd });
        }
        const pl = p(t, 28, 28.8) * (1 - p(t, 31.1, 31.7));
        a += on(pl, pills(343, [{ s: '*P*(|*M*_{25} − *μ*| < 5) = 2Φ(1,25) − 1 = 0,789', col: C.hi, op: pl }]));
        const sm = p(t, 38.2, 38.9);
        a += on(sm, pills(343, [{ s: 'quattro volte i dati: errore dimezzato', col: C.B, op: sm }]));
        o += g({ op: c2 }, a);
      }

      /* capitolo 3: dati asimmetrici, media standardizzata per n = 2, 10, 50 */
      const c3 = vis(t, 40.3, 58.4, 0.6, 0.01);
      if (c3 > 0.004) {
        const Z = m2C(), st = t < 47.2 ? 0 : t < 51.2 ? 1 : 2;
        let a = ln(60, M2_BY, 580, M2_BY, { stroke: C.soft, sw: 1.8 });
        for (let z = -3; z <= 4; z++) a += ln(M2ZX(z), M2_BY, M2ZX(z), M2_BY + 6, { stroke: C.soft, sw: 1.8 }) + lb(M2ZX(z), M2_BY + 25, z < 0 ? '−' + -z : z);
        a += tx(604, M2_BY + 25, '*z*', { size: 20, fill: C.soft, ta: 'start' });
        /* istogramma: pioggia per n = 2, poi le colonne si trasformano */
        const h1 = M2ZH / (M2_ZM * M2_ZW), g0 = p(t, 42.6, 44.8, E.out), m1 = E.io(seg(t, 47.2, 48.6)), m2 = E.io(seg(t, 51.2, 52.6));
        const hts = Z[0].map((c0, b) => (t < 47.2 ? c0 * g0 : t < 51.2 ? lerp(c0, Z[1][b], m1) : lerp(Z[1][b], Z[2][b], m2)));
        let d = '';
        for (let b = 0; b < M2_ZB; b++) if (hts[b] > 0.02) d += `M${f(M2ZX(-3.6 + M2_ZW * b) + 0.5)} ${M2_BY}v${f(-hts[b] * h1)}h${f(65 * M2_ZW - 1)}v${f(hts[b] * h1)}z`;
        a += path(d, { fill: C.B, fo: 0.6, stroke: C.B, sw: 0.8, so: 0.7 });
        a += path(curve((z) => npdf(z), -3.5, 4.5, M2ZX, (v) => M2_BY - M2ZH * v, 100), { stroke: C.hi, sw: 3.2, da: '8 6', lj: 'round', op: p(t, 41.2, 42.2) });
        a += on(p(t, 41.4, 42.2), tx(M2ZX(2.1), M2_BY - 50, '*N*(0, 1)', { size: 21, fill: C.hi, ta: 'start', stroke: C.paper, sw: 4, lj: 'round', paint_order: 'stroke', op: p(t, 41.4, 42.2) }));
        /* l'inserto: la legge asimmetrica dei dati */
        const io = p(t, 40.8, 41.8);
        if (io > 0.004) {
          const IX = (x) => 452 + 1.5 * (x - 30), IY = (v) => 138 - 40 * v;
          a += ln(452, 138, 606, 138, { stroke: C.soft, sw: 1.4, op: io }) + path(areaD((x) => Math.exp(-(x - 30) / 20), 30, 130, IX, IY, 138, 60), { fill: C.A, fo: 0.18 * io, stroke: 'none' }) + path(curve((x) => Math.exp(-(x - 30) / 20), 30, 130, IX, IY, 60), { stroke: C.A, sw: 2.6, lj: 'round', op: io });
          a += tx(530, 160, 'i dati: 30 s più una', { ff: SANS, size: 17, fill: C.soft, op: io }) + tx(530, 180, 'coda esponenziale', { ff: SANS, size: 17, fill: C.soft, op: io });
        }
        a += tx(60, 112, '*n* = ' + M2_ZN[st], { size: 32, ta: 'start', fill: C.B, op: p(t, 42.4, 43.2) });
        a += tx(60, 138, 'asimmetria ' + fm(2 / Math.sqrt(M2_ZN[st]), 2), { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: p(t, 42.4, 43.2) });
        const pl = p(t, 54.4, 55.2);
        a += on(pl, pills(343, [{ s: '(*M*_n − *μ*)/(*σ*/√*n*) →^d *N*(0, 1)', col: C.B, op: pl }]));
        o += g({ op: c3 }, a);
      }
      return o;
    },
  });

  /* ======================================================================
     6.6-6.7 · Il chi-quadro e la t di Student
     Le densità sono quelle esatte (Γ di Lanczos); i numeri nei sottotitoli (2 punti fuori da ±2 prima, 8 dopo,
     4,6 % e 11,6 %, quantili 2,776 / 2,262 / 1,960) vengono da questi semi e dalle tavole del testo.
     ====================================================================== */
  function lgam(x) { // logaritmo della funzione Γ (Lanczos)
    const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    let y = x, t = x + 5.5, s = 1.000000000190015;
    t -= (x + 0.5) * Math.log(t);
    for (let j = 0; j < 6; j++) s += c[j] / ++y;
    return -t + Math.log((2.5066282746310005 * s) / x);
  }
  const chi2pdf = (x, nu) => (x <= 0 ? 0 : Math.exp((nu / 2 - 1) * Math.log(x) - x / 2 - (nu / 2) * Math.log(2) - lgam(nu / 2)));
  const tpdf = (x, nu) => (nu === Infinity ? npdf(x) : Math.exp(lgam((nu + 1) / 2) - lgam(nu / 2) - 0.5 * Math.log(nu * Math.PI) - ((nu + 1) / 2) * Math.log(1 + (x * x) / nu)));
  /* probabilità esatta della colonna [b, b + 1) del chi-quadro con ν gradi di libertà */
  function chiBin(nu, b) {
    if (nu === 1) return 2 * (Phi(Math.sqrt(b + 1)) - Phi(Math.sqrt(b)));
    let s = 0;
    for (let i = 0; i < 40; i++) s += chi2pdf(b + (i + 0.5) / 40, nu) / 40;
    return s;
  }
  const V3X = (v) => 40 + 24 * v, V3B = 290; // capitolo 1: asse di V (da 0 a 22), base degli istogrammi
  const V3_NU = [1, 4, 9], V3_SEED = [80738, 13697, 48017], V3_M = 300, V3_TS = [0.5, 7, 13.5]; // ν, semi, estrazioni, inizio di ogni fase
  /* istante di partenza e durata del volo di ogni estrazione: le prime due (cartellone) una alla volta, le altre a pioggia */
  const v3Sim = once(() => V3_NU.map((nu, i) => {
    const vs = [], zs = [], rank = [], rel = [], cnt = new Array(22).fill(0), ts = V3_TS[i], ta = ts + 3.3, tb = ts + 5.2;
    for (let k = 0; k < V3_M; k++) {
      let v = 0;
      const z = [];
      for (let j = 0; j < nu; j++) {
        const q = gauss(V3_SEED[i] + nu * k + j);
        z.push(q);
        v += q * q;
      }
      vs.push(v);
      if (k < 2) zs.push(z);
      const b = Math.min(21, Math.floor(v));
      rank.push(cnt[b]);
      cnt[b]++;
      rel.push(k < 2 ? ts + 1.5 * k + 1.3 : ta + (tb - ta) * ((k - 1) / (V3_M - 2)) ** (1 / 2.2));
    }
    let pm = 0;
    for (let b = 0; b < 22; b++) pm = Math.max(pm, chiBin(nu, b));
    return { nu, vs, zs, rank, rel, K: 135 / pm };
  }));
  /* capitolo 2: 60 punti (z, divisore d = √(V/4), t = z/d) con ν = 4 */
  const T3X = (x) => 320 + 40 * x;
  const t3Pairs = once(() => {
    const D = [];
    for (let j = 0; j < 60; j++) {
      const z = gauss(211021 + 5 * j);
      let v = 0;
      for (let k = 1; k <= 4; k++) v += gauss(211021 + 5 * j + k) ** 2;
      const d = Math.sqrt(v / 4);
      D.push({ z, d, t: z / d });
    }
    const stack = (key) => {
      const cnt = {};
      return D.map((q) => {
        const b = Math.floor((Math.max(-6.9, Math.min(6.9, q[key])) + 7) / 0.25), st = cnt[b] || 0;
        cnt[b] = st + 1;
        return V3B - 5 - 9 * st;
      });
    };
    const y0 = stack('z'), y1 = stack('t');
    D.forEach((q, j) => { q.y0 = y0[j]; q.y1 = y1[j]; });
    return { D, nz: D.filter((q) => Math.abs(q.z) > 2).length, nt: D.filter((q) => Math.abs(q.t) > 2).length };
  });
  /* capitolo 3: ν = 1, 4, 9, 30, ∞ con il quantile 0,975 e l'intervallo (5°-95° percentile) del divisore √(V/ν), dalle tavole */
  const T3_ST = [
    { nu: 1, q: 12.706, lo: 0.063, hi: 1.96 },
    { nu: 4, q: 2.776, lo: 0.42, hi: 1.54 },
    { nu: 9, q: 2.262, lo: 0.61, hi: 1.37 },
    { nu: 30, q: 2.042, lo: 0.785, hi: 1.208 },
    { nu: Infinity, q: 1.96, lo: 1, hi: 1 },
  ];
  const T3_TM = [42.2, 45.6, 50.2, 53]; // inizio di ogni trasformazione fra una fase e la successiva (dura 1,2 s)
  const T3H = 300; // pixel per unità di densità nel capitolo 3
  const nuTxt = (nu) => (nu === Infinity ? '∞' : String(nu));

  PV.add('tvsnormale', {
    sec: '6.6–6.7',
    short: 'Chi-quadro e t di Student',
    title: 'La legge chi-quadro e la t di Student: code più pesanti della normale',
    alt: 'Animazione: la somma dei quadrati di ν normali standard indipendenti ha legge chi-quadro (istogrammi per ν = 1, 4, 9, con media ν e varianza 2ν). Poi una normale Z divisa per √(V/ν), con V chi-quadro: sessanta punti normali vengono divisi ciascuno per il proprio divisore casuale; quelli con divisore piccolo si allontanano da 0, e oltre ±2 i punti passano da 2 a 8: è la t di Student con ν = 4, con code più pesanti (11,6 % oltre ±2 contro 4,6 % della normale). Infine le curve t per ν = 1, 4, 9, 30 si avvicinano alla normale standard: il quantile 0,975 scende da 12,706 a 2,776, 2,262 (ν = 9) e 2,042, contro 1,960; il divisore tende a 1.',
    dur: 58,
    poster: 36.5,
    chap: [[0, 'Somme di quadrati: il chi-quadro'], [19, 'Una normale divisa per un divisore casuale'], [38, 'Più gradi di libertà, più normale']],
    caps: [
      [0, 'Una normale standard al quadrato: *V* = *Z*² è sempre positiva e di solito piccola.'],
      [6.5, 'Sommo i quadrati di ν = 4 normali indipendenti: *V* = *Z*_1² + … + *Z*_4². Ripetuto, dà una curva storta.'],
      [13, 'Con ν = 9 la curva si sposta e si allarga: media ν, varianza 2ν. È la legge chi-quadro χ^2_ν.'],
      [19, 'Senza *σ* uso *S*: il rapporto è una normale *Z* divisa per √(*V*/ν), che è casuale.'],
      [24.5, 'Divido ogni punto per il suo √(*V*/ν): se è piccolo il punto si allontana da 0, se è grande si avvicina.'],
      [31, 'È la t di Student con ν = 4: più probabilità nelle code, 11,6 % oltre ±2 contro il 4,6 % della normale.'],
      [38, 'Al crescere dei gradi di libertà la t si avvicina alla normale: con ν = 1 (la Cauchy) le code sono enormi.'],
      [44.5, 'Il quantile 0,975 scende: 2,776 per ν = 4, 2,262 per ν = 9, contro 1,960 della normale.'],
      [50.5, 'Per ν grande *V*/ν tende a 1: il denominatore non oscilla più e *T* si avvicina a *Z*.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 19.2, 'Somme di quadrati: il chi-quadro', '*V* = *Z*_1² + … + *Z*_ν², con le *Z* normali standard indipendenti') + heading(t, 19.3, 37.6, 'Una normale divisa per un divisore casuale', 'così è fatto (*M*_n − *μ*)/(*S*/√*n*), per dati normali') + heading(t, 38.3, 58.4, 'Più gradi di libertà, più normale', 'la t_ν si avvicina a *N*(0, 1) al crescere di ν');

      /* capitolo 1: tre fasi (ν = 1, 4, 9): un cartellone con i quadrati in fila, poi la pioggia di valori di V */
      const c1 = vis(t, 0.2, 19.3, 0.6, 0.5);
      if (c1 > 0.004) {
        const S = v3Sim();
        let a = ln(40, V3B, 580, V3B, { stroke: C.soft, sw: 1.8 });
        for (let v = 0; v <= 20; v += 5) a += ln(V3X(v), V3B, V3X(v), V3B + 6, { stroke: C.soft, sw: 1.8 }) + lb(V3X(v), V3B + 25, v);
        a += tx(604, V3B + 25, '*V*', { size: 22, fill: C.soft, ta: 'start' });
        for (let i = 0; i < 3; i++) {
          const { nu, vs, zs, rank, rel, K } = S[i], ts = V3_TS[i], te = i < 2 ? V3_TS[i + 1] : 99;
          const hop = p(t, ts, ts + 0.3) * (1 - p(t, te - 0.5, te));
          if (hop <= 0.004) continue;
          let b = '';
          const cnt = new Array(22).fill(0);
          for (let j = 0; j < V3_M; j++) {
            const u = (t - rel[j]) / 0.5;
            if (u >= 1) cnt[Math.min(21, Math.floor(vs[j]))]++;
            else if (u > 0 && j >= 2) b += circ(V3X(vs[j]), lerp(138, V3B - (K / V3_M) * (rank[j] + 1), E.acc(u)), 3.1, { fill: C.B, op: 0.9 });
            else if (u > 0) b += circ(V3X(vs[j]), lerp(116, V3B - (K / V3_M) * (rank[j] + 1), E.acc(u)), 4.5, { fill: C.B, stroke: C.paper, sw: 1.2 });
          }
          b += path(m2Bars(cnt, V3X(0), 24, V3B, K / V3_M, 0.7), { fill: C.B, fo: 0.6, stroke: C.B, sw: 0.8, so: 0.7 });
          /* il cartellone dei primi due tiri: i quadrati in fila, di lunghezza z² (una unità = 24 px) */
          for (let k = 0; k < 2; k++) {
            const c0 = ts + 1.5 * k, uu = seg(t, c0, c0 + 1.5);
            if (uu <= 0 || uu >= 1) continue;
            const fadeB = 1 - p(uu, 0.9, 1), z = zs[k], per = 0.45 / nu;
            let x = 40;
            for (let j = 0; j < nu; j++) {
              const w = 24 * z[j] * z[j], gr = p(uu, 0.08 + per * j, 0.08 + per * j + Math.max(0.12, per * 1.2));
              if (gr > 0) b += rect(x, 104, w * gr, 24, { fill: C.A, fo: j % 2 ? 0.45 : 0.85, stroke: C.paper, sw: 1, op: fadeB });
              x += w;
            }
            const lab = p(uu, 0.5, 0.65) * fadeB;
            if (nu === 1) b += on(lab, tx(40, 154, '*Z* = ' + fm(z[0], 2), { size: 20, ta: 'start', fill: C.A, op: lab }) + tx(x + 10, 124, '*Z*² = ' + fm(vs[k], 2), { size: 20, ta: 'start', op: lab }));
            else b += on(lab, tx(x + 10, 124, '*V* = ' + fm(vs[k], 1), { size: 20, ta: 'start', op: lab }));
          }
          /* la curva esatta, la media ν e i numeri */
          const cu = p(t, ts + 5.2, ts + 6.1, E.io), fn = (x) => chi2pdf(x, nu) * K, Y = (d) => V3B - Math.min(d, 175);
          if (cu > 0.004) {
            b += path(curve(fn, nu === 1 ? 0.05 : 0.02, 22, V3X, Y, 140), { stroke: C.hi, sw: 3.4, lj: 'round', ...draw(cu) });
            const mo = p(t, ts + 5.6, ts + 6.3);
            b += ln(V3X(nu), V3B, V3X(nu), V3B - 150, { stroke: C.C, sw: 2.2, da: '6 5', op: mo }) + on(mo, tx(V3X(nu) + 8, V3B - 154, 'media', { ff: SANS, size: 17, fill: C.C, ta: 'start', stroke: C.paper, sw: 4, lj: 'round', paint_order: 'stroke', op: mo }));
            b += on(mo, tx(616, 168, 'media ' + nu, { size: 24, ta: 'end', op: mo }) + tx(616, 198, 'varianza ' + 2 * nu, { size: 24, ta: 'end', op: mo }));
          }
          b += tx(616, 140, '*ν* = ' + nu, { size: 34, ta: 'end', fill: C.C, op: p(t, ts + 0.3, ts + 0.9) });
          a += g({ op: hop }, b);
        }
        o += g({ op: c1 }, a);
      }

      /* capitolo 2: sessanta punti normali, ciascuno diviso per il proprio divisore (ν = 4) */
      const c2 = vis(t, 19.3, 37.8, 0.5, 0.6);
      if (c2 > 0.004) {
        const { D, nz, nt } = t3Pairs();
        let a = ln(60, V3B, 580, V3B, { stroke: C.soft, sw: 1.8 });
        for (let x = -6; x <= 6; x += 2) a += ln(T3X(x), V3B, T3X(x), V3B + 6, { stroke: C.soft, sw: 1.8 }) + lb(T3X(x), V3B + 25, x < 0 ? '−' + -x : x);
        /* la formula: T = Z / √(V/ν) */
        const fo = p(t, 19.8, 20.8);
        a += on(fo, tx(238, 120, '*T* =', { size: 32, ta: 'end', op: fo }) + fr(292, 118, '*Z*', '√(*V*/ν)', { size: 30, nf: C.A, df: C.B, op: fo }) + tx(356, 110, 'normale standard', { ff: SANS, size: 17, fill: C.A, ta: 'start', op: fo }) + tx(356, 142, 'casuale, attorno a 1', { ff: SANS, size: 17, fill: C.B, ta: 'start', op: fo }));
        const KD = lerp(135, T3H, E.io(seg(t, 29.8, 31.2))), Yc = (d) => V3B - KD * d;
        /* la normale, di riferimento; la t_4 entra a fine scivolamento */
        const nu1 = p(t, 21, 22);
        a += path(curve((x) => npdf(x), -6.5, 6.5, T3X, Yc, 120), { stroke: C.hi, sw: 3, da: '8 6', lj: 'round', op: nu1 });
        const tt = p(t, 28, 29.2, E.io);
        if (tt > 0.004) a += path(curve((x) => tpdf(x, 4), -6.8, 6.8, T3X, Yc, 140), { stroke: C.A, sw: 3.4, lj: 'round', ...draw(tt) });
        /* le due code oltre ±2 */
        const tl = p(t, 32.2, 33.4);
        if (tl > 0.004) {
          const tailD = (fn, sg) => areaD(fn, 2 * sg, 6.8 * sg, T3X, Yc, V3B, 40);
          a += path(tailD((x) => tpdf(x, 4), 1), { fill: C.A, fo: 0.4 * tl, stroke: 'none' }) + path(tailD((x) => tpdf(x, 4), -1), { fill: C.A, fo: 0.4 * tl, stroke: 'none' }) + path(tailD((x) => npdf(x), 1), { fill: C.hi, fo: 0.7 * tl, stroke: 'none' }) + path(tailD((x) => npdf(x), -1), { fill: C.hi, fo: 0.7 * tl, stroke: 'none' });
        }
        /* i punti */
        const dop = 1 - p(t, 30.4, 31.4), u = E.io(seg(t, 24.8, 27.8));
        if (dop > 0.004) {
          D.forEach((q, j) => {
            const r0 = 20.2 + 1.9 * (j / 60), fall = p(t, r0, r0 + 0.5, E.acc);
            if (fall <= 0) return;
            const dx = Math.max(-6.9, Math.min(6.9, q.z * q.d ** -u)), x = T3X(dx), y = lerp(lerp(164, q.y0, fall), q.y1, u);
            const out = q.d < 1 && u > 0.02;
            a += circ(x, y, 4.3, { fill: out ? C.B : C.A, fo: 0.9, stroke: C.paper, sw: 1, op: dop });
            if (u > 0.98 && Math.abs(q.t) > 2) a += circ(x, y, 7.4, { stroke: C.hi, sw: 2, op: dop * p(t, 28.2, 29) });
          });
          /* due punti spiegati con i numeri: z ÷ d = t */
          [0, 1].forEach((j) => {
            const q = D[j], lab = p(t, 23 + 0.4 * j, 23.8 + 0.4 * j) * dop;
            if (lab <= 0.004) return;
            const x = T3X(Math.max(-6.9, Math.min(6.9, q.z * q.d ** -u)));
            a += tx(x, j ? 206 : 226, fm(q.z, 2) + ' ÷ ' + fm(q.d, 2) + (u > 0.97 ? ' = ' + fm(q.t, 2) : ''), { size: 19, fill: j ? C.A : C.B, stroke: C.paper, sw: 4, lj: 'round', paint_order: 'stroke', op: lab });
          });
          const lg = p(t, 24.6, 25.4) * dop;
          a += on(lg, pills(343, [{ s: 'si allontana: divisore < 1', col: C.B, op: lg }, { s: 'si avvicina: divisore > 1', col: C.A, op: lg }]));
        }
        /* i conti */
        const cp = p(t, 22.6, 23.4) * (1 - p(t, 31.6, 32.2)), cd = p(t, 28, 28.8) * (1 - p(t, 31.6, 32.2));
        a += on(cp, tx(616, 168, 'oltre ±2: ' + nz + ' punti', { size: 22, ta: 'end', fill: C.hi, op: cp }));
        a += on(cd, tx(616, 196, 'poi: ' + nt + ' punti', { size: 22, ta: 'end', fill: C.A, op: cd }));
        const pc = p(t, 33, 33.8), bw = E.out(p(t, 33.2, 34.4, E.lin));
        a += on(pc, tx(616, 172, 'probabilità oltre ±2', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: pc }) + tx(444, 202, 'normale', { size: 20, ta: 'end', fill: C.hi, op: pc }) + tx(444, 230, '*t*_4', { size: 20, ta: 'end', fill: C.A, op: pc }));
        a += rect(450, 186, 8 * 4.55 * bw, 20, { rx: 3, fill: C.hi, fo: 0.8, op: pc }) + rect(450, 214, 8 * 11.6 * bw, 20, { rx: 3, fill: C.A, fo: 0.8, op: pc });
        const pv = p(t, 34.2, 34.9);
        a += on(pv, tx(450 + 8 * 4.55 + 8, 203, '4,6 %', { size: 20, ta: 'start', op: pv }) + tx(450 + 8 * 11.6 + 8, 231, '11,6 %', { size: 20, ta: 'start', op: pv }));
        const cl = p(t, 21.2, 22);
        a += on(cl, tx(T3X(-2.1), 250, '*N*(0, 1)', { size: 20, ta: 'end', fill: C.hi, stroke: C.paper, sw: 4, lj: 'round', paint_order: 'stroke', op: cl }));
        const cb = p(t, 29.4, 30.2);
        a += on(cb, tx(T3X(2.3), 250, '*t*_4', { size: 20, ta: 'start', fill: C.A, stroke: C.paper, sw: 4, lj: 'round', paint_order: 'stroke', op: cb }));
        const nl = p(t, 34, 34.8);
        a += on(nl, tx(60, 150, '*ν* = 4', { size: 32, ta: 'start', fill: C.C, op: nl }));
        o += g({ op: c2 }, a);
      }

      /* capitolo 3: t_ν per ν = 1, 4, 9, 30, ∞: curva, quantile 0,975, divisore */
      const c3 = vis(t, 38.3, 58.4, 0.6, 0.01);
      if (c3 > 0.004) {
        let k = 0;
        T3_TM.forEach((tm, i) => { if (t >= tm) k = i + 1; });
        const e = k ? E.io(seg(t, T3_TM[k - 1], T3_TM[k - 1] + 1.2)) : 0, A0 = T3_ST[k === 0 ? 0 : k - 1], A1 = T3_ST[k === 0 ? 0 : k];
        const dens = (x) => lerp(tpdf(x, A0.nu), tpdf(x, A1.nu), e), Yc = (d) => V3B - T3H * d;
        let a = ln(60, V3B, 580, V3B, { stroke: C.soft, sw: 1.8 });
        for (let x = -6; x <= 6; x += 2) a += ln(T3X(x), V3B, T3X(x), V3B + 6, { stroke: C.soft, sw: 1.8 }) + lb(T3X(x), V3B + 25, x < 0 ? '−' + -x : x);
        const ac = p(t, 38.8, 39.8);
        a += path(curve((x) => npdf(x), -6.8, 6.8, T3X, Yc, 120), { stroke: C.hi, sw: 3, da: '8 6', lj: 'round', op: ac });
        a += path(areaD(dens, -6.8, 6.8, T3X, Yc, V3B, 120), { fill: C.A, fo: 0.14 * ac, stroke: 'none' }) + path(curve(dens, -6.8, 6.8, T3X, Yc, 120), { stroke: C.A, sw: 3.4, lj: 'round', op: ac });
        /* il quantile 0,975: la t (blu) e la normale (oro) */
        const q = lerp(A0.q, A1.q, e), qx = Math.min(T3X(q), 596), qn = T3X(1.96);
        const mo = p(t, 39.6, 40.4);
        a += ln(qn, V3B, qn, V3B - 70, { stroke: C.hi, sw: 2.4, da: '5 4', op: mo }) + ln(qx, V3B, qx, V3B - 46, { stroke: C.A, sw: 2.6, op: mo });
        a += on(mo, tx(616, 104, 'quantile 0,975', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: mo }) + tx(616, 134, '*t* = ' + fm(q, 3) + (q > 7 ? ' →' : ''), { size: 26, ta: 'end', fill: C.A, op: mo }) + tx(616, 160, 'normale: 1,960', { size: 22, ta: 'end', fill: C.hi, op: mo }));
        /* ν e il divisore */
        const nuNow = e > 0.5 ? A1.nu : A0.nu;
        a += tx(50, 206, '*ν* = ' + nuTxt(nuNow), { size: 34, ta: 'start', fill: C.C, op: mo });
        const DX = (v) => 50 + 75 * v, lo = lerp(A0.lo, A1.lo, e), hi = lerp(A0.hi, A1.hi, e), dv = p(t, 40.4, 41.2);
        a += on(dv, tx(50, 98, 'il divisore √(*V*/ν): 90 % dei casi', { ff: SANS, size: 17, fill: C.B, ta: 'start', op: dv }) + ln(DX(0), 126, DX(2), 126, { stroke: C.soft, sw: 1.6, op: dv }) + rect(DX(lo), 118, Math.max(2, DX(hi) - DX(lo)), 16, { rx: 3, fill: C.B, fo: 0.55 * dv, stroke: C.B, sw: 1.4, so: dv }) + ln(DX(1), 112, DX(1), 140, { stroke: C.ink, sw: 2, op: dv }));
        a += on(dv, lb(DX(0), 160, '0', { op: dv }) + lb(DX(1), 160, '1', { op: dv }) + lb(DX(2), 160, '2', { op: dv }));
        o += g({ op: c3 }, a);
      }
      return o;
    },
  });

  /* ======================================================================
     6.11 · Il bersaglio: distorsione, errore quadratico medio, consistenza
     I tiri sono coppie (x, y) con media e varianza esatte (standardizzate): così distorsione², varianza ed EQM
     scritti nel disegno tornano esattamente (EQM = varianza + distorsione², che sul bersaglio è il teorema di Pitagora).
     ====================================================================== */
  const b4Cache = {};
  /* 30 coppie di normali standard deterministiche, centrate e con varianza 1 per coordinata (le stesse per seme) */
  function b4Z(seed, N = 30) {
    const key = seed + ':' + N;
    if (b4Cache[key]) return b4Cache[key];
    const raw = [];
    for (let i = 0; i < N; i++) raw.push([gauss(seed + 2 * i), gauss(seed + 2 * i + 1)]);
    const out = raw.map((q) => q.slice());
    for (let c = 0; c < 2; c++) {
      const m = raw.reduce((a, q) => a + q[c], 0) / N, sd = Math.sqrt(raw.reduce((a, q) => a + (q[c] - m) ** 2, 0) / N);
      out.forEach((q, i) => (q[c] = (raw[i][c] - m) / sd));
    }
    return (b4Cache[key] = out);
  }
  /* bersaglio: cinque anelli (1 anello = 1 unità), il centro è il parametro */
  function b4Target(cx, cy, R, op = 1, nr = 5) {
    let s = '';
    for (let k = nr; k >= 1; k--) s += circ(cx, cy, (R * k) / nr, { fill: k === 1 ? C.C : 'none', fo: 0.1, stroke: k === nr ? C.soft : C.line, sw: k === nr ? 1.8 : 1.3 });
    return g({ op }, s + circ(cx, cy, 3, { fill: C.C }));
  }
  const b4Cross = (x, y, r, col, op = 1, sw = 2.8) => path(`M${f(x - r)} ${f(y)}H${f(x + r)}M${f(x)} ${f(y - r)}V${f(y + r)}`, { stroke: col, sw, lc: 'round', op });
  const B1 = { cx: 170, cy: 216, k: 27.5 }; // capitolo 1: bersaglio grande (4 anelli, 27,5 px per anello)
  const B1_BIAS = [1.2, -0.9], B1_S = Math.SQRT1_2; // distorsione (1,5 anelli) e scarto per coordinata: varianza 2·0,5 = 1
  const B1_VAR = 2 * B1_S * B1_S, B1_B2 = B1_BIAS[0] ** 2 + B1_BIAS[1] ** 2, B1_EQM = B1_VAR + B1_B2; // 1,00; 2,25; 3,25
  const B1_T = (i) => 1.2 + 5.4 * (i / 29) ** 1.6; // istante del tiro i
  /* i quattro stimatori del capitolo 2: [scarto², distorsione x, y, seme] */
  const B2 = [[0.2, 0, 0, 5101], [0.2, 1.2, 0.6, 5201], [1.7, 0, 0, 5301], [1.7, -1.2, -0.6, 5401]];
  const B2_TA = [21.3, 26, 30.6, 35.2];
  const B2_CELL = [[14, 86], [324, 86], [14, 206], [324, 206]]; // angolo in alto a sinistra di ogni cella
  const B2_TIT = ['centrato e stretto', 'spostato, stretto', 'centrato, molto largo', 'spostato e largo'];
  /* capitolo 3: la media (la nuvola si stringe) e il solo primo dato (la nuvola resta larga) */
  const B3_N = [10, 40, 160, 640], B3_T = [40.4, 44.4, 48.2, 52];
  const B3 = { lx: 172, rx: 468, cy: 226, R: 76, k: 15.2, s0: 1.5 };
  const b3S = (k) => B3.s0 / Math.sqrt(B3_N[k] / 10);

  PV.add('bersaglio', {
    sec: '6.11',
    short: 'Il bersaglio: distorsione ed EQM',
    title: 'Distorsione, errore quadratico medio, consistenza: il tiro a segno',
    alt: 'Animazione: un tiro a segno in cui il centro del bersaglio è il parametro θ e ogni campione è un tiro. I tiri formano una nuvola: il suo centro è spostato dal bersaglio (distorsione 1,5), la larghezza è la varianza (1,00) e il tiro tipico è l’EQM (3,25): le tre misure formano un triangolo rettangolo, EQM = varianza + distorsione². Quattro stimatori (centrato e stretto, spostato, largo, spostato e largo) hanno EQM 0,40, 2,20, 3,40 e 5,20. Poi, per n = 10, 40, 160 e 640, la nuvola della media si stringe sul bersaglio (consistenza), mentre quella del solo primo dato resta larga: non distorto, ma non consistente.',
    dur: 58,
    poster: 20,
    chap: [[0, 'Il tiro a segno'], [21, 'Quattro stimatori'], [40, 'Più dati: la consistenza']],
    caps: [
      [0, 'Un tiro a segno: il centro del bersaglio è il parametro *θ*; ogni campione è un tiro, cioè una stima.'],
      [6.5, 'I tiri formano una nuvola. Il suo centro, la media dello stimatore, non coincide col bersaglio: la distanza è la distorsione.'],
      [14, 'La larghezza della nuvola è la varianza, il tiro tipico è l’EQM: i tre pezzi formano un triangolo rettangolo.'],
      [21, 'Nuvola stretta e centrata: nessuna distorsione, poca varianza, EQM piccolo.'],
      [25.8, 'Stretta ma spostata: poca varianza, però la distorsione pesa nell’EQM.'],
      [30.4, 'Centrata ma larghissima: giusta in media, pessima a ogni tiro.'],
      [35, 'Entrambi i difetti. L’EQM è sempre la varianza più la distorsione al quadrato.'],
      [40, 'Consistenza: con più dati le stime si avvicinano al valore vero. Conto i tiri fuori dal cerchio ε.'],
      [46, 'La media si stringe e restano sempre meno tiri fuori. Il solo primo dato *X*_1 è centrato, ma la sua nuvola non si stringe mai.'],
      [54.2, 'La non distorsione non basta: *X*_1 non è consistente.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 20.6, 'Il tiro a segno', 'ogni tiro è la stima θ̂ di un campione') + heading(t, 21.2, 39.5, 'Quattro stimatori a confronto', 'EQM = varianza + distorsione²') + heading(t, 40.2, 58.4, 'Più dati: la consistenza', 'θ̂_n → θ: la nuvola si stringe sul bersaglio');

      /* capitolo 1: un bersaglio, la nuvola, il centro, la distorsione, la larghezza, il tiro tipico, Pitagora */
      const c1 = vis(t, 0.2, 21, 0.6, 0.6);
      if (c1 > 0.004) {
        const { cx, cy, k } = B1, Z = b4Z(4401), bx = cx + k * B1_BIAS[0], by = cy + k * B1_BIAS[1];
        let a = b4Target(cx, cy, 4 * k, p(t, 0.3, 1.2), 4);
        const rows = [
          [1, (x, y, op) => circ(x, y, 5, { fill: C.C, op }), '*θ*: il valore vero'],
          [2.4, (x, y, op) => circ(x, y, 5, { fill: C.B, op }), 'ogni tiro: una stima θ̂'],
          [7, (x, y, op) => b4Cross(x, y, 6, C.A, op), 'centro: *E*[θ̂] (media)'],
          [9.2, (x, y, op) => path(`M${f(x - 7)} ${f(y + 5)}L${f(x + 7)} ${f(y - 5)}`, { stroke: C.C, sw: 2.8, lc: 'round', op }), 'distorsione *b* = 1,5'],
          [12.6, (x, y, op) => circ(x, y, 6, { stroke: C.A, sw: 2, da: '3 3', op }), 'larghezza: varianza 1,00'],
          [15.6, (x, y, op) => circ(x, y, 6, { stroke: C.ink, sw: 2, da: '3 3', op }), 'tiro tipico: EQM 3,25'],
        ];
        rows.forEach(([t0, icon, lab], i) => {
          const u = p(t, t0, t0 + 0.7);
          if (u > 0.004) a += icon(374, 134 + 30 * i, u) + tx(392, 140 + 30 * i, lab, { ff: SANS, size: 17, ta: 'start', op: u });
        });
        /* i tiri: arrivano uno alla volta, sempre più in fretta */
        const dimS = 1 - 0.6 * p(t, 17.2, 18.2);
        Z.forEach((q, i) => {
          const u = p(t, B1_T(i), B1_T(i) + 0.4, E.back);
          if (u > 0) a += circ(bx + k * B1_S * q[0], by + k * B1_S * q[1], 4.6 * clamp(u, 0, 1.2), { fill: C.B, fo: 0.92, stroke: C.paper, sw: 1.2, op: dimS });
        });
        const cu = p(t, 7, 7.7, E.back);
        a += on(cu, b4Cross(bx, by, 8 * clamp(cu, 0, 1.2), C.A, 1, 3));
        /* la distorsione: dal centro del bersaglio al centro della nuvola */
        const bu = p(t, 9.2, 10.6, E.io);
        if (bu > 0.004) a += arrow(cx, cy, bx, by, bu, C.C, 1, 3);
        const bl = p(t, 10.4, 11.2);
        a += on(bl, tx(cx + k * 0.5, cy + k * 0.05 + 24, '*b*', { size: 24, fill: C.C, stroke: C.paper, sw: 4, lj: 'round', paint_order: 'stroke', op: bl * (1 - p(t, 17.2, 17.8)) }));
        /* la larghezza della nuvola e il tiro tipico */
        const wu = p(t, 12.6, 13.8, E.io), eu = p(t, 15.6, 16.8, E.io);
        if (wu > 0.004) a += circ(bx, by, k * Math.sqrt(B1_VAR) * wu, { stroke: C.A, sw: 2.6, da: '6 4' });
        if (eu > 0.004) a += circ(cx, cy, k * Math.sqrt(B1_EQM) * eu, { stroke: C.ink, sw: 2.6, da: '6 4' });
        /* il triangolo rettangolo: distorsione (1,5), scarto (1,0), scarto quadratico dal bersaglio (1,8) */
        const tu = p(t, 17.4, 18.8, E.io);
        if (tu > 0.004) {
          const bl2 = Math.sqrt(B1_B2), ux = B1_BIAS[0] / bl2, uy = B1_BIAS[1] / bl2, qx = -uy, qy = ux, sv = k * Math.sqrt(B1_VAR); // u = verso della distorsione, q = perpendicolare
          const px = bx + qx * sv, py = by + qy * sv, hx = px - cx, hy = py - cy, hl = Math.hypot(hx, hy);
          let nx = hy / hl, ny = -hx / hl;
          if (nx * (bx - cx) + ny * (by - cy) > 0) { nx = -nx; ny = -ny; } // normale della ipotenusa, rivolta lontano dalla nuvola
          const hl2 = { stroke: C.paper, sw: 4.5, lj: 'round', paint_order: 'stroke' };
          a += path(`M${f(bx)} ${f(by)}L${f(lerp(bx, px, tu))} ${f(lerp(by, py, tu))}`, { stroke: C.A, sw: 4, lc: 'round' }) + path(`M${f(cx)} ${f(cy)}L${f(lerp(cx, px, tu))} ${f(lerp(cy, py, tu))}`, { stroke: C.ink, sw: 4, lc: 'round' });
          const sq = 8;
          a += path(`M${f(bx - sq * ux)} ${f(by - sq * uy)}L${f(bx - sq * ux + sq * qx)} ${f(by - sq * uy + sq * qy)}L${f(bx + sq * qx)} ${f(by + sq * qy)}`, { stroke: C.ink, sw: 2, op: tu });
          const lt = p(t, 18.2, 18.9);
          a += on(lt, tx((cx + bx) / 2 - 18 * qx, (cy + by) / 2 - 18 * qy + 7, '1,5', { size: 24, fill: C.C, op: lt, ...hl2 }) + tx((bx + px) / 2 + 18 * ux, (by + py) / 2 + 18 * uy + 7, '1,0', { size: 24, fill: C.A, ta: 'start', op: lt, ...hl2 }) + tx((cx + px) / 2 + 22 * nx, (cy + py) / 2 + 22 * ny + 7, '1,8', { size: 24, op: lt, ...hl2 }));
        }
        const pl = p(t, 18.6, 19.4);
        a += on(pl, pills(343, [{ s: 'EQM = varianza + distorsione²:  3,25 = 1,00 + 2,25', col: C.ink, op: pl }]));
        o += g({ op: c1 }, a);
      }

      /* capitolo 2: quattro stimatori, ciascuno con la sua nuvola e i suoi numeri */
      const c2 = vis(t, 21.2, 39.9, 0.5, 0.6);
      if (c2 > 0.004) {
        let a = '';
        B2.forEach(([s2, bxu, byu, seed], i) => {
          const ta = B2_TA[i], [x0, y0] = B2_CELL[i], tcx = x0 + 62, tcy = y0 + 56, kk = 10.4, Z = b4Z(seed), sd = Math.sqrt(s2);
          const vr = 2 * s2, b2 = bxu * bxu + byu * byu, eqm = vr + b2;
          const tu = p(t, 21.2, 21.9); // i quattro bersagli compaiono vuoti, poi si riempiono uno alla volta
          if (tu <= 0.004) return;
          a += b4Target(tcx, tcy, 52, tu);
          Z.forEach((q, j) => {
            const u = p(t, ta + 0.04 * j, ta + 0.04 * j + 0.35, E.back);
            if (u > 0) a += circ(tcx + kk * (bxu + sd * q[0]), tcy + kk * (byu + sd * q[1]), 3.3 * clamp(u, 0, 1.2), { fill: C.B, fo: 0.92, stroke: C.paper, sw: 0.9 });
          });
          const cu = p(t, ta + 1.4, ta + 1.9, E.back);
          a += on(cu, b4Cross(tcx + kk * bxu, tcy + kk * byu, 5.5 * clamp(cu, 0, 1.2), C.A, 1, 2.4));
          if (b2 > 0 && cu > 0.5) a += arrow(tcx, tcy, tcx + kk * bxu, tcy + kk * byu, p(t, ta + 1.6, ta + 2.2, E.io), C.C, 1, 2.4);
          const ix = x0 + 132, tl = p(t, ta + 1.7, ta + 2.3);
          a += on(tl, tx(ix, y0 + 16, B2_TIT[i], { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: tl }));
          const bv = p(t, ta + 2, ta + 2.8), bp = p(t, ta + 2.6, ta + 3.4);
          a += rect(ix, y0 + 28, 16 * vr * bv, 14, { fill: C.A, fo: 0.8 }) + rect(ix + 16 * vr * bv, y0 + 28, 16 * b2 * bp, 14, { fill: C.C, fo: 0.8 });
          a += on(bv, tx(ix, y0 + 64, 'varianza ' + fm(vr, 2), { size: 19, ta: 'start', fill: C.A, op: bv }));
          a += on(bp, tx(ix, y0 + 86, 'distorsione² ' + fm(b2, 2), { size: 19, ta: 'start', fill: C.C, op: bp }));
          const eu = p(t, ta + 3.2, ta + 3.9);
          a += on(eu, tx(ix, y0 + 110, 'EQM ' + fm(eqm, 2), { size: 22, ta: 'start', op: eu }));
        });
        const pl = p(t, 37.6, 38.4);
        a += on(pl, pills(343, [{ s: 'EQM = varianza + distorsione²', col: C.ink, op: pl }]));
        o += g({ op: c2 }, a);
      }

      /* capitolo 3: la media si stringe sul bersaglio, il primo dato no */
      const c3 = vis(t, 40.2, 58.4, 0.5, 0.01);
      if (c3 > 0.004) {
        let a = '';
        const ZL = b4Z(6101), ZR = [6201, 6301, 6401, 6501].map((sd) => b4Z(sd));
        let ks = 0;
        B3_T.forEach((tm, i) => { if (t >= tm) ks = i; });
        const sNow = ks === 0 ? b3S(0) : lerp(b3S(ks - 1), b3S(ks), E.io(seg(t, B3_T[ks], B3_T[ks] + 1)));
        const jmp = ks === 0 ? 1 : E.io(seg(t, B3_T[ks], B3_T[ks] + 0.7));
        const nTxt = B3_N[t > B3_T[ks] + 0.5 ? ks : Math.max(0, ks - 1)];
        const tl = p(t, 40.4, 41.2);
        a += b4Target(B3.lx, B3.cy, B3.R, tl) + b4Target(B3.rx, B3.cy, B3.R, tl);
        a += on(tl, tx(B3.lx, 106, 'la media *M*_n', { size: 23, fill: C.B, op: tl }) + tx(B3.rx, 106, 'il solo primo dato *X*_1', { size: 23, fill: C.B, op: tl }));
        /* il cerchio di raggio ε = 1 anello */
        const ec = p(t, 41.4, 42.4, E.io);
        a += circ(B3.lx, B3.cy, B3.k * ec, { stroke: C.hi, sw: 2.8, da: '6 4' }) + circ(B3.rx, B3.cy, B3.k * ec, { stroke: C.hi, sw: 2.8, da: '6 4' });
        a += on(ec, tx(B3.lx + B3.k * 0.72, B3.cy - B3.k * 0.72 - 6, 'ε', { size: 22, fill: C.hi, ta: 'start', op: ec, stroke: C.paper, sw: 4, lj: 'round', paint_order: 'stroke' }));
        let nOutL = 0, nOutR = 0;
        ZL.forEach((q, i) => {
          const u = p(t, 41 + 0.04 * i, 41.4 + 0.04 * i, E.back);
          if (u <= 0) return;
          const xl = B3.k * sNow * q[0], yl = B3.k * sNow * q[1];
          a += circ(B3.lx + xl, B3.cy + yl, 3.8 * clamp(u, 0, 1.2), { fill: C.B, fo: 0.92, stroke: C.paper, sw: 1 });
          const zp = ZR[Math.max(0, ks - 1)][i], zc = ZR[ks][i], xr = ks === 0 ? q[1] : lerp(zp[0], zc[0], jmp), yr = ks === 0 ? q[0] : lerp(zp[1], zc[1], jmp);
          const zr0 = ks === 0 ? ZR[0][i] : [xr, yr];
          a += circ(B3.rx + B3.k * B3.s0 * zr0[0], B3.cy + B3.k * B3.s0 * zr0[1], 3.8 * clamp(u, 0, 1.2), { fill: C.B, fo: 0.92, stroke: C.paper, sw: 1 });
          if (B3.s0 * Math.hypot(ZR[ks][i][0], ZR[ks][i][1]) > 1) nOutR++;
        });
        const sk = t > B3_T[ks] + 0.5 ? ks : Math.max(0, ks - 1);
        ZL.forEach((q) => { if (b3S(sk) * Math.hypot(q[0], q[1]) > 1) nOutL++; });
        a += on(tl, tx(320, 236, '*n* = ' + nTxt, { size: 34, fill: C.B, op: tl }));
        const cn = p(t, 42.4, 43.2);
        a += on(cn, tx(B3.lx, 322, 'EQM ' + fm(2 * b3S(sk) ** 2, 2), { size: 22, fill: C.ink, op: cn }) + tx(B3.lx, 345, 'fuori da ε: ' + nOutL + ' su 30', { ff: SANS, size: 17, fill: C.soft, op: cn }));
        a += on(cn, tx(B3.rx, 322, 'EQM ' + fm(2 * B3.s0 ** 2, 2), { size: 22, fill: C.ink, op: cn }) + tx(B3.rx, 345, 'fuori da ε: ' + nOutR + ' su 30', { ff: SANS, size: 17, fill: C.soft, op: cn }));
        const vd = p(t, 54.6, 55.4);
        a += on(vd, pills(134, [{ s: 'consistente', icon: 'ok', col: OK, op: vd, u: p(t, 54.9, 55.6, E.lin) }], B3.lx) + pills(134, [{ s: 'non consistente', icon: 'no', col: NO, op: vd, u: p(t, 55.4, 56.1, E.lin) }], B3.rx));
        o += g({ op: c3 }, a);
      }
      return o;
    },
  });

  /* ======================================================================
     6.12 · Perché si divide per n − 1: media e varianza campionaria come stimatori
     Mondo simulato: tempi N(50, 8²), cioè μ = 50 e σ² = 64; campioni di n = 5. Il primo campione è quello di 6.2
     (42, 51, 47, 39, 56: media 47, somma dei quadrati 186); gli altri 599 vengono da un seme fisso.
     ====================================================================== */
  const C5X = (v) => 70 + 8.5 * (v - 20); // capitolo 1: tempi da 20 a 80 s
  const C5B = (v) => 60 + 2.1 * v; // capitolo 1: quadrati degli scarti (s²) → lunghezza
  const V5X = (v) => 60 + 2.8 * v; // capitolo 2: varianze da 0 a 200 s²
  const C5_NS = 600, C5_UB = 208, C5_LB = 294; // campioni, base dell'istogramma «÷ n» (sopra) e «÷ (n − 1)» (sotto)
  const c5Sim = once(() => {
    const S2 = [], XS = [];
    for (let k = 0; k < C5_NS; k++) {
      const xs = k === 0 ? OBS : [0, 1, 2, 3, 4].map((j) => 50 + 8 * gauss(3550 + 5 * k + j)), m = mean(xs);
      XS.push(xs);
      S2.push(xs.reduce((a, x) => a + (x - m) ** 2, 0) / 4);
    }
    return { S2, XS };
  });
  const C5_FB = [[24, 0], [27.2, 1], [29, 2], [30.2, 3], [31, 4]];
  function c5Idx(t) {
    if (t < C5_FB[0][0]) return -1;
    for (let i = 1; i < C5_FB.length; i++) if (t < C5_FB[i][0]) return lerp(C5_FB[i - 1][1], C5_FB[i][1], (t - C5_FB[i - 1][0]) / (C5_FB[i][0] - C5_FB[i - 1][0]));
    return 4 + (C5_NS - 4) * clamp((t - 31) / 9.6) ** 2.2;
  }
  /* una barra a segmenti: ogni segmento (s²) compare uno dopo l'altro a partire da t0; i numeri stanno dentro se c'è posto */
  function c5Bar(t, y, vals, t0, dt, col, a = {}) {
    let x = 60, o = '', i = 0;
    const lab = [];
    for (const v of vals) {
      const w = 2.1 * v, u = p(t, t0 + dt * i, t0 + dt * i + 0.5, E.out);
      if (v > 0 && u > 0.004) {
        o += rect(x, y, w * u, 26, { fill: col, fo: i % 2 ? 0.4 : 0.7, stroke: C.paper, sw: 1.2 });
        if (w >= 30 && u > 0.9) lab.push(tx(x + w / 2, y + 19, v, { size: 20, op: clamp((u - 0.9) * 10) }));
      }
      x += w;
      if (v > 0) i++; // i segmenti nulli non fanno aspettare
    }
    return o + lab.join('');
  }

  PV.add('divisoren1', {
    sec: '6.12',
    short: 'Perché si divide per n − 1',
    title: 'Media e varianza campionaria come stimatori: perché si divide per n − 1',
    alt: 'Animazione: con i cinque tempi di servizio (42, 51, 47, 39, 56) e il valore vero μ = 50 la somma dei quadrati degli scarti da M = 47 è 186, quella degli scarti da μ è 231: la differenza è n(M − μ)² = 45. Dividere 186 per 5 o per 4 dà 37,2 o 46,5. Poi seicento campioni di cinque in un mondo con σ² = 64: le varianze calcolate dividendo per n hanno media circa 51,2, quelle con n − 1 hanno media circa 64: la prima sottostima di un fattore (n − 1)/n = 0,8. Infine la teoria: in media la somma dei quadrati degli scarti da M è 5 × 64 − 64 = 256 = (n − 1)σ², e il difetto (n − 1)/n si riduce con n: 0,8; 0,9; 0,967; 0,99.',
    dur: 58,
    poster: 40.6,
    chap: [[0, 'Un campione, due divisori'], [23, 'Tanti campioni da cinque'], [43, 'Perché n − 1']],
    caps: [
      [0, 'Cinque misure, come in 6.2. Immagino di conoscere *μ* = 50 s; la media del campione è *M* = 47.'],
      [6.5, 'La varianza campionaria somma i quadrati degli scarti da *M*: 25 + 16 + 0 + 64 + 81 = 186.'],
      [12.5, 'Dagli scarti da *μ* la somma è 231: ne mancano 45 = *n*(*M* − *μ*)². *M* sta più vicina ai dati.'],
      [18.5, 'Divido 186 per 5 o per 4? Dà 37,2 o 46,5: un campione non decide.'],
      [23, 'Ora un mondo simulato con *σ*² = 64: estraggo tanti campioni da 5 e calcolo le due varianze.'],
      [29.6, 'Le medie si assestano: dividendo per *n* stanno troppo in basso, dividendo per *n* − 1 cadono su *σ*².'],
      [36.4, 'Il difetto è sistematico: la media per *n* è circa 51,2, cioè 0,8 *σ*² = (*n* − 1)/*n* *σ*².'],
      [43, 'Ecco perché: in media la somma dei quadrati degli scarti da *M* è *n**σ*² − *σ*² = 5 × 64 − 64 = 256 = (*n* − 1)*σ*².'],
      [50.5, 'Dividendo per *n* − 1 esce *σ*². Con più dati il difetto (*n* − 1)/*n* svanisce: 0,8 con 5, 0,9 con 10, 0,99 con 100.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 22.4, 'Un campione, due divisori', 'gli scarti da *M* e da *μ*, con i cinque tempi di 6.2') + heading(t, 23.4, 42.4, 'Tanti campioni da cinque', 'le medie delle due varianze, in un mondo con *σ*² = 64') + heading(t, 43.3, 58.4, 'Perché si divide per *n* − 1', 'in media gli scarti da *M* perdono un *σ*²');
      const HALO = { stroke: C.paper, sw: 4, lj: 'round', paint_order: 'stroke' };

      /* capitolo 1: un campione, gli scarti da M e da μ, le due divisioni */
      const c1 = vis(t, 0.2, 23, 0.6, 0.5);
      if (c1 > 0.004) {
        const dy = 70 * (1 - E.io(seg(t, 6.4, 7.4)));
        let a = ln(C5X(20), 132 + dy, C5X(80), 132 + dy, { stroke: C.soft, sw: 1.8 });
        for (let v = 20; v <= 80; v += 10) a += ln(C5X(v), 132 + dy, C5X(v), 138 + dy, { stroke: C.soft, sw: 1.8 });
        const mu = p(t, 4.2, 5.2, E.io);
        a += ln(C5X(50), 110 + dy, C5X(50), 176 + dy, { stroke: C.C, sw: 2.4, da: '6 5', ...draw(mu) }) + on(mu, tx(C5X(50) + 12, 170 + dy, '*μ* = 50', { size: 21, fill: C.C, ta: 'start', op: p(t, 4.8, 5.4) }));
        OBS.forEach((v, k) => {
          const u = p(t, 1 + 0.5 * k, 1.45 + 0.5 * k, E.back);
          if (u > 0) a += circ(C5X(v), 118 + dy, 9 * clamp(u, 0, 1.2), { fill: C.A, fo: 0.9, stroke: C.paper, sw: 1.4 }) + tx(C5X(v), 98 + dy, v, { size: 19, op: clamp(u) });
        });
        const um = p(t, 5.6, 6.2, E.back);
        if (um > 0) a += g({ tf: T(C5X(47), 136 + dy, um) }, path('M0 0L-9 14H9Z', { fill: C.B, stroke: C.paper, sw: 1.2 })) + on(um, tx(C5X(47) - 14, 170 + dy, '*M* = 47', { size: 21, fill: C.B, ta: 'end', op: clamp(um) }));
        /* le due barre: somma dei quadrati degli scarti da M (186) e da μ (231) */
        const t1 = p(t, 7.3, 7.9), t2 = p(t, 11.6, 12.2);
        a += on(t1, tx(60, 190, 'scarti da *M*, al quadrato', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: t1 }));
        a += c5Bar(t, 196, [25, 16, 0, 64, 81], 7.6, 0.8, C.A);
        a += on(p(t, 10.6, 11.3), tx(C5B(186) + 10, 215, '= 186', { size: 22, fill: C.A, ta: 'start', op: p(t, 10.6, 11.3) }));
        a += on(t2, tx(60, 242, 'scarti da *μ*, al quadrato', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: t2 }));
        a += c5Bar(t, 248, [64, 1, 9, 121, 36], 12.4, 0.8, C.C);
        a += on(p(t, 16.4, 17.1), tx(C5B(231) + 10, 267, '= 231', { size: 22, fill: C.C, ta: 'start', op: p(t, 16.4, 17.1) }));
        const bk = p(t, 17.2, 18);
        a += on(bk, brace(C5B(186), C5B(231), 280, C.hi, bk, 1) + tx(470, 304, '*n*(*M* − *μ*)² = 5 × 3² = 45', { size: 21, fill: C.hi, op: bk }));
        const pl = p(t, 19.2, 20);
        a += on(pl, pills(343, [{ s: '186 ÷ 5 = 37,2', col: C.B, op: pl }, { s: '186 ÷ 4 = 46,5', col: C.A, op: pl }]));
        o += g({ op: c1 }, a);
      }

      /* capitolo 2: seicento campioni da cinque: due istogrammi e le loro medie */
      const c2 = vis(t, 23.4, 42.6, 0.5, 0.5);
      if (c2 > 0.004) {
        const { S2, XS } = c5Sim();
        let a = ln(60, C5_LB, 620, C5_LB, { stroke: C.soft, sw: 1.8 }) + ln(60, C5_UB, 620, C5_UB, { stroke: C.line, sw: 1.4 });
        for (let v = 0; v <= 200; v += 50) a += ln(V5X(v), C5_LB, V5X(v), C5_LB + 6, { stroke: C.soft, sw: 1.8 }) + lb(V5X(v), C5_LB + 25, v);
        const mo = p(t, 23.8, 24.8, E.io);
        a += ln(V5X(64), 156, V5X(64), C5_LB, { stroke: C.C, sw: 2.4, da: '6 5', ...draw(mo) }) + on(mo, tx(V5X(64) + 8, 162, '*σ*² = 64', { size: 21, fill: C.C, ta: 'start', op: mo, ...HALO }));
        const s = c5Idx(t), K = Math.floor(s), uu = s - K, Kc = Math.min(K, C5_NS);
        const cV = new Array(26).fill(0), cS = new Array(26).fill(0);
        let sumS = 0;
        for (let i = 0; i < Kc; i++) {
          cS[Math.min(25, Math.floor(S2[i] / 8))]++;
          cV[Math.min(25, Math.floor((0.8 * S2[i]) / 8))]++;
          sumS += S2[i];
        }
        const mx = Math.max(1, ...cV, ...cS), H = Math.min(9, 62 / mx), bw = 2.8 * 8;
        const bars = (cnt, base) => {
          let d = '';
          cnt.forEach((c, b) => { if (c > 0) d += `M${f(V5X(8 * b) + 0.7)} ${f(base)}v${f(-c * H)}h${f(bw - 1.4)}v${f(c * H)}z`; });
          return d;
        };
        a += path(bars(cV, C5_UB), { fill: C.B, fo: 0.6, stroke: C.B, sw: 0.8, so: 0.7 }) + path(bars(cS, C5_LB), { fill: C.A, fo: 0.6, stroke: C.A, sw: 0.8, so: 0.7 });
        const lab = p(t, 24.4, 25.2);
        a += on(lab, tx(616, 148, '÷ *n* = 5', { size: 22, fill: C.B, ta: 'end', op: lab }) + tx(616, 234, '÷ (*n* − 1) = 4', { size: 22, fill: C.A, ta: 'end', op: lab }) + tx(66, 98, 'un campione di 5 tempi', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: lab }));
        /* le medie correnti */
        if (Kc >= 1) {
          const mS = sumS / Kc, mV = 0.8 * mS;
          a += tri(V5X(mV), C5_UB + 3, 7.5, C.B, 1) + tri(V5X(mS), C5_LB + 3, 7.5, C.A, 1);
          a += tx(616, 174, 'media ' + fm(mV, 1), { size: 24, fill: C.B, ta: 'end', ...HALO }) + tx(616, 260, 'media ' + fm(mS, 1), { size: 24, fill: C.A, ta: 'end', ...HALO });
        }
        /* il campione in corso: cinque punti, la media, le due varianze che cadono */
        if (K >= 0 && K < C5_NS) {
          const xs = XS[K], m = mean(xs), sv = S2[K], vv = 0.8 * sv, SX = (v) => 66 + 3.2 * (v - 20);
          a += ln(66, 126, 258, 126, { stroke: C.line, sw: 1.4 });
          xs.forEach((v, j) => {
            const u = p(uu, 0.02 + 0.04 * j, 0.2 + 0.04 * j, E.back);
            if (u > 0) a += circ(SX(clamp(v, 20, 80)), 114, 4.4 * clamp(u, 0, 1.2), { fill: C.A, fo: 0.9, stroke: C.paper, sw: 1, op: 1 - p(uu, 0.85, 1) });
          });
          const um = p(uu, 0.22, 0.34, E.back);
          if (um > 0) a += tri(SX(clamp(m, 20, 80)), 128, 6 * clamp(um, 0, 1.2), C.B, 1 - p(uu, 0.85, 1));
          const fall = p(uu, 0.56, 0.97, E.acc), bV = Math.min(25, Math.floor(vv / 8)), bS = Math.min(25, Math.floor(sv / 8)), xV = Math.min(V5X(vv), 626), xS = Math.min(V5X(sv), 626);
          if (uu > 0.4) {
            a += circ(xV, lerp(150, C5_UB - H * (cV[bV] + 1), fall), 4.2, { fill: C.B, stroke: C.paper, sw: 1.1 }) + circ(xS, lerp(150, C5_LB - H * (cS[bS] + 1), fall), 4.2, { fill: C.A, stroke: C.paper, sw: 1.1 });
          }
          if (K === 0 && uu > 0.4 && uu < 0.9) a += tx(xV - 8, 160, fm(vv, 1), { size: 19, fill: C.B, ta: 'end', op: p(uu, 0.4, 0.5) * (1 - fall) }) + tx(xS + 8, 160, fm(sv, 1), { size: 19, fill: C.A, ta: 'start', op: p(uu, 0.4, 0.5) * (1 - fall) });
        }
        const pl = p(t, 38.6, 39.4);
        a += on(pl, pills(343, [{ s: '÷ *n* sta sotto di un fattore 0,8; ÷ (*n* − 1) centra *σ*²', col: C.A, op: pl }]));
        o += g({ op: c2 }, a);
      }

      /* capitolo 3: la teoria in numeri, poi il difetto (n − 1)/n al crescere di n */
      const c3 = vis(t, 43.3, 58.4, 0.5, 0.01);
      if (c3 > 0.004) {
        let a = '';
        const PS = 1.2, BX = 128, W1 = 256 * PS, W2 = 64 * PS, ph = 1 - p(t, 50, 50.6);
        if (ph > 0.004) {
          const u1 = p(t, 43.8, 44.8), u2 = p(t, 46, 46.9), u3 = p(t, 47.4, 48.2), u4 = p(t, 48.4, 49.2), YB = 188;
          let b = rect(BX, YB, (W1 + W2) * u1, 36, { fill: C.C, fo: 0.5 * (1 - u2), stroke: C.C, sw: 1.4, so: 1 - u2 });
          b += rect(BX, YB, W1 * u1, 36, { fill: C.A, fo: 0.55 * u2, stroke: C.A, sw: 1.4, so: u2 }) + rect(BX + W1, YB, W2 * u1, 36, { fill: C.hi, fo: 0.7 * u2, stroke: C.hi, sw: 1.4, so: u2 });
          b += on(u1, brace(BX, BX + W1 + W2, YB - 8, C.C, u1, -1) + tx(BX + (W1 + W2) / 2, YB - 26, 'dagli scarti da *μ*, in media: *n**σ*² = 5 × 64 = 320', { size: 21, fill: C.C, op: u1 }));
          b += on(u3, brace(BX + W1, BX + W1 + W2, YB + 44, C.hi, u3, 1) + tx(BX + W1 + W2 / 2, YB + 68, 'ne manca', { ff: SANS, size: 17, fill: C.soft, op: u3 }) + tx(BX + W1 + W2 / 2, YB + 92, '*σ*² = 64', { size: 22, fill: C.hi, op: u3 }));
          b += on(u2, brace(BX, BX + W1, YB + 44, C.A, u2, 1) + tx(BX + W1 / 2, YB + 68, 'dagli scarti da *M*', { ff: SANS, size: 17, fill: C.soft, op: u2 }) + tx(BX + W1 / 2, YB + 92, '(*n* − 1)*σ*² = 256', { size: 22, fill: C.A, op: u2 }));
          const q1 = p(t, 48.6, 49.3), q2 = p(t, 49.4, 50);
          b += on(q1, pills(326, [{ s: '256 ÷ 4 = 64 = *σ*²', icon: 'ok', col: OK, op: q1, u: p(t, 48.8, 49.5, E.lin) }], 230)) + on(q2, pills(326, [{ s: '256 ÷ 5 = 51,2', icon: 'no', col: NO, op: q2, u: p(t, 49.5, 50.2, E.lin) }], 480));
          a += g({ op: ph }, b);
        }
        const pb = p(t, 50.6, 51.4);
        if (pb > 0.004) {
          const NN = [5, 10, 30, 100], HX = 150, BASE = 290, sc = 150;
          let b = ln(60, BASE, 600, BASE, { stroke: C.soft, sw: 1.8 }) + ln(60, BASE - sc, 600, BASE - sc, { stroke: C.C, sw: 2.2, da: '6 5' }) + tx(604, BASE - sc + 6, '*σ*²', { size: 22, fill: C.C, ta: 'start' });
          NN.forEach((n, i) => {
            const x = 152 + 120 * i, fct = (n - 1) / n, u = p(t, 51.2 + 0.8 * i, 52 + 0.8 * i, E.out), hh = sc * fct * u, gap = sc * (1 - fct) * u, pc = Math.round((1 - fct) * 100);
            b += rect(x - 34, BASE - hh, 68, hh, { rx: 3, fill: C.B, fo: 0.65, stroke: C.B, sw: 1.4 }) + rect(x - 34, BASE - sc * u, 68, gap, { fill: C.hi, fo: 0.45, stroke: C.hi, sw: 1.2, da: '4 3' });
            b += on(u, tx(x, BASE + 25, '*n* = ' + n, { size: 20, op: u }) + tx(x, BASE - sc - 14, fm(fct, n === 30 ? 3 : n === 5 ? 1 : n === 10 ? 1 : 2) + ' *σ*²', { size: 21, fill: C.B, op: p(t, 52 + 0.8 * i, 52.7 + 0.8 * i) }));
            b += on(u, tx(x, BASE + 50, '−' + pc + ' %', { size: 21, fill: C.hi, op: p(t, 52.6 + 0.8 * i, 53.2 + 0.8 * i) }));
          });
          b += tx(58, BASE + 50, 'difetto', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: p(t, 52.6, 53.2) });
          a += g({ op: pb }, b);
        }
        o += g({ op: c3 }, a);
      }
      return o;
    },
  });
})();
