/* =========================================================================
   pv-parte5b.js — video della Parte 5 (Catene di Markov), blocco B: sezioni 5.12-5.27
   (le classi e le classi chiuse, il periodo, ricorrenti e transitori, il primo passo,
   una sequenza di lanci, la rovina del giocatore).
   Le altre sezioni della Parte 5 stanno negli altri file pv-parte5*.js.
   Si appoggia a pv.js: ogni video è un PV.add(id, {...}).
   Tutti i tempi sono in secondi; le coordinate sono nel riquadro 640 × 360.
   ========================================================================= */
(function () {
  'use strict';
  const { f, lerp, clamp, seg, E, p, rnd, C, SANS, T, rect, circ, ell, ln, path, g, draw, tx, txc, die, dieAt, tile, check, cross, vis, on, bump, heading, subline, lb, brace, pills, fr } = PV.h;
  const OK = 'var(--verde)', NO = 'var(--rosso)';
  const fd = (t, a, b) => p(t, a, b, E.lin); // dissolvenza lineare da a a b
  const nc = (v, d = 1) => v.toFixed(d).replace('.', ','); // numero con la virgola
  const env = (t, a, b, d = 0.4) => fd(t, a, a + d) * (1 - fd(t, b - d, b)); // visibile fra a e b, con dissolvenze di d secondi

  /* ---------- grafi di transizione: nodi, frecce curve, cappi, pedine ---------- */
  const NR = 24; // raggio dei nodi
  /* curva cubica c = [P0, C1, C2, P1]: punto e tangente al parametro u */
  const cub = (c, u) => {
    const v = 1 - u, a = v * v * v, b = 3 * v * v * u, d = 3 * v * u * u, e = u * u * u;
    return [a * c[0][0] + b * c[1][0] + d * c[2][0] + e * c[3][0], a * c[0][1] + b * c[1][1] + d * c[2][1] + e * c[3][1]];
  };
  const cubT = (c, u) => {
    const v = 1 - u;
    return [3 * v * v * (c[1][0] - c[0][0]) + 6 * v * u * (c[2][0] - c[1][0]) + 3 * u * u * (c[3][0] - c[2][0]), 3 * v * v * (c[1][1] - c[0][1]) + 6 * v * u * (c[2][1] - c[1][1]) + 3 * u * u * (c[3][1] - c[2][1])];
  };
  const cubD = (c) => `M${f(c[0][0])} ${f(c[0][1])}C${f(c[1][0])} ${f(c[1][1])} ${f(c[2][0])} ${f(c[2][1])} ${f(c[3][0])} ${f(c[3][1])}`;
  /* freccia fra due nodi A e B (centri): il punto di controllo sta a `bend` pixel dal punto medio, in perpendicolare; parte e arriva sul bordo (raggi r, r2) */
  function edgeC(A, B, bend = 0, r = NR, r2 = r) {
    const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy);
    const M = [(A[0] + B[0]) / 2 - (dy / L) * bend, (A[1] + B[1]) / 2 + (dx / L) * bend];
    const sx = M[0] - A[0], sy = M[1] - A[1], ex = M[0] - B[0], ey = M[1] - B[1], ls = Math.hypot(sx, sy), le = Math.hypot(ex, ey);
    const P0 = [A[0] + (sx / ls) * r, A[1] + (sy / ls) * r], P1 = [B[0] + (ex / le) * r2, B[1] + (ey / le) * r2];
    return [P0, [P0[0] + (2 / 3) * (M[0] - P0[0]), P0[1] + (2 / 3) * (M[1] - P0[1])], [P1[0] + (2 / 3) * (M[0] - P1[0]), P1[1] + (2 / 3) * (M[1] - P1[1])], P1];
  }
  /* cappio su un nodo N, che sporge nella direzione th (radianti, y verso il basso) */
  function loopC(N, th, r = NR, ext = 30, sp = 0.62) {
    const P = (a, rr) => [N[0] + rr * Math.cos(a), N[1] + rr * Math.sin(a)];
    return [P(th - sp, r), P(th - sp * 0.7, r + ext * 1.4), P(th + sp * 0.7, r + ext * 1.4), P(th + sp, r)];
  }
  /* percorso di una pedina che esce da N, gira nel cappio e torna in N */
  function loopTok(N, th, k = 105) {
    const a = 0.9;
    return [N, [N[0] + k * Math.cos(th - a), N[1] + k * Math.sin(th - a)], [N[0] + k * Math.cos(th + a), N[1] + k * Math.sin(th + a)], N];
  }
  /* punto vicino alla curva, spostato di `off` in perpendicolare (verso destra rispetto al verso di marcia, con y in giù) */
  const labAt = (c, off, u = 0.5) => {
    const [x, y] = cub(c, u), [a, b] = cubT(c, u), L = Math.hypot(a, b);
    return [x - (b / L) * off, y + (a / L) * off];
  };
  const polar = (N, th, d) => [N[0] + d * Math.cos(th), N[1] + d * Math.sin(th)];
  function head(c, col, op = 1, sw = 2.4, h = 10) {
    const a = Math.atan2(c[3][1] - c[2][1], c[3][0] - c[2][0]), x = c[3][0], y = c[3][1];
    return path(`M${f(x - h * Math.cos(a - 0.5))} ${f(y - h * Math.sin(a - 0.5))}L${f(x)} ${f(y)}L${f(x - h * Math.cos(a + 0.5))} ${f(y - h * Math.sin(a + 0.5))}`, { stroke: col, sw, lc: 'round', lj: 'round', op });
  }
  /* freccia che si disegna (u da 0 a 1); la punta compare a fine corsa */
  const edge = (c, u, col, op = 1, sw = 2.4) => (u > 0.002 && op > 0.004 ? path(cubD(c), { stroke: col, sw, op, lc: 'round', ...draw(u) }) + (u > 0.9 ? head(c, col, op * clamp((u - 0.9) / 0.1), sw) : '') : '');
  /* alone dietro una freccia (evidenziazione) */
  const glow = (c, col, op) => (op > 0.004 ? path(cubD(c), { stroke: col, sw: 9, so: 0.32 * op, lc: 'round' }) : '');
  /* freccia tratteggiata, già disegnata */
  const dashed = (c, col, op) => (op > 0.004 ? path(cubD(c), { stroke: col, sw: 2.2, da: '6 5', op, lc: 'round' }) + head(c, col, op, 2.2) : '');
  const elab = (pos, s, op, size = 18, fill = C.soft) => (op > 0.004 ? tx(pos[0], pos[1] + 6, s, { ff: SANS, size, fill, op }) : '');
  /* nodo: cerchio con etichetta; col = tinta di classe, ring = bordo evidenziato */
  function nd(N, lab, a = {}) {
    const { r = NR, col, fo = 0.3, op = 1, sc = 1, ring, size = 24, tc = C.ink, sw = 2 } = a;
    return g({ tf: T(N[0], N[1], sc), op }, circ(0, 0, r, { fill: C.paper, stroke: C.soft, sw }) + (col ? circ(0, 0, r, { fill: col, fo }) : '') + (ring ? circ(0, 0, r + 1.5, { stroke: ring, sw: 3.4 }) : '') + tx(0, size * 0.34, lab, { size, fill: tc }));
  }
  /* pedina */
  const tok = (x, y, op = 1, sc = 1, col = C.hi) => (op > 0.004 ? g({ tf: T(x, y, sc), op }, circ(0, 0, 9, { fill: col, stroke: C.ink, sw: 2.2 })) : '');
  /* posizione di una pedina che percorre in successione i tratti legs = [[t0, t1, curva], …]; prima del primo tratto sta in `start` */
  function walk(t, legs, start) {
    let pos = start;
    for (const [t0, t1, c] of legs) {
      if (t < t0) break;
      pos = t >= t1 ? c[3] : cub(c, E.io(seg(t, t0, t1)));
    }
    return pos;
  }
  /* la pedina con i suoi tratti, visibile fra a e b */
  const walker = (t, legs, start, a, b, col) => {
    const op = env(t, a, b, 0.3);
    if (op < 0.004) return '';
    const q = walk(t, legs, start);
    return tok(q[0], q[1], op, 1, col);
  };
  /* contorno arrotondato di una classe (capsula): sottile; tratteggiato se la classe non è chiusa (nc); spesso e pieno se è chiusa (cl) */
  const capsule = (x0, y0, x1, y1, col, op, cl = 0, nc = 0) => {
    const w = x1 - x0, h = y1 - y0, rx = Math.min(w, h) / 2;
    return rect(x0, y0, w, h, { rx, fill: col, fo: 0.1 * op, stroke: col, sw: 2, so: 0.55 * op * (1 - cl) * (1 - nc) }) + (nc > 0.004 ? rect(x0, y0, w, h, { rx, stroke: col, sw: 2.8, so: 0.85 * op * nc, da: '9 7' }) : '') + (cl > 0.004 ? rect(x0, y0, w, h, { rx, stroke: col, sw: 4.6, so: 0.95 * op * cl }) : '');
  };

  /* ======================================================================
     5.12-5.13 · Le classi di una catena, classi chiuse e assorbenti, catene irriducibili
     ====================================================================== */
  const CN = { 1: [136, 180], 2: [280, 180], 3: [480, 130], 4: [480, 262], 5: [350, 272] }; // la catena a cinque stati
  /* le frecce (C) e i percorsi delle pedine, da centro a centro (K), della catena a cinque stati per un dato posto N dei nodi */
  function mk5(N) {
    const e = (a, b, bend, r = NR) => edgeC(N[a], N[b], bend, r, r);
    return {
      C: { 11: loopC(N[1], Math.PI), 12: e(1, 2, -20), 21: e(2, 1, -20), 15: e(1, 5, 30), 25: e(2, 5, 0), 23: e(2, 3, -16), 34: e(3, 4, 22), 43: e(4, 3, 22), 55: loopC(N[5], 0) },
      K: { 11: loopTok(N[1], Math.PI), 12: e(1, 2, -20, 0), 21: e(2, 1, -20, 0), 15: e(1, 5, 30, 0), 25: e(2, 5, 0, 0), 23: e(2, 3, -16, 0), 34: e(3, 4, 22, 0), 43: e(4, 3, 22, 0), 55: loopTok(N[5], 0) },
    };
  }
  const CM = mk5(CN), CC = CM.C, CT = CM.K;
  /* frecce: chiave, etichetta, posizione dell'etichetta, istante in cui si disegna */
  const CLAB = {
    11: [polar(CN[1], Math.PI, NR + 30 + 24), '1/2'],
    12: [labAt(CC[12], -17), '1/4'],
    21: [labAt(CC[21], -17), '1/4'],
    15: [labAt(CC[15], 17), '1/4'],
    25: [labAt(CC[25], -19), '1/2'],
    23: [labAt(CC[23], -17), '1/4'],
    34: [labAt(CC[34], 17), '1'],
    43: [labAt(CC[43], 17), '1'],
    55: [polar(CN[5], 0, NR + 30 + 22), '1'],
  };
  const CORD = ['12', '21', '11', '15', '25', '23', '34', '43', '55'];
  const CCOL = { 1: C.A, 2: C.A, 3: C.B, 4: C.B, 5: C.C }; // colore della classe di ogni stato
  const CTC = { 1: 11.4, 2: 11.4, 3: 22.2, 4: 22.2, 5: 23.6 }; // istante in cui lo stato prende il colore della sua classe

  /* catene piccole del capitolo 3: il meteo e il massimo dei lanci di un dado a 4 facce */
  const WN = { 1: [236, 190], 2: [404, 190] }, WR = 30;
  const WC = { 11: loopC(WN[1], Math.PI, WR, 32), 12: edgeC(WN[1], WN[2], -30, WR), 21: edgeC(WN[2], WN[1], -30, WR), 22: loopC(WN[2], 0, WR, 32) };
  const WLAB = { 11: [polar(WN[1], Math.PI, WR + 32 + 26), '0,8'], 12: [labAt(WC[12], -19), '0,2'], 21: [labAt(WC[21], -19), '0,4'], 22: [polar(WN[2], 0, WR + 32 + 26), '0,6'] };
  const DN = { 1: [110, 200], 2: [250, 200], 3: [390, 200], 4: [530, 200] };
  const DC = { 12: edgeC(DN[1], DN[2]), 23: edgeC(DN[2], DN[3]), 34: edgeC(DN[3], DN[4]), 11: loopC(DN[1], -Math.PI / 2), 22: loopC(DN[2], -Math.PI / 2), 33: loopC(DN[3], -Math.PI / 2), 44: loopC(DN[4], -Math.PI / 2) };
  const DG = { 21: edgeC(DN[2], DN[1], -26), 32: edgeC(DN[3], DN[2], -26), 43: edgeC(DN[4], DN[3], -26) }; // le frecce all'indietro, che non ci sono
  const DLAB = { 44: '1' };

  PV.add('classimk', {
    sec: '5.13',
    short: 'Le classi e le classi chiuse',
    title: 'Stati che comunicano: le classi, le classi chiuse, gli stati assorbenti, le catene irriducibili',
    alt: 'Animazione: sulla catena a cinque stati una pedina mostra che 1 e 2 comunicano mentre da 3 e da 5 non si torna in 1 né in 2, e si colorano le classi {1, 2}, {3, 4} e {5}; da {1, 2} escono tre frecce (classe non chiusa), da {3, 4} nessuna (chiusa) e {5} è chiusa con un cappio di probabilità 1 (stato assorbente). Infine il meteo ha una sola classe (irriducibile), mentre il massimo dei lanci di un dado a 4 facce ha quattro classi e solo {4} è chiusa.',
    dur: 62,
    poster: 42.5,
    chap: [[0, 'Chi comunica con chi'], [25, 'Da dove si esce'], [44.5, 'Irriducibile o no?']],
    caps: [
      [0, 'Una catena a cinque stati. Per le classi non servono le probabilità: basta sapere dove ci sono le frecce.'],
      [7.5, 'Da 1 si va in 2 e da 2 si torna in 1: i due stati comunicano.'],
      [12.5, 'Da 2 si va anche in 3 e in 5, ma da 3 e da 5 non si torna né in 1 né in 2: non comunicano con loro.'],
      [19, '3 e 4 comunicano fra loro; 5 solo con sé stesso. Le classi sono {1, 2}, {3, 4} e {5}.'],
      [25, 'Guarda le frecce che escono da una classe. Da {1, 2} ne escono tre: 1 → 5, 2 → 3 e 2 → 5. È una classe non chiusa.'],
      [32.5, 'Da {3, 4} non esce nessuna freccia: si alterna 3 → 4 → 3 senza uscire. È una classe chiusa.'],
      [38.5, 'Anche {5} è chiusa. Poiché *p*_{55} = 1, lo stato 5 è assorbente: una volta arrivati non si lascia più.'],
      [44.5, 'Una catena è irriducibile se ha una sola classe. La nostra ne ha tre: non lo è.'],
      [49.5, 'Il meteo lo è: sole e pioggia comunicano, una sola classe.'],
      [55, 'Il massimo dei lanci di un dado a 4 facce non scende mai: quattro classi, e solo {4} è chiusa e assorbente.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 24.6, 'Chi comunica con chi', 'le classi di una catena a cinque stati') + heading(t, 25.3, 44.2, 'Da dove si esce', 'classi chiuse e classi non chiuse') + heading(t, 44.7, 62.4, 'Catene irriducibili', 'una sola classe: da ogni stato si arriva a ogni altro');
      const c12 = 1 - fd(t, 48.6, 49.4);
      if (c12 > 0.004) {
        /* le capsule delle classi: nascono con il nome, poi diventano «non chiusa» (tratteggio) o «chiusa» (bordo spesso) */
        const cap = [[44, 134, 330, 222, C.A, 24.0, 0, p(t, 29.8, 30.6)], [432, 92, 528, 300, C.B, 24.4, p(t, 34.6, 35.4), 0], [302, 228, 424, 316, C.C, 24.8, p(t, 40.0, 40.8), 0]];
        cap.forEach(([x0, y0, x1, y1, col, t0, cl, nc]) => {
          const u = p(t, t0, t0 + 0.9) * c12;
          o += on(u, capsule(x0, y0, x1, y1, col, u, cl, nc));
        });
        const nm = (x, y, s, col, t0) => { const u = p(t, t0, t0 + 0.8) * c12; return on(u, tx(x, y, s, { size: 24, fill: col, op: u })); };
        o += nm(187, 124, '{1, 2}', C.A, 24.2) + nm(584, 204, '{3, 4}', C.B, 24.6) + nm(266, 308, '{5}', C.C, 25.0);
        /* quali stati si possono raggiungere: gli altri si attenuano */
        const e3 = env(t, 14.4, 16.6), e5 = env(t, 18.0, 19.6);
        const dim = { 1: Math.max(e3, e5), 2: Math.max(e3, e5), 3: e5, 4: e5, 5: e3 };
        const nop = (k) => 1 - 0.68 * dim[k];
        /* frecce */
        const gl = { 12: bump(t, 8.3, 1.2), 21: bump(t, 9.8, 1.2), 23: bump(t, 13.0, 1.2), 25: bump(t, 16.9, 1.2), 34: Math.max(bump(t, 19.8, 1.0), bump(t, 22.0, 1.0), bump(t, 32.5, 1.0), bump(t, 34.7, 1.0)), 43: Math.max(bump(t, 20.9, 1.0), bump(t, 33.6, 1.0), bump(t, 35.8, 1.0)) };
        const ext = { 15: env(t, 25.5, 27.6, 0.3), 23: env(t, 27.0, 29.0, 0.3), 25: env(t, 28.6, 30.6, 0.3) };
        const loop5 = Math.max(bump(t, 23.0, 1.1), bump(t, 38.8, 1.1), bump(t, 40.0, 1.1), bump(t, 41.2, 1.1));
        CORD.forEach((k, i) => {
          const t0 = 3.0 + 0.45 * i, u = p(t, t0, t0 + 0.7, E.io);
          const [a, b] = k === '11' ? [1, 1] : k === '55' ? [5, 5] : [+k[0], +k[1]];
          const cls = CCOL[a] === CCOL[b] ? p(t, CTC[a], CTC[a] + 0.6) : 0;
          const col = cls > 0.5 ? CCOL[a] : C.soft;
          const op = Math.min(nop(a), nop(b));
          const hl = gl[k] || 0, ex = ext[k] || 0;
          o += glow(CC[k], C.hi, Math.max(hl, ex, k === '55' ? loop5 : 0));
          o += edge(CC[k], u, ex > 0.3 ? C.ink : col, op, 2.4 + 1.2 * ex);
          o += elab(CLAB[k][0], CLAB[k][1], p(t, t0 + 0.55, t0 + 1.1) * (1 - fd(t, 7.6, 8.4)) * op);
        });
        /* nodi */
        for (let k = 1; k <= 5; k++) {
          const u = p(t, 0.8 + 0.35 * (k - 1), 1.5 + 0.35 * (k - 1), E.back);
          if (u <= 0) continue;
          const ca = p(t, CTC[k], CTC[k] + 0.6);
          const rg = (t > 14.4 && t < 16.6 && (k === 3 || k === 4)) || (t > 18.0 && t < 19.6 && k === 5) ? 1 : 0;
          o += nd(CN[k], k, { sc: u, op: nop(k), col: CCOL[k], fo: 0.32 * ca, ring: rg ? C.hi : undefined });
        }
        /* «1 ↔ 2» */
        const bd = env(t, 10.8, 12.6, 0.4);
        o += on(bd, tx(208, 140, '1 ↔ 2', { size: 26, fill: C.A, op: bd }));
        /* pedine */
        o += walker(t, [[8.3, 9.5, CT[12]], [9.8, 11.0, CT[21]]], CN[1], 8.0, 11.6);
        o += walker(t, [[13.0, 14.2, CT[23]]], CN[2], 12.7, 16.4);
        o += walker(t, [[16.9, 17.9, CT[25]]], CN[2], 16.6, 19.2);
        o += walker(t, [[19.8, 20.8, CT[34]], [20.9, 21.9, CT[43]], [22.0, 23.0, CT[34]]], CN[3], 19.5, 23.6);
        o += walker(t, [[23.0, 24.1, CT[55]]], CN[5], 22.8, 24.6);
        o += walker(t, [[25.8, 27.0, CT[15]]], CN[1], 25.5, 27.5);
        o += walker(t, [[27.2, 28.4, CT[23]]], CN[2], 26.9, 28.9);
        o += walker(t, [[28.8, 29.8, CT[25]]], CN[2], 28.5, 30.3);
        o += walker(t, [[32.5, 33.5, CT[34]], [33.6, 34.6, CT[43]], [34.7, 35.7, CT[34]], [35.8, 36.8, CT[43]]], CN[3], 32.3, 37.6);
        o += walker(t, [[38.8, 39.9, CT[55]], [40.0, 41.1, CT[55]], [41.2, 42.3, CT[55]]], CN[5], 38.5, 43.0);
        /* i cartellini in basso */
        const pl = (s, col, a, b) => ({ s, col, op: env(t, a, b, 0.4) * c12 });
        o += pills(340, [pl('da 3 si raggiunge solo {3, 4}', C.hi, 14.6, 16.6)]) + pills(340, [pl('da 5 si raggiunge solo 5', C.hi, 18.2, 19.6)]);
        const nr = env(t, 45.2, 48.8, 0.4) * c12;
        o += on(nr, pills(340, [{ s: 'tre classi: la catena non è irriducibile', icon: 'no', col: NO, op: nr, u: p(t, 45.6, 46.4, E.lin) }]));
        o += pills(340, [pl('{1, 2} non è chiusa: da qui si esce', C.A, 30.0, 32.4)]) + pills(340, [pl('{3, 4} è chiusa: da qui non si esce', C.B, 35.0, 38.4)]) + pills(340, [pl('{5} è chiusa e 5 è assorbente: *p*_{55} = 1', C.C, 40.4, 43.6)]);
      }

      /* capitolo 3: il meteo (una sola classe) e il massimo di un dado a 4 facce (quattro classi) */
      const m0 = 49.4, d0 = 55.0, mt = env(t, m0, d0 + 0.2, 0.5), dd = env(t, d0, 62.6, 0.5);
      if (mt > 0.004) {
        const u = (a, d) => p(t, m0 + a, m0 + a + d, E.io), cm = p(t, m0 + 3.6, m0 + 4.4);
        [1, 2].forEach((k) => (o += nd(WN[k], k, { r: WR, sc: p(t, m0 + 0.4 + 0.4 * k, m0 + 1.1 + 0.4 * k, E.back), op: mt, col: C.A, fo: 0.3 * cm })));
        o += on(mt, tx(WN[1][0], 250, 'sole', { ff: SANS, size: 19, fill: C.soft, op: mt * p(t, m0 + 1.2, m0 + 1.8) }) + tx(WN[2][0], 250, 'pioggia', { ff: SANS, size: 19, fill: C.soft, op: mt * p(t, m0 + 1.2, m0 + 1.8) }));
        [['12', 1.6], ['21', 2.1], ['11', 2.6], ['22', 3.0]].forEach(([k, a]) => {
          o += edge(WC[k], u(a, 0.7), cm > 0.5 ? C.A : C.soft, mt, 2.4);
          o += elab(WLAB[k][0], WLAB[k][1], p(t, m0 + a + 0.55, m0 + a + 1.1) * mt);
        });
        const cp = p(t, m0 + 3.6, m0 + 4.5) * mt;
        o += on(cp, capsule(122, 126, 518, 268, C.A, cp, 0, 0) + tx(320, 120, 'una sola classe', { size: 24, fill: C.A, op: cp }));
        const pr = p(t, m0 + 4.1, m0 + 4.9) * mt;
        o += on(pr, pills(334, [{ s: 'una sola classe: la catena è irriducibile', icon: 'ok', col: OK, op: pr, u: p(t, m0 + 4.4, m0 + 5.2, E.lin) }]));
      }
      if (dd > 0.004) {
        const q = (a, d) => p(t, d0 + a, d0 + a + d);
        [1, 2, 3, 4].forEach((k) => {
          const cl = k === 4 ? q(4.9, 0.8) : 0, nc = k === 4 ? 0 : q(4.3, 0.8);
          const u = q(0.4 + 0.1 * k, 0.8) * dd;
          o += on(u, capsule(DN[k][0] - 44, DN[k][1] - 44, DN[k][0] + 44, DN[k][1] + 44, k === 4 ? C.C : C.B, u, cl, nc));
          o += on(u, tx(DN[k][0], 268, '{' + k + '}', { size: 22, fill: k === 4 ? C.C : C.B, op: u * q(3.4, 0.6) }));
        });
        [1, 2, 3, 4].forEach((k) => (o += nd(DN[k], k, { sc: p(t, d0 + 0.2 + 0.25 * k, d0 + 0.9 + 0.25 * k, E.back), op: dd, col: k === 4 ? C.C : C.B, fo: 0.28 * q(2.8, 0.8) })));
        [['12', 1.7], ['23', 2.1], ['34', 2.5], ['11', 2.9], ['22', 3.1], ['33', 3.3], ['44', 3.5]].forEach(([k, a]) => {
          const c = DC[k];
          o += edge(c, p(t, d0 + a, d0 + a + 0.7, E.io), C.soft, dd, 2.4);
          const pos = k[0] === k[1] ? polar(DN[+k[0]], -Math.PI / 2, NR + 30 + 18) : labAt(c, -18);
          if (DLAB[k]) o += elab(pos, DLAB[k], p(t, d0 + a + 0.55, d0 + a + 1.1) * dd);
        });
        [['21', 4.4], ['32', 4.7], ['43', 5.0]].forEach(([k, a]) => {
          const w = q(a, 0.6) * dd, m = labAt(DG[k], 0);
          o += dashed(DG[k], C.soft, w * 0.8) + on(w, cross(m[0], m[1] + 8, 20, p(t, d0 + a + 0.2, d0 + a + 0.7, E.lin), { op: w }));
        });
        const pr = q(5.6, 0.8) * dd;
        o += on(pr, pills(334, [{ s: 'solo {4} è chiusa: 4 è assorbente, *p*_{44} = 1', col: C.C, op: pr }]));
      }
      return o;
    },
  });

  /* ======================================================================
     5.14 · Il periodo: il quadrato di quattro piazze, poi la strada in diagonale, poi come si calcola
     ====================================================================== */
  const PN = { 1: [130, 122], 2: [290, 122], 3: [290, 214], 4: [130, 214] }; // le piazze
  const PGC = { 1: C.A, 2: C.B, 3: C.A, 4: C.B }; // gruppo di ogni piazza: {1, 3} blu, {2, 4} arancio
  const PX = (n) => 150 + 36 * n, PY1 = 262, PY2 = 326; // colonne dei passi e quote delle due righe
  const PW1 = [1, 2, 1, 4, 3, 2, 1, 4, 1, 2, 3, 4, 1]; // la prima passeggiata: la piazza a ogni passo n = 0..12
  const PW2 = [1, 2, 3, 1, 3, 4, 1, 2, 1]; // la seconda, con la diagonale
  const PST = (a, b) => edgeC(PN[a], PN[b], 0, 22); // strada fra due piazze (da bordo a bordo)
  const PTK = (a, b) => edgeC(PN[a], PN[b], 0, 0, 0); // percorso della pedina (da centro a centro)
  const PB = { 1: [428, 152], 2: [578, 152] }; // i due gruppi di piazze
  const pbox = (B, col, lab, a = {}) => {
    const { op = 1, ring = 0 } = a;
    return g({ op }, rect(B[0] - 40, B[1] - 26, 80, 52, { rx: 14, fill: C.paper, stroke: col, sw: 2 }) + rect(B[0] - 40, B[1] - 26, 80, 52, { rx: 14, fill: col, fo: 0.16 }) + (ring > 0.01 ? rect(B[0] - 44, B[1] - 30, 88, 60, { rx: 17, stroke: C.hi, sw: 3.6, so: ring }) : '') + tx(B[0], B[1] + 8, lab, { size: 22 }));
  };
  const BC12 = edgeC(PB[1], PB[2], -24, 0, 0), BC21 = edgeC(PB[2], PB[1], -24, 0, 0);
  const pgr = (c) => { // freccia fra le due scatole: sotto-curva fra u = 0,3 e u = 0,7
    const a = cub(c, 0.3), b = cub(c, 0.7), m1 = cub(c, 0.43), m2 = cub(c, 0.57);
    return [a, m1, m2, b];
  };
  const PGA = pgr(BC12), PGB = pgr(BC21);
  const PLB = loopC([PB[1][0], PB[1][1] - 4], -Math.PI / 2, 30, 22);
  /* la piazza in cui si trova la pedina al tempo t, per una passeggiata w che parte a t0 con un passo ogni dt */
  const pcur = (t, w, t0, dt) => w[clamp(Math.floor((t - t0) / dt + 1e-9), 0, w.length - 1)];
  const pwalker = (t, w, t0, dt, a, b) => {
    const legs = [];
    for (let k = 1; k < w.length; k++) legs.push([t0 + dt * (k - 1), t0 + dt * k - 0.08, PTK(w[k - 1], w[k])]);
    return walker(t, legs, PN[w[0]], a, b);
  };
  /* le caselle del primo rigo: la piazza a ogni passo, colorata per gruppo */
  const prow1 = (t, w, t0, dt, colAt, op) => {
    let s = '';
    for (let k = 0; k < w.length; k++) {
      const ta = k === 0 ? t0 - 0.5 : t0 + dt * k - 0.08, u = p(t, ta, ta + 0.4, E.back);
      if (u <= 0.002) continue;
      const col = PGC[w[k]], ca = colAt(ta);
      s += tile(PX(k), PY1, 32, w[k], { op: op * Math.min(1, u * 2), sc: u, size: 20, veil: ca > 0.01 ? col : undefined, vo: 0.36 * ca, ring: w[k] === 1 && k > 0 ? C.hi : undefined });
    }
    return s;
  };
  /* le caselle del secondo rigo: i passi n in cui si può essere di nuovo in 1 (accese) o no (croce) */
  const prow2 = (t, lit, cr, op) => {
    let s = '';
    for (let n = 1; n <= 12; n++) {
      const l = lit(n), x = cr(n);
      s += tile(PX(n), PY2, 32, n, { op, size: 18, veil: C.hi, vo: 0.88 * l, tc: l > 0.5 ? C.ink : C.soft, stroke: C.soft, sw: 1.4 });
      if (x > 0.004) s += cross(PX(n), PY2, 22, x, { op: op * x });
    }
    return s;
  };

  PV.add('periodomk', {
    sec: '5.14',
    short: 'Il periodo',
    title: 'Il periodo di una classe: il quadrato di quattro piazze e la strada in diagonale',
    alt: 'Animazione: un turista cammina sul quadrato di quattro piazze alternando le piazze blu {1, 3} e arancioni {2, 4}, quindi si torna in 1 solo dopo un numero pari di passi e il periodo (MCD dei tempi di ritorno) è 2; con la strada in diagonale fra 1 e 3 compare il giro 1 → 2 → 3 → 1 di tre passi, i tempi di ritorno diventano tutti i numeri da 2 in su, MCD(2, 3) = 1 e la catena è aperiodica. Infine tre regole: un cappio dà periodo 1, tre gruppi in cerchio periodo 3, altrimenti l’MCD delle lunghezze dei cicli.',
    dur: 61,
    poster: 22,
    chap: [[0, 'Il quadrato: periodo 2'], [24, 'La strada in diagonale'], [43, 'Come si calcola']],
    caps: [
      [0, 'Un turista gira fra quattro piazze, lungo le strade del quadrato. A ogni passo ne sceglie una a caso.'],
      [7, 'Le piazze 1 e 3 sono blu, la 2 e la 4 arancioni: a ogni passo il turista cambia colore.'],
      [13.5, 'Perciò in 1 si torna solo dopo 2, 4, 6, … passi: mai dopo un numero dispari.'],
      [19.5, 'Il periodo è il massimo comun divisore dei tempi di ritorno: qui MCD(2, 4, 6, …) = 2.'],
      [24, 'Riapri la strada fra 1 e 3: nasce il giro 1 → 2 → 3 → 1, che riporta in 1 dopo 3 passi.'],
      [31, 'Ora si può tornare in 1 anche dopo un numero dispari di passi: 3, e poi 5 = 2 + 3, 7 = 2 + 2 + 3…'],
      [38.5, 'Il MCD di 2 e 3 è 1: il periodo scende a 1 e la catena è aperiodica.'],
      [43, 'Come si calcola? Se c’è un cappio, *p*_{ii} > 0, si torna in un passo: periodo 1.'],
      [48.4, 'Se gli stati stanno in *d* gruppi in cerchio, con frecce solo da un gruppo al successivo, il periodo è *d*.'],
      [55.2, 'Altrimenti si elencano le lunghezze dei cicli: 3 e 4 danno MCD(3, 4) = 1.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 23.6, 'Il quadrato di quattro piazze', 'il turista cambia gruppo a ogni passo') + heading(t, 24.3, 42.4, 'Una strada in diagonale', 'un nuovo ciclo, di lunghezza 3') + heading(t, 43.1, 61.4, 'Come si calcola il periodo', 'tre regole, dal grafo');
      const c12 = 1 - fd(t, 42.2, 43.0);
      if (c12 > 0.004) {
        const w1op = 1 - fd(t, 24.0, 24.7), w2op = fd(t, 24.7, 25.2);
        /* le strade e le piazze */
        const sd = [['12', 2.6], ['23', 3.0], ['34', 3.4], ['14', 3.8]];
        sd.forEach(([k, t0]) => (o += path(cubD(PST(+k[0], +k[1])), { stroke: C.soft, sw: 4, so: 0.8, lc: 'round', ...draw(p(t, t0, t0 + 0.6, E.io)), op: c12 })));
        const dg = p(t, 24.6, 25.6, E.io), dgh = bump(t, 24.6, 1.6);
        o += glow(PST(1, 3), C.hi, dgh * c12) + (dg > 0.002 ? path(cubD(PST(1, 3)), { stroke: C.soft, sw: 4, so: 0.8, lc: 'round', ...draw(dg), op: c12 }) : '');
        const ca = p(t, 7.0, 8.0);
        for (let k = 1; k <= 4; k++) o += nd(PN[k], k, { r: 22, size: 22, sc: p(t, 0.8 + 0.35 * (k - 1), 1.5 + 0.35 * (k - 1), E.back), op: c12, col: PGC[k], fo: 0.34 * ca });
        /* i due gruppi di piazze */
        const gp = p(t, 8.0, 9.2) * c12;
        if (gp > 0.004) {
          const cur = t < 24.5 ? pcur(t, PW1, 4.8, 0.55) : pcur(t, PW2, 25.6, 0.6);
          const hb = (k) => (PGC[cur] === (k === 1 ? C.A : C.B) ? 1 : 0), sm = (k) => fd(t, 0, 0) + hb(k);
          o += pbox(PB[1], C.A, '{1, 3}', { op: gp, ring: hb(1) }) + pbox(PB[2], C.B, '{2, 4}', { op: gp, ring: hb(2) });
          o += edge(PGA, p(t, 8.6, 9.4), C.soft, gp, 2.2) + edge(PGB, p(t, 8.9, 9.7), C.soft, gp, 2.2);
          o += tx(503, 198, 'a ogni passo si cambia gruppo', { ff: SANS, size: 17, fill: C.soft, op: gp * (1 - fd(t, 23.6, 24.4)) });
          const lp = p(t, 26.4, 27.2) * c12;
          o += on(lp, edge(PLB, p(t, 26.4, 27.3), C.A, lp, 2.4) + tx(490, 112, '1 ↔ 3', { size: 22, fill: C.A, ta: 'start', op: lp }));
        }
        /* la pedina e il primo rigo */
        o += pwalker(t, PW1, 4.8, 0.55, 4.4, 12.0) + pwalker(t, PW2, 25.6, 0.6, 25.2, 31.6);
        const g1 = (ta) => p(t, 7.0, 8.0);
        o += prow1(t, PW1, 4.8, 0.55, g1, c12 * w1op) + prow1(t, PW2, 25.6, 0.6, () => 1, c12 * w2op);
        const lb1 = p(t, 4.4, 5.2) * c12;
        o += on(lb1, tx(74, PY1 + 7, 'piazza', { ff: SANS, size: 17, fill: C.soft, op: lb1 }) + tx(76, PY2 - 4, 'ritorno', { ff: SANS, size: 17, fill: C.soft, op: lb1 * p(t, 11.6, 12.4) }) + tx(76, PY2 + 16, 'in 1 a *n*:', { ff: SANS, size: 17, fill: C.soft, op: lb1 * p(t, 11.6, 12.4) }));
        /* il secondo rigo: dove si può tornare in 1 */
        const r2 = p(t, 11.6, 12.4) * c12;
        if (r2 > 0.004) {
          const ret1 = [2, 6, 8, 12], ret2 = [3, 6, 8];
          const lit = (n) => {
            let l = 0;
            if (ret1.includes(n)) l = Math.max(l, p(t, 12.3 + 0.35 * ret1.indexOf(n), 12.8 + 0.35 * ret1.indexOf(n)) * (1 - 0));
            if (n % 2 === 0) l = Math.max(l, p(t, 13.8 + 0.28 * (n / 2), 14.3 + 0.28 * (n / 2)));
            if (n % 2 === 1 && n >= 3) l = Math.max(l, p(t, 27.3 + (n === 3 ? 0 : 4.2 + 0.9 * ((n - 5) / 2)), 28.0 + (n === 3 ? 0 : 4.2 + 0.9 * ((n - 5) / 2))));
            return l;
          };
          const cr = (n) => (n % 2 === 1 ? p(t, 16.0 + 0.3 * ((n - 1) / 2), 16.5 + 0.3 * ((n - 1) / 2), E.lin) * (1 - fd(t, 24.3, 25.0)) * (n >= 3 ? 1 : 1) : 0);
          o += prow2(t, lit, cr, r2);
        }
        /* le etichette che spiegano le somme */
        const sm = (n, s, a, b) => { const u = env(t, a, b, 0.4) * c12; return on(u, tx(PX(n), PY2 - 24, s, { ff: SANS, size: 17, fill: C.ink, op: u })); };
        o += sm(5, '2 + 3', 32.2, 35.4) + sm(7, '2 + 2 + 3', 33.5, 36.6);
        /* i cartellini */
        const pl = (s, col, a, b, icon) => ({ s, col, icon, op: env(t, a, b, 0.4) * c12, u: p(t, a + 0.3, a + 1.1, E.lin) });
        o += pills(226, [pl('MCD(2, 4, 6, …) = 2', C.hi, 19.8, 23.6)], 503);
        o += pills(226, [pl('MCD(2, 3) = 1', OK, 38.6, 42.2, 'ok')], 503);
      }

      /* capitolo 3: tre regole su tre piccoli grafi */
      const c3 = fd(t, 43.2, 43.8);
      if (c3 > 0.004) {
        const ttl = (x, s, t0) => { const u = p(t, t0, t0 + 0.6) * c3; return on(u, tx(x, 106, s, { size: 22, op: u })); };
        const res = (x, s, t0, col, icon) => { const u = p(t, t0, t0 + 0.7) * c3; return on(u, pills(332, [{ s, col, icon, op: u, u: p(t, t0 + 0.2, t0 + 0.9, E.lin) }], x)); };
        /* A: un cappio */
        const A = [107, 216];
        o += ttl(107, 'un cappio', 43.4);
        o += nd(A, '*i*', { r: 26, sc: p(t, 43.8, 44.5, E.back), op: c3, col: C.A, fo: 0.3 * p(t, 44.6, 45.4) });
        const LA = loopC(A, -Math.PI / 2, 26, 34), LAT = loopTok(A, -Math.PI / 2, 120);
        o += glow(LA, C.hi, Math.max(bump(t, 45.6, 1.0), bump(t, 46.7, 1.0)) * c3) + edge(LA, p(t, 44.4, 45.2, E.io), C.A, c3, 2.6);
        o += on(p(t, 45.0, 45.7) * c3, tx(A[0], 144, '*p*_{ii} > 0', { size: 22, fill: C.A, op: p(t, 45.0, 45.7) * c3 }));
        o += walker(t, [[45.6, 46.6, LAT], [46.7, 47.7, LAT]], A, 45.4, 48.4);
        o += res(107, 'periodo 1', 46.6, C.A);
        /* B: d gruppi in cerchio (qui d = 3) */
        const BG = [[320, 152], [369, 236], [271, 236]], BCOL = [C.A, C.B, C.C];
        o += ttl(320, 'gruppi in cerchio', 48.6);
        BG.forEach((c, k) => {
          const u = p(t, 49.0 + 0.3 * k, 49.7 + 0.3 * k, E.back);
          if (u > 0.002) o += g({ tf: T(c[0], c[1], u), op: c3 }, circ(0, 0, 25, { fill: C.paper, stroke: BCOL[k], sw: 2 }) + circ(0, 0, 25, { fill: BCOL[k], fo: 0.2 }) + circ(-8, 0, 6, { fill: C.paper, stroke: C.soft, sw: 1.8 }) + circ(8, 0, 6, { fill: C.paper, stroke: C.soft, sw: 1.8 }));
        });
        const BE = [edgeC(BG[0], BG[1], -14, 25), edgeC(BG[1], BG[2], -14, 25), edgeC(BG[2], BG[0], -14, 25)];
        BE.forEach((c, k) => (o += edge(c, p(t, 50.2 + 0.4 * k, 50.9 + 0.4 * k, E.io), C.soft, c3, 2.4)));
        const BT = [edgeC(BG[0], BG[1], -14, 0, 0), edgeC(BG[1], BG[2], -14, 0, 0), edgeC(BG[2], BG[0], -14, 0, 0)];
        o += walker(t, [[51.8, 52.6, BT[0]], [52.7, 53.5, BT[1]], [53.6, 54.4, BT[2]], [54.5, 55.3, BT[0]]], BG[0], 51.5, 56.0);
        const lap = p(t, 54.2, 54.6) * c3;
        o += on(lap, tx(320, 120, '3 passi per giro', { ff: SANS, size: 17, fill: C.ink, op: lap * (1 - fd(t, 55.0, 55.5)) }));
        o += res(320, 'periodo 3', 54.6, C.B);
        /* C: i cicli che passano da 1 */
        const CP = { 1: [475, 218], 2: [533, 160], 3: [591, 218], 4: [533, 276] };
        o += ttl(533, 'MCD dei cicli', 55.2);
        for (let k = 1; k <= 4; k++) o += nd(CP[k], k, { r: 17, size: 20, sc: p(t, 55.5 + 0.2 * k, 56.2 + 0.2 * k, E.back), op: c3, col: C.soft, fo: 0.1 });
        const CE2 = { 12: edgeC(CP[1], CP[2], 0, 17), 23: edgeC(CP[2], CP[3], 0, 17), 34: edgeC(CP[3], CP[4], 0, 17), 41: edgeC(CP[4], CP[1], 0, 17), 31: edgeC(CP[3], CP[1], 0, 17) };
        [['12', 56.2], ['23', 56.45], ['31', 56.7], ['34', 56.95], ['41', 57.2]].forEach(([k, t0]) => (o += edge(CE2[k], p(t, t0, t0 + 0.5, E.io), C.soft, c3, 2.2)));
        const cA = Math.max(0, bump(t, 57.5, 1.7)), cB = Math.max(0, bump(t, 59.0, 1.9));
        o += glow(CE2[12], C.A, cA) + glow(CE2[23], C.A, cA) + glow(CE2[31], C.A, cA) + glow(CE2[12], C.B, cB) + glow(CE2[23], C.B, cB) + glow(CE2[34], C.B, cB) + glow(CE2[41], C.B, cB);
        const k2 = (a, b) => edgeC(CP[a], CP[b], 0, 0, 0);
        o += walker(t, [[57.5, 57.9, k2(1, 2)], [57.9, 58.3, k2(2, 3)], [58.3, 58.8, k2(3, 1)], [59.0, 59.4, k2(1, 2)], [59.4, 59.8, k2(2, 3)], [59.8, 60.2, k2(3, 4)], [60.2, 60.6, k2(4, 1)]], CP[1], 57.3, 61.0);
        const l3 = p(t, 57.6, 58.2) * c3, l4 = p(t, 59.1, 59.7) * c3;
        o += on(l3, tx(533, 207, '3', { size: 24, fill: C.A, op: l3 })) + on(l4, tx(533, 252, '4', { size: 24, fill: C.B, op: l4 }));
        o += res(533, 'MCD(3, 4) = 1', 60.0, OK, 'ok');
      }
      return o;
    },
  });

  /* ======================================================================
     5.15 · Stati ricorrenti e transitori: f_1 = 9/16, il numero di visite, un confronto con uno stato ricorrente
     ====================================================================== */
  const RN = { 1: [136, 158], 2: [280, 158], 3: [480, 116], 4: [480, 222], 5: [350, 240] }; // la stessa catena, un po' più bassa e piatta
  const RM = mk5(RN), RC = RM.C, RT = RM.K;
  const RLAB = {
    11: [polar(RN[1], Math.PI, NR + 30 + 24), '1/2'],
    12: [labAt(RC[12], -17), '1/4'],
    21: [labAt(RC[21], -17), '1/4'],
    15: [labAt(RC[15], 17), '1/4'],
    25: [labAt(RC[25], -19), '1/2'],
    23: [labAt(RC[23], -17), '1/4'],
    34: [labAt(RC[34], 17), '1'],
    43: [labAt(RC[43], 17), '1'],
    55: [polar(RN[5], 0, NR + 30 + 22), '1'],
  };
  const RBX = 80, RBW = 480, RBY = 292, RBH = 26; // la barra della probabilità 1: ritorna / non ritorna
  const RSEG = [[0, 1 / 2, C.A, 0.85, 9.0, 10.6, '1/2'], [1 / 2, 9 / 16, C.A, 0.5, 15.2, 15.9, ''], [9 / 16, 3 / 4, C.B, 0.5, 18.0, 18.8, '3/16'], [3 / 4, 1, C.B, 0.85, 20.8, 21.6, '1/4']];
  const RA2 = 25.5, RA3 = 44.5; // inizio del capitolo 2 e del capitolo 3
  /* 60 partenze da 1 simulate (numero N di visite a 1, contando la partenza): si cerca, in modo deterministico, una serie vicina ai valori teorici */
  const RSIM = (() => {
    const mk = (S) => {
      const a = [];
      for (let i = 0; i < 60; i++) {
        let n = 1;
        while (n < 9 && rnd(S + 97 * i + n) < 9 / 16) n++;
        a.push(n);
      }
      return a;
    };
    let best = null, bd = 1e9;
    for (let S = 1; S < 3000; S += 7) {
      const a = mk(S), ret = a.filter((v) => v > 1).length / 60, mean = a.reduce((x, y) => x + y, 0) / 60;
      let d = Math.abs(ret - 9 / 16) * 40 + Math.abs(mean - 16 / 7) * 12;
      for (let k = 1; k <= 8; k++) d += Math.abs(a.filter((v) => v === k).length - 60 * (7 / 16) * (9 / 16) ** (k - 1)) * 0.5;
      if (Math.max(...a) <= 8 && d < bd) { bd = d; best = a; }
    }
    return best;
  })();
  const RST = (i) => RA2 + 7.0 + (i < 12 ? 0.22 * i : 2.64 + 0.08 * (i - 12)); // istante in cui la partenza i cade nel suo posto
  const RHX = (k) => 100 + 56 * (k - 1), RHB = 288, RHS = 6.2; // istogramma: colonna di k visite, base, pixel per partenza
  const RPK = (k) => (7 / 16) * (9 / 16) ** (k - 1); // probabilità teorica di k visite

  PV.add('ricorrenzamk', {
    sec: '5.15',
    short: 'Ricorrenti e transitori',
    title: 'Stati ricorrenti e transitori: la probabilità di ritorno e il numero di visite',
    alt: 'Animazione: sulla catena a cinque stati una pedina parte da 1 e ritorna subito con probabilità 1/2, passando da 2 con 1/4 × 1/4 = 1/16, altrimenti non torna mai più: una barra di lunghezza 1 si riempie e dà f_1 = 9/16 < 1, stato transitorio. Una simulazione di 60 partenze mostra che il numero di visite a 1 è geometrico, di media 16/7 ≈ 2,29, e infine lo stato 3, da cui si torna sempre (f = 1), viene visitato infinite volte (ricorrente) mentre 1 si lascia per sempre dopo un numero finito di visite.',
    dur: 60,
    poster: 23.5,
    chap: [[0, 'La probabilità di ritorno'], [RA2, 'Quante visite a 1'], [RA3, 'Ricorrente o transitorio']],
    caps: [
      [0, 'Dopo aver lasciato uno stato, ci si torna di sicuro? La probabilità di ritorno *f*_1 è quella di tornare in 1 almeno una volta.'],
      [8.5, 'Da 1, con probabilità 1/2 si resta in 1: ritorno immediato.'],
      [13, 'Con 1/4 si va in 2, e da 2 si torna in 1 solo con probabilità 1/4: in tutto 1/4 × 1/4 = 1/16.'],
      [19.5, 'Con 1/4 si va in 5 e non si torna più. Quindi *f*_1 = 9/16 < 1: lo stato 1 è transitorio.'],
      [RA2, 'Ogni ritorno in 1 ricomincia da capo, quindi tornare almeno *k* volte ha probabilità (9/16)*^k*: il numero di visite è geometrico.'],
      [RA2 + 7, 'Simuliamo 60 partenze da 1: ogni blocco è una partenza, messa nella colonna del suo numero di visite.'],
      [RA2 + 13.8, 'I ritorni sono circa 9/16 e le visite sono in media 1/(1 − 9/16) = 16/7 ≈ 2,29.'],
      [RA3, 'Da 3 si va in 4 e da 4 si torna in 3: si ritorna sempre, *f*_3 = 1, infinite volte. Lo stato 3 è ricorrente.'],
      [RA3 + 7.5, 'Se *f**_i* = 1 lo stato è ricorrente; se *f**_i* < 1 è transitorio, e dopo un tempo finito la catena lo lascia per sempre.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, RA2 - 0.9, 'Si ritorna nello stato di partenza?', 'la probabilità di ritorno *f*_1, partendo da 1') + heading(t, RA2 - 0.2, RA3 - 0.6, 'Quante visite a 1?', 'ogni ritorno ricomincia da capo: *P*(*N* ≥ *k* + 1) = (9/16)*^k*') + heading(t, RA3 + 0.1, 60.4, 'Ricorrente o transitorio?', 'lo stesso grafo, due stati di partenza');
      const g1 = 1 - fd(t, RA2 - 1.1, RA2 - 0.3);

      /* il grafo (capitoli 1 e 3) */
      const gr = Math.max(g1, fd(t, RA3 + 0.1, RA3 + 1.0));
      if (gr > 0.004) {
        CORD.forEach((k, i) => {
          const t0 = 3.0 + 0.4 * i, u = t < 30 ? p(t, t0, t0 + 0.7, E.io) : 1;
          const hl = k === '11' ? bump(t, 8.8, 1.0) : k === '12' ? Math.max(bump(t, 13.2, 1.0), bump(t, 16.4, 0.8)) : k === '21' ? bump(t, 14.4, 1.0) : k === '23' ? bump(t, 17.3, 1.0) : k === '15' ? bump(t, 19.9, 1.1) : 0;
          o += glow(RC[k], C.hi, hl * g1);
          o += edge(RC[k], u, C.soft, gr, 2.4);
          o += elab(RLAB[k][0], RLAB[k][1], t < 30 ? p(t, t0 + 0.55, t0 + 1.1) * gr * (1 - fd(t, 22.6, 23.4)) : 0);
        });
        for (let k = 1; k <= 5; k++) {
          const u = t < 30 ? p(t, 0.8 + 0.3 * (k - 1), 1.5 + 0.3 * (k - 1), E.back) : 1;
          const ring = (k === 1 && ((t > 5.4 && t < 8.6) || (t > RA3 + 0.7 && t < RA3 + 5.8))) || (k === 3 && t > RA3 + 0.7) ? C.hi : undefined;
          o += nd(RN[k], k, { sc: u, op: gr, ring: ring && gr > 0.9 ? ring : undefined });
        }
        const st = env(t, 5.4, 8.6, 0.4) * g1;
        o += on(st, tx(RN[1][0], RN[1][1] + 56, 'si parte da 1', { ff: SANS, size: 17, fill: C.soft, op: st }));
        /* le pedine del capitolo 1 */
        o += walker(t, [[8.8, 9.8, RT[11]]], RN[1], 8.5, 10.3);
        o += walker(t, [[13.2, 14.2, RT[12]], [14.4, 15.4, RT[21]]], RN[1], 12.9, 16.0);
        o += walker(t, [[16.4, 17.2, RT[12]], [17.3, 18.3, RT[23]]], RN[1], 16.1, 19.0);
        o += walker(t, [[19.9, 20.9, RT[15]]], RN[1], 19.6, 21.6);
        /* le pedine del capitolo 3: A parte da 1 (transitorio), B da 3 (ricorrente) */
        const a0 = RA3 + 0.8;
        const legA = [[a0 + 0.9, a0 + 1.9, RT[11]], [a0 + 2.1, a0 + 2.9, RT[12]], [a0 + 3.0, a0 + 3.8, RT[21]], [a0 + 4.0, a0 + 5.0, RT[15]]];
        const legB = [];
        for (let k = 0; k < 15; k++) legB.push([a0 + 0.9 + 0.9 * k, a0 + 1.7 + 0.9 * k, k % 2 ? RT[43] : RT[34]]);
        o += walker(t, legA, RN[1], a0 + 0.2, a0 + 5.5, C.hi) + walker(t, legB, RN[3], a0 + 0.2, 60.4, C.hi);
      }

      /* capitolo 1: la barra della probabilità 1 */
      const b1 = fd(t, 5.4, 6.2) * g1;
      if (b1 > 0.004) {
        o += rect(RBX, RBY, RBW, RBH, { fill: C.paper, stroke: C.ink, sw: 1.8, op: b1 });
        RSEG.forEach(([a, b, col, fo, ta, tb, lab], i) => {
          const u = p(t, ta, tb, E.io), x0 = RBX + RBW * a, w = RBW * (b - a) * u;
          if (w < 0.3) return;
          o += rect(x0, RBY, w, RBH, { fill: col, fo, stroke: C.paper, sw: 1.2, op: g1 });
          if (lab && u > 0.9) o += tx(x0 + (RBW * (b - a)) / 2, RBY + 19, lab, { ff: SANS, size: 17, fill: C.paper, fw: 700, op: p(u, 0.9, 1) * g1 });
        });
        o += rect(RBX, RBY, RBW, RBH, { stroke: C.ink, sw: 1.8, op: b1 });
        const b16 = p(t, 15.7, 16.3) * g1, tg1 = p(t, 10.6, 11.2) * g1, tg2 = p(t, 18.8, 19.4) * g1;
        o += on(b16, tx(RBX + RBW * (17 / 32), RBY - 8, '1/16', { ff: SANS, size: 17, fill: C.A, op: b16 }));
        o += on(tg1, tx(RBX + 100, RBY - 8, 'si torna', { ff: SANS, size: 17, fill: C.A, op: tg1 }));
        o += on(tg2, tx(RBX + RBW * 0.82, RBY - 8, 'non si torna', { ff: SANS, size: 17, fill: C.B, op: tg2 }));
        const pf = p(t, 21.8, 22.6) * g1;
        o += on(pf, pills(342, [{ s: '*f*_1 = 1/2 + 1/16 = 9/16 < 1: stato transitorio', col: C.hi, op: pf }]));
      }

      /* capitolo 2a: la scala delle visite (ogni ritorno ricomincia da capo) */
      const ld = env(t, RA2 + 0.2, RA2 + 7.1, 0.5);
      if (ld > 0.004) {
        const LX = (k) => 110 + 110 * (k - 1), LY = 168, q = (a, d) => p(t, RA2 + a, RA2 + a + d);
        const LP = ['1', '9/16', '(9/16)^{2}', '(9/16)^{3}', '(9/16)^{4}'];
        o += tx(44, LY + 6, 'visita', { ff: SANS, size: 17, fill: C.soft, op: ld * q(0.6, 0.6) });
        for (let k = 1; k <= 5; k++) {
          const ta = k <= 3 ? 1.8 + 0.9 * (k - 1) : 4.7 + 0.4 * (k - 4);
          o += nd([LX(k), LY], k, { sc: p(t, RA2 + 0.4 + 0.2 * k, RA2 + 1.0 + 0.2 * k, E.back), op: ld, col: C.A, fo: 0.25 });
          o += tx(LX(k), LY - 42, LP[k - 1], { size: 20, fill: C.A, op: ld * q(ta, 0.5) });
        }
        for (let k = 1; k <= 4; k++) {
          const c = edgeC([LX(k), LY], [LX(k + 1), LY], 0, 24), ta = 1.0 + 0.25 * k;
          o += edge(c, q(ta, 0.6), C.A, ld, 2.4) + elab([(LX(k) + LX(k + 1)) / 2, LY - 20], '9/16', q(ta + 0.5, 0.5) * ld, 18, C.A);
        }
        for (let k = 1; k <= 5; k++) {
          const ta = k === 3 ? 3.9 : 5.0 + 0.3 * (k < 3 ? k - 1 : k - 4);
          const c = edgeC([LX(k), LY], [LX(k), LY + 76], 0, 24, 0);
          o += edge(c, q(ta, 0.6), C.B, ld, 2.4) + elab([LX(k) + 24, LY + 52], '7/16', q(ta + 0.4, 0.5) * ld, 18, C.B) + on(q(ta + 0.6, 0.4) * ld, tx(LX(k), LY + 104, '*N* = ' + k, { size: 22, fill: C.B, op: q(ta + 0.6, 0.4) * ld }));
        }
        const e12 = edgeC([LX(1), LY], [LX(2), LY], 0, 0, 0), e23 = edgeC([LX(2), LY], [LX(3), LY], 0, 0, 0), x3 = edgeC([LX(3), LY], [LX(3), LY + 76], 0, 0, 0);
        o += walker(t, [[RA2 + 1.9, RA2 + 2.6, e12], [RA2 + 2.8, RA2 + 3.5, e23], [RA2 + 3.9, RA2 + 4.6, x3]], [LX(1), LY], RA2 + 1.6, RA2 + 6.8, C.hi);
        o += g({ op: ld }, [1, 2, 3].map((k) => { const b = bump(t, RA2 + (k === 1 ? 1.5 : k === 2 ? 2.6 : 3.5), 0.9); return b > 0.01 ? circ(LX(k), LY, NR + 2, { stroke: C.hi, sw: 3.6, so: b }) : ''; }).join(''));
      }

      /* capitolo 2b: simulazione di 60 partenze da 1 */
      const c2 = env(t, RA2 + 6.6, RA3 - 0.4, 0.6);
      if (c2 > 0.004) {
        const ax = fd(t, RA2 + 6.8, RA2 + 7.6) * c2;
        o += ln(78, RHB, 516, RHB, { stroke: C.soft, sw: 1.8, op: ax });
        for (let k = 1; k <= 8; k++) o += tx(RHX(k), RHB + 23, k, { ff: SANS, size: 17, fill: C.soft, op: ax });
        o += tx(526, RHB + 23, 'visite *N*', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: ax });
        o += rect(78, 98, 14, 14, { rx: 3, fill: C.B, fo: 0.85, op: ax }) + tx(98, 111, 'non ritornano', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: ax });
        o += rect(240, 98, 14, 14, { rx: 3, fill: C.A, fo: 0.85, op: ax }) + tx(260, 111, 'ritornano', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: ax });
        const nrun = RSIM.filter((v, i) => RST(i) + 0.3 <= t).length;
        /* i profili attesi (tratteggiati), che crescono con il numero di partenze */
        for (let k = 1; k <= 8; k++) {
          const hh = RHS * nrun * RPK(k);
          if (hh > 0.5) o += rect(RHX(k) - 22, RHB - hh, 44, hh, { stroke: C.ink, sw: 1.6, da: '5 4', op: 0.7 * c2 });
        }
        /* i blocchi: una partenza ciascuno */
        const cnt = Array(10).fill(0);
        RSIM.forEach((v, i) => {
          const ti = RST(i), u = p(t, ti, ti + 0.3, E.out);
          if (u <= 0.002) return;
          const k = v, slot = cnt[k]++, yy = RHB - RHS * (slot + 1), dy = -70 * (1 - u), fresh = bump(t, ti, 0.5);
          o += rect(RHX(k) - 22, yy + dy, 44, RHS - 1.2, { fill: fresh > 0.3 ? C.hi : k === 1 ? C.B : C.A, fo: 0.85, op: c2 * Math.min(1, u * 2) });
        });
        /* le cifre a destra: frazione di ritorni e media delle visite finora */
        const rr = fd(t, RA2 + 6.6, RA2 + 7.4) * c2;
        if (rr > 0.004 && nrun > 0) {
          const part = RSIM.slice(0, nrun), ret = part.filter((v) => v > 1).length / nrun, mean = part.reduce((x, y) => x + y, 0) / nrun;
          o += tx(578, 120, 'ritornano', { ff: SANS, size: 17, fill: C.soft, op: rr }) + tx(578, 154, nc(ret, 2), { size: 30, fill: C.A, op: rr }) + tx(578, 178, 'teoria 0,5625', { ff: SANS, size: 17, fill: C.soft, op: rr });
          o += tx(578, 218, 'visite in media', { ff: SANS, size: 17, fill: C.soft, op: rr }) + tx(578, 252, nc(mean, 2), { size: 30, fill: C.B, op: rr }) + tx(578, 276, 'teoria 2,29', { ff: SANS, size: 17, fill: C.soft, op: rr });
        }
        /* il fulcro nella media teorica 16/7 */
        const fu = p(t, RA2 + 13.4, RA2 + 14.4) * c2, xm = RHX(1) + 56 * (16 / 7 - 1);
        o += on(fu, path(`M${f(xm)} ${RHB + 2}l-8 14h16z`, { fill: C.hi, fo: 0.95, stroke: C.ink, sw: 1.5, op: fu }));
        const pf2 = p(t, RA2 + 14.6, RA2 + 15.4) * c2;
        o += on(pf2, pills(342, [{ s: '*N* ha media 1/(1 − 9/16) = 16/7 ≈ 2,29', col: C.hi, op: pf2 }]));
      }

      /* capitolo 3: i contatori delle visite */
      const c3 = fd(t, RA3 + 0.5, RA3 + 1.3);
      if (c3 > 0.004) {
        const a0 = RA3 + 0.8;
        const dotsAt = (x0, y, times, col, op) => times.map((ta, i) => { const u = p(t, ta, ta + 0.35, E.back); return u > 0.002 ? circ(x0 + 22 * i, y, 7 * u, { fill: col, stroke: C.ink, sw: 1.4, op }) : ''; }).join('');
        const vA = [a0 + 0.2, a0 + 1.9, a0 + 3.8], vB = [a0 + 0.2, ...Array.from({ length: 7 }, (_, j) => a0 + 2.6 + 1.8 * j)]; // gli istanti in cui la pedina A torna in 1 e la B in 3
        o += tx(60, 288, 'visite a 1', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: c3 }) + dotsAt(70, 310, vA, C.A, c3);
        o += tx(250, 288, 'visite a 3', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: c3 }) + dotsAt(260, 310, vB, C.B, c3);
        const fin = p(t, a0 + 5.2, a0 + 5.8) * c3;
        o += on(fin, tx(70 + 22 * 2 + 22, 316, 'poi basta', { size: 20, fill: C.A, ta: 'start', op: fin }));
        const inf = p(t, a0 + 13.0, a0 + 13.8) * c3;
        o += on(inf, tx(260 + 22 * 7 + 20, 318, '…', { size: 26, ta: 'start', op: inf }));
        const pa = p(t, RA3 + 7.6, RA3 + 8.4) * c3, pb = p(t, RA3 + 9.0, RA3 + 9.8) * c3;
        o += on(pa, pills(340, [{ s: '*f*_1 = 9/16 < 1: transitorio', col: C.A, op: pa }], 190));
        o += on(pb, pills(340, [{ s: '*f*_3 = 1: ricorrente', col: C.B, op: pb }], 480));
      }
      return o;
    },
  });

  /* ======================================================================
     5.19-5.20 · Ragionare sul primo passo: il dado fino al primo 6, il gioco vinci/perdi/rilanci, lo schema su più stati
     ====================================================================== */
  const PA2 = 24.8, PA3 = 44.6; // inizio dei capitoli 2 e 3
  const PU = 60, PBX = 140; // le barre: 60 pixel per lancio, a partire da x = 140
  /* la radice dell'albero del primo passo: cerchio con l'incognita */
  const proot = (x, y, lab, a = {}) => nd([x, y], lab, { r: 28, size: 30, col: C.A, fo: 0.25, ...a });

  PV.add('primopasso', {
    sec: '5.19–5.20',
    short: 'Ragionare sul primo passo',
    title: 'Ragionare sul primo passo: il dado fino al primo 6, il gioco con rilancio, le equazioni su più stati',
    alt: 'Animazione: si lancia un dado fino al primo 6, l’albero del primo lancio dà t = 1/6 × 1 + 5/6 × (1 + t) = 1 + 5/6 t e due barre di uguale lunghezza mostrano che t/6 = 1, cioè t = 6; poi il gioco in cui il 6 vince, 1 e 2 fanno perdere e 3, 4, 5 fanno rilanciare dà h = 1/6 + 1/2 h = 1/3, confermato da tre facce di cui una sola vince. Infine lo schema con più stati in gioco, un’equazione per ogni stato: h_i = Σ p_ij h_j + Σ p_ij e t_i = 1 + Σ p_ij t_j.',
    dur: 59,
    poster: 15,
    chap: [[0, 'Il dado fino al primo 6'], [PA2, 'Vinci, perdi o rilanci'], [PA3, 'Più stati, più equazioni']],
    caps: [
      [0, 'Lanci un dado finché esce un 6: quanti lanci servono in media? Sia *t* questo numero.'],
      [5.5, 'Con probabilità 1/6 esce il 6: un lancio e basta. Con 5/6 non esce: un lancio speso, e si riparte da capo.'],
      [12.3, 'Media delle medie: *t* = 1/6 × 1 + 5/6 × (1 + *t*) = 1 + 5/6 *t*.'],
      [17.5, '*t* è un lancio più 5/6 di sé stesso: tolto 5/6 di *t* da entrambe le parti resta *t*/6 = 1, cioè *t* = 6.'],
      [PA2, 'Un gioco col dado: vinci con il 6, perdi con 1 o 2, con 3, 4 o 5 rilanci. Con che probabilità vinci?'],
      [PA2 + 7, 'Sia *h* questa probabilità: *h* = 1/6 × 1 + 2/6 × 0 + 1/2 × *h*, cioè *h*/2 = 1/6 e *h* = 1/3.'],
      [PA2 + 13.5, 'Controllo: il gioco si decide alla prima uscita di 1, 2 o 6, tre facce, e vinci con una sola.'],
      [PA3, 'E se gli stati da cui si riparte sono più d’uno? Serve un’incognita e un’equazione per ciascuno.'],
      [PA3 + 6.5, 'Si somma, per ogni freccia, probabilità × valore di arrivo: 1 in A, 0 in B; per i tempi si aggiunge 1 per il passo fatto.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, PA2 - 0.9, 'Il primo lancio', 'quanti lanci, in media, fino al primo 6?') + heading(t, PA2 - 0.2, PA3 - 0.6, 'Un gioco con rilancio', 'con che probabilità vinci?') + heading(t, PA3 + 0.1, 59.4, 'Più stati in gioco', 'un’incognita e un’equazione per ogni stato');

      /* capitolo 1: l'albero del primo lancio, poi le barre che risolvono l'equazione */
      const c1 = 1 - fd(t, PA2 - 1.1, PA2 - 0.3);
      if (c1 > 0.004) {
        const tr = c1 * (1 - fd(t, 15.4, 16.2)); // l'albero lascia il posto alle barre
        if (tr > 0.004) {
          const rx = 142; // posto della radice
          const dr = dieAt(t, [[0.7, 1.0, 3], [1.9, 1.0, 1], [3.1, 1.2, 6]], 3, 30), dop = tr * (1 - fd(t, 5.6, 6.4));
          o += on(dop, die(66, 172 + dr.dy, 42, dr.face, { rot: dr.rot, op: dop }));
          o += proot(rx, 172, '*t*', { sc: p(t, 2.6, 3.4, E.back), op: tr });
          o += on(tr * p(t, 3.2, 3.8), tx(rx, 226, 'lanci in media', { ff: SANS, size: 17, fill: C.soft, op: tr * p(t, 3.2, 3.8) }));
          const b1 = edgeC([rx, 172], [rx + 136, 118], -12, 28, 20), b2 = edgeC([rx, 172], [rx + 136, 226], 12, 28, 20);
          o += edge(b1, p(t, 4.0, 4.8, E.io), C.A, tr, 2.6) + edge(b2, p(t, 4.3, 5.1, E.io), C.B, tr, 2.6);
          o += elab([rx + 76, 114], '1/6', p(t, 4.6, 5.2) * tr, 22, C.A) + elab([rx + 84, 236], '5/6', p(t, 4.9, 5.5) * tr, 22, C.B);
          /* foglia 1: esce il 6 */
          const l1 = p(t, 5.0, 5.8, E.back);
          if (l1 > 0.004) o += die(rx + 156, 112, 34, 6, { sc: l1, op: tr }) + on(l1 > 0.9, tx(rx + 184, 120, '1 lancio: fine', { size: 22, ta: 'start', op: p(t, 5.6, 6.2) * tr }));
          /* foglia 2: non esce, si riparte */
          const l2 = p(t, 5.8, 6.6, E.back);
          if (l2 > 0.004) {
            o += die(rx + 156, 232, 34, 3, { sc: l2, op: tr }) + on(l2 > 0.9, tx(rx + 184, 240, '1 lancio +', { size: 22, ta: 'start', op: p(t, 6.4, 7.0) * tr }));
            const cp = p(t, 7.0, 7.8, E.back);
            o += on(cp > 0.002, proot(rx + 318, 232, '*t*', { r: 24, sc: cp, op: tr, size: 26 }) + tx(rx + 352, 239, 'da capo', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: p(t, 7.6, 8.2) * tr }));
            const rg = bump(t, 8.2, 1.6) * tr;
            o += on(rg, circ(rx + 318, 232, 29, { stroke: C.hi, sw: 3.6, so: rg }));
          }
          /* l'equazione del primo passo */
          const eq = p(t, 12.5, 13.1) * tr, e1 = p(t, 12.9, 13.6) * tr, e2 = p(t, 14.0, 14.8) * tr;
          o += on(eq, tx(190, 306, '*t* =', { size: 30, ta: 'end', op: eq }));
          o += on(e1, tx(202, 306, '1/6 × 1', { size: 30, fill: C.A, ta: 'start', op: e1 }) + glow(b1, C.hi, bump(t, 12.9, 1.2) * tr));
          o += on(e2, tx(314, 306, '+ 5/6 × (1 + *t*)', { size: 30, fill: C.B, ta: 'start', op: e2 }) + glow(b2, C.hi, bump(t, 14.0, 1.2) * tr));
        }
        /* le barre: t è fatto di «1» e di 5/6 di t */
        const br = env(t, 15.6, PA2 - 0.3, 0.5);
        if (br > 0.004) {
          const Y1 = 140, Y2 = 204, H = 34, W = 6 * PU;
          const g1 = p(t, 16.0, 17.0, E.io), g2 = p(t, 17.2, 18.2, E.io), g3 = p(t, 18.4, 19.3, E.io);
          const sub = p(t, 19.9, 20.7), cut = p(t, 21.3, 22.3);
          o += tx(PBX - 26, Y1 + 26, '*t*', { size: 30, ta: 'end', op: br * p(t, 15.8, 16.4) }) + tx(PBX - 26, Y2 + 26, '=', { size: 30, ta: 'end', op: br * g2 });
          /* riga 1: la barra t */
          o += rect(PBX, Y1, W * g1, H, { fill: C.A, fo: 0.5, stroke: C.ink, sw: 1.8, op: br });
          /* riga 2: 5/6 di t, poi il «1» che riempie il resto */
          o += rect(PBX + PU, Y2, 5 * PU * g2, H, { fill: C.A, fo: 0.22, stroke: C.ink, sw: 1.8, op: br });
          o += on(g2 > 0.95, tx(PBX + PU + 2.5 * PU, Y2 + 26, '5/6 *t*', { size: 24, op: br * p(t, 18.0, 18.5) }));
          o += rect(PBX, Y2, PU * g3, H, { fill: C.B, fo: 0.6, stroke: C.ink, sw: 1.8, op: br });
          o += on(g3 > 0.95, tx(PBX + PU / 2, Y2 + 26, '1', { size: 26, op: br * p(t, 19.0, 19.5) }));
          /* sottrai 5/6 di t da entrambe: resta t/6 = 1 */
          o += on(sub, rect(PBX + PU, Y1, 5 * PU, H, { fill: C.paper, fo: 0.72 * sub, op: br }) + rect(PBX + PU, Y2, 5 * PU, H, { fill: C.paper, fo: 0.72 * sub, op: br }));
          o += on(sub, rect(PBX - 3, Y1 - 3, PU + 6, H + 6, { rx: 5, stroke: C.hi, sw: 3.2, so: sub, op: br }) + rect(PBX - 3, Y2 - 3, PU + 6, H + 6, { rx: 5, stroke: C.hi, sw: 3.2, so: sub, op: br }));
          o += on(sub * (1 - cut), tx(PBX + PU / 2, Y1 - 10, '*t*/6', { size: 24, op: br * sub * (1 - cut) }) + tx(PBX + PU / 2, Y2 + H + 26, '= 1', { size: 24, op: br * sub * (1 - cut) }));
          /* si divide la barra t in sei pezzi uguali al «1» */
          if (cut > 0.004) {
            let d = '';
            for (let k = 1; k <= 5; k++) d += `M${PBX + PU * k} ${Y1}v${H}`;
            o += path(d, { stroke: C.ink, sw: 1.6, op: br * cut });
            for (let k = 0; k < 6; k++) o += tx(PBX + PU * (k + 0.5), Y1 + 25, '1', { size: 22, op: br * p(t, 21.6 + 0.12 * k, 22.0 + 0.12 * k) });
            o += brace(PBX, PBX + W, Y1 - 8, C.ink, br * cut, -1) + tx(PBX + W / 2, Y1 - 24, '6 lanci', { size: 24, op: br * cut });
          }
        }
        /* le formule in basso, una dopo l'altra */
        const fm = (s2, a, b) => { const u = env(t, a, b, 0.4) * c1; return on(u, tx(320, 306, s2, { size: 30, op: u })); };
        o += fm('*t* = 1 + 5/6 *t*', 15.8, 20.2) + fm('*t* − 5/6 *t* = 1', 19.9, 21.6) + fm('*t*/6 = 1', 21.3, 23.0);
        const fin = p(t, 22.8, 23.5) * c1 * (1 - fd(t, PA2 - 1.1, PA2 - 0.3));
        o += on(fin, tx(320, 306, '*t* = 6', { size: 34, fill: C.A, op: fin }));
        const pn = p(t, 23.4, 24.0) * c1;
        o += on(pn, pills(340, [{ s: 'è la media 1/*p* della geometrica con *p* = 1/6', col: C.hi, op: pn }]));
      }

      /* capitolo 2: il gioco con rilancio */
      const c2 = env(t, PA2 - 0.2, PA3 - 0.4, 0.6);
      if (c2 > 0.004) {
        const q = (a, d, e) => p(t, PA2 + a, PA2 + a + d, e);
        const tr2 = c2 * (1 - fd(t, PA2 + 9.6, PA2 + 10.4));
        if (tr2 > 0.004) {
          const rx = 112, ys = [104, 174, 244];
          o += proot(rx, 174, '*h*', { sc: q(0.8, 0.8, E.back), op: tr2 });
          const cols = [C.A, C.B, C.soft], labs = ['1/6', '2/6', '1/2'];
          const br2 = ys.map((y, k) => edgeC([rx, 174], [rx + 126, y], k === 1 ? 0 : k === 0 ? -10 : 10, 28, 18));
          br2.forEach((c, k) => {
            o += edge(c, q(1.6 + 0.3 * k, 0.8, E.io), cols[k], tr2, 2.6);
            o += elab(labAt(c, k === 0 ? -22 : k === 1 ? -25 : 25, 0.45), labs[k], q(2.2 + 0.3 * k, 0.6) * tr2, 22, cols[k]);
          });
          /* le tre foglie */
          const lf = (k, ta) => q(ta, 0.8, E.back);
          const w = lf(0, 2.8), l = lf(1, 3.4), r = lf(2, 4.0);
          if (w > 0.004) o += die(rx + 146, ys[0], 34, 6, { sc: w, op: tr2, stroke: C.A }) + tx(rx + 174, ys[0] + 8, 'vinci: 1', { size: 22, fill: C.A, ta: 'start', op: tr2 * q(3.4, 0.6) });
          if (l > 0.004) o += die(rx + 146, ys[1], 30, 1, { sc: l, op: tr2, stroke: C.B }) + die(rx + 180, ys[1], 30, 2, { sc: l, op: tr2, stroke: C.B }) + tx(rx + 206, ys[1] + 8, 'perdi: 0', { size: 22, fill: C.B, ta: 'start', op: tr2 * q(4.0, 0.6) });
          if (r > 0.004) {
            o += [3, 4, 5].map((n, i) => die(rx + 146 + 34 * i, ys[2], 30, n, { sc: r, op: tr2, stroke: C.soft })).join('');
            const cp = q(4.8, 0.8, E.back);
            o += tx(rx + 252, ys[2] + 8, 'rilanci:', { size: 22, ta: 'start', op: tr2 * q(4.6, 0.6) });
            o += on(cp > 0.002, proot(rx + 372, ys[2], '*h*', { r: 24, size: 26, sc: cp, op: tr2 }));
            const rg = bump(t, PA2 + 5.4, 1.5) * tr2;
            o += on(rg, circ(rx + 372, ys[2], 29, { stroke: C.hi, sw: 3.6, so: rg }));
          }
          /* l'equazione del primo passo */
          const e0 = q(7.0, 0.6) * tr2, e1 = q(7.4, 0.6) * tr2, e2 = q(8.2, 0.6) * tr2, e3 = q(9.0, 0.6) * tr2;
          o += on(e0, tx(120, 306, '*h* =', { size: 28, ta: 'end', op: e0 }));
          o += on(e1, tx(130, 306, '1/6 × 1', { size: 28, fill: C.A, ta: 'start', op: e1 }) + glow(br2[0], C.hi, bump(t, PA2 + 7.4, 1.0) * tr2));
          o += on(e2, tx(234, 306, '+ 2/6 × 0', { size: 28, fill: C.B, ta: 'start', op: e2 }) + glow(br2[1], C.hi, bump(t, PA2 + 8.2, 1.0) * tr2));
          o += on(e3, tx(350, 306, '+ 1/2 × *h*', { size: 28, ta: 'start', op: e3 }) + glow(br2[2], C.hi, bump(t, PA2 + 9.0, 1.0) * tr2));
        }
        /* si risolve: h = 1/6 + 1/2 h, h/2 = 1/6, h = 1/3 */
        const sv = env(t, PA2 + 10.0, PA2 + 13.9, 0.4) * c2;
        if (sv > 0.004) {
          const ln1 = (s2, y, a, b, size = 34, fill = C.ink) => { const u = p(t, PA2 + a, PA2 + a + 0.6) * sv; return on(u, tx(320, y, s2, { size, fill, op: u, tf: T(0, 8 * (1 - u)) })); };
          o += ln1('*h* = 1/6 × 1 + 2/6 × 0 + 1/2 × *h*', 130, 10.2, 28) + ln1('*h* = 1/6 + 1/2 *h*', 190, 10.8) + ln1('*h* − 1/2 *h* = 1/6', 240, 11.6) + ln1('*h*/2 = 1/6', 290, 12.4);
          const fin = p(t, PA2 + 13.0, PA2 + 13.6) * c2;
          o += on(fin, tx(320, 340, '*h* = 1/3', { size: 38, fill: C.A, op: fin }));
        }
        /* controllo: tre facce decidono, una vince */
        const ck = env(t, PA2 + 13.9, PA3 - 0.3, 0.5) * c2;
        if (ck > 0.004) {
          const m = q(15.6, 1.2, E.io), fo = 1 - q(15.2, 0.8, E.lin);
          const faces = [1, 2, 3, 4, 5, 6], x0 = (i) => 130 + 76 * i, x1 = { 1: 236, 2: 320, 6: 404 };
          faces.forEach((n, i) => {
            const keep = n === 1 || n === 2 || n === 6, x = keep ? lerp(x0(i), x1[n], m) : x0(i), op = ck * (keep ? 1 : fo) * q(14.2 + 0.1 * i, 0.5);
            if (op > 0.004) o += die(x, 160, 46, n, { op, stroke: n === 6 ? C.A : n < 3 ? C.B : C.soft });
          });
          const cap = q(14.8, 0.6) * (1 - q(15.2, 0.5)) * ck;
          o += on(cap, tx(320, 236, 'con 3, 4 o 5 si rilancia: il gioco continua', { ff: SANS, size: 17, fill: C.soft, op: cap }));
          const lb2 = q(16.8, 0.6) * ck;
          o += on(lb2, tx(236, 222, 'perdi', { ff: SANS, size: 19, fill: C.B, op: lb2 }) + tx(320, 222, 'perdi', { ff: SANS, size: 19, fill: C.B, op: lb2 }) + tx(404, 222, 'vinci', { ff: SANS, size: 19, fill: C.A, op: lb2 }));
          const pf = q(17.6, 0.8) * ck;
          o += on(pf, pills(290, [{ s: 'tre facce ugualmente probabili: vinci con una sola, 1/3', icon: 'ok', col: OK, op: pf, u: p(t, PA2 + 17.9, PA2 + 18.7, E.lin) }]));
        }
      }

      /* capitolo 3: lo schema con più stati in gioco */
      const c3 = fd(t, PA3 + 0.3, PA3 + 0.9);
      if (c3 > 0.004) {
        const q = (a, d, e) => p(t, PA3 + a, PA3 + a + d, e);
        const I = [84, 178], J = [150, 248], AB = [244, 128], BB = [244, 238];
        /* la regione degli stati in gioco, i due bersagli */
        const s0 = q(0.4, 0.8) * c3;
        o += on(s0, rect(24, 104, 192, 188, { rx: 26, fill: C.soft, fo: 0.07 * s0, stroke: C.soft, sw: 2, da: '8 6', op: s0 }) + tx(24, 96, '*S*_0: stati in gioco', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: s0 }));
        const bx = (cy, col, lab, sub, ta) => { const u = q(ta, 0.7, E.back); return on(u > 0.002, g({ tf: T(284, cy, u), op: c3 }, rect(-40, -22, 80, 44, { rx: 12, fill: C.paper, stroke: col, sw: 2.2 }) + rect(-40, -22, 80, 44, { rx: 12, fill: col, fo: 0.18 }) + tx(0, 9, lab, { size: 28 })) + tx(284, cy + 44, sub, { ff: SANS, size: 17, fill: col, op: c3 * q(ta + 0.5, 0.5) })); };
        o += bx(128, C.A, 'A', 'traguardo', 1.4) + bx(238, C.B, 'B', 'altri bersagli', 1.7);
        o += nd(I, '*i*', { r: 22, sc: q(0.8, 0.7, E.back), op: c3, col: C.soft, fo: 0.12 }) + nd(J, '*j*', { r: 22, sc: q(1.0, 0.7, E.back), op: c3, col: C.soft, fo: 0.12 });
        /* le tre frecce da i */
        const aj = edgeC(I, J, 14, 22, 22), aA = edgeC(I, AB, -10, 22, 0), aB = edgeC(I, BB, 4, 22, 0);
        o += edge(aj, q(2.4, 0.6, E.io), C.ink, c3, 2.6) + edge(aA, q(3.0, 0.6, E.io), C.A, c3, 2.6) + edge(aB, q(3.6, 0.6, E.io), C.B, c3, 2.6);
        o += elab(labAt(aj, 22, 0.5), '*p*_{ij}', q(2.9, 0.5) * c3, 20, C.ink) + elab(labAt(aA, -22, 0.55), '*p*_{ij}', q(3.5, 0.5) * c3, 20, C.A) + elab(labAt(aB, -22, 0.55), '*p*_{ij}', q(4.1, 0.5) * c3, 20, C.B);
        const gj = Math.max(bump(t, PA3 + 5.4, 1.4), bump(t, PA3 + 10.2, 1.4)) * c3, gA = bump(t, PA3 + 6.6, 1.4) * c3;
        o += glow(aj, C.hi, gj) + glow(aA, C.hi, gA);
        /* i valori che i bersagli e gli stati in gioco assumono */
        const hj = q(5.8, 0.5) * (1 - q(10.2, 0.5)) * c3, tj = q(10.6, 0.5) * c3;
        o += on(hj, tx(J[0], 286, '*h**_j*', { size: 22, op: hj })) + on(tj, tx(J[0], 286, '*t**_j*', { size: 22, op: tj }));
        const hA = q(6.9, 0.5) * (1 - q(10.6, 0.5)) * c3, hB = q(7.6, 0.5) * (1 - q(10.6, 0.5)) * c3, tZ = q(10.8, 0.5) * c3;
        o += on(hA, tx(284, 194, '*h* = 1', { ff: SANS, size: 18, fill: C.A, op: hA })) + on(hB, tx(284, 304, '*h* = 0', { ff: SANS, size: 18, fill: C.B, op: hB }));
        o += on(tZ, tx(284, 194, '*t* = 0', { ff: SANS, size: 18, fill: C.A, op: tZ }) + tx(284, 304, '*t* = 0', { ff: SANS, size: 18, fill: C.B, op: tZ }));
        /* le due famiglie di equazioni */
        const lh = q(5.0, 0.5) * c3, h1 = q(5.4, 0.5) * c3, h2 = q(6.6, 0.5) * c3, lt = q(8.8, 0.5) * c3, t1 = q(9.2, 0.5) * c3;
        o += on(lh, tx(350, 118, 'probabilità di arrivare in A', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: lh }));
        o += on(h1, tx(350, 152, '*h**_i* = Σ *p*_{ij} *h**_j*', { size: 26, ta: 'start', op: h1 }) + tx(350, 175, 'si riparte da *j*', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: h1 }));
        o += on(h2, tx(350, 208, '+ Σ *p*_{ij}', { size: 26, fill: C.A, ta: 'start', op: h2 }) + tx(350, 231, 'si arriva subito in A', { ff: SANS, size: 17, fill: C.A, ta: 'start', op: h2 }));
        o += on(lt, tx(350, 268, 'tempo medio per entrare in A o B', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: lt }));
        o += on(t1, txc(350, 302, [['*t**_i* = ', C.ink], ['1', C.B], [' + Σ *p*_{ij} *t**_j*', C.ink]], { size: 26, ta: 'start', op: t1 }));
        const bd = env(t, PA3 + 9.2, PA3 + 11.6, 0.4) * c3, mj = labAt(aj, 0, 0.5);
        o += on(bd, circ(mj[0], mj[1], 14, { fill: C.B, fo: 0.9, op: bd }) + tx(mj[0], mj[1] + 6, '+1', { ff: SANS, size: 17, fill: C.paper, fw: 700, op: bd }));
        const fp = q(12.2, 0.8) * c3;
        o += on(fp, pills(340, [{ s: 'stessi coefficienti *p*_{ij}: cambia solo il termine noto', col: C.hi, op: fp }]));
      }
      return o;
    },
  });

  /* ======================================================================
     5.26-5.27 · La rovina del giocatore: la catena su {0, …, N}, molte partite, la roulette
     ====================================================================== */
  const GX = (k) => 96 + 112 * k; // i cinque stati 0..4 della catena con N = 4
  const GP = (k) => edgeC([GX(k), 0], [GX(k + 1), 0], -20, 26); // frecce in su: da k a k+1 (probabilità p)
  const GQ = (k) => edgeC([GX(k + 1), 0], [GX(k), 0], -20, 26); // frecce in giù: da k+1 a k (probabilità q)
  const RG2 = 25, RG3 = 42; // inizio dei capitoli 2 e 3
  /* le dieci partenze da 3 euro (gioco equo, obiettivo 10): si cerca, in modo deterministico, un gruppo con 3 arrivi a 10 e durate non troppo lunghe */
  const RGT = (() => {
    const sim = (seed) => {
      const a = [3];
      let x = 3, k = 0;
      while (x > 0 && x < 10 && k < 200) { x += rnd(seed * 131 + k) < 0.5 ? 1 : -1; a.push(x); k++; }
      return a;
    };
    for (let S = 1; S < 6000; S++) {
      const tr = [];
      let ok = true, wins = 0, sum = 0;
      for (let j = 0; j < 10; j++) {
        const a = sim(S * 10 + j);
        if (a.length > 66) { ok = false; break; }
        tr.push(a);
        if (a[a.length - 1] === 10) wins++;
        sum += a.length - 1;
      }
      if (ok && wins === 3 && sum / 10 > 18 && sum / 10 < 25) return tr;
    }
    return [[3, 4, 5, 6, 7, 8, 9, 10]];
  })();
  const RXC = (n) => 76 + 6.4 * n, RYC = (v) => 292 - 18.4 * v; // grafico dei capitali: partita n → x, capitale → y
  const RGH = (i, rho) => (rho === 1 ? i / 20 : (1 - rho ** i) / (1 - rho ** 20)); // probabilità di arrivare a 20 partendo da i

  PV.add('rovinamk', {
    sec: '5.27',
    short: 'La rovina del giocatore',
    title: 'La rovina del giocatore: la probabilità di arrivare a N prima di 0',
    alt: 'Animazione: il capitale di un giocatore è una catena su {0, …, N} con 0 e N assorbenti, e con p = q = 1/2 la probabilità h_i di arrivare a N prima di 0 è la media delle due vicine, quindi sta su una retta: h_i = i/N; dieci giocatori simulati partono da 3 euro con obiettivo 10 e 3 su 10 arrivano a 10 (formula 3/10, durata media 3 × 7 = 21 partite). Alla roulette sul rosso (p = 18/37) raddoppiare da 10 a 20 riesce con probabilità 0,368 invece di 0,5.',
    dur: 59,
    poster: 22.5,
    chap: [[0, 'Un capitale che sale e scende'], [RG2, 'Molte partite, due esiti'], [RG3, 'Un piccolo svantaggio']],
    caps: [
      [0, 'Un giocatore ha *i* euro e a ogni partita ne punta uno: vince con probabilità *p*, perde con *q* = 1 − *p*. Smette a 0 (rovina) o a *N* (obiettivo).'],
      [9.5, 'Quanto vale la probabilità *h**_i* di arrivare a *N* prima di 0? Dopo una partita si riparte da *i* + 1 oppure da *i* − 1.'],
      [17.5, 'Se *p* = *q* = 1/2, ogni *h**_i* è la media delle due vicine: i valori stanno su una retta, *h**_i* = *i*/*N*.'],
      [RG2, 'Dieci giocatori partono con 3 euro e puntano 1 euro a partita, in un gioco equo. Ognuno si ferma a 0 o a 10.'],
      [RG2 + 7.5, 'Alla fine 3 su 10 sono arrivati a 10: la formula dà *h*_3 = 3/10. In media il gioco dura *i*(*N* − *i*) = 3 × 7 = 21 partite.'],
      [RG3, 'Alla roulette, puntando sul rosso, si vince con probabilità 18/37 ≈ 0,4865: uno svantaggio di poco più di un punto percentuale.'],
      [RG3 + 8.5, 'Per raddoppiare da 10 a 20 euro, con *ρ* = 19/18, la probabilità è 1/(1 + *ρ*^{10}) ≈ 0,368 contro 0,5.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, RG2 - 0.9, 'Un capitale che sale e scende', 'catena su {0, 1, …, *N*}, qui con *N* = 4') + heading(t, RG2 - 0.2, RG3 - 0.6, 'Molte partite, due esiti', 'gioco equo, capitale 3, obiettivo 10') + heading(t, RG3 + 0.1, 59.4, 'Un piccolo svantaggio', 'roulette, puntando sul rosso');

      /* capitolo 1: la catena e la probabilità di arrivare a N */
      const c1 = 1 - fd(t, RG2 - 1.1, RG2 - 0.3);
      if (c1 > 0.004) {
        const cy = lerp(176, 256, p(t, 12.6, 13.8, E.io)); // la catena scende per lasciare posto alle barre
        const sh = (c) => c.map(([x, y]) => [x, y + cy]);
        const P = [0, 1, 2, 3].map((k) => sh(GP(k))), Q = [0, 1, 2, 3].map((k) => sh(GQ(k)));
        const L0 = sh(loopC([GX(0), 0], -Math.PI * 0.62, NR, 28)), L4 = sh(loopC([GX(4), 0], -Math.PI * 0.38, NR, 28));
        // si disegnano solo le frecce che esistono: 1→0, 1→2, 2→1, 2→3, 3→2, 3→4 (da 0 e da 4 si resta)
        const draws = [[Q[0], 'q', 3.0, 1], [P[1], 'p', 3.3, 1], [Q[1], 'q', 3.6, 2], [P[2], 'p', 3.9, 2], [Q[2], 'q', 4.2, 3], [P[3], 'p', 4.5, 3]];
        draws.forEach(([c, lab, t0, k]) => {
          const up = lab === 'p';
          o += edge(c, p(t, t0, t0 + 0.7, E.io), up ? C.A : C.B, c1, 2.4) + elab(labAt(c, -17), '*' + lab + '*', p(t, t0 + 0.5, t0 + 1.0) * c1, 20, up ? C.A : C.B);
        });
        o += edge(L0, p(t, 4.8, 5.5, E.io), C.B, c1, 2.4) + edge(L4, p(t, 5.0, 5.7, E.io), C.A, c1, 2.4);
        o += elab(polar([GX(0), cy], -Math.PI * 0.62, NR + 28 + 20), '1', p(t, 5.3, 5.8) * c1, 20, C.B) + elab(polar([GX(4), cy], -Math.PI * 0.38, NR + 28 + 20), '1', p(t, 5.5, 6.0) * c1, 20, C.A);
        for (let k = 0; k <= 4; k++) {
          const u = p(t, 0.8 + 0.3 * k, 1.5 + 0.3 * k, E.back), col = k === 0 ? C.B : k === 4 ? C.A : undefined;
          o += nd([GX(k), cy], k, { sc: u, op: c1, col, fo: 0.3 * (col ? p(t, 4.8, 5.6) : 0) });
        }
        const nm = p(t, 5.6, 6.2) * c1;
        o += on(nm, tx(GX(0), cy + 54, 'rovina', { ff: SANS, size: 17, fill: C.B, op: nm }) + tx(GX(4), cy + 54, 'obiettivo', { ff: SANS, size: 17, fill: C.A, op: nm }) + tx(GX(2), cy + 54, 'euro in tasca', { ff: SANS, size: 17, fill: C.soft, op: nm * p(t, 6.0, 6.6) }));
        /* la pedina: il capitale */
        const G = (a, b, bend) => edgeC([GX(a), cy], [GX(b), cy], bend, 0, 0);
        const legs = [[6.4, 7.3, G(2, 3, -20)], [7.5, 8.4, G(3, 2, -20)], [8.6, 9.5, G(2, 1, -20)], [9.7, 10.6, G(1, 2, -20)], [10.8, 11.7, G(2, 3, -20)], [11.9, 12.8, G(3, 4, -20)]];
        o += walker(t, legs, [GX(2), cy], 6.1, 13.4);
        /* le barre della probabilità h_i, sopra i nodi */
        const hb = 76, by = cy - 64;
        const bars = [[0, 0, 13.6], [4, 1, 14.0], [1, 1 / 4, 18.6], [2, 1 / 2, 19.2], [3, 3 / 4, 19.8]], hl = ['0', '1', '1/4', '1/2', '3/4'];
        bars.forEach(([k, h, t0], idx) => {
          const u = p(t, t0, t0 + 0.9, E.io) * c1, col = k === 4 ? C.A : k === 0 ? C.B : C.hi;
          if (u < 0.004) return;
          const hh = Math.max(hb * h * p(t, t0, t0 + 0.9, E.io), k === 0 ? 2 : 0);
          o += rect(GX(k) - 20, by - hh, 40, hh, { rx: 3, fill: col, fo: 0.8, stroke: C.ink, sw: 1.4, op: c1 });
          o += tx(GX(k), by - hh - 8, hl[idx], { size: 22, op: u * p(t, t0 + 0.6, t0 + 1.1) });
        });
        o += ln(GX(0) - 20, by, GX(4) + 20, by, { stroke: C.soft, sw: 1.6, op: c1 * p(t, 13.4, 14.0) });
        /* la retta e il punto medio: h_2 è la media di h_1 e h_3 */
        const rl = p(t, 20.6, 21.8, E.io) * c1;
        if (rl > 0.004) {
          o += path(`M${GX(0)} ${f(by)}L${f(lerp(GX(0), GX(4), rl))} ${f(by - hb * rl)}`, { stroke: C.ink, sw: 2, da: '6 5', op: c1 });
          const ml = p(t, 21.8, 22.6) * c1;
          o += on(ml, ln(GX(1), by - hb / 4, GX(3), by - (3 * hb) / 4, { stroke: C.C, sw: 3, op: ml }) + circ(GX(2), by - hb / 2, 6.5, { fill: C.C, stroke: C.ink, sw: 1.8, op: ml }) + tx(GX(2), by - hb / 2 - 48, 'media di *h*_1 e *h*_3', { ff: SANS, size: 17, fill: C.C, op: ml }));
        }
        /* l'equazione e la formula */
        const eq = p(t, 14.6, 15.4) * c1 * (1 - fd(t, 17.4, 18.0)), eq2 = p(t, 17.6, 18.4) * c1;
        o += on(eq, tx(320, 340, '*h**_i* = *p* *h*_{i+1} + *q* *h*_{i−1}', { size: 28, op: eq }));
        o += on(eq2, pills(340, [{ s: '*h**_i* = *i*/*N*: la frazione di strada già fatta', col: C.hi, op: eq2 }]));
      }

      /* capitolo 2: dieci giocatori che partono da 3 euro, obiettivo 10 */
      const c2 = env(t, RG2 - 0.2, RG3 - 0.4, 0.6);
      if (c2 > 0.004) {
        const q = (a, d, e) => p(t, RG2 + a, RG2 + a + d, e);
        const ax = q(0.8, 0.8) * c2;
        o += ln(RXC(0), RYC(0), RXC(66), RYC(0), { stroke: C.B, sw: 4, so: 0.8, op: ax }) + ln(RXC(0), RYC(10), RXC(66), RYC(10), { stroke: C.A, sw: 4, so: 0.8, op: ax });
        o += ln(RXC(0), RYC(10), RXC(0), RYC(0), { stroke: C.soft, sw: 1.6, op: ax });
        o += tx(64, RYC(10) + 6, '10', { ff: SANS, size: 17, fill: C.A, ta: 'end', op: ax }) + tx(64, RYC(3) + 6, '3', { ff: SANS, size: 17, fill: C.ink, ta: 'end', op: ax }) + tx(64, RYC(0) + 6, '0', { ff: SANS, size: 17, fill: C.B, ta: 'end', op: ax });
        [0, 20, 40, 60].forEach((n) => (o += ln(RXC(n), RYC(0) + 4, RXC(n), RYC(0) + 10, { stroke: C.soft, sw: 1.6, op: ax }) + tx(RXC(n), RYC(0) + 28, n, { ff: SANS, size: 17, fill: C.soft, op: ax })));
        o += tx(RXC(66) + 6, RYC(0) + 28, 'partite', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: ax });
        o += on(ax, tx(RXC(66) + 6, RYC(10) + 6, 'obiettivo', { ff: SANS, size: 17, fill: C.A, ta: 'start', op: ax }) + tx(RXC(66) + 6, RYC(0) + 6, 'rovina', { ff: SANS, size: 17, fill: C.B, ta: 'start', op: ax }));
        const st = q(1.6, 0.6) * (1 - q(3.4, 0.6));
        o += on(st, circ(RXC(0), RYC(3), 7, { fill: C.hi, stroke: C.ink, sw: 2, op: st * c2 }) + tx(RXC(0) + 14, RYC(3) + 28, 'si parte da 3', { ff: SANS, size: 17, fill: C.ink, ta: 'start', op: st * c2 }));
        /* le traiettorie corrono insieme: 11 partite al secondo */
        const n = Math.max(0, (t - (RG2 + 2.8)) * 11);
        let w10 = 0, w0 = 0;
        RGT.forEach((a) => {
          const L = a.length - 1, k = Math.min(n, L), kf = Math.floor(k), end = a[L], done = n >= L;
          if (n <= 0) return;
          let d = 'M' + f(RXC(0)) + ' ' + f(RYC(a[0]));
          for (let i = 1; i <= kf; i++) d += 'L' + f(RXC(i)) + ' ' + f(RYC(a[i]));
          if (kf < L) d += 'L' + f(RXC(k)) + ' ' + f(lerp(RYC(a[kf]), RYC(a[kf + 1]), k - kf));
          const col = done ? (end === 10 ? C.A : C.B) : C.soft;
          o += path(d, { stroke: col, sw: done ? 2.4 : 1.8, so: done ? 0.95 : 0.8, lc: 'round', lj: 'round', op: c2 });
          if (done) { o += circ(RXC(L), RYC(end), 5, { fill: col, stroke: C.paper, sw: 1.4, op: c2 }); if (end === 10) w10++; else w0++; }
          else o += circ(RXC(k), kf < L ? lerp(RYC(a[kf]), RYC(a[kf + 1]), k - kf) : RYC(a[kf]), 4, { fill: C.hi, stroke: C.ink, sw: 1.2, op: c2 });
        });
        /* i contatori a destra */
        const rc = q(2.2, 0.6) * c2;
        o += tx(578, 148, 'a 10', { ff: SANS, size: 17, fill: C.A, op: rc }) + tx(578, 184, w10, { size: 36, fill: C.A, op: rc });
        o += tx(578, 228, 'a 0', { ff: SANS, size: 17, fill: C.B, op: rc }) + tx(578, 264, w0, { size: 36, fill: C.B, op: rc });
        /* la durata media, 21 partite */
        const dm = q(9.8, 0.8) * c2;
        o += on(dm, ln(RXC(21), RYC(10), RXC(21), RYC(0), { stroke: C.C, sw: 2, da: '6 5', op: dm }) + tx(RXC(21), RYC(10) - 10, 'media 21', { ff: SANS, size: 17, fill: C.C, op: dm }));
        const pf = q(8.8, 0.8) * c2;
        o += on(pf, pills(342, [{ s: '*h*_3 = 3/10 · durata media 3 × 7 = 21 partite', col: C.hi, op: pf }]));
      }

      /* capitolo 3: la roulette */
      const c3 = env(t, RG3 - 0.2, 59.6, 0.6);
      if (c3 > 0.004) {
        const q = (a, d, e) => p(t, RG3 + a, RG3 + a + d, e);
        const X3 = (i) => 84 + 17.5 * i, Y3 = (h) => 290 - 172 * h, rho = 19 / 18;
        const ax = q(0.8, 0.8) * c3;
        o += ln(X3(0), Y3(0), X3(20) + 6, Y3(0), { stroke: C.soft, sw: 1.8, op: ax }) + ln(X3(0), Y3(0), X3(0), Y3(1) - 6, { stroke: C.soft, sw: 1.8, op: ax });
        [0, 5, 10, 15, 20].forEach((i) => (o += tx(X3(i), Y3(0) + 24, i, { ff: SANS, size: 17, fill: C.soft, op: ax })));
        [0, 0.5, 1].forEach((h) => (o += tx(X3(0) - 8, Y3(h) + 6, nc(h, h === 0.5 ? 1 : 0), { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: ax }) + (h === 0.5 ? ln(X3(0), Y3(h), X3(20), Y3(h), { stroke: C.line, sw: 1.2, da: '4 4', op: ax }) : '')));
        o += tx(X3(20) + 24, Y3(0) + 24, 'euro *i*', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: ax });
        const curve = (fn, i1) => { let d = ''; for (let i = 0; i <= i1 * 4; i++) d += (i ? 'L' : 'M') + f(X3(i / 4)) + ' ' + f(Y3(fn(i / 4))); return d; };
        /* gioco equo: la retta; roulette: la curva sotto la retta */
        const u1 = q(2.0, 1.8, E.io), u2 = q(5.0, 2.4, E.io);
        o += path(`M${f(X3(0))} ${f(Y3(0))}L${f(lerp(X3(0), X3(20), u1))} ${f(lerp(Y3(0), Y3(1), u1))}`, { stroke: C.ink, sw: 2.8, op: c3 });
        const gap = p(t, RG3 + 7.4, RG3 + 8.6) * c3;
        if (gap > 0.004) {
          let d = `M${f(X3(0))} ${f(Y3(0))}L${f(X3(20))} ${f(Y3(1))}`;
          for (let i = 80; i >= 0; i--) d += `L${f(X3(i / 4))} ${f(Y3(RGH(i / 4, rho)))}`;
          o += path(d + 'Z', { fill: C.B, fo: 0.16 * gap });
        }
        o += on(u2 > 0.01, path(curve((i) => RGH(i, rho), 20), { stroke: C.B, sw: 3.4, lc: 'round', op: c3, ...draw(u2) }));
        /* i due punti in i = 10 e il divario */
        const pt = q(8.0, 0.8, E.back) * c3, gp = q(9.0, 0.8) * c3;
        o += ln(X3(10), Y3(0), X3(10), Y3(0.5), { stroke: C.soft, sw: 1.4, da: '4 4', op: gp });
        o += on(pt > 0.004, circ(X3(10), Y3(0.5), 7, { fill: C.paper, stroke: C.ink, sw: 2.6, op: pt }) + circ(X3(10), Y3(RGH(10, rho)), 7, { fill: C.B, stroke: C.ink, sw: 2, op: pt }));
        o += on(gp, ln(X3(10) + 14, Y3(0.5) + 4, X3(10) + 14, Y3(RGH(10, rho)) - 4, { stroke: C.C, sw: 2.4, op: gp }));
        /* la formula e i numeri */
        const fo = q(4.0, 0.8) * c3;
        o += on(fo, fr(206, 150, '1 − *ρ**^i*', '1 − *ρ**^N*', { size: 22, op: fo }) + tx(158, 158, '*h**_i* =', { size: 22, ta: 'end', op: fo }) + tx(256, 158, ', *ρ* = *q*/*p*', { size: 22, ta: 'start', op: fo }));
        const r1 = q(3.4, 0.6) * c3, r2 = q(7.0, 0.6) * c3, rp = q(9.2, 0.8) * c3, rd = q(11.0, 0.8) * c3;
        o += on(r1, tx(578, 122, 'gioco equo', { ff: SANS, size: 17, fill: C.ink, op: r1 }) + tx(578, 158, '0,5', { size: 36, op: rp }) + tx(578, 182, '100 partite', { ff: SANS, size: 17, fill: C.soft, op: rd }));
        o += on(r2, tx(578, 226, 'roulette', { ff: SANS, size: 17, fill: C.B, op: r2 }) + tx(578, 262, '0,368', { size: 36, fill: C.B, op: rp }) + tx(578, 286, '97,7 partite', { ff: SANS, size: 17, fill: C.soft, op: rd }));
        const pf = q(12.4, 0.8) * c3;
        o += on(pf, pills(342, [{ s: 'un piccolo svantaggio, ripetuto molte volte, pesa molto', col: C.hi, op: pf }]));
      }
      return o;
    },
  });

  /* ======================================================================
     5.24 · Quanto si aspetta una sequenza: due teste di fila, poi testa-croce
     ====================================================================== */
  const MN = { 0: [150, 168], 1: [320, 168], 2: [490, 168] }; // i tre stati: nessun progresso, ultimo lancio testa, sequenza completa
  const MC = {
    L0: loopC(MN[0], Math.PI), A01: edgeC(MN[0], MN[1], -26), A12: edgeC(MN[1], MN[2], -26), A10: edgeC(MN[1], MN[0], -26), L1: loopC(MN[1], -Math.PI / 2), L2: loopC(MN[2], 0),
  };
  const MK = { L0: loopTok(MN[0], Math.PI), A01: edgeC(MN[0], MN[1], -26, 0, 0), A12: edgeC(MN[1], MN[2], -26, 0, 0), A10: edgeC(MN[1], MN[0], -26, 0, 0), L1: loopTok(MN[1], -Math.PI / 2), L2: loopTok(MN[2], 0) };
  const MX = (k) => 120 + 46 * k; // la fila dei lanci
  /* moneta: T (testa, blu) o C (croce, arancio) */
  const mcoin = (x, y, head, op = 1, sc = 1) => {
    const col = head ? C.A : C.B;
    return g({ tf: T(x, y, sc), op }, circ(0, 0, 17, { fill: C.paper, stroke: col, sw: 2.2 }) + circ(0, 0, 17, { fill: col, fo: 0.18 }) + tx(0, 7, head ? 'T' : 'C', { size: 20, fill: col }));
  };
  /* etichetta di una freccia: T o C in colore, poi 1/2 */
  const mlab = (pos, head, op, size = 18) => (op > 0.004 ? txc(pos[0], pos[1] + 6, [[head ? 'T' : 'C', head ? C.A : C.B], [' · 1/2', C.soft]], { size, ff: SANS, op }) : '');
  const MA2 = 26.5, MA3 = 41.5; // inizio dei capitoli 2 e 3
  const MH1 = [0, 1, 0, 1, 1], MH2 = [1, 1, 0]; // i lanci: 1 = testa, 0 = croce (prima passeggiata C T C T T; seconda, per testa-croce, T T C)

  PV.add('patternmk', {
    sec: '5.24',
    short: 'Quanto si aspetta una sequenza',
    title: 'Quanto si aspetta una sequenza: due teste di fila e testa-croce',
    alt: 'Animazione: per aspettare due teste di fila si segue il progresso con tre stati (nessun progresso, ultima testa, due teste), una croce dopo una testa riporta a zero e le equazioni del primo passo t_0 = 1 + t_0/2 + t_1/2, t_1 = 1 + t_0/2 danno t_0 = 6; per testa-croce una nuova testa lascia il progresso intatto, t_1 = 2 e t_0 = 4. Le barre confrontano le attese medie: una testa 2 lanci, testa-croce 4, due teste di fila 6.',
    dur: 56,
    poster: 24.9,
    chap: [[0, 'Due teste di fila: tre stati'], [MA2, 'Testa-croce'], [MA3, 'Il confronto']],
    caps: [
      [0, 'Lanci una moneta equilibrata finché escono due teste di fila. Per seguire il progresso bastano tre stati.'],
      [7.8, 'Una croce subito dopo una testa cancella il progresso: si ricomincia dallo stato 0.'],
      [13.4, 'Siano *t*_0 e *t*_1 i lanci medi che mancano da 0 e da 1. Ogni freccia dà un termine: *t*_0 = 1 + 1/2 *t*_0 + 1/2 *t*_1 e *t*_1 = 1 + 1/2 *t*_0.'],
      [21.4, 'Sostituendo *t*_1 resta *t*_0/4 = 3/2, quindi *t*_0 = 6: servono in media 6 lanci.'],
      [MA2, 'Ora aspettiamo testa-croce. Da 1, una nuova testa lascia il progresso intatto, e solo la croce chiude.'],
      [MA2 + 8, 'Quindi *t*_1 = 1 + 1/2 *t*_1, cioè *t*_1 = 2, e *t*_0 = 1 + 1/2 *t*_0 + 1/2 × 2 = 4 lanci.'],
      [MA3, 'Per vedere una testa sola bastano in media 2 lanci. Per due teste di fila non ne servono 4 ma 6.'],
      [MA3 + 6.0, 'Ogni croce dopo una testa cancella il progresso; con testa-croce una nuova testa non lo cancella, e l’attesa è 4.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, MA2 - 0.9, 'Due teste di fila', 'tre stati per seguire il progresso') + heading(t, MA2 - 0.2, MA3 - 0.6, 'Aspettare testa-croce', 'cambia una freccia, e cambia l’attesa') + heading(t, MA3 + 0.1, 56.4, 'Tre attese a confronto', 'lanci medi prima di vedere la sequenza');
      const m12 = env(t, 0.2, MA3 - 0.4, 0.6);
      if (m12 > 0.004) {
        const sw = p(t, MA2 + 0.6, MA2 + 1.6); // passaggio fra le due macchine
        /* le frecce */
        const q = (a, d, e) => p(t, a, a + d, e);
        o += glow(MC.L0, C.hi, Math.max(bump(t, 5.4, 1.0), bump(t, MA2 + 0.0, 0.01)) * m12);
        o += edge(MC.L0, q(2.6, 0.6, E.io), C.soft, m12, 2.4) + mlab(polar(MN[0], Math.PI, NR + 30 + 34), false, q(3.0, 0.5) * m12);
        const g01 = Math.max(bump(t, 7.1, 1.0), bump(t, 10.1, 1.0), bump(t, MA2 + 3.6, 1.0)), g12 = Math.max(bump(t, 11.6, 1.0), bump(t, MA2 + 6.6, 1.0));
        o += glow(MC.A01, C.hi, g01 * m12) + glow(MC.A12, C.hi, g12 * m12);
        o += edge(MC.A01, q(3.0, 0.6, E.io), C.soft, m12, 2.4) + mlab(labAt(MC.A01, -20), true, q(3.4, 0.5) * m12);
        o += edge(MC.A12, q(3.4, 0.6, E.io), C.soft, m12, 2.4) + mlab(labAt(MC.A12, -20), true, q(3.8, 0.5) * m12 * (1 - sw)) + mlab(labAt(MC.A12, -20), false, q(3.8, 0.5) * m12 * sw);
        const a10 = q(3.8, 0.6, E.io) * (1 - sw);
        o += edge(MC.A10, a10, C.soft, m12 * (1 - sw), 2.4) + glow(MC.A10, C.hi, bump(t, 8.6, 1.0) * m12 * (1 - sw)) + mlab(labAt(MC.A10, -15), false, q(4.2, 0.5) * m12 * (1 - sw));
        const l1 = q(MA2 + 1.2, 0.8, E.io);
        o += edge(MC.L1, l1, C.soft, m12, 2.4) + glow(MC.L1, C.hi, bump(t, MA2 + 4.9, 1.0) * m12) + mlab(polar(MN[1], -Math.PI / 2, NR + 30 + 18), true, q(MA2 + 1.8, 0.5) * m12);
        o += edge(MC.L2, q(4.2, 0.6, E.io), C.soft, m12, 2.4) + elab(polar(MN[2], 0, NR + 30 + 22), '1', q(4.6, 0.5) * m12, 18, C.soft);
        /* i nodi e i loro nomi */
        for (let k = 0; k <= 2; k++) {
          const u = q(0.8 + 0.4 * k, 0.8, E.back);
          o += nd(MN[k], k, { sc: u, op: m12, col: k === 2 ? C.A : undefined, fo: k === 2 ? 0.3 : 0 });
        }
        const nm = q(2.0, 0.8) * m12;
        o += on(nm, tx(MN[0][0], 246, 'nessun progresso', { ff: SANS, size: 17, fill: C.soft, op: nm }) + tx(MN[1][0], 246, 'ultima: testa', { ff: SANS, size: 17, fill: C.soft, op: nm }));
        o += on(nm, tx(MN[2][0], 246, 'due teste', { ff: SANS, size: 17, fill: C.A, op: nm * (1 - sw) }) + tx(MN[2][0], 246, 'testa-croce', { ff: SANS, size: 17, fill: C.A, op: nm * sw }));
        /* i lanci: monete e pedina */
        const FL1 = [5.4, 7.0, 8.6, 10.2, 11.8], FL2 = [MA2 + 2.6, MA2 + 4.2, MA2 + 5.8];
        const lk1 = ['L0', 'A01', 'A10', 'A01', 'A12'], lk2 = ['A01', 'L1', 'A12'];
        const row = (fl, hs, ta, tb, op) => hs.map((h, k) => { const u = p(t, fl[k] - 0.1, fl[k] + 0.4, E.back); return u > 0.002 ? mcoin(MX(k), 292, !!h, op * Math.min(1, u * 2), u) : ''; }).join('');
        const r1 = env(t, 4.6, 13.2, 0.4) * m12, r2 = env(t, MA2 + 1.8, MA2 + 7.2, 0.4) * m12;
        o += on(r1, tx(62, 299, 'lanci', { ff: SANS, size: 17, fill: C.soft, op: r1 }) + row(FL1, MH1, 0, 0, r1));
        o += on(r2, tx(62, 299, 'lanci', { ff: SANS, size: 17, fill: C.soft, op: r2 }) + row(FL2, MH2, 0, 0, r2));
        o += walker(t, FL1.map((a, k) => [a, a + 1.0, MK[lk1[k]]]), MN[0], 4.8, 13.2) + walker(t, FL2.map((a, k) => [a, a + 1.0, MK[lk2[k]]]), MN[0], MA2 + 2.0, MA2 + 7.4);
        const fin1 = p(t, 12.8, 13.2) * (1 - fd(t, 14.0, 14.6)) * m12;
        o += on(fin1, pills(338, [{ s: 'fatto: dopo 5 lanci (questa volta)', col: C.hi, op: fin1 }]));
        /* le equazioni del primo passo, capitolo 1 */
        const ln1 = (a, y, parts, e0 = 0) => { const u = env(t, a, e0 || MA2 - 1.1, 0.4) * m12; return on(u, txc(320, y, parts, { size: 26, op: u })); };
        o += ln1(13.6, 288, [['*t*_0 = ', C.ink], ['1', C.B], [' + ', C.ink], ['1/2 *t*_0 ', C.B], ['+ ', C.ink], ['1/2 *t*_1', C.A]], 21.2);
        o += ln1(16.4, 320, [['*t*_1 = ', C.ink], ['1', C.B], [' + ', C.ink], ['1/2 *t*_0 ', C.B], ['+ ', C.ink], ['1/2 × 0', C.A]], 21.2);
        o += glow(MC.L0, C.hi, bump(t, 14.0, 1.2) * m12) + glow(MC.A01, C.hi, bump(t, 15.0, 1.2) * m12) + glow(MC.A10, C.hi, bump(t, 16.8, 1.2) * m12) + glow(MC.A12, C.hi, bump(t, 17.8, 1.2) * m12);
        /* si risolve: t_0 = 6 */
        o += ln1(21.6, 288, [['*t*_0 = 1 + *t*_0/2 + 1/2 + *t*_0/4', C.ink]], 23.8) + ln1(22.8, 322, [['*t*_0/4 = 3/2', C.ink]], 24.6);
        const f1 = p(t, 24.4, 25.0) * (1 - fd(t, MA2 - 1.1, MA2 - 0.3)) * m12;
        o += on(f1, tx(320, 296, '*t*_0 = 6', { size: 40, fill: C.A, op: f1 }) + pills(338, [{ s: 'in media 6 lanci per due teste di fila', col: C.hi, op: f1 }]));
        /* capitolo 2: testa-croce */
        const ln2 = (a, b, y, parts) => { const u = env(t, a, b, 0.4) * m12; return on(u, txc(320, y, parts, { size: 26, op: u })); };
        o += ln2(MA2 + 7.4, MA3 - 0.4, 282, [['*t*_1 = ', C.ink], ['1', C.B], [' + ', C.ink], ['1/2 *t*_1', C.A]]);
        o += ln2(MA2 + 9.6, MA3 - 0.4, 313, [['*t*_0 = ', C.ink], ['1', C.B], [' + ', C.ink], ['1/2 *t*_0 ', C.B], ['+ ', C.ink], ['1/2 × 2', C.A]]);
        const e1 = p(t, MA2 + 8.8, MA2 + 9.4) * (1 - fd(t, MA3 - 0.8, MA3 - 0.3)) * m12, e2 = p(t, MA2 + 12.0, MA2 + 12.6) * (1 - fd(t, MA3 - 0.8, MA3 - 0.3)) * m12;
        o += on(e1, tx(432, 282, '= 2', { size: 30, fill: C.A, ta: 'start', op: e1 })) + on(e2, tx(480, 313, '= 4', { size: 30, fill: C.A, ta: 'start', op: e2 }));
        o += glow(MC.L1, C.hi, bump(t, MA2 + 7.8, 1.2) * m12);
        const p4 = p(t, MA2 + 12.8, MA2 + 13.6) * (1 - fd(t, MA3 - 0.8, MA3 - 0.3)) * m12;
        o += on(p4, pills(342, [{ s: 'in media 4 lanci per testa-croce', col: C.hi, op: p4 }]));
      }

      /* capitolo 3: le tre attese a confronto */
      const c3 = env(t, MA3 - 0.2, 56.6, 0.6);
      if (c3 > 0.004) {
        const q = (a, d, e) => p(t, MA3 + a, MA3 + a + d, e);
        const U = 62, X0 = 208, rows = [[118, 'una testa', 2, C.A, 0.8, 0.4], [182, 'due teste di fila', 6, C.B, 2.6, 0.5], [246, 'testa-croce', 4, C.C, 7.6, 0.5]];
        rows.forEach(([y, lab, n, col, ta, dt]) => {
          const lo = q(ta - 0.4, 0.5) * c3;
          o += on(lo, tx(X0 - 14, y + 7, lab, { ff: SANS, size: 17, fill: C.ink, ta: 'end', op: lo }));
          for (let k = 0; k < n; k++) {
            const u = q(ta + dt * k, 0.4, E.back), extra = lab === 'due teste di fila' && k >= 4;
            if (u > 0.002) o += rect(X0 + U * k + 2, y - 18, U - 4, 36, { rx: 5, fill: col, fo: extra ? 0.95 : 0.55, stroke: C.ink, sw: 1.4, op: c3 * Math.min(1, u * 2) });
          }
          const nv = q(ta + dt * (n - 1) + 0.4, 0.5) * c3;
          o += on(nv, tx(X0 + U * n + 12, y + 10, n, { size: 34, fill: col, ta: 'start', op: nv }));
        });
        /* il «4» ingenuo per due teste di fila, che non basta */
        const nv4 = q(3.9, 0.5) * (1 - q(5.9, 0.6)) * c3;
        o += on(nv4, ln(X0 + U * 4, 150, X0 + U * 4, 214, { stroke: C.ink, sw: 2, da: '5 4', op: nv4 }) + tx(X0 + U * 4, 142, 'non 4', { ff: SANS, size: 17, fill: C.ink, op: nv4 }));
        const w2 = q(6.0, 0.6) * c3, w3 = q(10.2, 0.6) * c3;
        o += on(w2, tx(X0 + U * 5, 144, 'ogni croce cancella il progresso', { ff: SANS, size: 17, fill: C.B, ta: 'middle', op: w2 * (1 - q(7.4, 0.5)) }));
        o += on(w3, pills(334, [{ s: 'con testa-croce una nuova testa non cancella il progresso', col: C.C, op: w3 }]));
      }
      return o;
    },
  });
})();
