// Collaudo del segnaposto (sito/assets/js/segnaposto.js). Si incolla nella console della pagina aperta su http(s)
// (non da file://: i cookie non funzionano), oppure lo si esegue con javascript_tool nel pannello Browser.
// Per 300 righe a caso (paragrafi, voci, righe di tabella, titoli piccoli, summary, anche dentro le tendine chiuse) controlla che
// salvare e rileggere dal cookie riporti esattamente la stessa riga; che il cookie resti sotto i 500 caratteri; che «Togli» lo cancelli.
// Risultato: una riga «OK …» oppure le righe «ERRORE: …». Attenzione: alla fine il segnaposto è tolto (anche quello che c'era).
(() => {
  const S = window.Segnaposto;
  if (!S) return 'ERRORE: Segnaposto non è caricato';
  const righe = [...document.querySelectorAll('.wrap p, .wrap li, .wrap tr, .wrap summary, .wrap h4')].filter((e) => e.textContent.trim());
  const errori = [];
  let maxLen = 0;
  for (let i = 0; i < 300; i++) {
    const e = righe[Math.floor(Math.random() * righe.length)];
    const f = Math.round(Math.random() * 100) / 100;
    S.metti({ el: e, f });
    const m = document.cookie.match(/sp-[^=]+=([^;]*)/);
    maxLen = Math.max(maxLen, m ? m[0].length : 0);
    const b = S.trova(S.leggi());
    if (!b) errori.push('non ritrovata: ' + e.textContent.trim().slice(0, 50));
    else if (b.el !== e) errori.push('riga sbagliata: ' + e.textContent.trim().slice(0, 40) + ' → ' + b.el.textContent.trim().slice(0, 40));
    else if (Math.abs(b.f - f) > 0.005) errori.push('punto sbagliato: ' + f + ' → ' + b.f);
  }
  if (maxLen > 500) errori.push('cookie troppo lungo: ' + maxLen);
  S.togli();
  if (S.leggi()) errori.push('«Togli» non cancella il cookie');
  return errori.length ? errori.slice(0, 10).map((x) => 'ERRORE: ' + x).join('\n') : 'OK 300 righe, cookie al massimo ' + maxLen + ' caratteri';
})();
