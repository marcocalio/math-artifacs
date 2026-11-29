/* =========================================================================
   pv-parte5c.js — video della Parte 5 (Catene di Markov), blocco C: sezioni 5.28-5.36
   (il comportamento a lungo andare: la distribuzione stazionaria, il teorema di convergenza,
   il teorema ergodico e i tempi di ritorno, il bilancio dettagliato, PageRank).
   Le altre sezioni della Parte 5 stanno in pv-parte5.js e pv-parte5b.js; il ripasso 'parte5'
   è in pv-parte5z.js.
   Si appoggia a pv.js: ogni video è un PV.add(id, {...}).
   Tutti i tempi sono in secondi; le coordinate sono nel riquadro 640 × 360.
   ========================================================================= */
(function () {
  'use strict';
  const { f, lerp, clamp, seg, E, p, rnd, C, SANS, T, rect, circ, ln, path, g, draw, tx, txc, check, cross, vis, on, bump, heading, pills, wipe } = PV.h;
  const OK = 'var(--verde)', NO = 'var(--rosso)';
  const nc = (v, d = 1) => v.toFixed(d).replace('.', ','); // numero con la virgola
  const q4 = (v) => String(Math.round(v * 1e4) / 1e4).replace('.', ','); // fino a 4 decimali, senza zeri finali: 0,6701 · 0,8 · 1
  const fd = (t, a, b) => p(t, a, b, E.lin); // dissolvenza lineare da a a b

  /* ---------- le catene dei testi: meteo (sole, pioggia) e distributore (regolare, lento, guasto) ---------- */
  const mmul = (A, B) => A.map((r) => B[0].map((_, j) => r.reduce((s, a, k) => s + a * B[k][j], 0)));
  const mpow = (P, N) => { const o = [P.map((r, i) => r.map((_, j) => +(i === j)))]; for (let n = 1; n <= N; n++) o.push(mmul(o[n - 1], P)); return o; }; // [P^0, P^1, …, P^N]
  const PW = [[0.8, 0.2], [0.4, 0.6]];
  const PD = [[0.8, 0.2, 0], [0.3, 0.5, 0.2], [0.4, 0, 0.6]];
  const PWn = mpow(PW, 60), PDn = mpow(PD, 60);
  const PI3 = PDn[60][0]; // la stazionaria del distributore: (0,625; 0,25; 0,125)
  const SOLE = C.B, PIOG = C.A; // colori del meteo: sole arancio, pioggia blu
  const SD = [C.A, C.B, C.C]; // regolare, lento, guasto

  /* ---------- aiuti di disegno per i grafi ---------- */
  const head = (x, y, a, col, op = 1, sw = 2.4, h = 10.5) => path(`M${f(x)} ${f(y)}L${f(x - h * Math.cos(a - 0.42))} ${f(y - h * Math.sin(a - 0.42))}L${f(x - h * Math.cos(a + 0.42))} ${f(y - h * Math.sin(a + 0.42))}Z`, { fill: col, stroke: col, sw: 1, lj: 'round', op }); // punta di freccia piena (sw: lo spessore della freccia, non usato)
  /* freccia diritta da (x1,y1) a (x2,y2) che si disegna (u da 0 a 1); la punta compare a fine corsa */
  function arrow(x1, y1, x2, y2, u, col, op = 1, sw = 2.4) {
    let o = path(`M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`, { stroke: col, sw, op, lc: 'round', ...draw(u) });
    if (u > 0.92) o += head(x2, y2, Math.atan2(y2 - y1, x2 - x1), col, op, sw);
    return o;
  }
  const qpt = (x1, y1, cx, cy, x2, y2, s) => [(1 - s) ** 2 * x1 + 2 * (1 - s) * s * cx + s * s * x2, (1 - s) ** 2 * y1 + 2 * (1 - s) * s * cy + s * s * y2]; // punto di una quadratica
  /* arco fra due nodi (centri a e b, raggi ra e rb): bend > 0 inarca a destra del verso di percorrenza (negativo: a sinistra) */
  function edge(ax, ay, bx, by, ra, rb, bend, gap = 3) {
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), cx = (ax + bx) / 2 - (dy / L) * bend, cy = (ay + by) / 2 + (dx / L) * bend;
    const ua = Math.hypot(cx - ax, cy - ay), ub = Math.hypot(cx - bx, cy - by);
    return { x1: ax + ((cx - ax) / ua) * (ra + gap), y1: ay + ((cy - ay) / ua) * (ra + gap), cx, cy, x2: bx + ((cx - bx) / ub) * (rb + gap), y2: by + ((cy - by) / ub) * (rb + gap), mx: (ax + bx) / 2, my: (ay + by) / 2 };
  }
  /* freccia lungo un arco, che si disegna (u da 0 a 1) */
  function cedge(e, u, col, op = 1, sw = 2.4) {
    let o = path(`M${f(e.x1)} ${f(e.y1)}Q${f(e.cx)} ${f(e.cy)} ${f(e.x2)} ${f(e.y2)}`, { stroke: col, sw, op, lc: 'round', ...draw(u) });
    if (u > 0.92) o += head(e.x2, e.y2, Math.atan2(e.y2 - e.cy, e.x2 - e.cx), col, op, sw);
    return o;
  }
  /* posto dell’etichetta di un arco: il punto di mezzo, spostato di d verso l’esterno della curva */
  function elab(e, d) {
    const [x, y] = qpt(e.x1, e.y1, e.cx, e.cy, e.x2, e.y2, 0.5), vx = e.cx - e.mx, vy = e.cy - e.my, L = Math.hypot(vx, vy) || 1;
    return [x + (vx / L) * d, y + (vy / L) * d];
  }
  /* posizione di un segnaposto in volo: dal suo posto dentro un nodo fino all’inizio dell’arco, lungo l’arco e poi fino al posto d’arrivo */
  const fpath = (e, ax, ay, bx, by, s) => {
    const a = 0.22;
    if (s < a) return [lerp(ax, e.x1, s / a), lerp(ay, e.y1, s / a)];
    if (s > 1 - a) return [lerp(e.x2, bx, (s - 1 + a) / a), lerp(e.y2, by, (s - 1 + a) / a)];
    return qpt(e.x1, e.y1, e.cx, e.cy, e.x2, e.y2, (s - a) / (1 - 2 * a));
  };
  /* cappio di un nodo (x, y, r) verso l’angolo ang (gradi; 0 = destra, 90 = giù) */
  function loopG(x, y, r, ang, sz = 30) {
    const a = (ang * Math.PI) / 180, s = 0.5, k = r + sz * 1.7, c = (da, rr) => [x + rr * Math.cos(a + da), y + rr * Math.sin(a + da)];
    return { P1: c(-s, r), C1: c(-s * 1.15, k), C2: c(s * 1.15, k), P2: c(s, r + 3), lx: x + (r + sz * 1.25 + 12) * Math.cos(a), ly: y + (r + sz * 1.25 + 12) * Math.sin(a) };
  }
  function loop(x, y, r, ang, u, col, op = 1, sw = 2.4, sz = 30) {
    const L = loopG(x, y, r, ang, sz);
    let o = path(`M${f(L.P1[0])} ${f(L.P1[1])}C${f(L.C1[0])} ${f(L.C1[1])} ${f(L.C2[0])} ${f(L.C2[1])} ${f(L.P2[0])} ${f(L.P2[1])}`, { stroke: col, sw, op, lc: 'round', ...draw(u) });
    if (u > 0.92) o += head(L.P2[0], L.P2[1], Math.atan2(L.P2[1] - L.C2[1], L.P2[0] - L.C2[0]), col, op, sw);
    return o;
  }
  /* nodo con etichetta dentro; glow = 0..1 lo evidenzia */
  function node(x, y, r, label, col, op = 1, a = {}) {
    const { size = 20, sw = 2.6, glow = 0, sc = 1, dy = 0 } = a;
    return g({ op, tf: T(x, y, sc) }, circ(0, 0, r, { fill: C.paper, stroke: col, sw: sw + 1.2 * glow }) + circ(0, 0, r, { fill: col, fo: 0.14 + 0.26 * glow }) + (label !== '' ? tx(0, size * 0.34 + dy, label, { size }) : ''));
  }
  /* il segnalino: dischetto d’oro con il bordo scuro, x e y = centro, sc = scala */
  const token = (x, y, op = 1, sc = 1) => g({ op, tf: T(x, y, sc) }, circ(0, 0, 9, { fill: C.hi, stroke: C.ink, sw: 2 }) + circ(0, 0, 3, { fill: C.ink }));
  /* barra che sale da base (x = centro) */
  const bar = (x, base, h, w, col, op = 1, a = {}) => (h > 0.3 ? rect(x - w / 2, base - h, w, h, { rx: 3, fill: col, fo: 0.85, op, ...a }) : '');

  /* ======================================================================
     5.28-5.29 · A lungo andare: la catena dimentica la partenza; π = πP, entra quanto esce
     ====================================================================== */
  const WS = [[6.4, 1], [8.5, 2], [10.6, 3], [12.7, 5], [14.8, 10]]; // [istante in cui parte lo spostamento, giorno raggiunto]
  function wday(t) { // [giorno di partenza, giorno di arrivo, avanzamento 0..1]
    let a = 0, b = 0, u = 0;
    for (const [t0, n] of WS) if (t >= t0) { a = b; b = n; u = E.io(seg(t, t0, t0 + 0.9)); }
    return [a, b, u];
  }
  /* i 15 segnaposto della catena del meteo: 10 al sole e 5 sotto la pioggia, con i loro posti dentro i due nodi */
  const SLOT_S = [[-20, -24], [0, -24], [20, -24], [-30, 0], [-10, 0], [10, 0], [30, 0], [-20, 24], [0, 24], [20, 24]];
  const SLOT_P = [[-10, -12], [10, -12], [-20, 12], [0, 12], [20, 12]];
  const TSTEP = [[38.2, [2, 6], [2, 3]], [41.6, [5, 9], [3, 4]]]; // [istante, posti che lasciano il sole, posti che lasciano la pioggia]
  const GN = { s: [200, 218], p: [440, 218], r: 48 }; // nodi del meteo nel capitolo 2

  /* diagramma dei flussi π_i p_ij del distributore: ogni blocco a sinistra si spartisce fra gli stati d’arrivo; i blocchi a destra sono la somma di ciò che entra */
  const SK = (() => {
    const HS = 160, X0 = 120, X1 = 392, W = 30, Y0 = 108, GAP = 14, tops = [], rib = [], so = [0, 0, 0], dof = [0, 0, 0];
    let y = Y0;
    for (let i = 0; i < 3; i++) { tops.push(y); y += PI3[i] * HS + GAP; }
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const v = PI3[i] * PD[i][j], w = v * HS;
      if (v <= 1e-9) continue;
      rib.push({ i, j, v, a0: tops[i] + so[i], a1: tops[i] + so[i] + w, b0: tops[j] + dof[j], b1: tops[j] + dof[j] + w });
      so[i] += w;
      dof[j] += w;
    }
    return { HS, X0, X1, W, tops, rib };
  })();
  const skPath = (r) => { const xa = SK.X0 + SK.W, xb = SK.X1, xm = (xa + xb) / 2; return `M${xa} ${f(r.a0)}C${xm} ${f(r.a0)} ${xm} ${f(r.b0)} ${xb} ${f(r.b0)}L${xb} ${f(r.b1)}C${xm} ${f(r.b1)} ${xm} ${f(r.a1)} ${xa} ${f(r.a1)}Z`; };

  PV.add('stazionariamk', {
    sec: '5.28–5.29',
    short: 'La distribuzione stazionaria',
    title: 'A lungo andare: la legge di Xₙ si stabilizza e il limite è una distribuzione stazionaria, π = πP',
    alt: 'Animazione: sul meteo le barre della legge di Xₙ, partite da sole o da pioggia, si fermano sugli stessi valori 2/3 e 1/3; poi 15 copie della catena mostrano che quello che esce da ogni stato uguaglia quello che entra, cioè π = πP, e un diagramma di flussi lo conferma per il distributore di biglietti con tre stati.',
    dur: 60,
    poster: 17.5,
    chap: [[0, 'La catena dimentica la partenza'], [26.6, 'Quello che entra è quello che esce'], [46, 'Anche con tre stati']],
    caps: [
      [0, 'Lascio girare il meteo, una volta partendo da un giorno di sole e una volta da un giorno di pioggia.'],
      [6.4, 'Le barre sono la legge del tempo al giorno *n*. Al giorno 1 il sole vale 0,8 oppure 0,4; al giorno 3, 0,688 oppure 0,624.'],
      [13.2, 'Al giorno 10 sono 0,6667 e 0,6666: le due partenze non si distinguono più. La catena ha dimenticato da dove è partita.'],
      [20, 'Resta 2/3 di sole. Nella formula a due stati il termine della partenza ha il fattore 0,4^{n}, che tende a 0.'],
      [26.6, 'Il limite non è un vettore qualunque: in *μ*^{(n+1)} = *μ*^{(n)}*P* il primo membro tende a *π* e il secondo a *πP*. Quindi *π* = *πP*.'],
      [33.8, 'Prendo 15 copie del meteo: 10 al sole e 5 con la pioggia, cioè la legge (2/3; 1/3), e le faccio muovere.'],
      [40.2, 'Dal sole escono 2 copie (0,2 di 10) e ne entrano 2 (0,4 di 5): esce quanto entra, restano 10 e 5.'],
      [46, 'Con tre stati si sommano tutte le frecce che entrano in uno stato: 0,5 + 0,075 + 0,05 dà proprio 0,625.'],
      [52.4, 'Una legge che il passo dopo lascia uguale è stazionaria. La catena si muove sempre: è la legge a non cambiare.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 26.2, 'La catena dimentica la partenza', 'meteo: la legge del tempo al giorno *n*') + heading(t, 26.8, 45.6, 'Quello che entra è quello che esce', '*π* = *πP*: la legge non cambia più') + heading(t, 46.2, 60.4, 'Anche con tre stati', 'distributore di biglietti');

      /* capitolo 1: le barre del meteo da due partenze diverse */
      const c1 = vis(t, 0.3, 26.2, 0.5, 0.6);
      if (c1 > 0.004) {
        const [a, b, u] = wday(t), shown = u >= 0.5 ? b : a, BY = 286, BS = 140;
        for (const k of [0, 1]) {
          const cx = k ? 490 : 150, ap = p(t, 0.5 + 0.4 * k, 1.4 + 0.4 * k) * c1, gr = p(t, 1 + 0.4 * k, 2.2 + 0.4 * k, E.back);
          const ps = lerp(PWn[a][k][0], PWn[b][k][0], u), pp = 1 - ps, vs = PWn[shown][k][0];
          o += txc(cx, 108, k ? [['si parte dalla ', C.ink], ['pioggia', PIOG]] : [['si parte dal ', C.ink], ['sole', SOLE]], { size: 20, op: ap });
          o += ln(cx - 82, BY, cx + 82, BY, { stroke: C.soft, sw: 1.8, op: ap });
          o += bar(cx - 44, BY, ps * BS * gr, 56, SOLE, ap) + bar(cx + 44, BY, pp * BS * gr, 56, PIOG, ap);
          o += on(ap * gr, tx(cx - 44, BY - ps * BS * gr - 9, q4(vs), { size: 20, op: ap * gr }) + tx(cx + 44, BY - pp * BS * gr - 9, q4(1 - vs), { size: 20, op: ap * gr }));
          o += tx(cx - 44, BY + 22, 'sole', { ff: SANS, size: 17, fill: SOLE, op: ap }) + tx(cx + 44, BY + 22, 'pioggia', { ff: SANS, size: 17, fill: PIOG, op: ap });
        }
        /* al centro: il giorno e la differenza fra le due partenze */
        const cc = p(t, 3, 4) * c1, pop = WS.reduce((m, [t0]) => Math.max(m, bump(t, t0 + 0.3, 0.8)), 0), gp = lerp(0.4 ** a, 0.4 ** b, u);
        o += tx(320, 148, 'giorno', { ff: SANS, size: 17, fill: C.soft, op: cc });
        o += g({ op: cc, tf: T(320, 196, 1 + 0.16 * pop) }, tx(0, 0, String(shown), { size: 52 }));
        o += tx(320, 240, 'differenza', { ff: SANS, size: 17, fill: C.soft, op: cc });
        o += rect(245, 250, 150, 10, { rx: 3, stroke: C.soft, sw: 1.4, op: cc }) + rect(245, 250, Math.max(1.5, 150 * gp), 10, { rx: 3, fill: C.hi, fo: 0.95, op: cc });
        o += tx(320, 292, '0,4^{' + shown + '} = ' + q4(0.4 ** shown), { size: 20, op: cc });
        /* i livelli 2/3 e 1/3 */
        const dl = fd(t, 16.4, 17.6) * c1;
        for (const [v, s] of [[2 / 3, '2/3'], [1 / 3, '1/3']]) {
          const y = BY - v * BS;
          o += on(dl, ln(60, y, 240, y, { stroke: C.ink, sw: 2, da: '7 5', op: dl }) + ln(400, y, 580, y, { stroke: C.ink, sw: 2, da: '7 5', op: dl }) + tx(54, y + 7, s, { size: 20, ta: 'end', op: dl }) + tx(586, y + 7, s, { size: 20, ta: 'start', op: dl }));
        }
        const pl = fd(t, 21.4, 22.4) * c1;
        o += on(pl, pills(338, [{ s: '*p*_{11}^{(n)} = 2/3 + (1/3) · 0,4^{n}  →  2/3', col: C.hi, op: pl }]));
      }

      /* capitolo 2: π = πP e le 15 copie che si muovono */
      const c2 = vis(t, 26.8, 45.8, 0.6, 0.7);
      if (c2 > 0.004) {
        /* la derivazione: μ(n+1) = μ(n)P; se μ(n) tende a π, π = πP */
        const dv = c2 * (1 - fd(t, 33.2, 34)), l1 = p(t, 27.4, 28.6) * dv, l2 = p(t, 29.4, 30.6) * dv, l3 = p(t, 31.6, 32.6) * dv;
        if (dv > 0.004) {
          o += on(l1, tx(296, 140, '*μ*^{(n+1)}', { size: 34, ta: 'end', op: l1 }) + tx(320, 140, '=', { size: 34, op: l1 }) + tx(344, 140, '*μ*^{(n)}*P*', { size: 34, ta: 'start', op: l1 }));
          const ua = p(t, 29.4, 30.5);
          o += on(l2, arrow(256, 162, 284, 222, ua, C.hi, l2, 2.8) + arrow(388, 162, 360, 222, ua, C.hi, l2, 2.8) + tx(320, 196, 'per *n* → ∞', { ff: SANS, size: 17, fill: C.soft, op: l2 }));
          o += on(l3, tx(300, 262, '*π*', { size: 34, ta: 'end', op: l3 }) + tx(322, 262, '=', { size: 34, op: l3 }) + tx(342, 262, '*πP*', { size: 34, ta: 'start', op: l3 }));
          const bx = p(t, 32.2, 33.2) * dv;
          o += on(bx, rect(256, 232, 144, 44, { rx: 8, stroke: C.hi, sw: 3, op: bx }));
        }
        /* il grafo con i segnaposto */
        const gv = c2 * p(t, 34.2, 35.2), [sx, sy] = GN.s, [px, py] = GN.p, R = GN.r;
        if (gv > 0.004) {
          const eT = edge(sx, sy, px, py, R, R, -64), eB = edge(px, py, sx, sy, R, R, -64);
          o += cedge(eT, p(t, 34.6, 35.6), SOLE, gv) + cedge(eB, p(t, 34.8, 35.8), PIOG, gv);
          const ls = loopG(sx, sy, R, 180), lp = loopG(px, py, R, 0);
          o += loop(sx, sy, R, 180, p(t, 35, 36), SOLE, gv) + loop(px, py, R, 0, p(t, 35.2, 36.2), PIOG, gv);
          o += node(sx, sy, R, '', SOLE, gv) + node(px, py, R, '', PIOG, gv);
          const al = fd(t, 35.6, 36.4) * gv, fe = fd(t, 38.8, 39.4) * (1 - fd(t, 43.6, 44.1)) * gv, pn = al * Math.max(1 - fd(t, 38.3, 38.8), fd(t, 44.1, 44.6));
          const [tx1, ty1] = elab(eT, -24), [tx2, ty2] = elab(eB, -24);
          o += on(al, tx(ls.lx, ls.ly + 7, '0,8', { size: 20, op: al }) + tx(lp.lx, lp.ly + 7, '0,6', { size: 20, op: al }));
          o += on(pn, tx(tx1, ty1 + 6, '0,2', { size: 20, op: pn }) + tx(tx2, ty2 + 6, '0,4', { size: 20, op: pn }));
          o += on(fe, tx(tx1, ty1 + 6, '0,2 × 10 = 2', { size: 20, op: fe }) + tx(tx2, ty2 + 6, '0,4 × 5 = 2', { size: 20, op: fe }));
          o += on(al, txc(sx, sy - R - 14, [['sole: ', SOLE], ['10 su 15', C.ink]], { size: 20, op: al }) + txc(px, py - R - 14, [['pioggia: ', PIOG], ['5 su 15', C.ink]], { size: 20, op: al }));
          /* i segnaposto: fermi nei loro posti, oppure in volo lungo gli archi */
          const rest = [], fly = [], mvS = [], mvP = [];
          TSTEP.forEach(([t0, ss, rr]) => ss.forEach((si, i) => { const s1 = E.io(seg(t, t0 + 0.25 * i, t0 + 0.25 * i + 1.1)); mvS.push([si, rr[i], s1]); mvP.push([rr[i], si, s1]); }));
          const mv = (list, idx) => list.find(([a2, , s1]) => a2 === idx && s1 > 0 && s1 < 1);
          SLOT_S.forEach(([dx, dy], i) => {
            const m = mv(mvS, i);
            if (m) fly.push(fpath(eT, sx + dx, sy + dy, px + SLOT_P[m[1]][0], py + SLOT_P[m[1]][1], m[2])); else rest.push([sx + dx, sy + dy]);
          });
          SLOT_P.forEach(([dx, dy], i) => {
            const m = mv(mvP, i);
            if (m) fly.push(fpath(eB, px + dx, py + dy, sx + SLOT_S[m[1]][0], sy + SLOT_S[m[1]][1], m[2])); else rest.push([px + dx, py + dy]);
          });
          const tk = fd(t, 36.2, 37) * gv;
          o += rest.map(([x, y]) => circ(x, y, 7, { fill: C.ink, fo: 0.75, op: tk })).join('') + fly.map(([x, y]) => circ(x, y, 8.5, { fill: C.hi, stroke: C.ink, sw: 1.6, op: gv })).join('');
          /* esce / entra */
          const ee = fd(t, 39.6, 40.6) * (1 - fd(t, 45, 45.8)) * c2;
          o += on(ee, tx(sx, sy + R + 34, 'esce 2 · entra 2', { size: 20, op: ee }) + tx(px, py + R + 34, 'esce 2 · entra 2', { size: 20, op: ee }));
        }
        const pl2 = fd(t, 42.8, 43.8) * c2;
        o += on(pl2, pills(338, [{ s: 'entra = esce in ogni stato  ⟹  *π* = *πP*', col: C.hi, op: pl2 }]));
      }

      /* capitolo 3: il distributore, le frecce che entrano in ogni stato */
      const c3 = vis(t, 46.2, 60.4, 0.6, 0.01);
      if (c3 > 0.004) {
        const names = ['regolare', 'lento', 'guasto'], lf = p(t, 46.8, 47.8) * c3, rb = p(t, 51.4, 52.4) * c3, hot = p(t, 52.6, 53.6);
        o += on(lf, tx(SK.X0 + SK.W / 2, 96, 'ora', { ff: SANS, size: 17, fill: C.soft, op: lf }));
        o += on(rb, tx(SK.X1 + SK.W / 2, 96, 'dopo un passo', { ff: SANS, size: 17, fill: C.soft, op: rb }));
        for (let i = 0; i < 3; i++) {
          const h = PI3[i] * SK.HS, cy = SK.tops[i] + h / 2;
          o += on(lf, rect(SK.X0, SK.tops[i], SK.W, h, { rx: 3, fill: SD[i], fo: 0.85, op: lf }) + tx(SK.X0 - 8, cy - 3, names[i], { ff: SANS, size: 17, fill: SD[i], ta: 'end', op: lf }) + tx(SK.X0 - 8, cy + 19, q4(PI3[i]), { size: 22, ta: 'end', op: lf }));
          const va = rb * (1 - fd(t, 53.2, 54)), vb = fd(t, 53.6, 54.4) * c3, lx = SK.X1 + SK.W + 12;
          o += on(va, tx(lx, cy + 8, q4(PI3[i]), { size: 22, ta: 'start', op: va }));
          if (i === 0) o += on(vb, tx(lx, cy - 3, '0,5 + 0,075 + 0,05', { size: 20, ta: 'start', op: vb }) + tx(lx, cy + 22, '= 0,625', { size: 20, ta: 'start', op: vb }));
          else o += on(vb, tx(lx, cy + 7, i === 1 ? '0,125 + 0,125 = 0,25' : '0,05 + 0,075 = 0,125', { size: 18, ta: 'start', op: vb }));
        }
        const rw = p(t, 47.8, 51.4, E.io);
        if (rw > 0.004) {
          const inner = SK.rib.map((r) => path(skPath(r), { fill: SD[r.i], fo: (r.j === 0 ? 0.42 + 0.3 * hot : 0.42 - 0.24 * hot), op: c3 })).join('');
          o += wipe('cp-stazionariamk-sk-' + Math.round(t * 100), SK.X0 + SK.W, 90, SK.X1 - SK.X0 - SK.W, 240, rw, inner);
          o += SK.rib.filter((r) => r.v >= 0.4).map((r) => tx((SK.X0 + SK.W + SK.X1) / 2, (r.a0 + r.a1 + r.b0 + r.b1) / 4 + 6, q4(r.v), { ff: SANS, size: 17, op: c3 * fd(t, 50.2, 51.2) * (r.j === 0 ? 1 : 1 - 0.5 * hot) })).join('');
        }
        o += on(rb, SK.rib.map((r) => rect(SK.X1, r.b0, SK.W, r.b1 - r.b0, { fill: SD[r.i], fo: 0.85, op: rb })).join(''));
        const hl = hot * (1 - fd(t, 58, 58.8)) * c3;
        o += on(hl, rect(SK.X1 - 4, SK.tops[0] - 4, SK.W + 8, PI3[0] * SK.HS + 8, { rx: 5, stroke: C.hi, sw: 3.2, op: hl }));
        const pa = fd(t, 53.4, 54.2) * (1 - fd(t, 56.6, 57.2)) * c3, pb = fd(t, 56.8, 57.6) * c3;
        o += on(pa, pills(338, [{ s: '0,625 × 0,8 + 0,25 × 0,3 + 0,125 × 0,4 = 0,625', col: C.hi, op: pa }]));
        o += on(pb, pills(338, [{ s: '(0,625; 0,25; 0,125) *P* = (0,625; 0,25; 0,125)', col: C.hi, op: pb }]));
      }
      return o;
    },
  });

  /* ======================================================================
     5.32 · Il teorema di convergenza: le righe di Pⁿ diventano tutte π; i due casi che falliscono; il fattore (1 − a − b)ⁿ
     ====================================================================== */
  const CVX = [190, 268, 346], CVY = [154, 200, 246]; // celle della matrice 3 × 3 (capitolo 1)
  const CS = [[9.2, 2], [11.2, 3], [13.2, 5], [15.2, 10], [18.2, 50]]; // [istante, potenza raggiunta]
  function cday(t) { // [potenza di partenza, potenza d’arrivo, avanzamento 0..1]
    let a = 1, b = 1, u = 0;
    for (const [t0, n] of CS) if (t >= t0) { a = b; b = n; u = E.io(seg(t, t0, t0 + 0.8)); }
    return [a, b, u];
  }
  const dev = (n) => { let m = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m = Math.max(m, Math.abs(PDn[n][i][j] - PI3[j])); return m; }; // scarto massimo di Pⁿ da π
  const D2 = [[108, 218], [272, 218]]; // i due nodi del capitolo 2
  const PST = (k) => 24.6 + 1.15 * (k - 1); // istante in cui parte il passo k (catena periodica)
  const IST = (k) => 36.6 + 1.15 * (k - 1); // idem per P = I
  const SD2 = [C.A, C.B]; // stati 1 e 2 delle catene a due stati
  const FP = [ // i tre casi del capitolo 3: successioni p_11^(n)
    { name: 'meteo', fac: '0,4^{n}', ver: 'converge a 2/3', col: C.A, v: (n) => 2 / 3 + (1 / 3) * 0.4 ** n, lim: 2 / 3, ls: '2/3', ok: true },
    { name: '*a* = *b* = 1', fac: '(−1)^{n}', ver: 'oscilla, non converge', col: C.B, v: (n) => 0.5 + 0.5 * (-1) ** n, lim: 0.5, ls: '1/2', ok: false },
    { name: '*a* = *b* = 0', fac: '1^{n}', ver: 'ricorda la partenza', col: C.C, v: () => 1, lim: null, ls: '', ok: false },
  ];

  PV.add('convergenzamk', {
    sec: '5.32',
    short: 'Il teorema di convergenza',
    title: 'Il teorema di convergenza: le righe di Pⁿ tendono a π, se la catena è irriducibile e aperiodica',
    alt: 'Animazione: le righe di Pⁿ del distributore di biglietti (finito, irriducibile, aperiodico) diventano tutte uguali a π; poi la catena che alterna 1, 2, 1, 2 e quella con P = I mostrano che senza aperiodicità o senza irriducibilità non c’è convergenza, e con due stati il fattore (1 − a − b)ⁿ spiega i tre casi.',
    dur: 60,
    poster: 21,
    chap: [[0, 'Il caso che converge'], [22.5, 'Se manca un’ipotesi'], [46.2, 'Due stati: tutto insieme']],
    caps: [
      [0, 'Esiste π, ma la catena ci arriva? Oltre agli stati finiti servono due ipotesi: irriducibile e aperiodica.'],
      [7, 'Il distributore le ha entrambe. Le righe di *P*^{n} sono la legge dello stato dopo *n* ore, da ciascuna partenza.'],
      [14, 'Le righe si assomigliano sempre di più: già a *n* = 10 differiscono da π per meno di 0,0005, e a *n* = 50 sono uguali a π.'],
      [22.5, 'Senza aperiodicità: la catena che alterna 1, 2, 1, 2 ha π = (1/2, 1/2), ma *P*^{n} è *I* per *n* pari e *P* per *n* dispari.'],
      [30.2, 'Le righe di *P*^{n} non diventano mai uguali a π: non c’è convergenza.'],
      [34.6, 'Senza irriducibilità: con *P* = *I* ogni stato è una classe chiusa, e la catena resta dove è partita.'],
      [41.6, '*P*^{n} = *I* non ha righe uguali: il limite dipende dalla partenza.'],
      [46.2, 'Con due stati la formula di 5.10 mostra tutto: la probabilità *p*_{11}^{(n)} contiene il fattore (1 − *a* − *b*)^{n}.'],
      [52.8, 'Nel meteo vale 0,4^{n} e sparisce; con *a* = *b* = 1 oscilla; con *a* = *b* = 0 non cambia. Converge se 0 < *a* + *b* < 2.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 22, 'Il caso che converge', 'distributore di biglietti: finito, irriducibile, aperiodico') + heading(t, 22.8, 45.8, 'Se manca un’ipotesi', 'il teorema non vale') + heading(t, 46.4, 60.4, 'Due stati: tutto insieme', '*p*_{11}^{(n)} = *π*_1 + *a*/(*a* + *b*) · (1 − *a* − *b*)^{n}');

      /* capitolo 1: le righe di Pⁿ del distributore diventano tutte uguali a π */
      const c1 = vis(t, 0.3, 22.4, 0.5, 0.6);
      if (c1 > 0.004) {
        const slide = E.io(seg(t, 6.6, 7.8));
        [['stati finiti', 1.2], ['irriducibile', 3.1], ['aperiodica', 5]].forEach(([s, t0], k) => {
          const a = fd(t, t0, t0 + 0.6) * c1, u = p(t, t0 + 0.4, t0 + 1.1, E.lin);
          o += on(a, pills(150 + 46 * k, [{ s, icon: 'ok', col: OK, op: a, u }], lerp(320, 520, slide)));
        });
        const mv = p(t, 7, 8) * c1, [a, b, u] = cday(t), shown = u >= 0.5 ? b : a;
        if (mv > 0.004) {
          ['regolare', 'lento', 'guasto'].forEach((s, j) => (o += tx(CVX[j], 122, s, { ff: SANS, size: 17, fill: SD[j], op: mv })));
          ['da regolare', 'da lento', 'da guasto'].forEach((s, i) => (o += tx(144, CVY[i] + 6, s, { ff: SANS, size: 17, fill: SD[i], ta: 'end', op: mv })));
          o += tx(86, 126, '*P*^{' + shown + '}', { size: 30, op: mv });
          const all = p(t, 19.4, 20.4);
          for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
            const v = lerp(PDn[a][i][j], PDn[b][i][j], u);
            o += rect(CVX[j] - 37, CVY[i] - 20, 74, 40, { rx: 6, fill: C.paper, stroke: C.soft, sw: 1.4, op: mv }) + rect(CVX[j] - 37, CVY[i] - 20, 74, 40, { rx: 6, fill: SD[j], fo: 0.06 + 0.5 * v, op: mv });
            if (all > 0.004) o += rect(CVX[j] - 37, CVY[i] - 20, 74, 40, { rx: 6, stroke: C.hi, sw: 2.6, op: all * c1 });
            o += tx(CVX[j], CVY[i] + 7, nc(v, 3), { size: 20, op: mv });
          }
          const pr = fd(t, 14, 15) * c1;
          o += on(pr, tx(144, 300, '*π*', { size: 28, ta: 'end', op: pr }));
          for (let j = 0; j < 3; j++) if (pr > 0.004) o += rect(CVX[j] - 37, 278, 74, 40, { rx: 6, fill: C.hi, fo: 0.22, stroke: C.hi, sw: 2.2, op: pr }) + tx(CVX[j], 305, nc(PI3[j], 3), { size: 20, op: pr });
          /* scarto massimo da π */
          const dv = lerp(dev(a), dev(b), u), sc = fd(t, 9, 10) * c1;
          o += tx(520, 292, 'scarto massimo da *π*', { ff: SANS, size: 17, fill: C.soft, op: sc }) + tx(520, 318, dv < 1e-4 ? '< 0,0001' : dv < 1e-3 ? nc(dv, 5) : q4(dv), { size: 24, fill: C.ink, op: sc });
        }
        const pl = fd(t, 19.6, 20.4) * c1;
        o += on(pl, pills(342, [{ s: 'le tre righe sono uguali a *π*', icon: 'ok', col: OK, op: pl, u: p(t, 19.8, 20.6, E.lin) }], 250));
      }

      /* capitolo 2: la catena periodica, poi P = I */
      const c2 = vis(t, 22.8, 45.8, 0.6, 0.6);
      if (c2 > 0.004) {
        const per = c2 * (1 - fd(t, 33.8, 34.6)), idn = c2 * fd(t, 34.8, 35.6);
        const [x1, y1] = D2[0], [x2, y2] = D2[1], R = 36;
        const mat = (vals, shown, op, hi) => { // matrice 2 × 2 di Pⁿ
          let r = tx(505, 122, '*P*^{' + shown + '}', { size: 30, op });
          ['a 1', 'a 2'].forEach((s, j) => (r += tx(470 + 70 * j, 154, s, { ff: SANS, size: 17, fill: SD2[j], op })));
          ['da 1', 'da 2'].forEach((s, i) => (r += tx(425, 189 + 46 * i, s, { ff: SANS, size: 17, fill: SD2[i], ta: 'end', op })));
          for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
            const v = vals[i][j];
            r += rect(435 + 70 * j, 162 + 46 * i, 68, 42, { rx: 6, fill: C.paper, stroke: C.soft, sw: 1.4, op }) + rect(435 + 70 * j, 162 + 46 * i, 68, 42, { rx: 6, fill: SD2[j], fo: 0.06 + 0.5 * v, op }) + tx(469 + 70 * j, 190 + 46 * i, String(v), { size: 22, op });
          }
          return r;
        };
        /* periodo 2 */
        if (per > 0.004) {
          const ga = p(t, 23.2, 24.2) * per, eT = edge(x1, y1, x2, y2, R, R, -36), eB = edge(x2, y2, x1, y1, R, R, -36);
          o += cedge(eT, p(t, 23.2, 24), C.A, per) + cedge(eB, p(t, 23.4, 24.2), C.B, per);
          o += node(x1, y1, R, '1', C.A, per, { size: 24, dy: -9 }) + node(x2, y2, R, '2', C.B, per, { size: 24, dy: -9 });
          const [lx1, ly1] = elab(eT, 16), [lx2, ly2] = elab(eB, 16);
          o += on(ga, tx(lx1, ly1 + 6, '1', { size: 20, op: ga }) + tx(lx2, ly2 + 6, '1', { size: 20, op: ga }));
          let k = 0;
          while (k < 7 && t >= PST(k + 1)) k++;
          const u = k ? E.io(seg(t, PST(k), PST(k) + 0.8)) : 0, shown = k && u >= 0.5 ? k : Math.max(0, k - 1), from = k ? (k - 1) % 2 : 0;
          let tp = [x1, y1 + 17];
          if (k) tp = from === 0 ? fpath(eT, x1, y1 + 17, x2, y2 + 17, u) : fpath(eB, x2, y2 + 17, x1, y1 + 17, u);
          o += token(tp[0], tp[1], ga);
          const m = shown % 2 ? [[0, 1], [1, 0]] : [[1, 0], [0, 1]];
          o += mat(m, shown, ga, false);
          const pi = fd(t, 27, 28) * per;
          o += on(pi, tx(505, 292, '*π* = (1/2, 1/2)', { size: 22, op: pi }));
          const vp = fd(t, 30.4, 31.2) * per;
          o += on(vp, pills(338, [{ s: 'le righe non diventano mai uguali a *π*', icon: 'no', col: NO, op: vp, u: p(t, 30.6, 31.4, E.lin) }]));
          o += on(ga, tx(190, 106, 'catena periodica', { ff: SANS, size: 17, fill: C.soft, op: ga }));
        }
        /* P = I: due classi chiuse */
        if (idn > 0.004) {
          const ga = p(t, 35, 36) * idn;
          o += loop(x1, y1, R, 180, p(t, 35, 35.9), C.A, idn) + loop(x2, y2, R, 0, p(t, 35.2, 36.1), C.B, idn);
          const l1 = loopG(x1, y1, R, 180), l2 = loopG(x2, y2, R, 0);
          o += node(x1, y1, R, '1', C.A, idn, { size: 24, dy: -9 }) + node(x2, y2, R, '2', C.B, idn, { size: 24, dy: -9 });
          o += on(ga, tx(l1.lx, l1.ly + 7, '1', { size: 20, op: ga }) + tx(l2.lx, l2.ly + 7, '1', { size: 20, op: ga }));
          let k = 0;
          while (k < 6 && t >= IST(k + 1)) k++;
          const sh = k ? bump(t, IST(k), 0.8) : 0, shown = k && t >= IST(k) + 0.4 ? k : Math.max(0, k - 1);
          o += token(x1, y1 + 17 - 9 * sh, ga) + token(x2, y2 + 17 - 9 * sh, ga);
          o += mat([[1, 0], [0, 1]], shown, ga, false);
          const pi = fd(t, 38, 39) * idn;
          o += on(pi, tx(505, 292, 'ogni *π* è stazionaria', { size: 22, op: pi }));
          const vp = fd(t, 41.8, 42.6) * idn;
          o += on(vp, pills(338, [{ s: 'righe diverse: il limite dipende dalla partenza', icon: 'no', col: NO, op: vp, u: p(t, 42, 42.8, E.lin) }]));
          o += on(ga, tx(190, 106, 'due classi chiuse', { ff: SANS, size: 17, fill: C.soft, op: ga }));
        }
      }

      /* capitolo 3: la formula a due stati, tre scelte di (a, b) */
      const c3 = vis(t, 46.4, 60.4, 0.6, 0.01);
      if (c3 > 0.004) {
        FP.forEach((c, i) => {
          const x0 = 46 + 200 * i, yb = 286, hy = 90, pa = fd(t, 47 + 0.3 * i, 47.8 + 0.3 * i) * c3;
          const X = (n) => x0 + 17.5 * n, Y = (v) => yb - hy * v;
          o += on(pa, ln(x0, yb, x0 + 146, yb, { stroke: C.soft, sw: 1.6, op: pa }) + ln(x0, yb, x0, yb - hy - 6, { stroke: C.soft, sw: 1.6, op: pa }));
          o += on(pa, tx(x0 - 8, yb + 6, '0', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: pa }) + tx(x0 - 8, Y(1) + 6, '1', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: pa }) + tx(x0, yb + 24, '0', { ff: SANS, size: 17, fill: C.soft, op: pa }) + tx(X(8), yb + 24, '8', { ff: SANS, size: 17, fill: C.soft, op: pa }) + tx(x0 + 152, yb + 6, '*n*', { size: 20, fill: C.soft, ta: 'start', op: pa }));
          o += on(pa, c.ok ? check(x0 + 8, 116, 17, p(t, 53, 53.8, E.lin), { op: pa }) : cross(x0 + 8, 116, 17, p(t, 53.4 + 0.7 * i, 54.2 + 0.7 * i, E.lin), { op: pa }));
          o += on(pa, tx(x0 + 24, 123, c.name, { size: 20, ta: 'start', op: pa }) + txc(x0, 150, [['fattore ', C.soft], [c.fac, C.hi]], { size: 20, ta: 'start', op: pa }));
          if (c.lim !== null) o += on(pa, ln(x0, Y(c.lim), x0 + 146, Y(c.lim), { stroke: C.ink, sw: 1.8, da: '6 4', op: pa * 0.8 }) + tx(x0 + 152, Y(c.lim) + 6, c.ls, { size: 17, ff: SANS, fill: C.soft, ta: 'start', op: pa }));
          let d = '', dots = '';
          for (let n = 0; n <= 8; n++) {
            const u = p(t, 48.4 + 0.55 * n, 48.9 + 0.55 * n, E.back);
            if (u <= 0.004) continue;
            d += (d ? 'L' : 'M') + f(X(n)) + ' ' + f(Y(c.v(n)));
            dots += circ(X(n), Y(c.v(n)), 5.6 * clamp(u, 0, 1.2), { fill: c.col, stroke: C.paper, sw: 1.2, op: c3 });
          }
          o += path(d, { stroke: c.col, sw: 1.8, lj: 'round', so: 0.55, op: c3 }) + dots;
          const va = fd(t, 53.2 + 0.7 * i, 54 + 0.7 * i) * c3;
          o += on(va, tx(x0, 176, c.ver, { ff: SANS, size: 17, fill: c.ok ? OK : NO, ta: 'start', op: va }));
        });
        const fp = fd(t, 56.4, 57.2) * c3;
        o += on(fp, pills(338, [{ s: 'converge se 0 < *a* + *b* < 2, con velocità γ = |1 − *a* − *b*| = 0,4', col: C.hi, op: fp }]));
      }
      return o;
    },
  });

  /* ======================================================================
     5.33 · Il teorema ergodico: una sola traiettoria, la frazione di tempo in ogni stato e il tempo medio di ritorno
     ====================================================================== */
  const ERG = (() => { // una traiettoria simulata del meteo (0 = sole, 1 = pioggia), partendo dal sole; cs[d] = giorni di sole fra i primi d
    const x = [0], cs = [0];
    for (let k = 1; k < 3000; k++) { const u = rnd(14626393 + k); x.push(x[k - 1] === 0 ? (u < 0.8 ? 0 : 1) : (u < 0.4 ? 0 : 1)); }
    for (let i = 0; i < 3000; i++) cs.push(cs[i] + (x[i] === 0 ? 1 : 0));
    return { x, cs };
  })();
  const EW0 = 56, EWN = 36; // la finestra di 36 giorni del capitolo 2
  const EWIN = ERG.x.slice(EW0, EW0 + EWN);
  const ERAIN = EWIN.map((v, i) => (v ? i : -1)).filter((i) => i >= 0); // posti dei giorni di pioggia nella finestra
  const EGAPS = ERAIN.slice(1).map((v, i) => v - ERAIN[i]); // 6, 8, 1, 1, 6, 1, 4, 2, 1, 1, 2: media 3
  const E0 = 1.8, ESL = 0.5; // il primo giorno compare a 1,8 s, poi uno ogni mezzo secondo fino al giorno 12
  function eday(t) { // giorni trascorsi nella traiettoria del capitolo 1
    if (t < E0) return 0;
    if (t < E0 + 11 * ESL + 0.4) return Math.min(12, 1 + Math.floor((t - E0) / ESL));
    if (t >= 22) return 300;
    return Math.round(12 + 288 * seg(t, E0 + 11 * ESL + 0.4, 22) ** 1.6);
  }
  /* le due barre della frazione di tempo (centri cx0 e cx1, base by, altezza per 1 = bs) */
  function fbars(cx0, cx1, by, bs, f0, f1, c0, c1, op, vals) {
    let r = ln(cx0 - 38, by, cx1 + 38, by, { stroke: C.soft, sw: 1.8, op });
    r += bar(cx0, by, f0 * bs, 56, c0, op) + bar(cx1, by, f1 * bs, 56, c1, op);
    if (vals) r += tx(cx0, by - f0 * bs - 9, nc(f0, 3), { size: 20, op, stroke: C.paper, sw: 4, paint_order: 'stroke', lj: 'round' }) + tx(cx1, by - f1 * bs - 9, nc(f1, 3), { size: 20, op, stroke: C.paper, sw: 4, paint_order: 'stroke', lj: 'round' });
    return r;
  }
  const PZ = (k) => 48.2 + 0.45 * k; // istante in cui il segnaposto della catena periodica fa il passo k

  PV.add('ergodicomk', {
    sec: '5.33',
    short: 'Il teorema ergodico',
    title: 'Il teorema ergodico: una traiettoria lunga, le frazioni di tempo e il tempo medio di ritorno 1/π',
    alt: 'Animazione: una sola traiettoria simulata del meteo riempie un calendario di giorni di sole e di pioggia e la frazione di tempo in ogni stato si assesta su 2/3 e 1/3, cioè su π; i tempi di ritorno fra due piogge hanno media 3 = 1/π (3/2 per il sole), e la catena che alterna 1, 2, 1, 2 passa metà del tempo in ciascuno stato anche se Pⁿ non converge.',
    dur: 60,
    poster: 24.6,
    chap: [[0, 'Una traiettoria lunga'], [26.5, 'Il tempo medio di ritorno'], [47.4, 'Anche con periodo 2']],
    caps: [
      [0, 'Il teorema ergodico segue una sola traiettoria osservata a lungo, invece di molte copie a un istante.'],
      [6.6, 'Ecco il meteo giorno per giorno: ogni quadratino è un giorno di sole o di pioggia, e i contatori salgono.'],
      [13.4, 'Le barre sono la frazione di tempo passata in ogni stato: all’inizio ballano, poi si assestano.'],
      [20.4, 'A lungo andare la frazione di giorni di sole tende a 2/3 e quella di pioggia a 1/3: sono i valori di π.'],
      [26.5, 'Il tempo di ritorno: fra due giorni di pioggia passano 6, 8, 1, 1, 6, … giorni. Ne faccio la media.'],
      [34, 'Fa 3: dodici giorni di pioggia su 36, cioè una ogni 3. Con π = 1/3 il tempo medio di ritorno è 1/π.'],
      [40.4, 'Per il sole π = 2/3 e il ritorno arriva in media dopo 3/2 giorni. Con il primo passo: 1 + 0,2 × 2,5 = 1,5.'],
      [47.4, 'Senza aperiodicità: la catena che alterna 1, 2, 1, 2 passa metà del tempo in ciascuno stato.'],
      [54, 'Anche se *P*^{n} non converge, la frazione di tempo sì: il teorema ergodico regge.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 26, 'Una traiettoria lunga', 'la frazione di tempo in ogni stato') + heading(t, 26.8, 47, 'Il tempo medio di ritorno', '*m*_i = tempo medio per tornare in *i*') + heading(t, 47.8, 60.4, 'Anche con periodo 2', 'la catena che alterna 1, 2, 1, 2, …');

      /* capitolo 1: il calendario di una sola traiettoria e le barre della frazione di tempo */
      const c1 = vis(t, 0.3, 26, 0.5, 0.6);
      if (c1 > 0.004) {
        const d = eday(t), ap = p(t, 0.6, 1.6) * c1, X0 = 28, Y0 = 112, PT = 13;
        o += tx(X0, 102, 'una sola traiettoria', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: ap });
        o += rect(X0 - 4, Y0 - 4, 30 * PT + 7, 10 * PT + 7, { rx: 4, stroke: C.line, sw: 1.4, op: ap });
        let cells = '';
        for (let k = 0; k < d; k++) {
          const born = d <= 14 ? p(t, E0 + ESL * k, E0 + ESL * k + 0.4, E.back) : 1;
          if (born <= 0) continue;
          const cx = X0 + (k % 30) * PT + (PT - 1.5) / 2, cy = Y0 + Math.floor(k / 30) * PT + (PT - 1.5) / 2, sz = (PT - 1.5) * clamp(born, 0, 1.15);
          cells += rect(cx - sz / 2, cy - sz / 2, sz, sz, { rx: 2, fill: ERG.x[k] ? PIOG : SOLE, fo: 0.88, op: c1 });
        }
        o += cells;
        /* contatori */
        const ds = ERG.cs[d], dp = d - ds, ct = p(t, 1.4, 2.2) * c1;
        o += tx(X0, 276, 'giorno', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: ct }) + tx(X0 + 64, 278, String(d), { size: 30, ta: 'start', op: ct });
        o += rect(X0 + 150, 262, 14, 14, { rx: 3, fill: SOLE, fo: 0.88, op: ct }) + tx(X0 + 172, 276, 'sole: ' + ds, { size: 22, ta: 'start', op: ct });
        o += rect(X0 + 150, 292, 14, 14, { rx: 3, fill: PIOG, fo: 0.88, op: ct }) + tx(X0 + 172, 306, 'pioggia: ' + dp, { size: 22, ta: 'start', op: ct });
        /* le barre */
        const fb = p(t, 1.4, 2.4) * c1, f0 = d ? ds / d : 0, f1 = d ? dp / d : 0, BYY = 290, BSS = 140;
        o += on(fb, tx(530, 102, 'frazione di tempo', { ff: SANS, size: 17, fill: C.soft, op: fb }));
        o += on(fb, fbars(490, 570, BYY, BSS, f0, f1, SOLE, PIOG, fb, d > 0));
        o += on(fb, tx(490, BYY + 24, 'sole', { ff: SANS, size: 17, fill: SOLE, op: fb }) + tx(570, BYY + 24, 'pioggia', { ff: SANS, size: 17, fill: PIOG, op: fb }));
        const dl = fd(t, 21.4, 22.6) * c1;
        for (const [v, s2] of [[2 / 3, '2/3'], [1 / 3, '1/3']]) {
          const y = BYY - v * BSS;
          o += on(dl, ln(462, y, 600, y, { stroke: C.ink, sw: 2, da: '7 5', op: dl }) + tx(456, y + 7, s2, { size: 20, ta: 'end', op: dl }));
        }
        const pl = fd(t, 23.4, 24.4) * c1;
        o += on(pl, pills(340, [{ s: '*V*_n(*i*)/*n*  →  *π*_i   con probabilità 1', col: C.hi, op: pl }]));
      }

      /* capitolo 2: i tempi di ritorno nella traiettoria */
      const c2 = vis(t, 26.8, 47, 0.6, 0.6);
      if (c2 > 0.004) {
        const PT = 16.5, X0 = 23, YR = 192, SZ = 15, fr0 = p(t, 27.2, 28.6, E.lin);
        const rainFocus = 1 - fd(t, 40.2, 41), sunFocus = fd(t, 40.2, 41);
        let cells = '';
        for (let i = 0; i < EWN; i++) {
          const u = clamp(fr0 * EWN - i, 0, 1), isR = EWIN[i] === 1, op = c2 * u * (isR ? 1 - 0.65 * sunFocus : 1 - 0.7 * rainFocus * fd(t, 28.4, 29.2));
          cells += rect(X0 + i * PT, YR - SZ / 2, SZ, SZ, { rx: 2.5, fill: isR ? PIOG : SOLE, fo: 0.9, op });
        }
        o += cells;
        o += on(fr0, tx(X0, 224, '36 giorni di fila', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: c2 * fr0 }));
        /* gli intervalli fra due piogge consecutive */
        const gx = (i) => X0 + i * PT + SZ / 2;
        EGAPS.forEach((gp, k) => {
          const t0 = k < 5 ? 28.8 + 0.65 * k : 32.3 + 0.25 * (k - 5), u = p(t, t0, t0 + 0.5, E.out), op = u * c2 * (1 - fd(t, 40, 40.8));
          if (u <= 0.004) return;
          const a = gx(ERAIN[k]), b = gx(ERAIN[k + 1]);
          o += path(`M${f(a)} 176V168H${f(b)}V176`, { stroke: C.hi, sw: 2, lj: 'round', op });
          o += tx((a + b) / 2, 160, String(gp), { size: 20, op });
        });
        const mean = fd(t, 34, 34.8) * (1 - fd(t, 40, 40.8)) * c2;
        o += on(mean, txc(320, 124, [['11 intervalli, 33 giorni:  ', C.soft], ['media 3 giorni', C.ink]], { size: 24, op: mean }));
        /* le due schede: π e tempo medio di ritorno */
        const card = (x, col, l1, l2, op) => rect(x, 236, 276, 76, { rx: 10, fill: C.paper, stroke: col, sw: 2.2, op }) + rect(x, 236, 276, 76, { rx: 10, fill: col, fo: 0.08, op }) + tx(x + 138, 266, l1, { size: 22, op }) + tx(x + 138, 298, l2, { size: 26, op });
        const kr = fd(t, 36.2, 37.2) * c2, ks = fd(t, 41.6, 42.6) * c2;
        o += on(kr, card(34, PIOG, '*π* = 12/36 = 1/3', '*m* = 1/*π* = 3 giorni', kr));
        o += on(ks, card(330, SOLE, '*π* = 24/36 = 2/3', '*m* = 1/*π* = 3/2 giorni', ks));
        const fs = fd(t, 44.8, 45.8) * c2;
        o += on(fs, pills(341, [{ s: 'controllo: *m*_{sole} = 1 + 0,2 × 2,5 = 1,5', icon: 'ok', col: OK, op: fs, u: p(t, 45, 45.8, E.lin) }]));
      }

      /* capitolo 3: la catena che alterna 1, 2, 1, 2 passa metà del tempo in ciascuno stato */
      const c3 = vis(t, 47.8, 60.4, 0.6, 0.01);
      if (c3 > 0.004) {
        const [x1, y1] = [96, 196], [x2, y2] = [252, 196], R = 36, ga = p(t, 48, 49) * c3;
        const eT = edge(x1, y1, x2, y2, R, R, -36), eB = edge(x2, y2, x1, y1, R, R, -36);
        o += cedge(eT, p(t, 48, 48.8), C.A, c3) + cedge(eB, p(t, 48.2, 49), C.B, c3);
        o += node(x1, y1, R, '1', C.A, c3, { size: 24, dy: -9 }) + node(x2, y2, R, '2', C.B, c3, { size: 24, dy: -9 });
        const [lx1, ly1] = elab(eT, 16), [lx2, ly2] = elab(eB, 16);
        o += on(ga, tx(lx1, ly1 + 6, '1', { size: 20, op: ga }) + tx(lx2, ly2 + 6, '1', { size: 20, op: ga }));
        let k = 0;
        while (k < 20 && t >= PZ(k + 1)) k++;
        const u = k ? E.io(seg(t, PZ(k), PZ(k) + 0.38)) : 0, from = k ? (k - 1) % 2 : 0, shown = k && u >= 0.5 ? k : Math.max(0, k - 1);
        let tp = [x1, y1 + 17];
        if (k) tp = from === 0 ? fpath(eT, x1, y1 + 17, x2, y2 + 17, u) : fpath(eB, x2, y2 + 17, x1, y1 + 17, u);
        o += token(tp[0], tp[1], ga);
        /* la sequenza dei passi e le barre */
        const n = shown + 1; // stati visitati: X_0, …, X_shown
        let cs = '';
        for (let j = 0; j < n; j++) cs += rect(36 + j * 17, 276, 15, 15, { rx: 2.5, fill: j % 2 ? C.B : C.A, fo: 0.9, op: c3 });
        o += on(ga, cs + tx(36, 262, 'stati visitati', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: ga }));
        const v1 = Math.ceil(n / 2), v2 = Math.floor(n / 2), fb = p(t, 48.6, 49.6) * c3;
        o += on(fb, tx(530, 102, 'frazione di tempo', { ff: SANS, size: 17, fill: C.soft, op: fb }) + fbars(490, 570, 290, 140, v1 / n, v2 / n, C.A, C.B, fb, true) + tx(490, 314, 'stato 1', { ff: SANS, size: 17, fill: C.A, op: fb }) + tx(570, 314, 'stato 2', { ff: SANS, size: 17, fill: C.B, op: fb }));
        const dl = fd(t, 51, 52) * c3;
        o += on(dl, ln(462, 220, 600, 220, { stroke: C.ink, sw: 2, da: '7 5', op: dl }) + tx(456, 227, '1/2', { size: 20, ta: 'end', op: dl }));
        const pa = fd(t, 53.8, 54.6) * c3, pb = fd(t, 56, 56.8) * c3;
        o += on(pa, pills(340, [{ s: '*P*^{n} non converge', icon: 'no', col: NO, op: pa, u: p(t, 54, 54.8, E.lin) }, { s: 'la frazione di tempo → 1/2', icon: 'ok', col: OK, op: pb, u: p(t, 56.2, 57, E.lin) }]));
      }
      return o;
    },
  });

  /* ======================================================================
     5.34-5.35 · Il bilancio dettagliato: due frecce con lo stesso flusso; la sala d’attesa e il turista
     ====================================================================== */
  /* freccia spessa (un flusso): arco di spessore w con una punta piena che cresce con lo spessore; u = quanto è disegnata */
  function fedge(e, u, col, op, w) {
    const dx = e.x2 - e.cx, dy = e.y2 - e.cy, L = Math.hypot(dx, dy) || 1, hl = 1.5 * w + 4, hw = 0.95 * w + 3, ux = dx / L, uy = dy / L;
    const bx = e.x2 - ux * hl, by = e.y2 - uy * hl;
    let o = path(`M${f(e.x1)} ${f(e.y1)}Q${f(e.cx)} ${f(e.cy)} ${f(bx)} ${f(by)}`, { stroke: col, sw: w, op, so: 0.9, ...draw(u) });
    if (u > 0.9) o += `<path${PV.h.at({ d: `M${f(e.x2)} ${f(e.y2)}L${f(bx - uy * hw)} ${f(by + ux * hw)}L${f(bx + uy * hw)} ${f(by - ux * hw)}Z`, fill: col, fo: 0.95, op })}/>`;
    return o;
  }
  /* i punti che scorrono lungo un arco: n punti equidistanti, v giri al secondo */
  const flowDots = (e, t, n, v, col, op, r = 4.6) => {
    let o = '';
    for (let k = 0; k < n; k++) {
      const s = (t * v + k / n) % 1, [x, y] = qpt(e.x1, e.y1, e.cx, e.cy, e.x2, e.y2, s);
      o += circ(x, y, r, { fill: C.paper, stroke: col, sw: 1.4, op: op * Math.min(1, s * 8, (1 - s) * 8) });
    }
    return o;
  };
  const BSA = [1, 0.6, 0.36, 0.216]; // π della sala d’attesa, non normalizzato
  const BSN = BSA.reduce((a, b) => a + b, 0); // 2,176
  const TN = [[130, 150], [330, 150], [330, 290], [130, 290]]; // le quattro piazze del turista
  const TE = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2]]; // le cinque strade
  const TD = [3, 2, 3, 2]; // i gradi

  PV.add('bilanciomk', {
    sec: '5.34–5.35',
    short: 'Il bilancio dettagliato',
    title: 'Il bilancio dettagliato πᵢpᵢⱼ = πⱼpⱼᵢ: la sala d’attesa e la passeggiata su un grafo',
    alt: 'Animazione: sul meteo le due frecce fra sole e pioggia portano lo stesso flusso, 2/15 (bilancio dettagliato πᵢpᵢⱼ = πⱼpⱼᵢ), che sommato dà πP = π, e la rotazione 1 → 2 → 3 → 1 mostra che non è necessario; poi nella sala d’attesa π ∝ (1; 0,6; 0,36; 0,216) e nel turista fra le quattro piazze π è proporzionale al grado.',
    dur: 60,
    poster: 10.8,
    chap: [[0, 'Due frecce, lo stesso flusso'], [24.2, 'La sala d’attesa'], [42.2, 'Il turista fra le piazze']],
    caps: [
      [0, 'Il bilancio dettagliato uguaglia i flussi coppia per coppia, non solo in totale.'],
      [5.4, 'Meteo, π = (2/3; 1/3): da sole a pioggia 2/3 × 0,2 = 2/15; da pioggia a sole 1/3 × 0,4 = 2/15.'],
      [12, 'Se *π*_i *p*_ij = *π*_j *p*_ji per ogni coppia, sommando su *i* si trova *πP* = *π*: π è stazionaria.'],
      [18.4, 'Non è necessario: nella rotazione 1 → 2 → 3 → 1 π è uniforme, ma il flusso va in un solo verso.'],
      [24.2, 'Sala d’attesa del barbiere: si passa solo fra stati vicini, quindi basta bilanciare le coppie (*k*, *k* + 1).'],
      [30.4, 'Con 0,3 verso l’alto e 0,5 verso il basso: *π*_k × 0,3 = *π*_{k+1} × 0,5, cioè *π*_{k+1} = 0,6 *π*_k.'],
      [36.4, 'Quindi *π* ∝ (1; 0,6; 0,36; 0,216). Normalizzando, le sedie sono tutte occupate il 9,9% del tempo.'],
      [42.2, 'Il turista fra quattro piazze: ogni strada porta 1/10 in entrambi i versi, quindi vale il bilancio dettagliato.'],
      [49, 'Perciò *π* è proporzionale al grado: grado/10 = (0,3; 0,2; 0,3; 0,2), perché la somma dei gradi è 10.'],
      [55.4, 'Ritorno medio alla piazza 1: 1/0,3 = 10/3 passi; alla piazza 2: 1/0,2 = 5.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 24, 'Due frecce, lo stesso flusso', '*π*_i *p*_ij = *π*_j *p*_ji') + heading(t, 24.8, 41.8, 'La sala d’attesa del barbiere', 'stato = clienti in attesa: si passa solo fra stati vicini') + heading(t, 42.6, 60.4, 'Il turista fra le piazze', 'passeggiata su un grafo: *p*_vw = 1/grado(*v*)');

      /* capitolo 1: i flussi del meteo, la somma, la rotazione */
      const c1 = vis(t, 0.3, 24, 0.5, 0.6);
      if (c1 > 0.004) {
        const sa = c1 * (1 - fd(t, 11.4, 12.2)), sf = c1 * fd(t, 12.2, 13) * (1 - fd(t, 17.6, 18.4)), sr = c1 * fd(t, 18.6, 19.4);
        /* il meteo con i due flussi */
        if (sa > 0.004) {
          const a = [200, 226], b = [450, 226], ra = 54, rb = 38, ap = p(t, 0.4, 1.6) * sa, eT = edge(a[0], a[1], b[0], b[1], ra, rb, -64), eB = edge(b[0], b[1], a[0], a[1], rb, ra, -64);
          o += fedge(eT, p(t, 2.6, 4, E.io), SOLE, sa, 11) + fedge(eB, p(t, 3, 4.4, E.io), PIOG, sa, 11);
          o += node(a[0], a[1], ra, '', SOLE, ap) + node(b[0], b[1], rb, '', PIOG, ap);
          o += tx(a[0], a[1] - 4, 'sole', { size: 24, op: ap }) + tx(b[0], b[1] - 6, 'pioggia', { size: 19, op: ap });
          const pa = fd(t, 1.6, 2.6) * sa;
          o += on(pa, txc(a[0], a[1] + 24, [['*π* = ', C.soft], ['2/3', C.ink]], { size: 20, op: pa }) + txc(b[0], b[1] + 16, [['*π* = ', C.soft], ['1/3', C.ink]], { size: 17, op: pa }));
          const dots = fd(t, 4.4, 5.4) * sa;
          o += on(dots, flowDots(eT, t, 3, 0.3, SOLE, dots) + flowDots(eB, t, 3, 0.3, PIOG, dots));
          const [x1, y1] = elab(eT, 20), [x2, y2] = elab(eB, 20), l1 = fd(t, 6.4, 7.4) * sa, l2 = fd(t, 8.4, 9.4) * sa;
          o += on(l1, tx(x1, y1, '2/3 × 0,2 = 2/15', { size: 20, op: l1 }));
          o += on(l2, tx(x2, y2 + 14, '1/3 × 0,4 = 2/15', { size: 20, op: l2 }));
          const eq = fd(t, 9.8, 10.6) * sa;
          o += on(eq, tx(325, 240, '=', { size: 52, fill: C.hi, op: eq }));
        }
        /* la somma su i */
        if (sf > 0.004) {
          const r1 = fd(t, 12.4, 13.2) * sf, r2 = fd(t, 14.2, 15) * sf, r3 = fd(t, 15.8, 16.6) * sf, bx = p(t, 16.4, 17.2) * sf;
          o += on(r1, tx(320, 130, '*π*_i *p*_ij = *π*_j *p*_ji', { size: 34, op: r1 }) + tx(320, 158, 'per ogni coppia di stati', { ff: SANS, size: 17, fill: C.soft, op: r1 }));
          o += on(r2, tx(320, 212, 'Σ_i *π*_i *p*_ij = Σ_i *π*_j *p*_ji = *π*_j Σ_i *p*_ji', { size: 26, op: r2 }) + tx(320, 238, 'sommo su *i*', { ff: SANS, size: 17, fill: C.soft, op: r2 }));
          o += on(r3, tx(320, 286, '= *π*_j   perché la riga *j* ha somma 1', { size: 26, op: r3 }));
          o += on(bx, rect(214, 308, 212, 44, { rx: 8, stroke: C.hi, sw: 3, op: bx }) + tx(320, 340, '*πP* = *π*', { size: 32, op: bx }));
        }
        /* la rotazione 1 → 2 → 3 → 1 */
        if (sr > 0.004) {
          const N = [[320, 134], [440, 282], [200, 282]], R = 30, ap = fd(t, 18.8, 19.8) * sr, cyc = [[0, 1], [1, 2], [2, 0]];
          cyc.forEach(([i, j], k) => {
            const e = edge(N[i][0], N[i][1], N[j][0], N[j][1], R, R, 0, 4);
            o += fedge(e, p(t, 19.6 + 0.4 * k, 20.4 + 0.4 * k, E.io), C.C, sr, 7);
          });
          N.forEach(([x, y], k) => (o += node(x, y, R, String(k + 1), C.C, ap, { size: 24 })));
          const e12 = edge(N[0][0], N[0][1], N[1][0], N[1][1], R, R, 0, 4), [mx, my] = qpt(e12.x1, e12.y1, e12.cx, e12.cy, e12.x2, e12.y2, 0.5);
          const l1 = fd(t, 20.6, 21.4) * sr, l2 = fd(t, 21.8, 22.6) * sr, g21 = edge(N[1][0], N[1][1], N[0][0], N[0][1], R, R, -30, 4), [gx, gy] = qpt(g21.x1, g21.y1, g21.cx, g21.cy, g21.x2, g21.y2, 0.5);
          o += on(l1, tx(mx + 30, my - 14, '*π*_1 *p*_12 = 1/3', { size: 20, ta: 'start', op: l1 }));
          o += on(l2, path(`M${f(g21.x1)} ${f(g21.y1)}Q${f(g21.cx)} ${f(g21.cy)} ${f(g21.x2)} ${f(g21.y2)}`, { stroke: C.soft, sw: 2.2, da: '6 5', op: l2 }) + cross(gx, gy, 18, p(t, 21.9, 22.6, E.lin), { op: l2 }) + tx(gx - 22, gy + 30, '*π*_2 *p*_21 = 0', { size: 20, ta: 'end', op: l2 }));
          const pl = fd(t, 20.2, 21) * sr;
          o += on(pl, tx(104, 168, '*π* = (1/3, 1/3, 1/3)', { size: 20, ta: 'start', op: pl }) + tx(104, 192, 'è stazionaria', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: pl }));
        }
      }

      /* capitolo 2: la sala d'attesa, π_{k+1} = 0,6 π_k */
      const c2 = vis(t, 24.8, 41.8, 0.6, 0.6);
      if (c2 > 0.004) {
        const BXN = [110, 250, 390, 530], BYN = 142, BR = 28, BB = 308, BH = 100;
        const norm = lerp(1, 1 / BSN, E.io(seg(t, 37.4, 39))), shown = t >= 38.2;
        const EU = [0, 1, 2].map((k) => edge(BXN[k], BYN, BXN[k + 1], BYN, BR, BR, -26, 3)), ED = [0, 1, 2].map((k) => edge(BXN[k + 1], BYN, BXN[k], BYN, BR, BR, -26, 3));
        for (let k = 0; k < 3; k++) { // la coppia (k, k+1) su cui si bilancia: alone dietro le due frecce e anelli sui due nodi
          const hp = fd(t, 31.6 + 1.5 * k, 31.9 + 1.5 * k) * (1 - fd(t, 32.9 + 1.5 * k, 33.2 + 1.5 * k)) * c2;
          if (hp > 0.004) {
            o += path(`M${f(EU[k].x1)} ${f(EU[k].y1)}Q${f(EU[k].cx)} ${f(EU[k].cy)} ${f(EU[k].x2)} ${f(EU[k].y2)}`, { stroke: C.hi, sw: 10, lc: 'round', so: 0.6 * hp }) + path(`M${f(ED[k].x1)} ${f(ED[k].y1)}Q${f(ED[k].cx)} ${f(ED[k].cy)} ${f(ED[k].x2)} ${f(ED[k].y2)}`, { stroke: C.hi, sw: 10, lc: 'round', so: 0.6 * hp });
            o += circ(BXN[k], BYN, BR + 5, { stroke: C.hi, sw: 3.4, op: hp }) + circ(BXN[k + 1], BYN, BR + 5, { stroke: C.hi, sw: 3.4, op: hp });
          }
        }
        BXN.forEach((x, k) => {
          const u = p(t, 25 + 0.3 * k, 25.8 + 0.3 * k, E.back);
          if (u > 0.004) o += node(x, BYN, BR, String(k), C.A, c2 * clamp(u, 0, 1), { size: 24, sc: clamp(u, 0.2, 1.15) });
        });
        for (let k = 0; k < 3; k++) {
          const eU = EU[k], eD = ED[k];
          const ua = p(t, 26.2 + 0.3 * k, 27 + 0.3 * k, E.io), ub = p(t, 26.6 + 0.3 * k, 27.4 + 0.3 * k, E.io), lab = fd(t, 27.6, 28.4) * c2;
          o += cedge(eU, ua, C.B, c2, 2.4) + cedge(eD, ub, C.C, c2, 2.4);
          const [ux, uy] = elab(eU, 15), [dx, dy] = elab(eD, 15);
          o += on(lab, tx(ux, uy + 6, '0,3', { size: 20, op: lab }) + tx(dx, dy + 6, '0,5', { size: 20, op: lab }));
        }
        const lg = fd(t, 28, 29) * c2;
        o += on(lg, tx(36, 99, 'arriva un cliente', { ff: SANS, size: 17, fill: C.B, ta: 'start', op: lg }) + tx(604, 99, 'il barbiere ne serve uno', { ff: SANS, size: 17, fill: C.C, ta: 'end', op: lg }));
        const eqb = fd(t, 30.4, 31.2) * c2 * (1 - fd(t, 36.2, 36.8));
        o += on(eqb, pills(340, [{ s: '*π*_k × 0,3 = *π*_{k+1} × 0,5', col: C.hi, op: eqb }]));
        /* le barre non normalizzate: ognuna vale 0,6 volte la precedente */
        const ba = [0, 1, 2, 3].map((k) => p(t, 31 + 1.5 * k, 32 + 1.5 * k, E.back));
        BSA.forEach((v, k) => {
          const u = clamp(ba[k], 0, 1.1), h = v * BH * norm * u, x = BXN[k];
          if (u <= 0.004) return;
          o += bar(x, BB, h, 44, C.A, c2, { fo: 0.8 });
          const vl = shown ? nc(v / BSN, 3) : q4(v);
          o += tx(x, BB - h - 9, vl, { size: 20, op: c2 * clamp(u, 0, 1), stroke: C.paper, sw: 4, paint_order: 'stroke', lj: 'round' });
          if (k > 0) {
            const x0 = BXN[k - 1] + 28, y0 = BB - BSA[k - 1] * BH * norm + 8, x1 = x - 30, y1 = BB - v * BH * norm + 8, au = p(t, 31.7 + 1.5 * (k - 1), 32.5 + 1.5 * (k - 1), E.io) * (1 - fd(t, 36.6, 37.4));
            o += on(au, arrow(x0, y0, x1, y1, au, C.hi, c2 * au, 2.4) + tx((x0 + x1) / 2 + 2, (y0 + y1) / 2 - 8, '× 0,6', { ff: SANS, size: 17, fill: C.ink, op: c2 * au }));
          }
        });
        o += ln(70, BB, 570, BB, { stroke: C.soft, sw: 1.8, op: c2 * p(t, 30.8, 31.6) });
        const sm = fd(t, 36.6, 37.4) * (1 - fd(t, 39.2, 39.8)) * c2, nz = fd(t, 39.6, 40.4) * c2;
        o += on(sm, pills(340, [{ s: '1 + 0,6 + 0,36 + 0,216 = 2,176: divido per 2,176', col: C.hi, op: sm }]));
        const hb = fd(t, 40, 40.8) * c2;
        o += on(hb, rect(BXN[3] - 27, BB - BSA[3] * BH * norm - 4, 54, BSA[3] * BH * norm + 8, { rx: 5, stroke: C.hi, sw: 3, op: hb }));
        o += on(nz, pills(340, [{ s: 'tutte le sedie occupate: 27/272 ≈ 9,9% del tempo', col: C.hi, op: nz }]));
      }

      /* capitolo 3: il turista, πᵥ = grado/10 */
      const c3 = vis(t, 42.6, 60.4, 0.6, 0.01);
      if (c3 > 0.004) {
        const TR = 28;
        const tcol = (k) => (TD[k] === 3 ? SOLE : PIOG);
        TE.forEach(([i, j], k) => {
          const e = edge(TN[i][0], TN[i][1], TN[j][0], TN[j][1], TR, TR, 0, 3), u = p(t, 43.4 + 0.35 * k, 44.2 + 0.35 * k, E.io), dx = e.x2 - e.x1, dy = e.y2 - e.y1;
          o += path(`M${f(e.x1)} ${f(e.y1)}L${f(e.x2)} ${f(e.y2)}`, { stroke: C.soft, sw: 4, lc: 'round', op: c3, ...draw(u) });
          if (u > 0.9) o += head(e.x2, e.y2, Math.atan2(dy, dx), C.soft, c3, 3, 10) + head(e.x1, e.y1, Math.atan2(-dy, -dx), C.soft, c3, 3, 10);
          const lu = fd(t, 45.4 + 0.35 * k, 46.2 + 0.35 * k) * c3, mx = (e.x1 + e.x2) / 2, my = (e.y1 + e.y2) / 2, off = [[0, -16], [38, 6], [0, 24], [-38, 6], [20, -14]][k];
          o += on(lu, tx(mx + off[0], my + off[1], '1/10', { size: 20, op: lu }));
          const dd = fd(t, 46.6, 47.6) * c3;
          o += on(dd, flowDots({ x1: e.x1, y1: e.y1, cx: mx, cy: my, x2: e.x2, y2: e.y2 }, t, 1, 0.35, C.ink, dd * 0.9, 4) + flowDots({ x1: e.x2, y1: e.y2, cx: mx, cy: my, x2: e.x1, y2: e.y1 }, t, 1, 0.35, C.ink, dd * 0.9, 4));
        });
        TN.forEach(([x, y], k) => {
          const u = p(t, 42.8 + 0.2 * k, 43.6 + 0.2 * k, E.back), dg = p(t, 48.6 + 0.2 * k, 49.4 + 0.2 * k, E.back), col = fd(t, 48.4, 49.2);
          o += node(x, y, TR, String(k + 1), C.soft, c3 * clamp(u, 0, 1), { size: 22, sc: clamp(u, 0.2, 1.15) });
          if (col > 0.004) {
            o += circ(x, y, TR, { fill: tcol(k), fo: 0.22 * col, stroke: tcol(k), sw: 2.6, so: col, op: c3 });
            o += g({ op: c3 * clamp(dg, 0, 1), tf: T(x + 24, y - 24, clamp(dg, 0.1, 1.15)) }, circ(0, 0, 11, { fill: tcol(k), stroke: C.paper, sw: 1.6 }) + tx(0, 6, String(TD[k]), { size: 17, fill: C.paper, ff: SANS, fw: 700 }));
          }
        });
        const gd = fd(t, 49, 50) * c3;
        o += on(gd, tx(30, 106, 'in tondo: il grado, cioè le strade', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: gd }));
        /* le barre di π */
        const BX2 = [434, 494, 554, 614], BB2 = 296, SC = 300;
        BX2.forEach((x, k) => {
          const u = p(t, 50.6 + 0.4 * k, 51.6 + 0.4 * k, E.back), h = TD[k] / 10 * SC * clamp(u, 0, 1.08);
          if (u <= 0.004) return;
          o += bar(x, BB2, h, 40, tcol(k), c3);
          o += tx(x, BB2 - h - 9, nc(TD[k] / 10, 1), { size: 20, op: c3 * clamp(u, 0, 1), stroke: C.paper, sw: 4, paint_order: 'stroke', lj: 'round' }) + tx(x, BB2 + 22, String(k + 1), { size: 20, fill: tcol(k), op: c3 * clamp(u, 0, 1) });
        });
        const bl = fd(t, 50.4, 51.2) * c3;
        o += on(bl, ln(404, BB2, 634, BB2, { stroke: C.soft, sw: 1.8, op: bl }) + tx(524, 118, '*π*_v = grado(*v*)/10', { size: 22, op: bl }));
        const pa = fd(t, 51.4, 52.2) * (1 - fd(t, 55.2, 55.8)) * c3, pb = fd(t, 55.8, 56.6) * c3;
        o += on(pa, pills(341, [{ s: 'somma dei gradi: 3 + 2 + 3 + 2 = 10 = 2*m*', col: C.hi, op: pa }], 270));
        o += on(pb, pills(341, [{ s: '*m*_1 = 1/0,3 ≈ 3,33 passi', col: SOLE, op: pb }, { s: '*m*_2 = 1/0,2 = 5 passi', col: PIOG, op: pb }], 320));
      }
      return o;
    },
  });

  /* ======================================================================
     5.36 · PageRank: il navigatore casuale con teletrasporto, la matrice G, le iterazioni μ ← μG
     ====================================================================== */
  const PGD = 0.85, PGL = [[0, 0.5, 0.5, 0], [0, 0, 1, 0], [1, 0, 0, 0], [0, 0, 1, 0]]; // d e la matrice dei link L (A→B, A→C, B→C, C→A, D→C)
  const PGG = PGL.map((r) => r.map((v) => PGD * v + (1 - PGD) / 4)); // G = dL + (1 − d)/N · J
  const PGM = (() => { const h = [[0.25, 0.25, 0.25, 0.25]]; for (let n = 1; n <= 140; n++) h.push([0, 1, 2, 3].map((j) => [0, 1, 2, 3].reduce((s, i) => s + h[n - 1][i] * PGG[i][j], 0))); return h; })(); // μ(n), da una partenza uniforme
  const PGP = PGM[140]; // il PageRank: (0,3725; 0,1958; 0,3941; 0,0375)
  const PGDIST = PGM.map((m) => m.reduce((s, v, i) => s + Math.abs(v - PGP[i]), 0)); // distanza Σ|μ(n) − π|
  const PGC = [C.A, C.B, C.C, C.soft]; // colori delle pagine A, B, C, D
  const PGN = [[130, 142], [330, 142], [330, 284], [130, 284]]; // posti delle pagine
  const PGNAME = ['A', 'B', 'C', 'D'];
  const PGK = [ // i link: da, a, curvatura, etichetta, spostamento dell’etichetta
    { a: 0, b: 1, bend: 0, lab: '1/2', off: [0, -14] },
    { a: 0, b: 2, bend: -26, lab: '1/2', off: null },
    { a: 1, b: 2, bend: 0, lab: '1', off: [20, 7] },
    { a: 2, b: 0, bend: -26, lab: '1', off: null },
    { a: 3, b: 2, bend: 0, lab: '1', off: [0, 28] },
  ];
  const PGMV = [ // il cammino del navigatore: [inizio, durata, da, a, tipo, estrazione]
    [5.6, 0.9, 0, 1, 'link', 0], [7, 0.9, 1, 2, 'link', 0], [8.4, 0.9, 2, 0, 'link', 0], [9.8, 0.9, 0, 2, 'link', 0],
    [15, 0.9, 2, 0, 'link', 0.31], [16.6, 0.9, 0, 1, 'link', 0.62], [18.2, 1.6, 1, 3, 'tele', 0.93], [20.4, 0.9, 3, 2, 'link', 0.12],
  ];
  const PGST = Array.from({ length: 46 }, (_, n) => PGN.map((_, j) => (n === 0 ? [0.25, 0, 0, 0, 0, 0] : [0, 0.0375, ...[0, 1, 2, 3].map((i) => PGD * PGM[n - 1][i] * PGL[i][j])]))); // le barre a pezzi: [iniziale, teletrasporto, da A, da B, da C, da D]
  const PGS = [[30.4, 1], [32, 2], [33.6, 3], [35.2, 5], [36.8, 10], [38.4, 20], [40, 27]]; // [istante, iterazione raggiunta]
  function pgit(t) { // [iterazione di partenza, d’arrivo, avanzamento]
    let a = 0, b = 0, u = 0;
    for (const [t0, n] of PGS) if (t >= t0) { a = b; b = n; u = E.io(seg(t, t0, t0 + 0.8)); }
    return [a, b, u];
  }
  const pgrad = (m) => 14 + 60 * m; // raggio di una pagina in funzione della sua probabilità

  PV.add('pagerank', {
    sec: '5.36',
    short: 'PageRank: il navigatore casuale',
    title: 'PageRank: il navigatore casuale con teletrasporto e la distribuzione stazionaria di G',
    alt: 'Animazione: un navigatore clicca a caso i link di quattro pagine e con probabilità 0,15 si teletrasporta; la matrice G ha tutte le entrate positive, quindi una sola distribuzione stazionaria, e ripetendo μ ← μG le barre si assestano sul PageRank (0,3725; 0,1958; 0,3941; 0,0375), con una distanza da π che scende almeno come 2·0,85ⁿ.',
    dur: 60,
    poster: 43.5,
    chap: [[0, 'Il navigatore casuale'], [21.4, 'Il PageRank è π'], [47.5, 'Quanto converge in fretta']],
    caps: [
      [0, 'Il navigatore casuale: le pagine sono gli stati, i link sono le frecce, e a ogni passo clicca un link a caso.'],
      [6.5, 'Quattro pagine: A rimanda a B e C, B a C, C ad A, D a C. Da A si va in B o in C con probabilità 1/2.'],
      [13, 'Per evitare pagine senza link e gruppi chiusi: con probabilità *d* = 0,85 clicca un link, con 1 − *d* = 0,15 salta a una pagina qualsiasi.'],
      [21.4, 'La matrice *G* ha tutte le entrate almeno (1 − *d*)/*N* = 0,0375: è irriducibile e aperiodica, quindi ha una sola *π*.'],
      [28.4, 'Il PageRank è questa *π*. Parto con barre uguali e ripeto *μ* ← *μG*: ogni barra è il teletrasporto più i link ricevuti.'],
      [35.4, 'Dopo pochi passi le barre si assestano su 0,3725; 0,1958; 0,3941; 0,0375.'],
      [41, 'C, con tre link in arrivo, è la più importante; D, che nessuno cita, ha solo il minimo del teletrasporto.'],
      [47.5, 'Per il web vero si itera: la distanza da *π* si moltiplica per al più *d* = 0,85 a ogni passo.'],
      [54, 'Sotto 10^{−6} dopo circa 90 iterazioni; con le 4 pagine dell’esempio ne bastano 27.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 21, 'Il navigatore casuale', 'pagine = stati, link = frecce') + heading(t, 21.8, 47, 'Il PageRank è la distribuzione stazionaria', '*G* = *d* *L* + (1 − *d*)/*N* · *J*') + heading(t, 48, 60.4, 'Quanto converge in fretta', 'distanza Σ|*μ*_i − *π*_i| dopo *n* iterazioni');

      /* il grafo: nel capitolo 1 con il navigatore, nel capitolo 2 con le pagine che crescono con la loro probabilità */
      const gc = p(t, 0.3, 1.2) * (1 - fd(t, 47, 47.8));
      if (gc > 0.004) {
        const [ia, ib, iu] = pgit(t), mu = PGM.length ? [0, 1, 2, 3].map((j) => lerp(PGM[ia][j], PGM[ib][j], iu)) : null;
        const grow = E.io(seg(t, 28.6, 29.8)), R = PGN.map((_, j) => lerp(28, pgrad(mu[j]), t >= 28.6 ? grow : 0));
        const edges = PGK.map((k) => edge(PGN[k.a][0], PGN[k.a][1], PGN[k.b][0], PGN[k.b][1], R[k.a], R[k.b], k.bend, 4));
        PGK.forEach((k, i) => {
          const u = p(t, 1.5 + 0.5 * i, 2.4 + 0.5 * i, E.io), lu = fd(t, 4.2 + 0.2 * i, 4.9 + 0.2 * i);
          o += cedge(edges[i], u, PGC[k.a], gc, 2.4);
          if (lu > 0.004) {
            const [lx, ly] = k.off ? [(edges[i].x1 + edges[i].x2) / 2 + k.off[0], (edges[i].y1 + edges[i].y2) / 2 + k.off[1]] : elab(edges[i], 16);
            o += tx(lx, ly + 6, k.lab, { size: 20, op: gc * lu * (1 - fd(t, 21, 21.8)) });
          }
        });
        PGN.forEach(([x, y], j) => {
          const u = p(t, 0.4 + 0.2 * j, 1.2 + 0.2 * j, E.back);
          o += node(x, y, R[j], '', PGC[j], gc * clamp(u, 0, 1), { sc: clamp(u, 0.2, 1.15) });
          o += tx(x, y + 7 - (t < 21.4 ? 8 : 0), PGNAME[j], { size: 20, op: gc * clamp(u, 0, 1) });
        });
        /* il navigatore */
        const tk = fd(t, 5, 5.6) * (1 - fd(t, 21.4, 22.2)) * gc;
        if (tk > 0.004) {
          let pos = [PGN[0][0], PGN[0][1] + 15], sc = 1, tele = null;
          for (const [t0, d, a, b, kind] of PGMV) {
            if (t < t0) break;
            const u = seg(t, t0, t0 + d);
            if (kind === 'link') {
              const e = edges[PGK.findIndex((k) => k.a === a && k.b === b)];
              pos = fpath(e, PGN[a][0], PGN[a][1] + 15, PGN[b][0], PGN[b][1] + 15, E.io(u));
            } else if (u < 0.2) { pos = [PGN[a][0], PGN[a][1] + 15]; sc = 1 - u / 0.2; tele = { a, b, u }; }
            else if (u < 0.8) { pos = [PGN[b][0], PGN[b][1] + 15]; sc = 0; tele = { a, b, u }; }
            else { pos = [PGN[b][0], PGN[b][1] + 15]; sc = (u - 0.8) / 0.2; tele = { a, b, u }; }
          }
          if (tele && tele.u > 0.05 && tele.u < 0.9) {
            const lo = Math.sin(Math.PI * seg(tele.u, 0.05, 0.9));
            [0, 2, 3].forEach((j) => { const e = edge(PGN[tele.a][0], PGN[tele.a][1], PGN[j][0], PGN[j][1], R[tele.a], R[j], 40, 4), hit = j === tele.b; o += path(`M${f(e.x1)} ${f(e.y1)}Q${f(e.cx)} ${f(e.cy)} ${f(e.x2)} ${f(e.y2)}`, { stroke: C.hi, sw: hit ? 3.4 : 2, da: '6 5', op: tk * lo * (hit ? 1 : 0.45) }); });
          }
          o += token(pos[0], pos[1], tk, sc);
        }
      }

      /* capitolo 1, a destra: la scelta fra clic e teletrasporto */
      const c1 = vis(t, 12.8, 21.4, 0.6, 0.6);
      if (c1 > 0.004) {
        const bx = 410, bw = 214, by = 138, bh = 24, u = p(t, 13.2, 14, E.io);
        o += rect(bx, by, bw * PGD * u, bh, { fill: C.A, fo: 0.85, op: c1 }) + rect(bx + bw * PGD, by, bw * (1 - PGD) * u, bh, { fill: C.hi, fo: 0.95, op: c1 }) + rect(bx, by, bw * u, bh, { stroke: C.ink, sw: 1.6, op: c1 });
        const lg = fd(t, 14, 14.8) * c1;
        o += on(lg, rect(bx, 182, 12, 12, { rx: 2, fill: C.A, fo: 0.85, op: lg }) + tx(bx + 20, 193, 'clicca un link: *d* = 0,85', { ff: SANS, size: 17, ta: 'start', op: lg }) + rect(bx, 210, 12, 12, { rx: 2, fill: C.hi, fo: 0.95, op: lg }) + tx(bx + 20, 221, 'salta a caso: 1 − *d* = 0,15', { ff: SANS, size: 17, ta: 'start', op: lg }));
        for (const [t0, , , , kind, r] of PGMV) {
          if (!r) continue;
          const mk = vis(t, t0 - 0.8, t0 + 0.9, 0.3, 0.4) * c1;
          if (mk > 0.004) o += path(`M${f(bx + bw * r - 7)} ${f(by - 11)}L${f(bx + bw * r + 7)} ${f(by - 11)}L${f(bx + bw * r)} ${f(by - 1)}Z`, { fill: kind === 'tele' ? C.hi : C.ink, stroke: C.ink, sw: 1.4, op: mk });
        }
        const tl = vis(t, 18.4, 20.8, 0.4, 0.5) * c1;
        o += on(tl, tx(bx + bw, 250, 'teletrasporto!', { size: 24, fill: C.ink, ta: 'end', op: tl }));
      }

      /* capitolo 2a: la matrice G */
      const c2a = vis(t, 21.8, 29, 0.6, 0.5);
      if (c2a > 0.004) {
        const CXG = [427, 485, 543, 601], CYG = [160, 194, 228, 262];
        for (let j = 0; j < 4; j++) o += tx(CXG[j], 130, PGNAME[j], { size: 20, fill: PGC[j], op: c2a * fd(t, 22.2, 23) });
        for (let i = 0; i < 4; i++) {
          const ru = fd(t, 22.6 + 0.4 * i, 23.4 + 0.4 * i) * c2a;
          o += tx(394, CYG[i] + 7, PGNAME[i], { size: 20, fill: PGC[i], ta: 'end', op: c2a * fd(t, 22.2, 23) });
          for (let j = 0; j < 4; j++) {
            const v = PGG[i][j], fl = v < 0.04;
            o += rect(CXG[j] - 28, CYG[i] - 16, 56, 32, { rx: 5, fill: C.paper, stroke: C.soft, sw: 1.2, op: ru }) + rect(CXG[j] - 28, CYG[i] - 16, 56, 32, { rx: 5, fill: PGC[i], fo: 0.06 + 0.5 * (v / 0.8875), op: ru });
            const gl = fl ? fd(t, 25, 25.8) * (1 - fd(t, 28.2, 28.8)) * c2a : 0;
            if (gl > 0.004) o += rect(CXG[j] - 28, CYG[i] - 16, 56, 32, { rx: 5, stroke: C.hi, sw: 2.8, op: gl });
            o += tx(CXG[j], CYG[i] + 6, nc(v, 4), { size: 17, op: ru });
          }
        }
        const pl = fd(t, 25.8, 26.6) * c2a;
        o += on(pl, pills(340, [{ s: 'tutte le entrate ≥ 0,0375 > 0: una sola *π*', icon: 'ok', col: OK, op: pl, u: p(t, 26, 26.8, E.lin) }], 320));
      }

      /* capitolo 2b: le barre di μ(n), composte da teletrasporto e link ricevuti */
      const c2b = vis(t, 28.8, 47.4, 0.6, 0.6);
      if (c2b > 0.004) {
        const BXP = [430, 486, 542, 598], BBP = 296, SCP = 230, [ia, ib, iu] = pgit(t), shown = iu >= 0.5 ? ib : ia, ap = p(t, 29, 29.8) * c2b;
        o += ln(404, BBP, 626, BBP, { stroke: C.soft, sw: 1.8, op: ap });
        PGN.forEach((_, j) => {
          let acc = 0, tot = 0;
          [0, 1, 2, 3, 4, 5].forEach((q) => {
            const v = lerp(PGST[ia][j][q], PGST[ib][j][q], iu), h = v * SCP;
            tot += v;
            if (h < 0.4) return;
            const col = q === 0 ? C.line : q === 1 ? C.hi : PGC[q - 2];
            o += rect(BXP[j] - 20, BBP - acc - h, 40, h, { fill: col, fo: q === 0 ? 1 : 0.88, stroke: q === 0 ? C.soft : C.paper, sw: q === 0 ? 1.4 : 1, op: ap });
            acc += h;
          });
          o += tx(BXP[j], BBP - acc - 8, q4(tot), { ff: SANS, size: 17, op: ap, stroke: C.paper, sw: 4, paint_order: 'stroke', lj: 'round' }) + tx(BXP[j], BBP + 22, PGNAME[j], { size: 20, fill: PGC[j], op: ap });
        });
        o += tx(514, 106, 'iterazione *n* = ' + shown, { size: 22, op: ap });
        const lg = fd(t, 31, 32) * c2b * (1 - fd(t, 46, 47));
        o += on(lg, rect(408, 121, 12, 12, { rx: 2, fill: C.hi, fo: 0.9, op: lg }) + tx(426, 132, 'teletrasporto', { ff: SANS, size: 17, ta: 'start', op: lg }) + PGC.map((c, i) => rect(542 + 8 * i, 123, 7, 9, { fill: c, fo: 0.9, op: lg })).join('') + tx(578, 132, 'link', { ff: SANS, size: 17, ta: 'start', op: lg }));
        const sz = fd(t, 30, 30.8) * c2b * (1 - fd(t, 40.6, 41.2));
        o += on(sz, tx(30, 338, 'grandezza = probabilità', { ff: SANS, size: 17, fill: C.soft, ta: 'start', op: sz }));
        const ng = fd(t, 41.4, 42.4) * c2b;
        o += on(ng, pills(341, [{ s: 'C: tre link in arrivo · D: nessuno la cita, solo il minimo', col: C.hi, op: ng }], 320));
      }

      /* capitolo 3: la distanza da π scende almeno come 2·d^n */
      const c3 = vis(t, 48, 60.4, 0.6, 0.01);
      if (c3 > 0.004) {
        const X = (n) => 74 + 5.1 * n, Y = (v) => 112 + (Math.log10(2) - Math.log10(v)) * 24.4, ax = fd(t, 48.2, 49) * c3;
        o += ln(70, 290, 596, 290, { stroke: C.soft, sw: 1.8, op: ax }) + ln(70, 112, 70, 290, { stroke: C.soft, sw: 1.8, op: ax });
        [[1, '1'], [1e-2, '10^{−2}'], [1e-4, '10^{−4}'], [1e-6, '10^{−6}']].forEach(([v, s2]) => (o += ln(66, Y(v), 70, Y(v), { stroke: C.soft, sw: 1.6, op: ax }) + tx(62, Y(v) + 6, s2, { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: ax })));
        [0, 30, 60, 90].forEach((n) => (o += ln(X(n), 290, X(n), 295, { stroke: C.soft, sw: 1.6, op: ax }) + tx(X(n), 314, String(n), { ff: SANS, size: 17, fill: C.soft, op: ax })));
        o += tx(604, 296, '*n*', { size: 20, fill: C.soft, ta: 'start', op: ax });
        const th = fd(t, 49.2, 50) * c3;
        o += on(th, ln(70, Y(1e-6), 596, Y(1e-6), { stroke: C.hi, sw: 2, da: '6 4', op: th }));
        /* il limite 2·d^n e la distanza vera */
        const ub = p(t, 49.4, 52.6, E.io), nb = 100 * ub;
        o += on(ub, path(`M${f(X(0))} ${f(Y(2))}L${f(X(nb))} ${f(Y(2 * PGD ** nb))}`, { stroke: C.A, sw: 3, lc: 'round', op: c3 }));
        const ud = p(t, 52.8, 55.4, E.io), nd = 31 * ud;
        let dpath = '';
        for (let n = 0; n <= Math.floor(nd); n++) dpath += (n ? 'L' : 'M') + f(X(n)) + ' ' + f(Y(Math.max(PGDIST[n], 1.5e-7)));
        o += on(ud, path(dpath, { stroke: C.B, sw: 3, lj: 'round', op: c3 }));
        const lg1 = fd(t, 50, 50.8) * c3, lg2 = fd(t, 53.4, 54.2) * c3;
        o += on(lg1, tx(112, 108, 'limite 2 · 0,85^{n}', { size: 20, fill: C.A, ta: 'start', op: lg1 }));
        o += on(lg2, tx(330, 108, 'distanza vera, 4 pagine', { size: 20, fill: C.B, ta: 'start', op: lg2 }));
        /* i due punti d’arrivo: 90 e 27 iterazioni */
        const m1 = fd(t, 55.4, 56.2) * c3, m2 = fd(t, 57, 57.8) * c3;
        o += on(m1, ln(X(27), Y(PGDIST[27]), X(27), 290, { stroke: C.B, sw: 1.8, da: '4 4', op: m1 }) + circ(X(27), Y(PGDIST[27]), 6.5, { fill: C.B, stroke: C.paper, sw: 1.6, op: m1 }) + tx(X(27) + 12, 256, '27', { size: 26, fill: C.B, ta: 'start', op: m1 }));
        o += on(m2, ln(X(90), Y(2 * PGD ** 90), X(90), 290, { stroke: C.A, sw: 1.8, da: '4 4', op: m2 }) + circ(X(90), Y(2 * PGD ** 90), 6.5, { fill: C.A, stroke: C.paper, sw: 1.6, op: m2 }) + tx(X(90) - 10, 252, '90', { size: 26, fill: C.A, ta: 'end', op: m2 }));
        const pl = fd(t, 58.4, 59.2) * c3;
        o += on(pl, tx(330, 338, 'iterazioni per scendere sotto 10^{−6}', { ff: SANS, size: 17, fill: C.soft, op: pl }));
      }
      return o;
    },
  });
})();
