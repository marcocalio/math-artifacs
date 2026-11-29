/* =========================================================================
   pv-parte6b.js — video della Parte 6 (Statistica di base), sezioni 6.14-6.23:
   6.14-6.15 la verosimiglianza e la ricetta della massima verosimiglianza (lampadine),
   6.17 l'uniforme su [0, θ] (il massimo dei dati e la sua correzione),
   6.18 tre stimatori per l'uniforme (confronto con l'EQM),
   6.20-6.21 dalla stima all'intervallo di confidenza, il pivot e l'intervallo per la media con σ noto,
   6.22 che cosa vuol dire «livello 95%» (venti intervalli),
   6.23 l'intervallo t.
   Si appoggia a pv.js: ogni video è un PV.add(id, {...}).
   Tutti i tempi sono in secondi; le coordinate sono nel riquadro 640 × 360.
   ========================================================================= */
(function () {
  'use strict';
  const { f, lerp, seg, E, p, rnd, C, SANS, T, rect, circ, ln, path, g, draw, tx, txc, check, cross, vis, on, bump, heading, subline, lb, fr, pills, clamp, arc } = PV.h;
  const OK = 'var(--verde)', NO = 'var(--rosso)';
  const PH = 'p̂'; // p con il cappello

  /* numeri con la virgola decimale e il segno meno tipografico */
  const fm = (x, d = 2) => x.toFixed(d).replace('.', ',').replace('-', '−');
  /* calcolo pigro: i dati delle simulazioni si costruiscono al primo fotogramma */
  const once = (fn) => { let v; return () => v || (v = fn()); };
  /* testo con un alone del colore del foglio, leggibile sopra le curve */
  const halo = { stroke: C.paper, sw: 4, lj: 'round', paint_order: 'stroke' };
  /* interpolazione lineare fra punti chiave [t, v] */
  const keyv = (t, K) => {
    if (t <= K[0][0]) return K[0][1];
    for (let i = 1; i < K.length; i++) if (t <= K[i][0]) return lerp(K[i - 1][1], K[i][1], (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0]));
    return K[K.length - 1][1];
  };
  /* freccia da (x1,y1) a (x2,y2) che si disegna (u da 0 a 1); la punta compare a fine corsa */
  function arrow(x1, y1, x2, y2, u, col, op = 1, sw = 2.2) {
    const a = Math.atan2(y2 - y1, x2 - x1), h = 8;
    let o = path(`M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`, { stroke: col, sw, op, lc: 'round', ...draw(u) });
    if (u > 0.92) o += path(`M${f(x2)} ${f(y2)}L${f(x2 - h * Math.cos(a - 0.45))} ${f(y2 - h * Math.sin(a - 0.45))}M${f(x2)} ${f(y2)}L${f(x2 - h * Math.cos(a + 0.45))} ${f(y2 - h * Math.sin(a + 0.45))}`, { stroke: col, sw, lc: 'round', op });
    return o;
  }
  /* coefficiente binomiale (in logaritmo) e probabilità binomiale P(X = k) per X ~ Bin(n, q) */
  const lnC = (n, k) => { let s = 0; for (let i = 1; i <= k; i++) s += Math.log((n - k + i) / i); return s; };
  const binom = (n, k, q) => Math.exp(lnC(n, k) + k * Math.log(q) + (n - k) * Math.log(1 - q));
  /* normale standard: densità e funzione di ripartizione (Abramowitz-Stegun) */
  const SQ2PI = Math.sqrt(2 * Math.PI);
  const npdf = (x, m = 0, s = 1) => Math.exp(-((x - m) ** 2) / (2 * s * s)) / (s * SQ2PI);

  /* ======================================================================
     6.14-6.15 · La verosimiglianza: 7 lampadine difettose su 200
     La curva L(p) = P(7 difettose | p) è la binomiale vista come funzione di p;
     ℓ(p) = ln L(p) a meno di una costante; ℓ′(p) = k/p − (n − k)/(1 − p).
     ====================================================================== */
  const VN = 200, VK = 7, VPS = [0.01, 0.02, 0.035, 0.05, 0.07], VPHAT = VK / VN;
  const vL = (q) => binom(VN, VK, q);
  const VLM = vL(VPHAT); // 0,1517: il massimo di L
  const VLLM = VK * Math.log(VPHAT) + (VN - VK) * Math.log(1 - VPHAT);
  const vLL = (q) => VK * Math.log(q) + (VN - VK) * Math.log(1 - q) - VLLM; // ℓ(q) − ℓ(p̂) ≤ 0
  const vDL = (q) => VK / q - (VN - VK) / (1 - q); // ℓ′(q)
  const VPMF = VPS.map((q) => Array.from({ length: 21 }, (_, k) => binom(VN, k, q)));
  const VBAD = [17, 43, 66, 98, 121, 157, 188]; // le lampadine difettose nella griglia 20 × 10
  const VM0 = [6.7, 14.1, 18.1, 22.6, 26.6]; // inizio del passaggio da un valore di p al successivo
  const VLB = [9.8, 15.6, 19.6, 24.1, 28.1]; // compare la probabilità di 7 difettose
  const VF0 = [11.0, 16.6, 20.8, 25.1, 29.1]; // parte il pallino verso il grafico di L(p)
  const VFD = [0.9, 0.8, 0.8, 0.8, 0.8];
  /* pannello sinistro: barre di k = 0..20 (il valore osservato è k = 7); pannello destro: L(p) */
  const VLC = 163, VLX = (k) => 57.3 + 10.6 * k, VLB0 = 282, VLS = 450; // x del centro, quota della base, pixel per unità di probabilità
  const VRX = (q) => 306 + 3850 * q, VRB = 282, VRS = 937.5; // pannello piccolo
  const VBX = (q) => 62 + 6725 * q, VBB = 288, VBS = 180 / VLM; // pannello grande
  const VQS = []; for (let i = 0; i <= 90; i++) VQS.push(0.0045 + (0.08 - 0.0045) * i / 90);
  const vX = (q, ub) => lerp(VRX(q), VBX(q), ub);
  const vY = (q, ub, ul) => lerp(lerp(VRB - VRS * vL(q), VBB - VBS * vL(q), ub), VBB - 180 * ((vLL(q) + 6.5) / 6.5), ul); // quota della curva: L, poi ℓ
  const vSw = (t) => keyv(t, [[49, 0.01], [51.6, 0.033], [52.4, 0.0345], [53.8, 0.0345], [54.5, 0.038], [56.2, 0.075], [56.6, 0.075], [58.4, 0.0345], [61, 0.0345]]); // il punto che scorre sulla curva ℓ

  PV.add('verosimiglianza', {
    sec: '6.14–6.15',
    short: 'La verosimiglianza',
    title: 'La verosimiglianza e la massima verosimiglianza: il lotto di lampadine',
    alt: 'Animazione: in un lotto di 200 lampadine 7 sono difettose. Per cinque valori di p (0,01; 0,02; 0,035; 0,05; 0,07) si calcola la probabilità di osservare proprio 7 difettose (0,0033; 0,0592; 0,1517; 0,0896; 0,0155) e la si riporta in un grafico: i dati sono fissi, varia p, e la curva L(p) ha il massimo in 7/200 = 0,035; l’area sotto la curva non fa 1, quindi L non è una legge di probabilità su p. Poi la ricetta: si passa al logaritmo ℓ(p) e si guarda la pendenza, che passa da positiva a negativa e si annulla nel massimo, dove k/p − (n − k)/(1 − p) = 0 dà p = k/n.',
    dur: 61,
    poster: 36,
    chap: [[0, 'Il lotto e la domanda'], [6.5, 'La verosimiglianza L(p)'], [42.5, 'La ricetta: la pendenza di ℓ(p)']],
    caps: [
      [0, 'Un lotto di 200 lampadine: 7 non si accendono. Quanto vale la probabilità *p* di difetto? Non la conosco.'],
      [6.5, 'Provo un valore di *p* alla volta. Con *p* = 0,01 me ne aspetto 2: vederne 7 è rarissimo, probabilità 0,0033.'],
      [14, 'Con *p* = 0,02 me ne aspetto 4: vederne 7 è più plausibile, 0,0592.'],
      [18, 'Con *p* = 0,035 me ne aspetto proprio 7: la probabilità è la più alta, 0,1517.'],
      [22.5, 'Con *p* = 0,05 ne aspetto 10: la probabilità scende, 0,0896.'],
      [26.5, 'Con *p* = 0,07 ne aspetto 14: scende ancora, 0,0155.'],
      [30.5, 'Unendo tutti i valori di *p* esce la curva *L*(*p*), la verosimiglianza: i dati sono fissi, varia *p*. Il massimo è in 7/200 = 0,035.'],
      [38.2, '*L* non è una legge di probabilità su *p*: l’area sotto la curva non fa 1.'],
      [42.5, 'Per cercare il massimo passo al logaritmo, che non lo sposta: ℓ(*p*) = ln *L*(*p*) = *k* ln *p* + (*n* − *k*) ln(1 − *p*).'],
      [49, 'Guardo la pendenza di ℓ: a sinistra sale e la derivata è positiva, nel massimo è zero, a destra scende ed è negativa.'],
      [56.5, 'Da *k*/*p* − (*n* − *k*)/(1 − *p*) = 0 si ricava *p̂* = *k*/*n*, qui 7/200 = 0,035.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 6.2, 'Un lotto di 200 lampadine', '7 non si accendono: quanto vale la probabilità *p* di difetto?') + heading(t, 6.8, 42.2, 'I dati sono fissi, *p* varia', 'quanto era probabile osservare proprio 7 difettose?') + heading(t, 42.8, 61.4, 'La massima verosimiglianza', 'il massimo di ℓ(*p*) si trova dove la pendenza è zero');

      /* ---- capitolo 1: la griglia delle 200 lampadine ---- */
      const b0 = 1 - p(t, 6, 6.8);
      if (b0 > 0.004) {
        let a = '';
        let off = 0;
        for (let j = 0; j < 7; j++) if (t >= 2.6 + 0.35 * j) off++;
        for (let r = 0; r < 10; r++) {
          const u = p(t, 0.5 + 0.1 * r, 1.1 + 0.1 * r, E.back);
          if (u <= 0.01) continue;
          for (let c = 0; c < 20; c++) {
            const idx = r * 20 + c, j = VBAD.indexOf(idx), x = 196.5 + 13 * c, y = 112 + 13 * r;
            if (j >= 0 && t >= 2.6 + 0.35 * j) {
              const k = p(t, 2.6 + 0.35 * j, 3.1 + 0.35 * j, E.back);
              a += circ(x, y, 5.6 * k, { fill: C.B }) + circ(x, y, 5 + 8 * (1 - k) * k * 2, { stroke: C.B, sw: 2, so: 1 - k });
            } else a += circ(x, y, 4.7 * u, { fill: C.A, fo: 0.55 });
          }
        }
        a += tx(320, 272, off + (off === 1 ? ' difettosa' : ' difettose') + ' su 200', { size: 28, op: p(t, 2.4, 3) });
        const q = p(t, 5.2, 5.9);
        a += on(q, tx(320, 306, '*p* = probabilità che una lampadina sia difettosa: ignota', { size: 21, fill: C.soft, op: q }));
        o += g({ op: b0 }, a);
      }

      /* ---- capitolo 2 e 3: i due pannelli, il grafico di L(p) e di ℓ(p) ---- */
      const rp = p(t, 6.8, 7.6); // i pannelli entrano
      const pan = rp * (1 - p(t, 41.6, 42.4)); // il pannello sinistro
      const ub = p(t, 42.2, 43.8, E.io), ul = p(t, 44.4, 47, E.io); // grande, poi ℓ al posto di L
      if (rp > 0.004) {
        /* pannello sinistro: la legge del numero di difettose per il p in prova */
        if (pan > 0.004) {
          let a = ln(54, VLB0, 274, VLB0, { stroke: C.soft, sw: 1.6 });
          for (const k of [0, 5, 10, 15, 20]) a += lb(VLX(k), VLB0 + 22, k);
          const hk = p(t, 8.2, 8.9);
          a += on(hk, rect(VLX(7) - 5.3, VLB0 - 112, 10.6, 112, { fill: C.hi, fo: 0.22 * hk }) + tx(VLX(7), VLB0 + 22, '7', { ff: SANS, size: 17, fill: C.ink, op: hk, fw: 700 }));
          /* altezza delle barre: passa dal valore di p precedente al successivo */
          let ci = 0;
          VM0.forEach((s, i) => { if (t >= s) ci = i; });
          const m = p(t, VM0[ci], VM0[ci] + (ci ? 0.9 : 1.2), E.io), cur = VPMF[ci], prv = ci ? VPMF[ci - 1] : cur.map(() => 0);
          const hs = cur.map((v, k) => lerp(prv[k], v, m));
          hs.forEach((h, k) => {
            const hh = VLS * h;
            if (hh > 0.3) a += rect(VLX(k) - 4.2, VLB0 - hh, 8.4, hh, { rx: 1.5, fill: k === 7 ? C.hi : C.A, fo: k === 7 ? 0.95 : 0.7 });
          });
          /* il valore di p in prova e la probabilità di 7 difettose */
          VPS.forEach((q, i) => {
            const nxt = i < 4 ? VM0[i + 1] : 1e9, lab = p(t, VM0[i] + 0.2, VM0[i] + 0.6) * (1 - p(t, nxt - 0.3, nxt - 0.05));
            a += on(lab, tx(VLC, 114, 'se *p* = ' + fm(q, q === 0.035 ? 3 : 2), { size: 25, op: lab }) + tx(VLC, 138, 'in media ' + Math.round(VN * q) + ' difettose su 200', { ff: SANS, size: 17, fill: C.soft, op: lab }));
            const vl = p(t, VLB[i], VLB[i] + 0.5) * (1 - p(t, nxt - 0.3, nxt - 0.05));
            if (vl > 0.004) a += tx(VLX(7), 164, fm(VPMF[i][7], 4), { size: 21, fill: C.ink, op: vl, ...halo });
          });
          o += g({ op: pan }, a);
        }
        /* pannello destro: assi, etichette, curva */
        let b = '';
        const X0 = vX(0, ub), X1 = vX(0.08, ub), YB = lerp(VRB, VBB, ub);
        b += ln(X0, YB, X1 + 6, YB, { stroke: C.soft, sw: 1.6 }) + ln(X0, YB, X0, lerp(120, 100, ub), { stroke: C.soft, sw: 1.6 });
        b += lb(X0, YB + 22, '0') + tx(X1 + 10, YB + 22, '*p*', { size: 20, ta: 'start' });
        const fc = 1 - p(t, 42.2, 42.7); // le etichette del capitolo 2 escono
        VPS.forEach((q, i) => {
          const l = p(t, VF0[i] + VFD[i], VF0[i] + VFD[i] + 0.5) * fc;
          if (l > 0.004) b += ln(vX(q, ub), YB, vX(q, ub), YB + 5, { stroke: C.soft, sw: 1.4, op: l }) + lb(vX(q, ub), YB + 22, fm(q, q === 0.035 ? 3 : 2), { op: l });
        });
        const tb = p(t, 43.2, 43.8);
        for (const q of [0.02, 0.04, 0.06]) b += on(tb, ln(vX(q, ub), YB, vX(q, ub), YB + 5, { stroke: C.soft, sw: 1.4, op: tb }) + lb(vX(q, ub), YB + 22, fm(q, 2), { op: tb }));
        b += on(tb, tx(vX(VPHAT, ub), YB + 22, '*' + PH + '*', { size: 20, op: tb }));
        b += tx(X0 + 4, lerp(112, 106, ub), '*L*(*p*)', { size: 22, ta: 'start', fill: C.A, op: 1 - ul }) + tx(X0 + 4, lerp(112, 106, ub), 'ℓ(*p*)', { size: 22, ta: 'start', fill: C.A, op: ul });
        o += g({ op: rp }, b);
        /* la curva (si disegna dopo l'ultimo pallino) */
        const cu = p(t, 30.6, 33.6, E.io);
        let d = '';
        VQS.forEach((q, i) => (d += (i ? 'L' : 'M') + f(vX(q, ub)) + ' ' + f(vY(q, ub, ul))));
        const ar = p(t, 38.4, 39.4) * (1 - p(t, 42.2, 42.8)); // l'area sotto L: non fa 1
        let cur = on(ar, path(d + `L${f(vX(0.08, ub))} ${f(YB)}L${f(vX(VQS[0], ub))} ${f(YB)}Z`, { fill: C.A, fo: 0.16 * ar, stroke: 'none' }));
        cur += path(d, { stroke: C.A, sw: 3.4, lj: 'round', lc: 'round', ...draw(cu) });
        let lab = on(ar, tx(vX(0.0385, ub), VRB - 32, 'area ≠ 1', { size: 23, fill: C.ink, op: ar, ...halo }));
        /* i pallini già atterrati */
        const dd = 1 - p(t, 44.2, 45); // i pallini escono quando si passa al logaritmo
        VPS.forEach((q, i) => {
          const ul0 = p(t, VF0[i] + VFD[i], VF0[i] + VFD[i] + 0.2), u = ul0 * dd, pk = i === 2 ? p(t, 33.6, 34.4) : 0;
          if (u <= 0.004) return;
          const x = vX(q, ub), y = vY(q, ub, ul);
          cur += circ(x, y, 5.6 * ul0, { fill: i === 2 && pk > 0.5 ? C.hi : C.A, stroke: C.paper, sw: 1.8, op: dd });
          const lv = u * fc;
          if (lv > 0.004) lab += tx(i === 2 || i === 4 ? x : x + (i < 2 ? -8 : 10), y - (i === 2 || i === 4 ? 15 : 9), fm(vL(q), 4), { size: 17, ta: i === 2 || i === 4 ? 'middle' : i < 2 ? 'end' : 'start', fill: C.ink, op: lv, ...halo });
        });
        /* il pallino in volo */
        VPS.forEach((q, i) => {
          const u = p(t, VF0[i], VF0[i] + VFD[i], E.io);
          if (u > 0 && u < 1) {
            const [x, y] = arc(VLX(7), VLB0 - VLS * VPMF[i][7], VRX(q), VRB - VRS * vL(q), u, 46);
            cur += circ(x, y, 6, { fill: C.hi, stroke: C.ink, sw: 1.6 });
          }
        });
        /* il massimo: p̂ = 7/200 */
        const mx = p(t, 33.6, 34.6);
        if (mx > 0.004) {
          const x = vX(VPHAT, ub), yt = vY(VPHAT, ub, ul);
          cur += ln(x, yt, x, YB, { stroke: C.hi, sw: 2, da: '5 4', op: mx * lerp(1, 0.75, ub) });
          lab += on(mx * (1 - p(t, 42.2, 42.7)), tx(x, YB + 46, '*' + PH + '* = 7/200 = 0,035', { size: 21, fill: C.ink, op: mx * (1 - p(t, 42.2, 42.7)) }));
        }
        o += `<clipPath id="cp-verosimiglianza-1">${rect(40, 92, 590, 196)}</clipPath>` + g({ 'clip-path': 'url(#cp-verosimiglianza-1)', op: rp }, cur) + g({ op: rp }, lab);

        /* capitolo 3: il punto che scorre sulla curva e la sua tangente */
        const sw = p(t, 48.6, 49.2);
        if (sw > 0.004) {
          const q = vSw(t), x = vX(q, 1), y = vY(q, 1, 1), s = -(180 / 6.5) * vDL(q) / 6725, flat = Math.abs(s) < 0.04;
          const col = flat ? C.hi : s < 0 ? C.A : C.B, nm = Math.hypot(1, s), L = 44;
          let w = ln(x - L / nm, y - (L * s) / nm, x + L / nm, y + (L * s) / nm, { stroke: col, sw: 3.2, lc: 'round' }) + circ(x, y, 6.5, { fill: C.hi, stroke: C.ink, sw: 1.8 });
          w += tx(clamp(x + 62 * clamp(-s * 4, -1, 1), 125, 515), y + 36 + 14 * Math.min(1, Math.abs(s)), flat ? 'ℓ′ = 0: massimo' : s < 0 ? 'ℓ′ > 0: sale' : 'ℓ′ < 0: scende', { size: 21, fill: C.ink, ...halo });
          o += g({ op: sw }, w);
        }
        o += tx(580, 130, '*k* = 7, *n* = 200', { ff: SANS, size: 17, fill: C.soft, ta: 'end', op: ub });
      }

      /* le formule della ricetta (capitolo 3) */
      const fs = [
        [43.2, 49, 'ℓ(*p*) = ln *L*(*p*) = *k* ln *p* + (*n* − *k*) ln(1 − *p*)'],
        [49, 56.4, 'ℓ′(*p*) = *k*/*p* − (*n* − *k*)/(1 − *p*)'],
        [56.6, 61.4, 'ℓ′(*p*) = 0   ⟹   *' + PH + '* = *k*/*n* = 7/200 = 0,035'],
      ];
      fs.forEach(([a0, b0_, s]) => {
        const q = vis(t, a0, b0_, 0.4, 0.3);
        o += on(q, tx(320, 340, s, { size: 24, op: q }));
      });
      return o;
    },
  });

  /* ======================================================================
     6.17 · L'uniforme su [0, θ]: la verosimiglianza salta nel massimo dei dati
     Scena A: cinque ritardi (barre), il muro θ che avanza e la curva L(θ)/L(91) = (91/θ)^5 per θ ≥ 91.
     Scene B-C: 300 campioni simulati di 5 ritardi uniformi su [0, 100]; la media di X_{max} (83,3) e quella
     del corretto 6/5 · X_{max} (100,0) vengono da questo seme: se si cambia UD_SEED vanno riletti.
     ====================================================================== */
  const UD = [12, 37, 8, 91, 15], UXM = 91, UN = 5, UTH = 100, UD_SEED = 40 * 100003;
  const UX = (m) => 60 + 3.8 * m; // minuti → x (scena A e finale)
  const UROW = (i) => 112 + 15 * i; // quota di ogni barra
  const UYB = 298, UYL = (v) => UYB - 94 * v; // base e quota di L/L(91)
  const uL = (th) => (th < UXM ? 0 : Math.pow(UXM / th, UN));
  const uTh = (t) => keyv(t, [[7.2, 20], [11.6, 65.2], [15.8, 65.2], [18.8, 91], [21.6, 91], [27.6, 140], [40, 140]]); // posizione del muro
  const UX2 = (m) => 60 + 4.5 * m; // minuti → x (scene B e C)
  const uData = once(() => {
    const S = 300, mx = [], xs = [];
    for (let j = 0; j < S; j++) {
      const a = [];
      let m = 0;
      for (let k = 0; k < UN; k++) {
        const v = UTH * rnd(UD_SEED + j * UN + k);
        a.push(v);
        if (v > m) m = v;
      }
      xs.push(a);
      mx.push(m);
    }
    return { S, mx, xs };
  });
  /* istogramma (classi da 5) dei primi m massimi; mult = 1 per X_{max}, 1,2 per il corretto */
  function uHist(D, m, mult) {
    const c = new Array(24).fill(0);
    let sum = 0;
    for (let j = 0; j < m; j++) {
      const v = D.mx[j];
      c[Math.min(23, Math.floor(v / 5))]++;
      sum += v * mult;
    }
    return { c, mean: m ? sum / m : 0 };
  }
  const uMk = (t) => keyv(t, [[34.4, 0], [36, 1], [37.2, 2], [38.2, 3], [39, 4], [43.6, 300], [60, 300]]); // quanti campioni sono già caduti

  PV.add('uniformemax', {
    sec: '6.17',
    short: 'Quando la derivata non serve',
    title: 'L’uniforme su [0, θ]: la verosimiglianza salta nel massimo dei dati, e il massimo si corregge',
    alt: 'Animazione: cinque ritardi del treno (12, 37, 8, 91, 15 minuti) sono barre; un muro che rappresenta θ avanza da sinistra a destra: finché una barra esce dal muro la verosimiglianza L(θ) vale 0 (anche per 65,2, la stima dei momenti), appena θ raggiunge 91 salta al massimo e poi scende come θ alla meno 5. Il massimo è nel salto, dove L non è derivabile: θ stimato = 91, il massimo dei dati. Una simulazione con θ = 100 (300 campioni di 5 ritardi) mostra che il massimo sta sotto θ, in media a 83,3: distorsione −θ/(n+1); riscalato di 6/5 ha media 100. Sui dati: 65,2 impossibile, MLE 91, corretto 109,2 minuti.',
    dur: 60,
    poster: 24,
    chap: [[0, 'Il salto della verosimiglianza'], [33.3, 'Il massimo è distorto'], [46, 'La correzione'], [54, 'Sui dati del treno']],
    caps: [
      [0, 'Cinque ritardi del treno regionale: 12, 37, 8, 91, 15 minuti. Li modello come uniformi fra 0 e un massimo *θ* ignoto.'],
      [6.8, 'Sposto *θ*, come un muro: una barra che lo supera ha densità 0, quindi *L* = 0.'],
      [11.8, 'Il metodo dei momenti sceglieva 65,2: ma 91 resta fuori, una stima impossibile.'],
      [16.3, 'Appena *θ* raggiunge 91 tutti i dati sono dentro: *L* salta da 0 al suo massimo.'],
      [21.5, 'Poi *L* = *θ*^{−5} scende: il massimo è nel salto, *X*_{max} = 91 minuti.'],
      [27, 'La derivata non c’entra: a sinistra *L* è costante, a destra decresce, e nel massimo non è derivabile.'],
      [33.3, 'Faccio finta di conoscere *θ* = 100 e simulo 300 campioni di 5 ritardi: di ognuno tengo il massimo.'],
      [39.3, 'Sta sempre sotto *θ*: in media vale 83,3, cioè 5/6 di *θ*. La distorsione è −*θ*/(*n* + 1) = −16,7.'],
      [46, 'Per correggere riscalo: ((*n* + 1)/*n*) *X*_{max} = 6/5 *X*_{max}. Le stesse simulazioni, allargate di 6/5, hanno media 100.'],
      [54, 'Sui dati: 65,2 era impossibile, l’MLE è 91, il corretto (6/5) × 91 = 109,2 minuti.'],
    ],
    frame(t) {
      const D = uData();
      let o = heading(t, 0.2, 32.8, 'Dove sta il massimo di *L*(*θ*)?', 'ritardi del treno regionale: 12, 37, 8, 91, 15 minuti') + heading(t, 33.4, 45.4, 'Il massimo è distorto', 'per gioco *θ* = 100: 300 campioni di 5 ritardi') + heading(t, 46, 53.6, 'Lo correggo con (*n* + 1)/*n*', 'le stesse 300 simulazioni, allargate di 6/5') + heading(t, 54.2, 60.4, 'Sui dati del treno', 'tre valori per *θ*');

      /* ---- scena A: le barre, il muro e la curva L(θ) ---- */
      const sA = 1 - p(t, 32.6, 33.3);
      if (sA > 0.004) {
        let a = '';
        const th = uTh(t), wop = p(t, 6.8, 7.6) * (1 - p(t, 27.6, 28.4)), wx = UX(th);
        let fuori = 0;
        UD.forEach((v, i) => {
          const u = p(t, 0.8 + 0.5 * i, 1.6 + 0.5 * i, E.out), y = UROW(i), w = v * u;
          if (u <= 0.004) return;
          const cut = wop > 0.004 ? Math.min(w, th) : w, out = wop > 0.004 && v > th;
          if (out) fuori++;
          a += rect(UX(0), y - 4.5, Math.max(0.1, UX(cut) - UX(0)), 9, { fill: C.A, fo: 0.85, rx: 2 });
          if (out && w > th) a += rect(UX(th), y - 4.5, UX(w) - UX(th), 9, { fill: NO, fo: 0.9, rx: 2 });
          a += tx(UX(w) + 6, y + 6, v, { size: 17, ta: 'start', ff: SANS, fill: out ? NO : C.ink, op: u });
        });
        /* assi: minuti in basso, curva L */
        a += ln(UX(0), UYB, UX(140) + 8, UYB, { stroke: C.soft, sw: 1.6 });
        for (let m = 0; m <= 140; m += 20) a += ln(UX(m), UYB, UX(m), UYB + 5, { stroke: C.soft, sw: 1.4 }) + lb(UX(m), UYB + 22, m);
        if (wop > 0.004) {
          let c = '';
          /* il tratto L = 0 (rosso), il salto, la discesa */
          const th0 = Math.min(th, UXM);
          c += ln(UX(20), UYB, UX(th0), UYB, { stroke: NO, sw: 3.4, lc: 'round' });
          const ju = p(t, 18.2, 18.9);
          if (ju > 0.004) c += ln(UX(UXM), UYB, UX(UXM), UYB - 94 * ju, { stroke: C.hi, sw: 2.2, da: '5 4' });
          if (th > UXM) {
            let d = '';
            for (let k = 0; k <= 40; k++) {
              const m = lerp(UXM, th, k / 40);
              d += (k ? 'L' : 'M') + f(UX(m)) + ' ' + f(UYL(uL(m)));
            }
            c += path(d, { stroke: C.A, sw: 3.4, lj: 'round', lc: 'round' });
          }
          if (ju > 0.5) c += circ(UX(UXM), UYB, 5, { fill: C.paper, stroke: NO, sw: 2.2 }) + circ(UX(UXM), UYL(1), 6, { fill: C.hi, stroke: C.ink, sw: 1.8 });
          c += circ(wx, UYL(uL(th)), 5.5, { fill: uL(th) > 0 ? C.hi : NO, stroke: C.paper, sw: 1.6 });
          /* il muro e le etichette */
          c += ln(wx, 100, wx, UYB, { stroke: C.ink, sw: 2, da: '6 4', so: 0.8 }) + tx(wx, 94, '*θ*', { size: 22 });
          c += tx(64, 208, '*L*(*θ*)', { size: 22, ta: 'start', fill: C.A }) + tx(64, 236, '*θ* = ' + fm(th, th === 65.2 || th === 91 ? (th === 65.2 ? 1 : 0) : 0) + ' min', { size: 22, ta: 'start' });
          c += tx(64, 262, fuori ? 'dati fuori: ' + fuori + '  →  *L* = 0' : 'tutti dentro:  *L* = *θ*^{−5}', { size: 21, ta: 'start', fill: fuori ? NO : C.ink });
          a += g({ op: wop }, c);
        }
        /* dopo il muro: la curva resta, i commenti sulla derivata */
        if (wop < 0.996 && t > 27) {
          const k = 1 - wop; // la curva intera resta
          let d = '';
          for (let q = 0; q <= 60; q++) {
            const m = lerp(UXM, 140, q / 60);
            d += (q ? 'L' : 'M') + f(UX(m)) + ' ' + f(UYL(uL(m)));
          }
          a += g({ op: k }, ln(UX(20), UYB, UX(UXM), UYB, { stroke: NO, sw: 3.4, lc: 'round' }) + ln(UX(UXM), UYB, UX(UXM), UYL(1), { stroke: C.hi, sw: 2.2, da: '5 4' }) + path(d, { stroke: C.A, sw: 3.4, lj: 'round', lc: 'round' }) + circ(UX(UXM), UYB, 5, { fill: C.paper, stroke: NO, sw: 2.2 }) + circ(UX(UXM), UYL(1), 6, { fill: C.hi, stroke: C.ink, sw: 1.8 }) + tx(64, 208, '*L*(*θ*)', { size: 22, ta: 'start', fill: C.A }));
        }
        const l1 = p(t, 27.8, 28.5) * (1 - p(t, 32.6, 33.2)), l2 = p(t, 29.6, 30.3) * (1 - p(t, 32.6, 33.2)), l3 = p(t, 31.2, 31.9) * (1 - p(t, 32.6, 33.2));
        a += on(l1, tx(UX(52), UYB - 16, 'a sinistra *L* è costante', { size: 20, fill: C.ink, op: l1, ...halo }));
        a += on(l2, tx(UX(UXM) - 8, UYL(1) - 8, 'nel salto non è derivabile', { size: 20, ta: 'end', fill: C.ink, op: l2, ...halo }));
        a += on(l3, tx(UX(122), UYL(uL(122)) - 34, 'a destra *L*′ < 0', { size: 20, fill: C.ink, op: l3, ...halo }));
        /* i riquadri: momenti impossibile, massimo possibile */
        const m1 = vis(t, 11.8, 16.2, 0.5, 0.5), m2 = vis(t, 19.2, 27.4, 0.5, 0.5);
        a += on(m1, pills(343, [{ s: 'momenti: 2*M*_5 = 65,2, impossibile', icon: 'no', col: NO, op: m1, u: p(t, 12.4, 13.1, E.lin) }]));
        a += on(m2, pills(343, [{ s: 'massima verosimiglianza: *X*_{max} = 91', icon: 'ok', col: OK, op: m2, u: p(t, 19.6, 20.3, E.lin) }]));
        o += g({ op: sA }, a);
      }

      /* ---- scene B e C: 300 campioni simulati ---- */
      const sB = p(t, 33.2, 33.9) * (1 - p(t, 53.6, 54.3));
      if (sB > 0.004) {
        let b = '';
        const mk = uMk(t), m = Math.floor(mk), fr0 = mk - m;
        const ub = p(t, 45.6, 47.4, E.io), us = p(t, 47.4, 48.6, E.io), ug = p(t, 48.6, 51.2, E.io), uf = p(t, 48.7, 49.3);
        const base1 = lerp(300, 206, ub), s1 = lerp(2.4, 1.15, ub), base2 = lerp(206, 322, us), ya = lerp(300, 322, ub);
        const h1 = uHist(D, m, 1);
        /* assi: le basi delle due righe e l'asse dei minuti */
        b += ln(UX2(0), base1, UX2(122), base1, { stroke: C.soft, sw: 1.6 });
        for (let q = 0; q <= 120; q += 20) b += lb(UX2(q), ya + 22, q) + ln(UX2(q), ya, UX2(q), ya + 5, { stroke: C.soft, sw: 1.4 });
        if (us > 0.004) b += ln(UX2(0), base2, UX2(122), base2, { stroke: C.soft, sw: 1.6, op: us });
        /* le barre di X_max */
        let d1 = '';
        h1.c.forEach((c, k) => { if (c > 0) d1 += `M${f(UX2(5 * k) + 0.8)} ${f(base1)}h${f(22.5 - 1.6)}v${f(-c * s1)}h${f(-(22.5 - 1.6))}z`; });
        b += path(d1, { fill: C.A, fo: 0.8 });
        /* il campione in arrivo: i cinque ritardi e il massimo che cade */
        if (m < 4 && m < D.S) {
          const xs = D.xs[m], mxv = D.mx[m], op0 = p(fr0, 0, 0.25) * (1 - p(fr0, 0.82, 0.98));
          b += tx(UX2(0) - 4, 132, 'i 5 ritardi di un campione', { size: 17, ta: 'start', ff: SANS, fill: C.soft, op: p(fr0, 0, 0.25) * (1 - p(fr0, 0.82, 0.98)) });
          xs.forEach((v) => {
            if (v === mxv) return;
            b += circ(UX2(v), 108, 5, { fill: C.A, fo: 0.8, stroke: C.paper, sw: 1.2, op: op0 });
          });
          const bk = Math.floor(mxv / 5), top = base1 - h1.c[bk] * s1 - s1 / 2, fl = p(fr0, 0.5, 1, E.acc);
          b += circ(UX2(mxv), lerp(108, top - 4, fl), 6, { fill: C.hi, stroke: C.ink, sw: 1.6, op: p(fr0, 0, 0.2) });
        }
        /* il muro θ = 100 */
        const tw = p(t, 34, 34.8);
        b += ln(UX2(UTH), 100, UX2(UTH), ya, { stroke: C.ink, sw: 2, da: '6 4', so: 0.8, op: tw }) + tx(UX2(UTH), 96, '*θ* = 100', { size: 20, op: tw });
        /* la media di X_max e la distorsione */
        const ml = p(t, 36.6, 37.4) * (m >= 1 ? 1 : 0);
        if (ml > 0.004) {
          const xm = UX2(h1.mean);
          b += ln(xm, 124, xm, base1, { stroke: C.hi, sw: 3, op: ml });
          b += tx(xm - 7, lerp(154, 150, ub), 'media ' + fm(h1.mean, 1), { size: 20, ta: 'end', op: ml, ...halo });
          const br = p(t, 41.6, 42.4) * (1 - p(t, 45, 45.6));
          if (br > 0.004) {
            const xt = UX2(UTH);
            b += path(`M${f(xm)} 130v-6H${f(xt)}v6`, { stroke: C.hi, sw: 2, op: br }) + tx((xm + xt) / 2, 118, '−*θ*/(*n* + 1) = −16,7', { size: 20, fill: C.ink, op: br, ...halo });
          }
        }
        b += tx(64, 156, '*X*_{max}', { size: 24, ta: 'start', fill: C.A, op: p(t, 35, 35.8) });
        b += tx(64, 186, 'campioni: ' + m, { size: 20, ta: 'start', ff: SANS, fill: C.soft, op: p(t, 35, 35.8) });
        /* riga 2: il massimo corretto (la copia scivola giù e si allarga di 6/5) */
        if (us > 0.004) {
          const g2 = lerp(1, 1.2, ug), h2 = uHist(D, D.S, 1);
          let d2 = '';
          h2.c.forEach((c, k) => { if (c > 0) d2 += `M${f(UX2(5 * k * g2) + 0.8)} ${f(base2)}h${f(22.5 * g2 - 1.6)}v${f(-c * s1)}h${f(-(22.5 * g2 - 1.6))}z`; });
          b += path(d2, { fill: C.C, fo: 0.8, op: us });
          const x2 = UX2(h2.mean * g2);
          b += ln(x2, base2 - 86, x2, base2, { stroke: C.hi, sw: 3, op: uf });
          b += tx(x2 - 7, base2 - 62, 'media ' + fm(h2.mean * g2, 1), { size: 20, ta: 'end', op: uf, ...halo });
          b += tx(64, base2 - 82, '(*n* + 1)/*n* · *X*_{max} = 6/5 · *X*_{max}', { size: 22, ta: 'start', fill: C.C, op: uf });
          const st = p(t, 49, 49.8) * (1 - p(t, 53.2, 53.6));
          b += on(st, tx(64, base2 - 36, '× 6/5', { size: 26, ta: 'start', fill: C.C, op: st }));
        }
        o += g({ op: sB }, b);
      }

      /* ---- scena finale: tre valori per θ sui dati ---- */
      const sD = p(t, 54.2, 55);
      if (sD > 0.004) {
        let e = ln(UX(0), 262, UX(140) + 8, 262, { stroke: C.soft, sw: 1.6 });
        for (let m = 0; m <= 140; m += 20) e += ln(UX(m), 262, UX(m), 267, { stroke: C.soft, sw: 1.4 }) + lb(UX(m), 286, m);
        UD.forEach((v) => (e += circ(UX(v), 262, 4.5, { fill: C.A, fo: 0.9, stroke: C.paper, sw: 1.2 })));
        e += tx(UX(0), 244, 'i 5 ritardi', { size: 17, ta: 'start', ff: SANS, fill: C.soft });
        const k1 = p(t, 54.6, 55.4, E.back), k2 = p(t, 56.2, 57, E.back), k3 = p(t, 57.6, 58.4, E.back);
        e += on(k1, g({ op: k1 }, ln(UX(65.2), 262, UX(65.2), 226, { stroke: NO, sw: 2 }) + cross(UX(65.2), 212, 24, 1, { sw: 3.6 }) + tx(UX(65.2), 186, '65,2', { size: 26 }) + tx(UX(65.2), 160, 'momenti', { size: 18, ff: SANS, fill: C.soft })));
        e += on(k2, g({ op: k2 }, ln(UX(91), 262, UX(91), 300, { stroke: C.hi, sw: 2 }) + circ(UX(91), 262, 8, { fill: C.hi, stroke: C.ink, sw: 1.8 }) + tx(UX(91), 322, '91', { size: 26 }) + tx(UX(91), 346, 'MLE', { size: 18, ff: SANS, fill: C.soft })));
        e += on(k3, g({ op: k3 }, ln(UX(109.2), 262, UX(109.2), 226, { stroke: OK, sw: 2 }) + check(UX(109.2), 212, 26, 1, { sw: 4.4 }) + tx(UX(109.2), 186, '109,2', { size: 26 }) + tx(UX(109.2), 160, 'corretto: 6/5 · 91', { size: 18, ff: SANS, fill: C.soft })));
        o += g({ op: sD }, e);
      }
      return o;
    },
  });

  /* ======================================================================
     6.18 · Tre stimatori per l'uniforme: 2M_n, X_max e (n + 1)/n · X_max, con n = 10 e θ = 1.
     400 campioni simulati (seme T_SEED); l'EQM esatto è 1/(3n), 2/((n + 1)(n + 2)), 1/(n(n + 2)) in unità di θ².
     ====================================================================== */
  const TS = 400, TN = 10, T_SEED = 291 * 77003;
  const TCOL = [C.B, C.A, C.C]; // momenti, massimo, massimo corretto
  const TX = (v) => 60 + 450 * (v - 0.4); // stima → x
  const TY0 = [182, 252, 322]; // basi delle tre righe
  const tData = once(() => {
    const E1 = [], E2 = [], E3 = [];
    for (let j = 0; j < TS; j++) {
      let sum = 0, mx = 0;
      for (let k = 0; k < TN; k++) {
        const u = rnd(T_SEED + j * TN + k);
        sum += u;
        if (u > mx) mx = u;
      }
      E1.push((2 * sum) / TN);
      E2.push(mx);
      E3.push(((TN + 1) / TN) * mx);
    }
    const E_ = [E1, E2, E3];
    const bin = (v) => clamp(Math.floor((v - 0.4) / 0.04), 0, 29);
    const fin = E_.map((a) => { const c = new Array(30).fill(0); a.forEach((v) => c[bin(v)]++); return c; });
    return { E: E_, bin, mxc: fin.map((c) => Math.max(...c)) };
  });
  /* i primi m valori della riga i: conteggi per classe e media */
  function tHist(D, i, m) {
    const c = new Array(30).fill(0);
    let sum = 0;
    for (let j = 0; j < m; j++) {
      c[D.bin(D.E[i][j])]++;
      sum += D.E[i][j];
    }
    return { c, mean: m ? sum / m : 1 };
  }
  const tT0 = [7.2, 12.7, 18.7]; // inizio della costruzione di ogni riga
  const tM = (t, i) => keyv(t, [[tT0[i], 0], [tT0[i] + 0.9, 1], [tT0[i] + 1.7, 2], [tT0[i] + 2.3, 3], [tT0[i] + 2.8, 4], [tT0[i] + 3.2, 5], [tT0[i] + 3.6, 8], [tT0[i] + 5.2, 400]]); // campioni già caduti
  /* EQM esatti in unità di θ² */
  const tEq = [(n) => 1 / (3 * n), (n) => 2 / ((n + 1) * (n + 2)), (n) => 1 / (n * (n + 2))];
  const tBars = [[1 / 30, 0], [10 / (12 * 121), 1 / 121], [1 / 120, 0]]; // [varianza, distorsione²] per n = 10
  const BRY = [150, 220, 290], BX0 = 196, BK = 9000; // barre dell'EQM: centri, partenza, pixel per unità
  const NX = (n) => 66 + 14 * (n - 3), NY = (e) => 304 - 1700 * e; // grafico dell'EQM in funzione di n

  PV.add('treuniforme', {
    sec: '6.18',
    short: 'Tre stimatori per l’uniforme',
    title: 'Tre stimatori per l’uniforme: momenti, massimo e massimo corretto a confronto',
    alt: 'Animazione: dieci dati uniformi su [0, θ], con θ = 1, e tre stimatori di θ: 2M_n (metodo dei momenti), X_max (massima verosimiglianza) e il massimo corretto (n+1)/n · X_max. In 400 campioni simulati i momenti cadono centrati su θ ma molto sparsi, il massimo è più stretto ma tutto a sinistra di θ (distorsione −θ/11), il massimo corretto è stretto e centrato. L’EQM per n = 10, in unità di θ², vale 0,0333; 0,0152; 0,0083. Le barre dell’EQM, divise in varianza e distorsione al quadrato, mostrano che il massimo distorto batte i momenti di più del doppio e il corretto di quattro volte. Infine le curve dell’EQM al crescere di n tendono tutte a 0: quella dei momenti come 1/n, le altre come 1/n².',
    dur: 58,
    poster: 27,
    chap: [[0, 'Tre stimatori, 400 simulazioni'], [31, 'EQM = varianza + distorsione²'], [46.5, 'Più dati: gli EQM tendono a 0']],
    caps: [
      [0, 'Dieci dati uniformi su [0, *θ*] e tre stimatori di *θ*. Simulo 400 campioni con *θ* = 1 e guardo dove cadono le stime.'],
      [7, 'Metodo dei momenti, 2*M*_n: le stime sono centrate su *θ*, ma molto sparpagliate.'],
      [12.5, 'Massimo dei dati, *X*_{max}: stime più strette, ma tutte a sinistra di *θ*: distorsione −*θ*/(*n* + 1) ≈ −0,09.'],
      [18.5, 'Massimo corretto, 1,1 · *X*_{max}: stretto come il massimo e centrato su *θ*.'],
      [24, 'Errore quadratico medio, in unità di *θ*²: 0,0333; 0,0152; 0,0083. Il più preciso è il massimo corretto.'],
      [31, 'L’EQM è varianza più distorsione al quadrato. L’MLE è distorto, ma ha una varianza così piccola che il totale, 0,0152, batte i momenti.'],
      [40, 'L’MLE batte i momenti di più del doppio, il corretto di quattro volte. La distorsione, da sola, non decide.'],
      [46.5, 'Al crescere di *n* tutti gli EQM tendono a 0: i tre stimatori sono consistenti.'],
      [51.5, 'Quello dei momenti scende come 1/*n*, gli altri due, più precisi, come 1/*n*².'],
    ],
    frame(t) {
      const D = tData();
      let o = heading(t, 0.2, 30.4, 'Tre stimatori di *θ*', 'uniforme su [0, *θ*], *n* = 10 dati, *θ* = 1: 400 campioni simulati') + heading(t, 31.2, 46, 'EQM = varianza + distorsione²', 'per *n* = 10, in unità di *θ*²') + heading(t, 46.3, 58.4, 'Con più dati', 'l’EQM di ciascuno stimatore al crescere di *n*');

      /* ---- capitolo 1: le tre righe di istogrammi ---- */
      const c1 = 1 - p(t, 30.4, 31.1);
      if (c1 > 0.004) {
        let a = '';
        const ax = p(t, 0.5, 1.5);
        TY0.forEach((y) => (a += ln(TX(0.4), y, TX(1.6), y, { stroke: C.soft, sw: 1.6, ...draw(ax) })));
        for (const v of [0.5, 0.75, 1, 1.25, 1.5]) a += ln(TX(v), TY0[2], TX(v), TY0[2] + 5, { stroke: C.soft, sw: 1.4, op: ax }) + lb(TX(v), TY0[2] + 24, v === 1 ? '1' : fm(v, v === 0.75 || v === 1.25 ? 2 : 1), { op: ax });
        const tw = p(t, 1, 1.9);
        a += ln(TX(1), 104, TX(1), TY0[2], { stroke: C.ink, sw: 2, da: '6 4', so: 0.8, op: tw }) + tx(TX(1), 98, '*θ* = 1', { size: 20, op: tw });
        const names = [['2*M*_n ', ' metodo dei momenti'], ['*X*_{max} ', ' massima verosimiglianza'], ['(*n* + 1)/*n* · *X*_{max} ', ' MLE corretto']];
        names.forEach(([nm, ds], i) => {
          const lo = p(t, 1.8 + 1.6 * i, 2.6 + 1.6 * i);
          a += on(lo, txc(64, TY0[i] - 46, [[nm, TCOL[i]], [ds, C.soft]], { size: 21, ta: 'start', op: lo, ...halo }));
        });
        /* istogrammi: ogni riga si riempie con i suoi campioni */
        for (let i = 0; i < 3; i++) {
          const mk = tM(t, i), m = Math.floor(mk), h = tHist(D, i, m), K = 38 / D.mxc[i], y0 = TY0[i];
          let d = '';
          h.c.forEach((c, k) => { if (c > 0) d += `M${f(TX(0.4 + 0.04 * k) + 0.8)} ${y0}h${f(18 - 1.6)}v${f(-c * K)}h${f(-(18 - 1.6))}z`; });
          a += path(d, { fill: TCOL[i], fo: 0.8 });
          /* il valore che cade (primi campioni) */
          if (m < 5 && mk > 0) {
            const v = D.E[i][m], fr0 = mk - m, top = y0 - h.c[D.bin(v)] * K - 3;
            a += circ(TX(clamp(v, 0.4, 1.6)), lerp(y0 - 40, top, E.acc(fr0)), 5.5, { fill: C.hi, stroke: C.ink, sw: 1.6, op: p(fr0, 0, 0.15) });
          }
          /* la media: tacca d'oro */
          const ml = p(t, tT0[i] + 3.4, tT0[i] + 4.2);
          if (ml > 0.004 && m >= 20) a += ln(TX(h.mean), y0 - 40, TX(h.mean), y0, { stroke: C.hi, sw: 3, op: ml });
        }
        /* a destra: distorsione e EQM */
        const rl = p(t, 24.2, 25);
        const bi = ['0', '−0,09', '0'], eq = ['0,0333', '0,0152', '0,0083'];
        if (rl > 0.004) {
          for (let i = 0; i < 3; i++) {
            const e = p(t, 24.4 + 0.5 * i, 25.2 + 0.5 * i);
            a += on(e, tx(598, TY0[i] - 44, 'distorsione ' + bi[i], { size: 19, ta: 'end', fill: C.ink, op: e, ...halo }) + tx(598, TY0[i] - 22, 'EQM ' + eq[i], { size: 22, ta: 'end', fill: TCOL[i], op: e, ...halo }));
          }
        }
        o += g({ op: c1 }, a);
      }

      /* ---- capitolo 2: le barre dell'EQM, varianza e distorsione² ---- */
      const c2 = p(t, 31.2, 32) * (1 - p(t, 45.6, 46.3));
      if (c2 > 0.004) {
        let b = '';
        const nm2 = [['momenti', '2*M*_n'], ['MLE', '*X*_{max}'], ['MLE corretto', '(*n* + 1)/*n* · *X*_{max}']];
        nm2.forEach(([n1, n2], i) => {
          b += tx(184, BRY[i] - 2, n1, { size: 21, ta: 'end', fill: TCOL[i] }) + tx(184, BRY[i] + 19, n2, { size: 17, ta: 'end', ff: SANS, fill: C.soft });
        });
        const gr = [p(t, 32.2, 34.2, E.io), p(t, 34.4, 36, E.io), p(t, 37.8, 39.4, E.io)], gb = p(t, 36, 37.2, E.io);
        /* riga 1 */
        b += rect(BX0, BRY[0] - 18, BK * tBars[0][0] * gr[0], 36, { fill: TCOL[0], fo: 0.85, rx: 2 });
        /* riga 2: varianza, poi distorsione² in oro */
        b += rect(BX0, BRY[1] - 18, BK * tBars[1][0] * gr[1], 36, { fill: TCOL[1], fo: 0.85, rx: 2 });
        b += rect(BX0 + BK * tBars[1][0], BRY[1] - 18, BK * tBars[1][1] * gb, 36, { fill: C.hi, fo: 0.95, rx: 2 });
        /* riga 3 */
        b += rect(BX0, BRY[2] - 18, BK * tBars[2][0] * gr[2], 36, { fill: TCOL[2], fo: 0.85, rx: 2 });
        const ev = [p(t, 34, 34.8), p(t, 37.2, 38), p(t, 39.4, 40.2)];
        b += tx(BX0 + BK * tBars[0][0] + 10, BRY[0] + 8, '0,0333', { size: 22, ta: 'start', op: ev[0] });
        b += tx(BX0 + BK * (tBars[1][0] + tBars[1][1]) + 10, BRY[1] + 8, '0,0152', { size: 22, ta: 'start', op: ev[1] });
        b += tx(BX0 + BK * tBars[2][0] + 10, BRY[2] + 8, '0,0083', { size: 22, ta: 'start', op: ev[2] });
        /* varianza e distorsione² della riga 2 */
        const v1 = p(t, 35.4, 36.2), v2 = p(t, 36.6, 37.4);
        b += on(v1, tx(BX0 + (BK * tBars[1][0]) / 2, BRY[1] - 26, 'varianza 0,0069', { size: 18, fill: TCOL[1], op: v1 }));
        b += on(v2, tx(BX0 + BK * tBars[1][0] + (BK * tBars[1][1]) / 2, BRY[1] + 44, 'distorsione² 0,0083', { size: 18, fill: C.ink, op: v2 }));
        /* i confronti con i momenti */
        const r2 = p(t, 40.4, 41.2), r3 = p(t, 42.4, 43.2);
        b += on(r2, tx(432, BRY[1] - 4, 'più del doppio', { size: 21, ta: 'start', fill: TCOL[1], op: r2 }) + tx(432, BRY[1] + 18, 'meglio dei momenti', { size: 18, ta: 'start', ff: SANS, fill: C.soft, op: r2 }));
        b += on(r3, tx(380, BRY[2] - 4, 'quattro volte', { size: 21, ta: 'start', fill: TCOL[2], op: r3 }) + tx(380, BRY[2] + 18, 'meglio dei momenti', { size: 18, ta: 'start', ff: SANS, fill: C.soft, op: r3 }));
        o += g({ op: c2 }, b);
      }

      /* ---- capitolo 3: l'EQM in funzione di n ---- */
      const c3 = p(t, 46.2, 46.9);
      if (c3 > 0.004) {
        let e = ln(60, 304, 606, 304, { stroke: C.soft, sw: 1.6 }) + ln(60, 304, 60, 104, { stroke: C.soft, sw: 1.6 });
        for (const n of [10, 20, 30, 40]) e += ln(NX(n), 304, NX(n), 309, { stroke: C.soft, sw: 1.4 }) + lb(NX(n), 328, n);
        e += lb(NX(3), 328, '3') + tx(614, 328, '*n*', { size: 20, ta: 'start' });
        for (const v of [0, 0.05, 0.1]) e += lb(52, NY(v) + 6, v === 0 ? '0' : fm(v, 2), { ta: 'end' }) + ln(56, NY(v), 60, NY(v), { stroke: C.soft, sw: 1.4 });
        e += tx(76, 100, 'EQM, in unità di *θ*²', { size: 17, ta: 'start', ff: SANS, fill: C.soft });
        const u = p(t, 47.2, 53, E.io);
        tEq.forEach((fn, i) => {
          let d = '';
          for (let k = 0; k <= 74; k++) {
            const n = 3 + (37 * k) / 74;
            d += (k ? 'L' : 'M') + f(NX(n)) + ' ' + f(NY(fn(n)));
          }
          e += path(d, { stroke: TCOL[i], sw: 3.4, lj: 'round', lc: 'round', ...draw(u) });
        });
        /* legenda */
        const lg = [['2*M*_n: 1/(3*n*)', 0], ['*X*_{max}: 2/((*n* + 1)(*n* + 2))', 1], ['corretto: 1/(*n*(*n* + 2))', 2]];
        lg.forEach(([s2, i], k) => {
          const l = p(t, 47.6 + 0.5 * k, 48.4 + 0.5 * k);
          e += on(l, ln(348, 134 + 26 * k, 372, 134 + 26 * k, { stroke: TCOL[i], sw: 3.4, lc: 'round', op: l }) + tx(380, 140 + 26 * k, s2, { size: 19, ta: 'start', op: l }));
        });
        /* n = 10: i valori della tabella */
        const m10 = p(t, 53.4, 54.2);
        if (m10 > 0.004) {
          e += ln(NX(10), 304, NX(10), NY(1 / 30) - 6, { stroke: C.ink, sw: 1.6, da: '4 4', so: 0.7, op: m10 });
          tEq.forEach((fn, i) => (e += circ(NX(10), NY(fn(10)), 5.5, { fill: TCOL[i], stroke: C.paper, sw: 1.6, op: m10 })));
          e += tx(NX(10) + 10, NY(1 / 30) - 10, '*n* = 10', { size: 19, ta: 'start', op: m10, ...halo });
        }
        const q = vis(t, 54.8, 58.4, 0.5, 0.01);
        e += on(q, pills(228, [{ s: 'tutti tendono a 0: sono consistenti', icon: 'ok', col: OK, op: q, u: p(t, 55.2, 55.9, E.lin) }], 440));
        o += g({ op: c3 }, e);
      }
      return o;
    },
  });

  /* ======================================================================
     6.20-6.21 · Dalla stima all'intervallo di confidenza; il pivot e l'intervallo per la media con σ noto.
     Esempio della cassa: σ = 20 s, n = 25, errore standard 4 s, M_25 = 212 s, z = 1,96, semi-ampiezza 7,84 s.
     ====================================================================== */
  const PZ_BAD = [[17, 43, 66, 98, 121, 157, 188], [9, 72, 134, 175], [5, 28, 51, 77, 90, 112, 129, 146, 163, 181, 196]]; // le lampadine difettose dei tre lotti
  const PZ_COL = [C.A, C.B, C.C];
  const PZX = (q) => 62 + 6450 * q; // p → x (scena dei lotti)
  const PZ_SE = 4, PZ_HW = 7.84; // errore standard σ/√n e semi-ampiezza 1,96 · 4
  const PZ_MU = [196, 212, 228]; // tre valori possibili di μ
  const PZ_XC = 320; // centro della scena delle campane
  /* un lotto: 20 × 10 quadratini; le difettose in arancio */
  function pzLot(x0, y0, bad, u, col) {
    let good = '', dead = '';
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 20; c++) {
        const k = r * 20 + c, x = x0 + c * 7.5, y = y0 + r * 7.5, sq = `M${f(x)} ${f(y)}h6v6h-6z`;
        if (bad.includes(k)) dead += sq; else good += sq;
      }
    }
    return path(good, { fill: col, fo: 0.5 * u, stroke: 'none' }) + path(dead, { fill: C.B, fo: u, stroke: 'none' });
  }
  /* una campana N(0,1) disegnata con centro cx, scarto sd (pixel), base e altezza */
  function pzBell(cx, sd, base, H) {
    let d = '';
    for (let q = 0; q <= 64; q++) {
      const z = -3.6 + (7.2 * q) / 64;
      d += (q ? 'L' : 'M') + f(cx + z * sd) + ' ' + f(base - H * Math.exp((-z * z) / 2));
    }
    return d;
  }
  /* il pezzo di campana fra z0 e z1, chiuso sulla base */
  function pzArea(cx, sd, base, H, z0, z1) {
    let d = `M${f(cx + z0 * sd)} ${f(base)}`;
    for (let q = 0; q <= 40; q++) {
      const z = z0 + ((z1 - z0) * q) / 40;
      d += 'L' + f(cx + z * sd) + ' ' + f(base - H * Math.exp((-z * z) / 2));
    }
    return d + `L${f(cx + z1 * sd)} ${f(base)}Z`;
  }

  PV.add('pivotz', {
    sec: '6.20–6.21',
    short: 'Intervallo e quantità pivotale',
    title: 'Dalla stima all’intervallo di confidenza: la quantità pivotale e l’intervallo per la media con σ noto',
    alt: 'Animazione: tre lotti di 200 lampadine danno tre stime diverse di p (0,035; 0,02; 0,055), quindi una stima da sola non dice quanto è precisa. Un intervallo ha estremi aleatori, che cambiano col campione, mentre p è fisso; dopo i dati restano due numeri, per esempio [0,02; 0,07]. Poi l’esempio della cassa (σ = 20 s, 25 clienti): le campane della media campionaria per tre valori di μ, centrate e ridotte, coincidono nella normale standard Z; la fascia fra −1,96 e 1,96 ha area 0,95. Moltiplicando per 4 si ha −7,84 ≤ M − μ ≤ 7,84 e, isolando μ con cambio di segno, con M = 212 s si ottiene [204,16; 219,84]. Tre campioni diversi danno tre intervalli diversi, mentre μ resta fisso.',
    dur: 60,
    poster: 38,
    chap: [[0, 'Una stima non basta'], [7.5, 'Gli estremi sono aleatori'], [21, 'La quantità pivotale'], [35.5, 'Dalla fascia all’intervallo'], [49.5, 'Estremi aleatori, μ fisso']],
    caps: [
      [0, 'Lotto di 200 lampadine: 7 non si accendono, *p̂* = 7/200 = 0,035. Con altre 200 potresti trovarne 4, oppure 11.'],
      [7.5, 'Una stima da sola non dice quanto è precisa. Serve una fascia, «*p* sta fra *a* e *b*».'],
      [13, 'Gli estremi dipendono dal campione, quindi sono aleatori; *p* è fisso. Dopo aver guardato i dati restano solo due numeri.'],
      [21, 'Per la media di 25 clienti con *σ* = 20 s, *M*_n ha legge N(*μ*, 4²): una campana attorno al *μ* ignoto.'],
      [27, 'Sottraggo *μ*, poi divido per *σ*/√*n* = 4: le campane coincidono. *Z* ha legge N(0, 1) qualunque sia *μ*: è un pivot.'],
      [35.5, '*Z* cade fra −1,96 e 1,96 con probabilità 0,95. Moltiplico per 4 e ottengo −7,84 ≤ *M*_n − *μ* ≤ 7,84.'],
      [42, 'Isolo *μ*: cambio segno e giro le disuguaglianze. Con *M*_{25} = 212 viene [204,16; 219,84]: gli estremi si scambiano.'],
      [49.5, 'Un altro campione ha un’altra media e un altro intervallo: gli estremi sono aleatori, *μ* è fisso.'],
      [57, 'Per dati normali la copertura è esattamente 0,95.'],
    ],
    frame(t) {
      let o = heading(t, 0.2, 7.2, 'Una stima non basta', 'tre lotti da 200 lampadine, tre stime diverse') + heading(t, 7.9, 20.6, 'Dalla stima all’intervallo', 'gli estremi cambiano col campione, il parametro no') + heading(t, 21.4, 35.2, 'La quantità pivotale', 'cassa del supermercato: *σ* = 20 s, *n* = 25 clienti, *σ*/√*n* = 4 s') + heading(t, 35.8, 49.2, 'Dalla fascia di *Z* all’intervallo', 'moltiplico per 4, cambio segno, giro le disuguaglianze') + heading(t, 49.8, 60.4, 'Estremi aleatori, *μ* fisso', 'tre campioni da 25 clienti, tre intervalli al 95%');

      /* ---- capitolo 1: i lotti, le stime e l'intervallo ---- */
      const c1 = 1 - p(t, 20.4, 21.1);
      if (c1 > 0.004) {
        let a = '';
        /* i tre lotti */
        const lotOp = 1 - p(t, 7.3, 8.1);
        if (lotOp > 0.004) {
          let l = '';
          const xs = [62, 245, 428], cnt = [7, 4, 11], pq = ['0,035', '0,02', '0,055'];
          for (let i = 0; i < 3; i++) {
            const u = p(t, 0.5 + 2.2 * i, 1.3 + 2.2 * i);
            if (u <= 0.004) continue;
            l += pzLot(xs[i], 112, PZ_BAD[i], u, C.A);
            const lb1 = p(t, 1.6 + 2.2 * i, 2.4 + 2.2 * i);
            l += on(lb1, tx(xs[i] + 75, 220, cnt[i] + ' difettose', { size: 21, op: lb1 }) + tx(xs[i] + 75, 252, '*' + PH + '* = ' + pq[i], { size: 25, fill: PZ_COL[i], op: lb1 }));
          }
          a += g({ op: lotOp }, l);
        }
        /* l'asse di p e le stime */
        const ax = p(t, 2.2, 3.2);
        a += g({ op: ax }, ln(PZX(0), 300, PZX(0.08) + 6, 300, { stroke: C.soft, sw: 1.6 }) + [0, 0.02, 0.04, 0.06, 0.08].map((q) => ln(PZX(q), 300, PZX(q), 305, { stroke: C.soft, sw: 1.4 }) + lb(PZX(q), 323, q === 0 ? '0' : fm(q, 2))).join('') + tx(PZX(0.08) + 28, 323, '*p*', { size: 20, ta: 'start' }));
        [0.035, 0.02, 0.055].forEach((q, i) => {
          const u = p(t, 2.4 + 2.2 * i, 3.4 + 2.2 * i, E.back), fade = i === 0 ? 1 : 1 - p(t, 7.3, 8.1);
          if (u <= 0.004) return;
          const y = lerp(262, 300, E.out(Math.min(1, u)));
          a += circ(PZX(q), y, 6.5, { fill: PZ_COL[i], stroke: C.paper, sw: 1.8, op: Math.min(1, u) * fade });
        });
        /* l'intervallo: prima [a, b], poi T1 e T2 che ballano, infine [0,02; 0,07] */
        const bd = p(t, 8.4, 9.6), wob = (1 - p(t, 17, 18)) * p(t, 13.2, 14);
        const lo0 = 0.02, hi0 = 0.07;
        const lo = lo0 + wob * (0.008 * Math.sin(t * 2.7 + 1) + 0.004 * Math.sin(t * 5.3)), hi = hi0 + wob * (0.006 * Math.sin(t * 2.3 + 2) + 0.003 * Math.sin(t * 4.7 + 1));
        if (bd > 0.004) {
          const xl = PZX(lerp(0.035, lo, bd)), xh = PZX(lerp(0.035, hi, bd));
          a += ln(xl, 300, xh, 300, { stroke: C.hi, sw: 8, lc: 'round', op: 0.9 }) + ln(xl, 286, xl, 314, { stroke: C.ink, sw: 2.4 }) + ln(xh, 286, xh, 314, { stroke: C.ink, sw: 2.4 });
          const ab = p(t, 9.4, 10.2) * (1 - p(t, 13.4, 14)), TT = p(t, 13.6, 14.4) * (1 - p(t, 17.4, 18)), NN = p(t, 17.6, 18.4);
          a += on(ab, tx(xl, 272, '*a*', { size: 24, op: ab, ...halo }) + tx(xh, 272, '*b*', { size: 24, op: ab, ...halo }));
          a += on(TT, tx(xl, 272, '*T*_1', { size: 24, op: TT, ...halo }) + tx(xh, 272, '*T*_2', { size: 24, op: TT, ...halo }));
          a += on(NN, tx(PZX(lo0), 272, '0,02', { size: 24, op: NN, ...halo }) + tx(PZX(hi0), 272, '0,07', { size: 24, op: NN, ...halo }));
          const al = p(t, 13.6, 14.4);
          a += on(al, tx(320, 154, 'estremi aleatori: cambiano col campione', { size: 22, fill: C.ink, op: al * (1 - p(t, 17.4, 18)) }));
          a += on(NN, tx(320, 154, 'dopo i dati: due numeri, niente di aleatorio', { size: 22, fill: C.ink, op: NN }));
        }
        /* p fisso (la linea tratteggiata) */
        const pf = p(t, 12.6, 13.4);
        if (pf > 0.004) a += ln(PZX(0.045), 190, PZX(0.045), 300, { stroke: C.B, sw: 2.2, da: '6 4', op: pf }) + tx(PZX(0.045), 182, '*p*: fisso, ignoto', { size: 21, fill: C.B, op: pf, ...halo });
        o += g({ op: c1 }, a);
      }

      /* ---- capitoli 2-4: le campane, il pivot, la fascia, l'intervallo ---- */
      const c2 = p(t, 21.3, 22.1) * (1 - p(t, 49.3, 50));
      if (c2 > 0.004) {
        let b = '';
        const u1 = p(t, 27.6, 30.2, E.io), u2 = p(t, 30.6, 33.4, E.io), k2 = lerp(6, 15, u2);
        const shr = p(t, 36, 37.6, E.io); // la campana si riduce e sale
        const base = lerp(250, 166, shr), H = lerp(100, 70, shr);
        /* asse e etichette */
        b += ln(62, base, 578, base, { stroke: C.soft, sw: 1.6 });
        const sec = (1 - u1) * (1 - p(t, 26, 27)), mix = p(t, 21.4, 22.2);
        /* campane colorate: si disegnano, poi si spostano e si restringono */
        const bellOp = 1 - p(t, 33.6, 34.6);
        if (bellOp > 0.004) {
          PZ_MU.forEach((mu, i) => {
            const u = p(t, 21.8 + 0.8 * i, 23.2 + 0.8 * i, E.io), cx = PZ_XC + (1 - u1) * (mu - 212) * k2, sd = PZ_SE * k2;
            const d = pzBell(cx, sd, base, H);
            b += path(pzArea(cx, sd, base, H, -3.6, 3.6), { fill: PZ_COL[i], fo: 0.14 * u * bellOp, stroke: 'none' }) + path(d, { stroke: PZ_COL[i], sw: 3, lj: 'round', op: bellOp, ...draw(u) });
            const ll = p(t, 23 + 0.8 * i, 23.8 + 0.8 * i) * sec * bellOp;
            b += on(ll, tx(cx, base + 24, '*μ* = ' + mu, { size: 19, fill: PZ_COL[i], op: ll }));
          });
        }
        /* etichette dell'asse nei tre stati */
        const sOp = (1 - p(t, 27.4, 28)) * mix, dOp = p(t, 29.6, 30.4) * (1 - p(t, 32.4, 33.2)), zOp = p(t, 32.6, 33.6) * (1 - p(t, 36, 36.8)), zN = p(t, 32.6, 33.6) * (1 - p(t, 39.4, 40)), mOp = p(t, 39.6, 40.4);
        for (const dv of [-8, 0, 8]) b += on(dOp, lb(PZ_XC + dv * k2, base + 22, dv < 0 ? '−' + -dv : dv, { op: dOp }));
        for (let z = -3; z <= 3; z++) b += on(z === 0 ? p(t, 32.6, 33.6) : zOp, lb(PZ_XC + 60 * z, base + 22, z < 0 ? '−' + -z : z, { op: z === 0 ? p(t, 32.6, 33.6) : zOp }));
        b += on(sOp, tx(628, base + 22, '*M*_n (s)', { size: 20, ta: 'end', op: sOp }));
        b += on(dOp, tx(628, base + 22, '*M*_n − *μ*', { size: 20, ta: 'end', op: dOp }));
        b += on(zN, tx(628, base + 22, '*Z*', { size: 20, ta: 'end', op: zN }));
        b += on(mOp, tx(628, base + 22, '*M*_n − *μ*', { size: 20, ta: 'end', op: mOp }));
        /* la campana standard: scarto 60 pixel, area centrale 0,95 */
        const std = p(t, 33.6, 34.8);
        if (std > 0.004) {
          const sd = 60, cx = PZ_XC;
          const ar = p(t, 35.2, 36.4);
          b += path(pzArea(cx, sd, base, H, -3.6, 3.6), { fill: C.ink, fo: 0.06 * std, stroke: 'none' });
          b += path(pzArea(cx, sd, base, H, -1.96, 1.96), { fill: C.hi, fo: 0.42 * ar, stroke: 'none' });
          b += path(pzBell(cx, sd, base, H), { stroke: C.ink, sw: 3, lj: 'round', op: std });
          b += on(ar, tx(cx, base - H * 0.34, '0,95', { size: 28, op: ar }));
          const tl = p(t, 36, 36.8) * (1 - p(t, 37.6, 38.2));
          b += on(tl, tx(cx - 150, base - 24, '0,025', { size: 19, fill: C.soft, op: tl }) + tx(cx + 150, base - 24, '0,025', { size: 19, fill: C.soft, op: tl }));
          for (const zz of [-1.96, 1.96]) b += ln(cx + zz * sd, base, cx + zz * sd, base - H * Math.exp((-zz * zz) / 2), { stroke: C.hi, sw: 2.4, op: ar });
          b += on(std, tx(cx + 2.3 * sd, base - H * 0.5, 'N(0, 1)', { size: 22, ta: 'start', fill: C.ink, op: std * (1 - p(t, 35, 35.8)) }));
          /* le etichette ±1,96 poi ±7,84 sotto l'asse (capitolo 3) */
          const e1 = p(t, 36.4, 37.2) * (1 - p(t, 39.4, 40)), e2 = p(t, 39.6, 40.4);
          for (const zz of [-1, 1]) {
            const lab1 = (zz < 0 ? '−' : '') + '1,96', lab2 = (zz < 0 ? '−' : '') + '7,84';
            b += on(e1, tx(cx + zz * 1.96 * sd, base + 48, lab1, { size: 21, fill: C.ink, op: e1 })) + on(e2, tx(cx + zz * 1.96 * sd, base + 48, lab2, { size: 21, fill: C.ink, op: e2 }));
          }
          const x4 = p(t, 38.9, 39.7) * (1 - p(t, 41.6, 42.2));
          b += on(x4, tx(PZ_XC - 190, base + 48, '× 4', { size: 24, ta: 'end', fill: C.soft, op: x4 }));
        }
        /* capitolo 3: la fascia diventa l'intervallo */
        const mu = p(t, 41.4, 42.4);
        if (mu > 0.004) {
          const ya = 282, XM = (v) => 320 + (v - 212) * 15;
          let m = ln(62, ya, 578, ya, { stroke: C.soft, sw: 1.6, op: mu }) + tx(590, ya + 6, '*μ* (s)', { size: 20, ta: 'start', op: mu });
          const dm = p(t, 42.2, 43, E.back), au = p(t, 43.6, 45.6, E.io), ou = p(t, 45.2, 46.2);
          m += on(dm, tx(XM(212), ya + 26, '*M*_{25} = 212', { size: 19, op: Math.min(1, dm) }));
          const af = 1 - p(t, 47.2, 47.8);
          if (af > 0.004) m += arrow(PZ_XC - 117.6, base + 62, PZ_XC + 117.6, ya - 22, au, C.ink, af, 2.2) + arrow(PZ_XC + 117.6, base + 62, PZ_XC - 117.6, ya - 22, au, C.ink, af, 2.2);
          m += on(ou, ln(XM(204.16), ya, XM(219.84), ya, { stroke: C.hi, sw: 8, lc: 'round', op: ou }) + ln(XM(204.16), ya - 12, XM(204.16), ya + 12, { stroke: C.ink, sw: 2.4, op: ou }) + ln(XM(219.84), ya - 12, XM(219.84), ya + 12, { stroke: C.ink, sw: 2.4, op: ou }));
          m += on(ou, tx(XM(204.16), ya + 26, '204,16', { size: 21, op: ou }) + tx(XM(219.84), ya + 26, '219,84', { size: 21, op: ou }));
          m += circ(XM(212), ya, 6.5 * Math.max(0, dm), { fill: C.A, stroke: C.paper, sw: 1.8 });
          const fin = p(t, 47.4, 48.2);
          m += on(fin, tx(320, ya - 28, 'intervallo al 95%: [204,16; 219,84]', { size: 24, fill: C.ink, op: fin, ...halo }));
          b += g({ op: mu }, m);
        }
        /* le equazioni, una alla volta */
        const eqs = [
          [35.9, 39, '−1,96 ≤ (*M*_n − *μ*)/4 ≤ 1,96   con probabilità 0,95'],
          [39.4, 43.6, '−7,84 ≤ *M*_n − *μ* ≤ 7,84'],
          [43.9, 47.2, '*M*_n − 7,84 ≤ *μ* ≤ *M*_n + 7,84'],
          [47.5, 49.2, '212 − 7,84 ≤ *μ* ≤ 212 + 7,84'],
        ];
        eqs.forEach(([a0, b0_, s2]) => {
          const q = vis(t, a0, b0_, 0.4, 0.3);
          b += on(q, tx(320, 340, s2, { size: 24, op: q }));
        });
        o += g({ op: c2 }, b);
      }

      /* ---- capitolo 5: tre campioni, tre intervalli, un μ fisso ---- */
      const c5 = p(t, 49.6, 50.4);
      if (c5 > 0.004) {
        const XM = (v) => 320 + (v - 212) * 15, MU = 208, rows = [[212, 170, 51], [203.5, 222, 53.2], [209, 274, 55.2]];
        let e = '';
        const pf = p(t, 50.2, 51);
        e += ln(XM(MU), 134, XM(MU), 306, { stroke: C.B, sw: 2.4, da: '6 4', op: pf }) + tx(XM(MU), 124, '*μ*: un numero fisso', { size: 21, fill: C.B, op: pf, ...halo });
        rows.forEach(([mv, y, t0], k) => {
          const u = p(t, t0, t0 + 1.2, E.io), lo = mv - PZ_HW, hi = mv + PZ_HW;
          if (u <= 0.004) return;
          e += ln(XM(mv), y, XM(mv - PZ_HW * u), y, { stroke: C.A, sw: 8, lc: 'round' }) + ln(XM(mv), y, XM(mv + PZ_HW * u), y, { stroke: C.A, sw: 8, lc: 'round' });
          const cp = p(t, t0 + 0.9, t0 + 1.4);
          e += on(cp, ln(XM(lo), y - 12, XM(lo), y + 12, { stroke: C.ink, sw: 2.4, op: cp }) + ln(XM(hi), y - 12, XM(hi), y + 12, { stroke: C.ink, sw: 2.4, op: cp }));
          e += circ(XM(mv), y, 6.5, { fill: C.paper, stroke: C.ink, sw: 2.2, op: Math.min(1, u * 3) });
          e += on(cp, tx(XM(hi) + 14, y + 6, '[' + fm(lo, 2) + '; ' + fm(hi, 2) + ']', { size: 20, ta: 'start', op: cp }));
        });
        const q = vis(t, 57, 60.4, 0.5, 0.01);
        e += on(q, pills(343, [{ s: 'dati normali: copertura esatta 0,95', icon: 'ok', col: OK, op: q, u: p(t, 57.4, 58.1, E.lin) }]));
        o += g({ op: c5 }, e);
      }
      return o;
    },
  });

  /* ======================================================================
     6.22 · Che cosa vuol dire «livello 95%»: venti campioni di 25 clienti da una cassa con μ = 200 s e σ = 20 s.
     I dati sono simulati (seme LV_SEED): esattamente 19 intervalli su 20 contengono μ, il decimo no (M = 209,1).
     Se si cambia LV_SEED vanno riletti i numeri nei sottotitoli.
     ====================================================================== */
  const LV_N = 25, LV_S = 20, LV_MU = 200, LV_SIG = 20, LV_HW = 7.84, LV_SEED = 55 * 1000003;
  const lvData = once(() => {
    const X = [], M = [];
    for (let i = 0; i < LV_S; i++) {
      const a = [];
      let sum = 0;
      for (let k = 0; k < LV_N; k++) {
        const u1 = rnd(LV_SEED + (i * LV_N + k) * 2) + 1e-12, u2 = rnd(LV_SEED + (i * LV_N + k) * 2 + 1);
        const x = LV_MU + LV_SIG * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
        a.push(x);
        sum += x;
      }
      X.push(a);
      M.push(sum / LV_N);
    }
    return { X, M };
  });
  const lvX = (v, s) => 320 + (v - LV_MU) * s; // secondi → x, con scala s pixel al secondo
  const lvT = (i) => (i === 0 ? 4.8 : i < 5 ? [0, 11, 12.1, 13.2, 14.3][i] : 15.4 + 0.55 * (i - 5)); // istante in cui compare la riga i
  const lvY = (i) => 108 + 11.2 * i;
  const LV_PK = [15, 16, 17, 18, 19, 20].map((k) => [k, binom(20, k, 0.95)]); // probabilità binomiali (20; 0,95)

  PV.add('livello95', {
    sec: '6.22',
    short: 'Che cosa vuol dire «livello 95%»',
    title: 'Che cosa vuol dire «livello 95%»: venti intervalli, uno sbaglia',
    alt: 'Animazione: venti campioni indipendenti di 25 clienti da una cassa con μ = 200 s e σ = 20 s; per ciascuno si calcola l’intervallo al 95% con σ nota (media più o meno 7,84 s). La linea tratteggiata è il valore vero μ: 19 intervalli la contengono e uno, evidenziato, no. Il 95% descrive il procedimento, non il singolo intervallo: «con probabilità 95% μ sta in questo intervallo» è sbagliato, perché μ è fisso. Con 20 intervalli indipendenti il numero di quelli che contengono μ è binomiale di parametri 20 e 0,95: 19 ha probabilità 0,377, 20 ha 0,358, 18 ha 0,189.',
    dur: 58,
    poster: 28,
    chap: [[0, 'Venti campioni, venti intervalli'], [32, 'Che cosa dice il 95%'], [46, 'Quanti sbagliano: la binomiale']],
    caps: [
      [0, 'Una cassa con *μ* = 200 s e *σ* = 20 s. Prendo 25 clienti e ne misuro il tempo medio di servizio.'],
      [6.5, 'Da questo campione costruisco l’intervallo al 95%: la media più o meno 7,84 secondi.'],
      [12, 'Ripeto con altri campioni di 25 clienti: ogni volta media e intervallo cambiano, la linea tratteggiata no.'],
      [20, 'Dopo venti campioni, 19 intervalli contengono *μ* e uno no: è l’esito più probabile.'],
      [26.5, 'Non è un difetto: in media uno su venti sbaglia, ed è proprio ciò che significa «95%».'],
      [32, 'Sbagliato: «con probabilità 95% *μ* sta in [204,16; 219,84]». *μ* è fisso: o c’è o non c’è, e tu non sai quale.'],
      [39, 'Giusto: ho ottenuto questo intervallo con un procedimento che contiene *μ* nel 95% dei campioni possibili.'],
      [46, 'Con 20 campioni indipendenti, il numero di intervalli che contengono *μ* è binomiale di parametri 20 e 0,95.'],
      [52.5, '19 ha probabilità 0,377, 20 ha 0,358 e 18 ha 0,189.'],
    ],
    frame(t) {
      const D = lvData();
      let o = heading(t, 0.2, 31.4, 'Venti campioni, venti intervalli', 'cassa con *μ* = 200 s, *σ* = 20 s; ogni campione ha 25 clienti') + heading(t, 32.2, 45.6, 'Che cosa vuol dire «livello 95%»', 'il 95% riguarda il procedimento, non un intervallo') + heading(t, 46.4, 58.4, 'Quanti intervalli sbagliano?', 'numero di intervalli su 20 che contengono *μ*');

      /* ---- capitolo 1: un campione, poi venti ---- */
      const c1 = 1 - p(t, 31.6, 32.4);
      if (c1 > 0.004) {
        let a = '';
        const zm = p(t, 5.8, 8.2, E.io), s = lerp(3.2, 11.25, zm);
        /* l'asse dei secondi (si ingrandisce con lo zoom) */
        const ax = p(t, 0.3, 1.1), step = s < 6 ? 20 : 10;
        a += ln(62, 336, 578, 336, { stroke: C.soft, sw: 1.6, op: ax });
        for (let v = 120; v <= 280; v += 10) {
          const x = lvX(v, s);
          if (x < 66 || x > 574) continue;
          a += ln(x, 336, x, 341, { stroke: C.soft, sw: 1.4, op: ax });
          if (v % step === 0) a += lb(x, 358, v, { op: ax });
        }
        /* μ: la linea tratteggiata */
        const mu = p(t, 1.4, 2.2);
        a += ln(320, 100, 320, 336, { stroke: C.ink, sw: 2, da: '6 4', so: 0.85, op: mu }) + tx(320, 94, '*μ* = 200 s', { size: 20, op: mu, ...halo });
        /* il primo campione: 25 clienti, la media, l'intervallo */
        const sw0 = (1 - p(t, 6.2, 7.6)) * p(t, 0.6, 1.2);
        if (sw0 > 0.004) {
          D.X[0].forEach((v, k) => {
            const u = p(t, 0.8 + 0.1 * k, 1.5 + 0.1 * k, E.back);
            if (u > 0.004) a += circ(lvX(v, s), 196 + 40 * rnd(901 + k), 4.6 * Math.min(1, u), { fill: C.A, fo: 0.75, stroke: C.paper, sw: 1.2, op: sw0 });
          });
        }
        const mm0 = p(t, 3.6, 4.6) * (1 - p(t, 6.2, 7.2));
        if (mm0 > 0.004) a += ln(lvX(D.M[0], s), 162, lvX(D.M[0], s), 252, { stroke: C.hi, sw: 3, op: mm0 }) + tx(lvX(D.M[0], s), 154, 'media ' + fm(D.M[0], 1), { size: 20, op: mm0, ...halo });
        /* le venti righe */
        let shown = 0, hits = 0;
        for (let i = 0; i < LV_S; i++) {
          const t0 = lvT(i);
          if (t < t0) continue;
          const m = D.M[i], hit = Math.abs(m - LV_MU) <= LV_HW, col = hit ? C.A : NO;
          const u = p(t, t0, t0 + 0.55, E.out), y = i === 0 ? lerp(270, lvY(0), p(t, 8, 9.2, E.io)) : lvY(i);
          if (u > 0.5) { shown++; if (hit) hits++; }
          a += ln(lvX(m - LV_HW * u, s), y, lvX(m + LV_HW * u, s), y, { stroke: col, sw: i === 0 ? 5 : 4, lc: 'round' });
          a += ln(lvX(m - LV_HW, s), y - 5, lvX(m - LV_HW, s), y + 5, { stroke: col, sw: 2, op: p(u, 0.6, 1) }) + ln(lvX(m + LV_HW, s), y - 5, lvX(m + LV_HW, s), y + 5, { stroke: col, sw: 2, op: p(u, 0.6, 1) });
          a += circ(lvX(m, s), y, i === 0 ? 4.6 : 3.4, { fill: C.paper, stroke: C.ink, sw: 1.6, op: Math.min(1, u * 2) });
          if (!hit) {
            const hl = p(t, 23.2, 24.2) * (1 - p(t, 31, 31.6));
            a = rect(62, y - 6.5, 538, 13, { fill: C.hi, fo: 0.3 * hl, rx: 3 }) + a;
            a += on(hl, tx(68, y + 5.5, 'non contiene *μ*', { size: 17, ta: 'start', ff: SANS, fill: NO, op: hl, ...halo }));
          }
        }
        /* il contatore */
        const ct = p(t, 9.2, 10);
        a += on(ct, tx(628, 94, 'contengono *μ*: ' + hits + ' su ' + shown, { size: 20, ta: 'end', op: ct, ...halo }));
        o += g({ op: c1 }, a);
      }

      /* ---- capitolo 2: la frase sbagliata e quella giusta ---- */
      const c2 = p(t, 32, 32.8) * (1 - p(t, 45.8, 46.4));
      if (c2 > 0.004) {
        let b = '';
        const w = p(t, 32.2, 33), r = p(t, 39, 40);
        b += rect(40, 90, 560, 128, { rx: 8, fill: C.paper, stroke: NO, sw: 2, op: w }) + rect(40, 230, 560, 106, { rx: 8, fill: C.paper, stroke: OK, sw: 2, op: r });
        b += cross(70, 122, 26, p(t, 32.8, 33.6), { sw: 3.6 }) + on(w, tx(92, 129, '«Con probabilità 95% *μ* sta in [204,16; 219,84]»', { size: 22, ta: 'start', op: w }));
        /* l'intervallo e i due posti possibili per μ: dentro o fuori, non lo so */
        const XM = (v) => 320 + (v - 212) * 9, ya = 176, wi = p(t, 34.4, 35.4);
        let m = ln(XM(204.16), ya, XM(219.84), ya, { stroke: C.hi, sw: 7, lc: 'round' }) + ln(XM(204.16), ya - 10, XM(204.16), ya + 10, { stroke: C.ink, sw: 2.2 }) + ln(XM(219.84), ya - 10, XM(219.84), ya + 10, { stroke: C.ink, sw: 2.2 });
        const g1 = p(t, 35.6, 36.4), g2 = p(t, 36.4, 37.2);
        m += ln(XM(208), ya - 18, XM(208), ya + 14, { stroke: C.B, sw: 2.2, da: '5 4', op: g1 }) + ln(XM(226), ya - 18, XM(226), ya + 14, { stroke: C.B, sw: 2.2, da: '5 4', op: g2 }) + on(g1, tx(XM(208), ya - 24, '*μ*?', { size: 20, fill: C.B, op: g1 })) + on(g2, tx(XM(226), ya - 24, '*μ*?', { size: 20, fill: C.B, op: g2 }));
        const nt = p(t, 37.4, 38.2);
        m += on(nt, tx(320, 206, '*μ* è fisso: o sta dentro o sta fuori, e non so quale', { size: 18, fill: C.soft, ff: SANS, op: nt }));
        b += g({ op: wi }, m);
        b += check(70, 262, 26, p(t, 39.6, 40.4), { sw: 4 }) + on(r, tx(92, 268, '«Ho ottenuto [204,16; 219,84] con un procedimento', { size: 21, ta: 'start', op: r }) + tx(92, 296, 'che contiene *μ* nel 95% dei campioni possibili»', { size: 21, ta: 'start', op: p(t, 40.6, 41.6) }));
        const pr = p(t, 42.4, 43.2);
        b += on(pr, tx(92, 324, 'il 95% descrive il procedimento, non un singolo intervallo', { size: 18, ta: 'start', ff: SANS, fill: C.soft, op: pr }));
        o += g({ op: c2 }, b);
      }

      /* ---- capitolo 3: la binomiale ---- */
      const c3 = p(t, 46.2, 46.9);
      if (c3 > 0.004) {
        let e = '';
        const BX = (k) => 112 + 62 * (k - 15), base = 292, K = 397;
        e += ln(110, base, 520, base, { stroke: C.soft, sw: 1.6 });
        LV_PK.forEach(([k, pk], i) => {
          const u = p(t, 47 + 0.4 * i, 47.9 + 0.4 * i, E.out), h = K * pk * u, hot = k === 19;
          e += rect(BX(k) - 20, base - h, 40, h, { rx: 2, fill: hot ? C.hi : C.A, fo: hot ? 0.95 : 0.75 }) + lb(BX(k), base + 22, k, { op: c3 });
          const lt = { 19: 52.9, 20: 54.1, 18: 55 }[k], lv = lt ? p(t, lt, lt + 0.7) : 0;
          e += on(lv, tx(BX(k), base - h - 10, fm(pk, 3), { size: 22, op: lv, ...halo }));
        });
        const ob = p(t, 50.8, 51.6);
        e += on(ob, tx(BX(19), base + 46, 'il nostro esito', { size: 17, ff: SANS, fill: C.soft, op: ob }));
        const mm = p(t, 51.6, 52.4);
        e += on(mm, tx(628, 168, 'in media', { size: 20, ta: 'end', fill: C.soft, op: mm }) + tx(628, 194, '20 · 0,95 = 19', { size: 22, ta: 'end', op: mm }));
        o += g({ op: c3 }, e);
      }
      return o;
    },
  });

  /* ======================================================================
     6.23 · Quando σ non è noto: l'intervallo t. Nove clienti, M_9 = 212 s, S = 24 s, errore standard stimato 8 s,
     t_{8; 0,975} = 2,306, semi-ampiezza 18,45 s, intervallo [193,55; 230,45]; con 1,96: [196,32; 227,68] (copertura 91%).
     La densità t_8 è c (1 + x²/8)^{-9/2}; le coperture 90%, 93%, 94% (dati esponenziali) sono quelle del testo.
     ====================================================================== */
  const T8C = (3.5 * 2.5 * 1.5 * 0.5 * Math.sqrt(Math.PI)) / (Math.sqrt(8 * Math.PI) * 6);
  const t8pdf = (x) => T8C * Math.pow(1 + (x * x) / 8, -4.5);
  const TD_Q = 2.306, TD_SE = 8, TD_M = 212;
  const tdData = once(() => { // nove tempi con media 212 e scarto campionario 24
    const z = [-1.45, -0.95, -0.6, -0.25, 0.05, 0.3, 0.6, 1.0, 1.3], m = z.reduce((a, b) => a + b, 0) / 9;
    const sd = Math.sqrt(z.reduce((a, b) => a + (b - m) ** 2, 0) / 8);
    return z.map((v) => TD_M + (24 * (v - m)) / sd);
  });
  const TDX = (v) => 320 + (v - 212) * 5.2; // secondi → x (scene A e C)
  const TBX = (z) => 320 + 62 * z, TBB = 262, TBH = 270; // scena delle campane: z → x, base, altezza per unità di densità
  const tdCurve = (fn, z0, z1, n = 90) => {
    let d = '';
    for (let i = 0; i <= n; i++) {
      const z = z0 + ((z1 - z0) * i) / n;
      d += (i ? 'L' : 'M') + f(TBX(z)) + ' ' + f(TBB - TBH * fn(z));
    }
    return d;
  };
  const tdArea = (fn, z0, z1) => tdCurve(fn, z0, z1, 50) + `L${f(TBX(z1))} ${TBB}L${f(TBX(z0))} ${TBB}Z`;

  PV.add('intervallot', {
    sec: '6.23',
    short: 'Quando σ non è noto: la t',
    title: 'Quando σ non è noto: l’intervallo t, più largo di quello con la normale',
    alt: 'Animazione: nove clienti danno M = 212 s e S = 24 s, errore standard stimato 24/√9 = 8 s. Il pivot (M − μ)/(S/√n) ha legge t di Student con 8 gradi di libertà, simile alla normale ma con code più pesanti: per tenere 0,95 al centro il quantile sale da 1,96 a 2,306 (con 1,96 ci sarebbe solo il 91%). L’intervallo è 212 ± 2,306 × 8 = [193,55; 230,45], più largo di [196,32; 227,68], che sarebbe troppo stretto. Con dati esponenziali un intervallo t al 95% copre in realtà circa il 90% con n = 10, il 93% con n = 30 e il 94% con n = 100.',
    dur: 58,
    poster: 33.5,
    chap: [[0, 'σ non è noto: uso S'], [13, 'La legge t'], [36, 'L’intervallo t è più largo'], [48.5, 'Se i dati non sono normali']],
    caps: [
      [0, 'Ora *σ* non è noto: il lettore di codici a barre è nuovo e i vecchi registri non valgono più. Su 9 clienti: *M*_9 = 212 s, *S* = 24 s.'],
      [8, 'Al posto di *σ* uso *S*: l’errore standard stimato è 24/√9 = 8 s.'],
      [13, 'Il pivot (*M*_n − *μ*)/(*S*/√*n*) non è più normale: ha legge *t* di Student con *n* − 1 = 8 gradi di libertà.'],
      [20, 'La *t* assomiglia alla normale ma ha code più pesanti: più probabilità lontano dal centro.'],
      [26, 'Per tenere 0,95 al centro la fascia si allarga: *t*_{8; 0,975} = 2,306 invece di 1,96.'],
      [32, 'Con 1,96 e dati normali ci sarebbe solo il 91% al centro.'],
      [36, 'L’intervallo: 212 ± 2,306 × 8 = 212 ± 18,45, cioè [193,55; 230,45].'],
      [41, 'Con 1,96 avrei [196,32; 227,68]: troppo stretto. Il prezzo di non conoscere *σ* è un intervallo più largo.'],
      [48.5, 'Con dati esponenziali, molto asimmetrici, un intervallo *t* al 95% copre circa il 90% con *n* = 10, il 93% con *n* = 30, il 94% con *n* = 100.'],
    ],
    frame(t) {
      const X = tdData();
      let o = heading(t, 0.2, 12.6, 'Quando *σ* non è noto', 'tempo di servizio: 9 clienti, *M*_9 = 212 s, *S* = 24 s') + heading(t, 13.1, 35.6, 'La legge *t* di Student', 'il pivot con *S* ha legge *t*_{n−1}: qui 8 gradi di libertà') + heading(t, 36.1, 48.1, 'L’intervallo con la *t*', '*M*_9 = 212 s, errore standard stimato 8 s') + heading(t, 48.6, 58.4, 'Dati non normali', 'dati esponenziali: copertura vera di un intervallo *t* al 95%');

      /* ---- scena A: nove clienti, M e S ---- */
      const sA = 1 - p(t, 12.6, 13.3);
      if (sA > 0.004) {
        let a = ln(TDX(160), 262, TDX(264), 262, { stroke: C.soft, sw: 1.6 });
        for (let v = 160; v <= 260; v += 20) a += ln(TDX(v), 262, TDX(v), 267, { stroke: C.soft, sw: 1.4 }) + lb(TDX(v), 286, v);
        a += tx(TDX(264) + 4, 286, 's', { size: 20, ta: 'start', ff: SANS, fill: C.soft });
        X.forEach((v, k) => {
          const u = p(t, 0.8 + 0.3 * k, 1.4 + 0.3 * k, E.back);
          if (u > 0.004) a += circ(TDX(v), 262 - 10 * u, 6 * Math.min(1, u), { fill: C.A, fo: 0.85, stroke: C.paper, sw: 1.4 });
        });
        const mk = p(t, 3.8, 4.6);
        a += on(mk, ln(TDX(212), 226, TDX(212), 274, { stroke: C.hi, sw: 3.4, op: mk }) + tx(TDX(212), 216, '*M*_9 = 212 s', { size: 21, op: mk, ...halo }));
        const sb = p(t, 5.2, 6.2);
        if (sb > 0.004) {
          const y = 186, x0 = TDX(188), x1 = TDX(236);
          a += g({ op: sb }, ln(x0, y, x1, y, { stroke: C.B, sw: 3 }) + ln(x0, y - 8, x0, y + 8, { stroke: C.B, sw: 3 }) + ln(x1, y - 8, x1, y + 8, { stroke: C.B, sw: 3 }) + tx(x1 + 8, y + 6, '*S* = 24 s', { size: 21, ta: 'start', fill: C.B }));
        }
        const se = p(t, 8.4, 9.6);
        if (se > 0.004) {
          const y = 142, x0 = TDX(204), x1 = TDX(220);
          a += g({ op: se }, ln(x0, y, x1, y, { stroke: C.C, sw: 4 }) + ln(x0, y - 8, x0, y + 8, { stroke: C.C, sw: 3 }) + ln(x1, y - 8, x1, y + 8, { stroke: C.C, sw: 3 }) + tx(320, y - 16, 'errore standard stimato: *S*/√*n* = 24/√9 = 8 s', { size: 21, fill: C.C }));
        }
        o += g({ op: sA }, a);
      }

      /* ---- scena B: la t contro la normale, il quantile 2,306 ---- */
      const sB = p(t, 12.8, 13.5) * (1 - p(t, 35.6, 36.3));
      if (sB > 0.004) {
        let b = ln(62, TBB, 578, TBB, { stroke: C.soft, sw: 1.6 });
        for (let z = -3; z <= 3; z++) b += lb(TBX(z), TBB + 22, z < 0 ? '−' + -z : z);
        const nu = p(t, 13.6, 15, E.io), tu = p(t, 15.2, 18.2, E.io);
        /* la normale tratteggiata, la t piena */
        b += path(tdCurve((z) => npdf(z), -4.4, 4.4), { stroke: C.soft, sw: 2.6, da: '6 5', lj: 'round', op: nu, ...{} });
        const ins = p(t, 20.6, 21.4) * (1 - p(t, 25.4, 26)), lab0 = nu * (1 - ins);
        b += on(lab0, tx(TBX(2.9), TBB - 62, 'normale', { size: 20, ta: 'start', fill: C.soft, op: lab0, ...halo }));
        if (tu > 0.004) {
          b += path(tdCurve(t8pdf, -4.4, 4.4), { stroke: C.A, sw: 3.6, lj: 'round', ...draw(tu) });
          b += on(tu, tx(TBX(-2.9), TBB - 62, '*t*, 8 g.d.l.', { size: 20, ta: 'end', fill: C.A, op: p(t, 17, 18), ...halo }));
        }
        /* le code pesanti: le code oltre ±1,96 sotto la t */
        const cd = p(t, 20.4, 21.4) * (1 - p(t, 26, 27));
        if (cd > 0.004) {
          b += path(tdArea(t8pdf, 1.96, 4.4), { fill: C.B, fo: 0.45 * cd, stroke: 'none' }) + path(tdArea(t8pdf, -4.4, -1.96), { fill: C.B, fo: 0.45 * cd, stroke: 'none' });
          b += tx(TBX(3.15), TBB - 28, 'code più', { size: 19, ta: 'middle', fill: C.B, op: cd, ...halo }) + tx(TBX(3.15), TBB - 8, 'pesanti', { size: 19, ta: 'middle', fill: C.B, op: cd, ...halo });
          b += tx(TBX(-3.15), TBB - 28, 'code più', { size: 19, ta: 'middle', fill: C.B, op: cd, ...halo }) + tx(TBX(-3.15), TBB - 8, 'pesanti', { size: 19, ta: 'middle', fill: C.B, op: cd, ...halo });
        }
        /* ingrandimento della coda destra: la t sta sopra la normale */
        if (ins > 0.004) {
          const IX = (z) => 450 + (z - 2.2) * 74.5, IB = 196, IK = 1500;
          let dt = '', dn = '', ar = '';
          const pts = [];
          for (let i = 0; i <= 40; i++) {
            const z = 2.2 + (2.2 * i) / 40;
            dt += (i ? 'L' : 'M') + f(IX(z)) + ' ' + f(IB - IK * t8pdf(z));
            dn += (i ? 'L' : 'M') + f(IX(z)) + ' ' + f(IB - IK * npdf(z));
            pts.push(f(IX(z)) + ' ' + f(IB - IK * npdf(z)));
          }
          ar = dt + 'L' + pts.slice().reverse().join('L') + 'Z';
          b += g({ op: ins }, rect(442, 106, 176, 100, { rx: 6, fill: C.paper, stroke: C.soft, sw: 1.4 }) + path(ar, { fill: C.B, fo: 0.4, stroke: 'none' }) + path(dn, { stroke: C.soft, sw: 2.4, da: '5 4' }) + path(dt, { stroke: C.A, sw: 3 }) + ln(450, IB, 612, IB, { stroke: C.soft, sw: 1.4 }) + tx(530, 124, 'la coda ingrandita', { size: 17, ff: SANS, fill: C.soft }));
        }
        /* le linee a ±1,96 (normale) */
        const l196 = p(t, 14.4, 15.4);
        for (const zz of [-1.96, 1.96]) b += ln(TBX(zz), TBB, TBX(zz), 170, { stroke: C.soft, sw: 2, da: '4 4', op: l196 });
        b += on(l196, tx(TBX(1.96) - 4, 164, '1,96', { size: 20, ta: 'end', fill: C.soft, op: l196 }) + tx(TBX(-1.96) + 4, 164, '−1,96', { size: 20, ta: 'start', fill: C.soft, op: l196 }));
        /* la fascia a ±2,306 sotto la t: 0,95 */
        const qb = p(t, 26.4, 27.8) * (1 - p(t, 31.6, 32.4));
        if (qb > 0.004) {
          b += path(tdArea(t8pdf, -TD_Q, TD_Q), { fill: C.hi, fo: 0.4 * qb, stroke: 'none' });
          for (const zz of [-TD_Q, TD_Q]) b += ln(TBX(zz), TBB, TBX(zz), 138, { stroke: C.hi, sw: 3, op: qb });
          b += tx(TBX(TD_Q) + 8, 136, '2,306', { size: 21, ta: 'start', op: qb, ...halo }) + tx(TBX(-TD_Q) - 8, 136, '−2,306', { size: 21, ta: 'end', op: qb, ...halo });
          b += tx(320, TBB - 70, '0,95', { size: 30, op: qb });
        }
        /* con 1,96 il centro vale solo il 91% */
        const sn = p(t, 32.4, 33.6);
        if (sn > 0.004) {
          b += path(tdArea(t8pdf, -1.96, 1.96), { fill: NO, fo: 0.34 * sn, stroke: 'none' });
          b += tx(320, TBB - 70, '91%', { size: 32, fill: NO, op: sn });
        }
        o += g({ op: sB }, b);
      }

      /* ---- scena C: l'intervallo t e quello con 1,96 ---- */
      const sC = p(t, 35.8, 36.5) * (1 - p(t, 48, 48.7));
      if (sC > 0.004) {
        let c = ln(TDX(160), 300, TDX(264), 300, { stroke: C.soft, sw: 1.6 });
        for (let v = 160; v <= 260; v += 20) c += ln(TDX(v), 300, TDX(v), 305, { stroke: C.soft, sw: 1.4 }) + lb(TDX(v), 324, v);
        c += circ(TDX(212), 300, 6.5, { fill: C.A, stroke: C.paper, sw: 1.8 });
        const rowA = p(t, 37, 39, E.io), rowB = p(t, 41, 43, E.io);
        /* riga A: 212 ± 2,306 × 8 */
        const hA = 18.448 * rowA;
        c += ln(TDX(212 - hA), 150, TDX(212 + hA), 150, { stroke: C.hi, sw: 8, lc: 'round' });
        const eA = p(t, 38.6, 39.4);
        c += on(eA, ln(TDX(193.552), 138, TDX(193.552), 162, { stroke: C.ink, sw: 2.4, op: eA }) + ln(TDX(230.448), 138, TDX(230.448), 162, { stroke: C.ink, sw: 2.4, op: eA }) + tx(TDX(193.552), 186, '193,55', { size: 21, op: eA }) + tx(TDX(230.448), 186, '230,45', { size: 21, op: eA }));
        c += on(rowA, tx(320, 118, '212 ± 2,306 × 8 = 212 ± 18,45', { size: 22, op: p(t, 37.4, 38.2) }));
        /* riga B: con 1,96 */
        const hB = 15.68 * rowB;
        if (rowB > 0.004) {
          c += ln(TDX(212 - hB), 246, TDX(212 + hB), 246, { stroke: NO, sw: 7, lc: 'round', op: 0.9 });
          const eB = p(t, 42.4, 43.2);
          c += on(eB, ln(TDX(196.32), 234, TDX(196.32), 258, { stroke: C.ink, sw: 2.4, op: eB }) + ln(TDX(227.68), 234, TDX(227.68), 258, { stroke: C.ink, sw: 2.4, op: eB }) + tx(TDX(196.32), 282, '196,32', { size: 21, op: eB }) + tx(TDX(227.68), 282, '227,68', { size: 21, op: eB }));
          c += on(rowB, tx(320, 222, 'con 1,96: 212 ± 15,68', { size: 22, op: p(t, 41.4, 42.2) }));
          const tg = p(t, 44, 44.8);
          c += on(tg, tx(TDX(227.68) + 40, 252, 'troppo stretto', { size: 21, ta: 'start', fill: NO, op: tg }));
        }
        o += g({ op: sC }, c);
      }

      /* ---- scena D: la copertura vera con dati esponenziali ---- */
      const sD = p(t, 48.2, 48.9);
      if (sD > 0.004) {
        let d = '';
        const DX = [190, 320, 450], DV = [90, 93, 94], DY = (c0) => 306 - 22 * (c0 - 88);
        d += ln(120, 306, 540, 306, { stroke: C.soft, sw: 1.6 }) + ln(120, 306, 120, 124, { stroke: C.soft, sw: 1.6 });
        for (const c0 of [88, 90, 92, 94, 96]) d += ln(116, DY(c0), 120, DY(c0), { stroke: C.soft, sw: 1.4 }) + lb(110, DY(c0) + 6, c0 + '%', { ta: 'end' });
        ['10', '30', '100'].forEach((n, i) => (d += tx(DX[i], 330, '*n* = ' + n, { size: 20 })));
        const nl = p(t, 49.8, 50.6);
        d += ln(120, DY(95), 540, DY(95), { stroke: C.ink, sw: 2, da: '7 5', so: 0.85, op: nl }) + on(nl, tx(150, DY(95) - 8, 'livello nominale 95%', { size: 20, ta: 'start', op: nl, ...halo }));
        DV.forEach((v, i) => {
          const u = p(t, 51 + 1.8 * i, 52.2 + 1.8 * i, E.back), vv = Math.max(0, Math.min(1, u));
          if (u <= 0.004) return;
          const y = lerp(306, DY(v), E.out(vv));
          d += ln(DX[i], y, DX[i], DY(95), { stroke: NO, sw: 2.4, da: '3 4', op: 0.8 * vv }) + circ(DX[i], y, 8.5, { fill: C.A, stroke: C.paper, sw: 2 });
          d += on(vv, tx(DX[i] + 16, DY(v) + 7, v + '%', { size: 24, ta: 'start', op: vv, ...halo }));
        });
        o += g({ op: sD }, d);
      }
      return o;
    },
  });

  /* --- fine delle clip --- */
})();
