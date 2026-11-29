/* Segnaposto: mette un segnaposto su una riga qualsiasi del testo, lo ricorda in un cookie (un anno, rinnovato a ogni apertura)
   e alla prossima apertura ci riporta lì. Una pagina = un cookie «sp-<nome della pagina>».
   Come si usa: pulsante in basso a destra, poi una linea rossa attraversa lo schermo; tocca una riga (oppure scorri finché la riga
   sta sulla linea) e premi «Metti qui». Si salvano la sezione, l'inizio della riga (regge anche se il testo cambia un poco) e il punto
   dentro la riga. Collaudo: tools/sp-chk.js. Nella pagina basta: <script src="assets/js/segnaposto.js" defer></script> */
(function () {
  'use strict';
  var wrap = document.querySelector('.wrap');
  if (!wrap) return;
  var NOME = 'sp-' + (location.pathname.split('/').pop().replace(/\.html$/, '') || 'indice');
  var RIGHE = 'p,li,h3,h4,summary,tr,pre,figcaption,figure,.formula,.calc';   // che cos'è «una riga»: il blocco più piccolo che contiene il punto
  var SALTA = 'a,button,summary,input,select,textarea,label,figure,svg';      // toccandoli non si sposta la linea
  var ICONA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg>';

  var norm = function (s) { return s.replace(/\s+/g, ' ').trim(); };
  var rif = function () { return Math.max(96, Math.round(innerHeight * 0.3)); };   // a che altezza dello schermo sta la riga del segnaposto

  /* ---- cookie */
  function leggi() {
    var m = document.cookie.match(new RegExp('(?:^|; )' + NOME + '=([^;]*)'));
    try { return m ? JSON.parse(decodeURIComponent(m[1])) : null; } catch (e) { return null; }
  }
  function scrivi(v) {
    document.cookie = NOME + '=' + (v ? encodeURIComponent(JSON.stringify(v)) : '') + '; path=/; SameSite=Lax' +
      (location.protocol === 'https:' ? '; Secure' : '') + '; max-age=' + (v ? 31536000 : 0);
    return !v || !!leggi();   // false: i cookie sono bloccati
  }

  /* ---- righe e sezioni */
  var sezioni = [].slice.call(wrap.querySelectorAll('[id^="s-"]'));   // titoli e riepiloghi, nell'ordine del testo
  function sezioneDi(e) {
    var s = null;
    for (var i = 0; i < sezioni.length; i++) {
      if (sezioni[i] === e || (sezioni[i].compareDocumentPosition(e) & 4)) s = sezioni[i]; else break;
    }
    return s;
  }
  function candidati(t, s) {   // le righe che cominciano con t, nella sezione s se ce ne sono, altrimenti in tutta la pagina
    var tutti = [].filter.call(wrap.querySelectorAll(RIGHE), function (e) { return norm(e.textContent).indexOf(t) === 0; });
    var q = s ? tutti.filter(function (e) { return sezioneDi(e) === s; }) : [];
    return q.length ? q : tutti;
  }
  function rigaA(y) {   // la riga che sta all'altezza y dello schermo (o la prima sotto)
    var r = wrap.getBoundingClientRect(), x = r.left + r.width / 2;
    for (var d = 0; d < 200; d += 8) {
      var e = document.elementFromPoint(x, y + d), b = e && e.closest(RIGHE);
      if (b && wrap.contains(b) && norm(b.textContent)) {
        var q = b.getBoundingClientRect();
        return { el: b, f: Math.max(0, Math.min(1, (y - q.top) / (q.height || 1))) };
      }
    }
    return null;
  }
  function dato(b) {   // che cosa si salva nel cookie
    var t = norm(b.el.textContent).slice(0, 60), s = sezioneDi(b.el);
    return { u: s ? s.id : '', t: t, k: Math.max(0, candidati(t, s).indexOf(b.el)), f: Math.round(b.f * 100) / 100 };
  }
  function trova(d) {   // dal cookie alla riga: { el, f } oppure null
    var s = d.u ? document.getElementById(d.u) : null, c = d.t ? candidati(d.t, s) : [];
    if (c.length) return { el: c[Math.min(d.k || 0, c.length - 1)], f: d.f || 0 };
    return s ? { el: s, f: 0 } : null;   // il testo è cambiato: almeno la sezione
  }
  function nomeSezione(d) {
    var s = d.u && document.getElementById(d.u);
    return s ? norm((s.querySelector('.capo') || s).textContent).slice(0, 60) : 'inizio della guida';
  }
  function posiziona(b) {
    for (var p = b.el.parentElement; p && p !== wrap; p = p.parentElement) if (p.tagName === 'DETAILS') p.open = true;   // una riga dentro una tendina la riapre
    var q = b.el.getBoundingClientRect();
    scrollTo(0, Math.max(0, pageYOffset + q.top + b.f * q.height - rif()));
  }

  /* ---- stile (usa i colori della pagina, quindi segue il tema chiaro e scuro) */
  var st = document.createElement('style');
  st.textContent =
    '.sp{position:fixed;right:14px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:25;display:flex;flex-direction:column;align-items:flex-end;gap:10px;font:500 .88rem/1.4 var(--sans)}' +
    '.sp [hidden]{display:none!important}' +
    '.sp-bottone{width:44px;height:44px;border-radius:50%;border:1px solid var(--riga);background:var(--foglio);color:var(--inchiostro);box-shadow:0 2px 10px rgba(0,0,0,.22);display:grid;place-items:center;padding:0;cursor:pointer}' +
    '.sp-bottone svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linejoin:round}' +
    '.sp-bottone.pieno{background:var(--rosso);border-color:var(--rosso);color:var(--foglio)}.sp-bottone.pieno svg{fill:currentColor}' +
    '.sp-pannello,.sp-nota{width:min(320px,calc(100vw - 28px));background:var(--foglio);color:var(--inchiostro);border:1px solid var(--riga);border-radius:8px;box-shadow:0 6px 24px rgba(0,0,0,.28);padding:12px 14px}' +
    '.sp-pannello p{margin:0 0 .5em}.sp-tit{font-weight:700}' +
    '.sp-aiuto{color:var(--inchiostro2);font-size:.82rem}' +
    '.sp-riga{font-family:var(--serif);font-style:italic;border-left:3px solid var(--rosso);padding-left:8px;overflow-wrap:anywhere}' +
    '.sp-salvato{border-top:1px solid var(--riga);margin-top:10px;padding-top:10px}' +
    '.sp-azioni{display:flex;gap:8px;flex-wrap:wrap}' +
    '.sp button:not(.sp-bottone){font:600 .85rem var(--sans);background:var(--inchiostro);color:var(--carta);border:0;border-radius:4px;padding:7px 12px;cursor:pointer}' +
    '.sp button.sp-togli{background:transparent;color:var(--inchiostro);border:1px solid var(--riga)}' +
    '.sp-nota{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px}' +
    '.sp-guida{position:fixed;left:0;right:0;height:0;border-top:2px solid var(--rosso);z-index:24;pointer-events:none;box-shadow:0 0 0 1px rgba(255,255,255,.35)}' +
    '.sp-segnato{background:var(--evidenzia);box-shadow:0 0 0 .35em var(--evidenzia);border-radius:2px}' +
    '@media print{.sp,.sp-guida{display:none}}';
  document.head.appendChild(st);

  /* ---- interfaccia */
  var ui = document.createElement('div');
  ui.className = 'sp';
  ui.innerHTML =
    '<div class="sp-nota" role="status" hidden><span></span><button type="button"></button></div>' +
    '<div class="sp-pannello" hidden>' +
      '<p class="sp-tit">Segnaposto</p>' +
      '<p class="sp-aiuto">Tocca una riga del testo, oppure scorri finché la riga che vuoi sta sulla linea rossa. Poi premi «Metti qui».</p>' +
      '<p class="sp-riga"></p>' +
      '<div class="sp-azioni"><button type="button" class="sp-metti">Metti qui</button></div>' +
      '<div class="sp-salvato" hidden><p class="sp-tit">Segnaposto salvato</p><p class="sp-dove"></p>' +
        '<div class="sp-azioni"><button type="button" class="sp-vai">Vai</button><button type="button" class="sp-togli">Togli</button></div></div>' +
    '</div>' +
    '<button type="button" class="sp-bottone" aria-label="Segnaposto" title="Segnaposto" aria-expanded="false">' + ICONA + '</button>';
  document.body.appendChild(ui);
  var guida = document.createElement('div');
  guida.className = 'sp-guida';
  guida.hidden = true;
  document.body.appendChild(guida);
  var q = function (c) { return ui.querySelector(c); };
  var nota = q('.sp-nota'), pann = q('.sp-pannello'), btn = q('.sp-bottone'), anteprima = q('.sp-riga');
  var salvatoBox = q('.sp-salvato'), dove = q('.sp-dove');

  var salvato = leggi(), guidaY = rif(), tNota = 0;

  function avviso(testo, azione, fn) {
    clearTimeout(tNota);
    nota.firstChild.textContent = testo;
    var b = nota.querySelector('button');
    b.hidden = !azione;
    b.textContent = azione || '';
    b.onclick = function () { nota.hidden = true; fn(); };
    nota.hidden = false;
    tNota = setTimeout(function () { nota.hidden = true; }, 9000);
  }
  function segna(e) {
    var v = document.querySelector('.sp-segnato');
    if (v) v.classList.remove('sp-segnato');
    if (e) e.classList.add('sp-segnato');
  }
  function aggiorna() {
    btn.classList.toggle('pieno', !!salvato);
    salvatoBox.hidden = !salvato;
    if (salvato) dove.textContent = nomeSezione(salvato) + ' · «' + salvato.t.slice(0, 50) + '…»';
  }
  function mostraRiga() {
    var b = rigaA(guidaY);
    anteprima.textContent = b ? '«' + norm(b.el.textContent).slice(0, 90) + '…»' : 'Qui non c\'è una riga di testo: sposta la linea.';
    guida.style.top = guidaY + 'px';
  }
  function apri(si) {
    pann.hidden = guida.hidden = !si;
    btn.setAttribute('aria-expanded', si);
    if (si) { nota.hidden = true; guidaY = rif(); mostraRiga(); }
  }

  function metti(b) {
    b = b || rigaA(guidaY);
    if (!b) return avviso('Qui non c\'è una riga di testo: sposta la linea rossa.');
    salvato = dato(b);
    var ok = scrivi(salvato);
    segna(b.el);
    aggiorna();
    apri(false);
    avviso(ok ? 'Segnaposto messo: ' + nomeSezione(salvato) : 'I cookie sono bloccati: il segnaposto resta solo finché tieni aperta la pagina.');
  }
  function togli() {
    scrivi(null);
    salvato = null;
    segna(null);
    aggiorna();
    avviso('Segnaposto tolto.');
  }
  function vai() {
    var b = salvato && trova(salvato);
    if (!b) return avviso('Il segnaposto non c\'è più nel testo (la guida è stata rivista).', 'Togli', togli);
    apri(false);
    posiziona(b);
  }

  btn.onclick = function () { apri(pann.hidden); };
  q('.sp-metti').onclick = function () { metti(); };
  q('.sp-vai').onclick = vai;
  q('.sp-togli').onclick = togli;
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') apri(false); });
  wrap.addEventListener('click', function (e) {   // a pannello aperto, toccare una riga sposta la linea lì
    if (pann.hidden || e.target.closest(SALTA)) return;
    guidaY = e.clientY;
    mostraRiga();
  });
  var inAttesa = false;
  addEventListener('scroll', function () {
    if (pann.hidden || inAttesa) return;
    inAttesa = true;
    requestAnimationFrame(function () { inAttesa = false; mostraRiga(); });
  }, { passive: true });

  /* ---- all'apertura: segna la riga e, se la pagina è aperta «da zero» (non con #sezione, non con ricarica o indietro), ci porta lì */
  if (salvato) {
    scrivi(salvato);   // rinnova la scadenza (Safari tiene i cookie scritti da JavaScript solo pochi giorni)
    var b = trova(salvato);
    if (b) segna(b.el);
    aggiorna();
    var nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0] || {}).type;
    if (!b) {
      avviso('Il segnaposto salvato non c\'è più nel testo (la guida è stata rivista).', 'Togli', togli);
    } else if (!location.hash && (!nav || nav === 'navigate')) {
      var toccato = false, ferma = function () { toccato = true; };
      ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (ev) { addEventListener(ev, ferma, { once: true, passive: true }); });
      var ripeti = function () { if (!toccato) posiziona(b); };   // dopo il caricamento figure e font spostano il testo: si riallinea finché non tocchi nulla
      ripeti();
      addEventListener('load', ripeti);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(ripeti);
      setTimeout(ripeti, 600);
      setTimeout(ripeti, 1800);
      avviso('Ripreso dal segnaposto: ' + nomeSezione(salvato), 'Torna all\'inizio', function () { toccato = true; scrollTo(0, 0); });
    }
  }
  aggiorna();

  window.Segnaposto = { leggi: leggi, dato: dato, trova: trova, metti: metti, togli: togli };   // per il collaudo (tools/sp-chk.js)
})();
