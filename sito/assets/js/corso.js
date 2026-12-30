/* corso.js — lettore del videocorso (un video per capitolo).
   I video stanno in assets/corso/capN/ divisi in pezzi da 20 secondi (HLS), perché l'hosting statico non serve parti di un file
   (niente richieste Range): un MP4 intero non partirebbe su Safari e altrove non si potrebbe scorrere.
   Safari legge l'elenco dei pezzi da solo; negli altri browser li accoda questo script (Media Source Extensions).
     pagina:  <section class="videocorso" id="videocorso-1" data-corso="1">…<video>…</section>
   Si ricorda a che punto eri (localStorage). */
(function () {
  'use strict';
  var CSS = '.videocorso{margin:1.8em 0 2.4em;border:1px solid var(--riga);border-top:4px solid var(--rosso);border-radius:3px;background:var(--foglio);overflow:hidden;font-family:var(--sans)}' +
    '.videocorso h3{margin:0;padding:16px 18px 4px;font-family:var(--serif);font-size:1.25rem;line-height:1.3}' +
    '.videocorso .co-info{margin:0;padding:0 18px 12px;font-size:.86rem;line-height:1.5;color:var(--inchiostro2)}' +
    '.videocorso video{display:block;width:100%;aspect-ratio:16/9;height:auto;background:#16233A}' +
    '.videocorso .co-ora{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;padding:10px 18px;font-size:.86rem;border-top:1px solid var(--riga)}' +
    '.videocorso .co-ora a{flex:1 1 240px;color:inherit;text-decoration:none;border-bottom:0}.videocorso .co-ora a:hover b{text-decoration:underline}' +
    '.videocorso .co-vel{display:flex;gap:4px}.videocorso .co-vel button{font:inherit;font-size:.78rem;padding:5px 10px;border:1px solid var(--riga);border-radius:999px;background:transparent;color:var(--inchiostro2);cursor:pointer}' +
    '.videocorso .co-vel button[aria-pressed="true"]{background:var(--inchiostro);border-color:var(--inchiostro);color:var(--foglio)}' +
    '.videocorso details{border-top:1px solid var(--riga);margin:0;padding:0}.videocorso summary{padding:11px 18px;font-size:.9rem;font-weight:600;cursor:pointer}' +
    '.videocorso ol{list-style:none;margin:0;padding:0 10px 12px;max-height:22em;overflow:auto}' +
    '.videocorso li button{display:flex;gap:12px;width:100%;text-align:left;font:inherit;font-size:.88rem;line-height:1.4;padding:7px 8px;border:0;border-radius:3px;background:transparent;color:inherit;cursor:pointer}' +
    '.videocorso li button:hover{background:var(--th)}.videocorso li button[aria-current="true"]{background:var(--evidenzia)}:root[data-theme="dark"] .videocorso li button[aria-current="true"]{color:inherit}' +
    '.videocorso li .m{flex:0 0 4.2em;color:var(--inchiostro2);font-variant-numeric:tabular-nums}.videocorso .co-err{padding:12px 18px;color:var(--rosso);font-size:.88rem}';
  function hms(s) { s = Math.floor(s); var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? h + ':' + String(m).padStart(2, '0') + ':' + x : m + ':' + x; }

  /* accoda i pezzi intorno al punto di lettura; AVANTI = quanti secondi tenere pronti */
  function mse(video, base, ko) {
    var AVANTI = 60, DIETRO = 90, segs = [], ms = new MediaSource(), sb = null, occupato = false, presi = {}, chiuso = false, durata = 0, iniz = '';
    video.src = URL.createObjectURL(ms);
    var elenco = fetch(base + 'video.m3u8').then(function (r) { if (!r.ok) throw new Error('elenco ' + r.status); return r.text(); }).then(function (t) {
      var d = 0, at = 0;
      t.split('\n').forEach(function (l) {
        var m;
        if ((m = /^#EXT-X-MAP:URI="([^"]+)"/.exec(l))) iniz = m[1];
        else if ((m = /^#EXTINF:([\d.]+)/.exec(l))) d = +m[1];
        else if (l && l[0] !== '#') { segs.push({ t: at, d: d, u: l.trim() }); at += d; }
      });
      durata = at;
    });
    function prendi(u) { return fetch(base + u).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.arrayBuffer(); }); }
    function metti(buf) { return new Promise(function (ok, no) { function fine() { sb.removeEventListener('updateend', fine); sb.removeEventListener('error', no); ok(); } sb.addEventListener('updateend', fine); sb.addEventListener('error', no); sb.appendBuffer(buf); }); }
    function togli(a, b) { return new Promise(function (ok) { sb.addEventListener('updateend', function f() { sb.removeEventListener('updateend', f); ok(); }); sb.remove(a, b); }); }
    function ce(t) { for (var i = 0; i < video.buffered.length; i++) if (t >= video.buffered.start(i) - 0.05 && t < video.buffered.end(i) - 0.05) return true; return false; }
    function gira() {
      if (occupato || !sb || chiuso || ms.readyState === 'closed') return;
      var t = video.currentTime, k = -1;
      for (var i = 0; i < segs.length; i++) { var s = segs[i]; if (s.t + s.d <= t + 0.01) continue; if (s.t > t + AVANTI) break; if (!ce(s.t + s.d / 2)) { k = i; break; } }
      if (k < 0) { if (ms.readyState === 'open' && segs.length && ce(durata - 0.3)) try { ms.endOfStream(); } catch (e) { /* già chiuso */ } return; }
      occupato = true;
      prendi(segs[k].u).then(function (b) {
        return metti(b).catch(function (e) { throw e; });
      }).catch(function (e) {
        if (e && e.name === 'QuotaExceededError') return togli(0, Math.max(0.1, video.currentTime - 20));
        presi[k] = (presi[k] || 0) + 1; if (presi[k] > 3) { chiuso = true; ko(e); }
        return new Promise(function (ok) { setTimeout(ok, 800 * presi[k]); });
      }).then(function () {
        if (video.buffered.length && video.currentTime - video.buffered.start(0) > DIETRO * 3 && !sb.updating) return togli(0, video.currentTime - DIETRO);
      }).then(function () { occupato = false; gira(); });
    }
    ms.addEventListener('sourceopen', function () {
      if (sb) return;
      elenco.then(function () { return prendi(iniz); }).then(function (b) {
        sb = ms.addSourceBuffer('video/mp4; codecs="' + codec(new Uint8Array(b)) + ', mp4a.40.2"');
        ms.duration = durata; return metti(b);
      }).then(gira).catch(ko);
    });
    ['timeupdate', 'seeking', 'waiting', 'play'].forEach(function (e) { video.addEventListener(e, gira); });
  }
  /* profilo e livello H.264 letti dal riquadro avcC */
  function codec(b) { for (var i = 0; i < b.length - 8; i++) if (b[i] === 97 && b[i + 1] === 118 && b[i + 2] === 99 && b[i + 3] === 67) return 'avc1.' + [b[i + 5], b[i + 6], b[i + 7]].map(function (x) { return x.toString(16).padStart(2, '0'); }).join(''); return 'avc1.640028'; }

  function monta(sez) {
    var n = sez.dataset.corso, base = 'assets/corso/cap' + n + '/', video = sez.querySelector('video'), ora = sez.querySelector('.co-ora a'), voci = [].slice.call(sez.querySelectorAll('li button')), chiave = 'corso-cap' + n, partito = false, attiva = -1, salvato = 0;
    function errore(e) { console.error('[corso ' + n + ']', e); if (sez.querySelector('.co-err')) return; var p = document.createElement('p'); p.className = 'co-err'; p.textContent = 'Il video non si carica. Controlla la connessione e ricarica la pagina.'; video.after(p); }
    function collega() {
      if (partito) return; partito = true;
      var safari = video.canPlayType('application/vnd.apple.mpegurl') && (/apple/i.test(navigator.vendor || '') || !window.MediaSource);
      if (safari) video.src = base + 'video.m3u8';
      else if (window.MediaSource) mse(video, base, errore);
      else return errore('niente HLS né MediaSource');
      video.addEventListener('error', function () { errore(video.error); });
    }
    function vai(t, suona) {
      collega();
      var fa = function () { video.currentTime = t; };
      if (video.readyState >= 1) fa(); else video.addEventListener('loadedmetadata', fa, { once: true });
      if (suona) video.play().catch(function () {});
    }
    var riprendi = 0; try { riprendi = +localStorage.getItem(chiave) || 0; } catch (e) { /* niente memoria */ }
    /* si collega quando la sezione si avvicina allo schermo, non al caricamento della pagina */
    if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); if (riprendi > 20) vai(riprendi); else collega(); } }, { rootMargin: '300px' }); io.observe(video); } else collega();
    voci.forEach(function (b) { b.addEventListener('click', function () { vai(+b.dataset.t + 0.05, true); }); });
    [].forEach.call(sez.querySelectorAll('.co-vel button'), function (b, i, tutti) { b.addEventListener('click', function () { video.playbackRate = video.defaultPlaybackRate = +b.dataset.v; tutti.forEach ? tutti.forEach(function (x) { x.setAttribute('aria-pressed', x === b); }) : 0; }); });
    video.addEventListener('play', function () { [].forEach.call(document.querySelectorAll('.videocorso video'), function (v) { if (v !== video) v.pause(); }); });
    video.addEventListener('timeupdate', function () {
      var t = video.currentTime, k = -1; voci.forEach(function (b, i) { if (+b.dataset.t <= t + 0.1) k = i; });
      if (k !== attiva) {
        if (attiva >= 0) voci[attiva].removeAttribute('aria-current'); attiva = k;
        if (k >= 0) { var b = voci[k]; b.setAttribute('aria-current', 'true'); ora.href = '#' + b.dataset.id; ora.innerHTML = 'Ora: <b></b>'; ora.querySelector('b').textContent = b.dataset.n + ' ' + b.dataset.tit; var ol = b.closest('ol'); if (ol.offsetParent) ol.scrollTop = b.offsetTop - ol.offsetTop - 60; }
        else { ora.removeAttribute('href'); ora.textContent = 'Introduzione'; }
      }
      if (Math.abs(t - salvato) > 5) { salvato = t; try { localStorage.setItem(chiave, t > video.duration - 15 ? 0 : Math.floor(t)); } catch (e) { /* niente memoria */ } }
    });
    window['__corso' + n] = { video: video, vai: vai };
  }
  function avvia() { var sez = document.querySelectorAll('.videocorso[data-corso]'); if (!sez.length) return; var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); [].forEach.call(sez, monta); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', avvia); else avvia();
})();
