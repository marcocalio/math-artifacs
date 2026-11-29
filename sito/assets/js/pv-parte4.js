/* =========================================================================
   pv-parte4.js — video della Parte 4 (Convergenza e teoremi limite): sezioni 4.1-4.6
   (Markov, Chebyshev, quanto sono larghe le maggiorazioni, la media di n osservazioni,
   convergere in probabilità, la legge debole dei grandi numeri).
   Le altre sezioni della Parte 4 stanno in pv-parte4b.js, pv-parte4c.js e pv-parte4d.js.
   Si appoggia a pv.js: ogni video è un PV.add(id, {...}).
   Tutti i tempi sono in secondi; le coordinate sono nel riquadro 640 × 360.
   ========================================================================= */
(function () {
  'use strict';
  const { f, lerp, clamp, seg, E, p, arc, rnd, C, SANS, T, rect, circ, ell, ln, path, g, draw, tx, txc, check, cross, vis, on, bump, heading, subline, lb, fr, brace, vbrace, pills } = PV.h;
  const OK = 'var(--verde)', NO = 'var(--rosso)';
  const nc = (v, d = 1) => v.toFixed(d).replace('.', ','); // numero con la virgola
  const q2 = (v) => nc(v, 3).replace(/0+$/, '').replace(/,$/, ''); // 0,2 · 0,333 · 1 (senza zeri finali)
  const K = (v) => { const s = String(Math.round(v)); return s.length > 3 ? s.slice(0, s.length - 3) + ' ' + s.slice(-3) : s; }; // 1 000
  const sup = (e) => '10^{' + String(e).replace('-', '−') + '}'; // 10 con apice (scale logaritmiche)

  /* valore che passa per i punti [[t, v], …] con ease in-out fra l'uno e l'altro */
  const kf = (t, pts) => {
    if (t <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], E.io(seg(t, pts[i - 1][0], pts[i][0])));
    return pts[pts.length - 1][1];
  };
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
  /* fulcro (triangolo) di una sbarra in equilibrio */
  const fulc = (x, y, op = 1) => path(`M${x} ${y}l-9 16h18z`, { fill: C.hi, fo: 0.95, stroke: C.ink, sw: 1.5, op });

  /* ======================================================================
     4.1 · Markov: il bilancio dei ritardi, il tetto μ/a, quanto è largo e quando si raggiunge
     ====================================================================== */
  const MX = (i) => 78 + 36 * i, MB = 236, MS = 0.115; // colonne dei 10 treni, base e pixel per secondo
  const MY = (s) => MB - MS * s;
  const BG = 0.14, BX0 = 60, BY0 = 272, BH0 = 24, BLIM = BX0 + 2000 * BG; // barra del budget: 2 000 s
  const MD = [
    Array(10).fill(200),
    [1000, ...Array(9).fill(1000 / 9)],
    [1000, 1000, 0, 0, 0, 0, 0, 0, 0, 0],
    [1000, 1000, 1000, 0, 0, 0, 0, 0, 0, 0],
  ];
  const MPX = (a) => 90 + 0.2 * a, MPY = (q) => 216 - 106 * q; // grafico del tetto: soglia a → x, tetto → y
  const mcap = (a) => Math.min(1, 200 / a);
  const E3X = (s) => 52 + 0.2 * s, E3Y = (d) => 258 - 21000 * d; // terzo capitolo: ritardo in secondi e densità

  PV.add('markovdis', {
    sec: '4.1',
    short: 'La disuguaglianza di Markov',
    title: 'La disuguaglianza di Markov: un bilancio sulla media',
    alt: 'Animazione: dieci treni con ritardo medio 200 secondi hanno in tutto 2 000 secondi di ritardo da spartirsi; due treni a 1 000 secondi esauriscono il budget e un terzo non ci sta, quindi al più un treno su cinque arriva a 1 000 secondi. Poi il tetto 200/a scende al crescere della soglia a; per un ritardo esponenziale la probabilità esatta è 30 volte più piccola, ma la variabile che vale 0 con probabilità 4/5 e 1 000 con probabilità 1/5 raggiunge esattamente il tetto.',
    dur: 60,
    poster: 21.5,
    chap: [[0, 'Il bilancio dei ritardi'], [29.8, 'Il tetto per ogni soglia'], [45, 'Quanto è largo, quando si raggiunge']],
    caps: [
      [0, 'Un treno regionale ha un ritardo medio di 200 secondi. Con 10 treni, il ritardo totale è 10 × 200 = 2 000 secondi: è il nostro budget.'],
      [8.5, 'Quanti treni possono avere 1 000 secondi di ritardo o più? Se uno ci arriva, da solo si prende metà del budget.'],
      [15.5, 'Con due treni a 1 000 s il budget è finito: gli altri sono a 0, perché un ritardo non è mai negativo.'],
      [22, 'Un terzo farebbe salire la media a 300: impossibile. Dunque *q* × 1 000 ≤ 200, cioè *q* ≤ 0,2: al più un treno su cinque.'],
      [29.8, 'Vale per ogni soglia *a*: il budget di 2 000 s paga al più 2 000/*a* treni su 10. Con *a* = 1 000 sono 2, cioè il tetto 0,2.'],
      [37.2, 'A 400 il tetto sale a 0,5; con *a* = 200, la media, vale 1 e non dice nulla. Più la soglia cresce, più il tetto scende.'],
      [45, 'Quanto è largo? Con un ritardo esponenziale di media 200 s la probabilità esatta è *e*^{−5} ≈ 0,0067: il tetto è 30 volte più grande.'],
      [53.4, 'Eppure non si migliora: se *T* vale 0 con probabilità 4/5 e 1 000 con 1/5, la media è 200 e *P*(*T* ≥ 1 000) = 0,2.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 29.2, 'Un bilancio sulla media', 'ritardo medio 200 s: quanti treni arrivano con 1 000 s o più?') + heading(t, 29.9, 44.6, 'Il tetto per ogni soglia', '*P*(*X* ≥ *a*) ≤ *E*[*X*]/*a*') + heading(t, 45.2, 60.6, 'Quanto è largo, quando si raggiunge', 'il tetto di Markov a confronto con due leggi');

      /* la barra del budget (2 000 s) attraversa i capitoli 1 e 2 */
      const c1 = 1 - p(t, 29.2, 29.9), c2 = vis(t, 29.9, 45, 0.7, 0.6);
      const bo = p(t, 1, 2) * (1 - p(t, 45, 45.8));
      if (bo > 0.004) {
        o += on(c1, tx(BX0, BY0 - 8, 'ritardo totale dei 10 treni: 10 × 200 = 2 000 s', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: bo * c1 }));
        o += on(c2, tx(BX0, BY0 - 8, 'budget di 2 000 s, in blocchi da *a* secondi', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: bo * c2 }));
        o += rect(BX0, BY0, 2000 * BG, BH0, { rx: 3, fill: C.paper, stroke: C.ink, sw: 1.6, op: bo });
      }

      /* capitolo 1: dieci treni, due a 1 000 s esauriscono il budget */
      if (c1 > 0.004) {
        const a1 = p(t, 9, 12, E.io), a2 = p(t, 16, 19, E.io), a3 = p(t, 22.4, 24.6, E.io), a4 = p(t, 26.2, 27.6, E.io), k3 = a3 * (1 - a4);
        const dl = MD[0].map((v, i) => v + (MD[1][i] - v) * a1 + (MD[2][i] - MD[1][i]) * a2 + (MD[3][i] - MD[2][i]) * k3);
        const m = dl.reduce((s, v) => s + v, 0) / 10, red = clamp((m - 205) / 60);
        const base = p(t, 0.3, 1) * c1;
        o += on(base, ln(60, MB, 424, MB, { stroke: C.soft, sw: 1.8, op: base }));
        /* le barre dei ritardi e i segmenti del budget */
        let sx = BX0;
        for (let i = 0; i < 10; i++) {
          const u = p(t, 0.7 + 0.2 * i, 1.5 + 0.2 * i, E.back), w = dl[i] * BG * clamp(u, 0, 1);
          const gold = clamp((dl[i] - 600) / 400), h = dl[i] * MS * u, third = i === 2 ? k3 : 0;
          if (u > 0.004 && h > 0.2) {
            o += rect(MX(i) - 12, MB - h, 24, h, { rx: 2, fill: C.A, fo: 0.6, stroke: C.A, sw: 1.4, op: c1 });
            if (gold > 0.01) o += rect(MX(i) - 12, MB - h, 24, h, { rx: 2, fill: C.hi, fo: 0.9 * gold, op: c1 });
            if (third > 0.01) o += rect(MX(i) - 12, MB - h, 24, h, { rx: 2, fill: NO, fo: 0.7 * third, op: c1 });
          }
          if (w > 0.3) {
            const x0 = sx, x1 = sx + w, xo = Math.min(x1, BLIM);
            if (xo > x0) {
              o += rect(x0, BY0, xo - x0, BH0, { fill: C.A, fo: 0.55, stroke: C.paper, sw: 1.4, op: c1 });
              if (gold > 0.01) o += rect(x0, BY0, xo - x0, BH0, { fill: C.hi, fo: 0.9 * gold, op: c1 });
            }
            if (x1 > BLIM) o += rect(Math.max(x0, BLIM), BY0, x1 - Math.max(x0, BLIM), BH0, { fill: NO, fo: 0.8, op: c1 });
          }
          sx += w;
        }
        o += on(bo * c1, rect(BX0, BY0, 2000 * BG, BH0, { rx: 3, stroke: C.ink, sw: 1.6, op: bo * c1 }) + ln(BLIM, BY0 - 5, BLIM, BY0 + BH0 + 5, { stroke: C.ink, sw: 2.4, op: bo * c1 }));
        /* la media e la soglia */
        const ml = p(t, 2.6, 3.4) * c1;
        o += on(ml, ln(60, MY(m), 424, MY(m), { stroke: C.B, sw: 2.2, da: '7 5', op: ml * (1 - red) }) + ln(60, MY(m), 424, MY(m), { stroke: NO, sw: 2.6, da: '7 5', op: ml * red })
          + tx(430, MY(m) + 6, 'media ' + Math.round(m) + ' s', { ff: SANS, size: 17, fill: C.B, ta: 'start', op: ml * (1 - red) }) + tx(430, MY(m) + 6, 'media ' + Math.round(m) + ' s', { ff: SANS, size: 17, fill: NO, ta: 'start', op: ml * red }));
        const th = p(t, 6.2, 7.2) * c1;
        o += on(th, ln(60, MY(1000), 424, MY(1000), { stroke: C.C, sw: 2.2, da: '7 5', op: th }) + tx(430, MY(1000) + 6, 'soglia 1 000 s', { ff: SANS, size: 17, fill: C.C, ta: 'start', op: th }));
        const fl = p(t, 17, 18, E.lin) * (1 - p(t, 24, 25)) * c1;
        o += on(fl, tx(430, MB + 6, 'mai sotto zero', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: fl }));
        const cr = clamp((k3 - 0.3) / 0.4) * c1;
        o += on(cr, cross(MX(2), 104, 24, 1, { op: cr }));
        const b1 = vis(t, 12.4, 16, 0.5, 0.5) * c1, b2 = vis(t, 19.6, 26.4, 0.5, 0.5) * c1;
        o += on(b1, brace(BX0, BX0 + 1000 * BG, BY0 + BH0 + 4, C.ink, b1) + tx(BX0 + 500 * BG, BY0 + BH0 + 30, 'metà del budget', { ff: SANS, size: 17, fill: C.ink, op: b1 }));
        o += on(b2, brace(BX0, BLIM, BY0 + BH0 + 4, C.ink, b2) + tx((BX0 + BLIM) / 2, BY0 + BH0 + 30, 'tutto il budget', { ff: SANS, size: 17, fill: C.ink, op: b2 }));
        const pl = p(t, 27.4, 28.2) * c1;
        o += on(pl, pills(340, [{ s: '*q* × 1 000 ≤ 200, cioè *q* ≤ 0,2: al più 2 treni su 10', op: pl }]));
      }

      /* capitolo 2: il tetto 200/a e i blocchi del budget */
      if (c2 > 0.004) {
        const a = kf(t, [[30, 1000], [37.6, 1000], [39.0, 400], [39.7, 400], [40.8, 200], [41.3, 200], [43.4, 2000]]), cap = mcap(a);
        const near = [200, 400, 1000, 2000].reduce((b, v) => (Math.abs(a - v) < Math.abs(a - b) ? v : b), 200), ro = clamp(1 - Math.abs(a - near) / (0.06 * near)), capN = mcap(near);
        const ax = p(t, 30.1, 31.1) * c2;
        o += on(ax, g({ op: ax }, ln(MPX(0), MPY(0), MPX(2300), MPY(0), { stroke: C.soft, sw: 1.8 }) + ln(MPX(0), MPY(0), MPX(0), MPY(1.08), { stroke: C.soft, sw: 1.8 })
          + [500, 1000, 1500, 2000].map((v) => ln(MPX(v), MPY(0), MPX(v), MPY(0) + 5, { stroke: C.soft, sw: 1.6 }) + (v % 1000 === 0 ? tx(MPX(v), MPY(0) + 24, K(v), { ff: SANS, size: 17, fill: C.soft }) : '')).join('')
          + [0, 0.5, 1].map((v) => tx(MPX(0) - 8, MPY(v) + 6, nc(v, v === 0.5 ? 1 : 0), { ff: SANS, size: 17, fill: C.soft, ta: 'end' })).join('')
          + tx(MPX(2300) + 4, MPY(0) + 24, '*a* (s)', { ff: SANS, size: 17, fill: C.soft, ta: 'start' }) + tx(MPX(0), MPY(1.08) - 8, 'tetto', { ff: SANS, size: 17, fill: C.soft })));
        const cu = p(t, 30.6, 32.6, E.io) * c2;
        o += on(cu, ln(MPX(0), MPY(1), MPX(200), MPY(1), { stroke: C.soft, sw: 2.2, da: '5 4', op: cu }) + path(curve(mcap, 200, 2300, MPX, MPY, 90), { stroke: C.A, sw: 3.4, lc: 'round', op: c2, ...draw(p(t, 30.6, 32.6, E.io)) }));
        const mk = p(t, 32, 32.8) * c2;
        if (mk > 0.004) {
          o += ln(MPX(a), MPY(cap), MPX(a), MPY(0), { stroke: C.hi, sw: 1.8, da: '4 4', op: mk }) + ln(MPX(0), MPY(cap), MPX(a), MPY(cap), { stroke: C.hi, sw: 1.8, da: '4 4', op: mk });
          o += circ(MPX(a), MPY(cap), 7.5, { fill: C.hi, stroke: C.ink, sw: 2, op: mk });
          o += on(mk * ro, tx(604, 118, '*a* = ' + K(near) + ' s', { size: 22, ta: 'end', op: mk * ro }) + tx(604, 148, 'tetto 200/' + K(near) + ' = ' + q2(capN), { size: 22, fill: capN < 0.999 ? C.A : C.soft, ta: 'end', op: mk * ro }));
        }
        /* i blocchi da a secondi nel budget */
        const nb = 2000 / a, bk = (p(t, 29.9, 30.8) * c2);
        for (let j = 0; j < Math.ceil(nb - 1e-9); j++) {
          const w = Math.min(1, nb - j) * a * BG, full = j < Math.floor(nb + 1e-9);
          o += rect(BX0 + j * a * BG, BY0, w, BH0, { fill: C.hi, fo: full ? 0.85 : 0.4, stroke: C.ink, sw: 1.4, op: bk });
        }
        o += on(mk * ro, tx(BX0 + 2000 * BG + 14, BY0 + 18, '→ al più ' + q2(Math.round(capN * 1000) / 10) + '% dei treni', { size: 20, ta: 'start', op: mk * c2 * ro }));
      }

      /* capitolo 3: quanto è largo, e quando si raggiunge */
      const c3 = vis(t, 45.2, 60.4, 0.7, 0.01);
      if (c3 > 0.004) {
        const s3a = vis(t, 45.4, 52.8, 0.6, 0.6) * c3, s3b = vis(t, 52.4, 60.8, 0.7, 0.01) * c3;
        const axu = p(t, 45.6, 46.4) * c3;
        o += on(axu, g({ op: axu }, ln(E3X(0) - 6, 258, E3X(1500), 258, { stroke: C.soft, sw: 1.8 }) + [0, 1000].map((v) => ln(E3X(v), 258, E3X(v), 264, { stroke: C.soft, sw: 1.8 }) + tx(E3X(v), 284, K(v), { ff: SANS, size: 17, fill: C.soft })).join('') + tx(E3X(1500) + 6, 264, 's', { ff: SANS, size: 17, fill: C.soft, ta: 'start' }) + fulc(E3X(200), 258)));
        o += on(axu, tx(E3X(200) + 14, 300, 'media 200 s', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: axu }));
        /* esponenziale di media 200 s */
        if (s3a > 0.004) {
          const u = p(t, 46.2, 48.4, E.io);
          o += tx(E3X(0), 126, '*T* esponenziale', { size: 22, fill: C.A, ta: 'start', op: s3a });
          o += path(areaD((s) => Math.exp(-s / 200) / 200, 0, 1500, E3X, E3Y, 258, 90), { fill: C.A, fo: 0.14 * u, op: s3a }) + path(curve((s) => Math.exp(-s / 200) / 200, 0, 1500, E3X, E3Y, 90), { stroke: C.A, sw: 3.2, lc: 'round', op: s3a, ...draw(u) });
          const tl = p(t, 48.6, 49.4) * s3a;
          o += on(tl, ln(E3X(1000), 258, E3X(1000), 196, { stroke: C.C, sw: 2, da: '5 4', op: tl }) + ln(E3X(1000), 258, E3X(1500), 258, { stroke: C.B, sw: 5, lc: 'round', op: tl }) + tx(E3X(1000), 188, 'soglia', { ff: SANS, size: 17, fill: C.C, op: tl }) + tx(E3X(1000) + 10, 236, 'coda 0,0067', { size: 20, fill: C.B, ta: 'start', op: tl }));
        }
        /* la legge che vale 0 o 1 000 */
        if (s3b > 0.004) {
          const u = p(t, 53.2, 54.4, E.back), v2 = p(t, 54.6, 55.6, E.back);
          o += tx(E3X(0), 126, '*T* vale 0 oppure 1 000', { size: 22, fill: C.A, ta: 'start', op: s3b });
          o += rect(E3X(0) - 13, 258 - 96 * u, 26, 96 * u, { rx: 2, fill: C.A, fo: 0.6, stroke: C.A, sw: 1.4, op: s3b }) + on(u > 0.9, tx(E3X(0) + 40, 214, '4/5', { size: 24, op: s3b * p(u, 0.9, 1) }));
          o += rect(E3X(1000) - 13, 258 - 24 * v2, 26, 24 * v2, { rx: 2, fill: C.hi, fo: 0.9, stroke: C.ink, sw: 1.4, op: s3b }) + on(v2 > 0.9, tx(E3X(1000), 222, '1/5', { size: 24, op: s3b * p(v2, 0.9, 1) }));
        }
        /* a destra: il tetto di Markov e i valori esatti */
        const brow = (y, lab, val, col, t0, vtxt) => {
          const u = p(t, t0, t0 + 0.9), w = val * 900 * u;
          return on(u, tx(392, y - 8, lab, { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: u * c3 }) + rect(392, y, Math.max(w, 5 * u), 22, { rx: 2, fill: col, fo: 0.85, op: c3 }) + tx(392 + Math.max(w, 5 * u) + 10, y + 18, vtxt, { size: 22, ta: 'start', op: c3 * p(u, 0.85, 1) }));
        };
        o += brow(138, 'tetto di Markov', 0.2, C.C, 47, '0,2');
        o += brow(196, 'esponenziale: esatto', 0.0067, C.B, 49.6, '0,0067');
        const ra = p(t, 51, 51.8) * c3;
        o += on(ra, tx(392, 240, '≈ 30 volte meno', { ff: SANS, size: 17, fill: C.B, ta: 'start', op: ra }));
        o += brow(270, 'legge 0 / 1 000: esatto', 0.2, C.hi, 55.6, '0,2');
        const eq = p(t, 56.6, 57.4) * c3;
        o += on(eq, ln(392 + 0.2 * 900, 130, 392 + 0.2 * 900, 296, { stroke: C.C, sw: 1.6, da: '5 4', op: eq }));
        const pl = p(t, 58.2, 59) * c3;
        o += on(pl, pills(340, [{ s: 'senza altre informazioni il tetto non si può abbassare', op: pl }], 320));
      }
      return o;
    },
  });

  /* ======================================================================
     4.2 · Chebyshev: Markov applicato a (X − μ)², poi la fascia μ ± kσ e il tetto 1/k²
     ====================================================================== */
  const CRAW = [-1.4, -1.2, -1.05, -0.9, -0.75, -0.6, -0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45, 0.65, 0.9, 1.15, 2.35, 3.15]; // 18 valori di una legge asimmetrica…
  const CN = CRAW.length;
  const CZ = (() => { // …riportati a media 0 e deviazione standard 1 (la media delle z² è esattamente 1)
    const m = CRAW.reduce((s, v) => s + v, 0) / CN, sd = Math.sqrt(CRAW.reduce((s, v) => s + (v - m) ** 2, 0) / CN);
    return CRAW.map((v) => (v - m) / sd);
  })();
  const CBN = (() => { // colonna (di larghezza 0,25σ) e posto nella pila di ciascun valore
    const cnt = {};
    return CZ.map((z) => { const b = Math.floor(z / 0.25 + 1e-9), s = cnt[b] || 0; cnt[b] = s + 1; return [b, s]; });
  })();
  const C1X = (z) => 320 + 62 * z, C1A = 288, C1P = 283, C1H = (z) => 15 * z * z, C1Y = (h) => C1P - h; // capitolo 1: z in σ, asse, livello dei punti, altezza (z²)
  const C2A = 214; // asse del capitolo 2
  const zl = (z) => (z === 0 ? '*μ*' : (z < 0 ? '−' : '') + (Math.abs(z) === 1 ? '' : Math.abs(z)) + '*σ*');
  const pc = (v) => q2(Math.round(v * 1000) / 10);

  PV.add('chebyshev', {
    sec: '4.2',
    short: 'La disuguaglianza di Chebyshev',
    title: 'La disuguaglianza di Chebyshev: Markov sul quadrato e la fascia μ ± kσ',
    alt: 'Animazione: i valori di una variabile vengono sollevati sulla parabola (X − μ)², la cui altezza media è la varianza σ²; i punti sopra la soglia ε² sono proprio quelli fuori dalla fascia μ ± ε, e Markov dà il tetto σ²/ε². Poi la fascia μ ± kσ si allarga: con k ≤ 1 il tetto 1/k² non dice nulla, con k = 2 la probabilità fuori è al più 1/4, con k = 3 al più 1/9, con k = 10 al più 1/100.',
    dur: 53.6,
    poster: 24,
    chap: [[0, 'Markov sul quadrato'], [28.1, 'La fascia μ ± kσ']],
    caps: [
      [0, 'Markov usa solo la media. Con la varianza si controllano gli scostamenti da entrambe le parti. Il trucco: applicare Markov a (*X* − *μ*)², che non è mai negativo.'],
      [10.5, 'Per definizione di varianza, (*X* − *μ*)² ha media *σ*²: è l’altezza media dei punti sulla parabola. Con *ε* = 2*σ* la soglia è *ε*² = 4*σ*².'],
      [19.7, 'I punti sopra la soglia sono proprio quelli fuori dalla fascia *μ* ± *ε*: Markov con *a* = *ε*² dà *P*(|*X* − *μ*| ≥ *ε*) ≤ *σ*²/*ε*².'],
      [28.1, 'Con *ε* = *kσ* misuri lo scostamento in deviazioni standard: *P*(|*X* − *μ*| ≥ *kσ*) ≤ 1/*k*². Se *k* ≤ 1 il tetto è 1: non dice nulla.'],
      [36.5, 'Con *k* = 2 fuori dalla fascia c’è al più 1/4 della probabilità: dentro ce n’è almeno il 75%.'],
      [42.7, 'Con *k* = 3 il tetto scende a 1/9, cioè dentro almeno l’88,9%. Con *k* = 10 è 1/100: almeno il 99%.'],
      [49.4, 'Vale per qualunque legge con quella media e quella varianza.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 27.7, 'Markov sul quadrato', '*P*(|*X* − *μ*| ≥ *ε*) = *P*((*X* − *μ*)² ≥ *ε*²)') + heading(t, 28.5, 54.2, 'La fascia *μ* ± *k**σ*', '*P*(|*X* − *μ*| ≥ *k**σ*) ≤ 1/*k*²');
      const mv = p(t, 27.6, 29.2, E.io), ay = lerp(C1A, C2A, mv);
      const c1 = 1 - p(t, 27.2, 28.1);
      const k = kf(t, [[28.4, 0.7], [31.5, 0.7], [35.5, 2], [42.2, 2], [43.7, 3], [48.2, 3], [50.2, 10]]);

      /* asse, μ e i punti (i punti passano dal capitolo 1 al 2 impilandosi) */
      const axo = p(t, 0.3, 1.2);
      o += on(axo, ln(72, ay, 568, ay, { stroke: C.soft, sw: 1.8, op: axo }));
      const mo = p(t, 1.2, 2);
      o += on(mo * c1, ln(C1X(0), ay, C1X(0), ay - 14, { stroke: C.B, sw: 2.4, op: mo * c1 }) + tx(C1X(0), ay + 22, '*μ*', { ff: SANS, size: 17, fill: C.B, op: mo * c1 }));
      if (c1 > 0.004) {
        const tk = p(t, 13.2, 14.2) * c1;
        o += on(tk, tx(C1X(-2), ay + 22, '*μ* − *ε*', { ff: SANS, size: 17, fill: C.A, op: tk }) + tx(C1X(2), ay + 22, '*μ* + *ε*', { ff: SANS, size: 17, fill: C.A, op: tk }));
      }

      /* capitolo 1: la parabola (X − μ)² e i punti sollevati */
      if (c1 > 0.004) {
        const pu = p(t, 4.6, 6.8, E.io), po = c1 * p(t, 4.6, 5.2);
        o += on(po, path(curve(C1H, 0, 3.5, C1X, C1Y, 60), { stroke: C.C, sw: 3, lc: 'round', op: po, ...draw(pu) }) + path(curve(C1H, 0, -3.5, C1X, C1Y, 60), { stroke: C.C, sw: 3, lc: 'round', op: po, ...draw(pu) }));
        const pl = p(t, 6, 6.8) * c1;
        o += on(pl, tx(C1X(3.5) + 6, C1Y(C1H(3.5)) + 2, '(*X* − *μ*)²', { size: 22, fill: C.C, ta: 'start', op: pl }));
        /* media σ² e soglia ε² */
        const ml = p(t, 11, 12) * c1, th = p(t, 14, 15) * c1;
        o += on(ml, ln(72, C1Y(15), 568, C1Y(15), { stroke: C.B, sw: 2, da: '6 4', op: ml }) + tx(66, C1Y(15) - 6, 'media *σ*²', { ff: SANS, size: 17, fill: C.B, ta: 'start', op: ml }));
        const bd = p(t, 13.2, 14.2) * c1;
        o += on(bd, rect(C1X(-2), 92, 4 * 62, C1A - 92, { fill: C.A, fo: 0.12 * bd }) + ln(C1X(-2), 92, C1X(-2), C1A, { stroke: C.A, sw: 1.8, da: '5 4', op: bd }) + ln(C1X(2), 92, C1X(2), C1A, { stroke: C.A, sw: 1.8, da: '5 4', op: bd }));
        o += on(th, ln(72, C1Y(60), 568, C1Y(60), { stroke: C.A, sw: 2.2, da: '6 4', op: th }) + tx(66, C1Y(60) - 6, 'soglia *ε*² = 4*σ*²', { ff: SANS, size: 17, fill: C.A, ta: 'start', op: th }));
        /* i punti fuori dalla fascia e sopra la soglia */
        const hl = vis(t, 16.4, 26.4, 0.5, 0.5) * c1;
        if (hl > 0.004) CZ.forEach((z) => {
          if (Math.abs(z) < 2) return;
          const r = 9 + 2 * bump(t, 16.6, 1.6);
          o += circ(C1X(z), C1P, r, { stroke: C.hi, sw: 2.8, op: hl }) + circ(C1X(z), C1Y(C1H(z)), r, { stroke: C.hi, sw: 2.8, op: hl });
        });
        /* l'altezza media contro la soglia: 1/4 */
        const br = p(t, 21.6, 22.6) * c1;
        if (br > 0.004) {
          o += g({ op: br }, vbrace(560, C1Y(15), C1P, C.B) + vbrace(584, C1Y(60), C1P, C.A) + tx(598, C1Y(15) + 4, '*σ*²', { ff: SANS, size: 17, fill: C.B, ta: 'start' }) + tx(598, C1Y(60) + 18, '*ε*²', { ff: SANS, size: 17, fill: C.A, ta: 'start' }));
          const q = p(t, 23.2, 24) * c1;
          o += on(q, tx(320, 132, '*σ*²/*ε*² = 1/4', { size: 28, fill: C.A, op: q }) + tx(320, 158, 'al più 1/4 dei punti', { ff: SANS, size: 17, fill: C.soft, op: q }));
        }
        const pp = p(t, 25.6, 26.4) * c1;
        o += on(pp, pills(342, [{ s: '*P*(|*X* − *μ*| ≥ *ε*) ≤ *σ*²/*ε*²', op: pp }]));
      }

      /* i punti: sull'asse (capitolo 1) o impilati (capitolo 2) */
      CZ.forEach((z, i) => {
        const ta = 1.4 + 0.07 * i, u = p(t, ta, ta + 0.45, E.out);
        if (u <= 0.004) return;
        const [b, s] = CBN[i];
        const x = lerp(C1X(z), C1X(0.25 * (b + 0.5)), mv), y = lerp(C1P, C2A - 7 - 13 * s, mv) - 14 * (1 - u);
        const outside = mv > 0.5 && Math.abs(z) >= k;
        o += circ(x, y, lerp(4.4, 6, mv), { fill: outside ? C.B : C.A, fo: 0.92, stroke: C.paper, sw: 1, op: u });
        /* il punto sollevato sulla parabola */
        if (c1 > 0.004) {
          const tl = 7 + 0.06 * i, w = p(t, tl, tl + 1, E.io);
          if (w > 0.004) {
            const yl = C1Y(C1H(z) * w);
            if (C1H(z) > 7) o += ln(C1X(z), C1P - 4.6, C1X(z), yl, { stroke: C.soft, sw: 1, da: '3 3', op: 0.45 * c1 });
            o += circ(C1X(z), yl, 4.4, { fill: C.C, fo: 0.92, stroke: C.paper, sw: 1, op: c1 });
          }
        }
      });

      /* capitolo 2: la fascia, i punti dentro e fuori, la barra della probabilità */
      const c2 = vis(t, 28.5, 53.9, 0.7, 0.01);
      if (c2 > 0.004) {
        const ro2 = (v) => clamp(1 - Math.abs(k - v) / (0.07 * v));
        const x0 = Math.max(72, C1X(-k)), x1 = Math.min(568, C1X(k));
        o += rect(x0, ay - 72, x1 - x0, 72, { fill: C.A, fo: 0.12, op: c2 });
        if (k < 4.05) o += ln(x0, ay - 72, x0, ay, { stroke: C.A, sw: 1.8, da: '5 4', op: c2 }) + ln(x1, ay - 72, x1, ay, { stroke: C.A, sw: 1.8, da: '5 4', op: c2 });
        const tkc = p(t, 29.4, 30.2) * c2;
        o += on(tkc, [-3, -2, -1, 0, 1, 2, 3].map((z) => ln(C1X(z), ay, C1X(z), ay + 5, { stroke: C.soft, sw: 1.6, op: tkc }) + tx(C1X(z), ay + 24, zl(z), { ff: SANS, size: 17, fill: z === 0 ? C.B : C.soft, op: tkc })).join(''));
        const ks = Math.abs(k - Math.round(k)) < 0.04 ? String(Math.round(k)) : nc(k, 1);
        o += brace(x0, x1, ay + 34, C.A, c2) + tx((x0 + x1) / 2, ay + 60, '*μ* ± ' + ks + '*σ*', { size: 20, fill: C.A, op: c2 });
        /* le percentuali sulla barra */
        const cap = Math.min(1, 1 / (k * k)), inn = 1 - cap, bx = 120, bw = 400, by = 288;
        o += rect(bx, by, bw * inn, 22, { fill: C.A, fo: 0.8, op: c2 }) + rect(bx + bw * inn, by, bw * cap, 22, { fill: C.B, fo: 0.85, op: c2 }) + rect(bx, by, bw, 22, { rx: 2, stroke: C.ink, sw: 1.5, op: c2 });
        /* lettura: k e il tetto */
        o += tx(604, 112, '*k* = ' + ks, { size: 30, ta: 'end', op: c2 });
        const lo = clamp((1 - k) / 0.15) * c2;
        o += on(lo, tx(604, 138, '1/*k*² ≥ 1: non dice nulla', { size: 22, fill: C.soft, ta: 'end', op: lo }) + tx(320, by + 46, 'fuori ≤ 100%: nessuna informazione', { ff: SANS, size: 17, fill: C.soft, op: lo }));
        [2, 3, 10].forEach((v) => {
          const r = ro2(v) * c2;
          if (r < 0.004) return;
          o += tx(604, 138, '1/*k*² = 1/' + v * v + ' = ' + pc(1 / (v * v)) + '%', { size: 22, fill: C.A, ta: 'end', op: r });
          o += tx(bx, by + 46, 'dentro ≥ 1 − 1/' + v * v + ' = ' + pc(1 - 1 / (v * v)) + '%', { ff: SANS, size: 17, fill: C.A, ta: 'start', op: r }) + tx(bx + bw, by + 46, 'fuori ≤ 1/' + v * v + ' = ' + pc(1 / (v * v)) + '%', { ff: SANS, size: 17, fill: C.B, ta: 'end', op: r });
        });
      }
      return o;
    },
  });

  /* ======================================================================
     4.3 · Quanto sono larghe le maggiorazioni: Chebyshev contro i valori esatti, l'uguaglianza, le uova rotte
     ====================================================================== */
  const LGT = 124, LGD = 22; // quota del «1» e pixel per decade (scala logaritmica)
  const lgy = (pr) => LGT - LGD * Math.log10(pr);
  const LGV = [[0.25, 0.0498, 0.0455], [0.1111, 0.0183, 0.0027], [0.04, 0.0025, 5.7e-7]]; // k = 2, 3, 5: Chebyshev, esponenziale, normale
  const LGS = [['0,25', '0,0498', '0,0455'], ['0,111', '0,0183', '0,0027'], ['0,04', '0,0025', '5,7×10^{−7}']];
  const LGC = [C.A, C.B, C.C];
  const EGG = (() => { // densità di Bin(1 000; 0,02) per N = 0, …, 60
    const a = [Math.pow(0.98, 1000)];
    for (let k = 0; k < 60; k++) a.push((a[k] * (1000 - k) / (k + 1)) * (0.02 / 0.98));
    return a;
  })();
  const EX = (n) => 30 + 6.4 * n, EB = 250; // istogramma delle uova rotte
  const hang = (x, w, pr, col, u, op = 1) => { const h = (lgy(pr) - LGT) * u; return h > 0.3 ? rect(x - w / 2, LGT, w, h, { fill: col, fo: 0.85, op }) : ''; };

  PV.add('larghe', {
    sec: '4.3',
    short: 'Quanto sono larghe',
    title: 'Quanto sono larghe le maggiorazioni di Markov e Chebyshev',
    alt: 'Animazione: in scala logaritmica, il tetto di Chebyshev 1/k² a confronto con le probabilità esatte della normale e dell’esponenziale per k = 2, 3, 5; la variabile che vale −2, 0, 2 con probabilità 1/8, 3/4, 1/8 raggiunge il tetto 1/4; le fasce per il 95% e il 99% con Chebyshev e con la normale; infine le uova rotte, Bin(1 000; 0,02): Markov dà 0,5, Chebyshev 0,049, il valore esatto è 0,000043.',
    dur: 56.5,
    poster: 15.4,
    chap: [[0, 'Tetto e valori esatti'], [17.5, 'Per certe leggi è uguaglianza'], [31, 'A che cosa servono'], [41, 'Le uova rotte']],
    caps: [
      [0, 'Confronto il tetto di Chebyshev, 1/*k*², con le probabilità esatte per la normale e per l’esponenziale, fuori da *μ* ± *kσ*.'],
      [8.5, 'Con *k* = 5 la normale dà 6 casi su 10 milioni, Chebyshev 1 su 25: Chebyshev scende come 1/*k*², la coda normale molto più in fretta.'],
      [17.5, 'Eppure non è «sbagliata»: la variabile che vale −2, 0, 2 con probabilità 1/8, 3/4, 1/8 ha media 0, *σ* = 1 e *P*(|*X*| ≥ 2) = 1/4 esattamente.'],
      [26.5, 'Se non sai altro sulla legge, il limite non si migliora.'],
      [31, 'A che servono? A dare garanzie senza conoscere la legge: per il 95% Chebyshev chiede *k* = √20 ≈ 4,47, la normale 1,96; per il 99%, 10 contro 2,58.'],
      [41, 'Uova rotte: *N* ~ Bin(1 000; 0,02), media 20. Per *P*(*N* ≥ 40): Markov ≤ 0,5, Chebyshev ≤ 0,049, esatto 0,000043, mille volte meno.'],
      [50, 'La varianza migliora la garanzia di dieci volte; Chebyshev però non sa che *N* è binomiale.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 17.2, 'Quanto sono larghe le maggiorazioni', 'probabilità di stare fuori da *μ* ± *kσ*') + heading(t, 18, 30.8, 'Per certe leggi è un’uguaglianza', 'la legge che vale −2, 0, 2: *P*(|*X*| ≥ 2) = 1/4') + heading(t, 31.6, 40.8, 'A che cosa servono', 'garanzie senza conoscere la legge') + heading(t, 41.6, 57.2, 'Le uova rotte', '*N* ~ Bin(1 000; 0,02): quanto è probabile *N* ≥ 40?');

      /* A: barre appese in scala logaritmica, k = 2, 3, 5 */
      const sa = 1 - p(t, 17.2, 17.9);
      if (sa > 0.004) {
        const gx = [150, 320, 490], tg = [1.8, 5.6, 9.4], ga = p(t, 0.4, 1.4) * sa;
        o += on(ga, g({ op: ga }, [0, 2, 4, 6].map((d) => ln(70, lgy(10 ** -d), 580, lgy(10 ** -d), { stroke: C.line, sw: 1.2 }) + tx(62, lgy(10 ** -d) + 6, d === 0 ? '1' : sup(-d), { ff: SANS, size: 17, fill: C.soft, ta: 'end' })).join('')));
        [2, 3, 5].forEach((k, gi) => {
          const lab = p(t, tg[gi] - 0.5, tg[gi] + 0.1) * sa;
          o += on(lab, tx(gx[gi], 106, '*k* = ' + k, { size: 22, op: lab }));
          [0, 1, 2].forEach((si) => {
            const pr = LGV[gi][si], dec = -Math.log10(pr), t0 = tg[gi] + 0.5 * si, dur = 1 + 0.18 * dec;
            const u = p(t, t0, t0 + dur, E.io), x = gx[gi] + (si - 1) * 48;
            o += hang(x, 30, pr, LGC[si], u, sa);
            const vl = p(t, t0 + dur - 0.2, t0 + dur + 0.4) * sa;
            o += on(vl, tx(x, lgy(pr) + 16 + 17 * si, LGS[gi][si], { ff: SANS, size: 17, fill: LGC[si], op: vl }));
          });
        });
        const sl = p(t, 2, 2.8) * sa;
        o += on(sl, tx(74, 306, 'scala logaritmica', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: sl }));
        const lg = p(t, 2, 2.8) * sa;
        o += on(lg, rect(76, 327, 14, 14, { fill: C.A, fo: 0.85, op: lg }) + tx(96, 340, 'tetto di Chebyshev 1/*k*²', { ff: SANS, size: 17, ta: 'start', op: lg }) + rect(316, 327, 14, 14, { fill: C.B, fo: 0.85, op: lg }) + tx(336, 340, 'esponenziale', { ff: SANS, size: 17, ta: 'start', op: lg }) + rect(460, 327, 14, 14, { fill: C.C, fo: 0.85, op: lg }) + tx(480, 340, 'normale', { ff: SANS, size: 17, ta: 'start', op: lg }));
      }

      /* B: la legge −2, 0, 2 raggiunge il tetto */
      const sb = vis(t, 18, 31.4, 0.6, 0.6);
      if (sb > 0.004) {
        const bx = (v) => 320 + 80 * v, by = 252, sc = 180;
        const ab = p(t, 18.4, 19.2) * sb;
        o += on(ab, g({ op: ab }, ln(70, by, 570, by, { stroke: C.soft, sw: 1.8 }) + [-3, -2, -1, 0, 1, 2, 3].map((v) => ln(bx(v), by, bx(v), by + 6, { stroke: C.soft, sw: 1.8 }) + tx(bx(v), by + 28, v < 0 ? '−' + -v : v, { ff: SANS, size: 17, fill: C.soft })).join('')));
        const bd = p(t, 23.4, 24.4) * sb;
        o += on(bd, rect(bx(-2), 150, 4 * 80, by - 150, { fill: C.A, fo: 0.1 * bd }) + ln(bx(-2), 150, bx(-2), by, { stroke: C.A, sw: 1.8, da: '5 4', op: bd }) + ln(bx(2), 150, bx(2), by, { stroke: C.A, sw: 1.8, da: '5 4', op: bd }) + brace(bx(-2), bx(2), by + 38, C.A, bd) + tx(320, by + 64, '*μ* ± 2*σ*', { size: 22, fill: C.A, op: bd }));
        const hot = p(t, 25.4, 26.2);
        [[-2, 1 / 8, 19.2], [0, 3 / 4, 19.8], [2, 1 / 8, 20.4]].forEach(([v, pr, t0]) => {
          const u = p(t, t0, t0 + 0.9, E.back), h = pr * sc * u, end = v !== 0;
          o += rect(bx(v) - 20, by - h, 40, Math.max(h, 0), { rx: 2, fill: C.A, fo: 0.7, stroke: C.A, sw: 1.4, op: sb });
          if (end) o += rect(bx(v) - 20, by - h, 40, Math.max(h, 0), { rx: 2, fill: C.B, fo: 0.9 * hot, op: sb });
          o += on(u > 0.9, tx(end ? bx(v) + (v < 0 ? -28 : 28) : bx(v), end ? by - 8 : by - pr * sc - 8, pr === 0.75 ? '3/4' : '1/8', { size: 24, ta: end ? (v < 0 ? 'end' : 'start') : 'middle', op: sb * p(u, 0.9, 1) }));
        });
        const fu = p(t, 21.6, 22.4) * sb;
        o += on(fu, path('M' + bx(0) + ' ' + (by + 1) + 'l-8 13h16z', { fill: C.hi, fo: 0.95, stroke: C.ink, sw: 1.5, op: fu }) + tx(90, 112, 'media 0, *σ* = 1', { size: 22, ta: 'start', op: fu }));
        const sm = p(t, 26.4, 27.2) * sb;
        o += on(sm, tx(556, 170, '1/8 + 1/8', { size: 24, fill: C.B, op: sm }) + tx(556, 200, '= 1/4', { size: 24, fill: C.B, op: sm }));
        const pl = p(t, 28.2, 29) * sb;
        o += on(pl, pills(342, [{ s: 'esatto 1/4 = tetto di Chebyshev 1/4: l’uguaglianza', op: pl }]));
      }

      /* C: le fasce per il 95% e il 99% */
      const sc3 = vis(t, 31.4, 41.4, 0.6, 0.6);
      if (sc3 > 0.004) {
        const kx = (k) => 320 + 27 * k, ay = 270;
        const ac = p(t, 31.8, 32.6) * sc3;
        o += on(ac, g({ op: ac }, ln(30, ay, 610, ay, { stroke: C.soft, sw: 1.8 }) + [-10, -5, 0, 5, 10].map((k) => ln(kx(k), ay, kx(k), ay + 6, { stroke: C.soft, sw: 1.8 }) + tx(kx(k), ay + 26, k === 0 ? '*μ*' : (k < 0 ? '−' : '') + Math.abs(k) + '*σ*', { ff: SANS, size: 17, fill: C.soft })).join('')));
        [[110, 1.96, 4.47, 32.2, '95%'], [196, 2.58, 10, 36.4, '99%']].forEach(([y, kn, kc, t0, lab]) => {
          const l1 = p(t, t0, t0 + 0.6) * sc3, u1 = p(t, t0 + 0.4, t0 + 1.6, E.io), u2 = p(t, t0 + 1.8, t0 + 3.4, E.io);
          o += on(l1, tx(320, y, 'dentro con probabilità almeno ' + lab, { size: 22, op: l1 }));
          o += rect(kx(-kn * u1), y + 12, 2 * kn * 27 * u1, 20, { fill: C.C, fo: 0.8, op: sc3 }) + rect(kx(-kc * u2), y + 36, 2 * kc * 27 * u2, 20, { fill: C.A, fo: 0.8, op: sc3 });
          const v1 = p(t, t0 + 1.4, t0 + 2) * sc3, v2 = p(t, t0 + 3.2, t0 + 3.8) * sc3;
          o += on(v1, tx(kx(kn) + 8, y + 28, '±' + nc(kn, 2), { ff: SANS, size: 17, fill: C.C, ta: 'start', op: v1 }));
          o += on(v2, tx(Math.min(kx(kc) + 8, 596), y + 52, '±' + (kc === 10 ? '10' : nc(kc, 2)), { ff: SANS, size: 17, fill: C.A, ta: 'start', op: v2 }));
        });
        const lg = p(t, 32.8, 33.6) * sc3;
        o += on(lg, rect(190, 327, 14, 14, { fill: C.C, fo: 0.8, op: lg }) + tx(210, 340, 'normale', { ff: SANS, size: 17, ta: 'start', op: lg }) + rect(330, 327, 14, 14, { fill: C.A, fo: 0.8, op: lg }) + tx(350, 340, 'Chebyshev', { ff: SANS, size: 17, ta: 'start', op: lg }));
      }

      /* D: le uova rotte */
      const sd = vis(t, 41.4, 57, 0.6, 0.01);
      if (sd > 0.004) {
        const ad = p(t, 41.8, 42.6) * sd;
        o += on(ad, g({ op: ad }, ln(EX(2), EB, EX(46), EB, { stroke: C.soft, sw: 1.8 }) + [10, 20, 30, 40].map((n) => ln(EX(n), EB, EX(n), EB + 6, { stroke: C.soft, sw: 1.8 }) + tx(EX(n), EB + 28, n, { ff: SANS, size: 17, fill: C.soft })).join('')));
        for (let n = 4; n <= 44; n++) {
          const t0 = 42 + 0.055 * (n - 4), u = p(t, t0, t0 + 0.6, E.out), h = EGG[n] * 1400 * u;
          if (h > 0.2) o += rect(EX(n) - 2.9, EB - h, 5.8, h, { fill: n >= 40 ? C.B : C.A, fo: 0.7, op: sd });
        }
        const mu = p(t, 44.6, 45.4) * sd;
        o += on(mu, path('M' + EX(20) + ' ' + (EB + 1) + 'l-8 13h16z', { fill: C.hi, fo: 0.95, stroke: C.ink, sw: 1.5, op: mu }) + tx(EX(20), EB + 56, 'media 20', { ff: SANS, size: 17, fill: C.soft, op: mu }));
        const tl = p(t, 45.4, 46.2) * sd;
        o += on(tl, brace(EX(40), EX(46), EB + 40, C.B, tl) + tx(EX(43), EB + 66, '*N* ≥ 40', { size: 20, fill: C.B, op: tl }));
        /* a destra: Markov, Chebyshev e valore esatto, in scala logaritmica */
        const gr = p(t, 45.6, 46.4) * sd;
        o += on(gr, g({ op: gr }, [0, 2, 4].map((d) => ln(366, lgy(10 ** -d), 628, lgy(10 ** -d), { stroke: C.line, sw: 1.2 }) + tx(360, lgy(10 ** -d) + 6, d === 0 ? '1' : sup(-d), { ff: SANS, size: 17, fill: C.soft, ta: 'end' })).join('')));
        [[410, 0.5, C.C, 'Markov', '0,5', 46.4], [500, 0.049, C.A, 'Chebyshev', '0,049', 47.8], [590, 4.34e-5, C.B, 'esatto', '4,3×10^{−5}', 49.2]].forEach(([x, pr, col, lab, vt, t0]) => {
          const dur = 1 + 0.18 * -Math.log10(pr), u = p(t, t0, t0 + dur, E.io), l = p(t, t0 - 0.4, t0 + 0.2) * sd;
          o += on(l, tx(x, 108, lab, { ff: SANS, size: 17, fill: col, op: l }));
          o += hang(x, 34, pr, col, u, sd);
          const v = p(t, t0 + dur - 0.2, t0 + dur + 0.4) * sd;
          o += on(v, tx(x, lgy(pr) + 20, vt, { ff: SANS, size: 17, fill: col, op: v }));
        });
        const r1 = p(t, 49, 49.8) * sd, r2 = p(t, 51.4, 52.2) * sd;
        o += on(r1, tx(500, 196, '10 volte meno', { ff: SANS, size: 17, fill: C.soft, op: r1 }));
        o += on(r2, tx(628, 266, '1 000 volte meno', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: r2 }));
      }
      return o;
    },
  });

  /* ======================================================================
     4.4 · La media di n osservazioni: si stringe come σ/√n; Chebyshev contro il valore esatto
     ====================================================================== */
  const MNS = [1, 4, 16, 64], MNJ = 40; // media di n attese esponenziali (media 1 ora), in 40 giorni
  const MNH = (() => {
    const rows = MNS.map(() => []);
    for (let j = 0; j < MNJ; j++) {
      const w = [];
      for (let i = 0; i < 64; i++) w.push(-Math.log(1 - rnd(1329697 + j * 131 + i * 7 + 3)));
      MNS.forEach((n, r) => { let sum = 0; for (let i = 0; i < n; i++) sum += w[i]; rows[r].push(sum / n); });
    }
    return rows;
  })();
  const MNX = (h) => 124 + 108 * h, MNY = [118, 166, 214, 262], MNA = 292; // ore → x, quota delle quattro righe, asse
  const MNT = [1.6, 6.6, 11.6, 16.6]; // quando comincia ciascuna riga
  const MNSD = ['1', '0,5', '0,25', '0,125'];
  const LY = (pr) => 112 - 9.6 * Math.log10(pr); // capitolo 3: probabilità (scala log) → quota; 1 sta in cima

  PV.add('medianoss', {
    sec: '4.4',
    short: 'La media di n osservazioni',
    title: 'La media di n osservazioni: si stringe attorno a μ come σ/√n',
    alt: 'Animazione: per n = 1, 4, 16 e 64 si disegnano le medie di n attese esponenziali (media 1 ora) in 40 giorni: restano centrate su 1 ora ma si stringono, e la fascia μ ± σ/√n dimezza a ogni quadruplicare di n. Poi le formule E[M_n] = μ e Var(M_n) = σ²/n, e infine il confronto, in scala logaritmica, fra il tetto di Chebyshev 4/n e la probabilità esatta per n = 25, 100, 400.',
    dur: 58,
    poster: 21.6,
    chap: [[0, 'Le medie si stringono'], [22.8, 'Stessa media, varianza ÷ n'], [38.8, 'Chebyshev e il valore esatto']],
    caps: [
      [0, 'Il tempo d’attesa al pronto soccorso è esponenziale, con media e deviazione standard di 1 ora. Ogni punto è la media delle attese di *n* pazienti in un giorno.'],
      [10, 'Più pazienti si mediano, più i punti si stringono attorno a 1 ora: con *n* = 4 l’ampiezza dimezza, con 16 dimezza ancora, e ancora con 64.'],
      [22.8, 'La media di *n* osservazioni ha la stessa media di una sola: *E*[*M*_n] = *μ*. Le varianze si sommano, Var(*S*_n) = *nσ*², e dividendo per *n* si ottiene *σ*²/*n*.'],
      [32.5, 'La deviazione standard scende come 1/√*n*: per dimezzarla servono 4 volte più osservazioni.'],
      [38.8, 'Chebyshev applicato a *M*_n dà *P*(|*M*_n − *μ*| ≥ *ε*) ≤ *σ*²/(*nε*²): con *ε* = 0,5 ore e *σ* = 1 è 4/*n*, e scende come 1/*n*.'],
      [47, 'Il valore esatto scende molto più in fretta: 0,014 con *n* = 25, 5,9 × 10^{−6} con 100, 1,5 × 10^{−18} con 400. Chebyshev conosce solo media e varianza: per questo è prudente.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 22.4, 'La media di *n* osservazioni', 'ogni punto: la media delle attese di *n* pazienti in un giorno') + heading(t, 23, 38.2, 'Stessa media, varianza ÷ *n*', 'la deviazione standard scende come *σ*/√*n*') + heading(t, 38.9, 58.6, 'Chebyshev e il valore esatto', 'probabilità che la media di *n* attese disti più di 0,5 ore da 1 ora');

      /* capitoli 1 e 2: le quattro righe di medie */
      const rw = 1 - p(t, 38, 38.8);
      if (rw > 0.004) {
        const ax = p(t, 0.4, 1.4) * rw, dim = 1 - 0.62 * p(t, 23, 24);
        o += on(ax, g({ op: ax }, ln(MNX(0) - 10, MNA, MNX(4.3), MNA, { stroke: C.soft, sw: 1.8 }) + [0, 1, 2, 3, 4].map((h) => ln(MNX(h), MNA, MNX(h), MNA + 6, { stroke: C.soft, sw: 1.8 }) + tx(MNX(h), MNA + 26, h === 4 ? '4 ore' : h, { ff: SANS, size: 17, fill: C.soft })).join('')));
        const pu = bump(t, 24.2, 2.4) * 0.6;
        o += on(ax, ln(MNX(1), 98, MNX(1), MNA, { stroke: C.B, sw: 2.2 + 1.6 * pu, da: '6 4', op: ax }));
        const l1 = ax * (1 - p(t, 23, 23.8)), l2 = p(t, 23.4, 24.2) * rw;
        o += on(l1, tx(MNX(1), 93, '*μ* = 1 ora', { ff: SANS, size: 17, fill: C.B, op: l1 }));
        o += on(l2, tx(MNX(1), 93, '*E*[*M*_n] = *μ*', { size: 20, fill: C.B, op: l2 }));
        MNS.forEach((n, r) => {
          const y = MNY[r], t0 = MNT[r], lo = p(t, t0 - 0.4, t0 + 0.2) * rw;
          o += on(lo, ln(MNX(0), y, MNX(4.3), y, { stroke: C.line, sw: 1.2, op: lo }) + tx(10, y - 1, '*n* = ' + n, { size: 20, ta: 'start', op: lo }));
          const sd = 1 / Math.sqrt(n), bu = p(t, t0 + 3, t0 + 3.7) * rw;
          const hl = bump(t, 33.6 + r * 1.1, 1.5);
          o += on(bu, rect(MNX(1 - sd), y - 17, 2 * sd * 108, 34, { fill: C.A, fo: 0.12 * bu, op: 1 }) + ln(MNX(1 - sd), y - 17, MNX(1 - sd), y + 17, { stroke: C.A, sw: 1.6, da: '4 3', op: bu }) + ln(MNX(1 + sd), y - 17, MNX(1 + sd), y + 17, { stroke: C.A, sw: 1.6, da: '4 3', op: bu })
            + tx(10, y + 19, '*σ*/√*n* = ' + MNSD[r], { ff: SANS, size: 17, fill: C.A, ta: 'start', op: bu * (1 - hl) }));
          o += on(hl * rw, rect(MNX(1 - sd), y - 17, 2 * sd * 108, 34, { fill: C.hi, fo: 0.4 * hl, stroke: C.hi, sw: 2.4, so: hl, op: rw }) + tx(10, y + 19, '*σ*/√*n* = ' + MNSD[r], { ff: SANS, size: 17, fill: C.B, ta: 'start', op: hl * rw }));
          for (let j = 0; j < MNJ; j++) {
            const tj = t0 + 0.065 * j, u = p(t, tj, tj + 0.4, E.out);
            if (u <= 0.004) continue;
            const h = Math.min(MNH[r][j], 4.3), dy = (rnd(r * 977 + j * 13 + 7) - 0.5) * 17;
            o += circ(MNX(h), y + dy - 12 * (1 - u), 4, { fill: C.A, fo: 0.9, stroke: C.paper, sw: 0.8, op: u * rw * dim });
          }
        });
        /* capitolo 2: le formule a destra */
        const f1 = p(t, 25.2, 26) * rw, f2 = p(t, 27.6, 28.4) * rw, f3 = p(t, 30.2, 31) * rw;
        o += on(f1, tx(354, 178, 'Var(*S*_n) = *nσ*²', { size: 24, ta: 'start', op: f1 }) + tx(354, 198, 'le varianze si sommano', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: f1 }));
        o += on(f2, tx(354, 238, 'Var(*M*_n) = *nσ*²/*n*² = *σ*²/*n*', { size: 24, fill: C.A, ta: 'start', op: f2 }));
        o += on(f3, tx(354, 280, 'deviazione standard: *σ*/√*n*', { size: 22, fill: C.A, ta: 'start', op: f3 }));
        const pl = p(t, 33.6, 34.4) * rw;
        o += on(pl, pills(342, [{ s: '4 volte più osservazioni: deviazione standard ÷ 2', op: pl }]));
      }

      /* capitolo 3: tetto di Chebyshev e valore esatto, in scala logaritmica */
      const c3 = vis(t, 38.8, 58.4, 0.7, 0.01);
      if (c3 > 0.004) {
        const gx = [190, 340, 490], ns = [25, 100, 400], cb = [0.16, 0.04, 0.01], ex = [0.014, 5.9e-6, 1.5e-18];
        const exs = ['0,014', '5,9×10^{−6}', '1,5×10^{−18}'], cbs = ['0,16', '0,04', '0,01'];
        const gr = p(t, 39.2, 40.2) * c3;
        o += on(gr, g({ op: gr }, [0, 3, 6, 9, 12, 15, 18].map((d) => ln(88, LY(10 ** -d), 580, LY(10 ** -d), { stroke: C.line, sw: 1.2 }) + tx(80, LY(10 ** -d) + 6, d === 0 ? '1' : sup(-d), { ff: SANS, size: 17, fill: C.soft, ta: 'end' })).join('') + tx(88, 312, 'scala logaritmica: più in basso, più piccola', { ff: SANS, size: 17, fill: C.soft, ta: 'start' })));
        ns.forEach((n, k) => {
          const t0 = [40.4, 43.2, 47.4][k], tt = k < 2 ? 1.4 : 3.2;
          const lab = p(t, t0 - 0.4, t0 + 0.2) * c3;
          o += on(lab, tx(gx[k], 100, '*n* = ' + n, { size: 22, op: lab }));
          const u1 = p(t, t0, t0 + 1, E.io), u2 = p(t, t0 + 0.6, t0 + 0.6 + tt, E.io);
          const h1 = -9.6 * Math.log10(cb[k]) * u1, h2 = -9.6 * Math.log10(ex[k]) * u2;
          o += rect(gx[k] - 40, LY(1), 34, Math.max(h1, 0.01), { fill: C.A, fo: 0.85, op: c3 * (u1 > 0 ? 1 : 0) }) + rect(gx[k] + 6, LY(1), 34, Math.max(h2, 0.01), { fill: C.B, fo: 0.85, op: c3 * (u2 > 0 ? 1 : 0) });
          const v1 = p(t, t0 + 0.9, t0 + 1.5) * c3, v2 = p(t, t0 + 0.6 + tt - 0.2, t0 + 0.6 + tt + 0.5) * c3;
          o += on(v1, tx(gx[k] - 23, LY(1) + h1 + 20, cbs[k], { ff: SANS, size: 17, fill: C.A, op: v1 }));
          o += on(v2, tx(gx[k] + 23, LY(1) + h2 + 20, exs[k], { ff: SANS, size: 17, fill: C.B, op: v2 }));
        });
        const lg = p(t, 41.4, 42.2) * c3;
        o += on(lg, rect(182, 322, 14, 14, { fill: C.A, fo: 0.85, op: lg }) + tx(202, 335, 'tetto di Chebyshev: 4/*n*', { ff: SANS, size: 17, ta: 'start', op: lg }) + rect(432, 322, 14, 14, { fill: C.B, fo: 0.85, op: lg }) + tx(452, 335, 'probabilità esatta', { ff: SANS, size: 17, ta: 'start', op: lg }));
      }
      return o;
    },
  });

  /* ======================================================================
     4.5 · Convergere in probabilità: X_n(ω) = ω^n su [0, 1], e P(|X_n − X| > ε) → 0 per ogni ε
     ====================================================================== */
  const V1X = (w) => 100 + 420 * w, V1Y = (v) => 290 - 180 * v; // capitolo 1: ω e valore
  const V2X = (n) => 90 + 225 * Math.log10(n), V2Y = (q) => 286 - 180 * q; // capitolo 2: n (scala logaritmica) e probabilità
  const VSTOP = [1, 2, 10, 100];
  const VNUM = ['0,5', '0,7071', '0,9330', '0,9931'], VPB = ['0,5', '0,2929', '0,067', '0,0069'];

  PV.add('convprob', {
    sec: '4.5',
    short: 'Convergere in probabilità',
    title: 'Convergere in probabilità: la probabilità di stare fuori dalla fascia tende a 0',
    alt: 'Animazione: su [0, 1] con la probabilità uniforme, la curva ω^n si schiaccia verso l’angolo in basso a destra al crescere di n; con ε = 0,5 gli esiti «cattivi» (ω^n > ε) sono i numeri oltre ε^(1/n), un insieme sempre più piccolo: la probabilità 1 − ε^(1/n) vale 0,5; 0,29; 0,067; 0,0069 per n = 1, 2, 10, 100. Poi la probabilità dei cattivi in funzione di n, per tre valori di ε: tende sempre a 0, più lentamente se ε è piccolo.',
    dur: 46.5,
    poster: 20,
    chap: [[0, 'Un numero a caso, elevato alla n'], [26.4, 'La definizione, per ogni ε']],
    caps: [
      [0, 'Su Ω = [0, 1], con la probabilità uniforme, scegli a caso un numero *ω* e poni *X*_n(*ω*) = *ω**^n*. Il limite è *X* = 0.'],
      [7.3, 'Con tolleranza *ε* = 0,5, un esito è «cattivo» se *ω**^n* > *ε*, cioè se *ω* > *ε*^{1/n}: sono i numeri vicini a 1.'],
      [14.5, 'Al crescere di *n* la curva si schiaccia e l’insieme dei cattivi si restringe: 1 − *ε*^{1/n} vale 0,5; 0,29; 0,067; 0,0069 per *n* = 1, 2, 10, 100.'],
      [26.4, 'La definizione: per ogni tolleranza *ε* > 0 la probabilità *P*(|*X*_n − *X*| > *ε*) deve tendere a 0. Ecco 1 − *ε*^{1/n} per tre valori di *ε* (*n* in scala log).'],
      [35.6, 'Con *ε* più piccolo il calo è più lento, ma per ogni *ε* la probabilità arriva a 0. Basta maggiorarla con un numero che tende a 0, come fa Chebyshev per la media.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 25.8, 'Un numero a caso, elevato alla *n*', '*X*_n(*ω*) = *ω**^n* su [0, 1], con limite *X* = 0') + heading(t, 27, 47, 'Convergere in probabilità', '*P*(|*X*_n − *X*| > *ε*) → 0 per ogni *ε* > 0');

      /* capitolo 1: la curva ω^n, la soglia ε e l'insieme dei cattivi */
      const c1 = 1 - p(t, 25.8, 26.6);
      if (c1 > 0.004) {
        const lnN = kf(t, [[3.8, 0], [11, 0], [13, Math.log(2)], [16, Math.log(2)], [18.4, Math.log(10)], [21.5, Math.log(10)], [23.8, Math.log(100)], [26.2, Math.log(100)]]), n = Math.exp(lnN);
        const wst = Math.pow(0.5, 1 / n);
        const near = VSTOP.reduce((b, v) => (Math.abs(Math.log(n / v)) < Math.abs(Math.log(n / b)) ? v : b), 1), ro = clamp(1 - Math.abs(Math.log(n / near)) / 0.1), si = VSTOP.indexOf(near);
        const ax = p(t, 0.4, 1.4) * c1;
        o += on(ax, g({ op: ax }, ln(90, V1Y(0), 540, V1Y(0), { stroke: C.soft, sw: 1.8 }) + ln(90, V1Y(0), 90, V1Y(1.05), { stroke: C.soft, sw: 1.8 }) + [0, 0.5, 1].map((w) => ln(V1X(w), V1Y(0), V1X(w), V1Y(0) + 6, { stroke: C.soft, sw: 1.8 }) + tx(V1X(w), V1Y(0) + 26, w === 0.5 ? '0,5' : w, { ff: SANS, size: 17, fill: C.soft })).join('') + [0, 1].map((v) => tx(82, V1Y(v) + 6, v, { ff: SANS, size: 17, fill: C.soft, ta: 'end' })).join('') + tx(548, V1Y(0) + 6, '*ω*', { size: 22, fill: C.soft, ta: 'start' })));
        const el = p(t, 1.8, 2.8) * c1;
        o += on(el, ln(90, V1Y(0.5), 540, V1Y(0.5), { stroke: C.C, sw: 2.2, da: '7 5', op: el }) + tx(548, V1Y(0.5) + 6, '*ε* = 0,5', { size: 20, fill: C.C, ta: 'start', op: el }));
        /* le curve già viste, in grigio */
        [[1, 11.5], [2, 16.5], [10, 22]].forEach(([nv, ta]) => {
          const gh = p(t, ta, ta + 0.8) * c1 * 0.5;
          if (gh > 0.004) o += path(curve((w) => Math.pow(w, nv), 0, 1, V1X, V1Y, 80), { stroke: C.soft, sw: 1.6, da: '4 4', op: gh });
        });
        const cu = p(t, 2.8, 4.2, E.io) * c1;
        o += on(cu, path(curve((w) => Math.pow(w, n), 0, 1, V1X, V1Y, 110), { stroke: C.A, sw: 3.4, lc: 'round', op: c1, ...draw(cu) }));
        /* l'insieme dei cattivi: ω > ε^(1/n) */
        const bd = p(t, 7.6, 8.8) * c1;
        if (bd > 0.004) {
          o += rect(V1X(wst), V1Y(1), V1X(1) - V1X(wst), V1Y(0) - V1Y(1), { fill: C.B, fo: 0.14, op: bd }) + ln(V1X(wst), V1Y(0), V1X(1), V1Y(0), { stroke: C.B, sw: 6, lc: 'butt', op: bd });
          o += ln(V1X(wst), V1Y(0.5), V1X(wst), V1Y(0), { stroke: C.hi, sw: 1.8, da: '4 4', op: bd }) + circ(V1X(wst), V1Y(0.5), 6, { fill: C.hi, stroke: C.ink, sw: 1.6, op: bd });
          o += tx(V1X(wst) - 8, V1Y(0) - 12, '*ε*^{1/n}', { size: 20, fill: C.B, ta: 'end', op: bd });
        }
        /* le letture: n, ε^(1/n) e la probabilità dei cattivi */
        const rr = ro * bd;
        if (rr > 0.004) {
          o += tx(112, 132, '*n* = ' + near, { size: 28, ta: 'start', op: rr }) + tx(112, 162, '*ε*^{1/n} = ' + VNUM[si], { size: 22, fill: C.B, ta: 'start', op: rr }) + tx(112, 192, 'P = 1 − ' + VNUM[si] + ' = ' + VPB[si], { size: 22, ta: 'start', op: rr });
        }
        const pl = p(t, 24.2, 25) * c1;
        o += on(pl, pills(340, [{ s: '*ε*^{1/n} → 1, quindi 1 − *ε*^{1/n} → 0', op: pl }]));
      }

      /* capitolo 2: la probabilità dei cattivi in funzione di n, per tre valori di ε */
      const c2 = vis(t, 26.8, 46.6, 0.7, 0.01);
      if (c2 > 0.004) {
        const ax = p(t, 27, 27.8) * c2;
        o += on(ax, g({ op: ax }, ln(90, V2Y(0), 540, V2Y(0), { stroke: C.soft, sw: 1.8 }) + ln(90, V2Y(0), 90, V2Y(1.05), { stroke: C.soft, sw: 1.8 }) + [1, 10, 100].map((v) => ln(V2X(v), V2Y(0), V2X(v), V2Y(0) + 6, { stroke: C.soft, sw: 1.8 }) + tx(V2X(v), V2Y(0) + 26, v, { ff: SANS, size: 17, fill: C.soft })).join('') + [2, 3, 4, 5, 6, 7, 8, 9, 20, 30, 40, 50, 60, 70, 80, 90].map((v) => ln(V2X(v), V2Y(0), V2X(v), V2Y(0) + 3, { stroke: C.soft, sw: 1.2 })).join('') + [0, 0.5, 1].map((v) => tx(82, V2Y(v) + 6, nc(v, v === 0.5 ? 1 : 0), { ff: SANS, size: 17, fill: C.soft, ta: 'end' })).join('') + tx(548, V2Y(0) + 6, '*n*', { size: 22, fill: C.soft, ta: 'start' })));
        [[0.8, C.A, 28.4], [0.5, C.B, 29.4], [0.2, C.C, 30.4]].forEach(([e, col, t0], i) => {
          const lg = p(t, t0 - 1, t0 - 0.4) * c2, u = p(t, t0, t0 + 3, E.io);
          o += on(lg, ln(340, 128 + 28 * i - 6, 372, 128 + 28 * i - 6, { stroke: col, sw: 3.6, lc: 'round', op: lg }) + tx(382, 128 + 28 * i, '*ε* = ' + nc(e, 1), { size: 22, fill: col, ta: 'start', op: lg }));
          o += path(curve((n) => 1 - Math.pow(e, 1 / n), 1, 100, V2X, V2Y, 100), { stroke: col, sw: 3.4, lc: 'round', op: c2, ...draw(u) });
        });
        const ar = p(t, 34, 34.8) * c2;
        o += on(ar, tx(V2X(100) + 8, V2Y(0.12) + 6, '→ 0', { size: 26, fill: C.ink, ta: 'start', op: ar }));
        const d1 = vis(t, 36, 41.6, 0.5, 0.5) * c2, d2 = p(t, 41.8, 42.6) * c2;
        o += on(d1, pills(340, [{ s: '*ε* più piccolo: discesa più lenta, ma sempre verso 0', op: d1 }]));
        o += on(d2, pills(340, [{ s: 'per la media: *M*_n →^P *μ*, grazie a Chebyshev', op: d2 }]));
      }
      return o;
    },
  });

  /* ======================================================================
     4.6 · La legge debole dei grandi numeri: le medie dei dadi, il tetto di Chebyshev, un controesempio
     ====================================================================== */
  const GJ = 30, GN = 200; // 30 percorsi di 200 passi
  const GPN = []; // i passi n disegnati (tutti fino a 30, poi sempre più rado)
  for (let n = 1; n <= 30; n++) GPN.push(n);
  for (let n = 32; n <= 80; n += 2) GPN.push(n);
  for (let n = 84; n <= 200; n += 4) GPN.push(n);
  const GDICE = (() => { // medie correnti di lanci di dado: GDICE[j][n − 1]
    const M = [];
    for (let j = 0; j < GJ; j++) { let sum = 0; const row = []; for (let i = 1; i <= GN; i++) { sum += 1 + Math.floor(rnd(5860060 + j * 1009 + i * 17 + 5) * 6); row.push(sum / i); } M.push(row); }
    return M;
  })();
  const GNORM = (() => { // medie correnti con X_i ~ N(0, i), indipendenti
    const M = [];
    for (let j = 0; j < GJ; j++) {
      let sum = 0; const row = [];
      for (let i = 1; i <= GN; i++) {
        const u1 = rnd(3423990 + j * 2003 + i * 31 + 11), u2 = rnd(3423990 + j * 2003 + i * 31 + 12);
        sum += Math.sqrt(i) * Math.sqrt(-2 * Math.log(1 - u1)) * Math.cos(2 * Math.PI * u2);
        row.push(sum / i);
      }
      M.push(row);
    }
    return M;
  })();
  const gout = (M, c, e) => Array.from({ length: GN }, (_, k) => M.filter((r) => Math.abs(r[k] - c) > e).length / GJ); // frazione fuori dalla fascia a ogni n
  const GO5 = gout(GDICE, 3.5, 0.5), GO25 = gout(GDICE, 3.5, 0.25), GG5 = gout(GNORM, 0, 0.5);
  const gin = (M, c, e, n) => M.filter((r) => Math.abs(r[n - 1] - c) <= e).length;
  const GX = (n) => 70 + 2.4 * n, GSIG2 = 35 / 12;
  const gy = (v, m) => lerp(306 - 36 * (v - 1), 214 - 16 * (v - 1), m); // valore → quota (m = 0: grafico grande, m = 1: pannello in alto)
  const GQ = (q) => 326 - 80 * q; // pannello in basso: probabilità → quota
  const gbound = (n, e) => Math.min(1, GSIG2 / (n * e * e));
  /* spezzata di un percorso fino al passo nMax (anche non intero) */
  const f1 = (v) => Math.round(v * 10) / 10; // un decimale basta per i percorsi
  function gpath(M, j, nMax, Y) {
    let d = '', first = true;
    for (const n of GPN) { if (n > nMax) break; d += (first ? 'M' : 'L') + f1(GX(n)) + ' ' + f1(Y(M[j][n - 1])); first = false; }
    if (nMax < GN) { const k = Math.max(1, Math.floor(nMax)); d += (first ? 'M' : 'L') + f1(GX(nMax)) + ' ' + f1(Y(M[j][k - 1])); }
    return d;
  }
  const gline = (get, nMax) => { let d = ''; const m = Math.min(GN, Math.floor(nMax)); for (let n = 1; n <= m; n++) d += (n > 1 ? 'L' : 'M') + f(GX(n)) + ' ' + f(GQ(get(n))); return d; };

  PV.add('lgndebole', {
    sec: '4.6',
    short: 'La legge debole dei grandi numeri',
    title: 'La legge debole dei grandi numeri: le medie si concentrano attorno a μ',
    alt: 'Animazione: 30 serie di lanci di dado; la media dei primi n lanci balla molto all’inizio e poi si stabilizza attorno a 3,5, e a ogni n sono sempre di più le serie dentro la fascia 3,5 ± 0,5. Un secondo grafico mostra che la frazione di serie fuori dalla fascia sta sotto il tetto di Chebyshev σ²/(nε²), che tende a 0, anche con ε più piccolo. Con variabili normali N(0, i), dalla varianza crescente, le medie non si concentrano; con variabili iid basta che esista la media (Khinchin).',
    dur: 57.5,
    poster: 19.8,
    chap: [[0, 'Le medie ballano sempre meno'], [22.3, 'Il tetto di Chebyshev tende a 0'], [41.8, 'Se le varianze crescono']],
    caps: [
      [0, 'Con tanti lanci di un dado la media si avvicina a 3,5, ma non è mai esattamente 3,5: le medie ballano.'],
      [6.8, 'Ogni linea è una serie di lanci: la media dei primi *n*. All’inizio balla molto, poi si stabilizza attorno a 3,5.'],
      [14.3, 'Fissa una fascia di ampiezza *ε* = 0,5 attorno a 3,5 e conta, a ogni *n*, quante medie stanno dentro: sono sempre di più.'],
      [22.3, 'Perché? *M*_n ha media *μ* e varianza *σ*²/*n*: per Chebyshev *P*(|*M*_n − *μ*| ≥ *ε*) ≤ *σ*²/(*nε*²), che tende a 0 per *n* grande.'],
      [31.3, 'Le medie davvero fuori dalla fascia (arancio) restano sotto il tetto (blu) e tendono a 0. Con *ε* più piccolo ci vuole un *n* più grande, ma vale per ogni *ε*.'],
      [41.8, 'Non basta qualunque successione: con le *X*_i indipendenti e normali *N*(0, *i*) la varianza di *M*_n è almeno 1/2 e le medie non si concentrano.'],
      [51.1, 'Con le *X*_i iid basta invece che esista la media (Khinchin): la varianza può essere infinita.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 22, 'Le medie ballano, sempre meno', 'medie di tanti lanci di un dado, e la fascia *μ* ± *ε*') + heading(t, 22.9, 41.4, 'Il tetto di Chebyshev tende a 0', '*P*(|*M*_n − *μ*| ≥ *ε*) ≤ *σ*²/(*nε*²)') + heading(t, 42.2, 58, 'Se le varianze crescono', 'con *X*_i ~ *N*(0, *i*) le medie non si concentrano');
      const m = p(t, 22.4, 24.4, E.io), pb = p(t, 24.4, 25.4);
      const eps = kf(t, [[34.6, 0.5], [37.4, 0.25], [40.8, 0.25], [41.6, 0.5]]), hh = lerp(36, 16, m) * eps;
      const dop = 1 - p(t, 40.6, 41.6), gop = p(t, 41.6, 42.4), card = p(t, 51.4, 52.6);
      const Yd = (v) => gy(v, m), Ynorm = (v) => gy(3.5 + v, m), cy = gy(3.5, m); // dadi: valore; normali: scarto dal centro (che sta a 3,5 sul grafico)
      const base = lerp(312, 326, m), dim = 1 - 0.78 * card;

      /* assi */
      const ax = p(t, 0.3, 1.2);
      o += on(ax, g({ op: ax }, ln(62, base, 556, base, { stroke: C.soft, sw: 1.8 }) + [0, 50, 100, 150, 200].map((n) => ln(GX(n), base, GX(n), base + 6, { stroke: C.soft, sw: 1.8 }) + tx(GX(n), base + 25, n, { ff: SANS, size: 17, fill: C.soft })).join('') + tx(562, base + 6, '*n*', { size: 20, fill: C.soft, ta: 'start' }) + ln(66, gy(6.1, m), 66, base, { stroke: C.soft, sw: 1.8 })));
      const yl = ax * dop * (1 - card * 0.7);
      o += on(yl, [1, 3.5, 6].map((v) => tx(60, gy(v, m) + 6, v === 3.5 ? '3,5' : v, { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: yl })).join(''));
      const yl2 = gop * (1 - card * 0.7);
      o += on(yl2, [-2, 0, 2].map((v) => tx(60, Ynorm(v) + 6, v < 0 ? '−2' : v, { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: yl2 })).join(''));
      o += on(pb, ln(62, 220, 556, 220, { stroke: C.line, sw: 1.4, op: pb * m }));

      /* la media vera e la fascia ±ε */
      const mu = p(t, 1.2, 2.2), bd = p(t, 2.4, 3.4);
      o += on(mu, ln(66, cy, 556, cy, { stroke: C.B, sw: 2.2, da: '7 5', op: mu * dim }) + tx(562, cy + 5, dop > 0.5 ? '*μ* = 3,5' : '*μ* = 0', { ff: SANS, size: 17, fill: C.B, ta: 'start', op: mu * dim }));
      o += on(bd, rect(66, cy - hh, 490, 2 * hh, { fill: C.A, fo: 0.14, op: bd * dim }) + ln(66, cy - hh, 556, cy - hh, { stroke: C.A, sw: 1.6, da: '5 4', op: bd * dim }) + ln(66, cy + hh, 556, cy + hh, { stroke: C.A, sw: 1.6, da: '5 4', op: bd * dim }) + tx(562, cy - hh - 8, '± *ε*', { ff: SANS, size: 17, fill: C.A, ta: 'start', op: bd * dim }));
      const el = p(t, 14.2, 15) * dim;
      o += on(el, tx(74, 100, '*ε* = ' + nc(eps, eps === 0.5 || eps === 0.25 ? 2 : 2).replace(/0$/, ''), { size: 24, fill: C.A, ta: 'start', op: el }));

      /* l'imbuto μ ± σ/√n: la deviazione standard di M_n */
      const fn = p(t, 22, 22.8) * (1 - p(t, 40.6, 41.4)) * dim;
      if (fn > 0.004) {
        const fu = p(t, 22, 24.6, E.io), sdn = (n) => Math.sqrt(GSIG2 / n);
        o += path(curve((n) => 3.5 + sdn(n), 1, GN, GX, Yd, 80), { stroke: C.C, sw: 2.4, da: '6 4', op: fn, ...draw(fu) }) + path(curve((n) => 3.5 - sdn(n), 1, GN, GX, Yd, 80), { stroke: C.C, sw: 2.4, da: '6 4', op: fn, ...draw(fu) });
        o += tx(562, cy + hh + 24, '*μ* ± *σ*/√*n*', { ff: SANS, size: 17, fill: C.C, ta: 'start', op: fn * p(t, 24, 24.8) });
      }

      /* i percorsi dei dadi */
      const rev1 = kf(t, [[3, 1], [8, 30], [14, 200]]);
      if (dop > 0.004 && rev1 > 1) {
        for (let j = 0; j < GJ; j++) o += path(gpath(GDICE, j, rev1, Yd), { stroke: C.A, sw: 1.3, so: 0.5, lc: 'round', lj: 'round', op: dop * dim * (1 - 0.35 * m) });
      }
      /* i percorsi con varianze crescenti */
      const rev2 = kf(t, [[42.2, 1], [47.5, 200]]);
      if (gop > 0.004 && rev2 > 1) {
        for (let j = 0; j < GJ; j++) o += path(gpath(GNORM, j, rev2, Ynorm), { stroke: C.A, sw: 1.3, so: 0.5, lc: 'round', lj: 'round', op: gop * dim * (1 - 0.35 * m) });
      }

      /* capitolo 1: il taglio a n fissato e il conteggio */
      const cut = kf(t, [[14.4, 5], [15.8, 5], [16.8, 10], [18.2, 10], [19.2, 25], [20.6, 25], [21.6, 100], [22.4, 100]]);
      const cv = p(t, 14.2, 14.8) * (1 - p(t, 22.2, 22.9));
      if (cv > 0.004) {
        const n = Math.round(cut), k = gin(GDICE, 3.5, 0.5, n);
        o += ln(GX(n), 118, GX(n), base, { stroke: C.hi, sw: 2.4, da: '6 4', op: cv });
        for (let j = 0; j < GJ; j++) {
          const v = GDICE[j][n - 1], ins = Math.abs(v - 3.5) <= 0.5;
          o += circ(GX(n), Yd(v), 4.2, { fill: ins ? C.A : C.B, stroke: C.paper, sw: 1, op: cv });
        }
        o += tx(604, 102, '*n* = ' + n, { size: 24, ta: 'end', op: cv }) + tx(604, 128, 'dentro la fascia: ' + k + ' su 30', { size: 22, fill: C.A, ta: 'end', op: cv });
      }

      /* capitoli 2 e 3: il pannello in basso, tetto e frazione osservata */
      if (pb > 0.004) {
        const lq = p(t, 24.6, 25.4) * pb;
        o += g({ op: pb }, ln(66, GQ(1), 66, GQ(0), { stroke: C.soft, sw: 1.6 }) + [0, 1].map((v) => tx(60, GQ(v) + 6, v, { ff: SANS, size: 17, fill: C.soft, ta: 'end' })).join('') + ln(66, GQ(1), 556, GQ(1), { stroke: C.line, sw: 1.2, da: '3 4' }));
        /* il tetto di Chebyshev (capitolo 2) o la sua assenza (capitolo 3) */
        const bu = p(t, 25.8, 27.8, E.io), bc = (1 - gop) * pb;
        if (bc > 0.004) o += path(curve((n) => GQ(gbound(n, eps)), 1, GN, (n) => GX(n), (y) => y, 100), { stroke: C.A, sw: 3.2, lc: 'round', lj: 'round', op: bc * dim, ...draw(bu) });
        const b3 = p(t, 44, 45.6, E.io) * gop;
        if (b3 > 0.004) o += ln(GX(1), GQ(1), GX(GN), GQ(1), { stroke: C.A, sw: 3.2, lc: 'round', op: dim, ...draw(b3) });
        /* la frazione osservata */
        const tip = kf(t, [[28, 1], [29, 25], [30.4, 25], [31.4, 100], [33, 100], [34, 200]]);
        const mix = clamp((0.5 - eps) / 0.25);
        const og = (n) => lerp(GO5[n - 1], GO25[n - 1], mix);
        if (t >= 27.8 && t < 41.6) o += path(gline(og, tip > 199.5 ? GN : tip), { stroke: C.B, sw: 2.6, lc: 'round', lj: 'round', op: pb * dim });
        if (t >= 41.6) o += path(gline((n) => GG5[n - 1], t < 42.4 ? 0 : kf(t, [[44.5, 1], [49.5, 200]])), { stroke: C.B, sw: 2.6, lc: 'round', lj: 'round', op: gop * dim });
        /* il taglio in n, con i due valori */
        const tc = vis(t, 27.8, 34.4, 0.4, 0.5) * pb * (1 - gop);
        if (tc > 0.004) {
          const n = Math.max(1, Math.round(tip));
          o += ln(GX(n), 118, GX(n), GQ(0), { stroke: C.hi, sw: 2, da: '6 4', op: tc * 0.8 }) + circ(GX(n), GQ(gbound(n, eps)), 5.5, { fill: C.A, stroke: C.paper, sw: 1.4, op: tc }) + circ(GX(n), GQ(og(n)), 5.5, { fill: C.B, stroke: C.paper, sw: 1.4, op: tc });
          const ro = (v) => clamp(1 - Math.abs(tip - v) / (0.12 * v)) * tc;
          [25, 100].forEach((v) => {
            const r = ro(v);
            if (r < 0.004) return;
            const k = Math.round(GO5[v - 1] * GJ);
            o += tx(604, 100, '*n* = ' + v, { size: 24, ta: 'end', op: r }) + tx(604, 124, 'tetto ' + nc(gbound(v, 0.5), 2) + ' · fuori ' + k + ' su 30', { size: 22, fill: C.A, ta: 'end', op: r });
          });
        }
        /* legenda */
        const lg = p(t, 26.6, 27.4) * pb * dim;
        o += on(lg, rect(74, 224, 14, 14, { fill: C.A, fo: 0.85, op: lg }) + tx(94, 237, 'tetto di Chebyshev', { ff: SANS, size: 17, ta: 'start', op: lg }) + rect(266, 224, 14, 14, { fill: C.B, fo: 0.85, op: lg }) + tx(286, 237, 'frazione di serie fuori dalla fascia', { ff: SANS, size: 17, ta: 'start', op: lg }));
        const nt = p(t, 45.6, 46.4) * gop * dim;
        o += on(nt, tx(604, 100, '*X*_i ~ *N*(0, *i*): Var(*M*_n) = (*n* + 1)/(2*n*) ≥ 1/2', { size: 22, fill: C.A, ta: 'end', op: nt }) + tx(604, 124, 'tetto ≥ 1: nessuna garanzia', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: nt }));
      }

      /* chiusura: Khinchin */
      if (card > 0.004) {
        o += rect(96, 112, 448, 172, { rx: 14, fill: C.paper, fo: 0.95 * card, stroke: C.soft, so: card, sw: 1.6 });
        const l1 = p(t, 51.6, 52.4), l2 = p(t, 53.4, 54.2), l3 = p(t, 55.4, 56.2);
        o += tx(320, 154, 'Khinchin', { size: 28, op: card * l1 }) + tx(320, 196, '*X*_1, *X*_2, … iid, con *E*|*X*_1| < ∞', { size: 24, op: card * l1 }) + tx(320, 238, '*M*_n →^P *μ*', { size: 30, fill: C.A, op: card * l2 }) + tx(320, 270, 'anche se la varianza è infinita', { ff: SANS, size: 18, fill: C.soft, op: card * l3 });
      }
      return o;
    },
  });

})();
