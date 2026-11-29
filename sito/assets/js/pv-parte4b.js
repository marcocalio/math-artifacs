/* =========================================================================
   pv-parte4b.js — video della Parte 4 (Teoremi limite), blocco B: sezioni 4.9-4.16
   (quanto è veloce e quante prove servono, che cosa la legge non dice, Monte Carlo,
   l'onda e il picco, i lemmi di Borel–Cantelli).
   Le altre sezioni stanno in pv-parte4.js, pv-parte4c.js e pv-parte4d.js; il ripasso 'parte4'
   è in pv-parte4z.js.
   Si appoggia a pv.js: ogni video è un PV.add(id, {...}).
   Tutti i tempi sono in secondi; le coordinate sono nel riquadro 640 × 360.
   ========================================================================= */
(function () {
  'use strict';
  const { f, lerp, seg, E, p, rnd, C, SANS, T, at, esc, rect, circ, ln, path, g, draw, tx, txc, check, cross, vis, on, heading, wipe, pills, brace, vbrace } = PV.h;
  const OK = 'var(--verde)', NO = 'var(--rosso)';
  const nc = (v, d = 1) => v.toFixed(d).replace('.', ','); // numero con la virgola
  const th = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); // migliaia separate da uno spazio
  const sig2 = (v) => String(parseFloat(v.toPrecision(2))).replace('.', ','); // due cifre significative, con la virgola
  const fd = (t, a, b) => p(t, a, b, E.lin); // dissolvenza lineare da a a b

  /* freccia da (x1,y1) a (x2,y2) che si disegna (u da 0 a 1); la punta compare a fine corsa */
  function arrow(x1, y1, x2, y2, u, col, op = 1, sw = 2.2) {
    const a = Math.atan2(y2 - y1, x2 - x1), h = 8;
    let o = path(`M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`, { stroke: col, sw, op, lc: 'round', ...draw(u) });
    if (u > 0.92) o += path(`M${f(x2)} ${f(y2)}L${f(x2 - h * Math.cos(a - 0.45))} ${f(y2 - h * Math.sin(a - 0.45))}M${f(x2)} ${f(y2)}L${f(x2 - h * Math.cos(a + 0.45))} ${f(y2 - h * Math.sin(a + 0.45))}`, { stroke: col, sw, lc: 'round', op });
    return o;
  }
  /* puntini: un solo path con tanti segmenti di lunghezza zero e punta tonda (pochi elementi anche con migliaia di punti) */
  const dots = (pts, r, col, op = 1) => (pts.length ? path(pts.map(([x, y]) => 'M' + f(x) + ' ' + f(y) + 'h0.01').join(''), { stroke: col, sw: 2 * r, lc: 'round', op }) : '');
  /* moneta con T (testa) o C (croce); sx = schiacciamento orizzontale per farla ruotare */
  const coin = (x, y, head, op = 1, sc = 1, sx = 1, r = 17) => {
    const col = head ? C.A : C.B;
    return g({ tf: `translate(${f(x)} ${f(y)}) scale(${f(sc * sx)} ${f(sc)})`, op }, circ(0, 0, r, { fill: C.paper, stroke: col, sw: 2.2 }) + circ(0, 0, r, { fill: col, fo: 0.18 }) + tx(0, r * 0.41, head ? 'T' : 'C', { size: r * 1.18, fill: col }));
  };

  /* ======================================================================
     4.9 · Quanto è veloce, e quante prove servono
     ====================================================================== */
  const QPZ = [-0.31, 0.92, 0.79, -0.03, 1.17, -2.03, 0.37, -1.35, -0.78, 0.05, -0.46, -1.02, -1.69, 1.05, -1.2, 0.58, 0.3, 2.03, -0.22, -0.57, -0.4, 1.4, -0.68, 1.7, 0.14, -0.13, 0.49, 0.2, 0.68, -0.91]; // 30 ripetizioni: quantili normali mescolati (scarto tipico fedele a σ/√n)
  const QPX = (v) => 320 + (v - 0.5) * 2083; // frequenza → quota orizzontale, da 0,38 a 0,62 (capitolo 1)
  const QPQ = (v) => 320 + (v - 0.5) * 12500; // idem da 0,48 a 0,52 (capitolo 3)
  const QPY = (k) => 190 + 12 * (k % 6); // quota della ripetizione k
  const QP2X = (n) => 60 + 0.0165 * n, QP2Y = (b) => 290 - 600 * b; // capitolo 2: n → quota orizzontale, limite di Chebyshev → quota
  const qpCurve = (c) => { let d = ''; const n0 = Math.max(c / 0.3, 600); for (let i = 0; i <= 80; i++) { const n = n0 * (20000 / n0) ** (i / 80); d += (i ? 'L' : 'M') + f(QP2X(n)) + ' ' + f(QP2Y(c / n)); } return d; }; // σ²/(nε²) = c/n
  const qpCloud = (t, t0, xf, sig, op) => { // le 30 frequenze, che cadono una dopo l'altra sul righello
    const pts = [];
    for (let k = 0; k < 30; k++) { const u = p(t, t0 + 0.08 * k, t0 + 0.08 * k + 0.4, E.out); if (u > 0) pts.push([xf(0.5 + sig * QPZ[k]), QPY(k) - 22 * (1 - u)]); }
    return dots(pts, 6, C.A, op);
  };

  PV.add('quanteprove', {
    sec: '4.9',
    short: 'Quante prove servono',
    title: 'Quanto è veloce, e quante prove servono: n ≥ σ²/(ε²δ)',
    alt: 'Animazione: le frequenze di teste di serie ripetute di n lanci si stringono attorno a 1/2 con scarto tipico 1/(2√n), cioè 0,05 con 100 lanci, 0,025 con 400, 0,005 con 10 000 e 0,0005 con un milione (quattro volte i lanci dimezzano l’errore, cento volte lo dividono per dieci); dalla disuguaglianza di Chebyshev n ≥ σ²/(ε²δ), con ε = 0,02, δ = 0,05 e σ² ≤ 1/4 servono 12 500 pezzi, 4 500 se p ≤ 0,1; in trenta controlli simulati con 12 500 pezzi la frequenza resta molto dentro ±0,02: il numero è prudente.',
    dur: 57,
    poster: 33,
    chap: [[0, 'Quanto cala l’errore'], [19.7, 'Quanti pezzi controllare'], [41.3, 'E nella realtà?']],
    caps: [
      [0, 'Il conto della dimostrazione dice anche la velocità: per una moneta equa lo scarto tipico della frequenza è 1/(2√*n*).'],
      [7.7, 'È 0,05 con 100 lanci. Con il quadruplo dei lanci, l’errore tipico si dimezza.'],
      [12.7, '0,005 con 10 000 lanci, 0,0005 con un milione: una cifra decimale in più costa cento volte i lanci.'],
      [19.7, 'Per una garanzia si impone che il limite di Chebyshev sia al più δ: *n* ≥ σ²/(ε²δ).'],
      [26, 'Pezzi difettosi: errore ε = 0,02 con probabilità 0,95, cioè δ = 0,05. Per una frequenza σ² ≤ 1/4: servono 12 500 pezzi.'],
      [34, 'Se so che il difetto è raro, *p* ≤ 0,1, allora σ² ≤ 0,09 e bastano 4 500 pezzi: sapere qualcosa su *p* aiuta.'],
      [41.3, 'E nella realtà? Con 12 500 pezzi e *p* = 1/2, in 30 controlli simulati la frequenza resta sempre dentro ±0,02.'],
      [48.5, 'Il numero è prudente, perché Chebyshev vale per qualunque legge: lo scarto vero è molto più piccolo.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 19.4, 'Più lanci, meno errore', 'moneta equa: lo scarto tipico della frequenza è 1/(2√*n*)') + heading(t, 20, 41, 'Quanti pezzi controllare', 'garanzia di precisione con Chebyshev') + heading(t, 41.9, 57.4, 'E nella realtà?', 'simulazione: 12 500 pezzi, difetti con *p* = 1/2');

      /* capitolo 1: le frequenze si stringono attorno a 1/2 */
      const c1 = vis(t, 0.2, 19.8, 0.5, 0.5);
      if (c1 > 0.004) {
        const l10 = 2 + 0.602 * E.io(seg(t, 8, 9.6)) + 1.398 * E.io(seg(t, 12.6, 14.4)) + 2 * E.io(seg(t, 16.2, 18)), n = 10 ** l10, sg = 0.5 / Math.sqrt(n), ax = fd(t, 0.6, 1.6) * c1;
        o += ln(70, 270, 570, 270, { stroke: C.soft, sw: 1.8, op: ax });
        [0.4, 0.45, 0.5, 0.55, 0.6].forEach((v) => (o += ln(QPX(v), 270, QPX(v), 276, { stroke: C.soft, sw: 1.6, op: ax }) + tx(QPX(v), 296, nc(v, 2), { ff: SANS, size: 17, fill: C.soft, op: ax })));
        o += ln(320, 158, 320, 270, { stroke: C.B, sw: 2, da: '6 4', op: ax }) + tx(594, 296, '*f*', { size: 20, fill: C.soft, ta: 'start', op: ax });
        const nl = fd(t, 1.6, 2.4) * c1;
        o += tx(70, 110, '*n* = ' + th(n), { size: 30, ta: 'start', op: nl }) + tx(70, 134, 'ogni punto: la frequenza di una serie di *n* lanci', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: nl });
        o += qpCloud(t, 3, QPX, sg, c1);
        const bk = fd(t, 5.6, 6.4) * c1, xl = QPX(0.5 - sg), xr = QPX(0.5 + sg);
        o += on(bk, ln(xl, 160, xr, 160, { stroke: C.ink, sw: 2, op: bk }) + ln(xl, 154, xl, 166, { stroke: C.ink, sw: 2, op: bk }) + ln(xr, 154, xr, 166, { stroke: C.ink, sw: 2, op: bk }) + tx(xl - 10, 166, 'scarto tipico', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: bk }) + tx(xr + 10, 168, '±' + sig2(sg), { size: 24, ta: 'start', op: bk }));
        const r1 = fd(t, 10.4, 11.2) * c1, r2 = fd(t, 18.4, 19.2) * c1;
        o += pills(340, [{ s: 'lanci ×4  →  errore ÷2', col: C.B, op: r1 }, { s: 'lanci ×100  →  errore ÷10', col: C.B, op: r2 }]);
      }

      /* capitolo 2: il limite di Chebyshev σ²/(nε²) scende con n; si cerca dove passa sotto δ */
      const c2 = vis(t, 20, 41.2, 0.6, 0.6);
      if (c2 > 0.004) {
        const ax = fd(t, 20.4, 21.2) * c2, hi = t >= 34;
        o += ln(60, 290, 404, 290, { stroke: C.soft, sw: 1.8, op: ax }) + ln(60, 290, 60, 104, { stroke: C.soft, sw: 1.8, op: ax });
        [5000, 10000, 15000, 20000].forEach((n) => (o += ln(QP2X(n), 290, QP2X(n), 296, { stroke: C.soft, sw: 1.6, op: ax }) + tx(QP2X(n), 314, th(n), { ff: SANS, size: 17, fill: C.soft, op: ax })));
        [0.1, 0.2, 0.3].forEach((b) => (o += ln(56, QP2Y(b), 60, QP2Y(b), { stroke: C.soft, sw: 1.6, op: ax }) + tx(52, QP2Y(b) + 6, nc(b, 1), { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: ax })));
        o += tx(412, 296, '*n*', { size: 20, fill: C.soft, ta: 'start', op: ax });
        /* le due curve σ²/(nε²): la prima con σ² = 1/4, la seconda con σ² = 0,09 */
        const cA = (1 / 4) / 0.0004, cB = 0.09 / 0.0004, dim = hi ? 0.45 : 1;
        o += path(qpCurve(cA), { stroke: C.A, sw: 3, lc: 'round', op: c2 * dim, ...draw(p(t, 21.2, 23.6, E.io)) });
        if (hi) o += path(qpCurve(cB), { stroke: C.A, sw: 3, lc: 'round', op: c2, ...draw(p(t, 34.4, 36.4, E.io)) });
        const lb1 = fd(t, 23, 23.8) * c2;
        o += on(lb1, tx(QP2X(3200) + 6, QP2Y(0.2) - 8, 'limite di Chebyshev', { size: 20, fill: C.A, ta: 'start', op: lb1 * dim }) + tx(QP2X(3200) + 6, QP2Y(0.2) + 16, 'σ²/(*n*ε²)', { size: 22, fill: C.A, ta: 'start', op: lb1 * dim }));
        /* la soglia δ e il punto in cui la curva la raggiunge */
        const dl = fd(t, 22.8, 23.6) * c2, dx = p(t, 24, 25.4, E.io);
        o += on(dl, ln(60, QP2Y(0.05), 404, QP2Y(0.05), { stroke: C.C, sw: 2.2, da: '6 4', op: dl }) + tx(66, QP2Y(0.05) - 8, 'δ', { size: 22, fill: C.C, ta: 'start', op: dl }));
        const mk = (n, t0, col, op) => { const a = fd(t, t0, t0 + 0.8) * op; return on(a, rect(QP2X(n), QP2Y(0.05), 400 - QP2X(n) + 4, 290 - QP2Y(0.05), { fill: OK, fo: 0.16 * a }) + ln(QP2X(n), QP2Y(0.05), QP2X(n), 290, { stroke: C.ink, sw: 1.8, da: '4 3', op: a }) + circ(QP2X(n), QP2Y(0.05), 7, { fill: C.paper, stroke: C.ink, sw: 2.4, op: a }) + tx(QP2X(n), 340, th(n), { size: 24, op: a })); };
        o += mk(12500, 24.8, C.A, c2 * (hi ? 0.45 : 1));
        if (hi) o += mk(4500, 36.4, C.A, c2);
        const ga = fd(t, 25.2, 26) * (1 - fd(t, 33.6, 34)) * c2;
        o += on(ga, tx((QP2X(12500) + 404) / 2, 282, 'limite ≤ δ', { ff: SANS, size: 17, fill: C.ink, op: ga }));
        /* a destra: la formula, i tre numeri e il risultato */
        const fl = fd(t, 24.4, 25.4) * c2;
        o += on(fl, txc(530, 118, [['*n* ≥ ', C.ink], ['σ²', C.A], [' / (', C.ink], ['ε²', C.B], [' ', C.ink], ['δ', C.C], [')', C.ink]], { size: 28, op: fl }));
        const tl = (y, s, col, t0) => { const a = fd(t, t0, t0 + 0.8) * c2; return on(a, rect(435, y - 17, 190, 34, { rx: 17, fill: C.paper, stroke: col, sw: 2.2, op: a }) + tx(530, y + 7, s, { size: 22, op: a })); };
        o += tl(158, 'ε = 0,02', C.B, 26.2) + tl(200, 'δ = 0,05', C.C, 27.6) + tl(242, hi ? 'σ² ≤ 0,09' : 'σ² ≤ 1/4', C.A, 29);
        const rs = fd(t, 31, 32) * c2;
        o += on(rs, tx(530, 328, '*n* ≥ ' + (hi ? '4 500' : '12 500'), { size: 34, op: rs }));
        const sub = fd(t, 30, 31) * c2;
        o += on(sub, tx(530, 284, hi ? 'difetto raro: *p* ≤ 0,1' : 'qualunque *p*: σ² ≤ 1/4', { ff: SANS, size: 17, fill: C.soft, op: sub }));
      }

      /* capitolo 3: trenta controlli simulati con 12 500 pezzi (p = 1/2) */
      const c3 = vis(t, 41.9, 57.4, 0.6, 0.01);
      if (c3 > 0.004) {
        const sg = 0.5 / Math.sqrt(12500), ax = fd(t, 42.2, 43.2) * c3;
        o += rect(QPQ(0.48), 150, 500, 120, { fill: C.hi, fo: 0.14 * ax, stroke: C.B, sw: 2.2, so: ax });
        o += ln(70, 270, 570, 270, { stroke: C.soft, sw: 1.8, op: ax }) + ln(320, 150, 320, 270, { stroke: C.B, sw: 2, da: '6 4', op: ax });
        [[0.48, '0,48'], [0.5, '0,50'], [0.52, '0,52']].forEach(([v, s]) => (o += tx(QPQ(v), 296, s, { ff: SANS, size: 17, fill: C.soft, op: ax })));
        o += tx(QPQ(0.48), 144, '−ε', { size: 22, fill: C.B, op: ax }) + tx(QPQ(0.52), 144, '+ε', { size: 22, fill: C.B, op: ax });
        o += qpCloud(t, 43.4, QPQ, sg, c3);
        const bs = fd(t, 47.2, 48) * c3, be = fd(t, 49.6, 50.4) * c3;
        o += on(bs, ln(QPQ(0.5 - sg), 170, QPQ(0.5 + sg), 170, { stroke: C.A, sw: 3, op: bs }) + ln(QPQ(0.5 - sg), 164, QPQ(0.5 - sg), 176, { stroke: C.A, sw: 2.4, op: bs }) + ln(QPQ(0.5 + sg), 164, QPQ(0.5 + sg), 176, { stroke: C.A, sw: 2.4, op: bs }) + tx(QPQ(0.5 + sg) + 12, 177, 'scarto tipico 0,0045', { size: 20, fill: C.A, ta: 'start', op: bs }));
        o += on(be, arrow(320, 124, QPQ(0.52) - 3, 124, p(t, 49.6, 50.6, E.io), C.B, be, 2.6) + tx(444, 108, 'ε = 0,02: l’errore garantito', { size: 20, fill: C.B, op: be }));
        const pl = fd(t, 52, 52.8) * c3;
        o += on(pl, pills(340, [{ s: 'fuori da ±ε: 0 su 30; la garanzia ne ammetteva fino al 5%', icon: 'ok', col: OK, op: pl, u: p(t, 52.2, 53, E.lin) }]));
      }
      return o;
    },
  });

  /* ======================================================================
     4.10 · Che cosa la legge non dice: la frequenza si diluisce, il conteggio non rientra
     ====================================================================== */
  const NDB = 1293 * 20011; // seme della storia simulata: 60 teste nei primi 100 lanci
  const NDS = (() => { const s = [0]; let c = 0; for (let i = 1; i <= 10000; i++) { c += rnd(NDB + i) < 0.5 ? 1 : 0; s.push(c); } return s; })(); // teste fra i primi n lanci
  const NDK = 120;
  const NDN = Array.from({ length: NDK + 1 }, (_, k) => Math.round(100 * 100 ** (k / NDK))); // n da 100 a 10 000, in scala logaritmica
  const NX = (n) => 78 + 235 * Math.log10(n / 100); // n → quota orizzontale
  const NY1 = 158, NS1 = 1; // pannello del conteggio: asse D = 0 e pixel per testa
  const NY2 = 316, NS2 = 467, NF = (v) => NY2 - (v - 0.44) * NS2; // pannello della frequenza
  const ndPath = (fn) => NDN.map((n, k) => (k ? 'L' : 'M') + f(NX(n)) + ' ' + f(fn(n))).join('');
  const ndBand = (fu, fl) => ndPath(fu) + NDN.slice().reverse().map((n) => 'L' + f(NX(n)) + ' ' + f(fl(n))).join('') + 'Z';
  const NDD = (n) => NDS[n] - n / 2; // teste in più di n/2
  const ND_PD = ndPath((n) => NY1 - NDD(n) * NS1);
  const ND_PF = ndPath((n) => NF(NDS[n] / n));
  const ND_ED = [ndPath((n) => NY1 - (Math.sqrt(n) / 2) * NS1), ndPath((n) => NY1 + (Math.sqrt(n) / 2) * NS1), ndBand((n) => NY1 - (Math.sqrt(n) / 2) * NS1, (n) => NY1 + (Math.sqrt(n) / 2) * NS1)];
  const ND_EF = [ndPath((n) => NF(0.5 + 0.5 / Math.sqrt(n))), ndPath((n) => NF(0.5 - 0.5 / Math.sqrt(n))), ndBand((n) => NF(0.5 + 0.5 / Math.sqrt(n)), (n) => NF(0.5 - 0.5 / Math.sqrt(n)))];
  const NDX = (i) => 120 + 40 * i; // posto della i-esima moneta della riga
  const NDX0 = 60, NDW = 340, NDBL = 310, NDH = 190; // capitolo 2: colonne di composizione (altezza 190 = 100% dei lanci)

  PV.add('nondice', {
    sec: '4.10',
    short: 'Che cosa la legge non dice',
    title: 'Che cosa la legge dei grandi numeri non dice: la frequenza si diluisce, il conteggio non rientra',
    alt: 'Animazione: dopo dieci teste di fila la moneta non ha memoria, il lancio successivo è testa con probabilità 1/2; con 60 teste nei primi 100 lanci la frequenza scende a 0,51 e poi a 0,501 perché i lanci vecchi si diluiscono fra lanci nuovi, mentre le 10 teste in più restano; in una storia simulata il conteggio delle teste in più oscilla con ampiezza che cresce come √n/2, la frequenza si stringe attorno a 1/2; se si ripete sempre lo stesso lancio la media non si avvicina a 1/2.',
    dur: 58,
    poster: 47,
    chap: [[0, 'La moneta non ha memoria'], [12.5, 'La frequenza si diluisce'], [34.5, 'Frequenza e conteggio'], [48.7, 'Serve l’indipendenza']],
    caps: [
      [0, 'Dieci teste di fila. «Ora tocca a croce: la frequenza deve tornare a 1/2.» No: la moneta non ha memoria.'],
      [7, 'Il lancio successivo è testa con probabilità 1/2, qualunque cosa sia uscita prima.'],
      [12.5, 'Perché allora la frequenza torna verso 1/2? Per diluizione. Primi 100 lanci: 60 teste, cioè 10 più delle 50 attese.'],
      [20, 'I lanci nuovi sono imparziali: in media metà teste. Dopo 1 000 lanci: 60 + 450 = 510 teste, frequenza 0,51.'],
      [27, 'Dopo 10 000 lanci: 5 010 teste. Le 10 teste in più ci sono ancora, nessuno le ha restituite, ma la frequenza è 0,501.'],
      [34.5, 'Per questo la legge riguarda la frequenza, non il conteggio: le teste in più di *n*/2 hanno scarto tipico √*n*/2.'],
      [41.5, 'Sono 5 dopo 100 lanci, 50 dopo 10 000, 500 dopo un milione: crescono. A calare è lo scarto della frequenza, 1/(2√*n*).'],
      [48.7, 'La legge non vale senza indipendenza: se si ripete sempre lo stesso lancio, *M*_n = *X* per ogni *n* e non si avvicina a 1/2.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 12.1, 'La moneta non ha memoria', 'dopo 10 teste di fila, che cosa ci aspetta?') + heading(t, 12.8, 34.1, 'La frequenza si diluisce', 'primi 100 lanci: 60 teste, 10 in più delle 50 attese') + heading(t, 34.8, 48.4, 'Frequenza e conteggio', 'una storia simulata; la fascia gialla è lo scarto tipico') + heading(t, 49.1, 58.4, 'Senza indipendenza non vale', '*X*_1 = *X*_2 = … = *X*: sempre lo stesso lancio');

      /* capitolo 1: dieci teste di fila, il lancio successivo */
      const c1 = vis(t, 0.2, 12.6, 0.3, 0.5);
      if (c1 > 0.004) {
        for (let i = 0; i < 10; i++) {
          const t0 = 0.7 + 0.38 * i, u = p(t, t0, t0 + 0.5, E.back);
          if (u > 0) o += coin(NDX(i), 124 - 30 * (1 - u), 1, c1 * fd(t, t0, t0 + 0.2));
        }
        const fq = fd(t, 4.3, 5.1) * c1;
        o += on(fq, tx(320, 170, 'frequenza di teste: 10 su 10 = 1', { ff: SANS, size: 17, fill: C.soft, op: fq }));
        const qa = fd(t, 4.6, 5.4) * (1 - fd(t, 7.4, 8)) * c1;
        o += on(qa, tx(320, 204, '«ora tocca a croce!»', { size: 26, fill: C.B, op: qa * (1 - 0.5 * fd(t, 6.2, 6.8)) }));
        const st = p(t, 6.2, 7, E.io);
        o += on(st, path('M196 197L444 197', { stroke: NO, sw: 3.4, lc: 'round', op: c1 * (1 - fd(t, 7.4, 8)), ...draw(st) }));
        const nm = fd(t, 7.8, 8.6) * c1;
        o += on(nm, tx(320, 204, 'la moneta non ha memoria', { size: 26, op: nm }));
        /* l'undicesimo lancio: una moneta che gira e torna testa */
        const fu = p(t, 8.6, 10.4, E.lin), ph = 4 * Math.PI * fu, sx = Math.max(0.06, Math.abs(Math.cos(ph)));
        if (t > 8.5) o += coin(320, 256 - 26 * 4 * fu * (1 - fu), fu >= 1 || Math.cos(ph) >= 0, c1 * fd(t, 8.5, 9), 1.3, sx);
        const pp = fd(t, 10.4, 11.2) * c1;
        o += on(pp, pills(318, [{ s: 'P(T) = 1/2', col: C.A, op: pp }, { s: 'P(C) = 1/2', col: C.B, op: pp }]));
      }

      /* capitolo 2: una colonna per i primi 100 lanci e una per i lanci nuovi */
      const c2 = vis(t, 12.8, 34.4, 0.6, 0.6);
      if (c2 > 0.004) {
        const lg = 2 + E.io(seg(t, 20, 23.6)) + E.io(seg(t, 27, 30.6)), n = 10 ** lg, mean = 0.5 + 10 / n;
        const wo = (NDW * 100) / n, wn = NDW - wo, hb = (s) => NDH * s, x1 = NDX0 + wo, bu = fd(t, 13.2, 14.4), gb = fd(t, 16, 17);
        o += g({ op: c2 * bu },
          rect(NDX0, NDBL - NDH, wo, NDH, { fill: C.B, fo: 0.22 }) + rect(NDX0, NDBL - hb(0.6), wo, hb(0.6), { fill: C.A, fo: 0.5 }) +
          rect(NDX0, NDBL - hb(0.6), wo, hb(0.1), { fill: C.hi, fo: 0.6 * gb }) +
          (wn > 0.3 ? rect(x1, NDBL - NDH, wn, NDH, { fill: C.B, fo: 0.22 }) + rect(x1, NDBL - hb(0.5), wn, hb(0.5), { fill: C.A, fo: 0.5 }) + ln(x1, NDBL - NDH, x1, NDBL, { stroke: C.ink, sw: 1.4 }) : '') +
          rect(NDX0, NDBL - NDH, NDW, NDH, { stroke: C.soft, sw: 1.6 }) +
          ln(NDX0, NDBL - hb(0.5), NDX0 + NDW, NDBL - hb(0.5), { stroke: C.soft, sw: 1.4 }) + tx(NDX0 - 8, NDBL - hb(0.5) + 6, '1/2', { ff: SANS, size: 17, fill: C.soft, ta: 'end' }) +
          ln(NDX0, NDBL - hb(mean), NDX0 + NDW, NDBL - hb(mean), { stroke: C.ink, sw: 2.6, da: '7 5' }) + tx(NDX0 + NDW + 8, NDBL - hb(mean) + 6, 'totale', { ff: SANS, size: 17, ta: 'start' }) +
          tx(NDX0, NDBL - NDH - 8, 'primi 100 lanci', { ff: SANS, size: 17, fill: C.soft, ta: 'start' }) + on(wn - 60, tx(NDX0 + NDW, NDBL - NDH - 8, 'lanci nuovi', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: Math.min(1, (wn - 60) / 80) })) +
          on(wo - 150, tx(NDX0 + wo / 2, NDBL - hb(0.3) + 7, '60 teste', { size: 24, op: Math.min(1, (wo - 150) / 80) }) + tx(NDX0 + wo / 2, NDBL - hb(0.8) + 7, '40 croci', { size: 24, op: Math.min(1, (wo - 150) / 80) })) +
          on(gb * (wo - 150), tx(NDX0 + wo / 2, NDBL - hb(0.55) + 6, '10 in più', { ff: SANS, size: 17, op: gb * Math.min(1, (wo - 150) / 80) })));
        const blk = (y, lab, val, a) => on(a, tx(470, y, lab, { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: a * c2 }) + tx(470, y + 26, val, { size: 26, ta: 'start', op: a * c2 }));
        o += blk(104, 'lanci', '*n* = ' + th(n), bu) + blk(154, 'teste attese', th(n / 2 + 10), fd(t, 14, 15)) + blk(204, 'frequenza di teste', nc(mean, 3), fd(t, 14.8, 15.8)) + blk(254, 'teste in più di *n*/2', '+10', fd(t, 15.6, 16.6)) + blk(304, 'scarto da 1/2', sig2(100 * (mean - 0.5)) + '%', fd(t, 17.6, 18.6));
      }

      /* capitolo 3: la stessa storia, il conteggio e la frequenza */
      const c3 = vis(t, 34.8, 48.4, 0.6, 0.6);
      if (c3 > 0.004) {
        const ncur = 100 * 100 ** p(t, 36.4, 46.6, E.io), ux = NX(ncur), ax = fd(t, 35.2, 36.2) * c3, w = ux - 70;
        o += ln(70, NY1, 566, NY1, { stroke: C.soft, sw: 1.6, op: ax }) + ln(70, NF(0.5), 566, NF(0.5), { stroke: C.soft, sw: 1.6, da: '5 4', op: ax }) + ln(70, NY2, 566, NY2, { stroke: C.soft, sw: 1.6, op: ax });
        o += tx(76, 100, 'teste in più di *n*/2', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: ax }) + tx(76, 226, 'frequenza di teste', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: ax });
        for (const n of [100, 1000, 10000]) o += ln(NX(n), NY2, NX(n), NY2 + 6, { stroke: C.soft, sw: 1.6, op: ax }) + tx(NX(n), NY2 + 25, th(n), { ff: SANS, size: 17, fill: C.soft, op: ax });
        o += tx(596, NY2 + 25, '*n*', { size: 20, fill: C.soft, ta: 'start', op: ax });
        o += wipe('cp-nondice-a-' + Math.round(t * 100), 70, 90, w, 130, 1, path(ND_ED[2], { fill: C.hi, fo: 0.3 * c3, stroke: 'none' }) + path(ND_ED[0], { stroke: C.hi, sw: 2, op: c3 }) + path(ND_ED[1], { stroke: C.hi, sw: 2, op: c3 }) + path(ND_PD, { stroke: C.A, sw: 2.8, lj: 'round', op: c3 }));
        o += wipe('cp-nondice-b-' + Math.round(t * 100), 70, 228, w, 96, 1, path(ND_EF[2], { fill: C.hi, fo: 0.3 * c3, stroke: 'none' }) + path(ND_EF[0], { stroke: C.hi, sw: 2, op: c3 }) + path(ND_EF[1], { stroke: C.hi, sw: 2, op: c3 }) + path(ND_PF, { stroke: C.A, sw: 2.8, lj: 'round', op: c3 }));
        const nk = Math.min(10000, Math.max(100, Math.round(ncur)));
        o += circ(ux, NY1 - NDD(nk) * NS1, 5.5, { fill: C.A, stroke: C.paper, sw: 1.6, op: ax }) + circ(ux, NF(NDS[nk] / nk), 5.5, { fill: C.A, stroke: C.paper, sw: 1.6, op: ax });
        const e0 = fd(t, 36.8, 37.6) * c3, e1 = fd(t, 45.6, 46.6) * c3;
        o += on(e0, tx(66, NY1 + 6, '±5', { size: 20, ta: 'end', op: e0 }) + tx(66, NF(0.5) + 6, '±0,05', { size: 20, ta: 'end', op: e0 }));
        o += on(e1, vbrace(554, NY1 - 50 * NS1, NY1 + 50 * NS1, C.ink, e1) + tx(566, NY1 + 6, '±50', { size: 20, ta: 'start', op: e1 }) + vbrace(554, NF(0.505), NF(0.495), C.ink, e1) + tx(566, NF(0.5) - 2, '±0,005', { size: 20, ta: 'start', op: e1 }));
      }

      /* capitolo 4: senza indipendenza la media non si avvicina a 1/2 */
      const c4 = vis(t, 49.1, 58.4, 0.6, 0.01);
      if (c4 > 0.004) {
        for (let i = 0; i < 12; i++) {
          const t0 = 49.7 + 0.2 * i, u = p(t, t0, t0 + 0.45, E.back);
          if (u > 0) o += coin(150 + 34 * i, 118 - 18 * (1 - u), 1, c4 * fd(t, t0, t0 + 0.2), 0.86);
        }
        o += tx(70, 124, 'tutte', { ff: SANS, size: 17, fill: C.soft, ta: 'middle', op: c4 * fd(t, 50, 50.8) }) + tx(70, 144, 'uguali', { ff: SANS, size: 17, fill: C.soft, ta: 'middle', op: c4 * fd(t, 50, 50.8) });
        const YA = 204, YB = 296, ax4 = fd(t, 52, 52.8) * c4, YH = (YA + YB) / 2;
        o += ln(120, YB, 566, YB, { stroke: C.soft, sw: 1.6, op: ax4 }) + ln(120, YA, 120, YB, { stroke: C.soft, sw: 1.6, op: ax4 }) + ln(120, YH, 566, YH, { stroke: C.soft, sw: 1.4, da: '5 4', op: ax4 });
        o += tx(112, YA + 6, '1', { size: 20, ta: 'end', op: ax4 }) + tx(112, YH + 6, '1/2', { size: 20, ta: 'end', op: ax4 }) + tx(112, YB + 6, '0', { size: 20, ta: 'end', op: ax4 }) + tx(566, YB + 25, '*n*', { size: 20, fill: C.soft, ta: 'start', op: ax4 });
        o += path(`M120 ${YA}L566 ${YA}`, { stroke: C.A, sw: 3.4, lc: 'round', op: c4, ...draw(p(t, 53, 55.2, E.io)) });
        const l1 = fd(t, 55, 55.8) * c4;
        o += on(l1, tx(343, YA - 10, '*M*_n = *X* = 1 per ogni *n*', { size: 22, fill: C.A, op: l1 }));
        const l0 = fd(t, 55.8, 56.6) * c4;
        o += on(l0, path(`M120 ${YB}L566 ${YB}`, { stroke: C.B, sw: 3.4, lc: 'round', da: '9 6', op: l0 }) + tx(343, YB - 10, 'oppure *M*_n = *X* = 0', { size: 22, fill: C.B, op: l0 }));
        o += on(l0, cross(566, YH, 22, p(t, 56.2, 57, E.lin), { op: l0 }));
      }
      return o;
    },
  });

  /* ======================================================================
     4.11 · Monte Carlo: stimare π con punti a caso nel quadrato
     ====================================================================== */
  const MCB = 372193; // seme della simulazione
  const MCG = 150; // punti della griglia logaritmica di n, da 10 a 10^6
  const MONO = 'ui-monospace, Menlo, Consolas, monospace';
  let MCD = null;
  function mcData() { // la simulazione vera, calcolata alla prima richiesta: un milione di punti, contati alle quote della griglia
    if (MCD) return MCD;
    const pn = Array.from({ length: MCG + 1 }, (_, i) => Math.round(10 ** (1 + (5 * i) / MCG))), pc = [], inn = [0], xs = [0], ys = [0];
    let c = 0, k = 0;
    for (let i = 1; i <= 1000000; i++) {
      const x = rnd(MCB + 2 * i), y = rnd(MCB + 2 * i + 1);
      if (x * x + y * y <= 1) c++;
      if (i <= 3000) { xs.push(x); ys.push(y); inn.push(c); }
      while (k <= MCG && pn[k] === i) { pc.push(c); k++; }
    }
    MCD = { pn, pc, inn, xs, ys };
    return MCD;
  }
  const rawtx = (x, y, s, a = {}) => { const { size = 18, fill = C.ink, ta = 'start', ff = MONO, ...r } = a; return `<text${at({ x, y, fill, ta, ff, fs: size, ...r })}>${esc(s)}</text>`; }; // testo senza mini-markup (per il codice)
  const MQX = 54, MQY = 106, MQS = 200; // il quadrato: angolo in alto a sinistra e lato
  const mqx = (x) => MQX + x * MQS, mqy = (y) => MQY + (1 - y) * MQS;
  const MCT0 = 3, MCDT = 0.75; // il primo punto arriva a 3 s, poi uno ogni 0,75 s
  function mcN(t) { // punti disegnati nel quadrato
    if (t < MCT0) return 0;
    if (t < 9) return Math.min(8, 1 + Math.floor((t - MCT0) / MCDT));
    if (t < 16) return Math.round(8 * (3000 / 8) ** p(t, 9, 16, E.io));
    return 3000;
  }
  function mcSquare(t, n, op) {
    const D = mcData(), m = Math.min(n, 2000), pin = [], pout = [];
    for (let i = 1; i <= m; i++) (D.xs[i] * D.xs[i] + D.ys[i] * D.ys[i] <= 1 ? pin : pout).push([mqx(D.xs[i]), mqy(D.ys[i])]);
    const r = Math.max(1.5, 4.6 - 0.75 * Math.log2(Math.max(1, n) / 4)), dsk = fd(t, 1.2, 2.4);
    let o = rect(MQX, MQY, MQS, MQS, { stroke: C.soft, sw: 1.8, op });
    o += path(`M${MQX} ${MQY + MQS}L${MQX + MQS} ${MQY + MQS}A${MQS} ${MQS} 0 0 0 ${MQX} ${MQY}Z`, { fill: C.A, fo: 0.09 * dsk * op });
    o += path(`M${MQX + MQS} ${MQY + MQS}A${MQS} ${MQS} 0 0 0 ${MQX} ${MQY}`, { stroke: C.A, sw: 2.6, op, ...draw(p(t, 1.2, 3, E.io)) });
    o += dots(pout, r, C.B, op) + dots(pin, r, C.A, op);
    if (n >= 1 && n <= 8) {
      const ta = MCT0 + MCDT * (n - 1), ring = 1 - fd(t, ta + 0.3, ta + 0.75);
      o += on(ring, circ(mqx(D.xs[n]), mqy(D.ys[n]), r + 4.5, { stroke: C.hi, sw: 2.6, op: ring * op }));
    }
    const lab = { ff: SANS, size: 17, fill: C.soft, op };
    return o + tx(MQX, MQY + MQS + 22, '0', lab) + tx(MQX + MQS, MQY + MQS + 22, '1', lab) + tx(MQX + MQS / 2, MQY + MQS + 24, '*U*', { size: 20, fill: C.soft, op }) + tx(MQX - 9, MQY + MQS + 6, '0', { ...lab, ta: 'end' }) + tx(MQX - 9, MQY + 6, '1', { ...lab, ta: 'end' }) + tx(MQX - 26, MQY + MQS / 2 + 6, '*V*', { size: 20, fill: C.soft, op });
  }
  const MCC = ['x = random.random()', 'y = random.random()', 'if x * x + y * y <= 1:', 'dentro += 1']; // il programma del testo
  const MLX = (n) => 330 + 54 * (Math.log10(n) - 1); // n → quota orizzontale (da 10 a 10^6)
  const MEY = (v) => 300 - ((Math.min(3.72, Math.max(2.58, v)) - 2.6) / 1.1) * 176; // stima → quota
  const MI3 = ((Math.log10(3000) - 1) / 5) * MCG; // indice della griglia che corrisponde a n = 3 000
  const mcIdx = (t) => (t < 22.2 ? MI3 * p(t, 20.6, 22.2, E.io) : MI3 + (MCG - MI3) * p(t, 22.2, 31.5, E.lin));
  function mcEst(idx) { // poligonale della stima 4·f_n fino all'indice idx (con l'ultimo tratto interpolato)
    const D = mcData(), k = Math.min(MCG, Math.floor(idx)), e = (i) => (4 * D.pc[i]) / D.pn[i];
    let d = '';
    for (let i = 0; i <= k; i++) d += (i ? 'L' : 'M') + f(MLX(D.pn[i])) + ' ' + f(MEY(e(i)));
    let hx = MLX(D.pn[k]), hy = MEY(e(k));
    if (k < MCG && idx > k) {
      hx = lerp(MLX(D.pn[k]), MLX(D.pn[k + 1]), idx - k);
      hy = lerp(MEY(e(k)), MEY(e(k + 1)), idx - k);
      d += 'L' + f(hx) + ' ' + f(hy);
    }
    return [d, hx, hy];
  }
  const MCF = (() => { // la fascia π ± 1,64/√n
    const up = [], lo = [];
    for (let i = 0; i <= 80; i++) {
      const n = 10 ** (1 + (5 * i) / 80), e = 1.64 / Math.sqrt(n);
      up.push((i ? 'L' : 'M') + f(MLX(n)) + ' ' + f(MEY(Math.PI + e)));
      lo.push('L' + f(MLX(n)) + ' ' + f(MEY(Math.PI - e)));
    }
    return up.join('') + lo.reverse().join('') + 'Z';
  })();
  const M3X = (n) => 100 + 92 * (Math.log10(n) - 1), M3Y = (e) => 112 - 46 * Math.log10(e); // piano log-log del capitolo 3
  const M3S = (n) => 1.64 / Math.sqrt(n);

  PV.add('montecarlo', {
    sec: '4.11',
    short: 'Monte Carlo: simulare per stimare',
    title: 'Monte Carlo: stimare π con punti a caso nel quadrato',
    alt: 'Animazione: punti a caso nel quadrato [0, 1] × [0, 1] cadono dentro il quarto di cerchio con probabilità π/4; 4 volte la frazione dei punti dentro è la stima di π, che oscilla e si assesta attorno a 3,14 dentro una fascia π ± 1,64/√n che si stringe; ogni cifra decimale in più costa cento volte i punti, e Chebyshev garantisce un errore sotto 0,01 con probabilità 0,95 da circa 540 000 punti.',
    dur: 59,
    poster: 31.8,
    chap: [[0, 'Punti a caso nel quadrato'], [19.5, 'La stima converge'], [37.5, 'Quanto è precisa']],
    caps: [
      [0, 'Scelgo punti a caso nel quadrato [0, 1] × [0, 1]: la probabilità di una regione è la sua area.'],
      [6.2, 'Dentro il quarto di cerchio *U*² + *V*² ≤ 1 ogni punto cade con probabilità π/4.'],
      [11.5, 'Ripeto molte volte: la frazione dentro tende a π/4 (teorema di Bernoulli), quindi 4 volte la frazione tende a π.'],
      [19.5, 'Ecco la stima 4 × (punti dentro)/*n* al crescere di *n*: all’inizio oscilla, poi si assesta intorno a π.'],
      [26.2, 'Ha media π e scarto tipico 1,64/√*n*: è la fascia gialla, che si stringe attorno a π.'],
      [32.2, 'Con un milione di punti la stima è 3,1423, contro π = 3,1416.'],
      [37.5, 'Quanto è precisa? Lo scarto tipico 1,64/√*n* vale 0,16 con 100 punti, circa 0,016 con 10 000 e circa 0,0016 con un milione.'],
      [45.3, 'Ogni cifra decimale in più costa cento volte i punti: l’errore cala come 1/√*n*.'],
      [50.6, 'Chebyshev garantisce |4*f*_n − π| < 0,01 con probabilità almeno 0,95 da circa 540 000 punti in su.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 19.2, 'Punti a caso nel quadrato', 'una frazione dei punti cade nel quarto di cerchio') + heading(t, 19.9, 37.1, 'La stima converge', 'stima di π = 4 × (punti dentro) / *n*') + heading(t, 37.8, 59.4, 'Quanto è precisa', 'scarto tipico = 1,64/√*n*');
      const D = mcData(), n1 = mcN(t);
      o += mcSquare(t, n1, vis(t, 0.2, 37.4, 0.4, 0.6));

      /* capitolo 1: il programma, i punti e il conteggio */
      const c1 = vis(t, 0.8, 19.2, 0.5, 0.6);
      if (c1 > 0.004) {
        const cin = D.inn[n1], lg = fd(t, 2.6, 3.4) * c1;
        o += on(lg, circ(306, 108, 5, { fill: C.A, op: lg }) + tx(318, 114, 'dentro il quarto di cerchio', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: lg }) + circ(306, 132, 5, { fill: C.B, op: lg }) + tx(318, 138, 'fuori', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: lg }));
        const ar = fd(t, 6.4, 7.2) * (1 - fd(t, 9.4, 10.4)) * c1;
        o += on(ar, tx(MQX + 82, MQY + 150, 'area π/4', { size: 24, fill: C.A, op: ar }));
        const pg = fd(t, 2, 3) * c1 * (1 - 0.5 * fd(t, 9, 11));
        o += tx(300, 164, 'Python', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: pg });
        let hl = -1;
        if (n1 >= 1 && n1 <= 8) {
          const tau = (t - (MCT0 + MCDT * (n1 - 1))) / MCDT, ins = D.xs[n1] * D.xs[n1] + D.ys[n1] * D.ys[n1] <= 1;
          hl = tau < 0.25 ? 0 : tau < 0.5 ? 2 : ins ? 3 : -1;
          if (hl === 0) o += rect(292, 184 - 19, 330, 55, { rx: 4, fill: C.hi, fo: 0.35 * pg });
        }
        if (hl > 0) o += rect(292, 184 + 28 * hl - 19, 330, 27, { rx: 4, fill: C.hi, fo: 0.35 * pg });
        MCC.forEach((s, j) => (o += rawtx(j === 3 ? 322 : 300, 184 + 28 * j, s, { size: 18, op: pg })));
        if (n1 > 0) {
          o += tx(300, 316, 'dentro: ' + th(cin) + ' su ' + th(n1), { size: 22, ta: 'start', op: c1 });
          o += tx(300, 348, '4 × ' + th(cin) + '/' + th(n1) + ' = ' + nc((4 * cin) / n1, 3), { size: 26, ta: 'start', fill: C.A, op: c1 });
        }
      }

      /* capitolo 2: la stima in funzione di n, con la fascia dello scarto tipico */
      const c2 = vis(t, 19.9, 37.2, 0.7, 0.6);
      if (c2 > 0.004) {
        const idx = mcIdx(t), [dPath, hx, hy] = mcEst(idx), k = Math.min(MCG, Math.floor(idx)), ax = fd(t, 20, 20.8) * c2;
        for (const v of [2.8, 3, 3.2, 3.4, 3.6]) o += ln(330, MEY(v), 600, MEY(v), { stroke: C.line, sw: 1, op: ax }) + tx(322, MEY(v) + 6, nc(v, 1), { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: ax });
        o += ln(330, 300, 600, 300, { stroke: C.soft, sw: 1.8, op: ax });
        ['10', '100', '1 000', '10^4', '10^5', '10^6'].forEach((s, j) => (o += tx(330 + 54 * j, 322, s, { ff: SANS, size: 17, fill: C.soft, op: ax })));
        o += ln(330, MEY(Math.PI), 600, MEY(Math.PI), { stroke: C.B, sw: 2.2, da: '6 4', op: ax }) + tx(608, MEY(Math.PI) + 8, 'π', { size: 26, fill: C.B, ta: 'start', op: ax });
        const fw = p(t, 26.2, 28.6, E.io);
        o += on(fw, wipe('cp-montecarlo-f-' + Math.round(t * 100), 330, 118, 272, 190, fw, path(MCF, { fill: C.hi, fo: 0.3 * c2, stroke: C.hi, sw: 1.6, so: c2 })));
        o += path(dPath, { stroke: C.A, sw: 2.4, lj: 'round', op: c2 }) + circ(hx, hy, 5.5, { fill: C.A, stroke: C.paper, sw: 1.6, op: ax });
        const fl = fd(t, 27.6, 28.6) * c2;
        o += on(fl, tx(470, 152, 'π ± 1,64/√*n*', { size: 22, ta: 'middle', op: fl }));
        o += tx(300, 100, '*n* = ' + th(D.pn[k]), { size: 22, ta: 'start', op: ax }) + tx(622, 100, '4*f*_n = ' + nc((4 * D.pc[k]) / D.pn[k], 4), { size: 22, ta: 'end', fill: C.A, op: ax });
      }

      /* capitolo 3: l'errore in funzione di n, in scala logaritmica */
      const c3 = vis(t, 37.8, 59.4, 0.7, 0.01);
      if (c3 > 0.004) {
        const ax = fd(t, 38, 38.8) * c3, pts = [100, 10000, 1000000], tm = [40, 41.8, 43.6];
        ['1', '0,1', '0,01', '0,001', '0,0001'].forEach((s, j) => (o += ln(100, 112 + 42 * j, 560, 112 + 42 * j, { stroke: C.line, sw: 1, op: ax }) + tx(90, 118 + 42 * j, s, { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: ax })));
        o += ln(100, 280, 560, 280, { stroke: C.soft, sw: 1.8, op: ax });
        ['10', '100', '1 000', '10^4', '10^5', '10^6'].forEach((s, j) => (o += tx(100 + 92 * j, 303, s, { ff: SANS, size: 17, fill: C.soft, op: ax })));
        o += tx(594, 303, '*n*', { size: 20, fill: C.soft, ta: 'start', op: ax }) + tx(90, 98, 'errore', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: ax });
        o += path(`M${M3X(10)} ${f(M3Y(M3S(10)))}L${M3X(1e6)} ${f(M3Y(M3S(1e6)))}`, { stroke: C.B, sw: 3, lc: 'round', op: c3, ...draw(p(t, 38.8, 40.4, E.io)) });
        const lg = fd(t, 39.6, 40.4) * (1 - fd(t, 50.4, 51)) * c3;
        o += on(lg, pills(338, [{ s: 'scarto tipico 1,64/√*n*', col: C.B, op: lg }, { s: 'errore in questa simulazione', col: C.A, op: lg }]));
        pts.forEach((n, j) => {
          const k = (Math.log10(n) - 1) * 30, x = M3X(n), ys = M3Y(M3S(n)), a = fd(t, tm[j], tm[j] + 0.8) * c3, ye = M3Y(Math.abs((4 * D.pc[k]) / D.pn[k] - Math.PI));
          o += on(a, circ(x, ys, 8, { stroke: C.B, sw: 2.6, op: a }) + circ(x, ye, 5.5, { fill: C.A, stroke: C.paper, sw: 1.4, op: a }) + tx(x - (j === 2 ? 40 : 12), ys + 32, '±' + nc(M3S(n), j + 2), { size: 22, ta: 'end', fill: C.B, op: a }));
          if (j < 2) {
            const t1 = 45.6 + 2.2 * j, s2 = p(t, t1, t1 + 1.8, E.io), x2 = M3X(pts[j + 1]), y2 = M3Y(M3S(pts[j + 1])), la = fd(t, t1 + 1.1, t1 + 1.8);
            o += on(s2, path(`M${x} ${f(ys)}H${x2}V${f(y2)}`, { stroke: C.ink, sw: 1.8, da: '6 4', op: c3, ...draw(s2) }));
            o += on(la, tx((x + x2) / 2 + 8 * j, ys - 10, '×100 punti', { ff: SANS, size: 17, fill: C.soft, op: c3 * la }) + tx(x2 + 8, (ys + y2) / 2 + 6, '÷10', { size: 22, ta: 'start', op: c3 * la }));
          }
        });
        const cb = fd(t, 51.2, 52.2) * c3, cx = M3X(540000), cy = M3Y(0.01);
        o += on(cb, ln(cx, cy + 8, cx, 280, { stroke: C.C, sw: 1.8, da: '4 4', op: cb }) + circ(cx, cy, 8, { stroke: C.C, sw: 2.8, op: cb }));
        o += on(cb, pills(338, [{ s: 'Chebyshev: da 540 000 punti, errore < 0,01 con probabilità ≥ 0,95', col: C.C, op: cb }]));
      }
      return o;
    },
  });

  /* ======================================================================
     4.14 · I viceversa sono falsi: l'onda che scorre e il picco che si alza
     ====================================================================== */
  const OPX0 = 76, OPW = 512, OPH = 20; // l'intervallo [0, 1) in pixel; altezza di una cella
  const OPY = (k) => 92 + 26 * k; // quota della riga k
  const OPT = (n) => (n <= 7 ? 1.6 + 0.5 * (n - 1) : n <= 15 ? 4.9 + 0.25 * (n - 8) : n <= 31 ? 6.9 + 0.1 * (n - 16) : 8.55 + 0.03 * (n - 32)); // istante in cui si accende X_n
  const OPK = [1, 2, 5, 10, 20, 41]; // gli n per cui X_n(0,3) = 1: una cella per riga
  const OPWX = OPX0 + 0.3 * OPW; // la retta ω = 0,3
  const OPS = (n) => OPX0 + (n - 1) * 8; // la striscia dei valori X_n(ω), n = 1..64
  const OQX0 = 50, OQW = 300, OQB = 302, OQS = 14; // capitolo 2: asse di Ω, base e pixel per unità di valore
  const OQK = [[27.6, 1], [29.4, 2], [31, 3], [32.6, 4], [34.2, 5], [36, 6], [37.6, 8], [39.2, 10], [41, 12]]; // (istante, n) del picco
  const opN = (t) => { for (let i = 1; i < OQK.length; i++) if (t < OQK[i][0]) return lerp(OQK[i - 1][1], OQK[i][1], E.io(seg(t, OQK[i][0] - 0.55, OQK[i][0]))); return 12; };
  const GNODE = { qc: [130, 150, 'quasi certa'], l2: [510, 150, 'media quadratica'], pr: [320, 284, 'in probabilità'] };
  const gnode = (k, op, sc, col) => { const [x, y, s] = GNODE[k], w = 28 + s.length * 9.4; return g({ tf: T(x, y, sc), op }, rect(-w / 2, -19, w, 38, { rx: 19, fill: C.paper, stroke: col, sw: 2.2 }) + tx(0, 7, s, { size: 20 })); };
  /* freccia rossa con la croce a metà (un'implicazione che non vale) e un'etichetta accanto alla croce */
  function gno(ax, ay, bx, by, u, op, lab, lx, ly) {
    const mx = (ax + bx) / 2, my = (ay + by) / 2, a2 = Math.min(1, Math.max(0, (u - 0.6) / 0.4)) * op;
    return arrow(ax, ay, bx, by, u, NO, op, 2.4) + (u > 0.6 ? cross(mx, my, 24, 1, { op: a2 }) + tx(mx + lx, my + ly, lab, { ff: SANS, size: 17, fill: C.soft, ta: lx > 0 ? 'start' : lx < 0 ? 'end' : 'middle', op: a2 }) : '');
  }

  PV.add('ondapicco', {
    sec: '4.14',
    short: 'L’onda e il picco',
    title: 'I viceversa sono falsi: l’onda che scorre e il picco che si alza',
    alt: 'Animazione: sull’intervallo [0, 1) le indicatrici di intervalli lunghi 1, 1/2, 1/4, … scorrono da sinistra a destra, riga dopo riga: P(X_n = 1) = 2^(−k) tende a 0 (convergenza in probabilità e in media quadratica), ma un esito fissato ω = 0,3 cade in una cella di ogni riga, quindi X_n(ω) = 1 per infiniti n e la successione non converge; poi il picco X_n = n su [0, 1/n) converge a 0 quasi certamente, ma E[X_n²] = n tende a ∞ mentre E[X_n] = 1; infine lo schema delle implicazioni: in probabilità non implica né quasi certa né media quadratica, e queste due non sono confrontabili.',
    dur: 59,
    poster: 16,
    chap: [[0, 'L’onda che scorre'], [26, 'Il picco che si alza'], [48.5, 'Nessuna implicazione']],
    caps: [
      [0, 'Nel blocco *k* gli intervalli sono lunghi 2^{−k} e scorrono: *P*(*X*_n = 1) = 2^{−k} → 0. Converge a 0 in probabilità e in media quadratica.'],
      [9.5, 'Fisso un esito *ω* = 0,3: in ogni riga la retta attraversa una cella, quindi *X*_n(*ω*) = 1 per n = 1, 2, 5, 10, 20, 41, 83, …: infinite volte.'],
      [19.5, 'Vale 1 infinite volte e 0 infinite volte: non converge per nessun *ω*, quindi non c’è convergenza quasi certa.'],
      [26, 'Il picco: su [0, 1] sia *X*_n = *n* sull’intervallo [0, 1/*n*) e 0 altrove.'],
      [32, 'Per *ω* > 0 si ha *X*_n(*ω*) = 0 appena 1/*n* ≤ *ω*; solo in *ω* = 0 il valore cresce, e {0} ha probabilità 0: quasi certamente tende a 0.'],
      [40.5, 'Ma *E*[*X*_n²] = *n*² · 1/*n* = *n* tende a ∞: in media quadratica non converge. Eppure *E*[*X*_n] = 1 per ogni *n*.'],
      [48.5, 'Quindi in probabilità non implica né la quasi certa né la media quadratica; e queste due non sono confrontabili.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 25.7, 'L’onda che scorre', 'indicatrici di intervalli sempre più stretti') + heading(t, 26.3, 48, 'Il picco che si alza', '*X*_n = *n* su [0, 1/*n*), 0 altrove') + heading(t, 48.7, 59.4, 'Nessuna implicazione', 'che cosa si può dedurre da che cosa');

      /* capitolo 1: l'onda. Righe = blocchi k, celle = insiemi dove X_n vale 1; la retta ω attraversa una cella per riga */
      const c1 = vis(t, 0.2, 25.9, 0.5, 0.5);
      if (c1 > 0.004) {
        let na = 0;
        for (let n = 1; n <= 63; n++) if (OPT(n) <= t) na = n;
        const live = 1 - fd(t, 9.7, 10.3);
        o += on(c1, tx(636, 84, '*P*(*X*_n = 1)', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: fd(t, 1.2, 2) * c1 }));
        for (let k = 0; k <= 5; k++) {
          const y = OPY(k), w = OPW / 2 ** k, ra = fd(t, 0.4 + 0.1 * k, 1 + 0.1 * k) * c1;
          let d = `M${OPX0} ${y}h${OPW}v${OPH}h${-OPW}z`;
          for (let j = 1; j < 2 ** k; j++) d += `M${f(OPX0 + j * w)} ${y}v${OPH}`;
          o += path(d, { stroke: C.soft, sw: 1.2, op: ra });
          o += tx(68, y + 15, 'k = ' + k, { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: ra });
          const pa = fd(t, OPT(2 ** k) + 0.2, OPT(2 ** k) + 0.8) * c1;
          o += on(pa, tx(596, y + 15, k === 0 ? '1' : '1/' + 2 ** k, { ff: SANS, size: 17, ta: 'start', op: pa }));
          for (let j = 0; j < 2 ** k; j++) {
            const n = 2 ** k + j, x = OPX0 + j * w;
            let fo = 0;
            if (n === na) fo = 0.62 * live; else if (n === na - 1 && j > 0) fo = 0.22 * live;
            if (fo > 0.004) o += rect(x + 0.6, y + 0.6, w - 1.2, OPH - 1.2, { rx: 3, fill: C.B, fo, stroke: C.B, sw: 2, so: fo / 0.62 });
            if (k <= 4) o += tx(x + w / 2, y + 15, n, { ff: SANS, size: 17, fill: n === na && live > 0.3 ? C.ink : C.soft, op: ra });
          }
        }
        /* la finestra della variabile corrente: vale 1 dentro, 0 fuori */
        const wa = fd(t, 1.4, 2.2) * (1 - fd(t, 9.8, 10.4)) * c1;
        if (wa > 0.004 && na > 0) {
          const kk = Math.floor(Math.log2(na)), jj = na - 2 ** kk, ww = OPW / 2 ** kk;
          o += rect(OPX0, 276, OPW, 20, { stroke: C.soft, sw: 1.2, op: wa }) + rect(OPX0 + jj * ww, 276, ww, 20, { fill: C.B, fo: 0.7, op: wa });
          o += tx(68, 292, '*X*_{' + na + '}', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: wa }) + tx(OPX0, 326, 'vale 1 nella finestra colorata, 0 altrove', { size: 20, ta: 'start', fill: C.soft, op: wa });
        }
        /* convergenza in probabilità e in media quadratica */
        const pl = fd(t, 8.4, 9.2) * (1 - fd(t, 10.6, 11.2)) * c1;
        o += on(pl, pills(338, [{ s: '*X*_n → 0 in probabilità', icon: 'ok', col: OK, op: pl, u: p(t, 8.6, 9.4, E.lin) }, { s: '*X*_n → 0 in media quadratica', icon: 'ok', col: OK, op: pl, u: p(t, 9.2, 10, E.lin) }]));
        /* la retta ω = 0,3, le celle che attraversa e la striscia dei valori */
        const wl = p(t, 9.8, 13.2, E.io), wo = fd(t, 9.8, 10.4) * c1;
        o += on(wl, path(`M${f(OPWX)} 86L${f(OPWX)} 258`, { stroke: C.ink, sw: 2.2, lc: 'round', op: c1, ...draw(wl) }));
        o += on(wo, tx(OPWX + 8, 266, '*ω* = 0,3', { size: 20, ta: 'start', op: wo }));
        const sa = fd(t, 10, 10.8) * c1;
        o += on(sa, rect(OPX0, 276, OPW, 20, { stroke: C.soft, sw: 1.2, op: sa }) + path(Array.from({ length: 63 }, (_, i) => `M${OPX0 + 8 * (i + 1)} 276v20`).join(''), { stroke: C.line, sw: 1, op: sa }) + tx(68, 292, '*X*_n(*ω*)', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: sa }));
        let nfl = 0;
        OPK.forEach((n, k) => {
          const tk = 10.2 + 0.55 * k, a = fd(t, tk, tk + 0.4) * c1, w = OPW / 2 ** k, j = Math.floor(0.3 * 2 ** k);
          if (a <= 0.004) return;
          nfl++;
          o += rect(OPX0 + j * w + 0.6, OPY(k) + 0.6, w - 1.2, OPH - 1.2, { rx: 3, fill: C.hi, fo: 0.55 * a, stroke: C.hi, sw: 2.8, so: a });
          o += rect(OPS(n) + 0.5, 276.5, 7, 19, { fill: C.hi, fo: 0.95 * a });
        });
        const sl = fd(t, 11, 11.8) * (1 - fd(t, 19.4, 20.2)) * c1;
        if (sl > 0.004) {
          const toks = ['1', '2', '5', '10', '20', '41', '83', '…'], m = t < 13.6 ? nfl : 8;
          o += tx(OPX0, 326, '*X*_n(*ω*) = 1 per *n* = ' + toks.slice(0, m).join(', '), { size: 22, ta: 'start', op: sl });
        }
        const nc2 = fd(t, 20.2, 21) * c1;
        o += on(nc2, cross(94, 320, 24, p(t, 20.4, 21.2, E.lin), { op: nc2 }) + tx(116, 328, 'vale 1 e vale 0 infinite volte: non converge', { size: 22, ta: 'start', op: nc2 }));
      }

      /* capitolo 2: il picco, X_n = n su [0, 1/n) */
      const c2 = vis(t, 26.3, 48.2, 0.6, 0.6);
      if (c2 > 0.004) {
        const nf = opN(t), ni = Math.round(nf), w = OQW / nf, h = OQS * nf, ax = fd(t, 26.6, 27.4) * c2, xw = OQX0 + 0.3 * OQW;
        o += ln(OQX0 - 10, OQB, OQX0 + OQW + 10, OQB, { stroke: C.soft, sw: 1.8, op: ax }) + tx(OQX0 - 14, OQB + 6, '0', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: ax }) + tx(OQX0 + OQW + 16, OQB + 6, '1', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: ax });
        OQK.forEach(([, nk]) => { if (nk < nf - 0.3) o += rect(OQX0, OQB - OQS * nk, OQW / nk, OQS * nk, { stroke: C.soft, sw: 1.2, da: '4 4', op: 0.8 * ax }); });
        const ar = fd(t, 41.6, 42.6) * c2;
        o += rect(OQX0, OQB - h, w, h, { fill: C.B, fo: 0.3 * ax, stroke: C.B, sw: 2.4, so: ax, op: 1 }) + rect(OQX0, OQB - h, w, h, { fill: C.hi, fo: 0.5 * ar });
        o += tx(OQX0, OQB - h - 10, '*X*_n = ' + ni, { size: 22, ta: 'start', op: fd(t, 27.4, 28.2) * c2 });
        const bl = fd(t, 28, 28.8) * c2;
        o += on(bl, brace(OQX0, OQX0 + w, OQB + 4, C.ink, bl, 1) + tx(OQX0 + w / 2, OQB + 30, ni === 1 ? '1' : '1/' + ni, { size: 22, op: bl }));
        const wv = fd(t, 32, 33) * c2;
        o += on(wv, ln(xw, OQB + 10, xw, 112, { stroke: C.ink, sw: 2, da: '5 4', op: wv }) + circ(xw, OQB, 5, { fill: C.ink, op: wv }) + tx(xw + 8, 106, '*ω* = 0,3', { size: 20, ta: 'start', op: wv }));
        /* valori di X_n(ω) per n = 1, 2, … */
        const sv = fd(t, 32, 33) * c2;
        o += on(sv, tx(380, 120, '*X*_n(*ω*), *ω* = 0,3', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: sv }));
        for (let i = 1; i <= 7; i++) {
          const a = Math.max(0, Math.min(1, (nf - (i - 0.6)) / 0.6)) * sv;
          if (a < 0.004) continue;
          const v = i <= 3 ? i : 0;
          o += rect(380 + 30 * (i - 1), 130, 30, 34, { fill: C.paper, stroke: C.soft, sw: 1.4, op: a }) + tx(395 + 30 * (i - 1), 155, v, { size: 22, fill: v ? C.B : C.ink, op: a });
        }
        o += tx(600, 155, '…', { size: 22, op: sv * Math.max(0, Math.min(1, (nf - 6.4) / 0.6)) });
        const aa = fd(t, 29.6, 30.6) * (1 - fd(t, 39.6, 40.2)) * c2;
        o += on(aa, tx(380, 215, 'area = *n* · 1/*n* = 1', { size: 26, ta: 'start', op: aa }));
        /* le due medie */
        const mb = fd(t, 40.2, 41.2) * c2;
        o += on(mb, tx(380, 212, '*E*[*X*_n] = 1, l’area', { size: 20, ta: 'start', op: mb }) + rect(380, 220, OQS * 1.4, 16, { rx: 2, fill: C.A, fo: 0.85, op: mb }) + tx(380, 268, '*E*[*X*_n²] = ' + ni, { size: 20, ta: 'start', op: mb }) + rect(380, 276, OQS * 1.4 * nf, 16, { rx: 2, fill: C.B, fo: 0.85, op: mb }));
      }

      /* capitolo 3: le implicazioni che valgono e quelle che no */
      const c3 = vis(t, 48.7, 59.4, 0.6, 0.01);
      if (c3 > 0.004) {
        const ns = (k, t0, col) => { const u = p(t, t0, t0 + 0.7, E.back); return u > 0 ? gnode(k, c3 * fd(t, t0, t0 + 0.4), u, col) : ''; };
        o += ns('qc', 49.2, C.A) + ns('l2', 49.5, C.B) + ns('pr', 49.8, C.C);
        const gu = p(t, 50.6, 51.6, E.io);
        o += arrow(176, 166, 272, 252, gu, OK, c3, 2.4) + arrow(464, 166, 368, 252, gu, OK, c3, 2.4);
        o += gno(252, 264, 156, 178, p(t, 51.6, 52.8, E.io), c3, 'onda', -26, 24) + gno(388, 264, 484, 178, p(t, 52.9, 54.1, E.io), c3, 'picco', 26, 24);
        o += gno(204, 134, 416, 134, p(t, 54.4, 55.6, E.io), c3, 'picco', 0, -20) + gno(416, 166, 204, 166, p(t, 56, 57.2, E.io), c3, 'onda', 0, 34);
      }
      return o;
    },
  });

  /* ======================================================================
     4.15-4.16 · I lemmi di Borel–Cantelli: eventi che si fermano, eventi che non finiscono
     ====================================================================== */
  const BCE1 = [1, 4, 7]; // versioni in cui il test fallisce con p_n = 1/n²: rnd(9500285 + n) < p_n, controllato fino a n = 10^6
  const BCE2 = [1, 4, 5, 12, 20, 38, 42, 502, 571, 3283, 7515, 24327, 104595, 115450, 492442]; // idem con p_n = 1/n: rnd(1000967 + n) < p_n
  const BX = (n) => 90 + (500 / 6) * Math.log10(n); // versione n → quota orizzontale (da 1 a 10^6, scala logaritmica)
  const BY1 = 136, BY2 = 222, BAX = 292; // righe dei due casi e asse
  function bsum(n, pw) { // somma parziale di 1/k^pw per k ≤ n
    n = Math.floor(n);
    if (n <= 2000) { let s = 0; for (let k = 1; k <= n; k++) s += 1 / k ** pw; return s; }
    return pw === 2 ? Math.PI ** 2 / 6 - 1 / n + 1 / (2 * n * n) : Math.log(n) + 0.5772156649 + 1 / (2 * n);
  }

  PV.add('borelcantelli', {
    sec: '4.15–4.16',
    short: 'I lemmi di Borel–Cantelli',
    title: 'I lemmi di Borel–Cantelli: eventi che si fermano, eventi che non finiscono',
    alt: 'Animazione: un test rieseguito a ogni versione n fallisce con probabilità p_n, in modo indipendente; su una linea del tempo in scala logaritmica, con p_n = 1/n² i fallimenti si fermano presto (la serie ha somma π²/6, circa 1,64, e dopo la decima versione non ce ne sono più con probabilità 10/11), con p_n = 1/n continuano a comparire in ogni decade (la serie armonica diverge e la probabilità di nessun fallimento fra la versione 10 e la m è 10/m, che tende a 0); stesse probabilità che tendono a 0, esito opposto; senza indipendenza (A_n = A) la serie diverge ma l’evento infinito ha probabilità 1/2.',
    dur: 59,
    poster: 46,
    chap: [[0, 'Primo lemma: la serie converge'], [22, 'Secondo lemma: la serie diverge'], [42, 'Stesse probabilità, esito opposto'], [50, 'L’indipendenza serve']],
    caps: [
      [0, 'Un test, a ogni versione *n*, fallisce con probabilità *p*_n, indipendentemente dalle altre. Primo caso: *p*_n = 1/*n*².'],
      [8, 'La somma Σ 1/*n*² = π²/6 ≈ 1,64 è finita. Dopo la decima versione, niente più fallimenti con probabilità 10/11 ≈ 0,91.'],
      [15.5, 'Primo lemma: se Σ *P*(*A*_n) < ∞, con probabilità 1 accadono solo finiti eventi: i fallimenti finiscono.'],
      [22, 'Secondo caso: *p*_n = 1/*n*. Fallisce sempre più di rado, ma la serie armonica Σ 1/*n* diverge.'],
      [28.5, 'Secondo lemma: eventi indipendenti con Σ *P*(*A*_n) = ∞ accadono infinite volte, con probabilità 1.'],
      [35, 'Da *n* = 10 a *m* = 1 000 la probabilità di nessun fallimento è *n*/*m* = 1/100: per *m* → ∞ tende a 0.'],
      [42, 'In entrambi i casi la probabilità di fallire in una singola versione tende a 0, ma l’esito a lungo termine è opposto.'],
      [50, 'L’indipendenza serve: se *A*_n = *A* per ogni *n* con *P*(*A*) = 1/2, la serie diverge, ma «infinite volte» ha probabilità 1/2.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 21.7, 'Fallimenti sempre più rari', 'primo caso: *p*_n = 1/*n*²') + heading(t, 22.3, 41.7, 'Rari, ma non finiscono mai', 'secondo caso: *p*_n = 1/*n*') + heading(t, 42.3, 49.7, 'Stessa probabilità, esito opposto', 'convergenza in probabilità non è quasi certa') + heading(t, 50.3, 59.4, 'Senza indipendenza non vale', '*A*_n = *A* per ogni *n*');
      const S1 = [2, 8.4], S2 = [23.4, 31.2]; // le due scansioni del cursore
      const by1 = lerp(190, BY1, E.io(seg(t, 21.8, 22.9))); // la prima riga sta al centro finché è sola, poi sale per far posto alla seconda
      const live = 1 - fd(t, 49.2, 49.8); // la scena delle due righe sta fino a 49,5 s
      const r1 = fd(t, 1.2, 2) * live * (1 - 0.5 * fd(t, 22, 23) + 0.5 * fd(t, 42, 42.8)), r2 = fd(t, 22.6, 23.4) * live;
      const axo = fd(t, 0.8, 1.6) * live;
      if (axo > 0.004) {
        o += ln(BX(1) - 6, BAX, BX(1e6) + 10, BAX, { stroke: C.soft, sw: 1.8, op: axo });
        ['*n* = 1', '10', '100', '1 000', '10^4', '10^5', '10^6'].forEach((s, j) => (o += ln(BX(10 ** j), BAX, BX(10 ** j), BAX + 6, { stroke: C.soft, sw: 1.6, op: axo }) + tx(BX(10 ** j), BAX + 24, s, { ff: SANS, size: 17, fill: C.soft, op: axo })));
      }
      const row = (by, op, lab, evs, sc, pw) => {
        let r = ln(BX(1) - 6, by, BX(1e6) + 10, by, { stroke: C.soft, sw: 1.6, op }) + tx(90, by - 32, lab, { size: 22, ta: 'start', op });
        evs.forEach((e) => {
          const te = sc[0] + ((sc[1] - sc[0]) * Math.log10(e)) / 6, u = p(t, te, te + 0.35, E.back);
          if (u > 0) r += rect(BX(e) - 1.5, by - 22 * u, 3, 22 * u, { fill: C.B, op });
        });
        return r;
      };
      const cursor = (sc, y0) => { const u = p(t, sc[0], sc[1], E.lin), a = fd(t, sc[0] - 0.4, sc[0]) * (1 - fd(t, sc[1] + 0.2, sc[1] + 0.9)); return on(a, ln(90 + 500 * u, y0, 90 + 500 * u, BAX, { stroke: C.ink, sw: 1.8, op: a * live })); };

      /* riga del primo caso (p_n = 1/n²) */
      if (r1 > 0.004) {
        const s1 = bsum(10 ** (6 * p(t, S1[0], S1[1], E.lin)), 2);
        o += row(by1, r1, '*p*_n = 1/*n*²', BCE1, S1, 2) + cursor(S1, by1 - 24);
        o += rect(90, by1 + 10, 30 * s1, 10, { rx: 2, fill: C.A, fo: 0.85, op: r1 * fd(t, 2, 2.6) });
        o += tx(590, by1 - 32, t < 8.6 ? 'Σ *p*_k = ' + nc(s1, 2) : 'Σ *p*_k = π²/6 ≈ 1,64', { size: 20, ta: 'end', fill: C.A, op: r1 * fd(t, 2, 2.6) * (1 - fd(t, 42.6, 43.2)) });
        /* dopo la decima versione: nessun fallimento con probabilità 10/11 */
        const cd = fd(t, 9.6, 10.4) * (1 - fd(t, 15.2, 15.8)) * r1;
        o += on(cd, rect(BX(10), by1 - 28, BX(1e6) + 10 - BX(10), 30, { fill: C.hi, fo: 0.22, op: cd }) + ln(BX(10), by1 - 30, BX(10), by1 + 6, { stroke: C.ink, sw: 1.8, da: '4 3', op: cd }) + tx(370, by1 + 52, 'da *n* = 10 in poi, nessun fallimento: 10/11 ≈ 0,91', { size: 20, op: cd }));
        const lm = fd(t, 16, 16.8) * (1 - fd(t, 21.4, 21.9));
        o += on(lm, pills(340, [{ s: 'Σ *P*(*A*_n) < ∞ ⇒ finiti eventi, con probabilità 1', icon: 'ok', col: OK, op: lm, u: p(t, 16.4, 17.2, E.lin) }]));
      }

      /* riga del secondo caso (p_n = 1/n) */
      if (r2 > 0.004) {
        const s2 = bsum(10 ** (6 * p(t, S2[0], S2[1], E.lin)), 1);
        o += row(BY2, r2, '*p*_n = 1/*n*', BCE2, S2, 1) + cursor(S2, BY2 - 24);
        o += rect(90, BY2 + 10, 30 * s2, 10, { rx: 2, fill: C.A, fo: 0.85, op: r2 * fd(t, 23.4, 24) });
        o += tx(590, BY2 - 32, t < 31.6 ? 'Σ *p*_k = ' + nc(s2, 1) : 'Σ *p*_k → ∞', { size: 20, ta: 'end', fill: C.A, op: r2 * fd(t, 23.4, 24) * (1 - fd(t, 42.6, 43.2)) });
        const ar = fd(t, 31.4, 32.2) * r2;
        o += on(ar, arrow(BX(1e6) + 12, BY2 - 11, BX(1e6) + 32, BY2 - 11, p(t, 31.4, 32.2, E.io), C.B, ar, 2.4));
        /* il prodotto che si semplifica: nessun fallimento fra la versione 10 e la m */
        const bm = fd(t, 35.4, 36.2) * (1 - fd(t, 41.6, 41.9)), ex = 3 + E.io(seg(t, 38.2, 39)) + E.io(seg(t, 39.4, 40.2)) + E.io(seg(t, 40.6, 41.4)), mm_ = 10 ** ex, ml = 10 ** Math.round(ex);
        o += on(bm, brace(BX(10), BX(mm_), BY2 + 28, C.ink, bm, 1) + tx((BX(10) + BX(mm_)) / 2, BY2 + 56, 'nessun fallimento: 10/' + th(ml) + ' = 1/' + th(ml / 10), { size: 20, op: bm }));
      }

      /* capitolo 3: stessa probabilità che tende a 0, esito opposto */
      const g3 = fd(t, 42.6, 43.4) * live;
      if (g3 > 0.004) {
        const a1 = fd(t, 43.4, 44.2) * g3, a2 = fd(t, 45.4, 46.2) * g3;
        o += on(a1, check(340, by1 - 38, 17, p(t, 43.4, 44.2, E.lin), { op: a1 }) + tx(590, by1 - 32, '*X*_n → 0 quasi certamente', { size: 20, ta: 'end', op: a1 }));
        o += on(a2, cross(390, BY2 - 38, 17, p(t, 45.4, 46.2, E.lin), { op: a2 }) + tx(590, BY2 - 32, '*X*_n(*ω*) non converge', { size: 20, ta: 'end', op: a2 }));
        const pp = fd(t, 47, 47.8) * g3;
        o += on(pp, pills(340, [{ s: '*X*_n → 0 in probabilità, in tutti e due i casi', icon: 'ok', col: OK, op: pp, u: p(t, 47.2, 48, E.lin) }]));
      }

      /* capitolo 4: senza indipendenza, A_n = A per ogni n */
      const c4 = vis(t, 50.2, 59.4, 0.6, 0.01);
      if (c4 > 0.004) {
        const YA = 160, YB = 244, ua = p(t, 51.6, 53.6, E.io);
        o += ln(90, YA, 600, YA, { stroke: C.soft, sw: 1.6, op: c4 }) + ln(90, YB, 600, YB, { stroke: C.soft, sw: 1.6, op: c4 });
        o += tx(90, YA - 34, 'se *A* accade (probabilità 1/2)', { size: 22, ta: 'start', op: c4 * fd(t, 51, 51.8) }) + tx(90, YB - 34, 'se *A* non accade (probabilità 1/2)', { size: 22, ta: 'start', op: c4 * fd(t, 54, 54.8) });
        o += on(ua, wipe('cp-borelcantelli-a-' + Math.round(t * 100), 90, YA - 24, 510, 26, ua, rect(90, YA - 22, 510, 22, { rx: 3, fill: C.B, fo: 0.7, op: c4 }) + tx(345, YA - 5, 'tutti gli *A*_n accadono: infinite volte', { size: 20, op: c4 })));
        const nb = fd(t, 54.8, 55.6) * c4;
        o += on(nb, tx(345, YB - 6, 'nessun *A*_n accade', { size: 20, fill: C.soft, op: nb }));
        const pp = fd(t, 56.4, 57.2) * c4;
        o += on(pp, pills(320, [{ s: 'Σ *P*(*A*_n) = ∞, ma «infinite volte» ha probabilità 1/2', icon: 'no', col: NO, op: pp, u: p(t, 56.6, 57.4, E.lin) }]));
      }
      return o;
    },
  });

})();
