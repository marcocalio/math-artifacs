/* regia.js — disegna il fotogramma del videocorso al secondo T (nessuno stato fra un fotogramma e l'altro).
   VC.carica(tempi) prepara le scene; VC.disegna(T) le mette in posa e restituisce una chiave: chiave uguale = fotogramma uguale. */
(() => {
  const h = PV.h, $ = (s, r = document) => r.querySelector(s);
  const BOX = { def: ['Definizione', '#1F6FB2', '#EAF2FA'], teo: ['Teorema', '#8A6400', '#FBF4DF'], dim: ['Dimostrazione', '#53637A', '#F0F3F7'], es: ['Esempio', '#2C6B4E', '#E9F3ED'], att: ['Attenzione', '#AE372B', '#FAEDEB'], idea: ['L’idea', '#8E5BB5', '#F4EEF9'], nota: ['Nota', '#53637A', '#F0F3F7'], ric: ['Da ricordare', '#AE372B', '#FDF6E3'] };
  let D = null, els = [], errori = [];
  const tex = (s, display) => { try { return katex.renderToString(s, { displayMode: !!display, throwOnError: true, strict: false }); } catch (e) { errori.push('formula: ' + s + ' — ' + e.message); return s; } };
  const testo = (s) => s.split(/(\$[^$]+\$)/).map((x) => (x[0] === '$' && x.length > 2 ? tex(x.slice(1, -1)) : x)).join('');
  const num = (v) => String(Math.round(v * 1000) / 1000).replace('.', ',').replace('-', '−');

  /* [barre] 0:0.25 1:0.5 2:0.25 | evidenzia 1,2      altezze = numeri; etichette libere (senza spazi: usa _) */
  function barre(arg) {
    const [a, ...op] = arg.split('|').map((x) => x.trim());
    const hi = new Set(), o = {};
    op.forEach((x) => { const m = /^evidenzia\s+(.*)$/.exec(x); if (m) m[1].split(',').forEach((y) => hi.add(y.trim())); if (x === 'senza valori') o.sv = 1; });
    const it = a.split(/\s+/).map((x) => { const k = x.lastIndexOf(':'); return [x.slice(0, k), parseFloat(x.slice(k + 1).replace(',', '.'))]; });
    if (it.some((x) => !Number.isFinite(x[1]))) { errori.push('barre: ' + arg); return ''; }
    const W = 1000, H = 300, M = Math.max(...it.map((x) => x[1])), w = Math.min(110, (W - 40) / it.length), x0 = (W - w * it.length) / 2;
    let s = `<line x1="${x0 - 14}" x2="${x0 + w * it.length + 14}" y1="250" y2="250" stroke="#53637A" stroke-width="2"/>`;
    it.forEach(([l, v], i) => {
      const x = x0 + i * w, hh = (v / M) * 205;
      s += `<rect x="${x + w * 0.12}" y="${250 - hh}" width="${w * 0.76}" height="${hh}" rx="3" fill="${hi.has(l) ? '#CC6A00' : '#1F6FB2'}" fill-opacity=".85"/><text x="${x + w / 2}" y="280" font-size="${Math.min(24, w * 0.5)}" text-anchor="middle">${l.replace(/_/g, ' ')}</text>`;
      if (!o.sv && w > 38) s += `<text x="${x + w / 2}" y="${242 - hh}" font-size="${Math.min(21, w * 0.34)}" text-anchor="middle">${num(v)}</text>`;
    });
    return `<svg class="gr" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${s}</svg>`;
  }
  /* [grafico] -4 4 | Math.exp(-x*x/2)/2.5066 | area -1 1 | segna 0:μ 1:μ+σ    una o più funzioni di x, area sotto la prima, tacche */
  function grafico(arg) {
    const p = arg.split('|').map((x) => x.trim()), [a, b] = p[0].split(/\s+/).map(Number), COL = ['#1F6FB2', '#CC6A00', '#8E5BB5'];
    const fs = [], aree = []; let tac = [], ymax = null, scal = false;
    for (const x of p.slice(1)) {
      let m;
      if ((m = /^area\s+(\S+)\s+(\S+)$/.exec(x))) aree.push([+m[1], +m[2]]);
      else if ((m = /^segna\s+(.*)$/.exec(x))) tac = m[1].split(/\s+/).map((y) => { const k = y.indexOf(':'); return k < 0 ? [+y, num(+y)] : [+y.slice(0, k), y.slice(k + 1).replace(/_/g, ' ')]; });
      else if ((m = /^ymax\s+(\S+)$/.exec(x))) ymax = +m[1];
      else if (x === 'scalini') scal = true;
      else { try { const fn = new Function('x', 'return (' + x + ')'); fn(a); fs.push(fn); } catch (e) { errori.push('grafico: ' + x + ' — ' + e.message); } }
    }
    const W = 1000, H = 300, N = 600, X = (x) => 40 + ((x - a) / (b - a)) * 920;
    const val = fs.map((f) => Array.from({ length: N + 1 }, (_, i) => { const x = a + ((b - a) * i) / N, y = f(x); return [x, Number.isFinite(y) ? y : 0]; }));
    const M = ymax || Math.max(...val.flat().map((v) => v[1])) * 1.06, m0 = Math.min(0, ...val.flat().map((v) => v[1])), Y = (y) => 250 - ((Math.min(y, M) - m0) / (M - m0)) * 230;
    if (!Number.isFinite(M) || !fs.length) { errori.push('grafico vuoto: ' + arg); return ''; }
    let s = '';
    for (const [u, v] of aree) { const q = val[0].filter(([x]) => x >= u - 1e-9 && x <= v + 1e-9); if (q.length) s += `<path d="M${X(q[0][0])} ${Y(0)} ${q.map(([x, y]) => `L${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('')} L${X(q[q.length - 1][0])} ${Y(0)}Z" fill="#E0A800" fill-opacity=".42"/>`; }
    s += `<line x1="30" x2="970" y1="${Y(0)}" y2="${Y(0)}" stroke="#53637A" stroke-width="2"/>`;
    if (a < 0 && b > 0) s += `<line x1="${X(0)}" x2="${X(0)}" y1="14" y2="${Y(0)}" stroke="#53637A" stroke-width="1" stroke-dasharray="4 5"/>`;
    val.forEach((v, k) => { let d = ''; v.forEach(([x, y], i) => { const salto = scal && i && Math.abs(y - v[i - 1][1]) > (M - m0) * 0.015; d += `${i && !salto ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`; }); s += `<path d="${d}" fill="none" stroke="${COL[k % 3]}" stroke-width="3.4" stroke-linejoin="round"/>`; });
    tac.forEach(([x, l]) => { s += `<line x1="${X(x)}" x2="${X(x)}" y1="${Y(0) - 6}" y2="${Y(0) + 6}" stroke="#16233A" stroke-width="2"/><text x="${X(x)}" y="${Y(0) + 31}" font-size="23" text-anchor="middle">${l}</text>`; });
    return `<svg class="gr" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${s}</svg>`;
  }

  function riga(tipo, cont, scena) {
    const el = document.createElement('div');
    el.className = 'r';
    if (tipo === 'f') { el.classList.add('f'); el.innerHTML = tex(cont, true); }
    else if (tipo === 'li') { el.classList.add('li'); el.innerHTML = testo(cont); }
    else if (tipo === 'tab') {
      const rr = cont.split('//').map((r) => r.split('|').map((c) => testo(c.trim())));
      el.innerHTML = '<table>' + rr.map((r, i) => '<tr>' + r.map((c) => (i ? `<td>${c}</td>` : `<th>${c}</th>`)).join('') + '</tr>').join('') + '</table>';
    } else if (tipo === 'barre') el.innerHTML = barre(cont);
    else if (tipo === 'grafico') el.innerHTML = grafico(cont);
    else if (tipo === 'fig') {
      const s = D.figure[cont];
      if (!s) errori.push('figura inesistente: ' + cont); else { el.innerHTML = s; const v = $('svg', el), [, , w, hh] = v.getAttribute('viewBox').split(/\s+/).map(Number), k = Math.min(1100 / w, 430 / hh); el.classList.add('figura'); v.style.cssText = `max-width:none;width:${w * k}px;height:${hh * k}px`; }
    } else if (BOX[tipo.split(':')[0]]) {
      const [k, ...n] = tipo.split(':'), [nome, c, v] = BOX[k];
      el.classList.add('box'); el.style.setProperty('--c', c); el.style.setProperty('--v', v);
      el.innerHTML = `<span class="capo">${(n.length ? n.join(':').trim() : nome).replace(/[α-ω]/g, '<span style="text-transform:none">$&</span>')}</span>` + testo(cont);
    } else { if (tipo) errori.push('tipo di riga sconosciuto: ' + tipo); el.innerHTML = testo(cont); }
    return el;
  }

  function carica(d) {
    D = d; errori = []; els = [];
    $('#libro').textContent = d.css;
    const box = $('#scene'); box.innerHTML = '';
    d.scene.forEach((s, k) => {
      const e = document.createElement(s.tipo === 'clip' ? 'figure' : 'div');
      e.className = 'scena ' + (s.tipo === 'clip' ? 'pv clip' : s.tipo === 'lav' ? 'lav' : 'sez');
      box.appendChild(e);
      if (s.tipo === 'sez') e.innerHTML = `<div class="n">${s.num}</div><div class="t">${s.titolo}</div>${s.sotto ? `<div class="s">${s.sotto}</div>` : ''}`;
      if (s.tipo === 'clip') { e.innerHTML = '<svg viewBox="0 0 640 360"></svg>'; if (!PV.videos[s.id]) errori.push('clip inesistente: ' + s.id); }
      if (s.tipo === 'lav') {
        e.innerHTML = `<h1>${testo(s.titolo)}</h1><div class="vetro"><div class="foglio"></div></div>`;
        const fo = $('.foglio', e), H = 566; let sc = 0;
        s.righe = [];
        s.blocchi.forEach((b) => {
          if (b.tipo !== undefined && b.cont) { const el = riga(b.tipo, b.cont, s); fo.appendChild(el); s.righe.push({ el, t0: b.t0 }); }
        });
        s.righe.forEach((r) => {
          const y1 = r.el.offsetTop + r.el.offsetHeight;
          r.dove = 'scena ' + k + ' (' + s.sez + ', «' + s.titolo + '»)';
          if (r.el.offsetHeight > H) errori.push(r.dove + ': riga più alta della lavagna (' + r.el.offsetHeight + ' px): dividila');
          const vt = $('.vetro', e).getBoundingClientRect(), larga = Array.from(r.el.querySelectorAll('.katex-html .base, table, svg')).some((q) => { const z = q.getBoundingClientRect(); return z.right > vt.right + 1 || z.left < vt.left - 1; }) || r.el.scrollWidth > r.el.clientWidth + 2; // .base e non .katex-html, che in una formula centrata è largo quanto la lavagna
          if (larga) errori.push(r.dove + ': riga troppo larga: ' + r.el.textContent.slice(0, 70));
          sc = Math.max(sc, y1 + 6 - H);
          if (sc > 0) { const su = s.righe.find((x) => x.el.offsetTop >= sc - 1); const giu = s.righe[s.righe.indexOf(su) - 1], alta = giu && giu.el.offsetHeight > 190 && giu.el.offsetTop + giu.el.offsetHeight - sc > giu.el.offsetHeight * 0.45; if (su && !alta) sc = Math.max(sc, su.el.offsetTop); } // si scorre a righe intere, tranne se quella che esce è una tabella o un grafico alti, ancora visibili per metà
          r.sc = Math.max(0, sc);
        });
        if ($('h1', e).offsetHeight > 60) errori.push('scena ' + k + ' (' + s.sez + '): titolo su due righe: ' + s.titolo);
      }
      els.push(e);
    });
    return document.fonts.ready.then(() => { document.body.offsetHeight; return errori; });
  }

  const q3 = (v) => Math.round(v * 200) / 200;
  let attiva = -1;
  function disegna(T) {
    let k = D.scene.length - 1;
    while (k > 0 && T < D.scene[k].t0) k--;
    const s = D.scene[k], e = els[k], t = T - s.t0;
    if (k !== attiva) { if (attiva >= 0) els[attiva].style.visibility = 'hidden'; e.style.visibility = 'visible'; attiva = k; $('#b1').textContent = `Capitolo ${D.cap}` + (s.sez ? ` · ${s.sez} ${s.sezTit}` : ` · ${D.titolo}`); $('#b2').textContent = s.sez ? `${s.sezN} di ${D.nSez}` : ''; }
    const op = q3(h.p(t, 0, 0.35) * (1 - (k < D.scene.length - 1 ? h.p(T, s.t1 - 0.25, s.t1) : 0)));
    e.style.opacity = op;
    const filo = Math.round((T / D.dur) * 1280); $('#filo').style.width = filo + 'px';
    let key = k + '|' + op + '|' + filo;
    if (s.tipo === 'clip') {
      let b = s.blocchi[0];
      for (const x of s.blocchi) if (T >= x.t0) b = x;
      const u = T - b.t0, lt = b.fine || u <= b.tot - b.coda ? Math.min(b.fermo, b.c0 + u * b.vel) : Math.min(b.c1 - 0.02, b.fermo + (u - b.tot + b.coda) * 1.4), svg = PV.videos[s.id].frame(Math.max(0, lt));
      if (svg !== s.ult) { $('svg', e).innerHTML = svg; s.ult = svg; s.nk = (s.nk || 0) + 1; }
      key += '|' + s.nk;
    } else if (s.tipo === 'lav') {
      let sc = 0, cur = -1;
      s.righe.forEach((r, i) => { const u = h.p(T, r.t0, r.t0 + 0.48, h.E.io); sc = h.lerp(sc, r.sc, u); if (T >= r.t0) cur = i; });
      s.righe.forEach((r, i) => {
        const a = q3(h.p(T, r.t0 + (r.sc > (i ? s.righe[i - 1].sc : 0) ? 0.2 : 0), r.t0 + 0.56)), next = s.righe[i + 1], dim = next ? q3(1 - 0.38 * h.p(T, next.t0, next.t0 + 0.24, h.E.lin)) : 1, o = q3(a * dim);
        r.el.style.opacity = o; r.el.style.transform = a < 1 ? `translateY(${(1 - a) * 14}px)` : 'none'; key += '|' + o;
      });
      sc = Math.round(sc * 2) / 2; $('.foglio', e).style.transform = `translateY(${-sc}px)`; key += '|' + sc;
    }
    return key;
  }
  window.VC = { carica, disegna };
})();
