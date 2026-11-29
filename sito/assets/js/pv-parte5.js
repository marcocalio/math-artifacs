/* =========================================================================
   pv-parte5.js — video della Parte 5 (Catene di Markov): sezioni 5.1-5.11
   (il meteo come catena, la matrice e il grafo di transizione, la probabilità di
   un percorso, Chapman–Kolmogorov e le potenze della matrice, due stati, la legge di X_n).
   Le altre sezioni della Parte 5 stanno in pv-parte5b.js e pv-parte5c.js.
   Si appoggia a pv.js: ogni video è un PV.add(id, {...}).
   Tutti i tempi sono in secondi; le coordinate sono nel riquadro 640 × 360.
   ========================================================================= */
(function () {
  'use strict';
  const { f, lerp, clamp, seg, E, p, arc, rnd, C, SANS, T, rect, circ, ell, ln, path, g, draw, tx, txc, check, cross, vis, on, bump, heading, subline, lb, fr, brace, vbrace, lbrace, pills } = PV.h;
  const OK = 'var(--verde)', NO = 'var(--rosso)';
  const SC = [C.B, C.A]; // colori degli stati: sole arancio, pioggia blu
  const NM = ['sole', 'pioggia'];
  const nc = (v, d = 2) => v.toFixed(d).replace('.', ','); // numero con la virgola: 0,8

  /* ---------- icone del tempo: sole (0) e nuvola con pioggia (1); x,y = centro, s = scala (l'icona sta in circa 2s × 2s) ---------- */
  function sun(x, y, s, op = 1) {
    let rays = '';
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      rays += `M${f(x + s * 0.74 * Math.cos(a))} ${f(y + s * 0.74 * Math.sin(a))}L${f(x + s * 0.98 * Math.cos(a))} ${f(y + s * 0.98 * Math.sin(a))}`;
    }
    return g({ op }, circ(x, y, s * 0.46, { fill: SC[0] }) + path(rays, { stroke: SC[0], sw: Math.max(1.8, s * 0.16), lc: 'round' }));
  }
  function rainy(x, y0, s, op = 1) {
    const y = y0 - 0.08 * s;
    const d = [-0.42, 0, 0.42].map((j) => `M${f(x + j * s + 0.1 * s)} ${f(y + 0.55 * s)}L${f(x + j * s - 0.1 * s)} ${f(y + 0.95 * s)}`).join('');
    return g({ op }, circ(x - 0.52 * s, y - 0.02 * s, 0.34 * s, { fill: SC[1] }) + circ(x - 0.04 * s, y - 0.3 * s, 0.48 * s, { fill: SC[1] }) + circ(x + 0.52 * s, y - 0.02 * s, 0.34 * s, { fill: SC[1] }) + rect(x - 0.52 * s, y - 0.02 * s, 1.04 * s, 0.34 * s, { fill: SC[1] }) + path(d, { stroke: SC[1], sw: Math.max(1.6, 0.13 * s), lc: 'round' }));
  }
  const wx = (k, x, y, s, op = 1) => (k ? rainy(x, y, s, op) : sun(x, y, s, op));

  /* ---------- frecce ---------- */
  const head = (x, y, a, col, op = 1, h = 11) => path(`M${f(x)} ${f(y)}L${f(x - h * Math.cos(a - 0.42))} ${f(y - h * Math.sin(a - 0.42))}L${f(x - h * Math.cos(a + 0.42))} ${f(y - h * Math.sin(a + 0.42))}Z`, { fill: col, stroke: col, sw: 1, lj: 'round', op });
  /* freccia dritta che si disegna (u da 0 a 1); la punta compare a fine corsa */
  function arrow(x1, y1, x2, y2, u, col, op = 1, sw = 2.4, hs = 11) {
    return path(`M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`, { stroke: col, sw, op, lc: 'round', ...draw(u) }) + (u > 0.93 ? head(x2, y2, Math.atan2(y2 - y1, x2 - x1), col, op, hs) : '');
  }
  /* freccia curva (quadratica) con punto di controllo (cx,cy) */
  function qarrow(x1, y1, cx, cy, x2, y2, u, col, op = 1, sw = 2.4) {
    return path(`M${f(x1)} ${f(y1)}Q${f(cx)} ${f(cy)} ${f(x2)} ${f(y2)}`, { stroke: col, sw, op, lc: 'round', ...draw(u) }) + (u > 0.93 ? head(x2, y2, Math.atan2(y2 - cy, x2 - cx), col, op) : '');
  }

  /* ---------- pezzi comuni ---------- */
  /* segnalino: dischetto d'oro con il bordo scuro */
  const token = (x, y, op = 1, sc = 1) => g({ op, tf: T(x, y, sc) }, circ(0, 0, 11, { fill: C.hi, stroke: C.ink, sw: 2.2 }) + circ(0, 0, 3.6, { fill: C.ink }));
  /* casella di un giorno: sole o pioggia; x,y = centro, s = lato */
  const cell = (x, y, k, s, a = {}) => {
    const { op = 1, sc = 1, ring = 0 } = a;
    return g({ op, tf: T(x, y, sc) }, rect(-s / 2, -s / 2, s, s, { rx: 7, fill: C.paper, stroke: SC[k], sw: 2 }) + (ring > 0.01 ? rect(-s / 2 - 4, -s / 2 - 4, s + 8, s + 8, { rx: 10, stroke: C.hi, sw: 3.5, so: ring }) : '') + wx(k, 0, 0, s * 0.38));
  };
  /* barra delle probabilità di domani: sole (arancio), poi pioggia (blu); a = P(sole); u = crescita (0-1); lab = opacità di numeri e nomi */
  function pbar(x, y, w, h, a, u, lab = 1, names = true) {
    const w1 = w * a * u, w2 = w * (1 - a) * u;
    let s = rect(x, y, w1, h, { fill: SC[0], fo: 0.9 }) + rect(x + w1, y, w2, h, { fill: SC[1], fo: 0.9 }) + rect(x, y, w * u, h, { stroke: C.ink, sw: 1.5 });
    if (lab > 0.004) {
      s += g({ op: lab }, tx(x + (w * a) / 2, y + h * 0.74, nc(a, 1), { ff: SANS, size: 17, fill: C.paper, fw: 700 }) + tx(x + w * (a + (1 - a) / 2), y + h * 0.74, nc(1 - a, 1), { ff: SANS, size: 17, fill: C.paper, fw: 700 }));
      if (names) s += g({ op: lab }, tx(x + (w * a) / 2, y + h + 20, 'sole', { ff: SANS, size: 17, fill: SC[0] }) + tx(x + w * (a + (1 - a) / 2), y + h + 20, 'pioggia', { ff: SANS, size: 17, fill: SC[1] }));
    }
    return s;
  }

  /* ======================================================================
     5.1 · Un sistema che cambia stato a caso: il meteo come catena di Markov
     ====================================================================== */
  const PSOLE = [0.8, 0.4]; // P(domani sole | oggi sole), P(domani sole | oggi pioggia)
  const HS = [0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 0, 0]; // una storia di 13 giorni: 0 = sole, 1 = pioggia
  const HD = (k) => (k <= 3 ? 1.8 : 0.9); // durata del passo k della storia
  const HT = (() => { // istante d'inizio del passo k
    const a = [0];
    let s = 22.2;
    for (let k = 1; k < HS.length; k++) { a[k] = s; s += HD(k); }
    return a;
  })();
  const HM = HS.map((b, k) => { // dove cade l'ago sulla barra del giorno prima
    if (!k) return 0;
    const ps = PSOLE[HS[k - 1]], r = 0.12 + 0.76 * rnd(k * 5 + 2);
    return b === 0 ? ps * r : ps + (1 - ps) * r;
  });
  const CW = 276, CH = 108, CX = [24, 340]; // le due schede: sole a sinistra, pioggia a destra
  const TLX = (n) => 92 + 41 * n, TLY = 268; // la striscia dei giorni
  const R3 = [{ y: 150, hist: [0, 0, 0, 0, 1], day: 'giorno 5' }, { y: 246, hist: [1, 1, 1, 1, 1], day: 'giorno 50' }]; // due storie che arrivano alla stessa pioggia

  /* scheda di uno stato: «oggi: …» e la barra di domani; ag = ago (posizione 0-1 e opacità) */
  function card(x, y, k, a = {}) {
    const { op = 1, sc = 1, ring = 0, bu = 1, lab = 1, ag = -1, ao = 0 } = a;
    const bx = 84, by = 58, bw = 176, bh = 26;
    let s = rect(0, 0, CW, CH, { rx: 12, fill: C.paper, stroke: SC[k], sw: 2.2 });
    if (ring > 0.01) s += rect(-4, -4, CW + 8, CH + 8, { rx: 15, stroke: C.hi, sw: 4, so: ring });
    s += wx(k, 36, 34, 17) + tx(66, 41, 'oggi: ' + NM[k], { size: 22, ta: 'start' }) + g({ op: lab }, lb(14, 77, 'domani', { ta: 'start' })) + pbar(bx, by, bw, bh, PSOLE[k], bu, lab, true);
    if (ag >= 0 && ao > 0.004) {
      const ax = bx + bw * ag, hit = ag < PSOLE[k] ? [bx, bw * PSOLE[k]] : [bx + bw * PSOLE[k], bw * (1 - PSOLE[k])];
      s += g({ op: ao }, rect(hit[0], by, hit[1], bh, { stroke: C.hi, sw: 3.4 }) + ln(ax, by - 6, ax, by + bh + 6, { stroke: C.ink, sw: 6, lc: 'round' }) + ln(ax, by - 6, ax, by + bh + 6, { stroke: C.hi, sw: 3, lc: 'round' }));
    }
    return g({ op, tf: `translate(${f(x + CW / 2)} ${f(y + CH / 2)}) scale(${f(sc)}) translate(${-CW / 2} ${-CH / 2})` }, s);
  }

  PV.add('catenameteo', {
    sec: '5.1',
    short: 'Un sistema che cambia stato a caso',
    title: 'Il meteo come catena di Markov: il domani dipende solo dall’oggi',
    alt: 'Animazione: dopo un giorno di sole domani c’è sole con probabilità 0,8 e pioggia con 0,2; dopo un giorno di pioggia sole con 0,4 e pioggia con 0,6. Un segnalino salta fra sole e pioggia scegliendo a caso con queste probabilità e scrive una storia di 13 giorni, X_0, X_1, X_2, …. Poi due storie diverse (da quattro giorni di sole e da quattro di pioggia) arrivano allo stesso oggi, pioggia: le probabilità di domani sono le stesse, 0,4 e 0,6 (proprietà di Markov, e le regole non cambiano nel tempo).',
    dur: 61,
    poster: 33.25,
    chap: [[0, 'Il tempo di domani'], [15, 'Una storia di giorni'], [38, 'Conta solo oggi']],
    caps: [
      [0, 'Il tempo di domani dipende da quello di oggi. Dopo un giorno di sole: ancora sole con probabilità 0,8, pioggia con 0,2.'],
      [7.5, 'Dopo un giorno di pioggia: sole con probabilità 0,4, ancora pioggia con 0,6. Numeri inventati, buoni per fare i conti.'],
      [15, 'Chiamo *X**_n* il tempo del giorno *n*: una successione di variabili aleatorie, cioè un processo stocastico a tempo discreto.'],
      [22.2, 'Ogni giorno il segnalino salta in uno stato scelto con le probabilità di quello in cui si trova: ecco una storia possibile.'],
      [30.5, 'Sole e pioggia sono gli stati. La storia è una successione di stati che cambiano a caso, giorno dopo giorno.'],
      [38, 'Prendo due storie diverse che arrivano allo stesso oggi, pioggia: una viene da quattro giorni di sole, l’altra da quattro di pioggia.'],
      [46, 'Per prevedere domani conta solo com’è oggi: in entrambi i casi sole con probabilità 0,4 e pioggia con 0,6. Il passato non aggiunge niente.'],
      [54.5, 'È la proprietà di Markov. E le regole non cambiano nel tempo: è una catena omogenea.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 14.8, 'Il tempo di domani', 'sole o pioggia, giorno dopo giorno') + heading(t, 15.4, 37.8, 'Una storia di giorni', '*X**_n* = il tempo del giorno *n*') + heading(t, 38.6, 61.6, 'Conta solo oggi', 'la proprietà di Markov');

      /* capitoli 1 e 2: le due schede, il segnalino e la striscia dei giorni */
      const c12 = 1 - p(t, 37.4, 38.2);
      if (c12 > 0.004) {
        const cy = lerp(152, 104, p(t, 14.6, 15.8, E.io));
        let i = 0;
        for (let j = 1; j < HS.length; j++) if (t >= HT[j]) i = j;
        const a0 = i ? HT[i] : 0, d = HD(i), hop = i ? p(t, a0 + 0.35 * d, a0 + 0.75 * d, E.io) : 0, from = i ? HS[i - 1] : HS[0], to = HS[i];
        const ringIn = p(t, 17.6, 18.4), ring = [0, 0];
        if (from === to) ring[to] = 1;
        else { ring[from] = 1 - seg(hop, 0, 0.6); ring[to] = seg(hop, 0.5, 1); }
        const ao = i ? p(t, a0, a0 + 0.25 * d, E.back) * (1 - p(t, a0 + 0.75 * d, a0 + 0.92 * d)) : 0;
        [0, 1].forEach((k) => {
          const t0 = k ? 7.6 : 0.9, u = p(t, t0, t0 + 0.8, E.back), bu = p(t, t0 + 2.0, t0 + 4.0, E.io), lab = p(t, t0 + 3.4, t0 + 4.2);
          o += on(u, card(CX[k], cy, k, { op: Math.min(1, u * 1.5) * c12, sc: lerp(0.9, 1, u), ring: ring[k] * ringIn, bu, lab, ag: i && from === k ? HM[i] : -1, ao: i && from === k ? ao * c12 : 0 }));
        });
        /* il segnalino */
        const tu = p(t, 17.6, 18.4, E.back);
        if (tu > 0.004) {
          const px = (kk) => CX[kk] + CW / 2, py = cy - 4;
          const [x, y] = arc(px(from), py, px(to), py, hop, from === to ? 14 : 22);
          o += token(x, y, c12, tu);
        }
        /* la striscia dei giorni */
        const ax = p(t, 15.4, 16.2) * c12;
        o += on(ax, tx(44, TLY + 8, '*X**_n*', { size: 22, op: ax }) + lb(44, TLY + 46, '*n*', { op: ax }));
        for (let n = 0; n < HS.length; n++) {
          const ta = n ? HT[n] + 0.7 * HD(n) : 16.2, u = p(t, ta, ta + 0.5, E.back);
          if (u <= 0.004) continue;
          o += cell(TLX(n), TLY, HS[n], 34, { op: Math.min(1, u * 1.6) * c12, sc: lerp(0.6, 1, u), ring: n === i && t < 36.6 ? 0.8 * ringIn : 0 }) + lb(TLX(n), TLY + 46, n, { op: u * c12 });
        }
      }

      /* capitolo 3: due storie, lo stesso oggi, le stesse probabilità di domani */
      const c3 = p(t, 38.6, 39.4);
      if (c3 > 0.004) {
        const dim = p(t, 47.4, 48.6), hdr = p(t, 39.4, 40.2) * c3;
        o += on(hdr, lb(122, 104, 'passato', { op: hdr * (1 - 0.5 * dim) }) + lb(232, 104, 'oggi', { op: hdr }) + lb(440, 104, 'domani', { op: hdr }));
        R3.forEach((r, ri) => {
          const t0 = 39.4 + ri * 1.8;
          r.hist.forEach((s, i) => {
            const u = p(t, t0 + 0.18 * i, t0 + 0.18 * i + 0.5, E.back), last = i === 4, past = last ? 1 : 1 - 0.65 * dim;
            if (u > 0.004) o += cell(56 + 44 * i, r.y, s, 36, { op: Math.min(1, u * 1.6) * c3 * past, sc: lerp(0.6, last ? 1.14 : 1, u), ring: last ? p(t, t0 + 1, t0 + 1.6) : 0 });
          });
          const dl = p(t, t0 + 1.2, t0 + 1.8) * c3;
          o += on(dl, lb(232, r.y + 44, r.day, { op: dl }));
          const au = p(t, 42.2 + ri * 1.8, 42.9 + ri * 1.8, E.io);
          o += on(au, arrow(258, r.y, 330, r.y, au, C.soft, c3));
          const bu = p(t, 42.8 + ri * 1.8, 44.4 + ri * 1.8, E.io), lab = p(t, 44 + ri * 1.8, 44.8 + ri * 1.8);
          o += on(bu, g({ op: c3 }, pbar(340, r.y - 13, 200, 26, 0.4, bu, lab, true)));
        });
        const br = p(t, 47, 47.8) * c3;
        o += on(br, g({ op: br }, path('M556 137h8V259h-8', { stroke: C.hi, sw: 2.5 }) + tx(602, 204, 'uguali', { size: 20 })));
        const pl = p(t, 55.2, 56) * c3;
        o += on(pl, pills(334, [{ s: 'domani dipende solo da oggi: non dal passato, né da *n*', op: pl }]));
      }
      return o;
    },
  });

  /* ======================================================================
     5.2-5.3 · La matrice di transizione e il grafo: la stessa informazione in due forme
     ====================================================================== */
  /* geometria del grafo del meteo: sole (xs) e pioggia (xp) alla quota y, raggio r; ogni freccia è la lista dei suoi punti (quadratica o cubica) */
  function geo(xs, xp, y, r) {
    const sx = r * Math.sin(0.62), sy = r * Math.cos(0.62), dx = r * 0.878, dy = r * 0.479, h = 22, mid = (xs + xp) / 2;
    return {
      xs, xp, y, r,
      ss: [[xs - sx, y - sy], [xs - 1.5 * r, y - 2.5 * r], [xs + 1.5 * r, y - 2.5 * r], [xs + sx, y - sy]], // cappio sul sole
      pp: [[xp - sx, y - sy], [xp - 1.5 * r, y - 2.5 * r], [xp + 1.5 * r, y - 2.5 * r], [xp + sx, y - sy]], // cappio sulla pioggia
      sp: [[xs + dx, y - dy], [mid, y - dy - 2 * h], [xp - dx, y - dy]], // sole → pioggia
      ps: [[xp - dx, y + dy], [mid, y + dy + 2 * h], [xs + dx, y + dy]], // pioggia → sole
    };
  }
  const bez = (P, u) => { // punto della curva di Bézier (de Casteljau)
    let Q = P;
    while (Q.length > 1) Q = Q.slice(1).map((b, i) => [lerp(Q[i][0], b[0], u), lerp(Q[i][1], b[1], u)]);
    return Q[0];
  };
  const gd = (P) => (P.length === 4 ? `M${f(P[0][0])} ${f(P[0][1])}C${f(P[1][0])} ${f(P[1][1])} ${f(P[2][0])} ${f(P[2][1])} ${f(P[3][0])} ${f(P[3][1])}` : `M${f(P[0][0])} ${f(P[0][1])}Q${f(P[1][0])} ${f(P[1][1])} ${f(P[2][0])} ${f(P[2][1])}`);
  function garrow(P, u, col, op = 1, sw = 2.4) {
    const n = P.length, e = P[n - 1], c = P[n - 2];
    return path(gd(P), { stroke: col, sw, op, lc: 'round', ...draw(u) }) + (u > 0.93 ? head(e[0], e[1], Math.atan2(e[1] - c[1], e[0] - c[0]), col, op) : '');
  }
  const glow = (P, op, u = 1) => path(gd(P), { stroke: C.hi, sw: 9, so: 0.55 * op, lc: 'round', ...draw(u) }); // alone d'oro dietro una freccia (si disegna con la freccia)
  const glab = (P, dir) => { const [x, y] = bez(P, 0.5); return [x, y + (dir < 0 ? -10 : 26)]; }; // dove scrivere l'etichetta di una freccia
  function gnode(x, y, r, k, a = {}) {
    const { op = 1, ring = 0, sc = 1 } = a;
    return g({ op, tf: T(x, y, sc) }, circ(0, 0, r, { fill: C.paper, stroke: SC[k], sw: 2.6 }) + (ring > 0.01 ? circ(0, 0, r + 5, { stroke: C.hi, sw: 4, so: ring }) : '') + wx(k, 0, -r * 0.2, r * 0.36) + tx(0, r * 0.62, NM[k], { size: Math.round(r * 0.42) }));
  }

  /* la matrice del meteo: mx = lato sinistro delle celle; hr/hc = bande di riga e colonna, ring = anello sulle celle, show = opacità dei valori */
  const MCW = 84, MCH = 58, MY0 = 150, PM = [[0.8, 0.2], [0.4, 0.6]];
  function pmat(mx, a = {}) {
    const { op = 1, show = [[1, 1], [1, 1]], hr = [0, 0], hc = [0, 0], ring = [[0, 0], [0, 0]], hdr = 1 } = a;
    let s = '';
    for (let i = 0; i < 2; i++) if (hr[i] > 0.004) s += rect(mx, MY0 + MCH * i, 2 * MCW, MCH, { fill: C.hi, fo: 0.3 * hr[i] });
    for (let j = 0; j < 2; j++) if (hc[j] > 0.004) s += rect(mx + MCW * j, MY0, MCW, 2 * MCH, { fill: C.hi, fo: 0.3 * hc[j] });
    s += path(`M${mx - 4} ${MY0 - 2}h-9V${MY0 + 2 * MCH + 2}h9`, { stroke: C.ink, sw: 2.2 }) + path(`M${mx + 2 * MCW + 4} ${MY0 - 2}h9V${MY0 + 2 * MCH + 2}h-9`, { stroke: C.ink, sw: 2.2 });
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const cx = mx + MCW * j + MCW / 2, cy = MY0 + MCH * i + MCH / 2, u = show[i][j];
      if (u > 0.004) s += g({ op: Math.min(1, u * 1.5), tf: T(cx, cy, lerp(0.7, 1, u)) }, tx(0, 10, nc(PM[i][j], 1), { size: 30 }));
      if (ring[i][j] > 0.004) s += rect(mx + MCW * j + 4, MY0 + MCH * i + 4, MCW - 8, MCH - 8, { rx: 9, stroke: C.hi, sw: 3.6, so: ring[i][j] });
    }
    s += g({ op: hdr }, lb(mx - 44, 120, 'oggi') + lb(mx + MCW, 120, 'domani') + [0, 1].map((j) => tx(mx + MCW * j + MCW / 2, 143, NM[j], { size: 19, fill: SC[j] }) + tx(mx - 18, MY0 + MCH * j + MCH / 2 + 7, NM[j], { size: 19, fill: SC[j], ta: 'end' })).join(''));
    return g({ op }, s);
  }

  const EV = [ // il riempimento della matrice: cella, quando compaiono le bande e il valore, quando finisce
    { i: 0, j: 1, rs: 2.6, cs: 4.2, pop: 5.5, end: 8.0 },
    { i: 0, j: 0, rs: 8.5, cs: 8.5, pop: 9.1, end: 11.0 },
    { i: 1, j: 0, rs: 11.0, cs: 11.0, pop: 11.6, end: 13.5 },
    { i: 1, j: 1, rs: 13.5, cs: 13.5, pop: 14.1, end: 16.0 },
  ];
  const PAIRS = [{ i: 0, j: 0, k: 'ss', t0: 25.4 }, { i: 0, j: 1, k: 'sp', t0: 28 }, { i: 1, j: 0, k: 'ps', t0: 30.6 }, { i: 1, j: 1, k: 'pp', t0: 33.2 }]; // cella ↔ freccia
  const SIM = [{ f: 0, to: 0, k: 'ss', i: 0, j: 0, t0: 50.4 }, { f: 0, to: 1, k: 'sp', i: 0, j: 1, t0: 53.4 }, { f: 1, to: 1, k: 'pp', i: 1, j: 1, t0: 56.4 }]; // la simulazione, un passo ogni 3 s
  const G2 = geo(398, 554, 216, 44);

  PV.add('matricegrafo', {
    sec: '5.2–5.3',
    short: 'La matrice e il grafo',
    title: 'La matrice di transizione e il grafo: la stessa informazione in due forme',
    alt: 'Animazione: le probabilità di transizione del meteo si dispongono in una tabella con righe «oggi» e colonne «domani»: 0,8 0,2 nella riga del sole e 0,4 0,6 in quella della pioggia. Le righe hanno somma 1, le colonne no. La stessa informazione è un grafo: due cerchi e quattro frecce, ognuna accesa insieme alla sua cella; le frecce che escono da un cerchio hanno somma 1. Poi la distribuzione iniziale è un vettore riga, (1; 0) se oggi c’è il sole, e un segnalino segue le frecce per simulare tre giorni.',
    dur: 61,
    poster: 36,
    chap: [[0, 'La matrice di transizione'], [23, 'Il grafo di transizione'], [43, 'Il vettore μ e la simulazione']],
    caps: [
      [0, 'Le probabilità *p**_i_j* si dispongono in una tabella quadrata: la riga è lo stato da cui parti, la colonna lo stato in cui arrivi.'],
      [8.3, 'Nel meteo: da sole a sole 0,8, da sole a pioggia 0,2, da pioggia a sole 0,4, da pioggia a pioggia 0,6.'],
      [15.6, 'Le righe hanno somma 1: da qualunque stato parti, da qualche parte arrivi. Le colonne no: 0,8 + 0,4 = 1,2, e non devono.'],
      [23, 'Si può anche disegnare: un cerchio per ogni stato e, per ogni entrata positiva, una freccia con la sua probabilità.'],
      [30.5, 'Ogni cella è una freccia: riga *i*, colonna *j* è la freccia da *i* a *j*. Se la freccia manca, la cella vale 0.'],
      [37.2, 'Le frecce che escono da un cerchio, cappio compreso, hanno somma 1: è la regola delle righe.'],
      [43, 'La distribuzione iniziale *μ* è un vettore riga: «oggi c’è il sole» è *μ* = (1; 0), «oggi piove» è *μ* = (0; 1).'],
      [50.2, 'Per simulare la catena: parti dallo stato scelto con *μ*; poi da ogni stato segui una freccia che esce, con la probabilità della sua etichetta.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 22.6, 'La matrice di transizione', 'riga = da dove parti, colonna = dove arrivi') + heading(t, 23.2, 42.8, 'Il grafo di transizione', 'un cerchio per ogni stato, una freccia per ogni *p**_i_j* > 0') + heading(t, 43.4, 60.8, 'Il vettore *μ* e la simulazione', 'seguire le frecce, un passo alla volta');
      const mx = lerp(236, 120, p(t, 22.6, 24, E.io));
      const hr = [0, 0], hc = [0, 0], ring = [[0, 0], [0, 0]], show = [[0, 0], [0, 0]];
      const c1 = 1 - p(t, 22.2, 23);

      /* capitolo 1: riempio la matrice una cella alla volta, poi le somme */
      EV.forEach((e) => {
        hr[e.i] = Math.max(hr[e.i], vis(t, e.rs, e.end, 0.5, 0.5));
        hc[e.j] = Math.max(hc[e.j], vis(t, e.cs, e.end, 0.5, 0.5));
        ring[e.i][e.j] = Math.max(ring[e.i][e.j], vis(t, e.pop, e.end, 0.3, 0.5));
        show[e.i][e.j] = p(t, e.pop, e.pop + 0.7, E.back);
        const an = vis(t, e.pop + 0.2, e.end, 0.4, 0.4) * c1;
        o += on(an, txc(mx + MCW, 298, [['da ', C.soft], [NM[e.i], SC[e.i]], [' a ', C.soft], [NM[e.j], SC[e.j]], [': ' + nc(PM[e.i][e.j], 1), C.ink]], { size: 22, op: an }));
      });
      const hd = p(t, 0.6, 1.6);
      /* capitolo 2: anelli sulle celle accoppiate alle frecce */
      const c2 = p(t, 24.6, 25.4);
      PAIRS.forEach((q) => { ring[q.i][q.j] = Math.max(ring[q.i][q.j], vis(t, q.t0, q.t0 + 2.6, 0.4, 0.5)); });
      /* regola delle righe nel grafo: banda e alone sulle frecce che escono */
      const rs = [vis(t, 37.8, 40.6, 0.5, 0.5), vis(t, 40.6, 43.2, 0.5, 0.5)];
      hr[0] = Math.max(hr[0], rs[0]);
      hr[1] = Math.max(hr[1], rs[1]);
      /* capitolo 3: la riga dello stato da cui il segnalino parte */
      SIM.forEach((q) => {
        hr[q.f] = Math.max(hr[q.f], vis(t, q.t0, q.t0 + 2.2, 0.4, 0.4));
        ring[q.i][q.j] = Math.max(ring[q.i][q.j], vis(t, q.t0 + 0.9, q.t0 + 3, 0.3, 0.4));
      });
      const allShown = [[1, 1], [1, 1]];
      const sh = t < 16 ? show : allShown;
      o += pmat(mx, { show: sh, hr, hc, ring, hdr: hd });

      /* somme delle righe e delle colonne (capitolo 1) */
      if (c1 > 0.004) {
        [0, 1].forEach((i) => {
          const u = p(t, 16.4 + 1.8 * i, 17.2 + 1.8 * i) * c1, yc = MY0 + MCH * i + MCH / 2;
          o += on(u, g({ op: u }, brace(mx + 2 * MCW + 22, mx + 2 * MCW + 22, yc, C.soft, 0, 1) + tx(mx + 2 * MCW + 30, yc + 8, nc(PM[i][0], 1) + ' + ' + nc(PM[i][1], 1) + ' = 1', { size: 22, ta: 'start' }) + check(mx + 2 * MCW + 150 + 36, yc + 2, 18, p(t, 17 + 1.8 * i, 17.7 + 1.8 * i, E.lin))));
        });
        const cs = p(t, 19.8, 20.6) * c1;
        o += on(cs, g({ op: cs }, brace(mx + 6, mx + MCW - 6, MY0 + 2 * MCH + 8, C.soft, 1) + tx(mx + MCW / 2 + 10, 306, '0,8 + 0,4 = 1,2', { size: 22 }) + tx(mx + MCW / 2 + 156, 306, '≠ 1', { size: 22, fill: C.soft, ta: 'start' })));
        const pl = p(t, 21.2, 22) * c1;
        o += on(pl, pills(344, [{ s: 'righe con somma 1, entrate ≥ 0: matrice stocastica', op: pl }]));
      }

      /* capitoli 2 e 3: il grafo */
      if (c2 > 0.004) {
        const G = G2;
        const pu = (q) => p(t, q.t0, q.t0 + 1.8, E.io);
        [0, 1].forEach((k) => {
          const u = p(t, 24.4 + 0.3 * k, 25.2 + 0.3 * k, E.back);
          o += on(u, gnode(k ? G.xp : G.xs, G.y, G.r, k, { op: Math.min(1, u * 1.5), sc: lerp(0.8, 1, u) }));
        });
        PAIRS.forEach((q) => {
          const u = pu(q), P = G[q.k], lu = p(t, q.t0 + 1.2, q.t0 + 1.8), act = vis(t, q.t0, q.t0 + 2.6, 0.4, 0.5);
          const rowGlow = (q.k === 'ss' || q.k === 'sp') ? rs[0] : rs[1];
          if (act > 0.004 || rowGlow > 0.004) o += glow(P, Math.max(act, rowGlow), rowGlow > 0.004 ? 1 : u);
          o += garrow(P, u, C.ink);
          const [lx, ly] = glab(P, q.k === 'ps' ? 1 : -1);
          o += on(lu, tx(lx, ly, nc(PM[q.i][q.j], 1), { size: 22, op: lu }));
        });
        /* somme sul grafo */
        [0, 1].forEach((i) => {
          const u = rs[i] * c2;
          const a = nc(PM[i][0], 1), b = nc(PM[i][1], 1);
          const cx = i ? G.xp : G.xs;
          o += on(u, g({ op: u }, tx(cx - 14, 332, a + ' + ' + b + ' = 1', { size: 24 }) + check(cx + 74, 325, 18, p(t, i ? 41.4 : 38.6, i ? 42.1 : 39.3, E.lin))));
        });
        /* il segnalino (capitolo 3) */
        const rest = (k) => [k ? G.xp : G.xs, G.y - G.r + 2];
        let tp = null;
        if (t >= 44.4) {
          tp = rest(0);
          if (t >= 47 && t < 49.6) tp = arc(...rest(0), ...rest(1), p(t, 47, 48, E.io), 28);
          if (t >= 49.6 && t < 50.4) tp = arc(...rest(1), ...rest(0), p(t, 49.6, 50.4, E.io), 28);
          if (t >= 50.4) {
            tp = rest(0);
            SIM.forEach((q) => {
              if (t < q.t0 + 0.9) return;
              const u = p(t, q.t0 + 0.9, q.t0 + 2.4, E.io), P = G[q.k], a = 0.16, b = 0.84, r0 = rest(q.f), r1 = rest(q.to), e = P[P.length - 1];
              if (u >= 1) tp = r1;
              else if (u < a) tp = [lerp(r0[0], P[0][0], u / a), lerp(r0[1], P[0][1], u / a)];
              else if (u < b) tp = bez(P, (u - a) / (b - a));
              else tp = [lerp(e[0], r1[0], (u - b) / (1 - b)), lerp(e[1], r1[1], (u - b) / (1 - b))];
            });
          }
        }
        if (tp) o += token(tp[0], tp[1], c2 * p(t, 44.4, 45), 1);
        /* il vettore μ e la storia (capitolo 3) */
        const m3 = p(t, 43.6, 44.4);
        if (m3 > 0.004) {
          const mu = (k, v, op) => g({ op }, [0, 1].map((j) => rect(mx + MCW * j + 14, 298, MCW - 28, 34, { rx: 6, fill: C.paper, stroke: j === k ? C.hi : C.soft, sw: j === k ? 3.4 : 1.6 }) + tx(mx + MCW * j + MCW / 2, 323, j === k ? '1' : '0', { size: 26 })).join(''));
          const first = (1 - p(t, 46.6, 47.1)) * (1 - p(t, 49.6, 50)) + p(t, 49.9, 50.4), second = p(t, 47.2, 47.7) * (1 - p(t, 49.1, 49.6));
          o += on(m3, g({ op: m3 }, tx(mx - 14, 324, '*μ* =', { size: 24, ta: 'end' })) + mu(0, 0, m3 * clamp(first)) + mu(1, 0, m3 * second));
        }
        /* la storia simulata: una casella per giorno */
        const hs = p(t, 50, 50.6);
        if (hs > 0.004) {
          const seq = [0, 0, 1, 1], ts = [50.2, 52.8, 55.8, 58.8];
          o += lb(402, 340, 'storia:', { ta: 'end', op: hs });
          seq.forEach((k, n) => { const u = p(t, ts[n], ts[n] + 0.5, E.back); if (u > 0.004) o += cell(430 + 40 * n, 334, k, 30, { op: Math.min(1, u * 1.6), sc: lerp(0.6, 1, u) }); });
        }
      }
      return o;
    },
  });

  /* ======================================================================
     5.7 · La probabilità di un percorso: l'albero dei giorni e il prodotto lungo i rami
     ====================================================================== */
  const TRX = [78, 206, 334, 462]; // ascisse dei quattro livelli X_0 … X_3
  const TRY = (i) => 118 + 26 * i; // quota della foglia i
  const TRN = []; // nodi dell'albero: livello, indice, posto, stato (il figlio in alto è il sole, quello in basso la pioggia)
  for (let L = 0; L < 4; L++) for (let j = 0; j < 1 << L; j++) { const span = 8 >> L; TRN.push({ L, j, x: TRX[L], y: 118 + 26 * (j * span + (span - 1) / 2), s: L ? j % 2 : 0 }); }
  const trn = (L, j) => TRN.find((n) => n.L === L && n.j === j);
  const TPATH = [[1, 0], [2, 1], [3, 3]]; // il percorso sole, sole, pioggia, pioggia: i nodi dopo la radice
  const TLEAF = Array.from({ length: 8 }, (_, i) => { const b = [(i >> 2) & 1, (i >> 1) & 1, i & 1]; return PM[0][b[0]] * PM[b[0]][b[1]] * PM[b[1]][b[2]]; }); // probabilità delle otto foglie
  const TBT = [0, 10.6, 13.4, 16.2]; // quando si disegna ciascun livello
  const TPH = [27.2, 31, 34.8]; // quando si accende ciascun ramo del percorso

  PV.add('percorsomk', {
    sec: '5.7',
    short: 'La probabilità di un percorso',
    title: 'La probabilità di un percorso: si moltiplica lungo i rami',
    alt: 'Animazione: oggi c’è il sole; con che probabilità nei quattro giorni si avrà sole, sole, pioggia, pioggia? Si costruisce l’albero dei giorni, con 0,8 e 0,2 sui rami che escono dal sole e 0,4 e 0,6 su quelli che escono dalla pioggia. Il percorso cercato è un cammino dalla radice a una foglia: si moltiplicano i numeri sui rami, 1 × 0,8 × 0,2 × 0,6 = 0,096. Le otto foglie sono gli otto percorsi possibili e le loro probabilità hanno somma 1.',
    dur: 59.5,
    poster: 41.5,
    chap: [[0, 'Il percorso e l’albero'], [22.5, 'Moltiplichi lungo il percorso'], [43, 'Tutti i percorsi']],
    caps: [
      [0, 'Oggi c’è il sole. Con che probabilità nei quattro giorni avremo sole, sole, pioggia, pioggia? Costruisco l’albero dei giorni.'],
      [8.4, 'Da ogni stato partono due rami, con le probabilità della sua riga: dal sole 0,8 e 0,2, dalla pioggia 0,4 e 0,6.'],
      [15.4, 'È l’albero della sezione 1.12, con le transizioni sui rami. Ogni percorso è un cammino dalla radice a una foglia.'],
      [22.5, 'Il nostro percorso porta a una foglia. Il primo giorno è sole con certezza: primo fattore 1.'],
      [29, 'Poi ogni passo pesa quanto la sua probabilità: da sole a sole 0,8, da sole a pioggia 0,2, da pioggia a pioggia 0,6.'],
      [37.6, 'Si moltiplica lungo il percorso: 1 × 0,8 × 0,2 × 0,6 = 0,096, quasi il 10%.'],
      [43, 'Ogni foglia è un percorso possibile e ha la sua probabilità. Sono otto, e la loro somma è 1: da qualche parte si arriva.'],
      [51, 'In generale: probabilità iniziale per le probabilità di transizione di ogni passo. È la formula delle traiettorie.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 8.4, 'La probabilità di un percorso', 'oggi c’è il sole: e nei prossimi giorni?') + heading(t, 8.8, 22.2, 'L’albero dei giorni', 'da ogni stato partono due rami, con le probabilità della sua riga') + heading(t, 22.8, 42.8, 'Moltiplichi lungo il percorso', 'sole, sole, pioggia, pioggia') + heading(t, 43.4, 59.6, 'Tutti i percorsi', 'otto foglie: le loro probabilità hanno somma 1');

      /* capitolo 1a: la domanda, quattro giorni in fila */
      const ch = 1 - p(t, 8, 8.8);
      if (ch > 0.004) {
        [0, 0, 1, 1].forEach((k, i) => {
          const x = 150 + 113 * i, u = p(t, 1 + 1.3 * i, 1.7 + 1.3 * i, E.back);
          if (u > 0.004) o += cell(x, 192, k, 62, { op: Math.min(1, u * 1.5) * ch, sc: lerp(0.6, 1, u) }) + tx(x, 140, '*X**_' + i + '*', { size: 22, op: u * ch });
          if (i < 3) { const au = p(t, 1.8 + 1.3 * i, 2.5 + 1.3 * i, E.io); if (au > 0.004) o += arrow(x + 40, 192, x + 73, 192, au, C.soft, ch); }
        });
        const q = p(t, 6.2, 7) * ch;
        o += on(q, tx(320, 296, '*P*(sole, sole, pioggia, pioggia) = ?', { size: 26, op: q }));
      }

      /* capitoli 1b, 2 e 3: l'albero */
      const tr = p(t, 8.4, 9.2);
      if (tr > 0.004) {
        const dim = 1 - 0.62 * p(t, 23.6, 24.4) * (1 - p(t, 42.8, 43.6)); // fuori dal percorso, in secondo piano
        const onPath = (n) => TPATH.some(([L, j]) => L === n.L && j === n.j);
        const lab = [];
        TRN.forEach((n) => {
          if (!n.L) return;
          const par = trn(n.L - 1, n.j >> 1), u = p(t, TBT[n.L], TBT[n.L] + 1.1, E.io), op = tr * (onPath(n) ? 1 : dim);
          o += path(`M${par.x} ${par.y}L${n.x} ${n.y}`, { stroke: C.soft, sw: 2, op, lc: 'round', ...draw(u) });
          const lu = p(t, TBT[n.L] + 1, TBT[n.L] + 1.6) * op, pr = PM[par.s][n.s];
          const fr = n.s ? 0.68 : 0.38, [lx, ly] = [lerp(par.x, n.x, fr), lerp(par.y, n.y, fr) + (n.s ? 21 : -8)]; // le etichette dei due figli sfalsate, per non toccarsi
          const k = onPath(n) ? TPATH.findIndex(([L]) => L === n.L) : -1, hp = k >= 0 ? p(t, TPH[k], TPH[k] + 1.6, E.io) : 0;
          if (k >= 0 && hp > 0.004) o += path(`M${par.x} ${par.y}L${n.x} ${n.y}`, { stroke: C.hi, sw: 9, so: 0.7, lc: 'round', ...draw(hp) });
          if (lu > 0.004) lab.push(g({ op: lu }, (hp > 0.004 ? rect(lx - 21, ly - 17, 42, 24, { rx: 7, fill: C.hi, fo: 0.5 * hp }) : '') + tx(lx, ly, nc(pr, 1), { size: 19 })));
        });
        o += lab.join('');
        TRN.forEach((n) => {
          const u = n.L ? p(t, TBT[n.L] + 0.9, TBT[n.L] + 1.5, E.back) : p(t, 8.6, 9.4, E.back), op = Math.min(1, u * 1.6) * tr * (onPath(n) || !n.L ? 1 : dim);
          if (u <= 0.004) return;
          const k = onPath(n) ? TPATH.findIndex(([L]) => L === n.L) : -1, rg = k >= 0 ? p(t, TPH[k] + 1.2, TPH[k] + 1.8) : !n.L ? p(t, 23.4, 24.2) : 0;
          o += g({ op, tf: T(n.x, n.y, lerp(0.5, 1, u)) }, circ(0, 0, 10.5, { fill: SC[n.s], stroke: C.paper, sw: 2 }) + (rg > 0.01 ? circ(0, 0, 15.5, { stroke: C.hi, sw: 3.4, so: rg }) : ''));
        });
        /* intestazioni dei livelli e legenda */
        [0, 1, 2, 3].forEach((L) => { const u = p(t, L ? TBT[L] : 8.6, (L ? TBT[L] : 8.6) + 0.6) * tr; o += on(u, tx(TRX[L], 97, '*X**_' + L + '*', { size: 22, op: u })); });
        const lg = p(t, 9, 9.8) * tr;
        o += on(lg, g({ op: lg }, circ(500, 92, 6.5, { fill: SC[0] }) + lb(511, 98, 'sole', { ta: 'start' }) + circ(560, 92, 6.5, { fill: SC[1] }) + lb(571, 98, 'pioggia', { ta: 'start' })));
        /* capitolo 2: il fattore 1, la riga dei prodotti */
        const f1 = p(t, 24.2, 25) * (1 - p(t, 42.8, 43.6));
        o += on(f1, g({ op: f1 }, rect(26, 206, 34, 26, { rx: 8, fill: C.hi, fo: 0.5 }) + tx(43, 226, '1', { size: 21 }) + path('M62 219H64', { stroke: C.soft, sw: 2 })));
        const pr = (x, s, t0, big) => { const u = p(t, t0, t0 + 0.7) * (1 - p(t, 42.8, 43.6)); return on(u, tx(x, 347, s, { size: big ? 32 : 28, op: u })); };
        o += pr(152, '1', 25, 0) + pr(222, '× 0,8', TPH[0] + 1.3, 0) + pr(306, '× 0,2', TPH[1] + 1.3, 0) + pr(390, '× 0,6', TPH[2] + 1.3, 0) + pr(500, '= 0,096', 38.4, 1);
        /* le probabilità delle foglie (capitolo 3; la 0,096 compare già alla fine del capitolo 2) */
        TLEAF.forEach((v, i) => {
          const hot = i === 3, t0 = hot ? 38.4 : 43.6 + 0.36 * i - (i > 3 ? 0.36 : 0), u = p(t, t0, t0 + 0.6);
          if (u > 0.004) o += g({ op: u * tr }, (hot ? rect(484, TRY(i) - 13, 60, 25, { rx: 7, fill: C.hi, fo: 0.5 }) : '') + tx(488, TRY(i) + 6, nc(v, 3), { size: 20, ta: 'start' }));
        });
        const s8 = vis(t, 47.8, 50.8, 0.5, 0.5) * tr, s9 = vis(t, 51.2, 59.6, 0.6, 0.01) * tr;
        o += on(s8, pills(344, [{ s: 'le otto probabilità hanno somma 1', icon: 'ok', col: OK, op: s8, u: p(t, 48.2, 49, E.lin) }]));
        o += on(s9, pills(344, [{ s: '*μ*(partenza) × *p*(passo 1) × *p*(passo 2) × …', op: s9 }]));
      }
      return o;
    },
  });

  /* ======================================================================
     5.8-5.9 · Chapman–Kolmogorov e le potenze della matrice: il traliccio dei percorsi e il prodotto di matrici
     ====================================================================== */
  /* testo che si scrive per pezzi: parts = [[testo, avanzamento 0-1, colore?], …]; il pezzo non ancora scritto occupa già il suo posto */
  const prog = (x, y, parts, a = {}) => {
    const { size = 26, ta = 'middle', op = 1 } = a;
    return `<text${PV.h.at({ x, y, ta, ff: PV.h.SERIF, fs: size, op })}>${parts.map(([s, u, fill = C.ink]) => `<tspan fill="${fill}" fill-opacity="${f(clamp(u))}">${PV.h.mm(s, size)}</tspan>`).join('')}</text>`;
  };
  /* i bordi di una freccia fra due nodi (centri A e B, raggio r), accorciati per non toccare i cerchi */
  const edge = (A, B, r) => {
    const dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d;
    return [A[0] + ux * (r + 3), A[1] + uy * (r + 3), B[0] - ux * (r + 5), B[1] - uy * (r + 5)];
  };
  const tnode = (x, y, r, k, a = {}) => {
    const { op = 1, sc = 1, ring = 0 } = a;
    return g({ op, tf: T(x, y, sc) }, circ(0, 0, r, { fill: C.paper, stroke: SC[k], sw: 2.6 }) + (ring > 0.01 ? circ(0, 0, r + 5, { stroke: C.hi, sw: 4, so: ring }) : '') + wx(k, 0, 0, r * 0.4));
  };
  /* una freccia del traliccio con la sua etichetta; lab = [frazione lungo la freccia, spostamento x, spostamento y] */
  function tedge(A, B, r, u, pr, lab, lop, op = 1) {
    const [x1, y1, x2, y2] = edge(A, B, r);
    let s = arrow(x1, y1, x2, y2, u, C.ink, op, 2.2);
    if (lop > 0.004) s += tx(lerp(x1, x2, lab[0]) + lab[1], lerp(y1, y2, lab[0]) + lab[2], nc(pr, 1), { size: 19, op: lop * op });
    return s;
  }
  /* alone d'oro che scorre lungo una spezzata di nodi; u da 0 a 1 */
  function tpath(nodes, r, u, op = 1) {
    let s = '';
    const n = nodes.length - 1;
    for (let e = 0; e < n; e++) {
      const ue = clamp(u * n - e);
      if (ue > 0.004) { const [x1, y1, x2, y2] = edge(nodes[e], nodes[e + 1], r); s += path(`M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`, { stroke: C.hi, sw: 9, so: 0.6 * op, lc: 'round', ...draw(ue) }); }
    }
    return s;
  }
  /* catena di tre dischetti (stati di un percorso) con due piccole frecce */
  const miniPath = (x, y, ks, op = 1) => g({ op }, ks.map((k, i) => circ(x + (i - 1) * 30, y, 6.5, { fill: SC[k] }) + (i < 2 ? ln(x + (i - 1) * 30 + 8, y, x + i * 30 - 12, y, { stroke: C.soft, sw: 1.8 }) + head(x + i * 30 - 8, y, 0, C.soft, 1, 6) : '')).join(''));

  /* matrice 2×2 di numeri (testi), con bande di riga/colonna e anelli */
  const M4W = 72, M4H = 44, M4Y = 140;
  function mat2(x0, V, a = {}) {
    const { op = 1, show = [[1, 1], [1, 1]], rb = [0, 0], cb = [0, 0], ring = [[0, 0], [0, 0]] } = a;
    let s = '';
    if (rb[1] > 0.004) s += rect(x0, M4Y + M4H * rb[0], 2 * M4W, M4H, { fill: C.hi, fo: 0.32 * rb[1] });
    if (cb[1] > 0.004) s += rect(x0 + M4W * cb[0], M4Y, M4W, 2 * M4H, { fill: C.hi, fo: 0.32 * cb[1] });
    s += path(`M${x0 - 4} ${M4Y - 2}h-8V${M4Y + 2 * M4H + 2}h8`, { stroke: C.ink, sw: 2.2 }) + path(`M${x0 + 2 * M4W + 4} ${M4Y - 2}h8V${M4Y + 2 * M4H + 2}h-8`, { stroke: C.ink, sw: 2.2 });
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const u = show[i][j];
      if (u > 0.004) s += g({ op: Math.min(1, u * 1.5), tf: T(x0 + M4W * j + M4W / 2, M4Y + M4H * i + M4H / 2, lerp(0.7, 1, u)) }, tx(0, 9, V[i][j], { size: 24 }));
      if (ring[i][j] > 0.004) s += rect(x0 + M4W * j + 3, M4Y + M4H * i + 3, M4W - 6, M4H - 6, { rx: 8, stroke: C.hi, sw: 3.4, so: ring[i][j] });
    }
    return g({ op }, s);
  }
  const P1S = [['0,8', '0,2'], ['0,4', '0,6']], P2S = [['0,72', '0,28'], ['0,56', '0,44']], P3S = [['0,688', '0,312'], ['0,624', '0,376']];
  const P2N = [[0.72, 0.28], [0.56, 0.44]];
  const MX3 = [58, 262, 468]; // le tre matrici di un prodotto
  /* le quattro entrate di P² = P·P: cella, istante d'inizio */
  const EN2 = [{ i: 0, j: 0, t0: 22.8, d: 5 }, { i: 0, j: 1, t0: 27.8, d: 2.8 }, { i: 1, j: 0, t0: 30.6, d: 2.8 }, { i: 1, j: 1, t0: 33.4, d: 2.8 }];

  PV.add('potenzemk', {
    sec: '5.8–5.9',
    short: 'Chapman–Kolmogorov e le potenze',
    title: 'Chapman–Kolmogorov e le potenze della matrice: dove sei dopo n passi',
    alt: 'Animazione: se oggi c’è il sole, che tempo farà fra due giorni? Si sommano le probabilità dei percorsi sole, sole, sole (0,8 × 0,8) e sole, pioggia, sole (0,2 × 0,4) che passano per lo stato intermedio: 0,72. È l’entrata di P² = P·P, riga per colonna, e si calcolano una per una le quattro entrate 0,72, 0,28, 0,56, 0,44. Con P³ = P²·P la probabilità di sole fra tre giorni è 0,72 × 0,8 + 0,28 × 0,4 = 0,688; il controllo con i quattro percorsi da sole a sole in tre passi dà 0,512 + 0,064 + 0,064 + 0,048 = 0,688.',
    dur: 60.5,
    poster: 19,
    chap: [[0, 'Due passi: si somma sullo stato di mezzo'], [21, 'Le potenze della matrice'], [39.8, 'Tre passi, e il controllo con i percorsi']],
    caps: [
      [0, 'Di solito il percorso non interessa: interessa dove sei dopo *n* passi. Se oggi c’è il sole, che tempo farà fra due giorni?'],
      [7.6, 'Domani sarà sole o pioggia: è lo stato intermedio *k*. Per ogni *k* si moltiplicano le due probabilità del percorso.'],
      [15, 'Poi si sommano i percorsi: 0,64 + 0,08 = 0,72, la probabilità di sole fra due giorni, *p*_{11}^{(2)}.'],
      [21, 'La stessa somma è un prodotto di matrici: l’entrata (1, 1) di *P*^2 è la riga 1 di *P* per la colonna 1 di *P*.'],
      [27.8, 'Si riempie così tutta *P*^2 = *P* *P*: ogni prodotto è un percorso in due passi, e la somma raccoglie i percorsi.'],
      [36, 'Le righe di *P*^2 hanno ancora somma 1: 0,72 + 0,28 e 0,56 + 0,44.'],
      [39.8, 'Per tre passi basta un’altra moltiplicazione: *P*^3 = *P*^2 *P*. Qui 0,72 × 0,8 + 0,28 × 0,4 = 0,688.'],
      [47.6, 'Controllo con i percorsi: i quattro da sole a sole in tre passi valgono 0,512, 0,064, 0,064 e 0,048.'],
      [56.4, 'Somma 0,688. Il solo «sole sempre» vale 0,512: gli altri tre contano.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 20.8, 'Chapman–Kolmogorov in due passi', 'si somma sullo stato intermedio *k*') + heading(t, 21.4, 39.4, 'Le potenze della matrice', '*P*^2 = *P* *P*, riga per colonna') + heading(t, 40.2, 60.8, 'Tre passi, e il controllo con i percorsi', '*P*^3 = *P*^2 *P*');

      /* capitolo 1: due passi nel traliccio */
      const c1 = 1 - p(t, 20.2, 21);
      if (c1 > 0.004) {
        const X = [120, 320, 520], YS = 150, YP = 262, R = 26, ND = (L, k) => [X[L], k ? YP : YS];
        [0, 1, 2].forEach((L) => { const u = p(t, 0.5 + 0.2 * L, 1.1 + 0.2 * L); o += on(u, tx(X[L], 98, '*X**_' + L + '*', { size: 22, op: u * c1 })); });
        const w = p(t, 1, 1.8, E.back);
        o += on(w, tnode(X[0], YS, R, 0, { op: Math.min(1, w * 1.6) * c1, sc: lerp(0.6, 1, w), ring: 0 }));
        /* i rami: dal sole di oggi, poi dai due stati di domani */
        const g1 = p(t, 2.2, 3.4, E.io), g2 = p(t, 4.4, 5.8, E.io);
        o += tedge(ND(0, 0), ND(1, 0), R, g1, 0.8, [0.5, 0, -11], p(t, 3, 3.6), c1) + tedge(ND(0, 0), ND(1, 1), R, g1, 0.2, [0.45, -4, 22], p(t, 3, 3.6), c1);
        [[0, 0, 0.8, [0.5, 0, -11]], [0, 1, 0.2, [0.42, 0, -10]], [1, 0, 0.4, [0.3, 0, 24]], [1, 1, 0.6, [0.5, 0, 25]]].forEach(([a, b, pr, lab]) => { o += tedge(ND(1, a), ND(2, b), R, g2, pr, lab, p(t, 5.2, 5.8), c1); });
        [[1, 0], [1, 1], [2, 0], [2, 1]].forEach(([L, k], i) => { const u = p(t, (L === 1 ? 3 : 5.4) + 0.12 * i, (L === 1 ? 3.6 : 6) + 0.12 * i, E.back); o += on(u, tnode(X[L], k ? YP : YS, R, k, { op: Math.min(1, u * 1.6) * c1, sc: lerp(0.6, 1, u) })); });
        const q = vis(t, 6.2, 8.2, 0.5, 0.5) * c1;
        o += on(q, tx(X[2] + 52, YS + 10, '?', { size: 34, fill: C.hi, op: q }) + tx(X[2] + 52, YP + 10, '?', { size: 34, fill: C.hi, op: q }));
        /* lo stato intermedio k */
        const kb = p(t, 7.8, 8.6) * c1;
        o += on(kb, rect(X[1] - 38, 112, 76, 176, { rx: 20, stroke: C.hi, sw: 2.4, da: '6 5', so: kb }) + tx(X[1], 312, 'stato intermedio *k*', { size: 20, fill: C.soft, op: kb }));
        /* i due percorsi che portano al sole: 0,64 e 0,08 */
        const a1 = p(t, 9, 10.6, E.io) * (1 - p(t, 14.2, 14.9)), a2 = p(t, 11.6, 13.2, E.io) * (1 - p(t, 14.2, 14.9));
        o += tpath([ND(0, 0), ND(1, 0), ND(2, 0)], R, a1, c1) + tpath([ND(0, 0), ND(1, 1), ND(2, 0)], R, a2, c1);
        const u1 = p(t, 10.2, 10.9), u2 = p(t, 12.6, 13.3), u3 = p(t, 15.2, 15.9), u4 = p(t, 17.6, 18.3);
        o += prog(320, 342, [['0,8 × 0,8', u1], [' + ', u2], ['0,2 × 0,4', u2], [' = 0,64 + 0,08', u3], [' = 0,72', u4, C.ink]], { size: 26, op: c1 });
        const hl = p(t, 17.8, 18.6) * c1;
        o += on(hl, circ(X[2], YS, R + 5, { stroke: C.hi, sw: 4, so: hl }) + tx(X[2] + 58, YS + 8, '0,72', { size: 26, ta: 'start', op: hl }));
      }

      /* capitolo 2: P² = P·P, un'entrata alla volta */
      const c2 = p(t, 21, 21.8) * (1 - p(t, 39.4, 40.2));
      if (c2 > 0.004) {
        const sh = [[0, 0], [0, 0]], rb = [0, 0], cb = [0, 0], ring = [[0, 0], [0, 0]];
        let cur = -1;
        EN2.forEach((e, n) => {
          const t1 = e.t0 + e.d, act = vis(t, e.t0 - 0.2, t1, 0.35, 0.35);
          if (act > rb[1]) { rb[0] = e.i; rb[1] = act; cb[0] = e.j; cb[1] = act; }
          sh[e.i][e.j] = p(t, e.t0 + (n ? 2.1 : 3.9), e.t0 + (n ? 2.7 : 4.5), E.back);
          ring[e.i][e.j] = vis(t, e.t0 + (n ? 2.1 : 3.9), t1 + 0.2, 0.3, 0.4);
          if (t >= e.t0 - 0.2) cur = n;
        });
        const hdr = p(t, 21.4, 22.2) * c2;
        o += mat2(MX3[0], P1S, { op: c2, rb, show: [[1, 1], [1, 1]] }) + mat2(MX3[1], P1S, { op: c2, cb }) + mat2(MX3[2], P2S, { op: c2, show: sh, ring });
        o += on(hdr, g({ op: hdr }, tx(MX3[0] + M4W, 118, '*P*', { size: 24 }) + tx(MX3[1] + M4W, 118, '*P*', { size: 24 }) + tx(MX3[2] + M4W, 118, '*P*^2', { size: 24 }) + tx(232, M4Y + 52, '×', { size: 30 }) + tx(437, M4Y + 52, '=', { size: 30 })));
        if (cur >= 0) {
          const e = EN2[cur], fo = vis(t, e.t0, e.t0 + e.d, 0.3, 0.3) * c2;
          const A = PM[e.i][0], B = PM[0][e.j], Cc = PM[e.i][1], D = PM[1][e.j];
          const k0 = e.t0 + 0.5, k1 = e.t0 + (cur ? 1.1 : 2.0), k2 = e.t0 + (cur ? 1.9 : 3.2);
          const part = (x, y, s, u, ta = 'middle') => on(u, tx(x, y, s, { size: 28, ta, op: fo * u }));
          o += part(190, 284, nc(A, 1) + ' × ' + nc(B, 1), p(t, k0, k0 + 0.5)) + part(268, 284, '+', p(t, k1, k1 + 0.4)) + part(346, 284, nc(Cc, 1) + ' × ' + nc(D, 1), p(t, k1, k1 + 0.5)) + part(424, 284, '=', p(t, k2, k2 + 0.4)) + part(448, 284, P2S[e.i][e.j], p(t, k2, k2 + 0.5), 'start');
          o += on(fo, miniPath(190, 316, [e.i, 0, e.j], fo * p(t, k0 + 0.4, k0 + 0.9)) + miniPath(346, 316, [e.i, 1, e.j], fo * p(t, k1 + 0.4, k1 + 0.9)));
        }
        const rs = vis(t, 36, 39.6, 0.5, 0.5) * c2;
        o += on(rs, g({ op: rs }, tx(320, 284, '0,72 + 0,28 = 1', { size: 26 }) + tx(320, 318, '0,56 + 0,44 = 1', { size: 26 })));
      }

      /* capitolo 3a: P³ = P²·P, la prima entrata */
      const c3 = p(t, 40, 40.8) * (1 - p(t, 47, 47.8));
      if (c3 > 0.004) {
        const e0 = 41, a1 = p(t, e0 + 3.2, e0 + 3.8, E.back), a2 = p(t, e0 + 4.2, e0 + 4.8, E.back);
        const act = vis(t, e0 - 0.4, e0 + 4, 0.4, 0.4), ring = [[vis(t, e0 + 3.2, e0 + 5.2, 0.3, 0.4), 0], [0, 0]];
        const hdr = p(t, 40.4, 41.2) * c3;
        o += mat2(MX3[0], P2S, { op: c3, rb: [0, act] }) + mat2(MX3[1], P1S, { op: c3, cb: [0, act] }) + mat2(MX3[2], P3S, { op: c3, show: [[a1, a2], [a2, a2]], ring });
        o += on(hdr, g({ op: hdr }, tx(MX3[0] + M4W, 118, '*P*^2', { size: 24 }) + tx(MX3[1] + M4W, 118, '*P*', { size: 24 }) + tx(MX3[2] + M4W, 118, '*P*^3', { size: 24 }) + tx(232, M4Y + 52, '×', { size: 30 }) + tx(437, M4Y + 52, '=', { size: 30 })));
        const fo = vis(t, e0, 47.2, 0.4, 0.5) * c3, part = (x, s, u, ta = 'middle') => on(u, tx(x, 284, s, { size: 26, ta, op: fo * u }));
        o += part(170, '0,72 × 0,8', p(t, e0 + 0.5, e0 + 1.1)) + part(255, '+', p(t, e0 + 1.7, e0 + 2.1)) + part(340, '0,28 × 0,4', p(t, e0 + 1.7, e0 + 2.3)) + part(424, '=', p(t, e0 + 2.9, e0 + 3.3)) + part(448, '0,688', p(t, e0 + 2.9, e0 + 3.5), 'start');
        const kk = fo * p(t, e0 + 2.3, e0 + 2.9);
        o += on(kk, tx(170, 316, '*k* = sole', { ff: SANS, size: 17, fill: C.soft, op: kk }) + tx(340, 316, '*k* = pioggia', { ff: SANS, size: 17, fill: C.soft, op: kk }));
      }

      /* capitolo 3b: il controllo con i quattro percorsi da sole a sole in tre passi */
      const c4 = p(t, 47.8, 48.6);
      if (c4 > 0.004) {
        const X = [110, 240, 370, 500], YS = 150, YP = 252, R = 25, ND = (L, k) => [X[L], k ? YP : YS];
        [0, 1, 2, 3].forEach((L) => { const u = p(t, 48 + 0.15 * L, 48.6 + 0.15 * L); o += on(u, tx(X[L], 98, '*X**_' + L + '*', { size: 22, op: u * c4 })); });
        const nodes = [[0, 0], [1, 0], [1, 1], [2, 0], [2, 1], [3, 0]];
        nodes.forEach(([L, k], i) => { const u = p(t, 48.2 + 0.12 * i, 48.8 + 0.12 * i, E.back); o += on(u, tnode(X[L], k ? YP : YS, R, k, { op: Math.min(1, u * 1.6) * c4, sc: lerp(0.6, 1, u) })); });
        const ed = [[0, 0, 1, 0, 0.8, [0.5, 0, -11]], [0, 0, 1, 1, 0.2, [0.45, -4, 22]], [1, 0, 2, 0, 0.8, [0.5, 0, -11]], [1, 0, 2, 1, 0.2, [0.42, 0, -10]], [1, 1, 2, 0, 0.4, [0.3, 0, 24]], [1, 1, 2, 1, 0.6, [0.5, 0, 25]], [2, 0, 3, 0, 0.8, [0.5, 0, -11]], [2, 1, 3, 0, 0.4, [0.35, 8, 24]]];
        ed.forEach(([La, ka, Lb, kb, pr, lab], i) => { const u = p(t, 48.8 + 0.1 * i, 49.5 + 0.1 * i, E.io); o += tedge(ND(La, ka), ND(Lb, kb), R, u, pr, lab, p(t, 49.2 + 0.1 * i, 49.8 + 0.1 * i), c4); });
        /* i quattro percorsi, uno alla volta, e le loro probabilità */
        const PTS = [[0, 0, 0.512, 49.8], [0, 1, 0.064, 51.6], [1, 0, 0.064, 53.4], [1, 1, 0.048, 55.2]]; // [stato X1, stato X2, valore, istante]
        PTS.forEach(([k1, k2, , t0]) => {
          const a = p(t, t0, t0 + 1.4, E.io) * (1 - p(t, t0 + 1.7, t0 + 2));
          o += tpath([ND(0, 0), ND(1, k1), ND(2, k2), ND(3, 0)], R, a, c4);
        });
        const U = PTS.map((q) => p(t, q[3] + 1.3, q[3] + 1.9));
        o += prog(320, 336, [['0,512', U[0]], [' + ', U[1]], ['0,064', U[1]], [' + ', U[2]], ['0,064', U[2]], [' + ', U[3]], ['0,048', U[3]], [' = 0,688', p(t, 57, 57.7)]], { size: 28, op: c4 });
        const hl = p(t, 57, 57.8) * c4;
        o += on(hl, circ(X[3], YS, R + 5, { stroke: C.hi, sw: 4, so: hl }));
      }
      return o;
    },
  });

  /* ======================================================================
     5.10 · Due stati: una formula per ogni n (serbatoi di probabilità, punto fisso, scarto che si moltiplica per 0,4)
     ====================================================================== */
  const TKW = 92, TKX = [118, 430], TKB = 254, TKH = 140; // serbatoi di probabilità: sole a sinistra, pioggia a destra
  const AA = 0.2, BB = 0.4; // a = P(sole → pioggia), b = P(pioggia → sole)
  const DST = [{ x: 1, t0: 3.4 }, { x: 0.8, t0: 8.8 }]; // i due passi mostrati: da x_0 = 1 a x_1, e da x_1 a x_2
  const xn = (n) => 2 / 3 + (1 / 3) * 0.4 ** n; // P(sole al giorno n | sole oggi)
  const PXN = (n) => 78 + 51 * n, PYV = (v) => 292 - (v - 0.6) * 480; // il grafico di x_n
  const q3 = (v) => nc(v, 3).replace(/0+$/, '').replace(/,$/, ''); // 0,8 · 0,72 · 1 (senza zeri finali)

  /* i due serbatoi: ciò che resta, i blocchi che passano dall'altra parte e ciò che arriva */
  function tanks(t, op) {
    const cur = t < 8.5 ? 0 : 1, S = DST[cur], x = S.x;
    const sO = x * (1 - AA), lO = x * AA, sB = (1 - x) * (1 - BB), lB = (1 - x) * BB;
    const u = p(t, S.t0 + 0.9, S.t0 + 3, E.io), bx = (k) => TKX[k] + TKW / 2, yy = (h) => TKB - h * TKH;
    let s = '';
    [0, 1].forEach((k) => { s += rect(TKX[k], TKB - TKH, TKW, TKH, { stroke: C.soft, sw: 2 }) + lb(bx(k), TKB + 26, NM[k], { ff: PV.h.SERIF, size: 20, fill: SC[k] }); });
    s += rect(TKX[0], yy(sO), TKW, sO * TKH, { fill: SC[0], fo: 0.9 }) + rect(TKX[1], yy(sB), TKW, sB * TKH, { fill: SC[1], fo: 0.9 });
    const m = cur ? 1 : p(t, 7.6, 8.4); // il blocco arrivato nel primo passo diventa pioggia come il resto del serbatoio
    const blk = (from, h0, h1, lh, col, mix) => {
      if (lh < 0.002) return '';
      const [px, py] = arc(bx(from), yy(h0 + lh / 2), bx(1 - from), yy(h1 + lh / 2), u, from ? -46 : 46), hh = lh * TKH;
      const r = (c, o) => (o > 0.004 ? rect(px - TKW / 2, py - hh / 2, TKW, hh, { fill: c, fo: 0.9 * o, stroke: c, sw: 1.5, so: o }) : '');
      return mix === undefined ? r(col, 1) : r(SC[0], 1 - mix) + r(SC[1], mix);
    };
    s += blk(0, sO, sB, lO, SC[0], cur ? undefined : m) + blk(1, sB, sO, lB, SC[1]);
    /* i valori dei livelli e i blocchi in volo */
    const land = u > 0.97 ? 1 : 0, xo = land ? sO + lB : x, xb = land ? sB + lO : 1 - x;
    s += tx(bx(0), TKB - TKH - 10, q3(xo), { size: 24, fill: SC[0] }) + tx(bx(1), TKB - TKH - 10, q3(xb), { size: 24, fill: SC[1] });
    const fl = p(t, S.t0 + 1.2, S.t0 + 1.7) * (1 - p(t, S.t0 + 3.3, S.t0 + 3.7)); // l'etichetta del blocco compare appena si stacca e sparisce quando arriva
    if (fl > 0.004) {
      const pos = (from, h0, h1, lh, txt, col) => { const [px, py] = arc(bx(from), yy(h0 + lh / 2), bx(1 - from), yy(h1 + lh / 2), u, from ? -46 : 46); return tx(px, py - lh * TKH / 2 - 8, txt, { size: 20, fill: col, op: fl }); };
      s += pos(0, sO, sB, lO, q3(lO), SC[0]);
      if (lB > 0.002) s += pos(1, sB, sO, lB, q3(lB), SC[1]);
    }
    /* a cose fatte, i numeri dei pezzi: ciò che resta e ciò che arriva */
    if (cur) {
      const lab = p(t, S.t0 + 3.2, S.t0 + 3.8), pl = (k, h0, h1, txt, col, inner) => tx(inner ? bx(k) : k ? TKX[1] - 8 : TKX[0] + TKW + 8, yy((h0 + h1) / 2) + 7, txt, { size: 20, fill: col, ta: inner ? 'middle' : k ? 'end' : 'start', op: lab });
      if (lab > 0.004) s += pl(0, 0, sO, q3(sO), C.paper, true) + pl(0, sO, sO + lB, '+ ' + q3(lB), SC[1]) + pl(1, 0, sB, q3(sB), SC[1]) + pl(1, sB, sB + lO, '+ ' + q3(lO), SC[0]);
    }
    return g({ op }, s);
  }

  PV.add('duestati', {
    sec: '5.10',
    short: 'Due stati: una formula per ogni n',
    title: 'Due stati: una formula chiusa per ogni n, e il limite a 2/3',
    alt: 'Animazione: nel meteo, a = 0,2 è la probabilità di passare da sole a pioggia e b = 0,4 quella inversa. Due serbatoi di probabilità si scambiano ogni giorno una parte del loro contenuto: da x_0 = 1 si passa a 0,8 e poi a 0,64 + 0,08 = 0,72, cioè x_(n+1) = (1 − a) x_n + b (1 − x_n). Nel grafico le probabilità di sole 1; 0,8; 0,72; 0,688; … si avvicinano al punto fisso 2/3 = b/(a + b), e la distanza dal punto fisso si moltiplica per 1 − a − b = 0,4 a ogni passo: 1/3, 0,133, 0,053, … La formula chiusa è p_11(n) = 2/3 + (1/3) · 0,4^n, e per n = 3 dà 0,688.',
    dur: 61,
    poster: 50,
    chap: [[0, 'Da un passo al successivo'], [21, 'Punto fisso e scarto'], [40.6, 'La formula chiusa e il limite']],
    caps: [
      [0, 'Con due stati basta una formula per ogni *n*. Chiamo *a* = 0,2 la probabilità di passare da sole a pioggia, e *b* = 0,4 quella inversa.'],
      [8.2, 'Domani c’è il sole se oggi c’era e resta (1 − *a*), oppure se oggi pioveva e passa al sole (*b*).'],
      [14.6, 'Così *x*_{n+1} = (1 − *a*) *x*_n + *b* (1 − *x*_n) = *b* + (1 − *a* − *b*) *x*_n, con *x*_n = *p*_{11}^{(n)}.'],
      [21, 'Un punto fisso non cambia: *x* = *b* + (1 − *a* − *b*) *x*, cioè *x* = *b*/(*a* + *b*), che nel meteo è 2/3.'],
      [27.6, 'Sottraendo il punto fisso, lo scarto si moltiplica per 1 − *a* − *b* = 0,4 a ogni passo: 1/3, 0,133, 0,053, 0,021…'],
      [35.6, 'È una progressione geometrica: lo scarto dopo *n* passi è (1/3) · 0,4*^n*.'],
      [40.6, 'La formula chiusa è *p*_{11}^{(n)} = *b*/(*a* + *b*) + *a*/(*a* + *b*) (1 − *a* − *b*)*^n*; nel meteo 2/3 + (1/3) · 0,4*^n*.'],
      [48.2, 'Per *n* = 3: 0,6667 + 0,0213 = 0,688, come in 5.9. La curva si assesta su 2/3.'],
      [53.6, 'Se 0 < *a* + *b* < 2 il fattore ha valore assoluto minore di 1: la sua potenza tende a 0 e la probabilità si stabilizza.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 20.6, 'Da un passo al successivo', '*a* = 0,2 da sole a pioggia, *b* = 0,4 da pioggia a sole') + heading(t, 21.4, 40, 'Punto fisso e scarto', 'dove va la probabilità di sole, e a che passo') + heading(t, 41, 61.4, 'La formula chiusa e il limite', '*p*_{11}^(*^n*^) per ogni *n*');

      /* capitolo 1: i serbatoi */
      const c1 = p(t, 0.5, 1.3) * (1 - p(t, 20.2, 20.9));
      if (c1 > 0.004) {
        o += tanks(t, c1);
        const a1 = p(t, 13.2, 13.9), a2 = p(t, 14.8, 15.5), a3 = p(t, 17.6, 18.3), c = 1 - p(t, 17, 17.5);
        o += on(a1 * c, prog(320, 322, [['*x*_2 = ', a1, C.ink], ['0,8 × 0,8', a1, SC[0]], [' + ', a2], ['0,4 × 0,2', a2, SC[1]], [' = 0,64 + 0,08 = 0,72', p(t, 16, 16.6)]], { size: 26, op: c1 * c }));
        const l1 = p(t, 17.6, 18.3), l2 = p(t, 19, 19.7);
        o += on(l1, prog(320, 312, [['*x*_{n+1} = ', 1], ['(1 − *a*) *x*_n', 1, SC[0]], [' + ', 1], ['*b* (1 − *x*_n)', 1, SC[1]]], { size: 26, op: c1 * l1 }));
        o += on(l2, prog(320, 346, [['= *b* + (1 − *a* − *b*) *x*_n', 1]], { size: 26, op: c1 * l2 }));
      }

      /* capitoli 2 e 3: il grafico di x_n */
      const c2 = p(t, 21.2, 22);
      if (c2 > 0.004) {
        const ax = p(t, 21.4, 22.2) * c2;
        let a0 = ln(60, PYV(0.6), 606, PYV(0.6), { stroke: C.soft, sw: 1.8 }) + ln(60, PYV(0.6), 60, PYV(1.0) - 10, { stroke: C.soft, sw: 1.8 });
        for (let n = 0; n <= 10; n++) a0 += ln(PXN(n), PYV(0.6), PXN(n), PYV(0.6) + 5, { stroke: C.soft, sw: 1.6 }) + tx(PXN(n), PYV(0.6) + 24, n, { ff: SANS, size: 17, fill: C.soft });
        a0 += tx(612, PYV(0.6) + 7, '*n*', { size: 20, fill: C.soft, ta: 'start' }) + tx(54, PYV(1) + 6, '1', { ff: SANS, size: 17, fill: C.soft, ta: 'end' }) + tx(44, PYV(1) - 22, '*x**_n*', { size: 20, fill: C.soft });
        o += g({ op: ax }, a0);
        /* il punto fisso */
        const fp = p(t, 22.4, 24, E.io);
        o += on(fp, ln(60, PYV(2 / 3), 606, PYV(2 / 3), { stroke: C.hi, sw: 2.6, da: '8 6', op: c2, ...draw(fp) }) + tx(54, PYV(2 / 3) + 6, '2/3', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: fp * c2 }));
        const pf = vis(t, 24.4, 28, 0.5, 0.5) * c2;
        o += on(pf, tx(606, PYV(2 / 3) - 12, 'punto fisso *b*/(*a* + *b*)', { size: 20, ta: 'end', op: pf }));
        /* i punti x_n e la spezzata */
        const dn = (n) => 24.6 + 0.5 * n;
        const lineU = p(t, 24.6, 24.6 + 0.5 * 10, E.lin);
        if (lineU > 0.004) {
          let d = '';
          for (let n = 0; n <= 10; n++) d += (n ? 'L' : 'M') + f(PXN(n)) + ' ' + f(PYV(xn(n)));
          o += path(d, { stroke: SC[0], sw: 2, so: 0.55, op: c2, lj: 'round', ...draw(lineU) });
        }
        for (let n = 0; n <= 10; n++) { const u = p(t, dn(n), dn(n) + 0.4, E.back); if (u > 0.004) o += circ(PXN(n), PYV(xn(n)), 6.2 * u, { fill: SC[0], stroke: C.paper, sw: 1.6, op: c2 }); }
        [[0, '1'], [1, '0,8'], [2, '0,72'], [3, '0,688']].forEach(([n, s0]) => { const u = p(t, dn(n) + 0.2, dn(n) + 0.7) * c2 * (1 - p(t, 36, 36.8)); o += on(u, tx(PXN(n) + 10, PYV(xn(n)) - 8, s0, { size: 20, ta: 'start', op: u })); });
        /* gli scarti: segmenti viola e fattore 0,4 */
        const sc = 1 - p(t, 39, 40);
        for (let n = 0; n <= 5; n++) { const t0 = 28 + 1.1 * n, u = p(t, t0, t0 + 0.7, E.out); if (u > 0.004) o += ln(PXN(n), PYV(2 / 3), PXN(n), lerp(PYV(2 / 3), PYV(xn(n)), u), { stroke: C.C, sw: 4.4, lc: 'round', op: c2 * (n > 2 ? 1 : 1) }); }
        const stripX = [316, 410, 504, 598], stripV = ['1/3', '0,133', '0,053', '0,021'], stripW = [15, 26, 26, 26], sy = 162;
        const st = p(t, 27.6, 28.4) * sc * c2;
        o += on(st, tx(458, 108, 'scarto dal limite, *x*_n − 2/3', { ff: SANS, size: 17, fill: C.soft, op: st }));
        stripV.forEach((v, i) => {
          const u = p(t, 28.4 + 1.1 * i, 29 + 1.1 * i) * sc * c2;
          o += on(u, tx(stripX[i], sy, v, { size: 20, fill: C.C, op: u }));
          if (i) o += arrow(stripX[i - 1] + stripW[i - 1] + 6, sy - 6, stripX[i] - stripW[i] - 6, sy - 6, p(t, 28 + 1.1 * i, 28.6 + 1.1 * i), C.C, sc * c2, 2, 8) + on(u, tx((stripX[i - 1] + stripX[i]) / 2, sy - 24, '× 0,4', { ff: SANS, size: 17, fill: C.C, op: u }));
        });
        const rr = vis(t, 33.6, 39.6, 0.6, 0.5) * c2;
        o += on(rr, g({ op: rr }, tx(458, 212, '1 − *a* − *b* = 0,4', { size: 26, fill: C.ink }) + tx(458, 242, 'scarto *n* = (1/3) · 0,4*^n*', { size: 22, fill: C.C })));
      }
      /* capitolo 3: la formula chiusa, la curva e il limite */
      if (t >= 40.6) {
        const cu = p(t, 41.4, 45.4, E.io), c3 = p(t, 40.6, 41.4);
        if (cu > 0.004) {
          let d = '';
          for (let i = 0; i <= 100; i++) { const n = i / 10; d += (i ? 'L' : 'M') + f(PXN(n)) + ' ' + f(PYV(xn(n))); }
          o += path(d, { stroke: SC[0], sw: 3.6, lc: 'round', lj: 'round', op: c3, ...draw(cu) });
        }
        const g1 = p(t, 41.6, 42.4), g2 = p(t, 45.8, 46.6), g3 = p(t, 48.4, 49.2);
        o += on(g1, g({ op: g1 }, tx(322, 124, '*p*_{11}^(*^n*^) =', { size: 24, ta: 'end' }) + fr(364, 122, '*b*', '*a* + *b*', { size: 20, nf: SC[1] }) + tx(410, 130, '+', { size: 22 }) + fr(456, 122, '*a*', '*a* + *b*', { size: 20, nf: SC[0] }) + txc(498, 130, [['(1 − ', C.ink], ['*a*', SC[0]], [' − ', C.ink], ['*b*', SC[1]], [')*^n*', C.ink]], { size: 22, ta: 'start' })));
        const nt = p(t, 44.2, 45);
        o += on(nt, txc(446, 164, [['con ', C.soft], ['*a*', SC[0]], [' = 0,2 e ', C.soft], ['*b*', SC[1]], [' = 0,4', C.soft]], { size: 20, op: nt }));
        o += on(g2, g({ op: g2 }, tx(318, 208, '=', { size: 26 }) + fr(352, 204, '2', '3', { size: 24 }) + tx(388, 208, '+', { size: 26 }) + fr(424, 204, '1', '3', { size: 24 }) + tx(448, 208, '· 0,4*^n*', { size: 28, ta: 'start' })));
        const r3 = p(t, 48.8, 49.6) * (1 - p(t, 58.8, 59.4));
        o += on(r3, circ(PXN(3), PYV(xn(3)), 11, { stroke: C.hi, sw: 3.4, op: r3 }));
        o += on(g3, tx(280, 244, '*n* = 3: 0,6667 + 0,0213 = 0,688', { size: 22, ta: 'start', op: g3 }));
        const lm = p(t, 53.4, 54.2);
        o += on(lm, tx(560, 284, 'per *n* → ∞ tende a 2/3', { size: 20, fill: SC[0], ta: 'end', op: lm }));
        const pl = p(t, 55.4, 56.2);
        o += on(pl, pills(340, [{ s: '0 < *a* + *b* < 2: (1 − *a* − *b*)*^n* → 0 e la probabilità si stabilizza', op: pl }]));
      }
      return o;
    },
  });

  /* ======================================================================
     5.11 · La legge di X_n: μ^(n) = μ P^n, un passo alla volta (barre che si dividono e si spostano)
     ====================================================================== */
  const LW = [[0.8, 0.2], [0.4, 0.6]]; // il meteo
  const LB = [[0.7, 0.3, 0, 0], [0.5, 0.2, 0.3, 0], [0, 0.5, 0.2, 0.3], [0, 0, 0.5, 0.5]]; // la sala d'attesa del barbiere (3 sedie)
  const mulv = (mu, P) => P[0].map((_, j) => mu.reduce((a, m, i) => a + m * P[i][j], 0)); // il vettore riga μ per la matrice P
  const CFW = { cx: [230, 410], base: 258, H: 170, bw: 92, P: LW, cols: SC };
  const CFB = { cx: [150, 270, 390, 510], base: 260, H: 150, bw: 72, P: LB, cols: [C.soft, C.A, C.B, C.C] };
  /* barre di una distribuzione, una per stato (u = crescita) */
  const lbars = (cf, mu, op, u = 1) => g({ op }, mu.map((m, j) => (m * u > 0.003 ? rect(cf.cx[j] - cf.bw / 2, cf.base - m * u * cf.H, cf.bw, m * u * cf.H, { fill: cf.cols[j], fo: 0.88 }) : '')).join(''));
  /* un passo μ → μP: ogni barra si divide in pezzi (uno per destinazione) che vanno nelle barre d'arrivo; op = opacità dei pezzi */
  function lflow(t, t0, D, cf, mu, op) {
    const { cx, base, H, bw, P } = cf, n = mu.length, nu = mulv(mu, P), u = seg(t, t0, t0 + D), sp = E.io(seg(u, 0, 0.18)), mv = E.io(seg(u, 0.26, 0.76));
    const so = Array.from({ length: n }, () => Array(n).fill(0)), eo = Array.from({ length: n }, () => Array(n).fill(0));
    for (let i = 0; i < n; i++) { let a = 0; for (let j = 0; j < n; j++) { so[i][j] = a; a += mu[i] * P[i][j]; } }
    for (let j = 0; j < n; j++) { let a = 0; for (let i = 0; i < n; i++) { eo[i][j] = a; a += mu[i] * P[i][j]; } }
    let s = '';
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const m = mu[i] * P[i][j];
      if (m < 1e-9) continue;
      const b = lerp(so[i][j], eo[i][j], mv), x = lerp(cx[i], cx[j], mv), h = m * H;
      s += rect(x - bw / 2, base - b * H - h, bw, h, { fill: cf.cols[i], fo: 0.88, stroke: C.paper, sw: 1.8 * sp, so: sp });
    }
    const vb = 1 - seg(u, 0.14, 0.3), va = seg(u, 0.8, 0.95);
    for (let j = 0; j < n; j++) s += (vb > 0.004 ? tx(cx[j], base - mu[j] * H - 10, q3(mu[j]), { size: 22, op: vb }) : '') + (va > 0.004 ? tx(cx[j], base - nu[j] * H - 10, q3(nu[j]), { size: 22, op: va }) : '');
    return g({ op }, s);
  }
  /* la sequenza di passi: steps = [{ t0, D, m: [inizio, fine della fusione dei colori] }] */
  function lseq(t, cf, mu0, steps, ap) {
    const mus = [mu0];
    steps.forEach((st) => mus.push(mulv(mus[mus.length - 1], cf.P)));
    let k = -1;
    steps.forEach((st, i) => { if (t >= st.t0) k = i; });
    if (k < 0) return lbars(cf, mu0, 1, ap) + (ap > 0.9 ? mu0.map((m, j) => tx(cf.cx[j], cf.base - m * cf.H - 10, q3(m), { size: 22 })).join('') : '');
    const st = steps[k], mg = st.m ? p(t, st.m[0], st.m[1]) : 0;
    return lflow(t, st.t0, st.D, cf, mus[k], 1 - mg) + (mg > 0 ? lbars(cf, mus[k + 1], mg) : '');
  }
  const vtxt = (x, y, a, size = 24) => tx(x, y, a, { size });

  PV.add('legaleggen', {
    sec: '5.11',
    short: 'La legge dopo n passi',
    title: 'La legge dopo n passi: la distribuzione iniziale per la matrice, un passo alla volta',
    alt: 'Animazione: dalla distribuzione iniziale μ la legge di X_n è il vettore riga μ P^n, e si calcola un passo alla volta, μ^(n+1) = μ^(n) P. Nel meteo con μ = (1/2, 1/2) le due barre si dividono secondo le righe di P e danno (0,6; 0,4) e poi (0,64; 0,36). Nella sala d’attesa del barbiere, partendo da 2 clienti, la barra unica si divide in tre e poi in otto pezzi e dà la legge (0,25; 0,20; 0,34; 0,21) del numero di clienti fra due intervalli; il numero medio è 1,51.',
    dur: 58.5,
    poster: 41,
    chap: [[0, 'La legge, un passo alla volta'], [22, 'La sala d’attesa del barbiere']],
    caps: [
      [0, 'Parto da oggi: sole o pioggia con probabilità 1/2.'],
      [3.4, 'Ogni barra si divide secondo la sua riga di *P*: di sole 0,5 × 0,8 + 0,5 × 0,4 = 0,6, di pioggia 0,5 × 0,2 + 0,5 × 0,6 = 0,4.'],
      [11, 'Un altro passo: *μ*^{(2)} = *μ*^{(1)} *P* = (0,64; 0,36). Ogni passo è una moltiplicazione vettore per matrice.'],
      [18, 'In breve: *μ*^{(n)} = *μ* *P*^n, con *P*^n o un passo alla volta.'],
      [22, 'Nella sala d’attesa ci sono 2 clienti: *μ* = (0; 0; 1; 0). Dopo un intervallo la barra si divide secondo la riga 2 di *P*.'],
      [29.6, 'Secondo passo: ogni barra si divide secondo la sua riga. Lo stato 2 si ottiene da 1 con 0,5 × 0,3, da 2 con 0,2 × 0,2 e da 3 con 0,3 × 0,5.'],
      [38.8, 'La legge è (0,25; 0,20; 0,34; 0,21): somma 1. Con probabilità 0,34 ci sono ancora 2 clienti.'],
      [44.6, 'Il valore atteso segue dalla legge: *E*[*g*(*X*_n)] = Σ *g*(*j*) *P*(*X*_n = *j*). Con *g*(*j*) = *j* fa 1,51 clienti.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 21.4, 'La legge di *X**_n*', 'dalla distribuzione iniziale *μ*, un passo alla volta') + heading(t, 22.2, 58.6, 'La sala d’attesa del barbiere', 'quanti clienti in attesa fra due intervalli?');

      /* capitolo 1: il meteo con μ = (1/2, 1/2) */
      const c1 = p(t, 0.4, 1.2) * (1 - p(t, 21.2, 21.9));
      if (c1 > 0.004) {
        const cf = CFW, ap = p(t, 0.8, 2.2, E.out);
        o += g({ op: c1 }, ln(cf.cx[0] - 80, cf.base, cf.cx[1] + 80, cf.base, { stroke: C.soft, sw: 1.8 }) + [0, 1].map((j) => tx(cf.cx[j], cf.base + 26, NM[j], { size: 20, fill: SC[j] })).join(''));
        o += g({ op: c1 }, lseq(t, cf, [0.5, 0.5], [{ t0: 3.4, D: 4.4, m: [8, 9] }, { t0: 9.8, D: 4.4 }], ap));
        const e1 = p(t, 8.2, 9), e2 = p(t, 14.4, 15.2);
        o += on(e1, vtxt(320, 314, '*μ*^{(1)} = *μ* *P* = (0,6; 0,4)').replace('<text', '<text opacity="' + f(e1 * c1) + '"'));
        o += on(e2, vtxt(320, 346, '*μ*^{(2)} = *μ*^{(1)} *P* = (0,64; 0,36)').replace('<text', '<text opacity="' + f(e2 * c1) + '"'));
        const e3 = vis(t, 18, 21.2, 0.5, 0.4) * c1;
        o += on(e3, pills(112, [{ s: '*μ*^{(n)} = *μ* *P*^n', op: e3 }]));
      }

      /* capitolo 2: la sala d'attesa, 4 stati */
      const c2 = p(t, 22.2, 23);
      if (c2 > 0.004) {
        const cf = CFB, ap = p(t, 22.8, 24, E.out);
        o += g({ op: c2 }, ln(cf.cx[0] - 70, cf.base, cf.cx[3] + 70, cf.base, { stroke: C.soft, sw: 1.8 }) + [0, 1, 2, 3].map((j) => tx(cf.cx[j], cf.base + 26, j, { size: 22, fill: C.soft })).join('') + lb(cf.cx[3] + 70, cf.base + 26, 'clienti', { ta: 'end' }));
        o += g({ op: c2 }, lseq(t, cf, [0, 0, 1, 0], [{ t0: 24.4, D: 5, m: [30.2, 31] }, { t0: 31.6, D: 7 }], ap));
        const e1 = p(t, 29.8, 30.6), e2 = p(t, 38.6, 39.4) * (1 - p(t, 44, 44.8));
        o += on(e1 * (1 - p(t, 44, 44.8)), vtxt(320, 314, '*μ*^{(1)} = (0; 0,5; 0,2; 0,3)').replace('<text', '<text opacity="' + f(e1 * c2 * (1 - p(t, 44, 44.8))) + '"'));
        o += on(e2, vtxt(320, 346, '*μ*^{(2)} = (0,25; 0,20; 0,34; 0,21)').replace('<text', '<text opacity="' + f(e2 * c2) + '"'));
        /* il numero medio di clienti: baricentro della legge */
        const mx = 150 + 120 * 1.51, md = p(t, 45, 46.2, E.back);
        if (md > 0.004) {
          o += path(`M${f(mx)} ${cf.base + 3}l-10 17h20z`, { fill: C.hi, fo: 0.95, stroke: C.ink, sw: 1.6, op: md });
          o += tx(mx, cf.base + 46, '1,51', { size: 22, op: md });
          const ml = p(t, 47.4, 48.4);
          o += on(ml, tx(320, 346, '0 × 0,25 + 1 × 0,20 + 2 × 0,34 + 3 × 0,21 = 1,51', { size: 24, op: ml * c2 }));
        }
      }
      return o;
    },
  });
})();
