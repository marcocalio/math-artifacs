/* Anteprima dei rimandi: passando il mouse su un rimando come «3.22» (a.ref) compare un riquadro con il titolo della sezione e il pezzo
   a cui la frase si riferisce: la definizione, il teorema, la formula, l'esempio, la figura, la tendina.
   Come sceglie il pezzo: legge le parole e le formule attorno al rimando (quelle vicine contano di più), le cerca in tutti i blocchi della
   sezione d'arrivo e mostra quello che corrisponde meglio; vale molto se la frase dice il titolo del blocco o un termine che lì è in
   grassetto. Se la frase non basta a decidere, mostra l'enunciato principale della sezione. Non c'è niente da scrivere a mano nella pagina,
   e se il testo cambia l'anteprima cambia con lui.
   Solo con il mouse o con la tastiera (Tab, Esc per chiudere): con il dito il rimando porta alla sezione, come prima.
   Collaudo: tools/rim-chk.sh. Nella pagina basta: <script src="assets/js/rimandi.js" defer></script> */
(function () {
  'use strict';
  if (!document.querySelector('a.ref')) return;

  /* ---- parole */
  var VUOTE = {};   // parole che non dicono di che cosa si parla
  ('alla allo agli alle dalla dallo dagli dalle della dello degli delle nella nello negli nelle sulla sullo sugli sulle col con per tra fra ' +
   'che chi cui come cosa quando quanto quanta quanti quante dove anche ancora poi quindi perche cioe infatti invece pero ma non piu meno ' +
   'gli uno una dei del nel sul dal suo sua suoi sue loro nostro nostra tuo tua questo questa questi queste quello quella quelli quelle ' +
   'stesso stessa stessi stesse altro altra altri altre ogni tutto tutta tutti tutte solo sola soli sole sono sia siano essere ' +
   'era vale valgono viene vengono puo puoi possono deve devi devono fare fatto hai abbiamo avere visto vista vedi vedrai qui qua cosi gia ' +
   'proprio sempre mai molto dopo prima sopra sotto serve servono usa usi usare usato usata dice dicono detto trova trovi trovare trovato ' +
   'sezione sezioni parte capitolo paragrafo esempio esempi formula formule teorema definizione tendina riquadro riquadri tabella dimostrazione ' +
   'spiegato spiegata spiegati spiegate spiegazione zero caso casi modo numero numeri valore valori codice apri ' +
   'nell dell all dall sull quell quest cos com dov anch tutt senz due cio quale quali ultimo ultima ultimi ultime nome nomi strumento strumenti ' +
   'risultato risultati confronta confronto sarebbe ricava ricavare ricavata ricavato dimostra dimostrare dimostrato ottiene ottieni ottenere scrivi scrive ' +
   'parla parlano ritrovi riprende riprendi riprendiamo richiede richiedono casella caselle uso usiamo tre quattro cinque danno ' +
   'dato data dati date avrai sai sapere basta bastano dare forma pagina guida testo libro idea argomento argomenti studiare studiarlo studiarla studiarli').split(' ').forEach(function (p) { VUOTE[p] = 1; });

  var senzaAccenti = function (s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
  var spazi = function (s) { return s.replace(/\s+/g, ' ').trim(); };

  function incolla(s) {   // toglie gli spazi dentro le parentesi di una formula, che così resta un pezzo solo: «6x(1 − x)» → «6x(1−x)»
    for (var i = 0; i < s.length; i++) {
      if ('([{'.indexOf(s[i]) < 0) continue;
      for (var j = i + 1, n = 1; n && j < s.length && j - i < 60; j++) n += '([{'.indexOf(s[j]) >= 0 ? 1 : ')]}'.indexOf(s[j]) >= 0 ? -1 : 0;
      var d = s.slice(i, j);
      if (n || /[a-zà-ù]{4}/i.test(d)) continue;   // è una parentesi del discorso
      d = d.replace(/\s+/g, ''); s = s.slice(0, i) + d + s.slice(j); i += d.length - 1;
    }
    return s;
  }
  function sagoma(t) {   // la formula senza i nomi delle variabili: e^−u^2/2 ed e^−x^2/2 hanno la stessa sagoma
    if (t.length < 5 || !/[(\[^_\/|]/.test(t) || !/[0-9∫Σ√\/|]/.test(t)) return '';
    var g = t.replace(/[a-zA-Z]+/g, function (x) { return /^[a-dh-z]$/.test(x) ? '•' : x; });
    return g === t ? '' : '~' + g.replace(/^[0-9,]+(?=•)/, '');   // né il coefficiente davanti: 6x(1−x) e cx(1−x)
  }
  function pulisci(t) {   // via la punteggiatura e le parentesi del discorso, non quelle delle formule: «(convoluzione)» → «convoluzione»
    for (var u = ''; u !== t;) {
      u = t; t = t.replace(/^[«"“.,;:!?…–]+|[»"”.,;:!?…–]+$/g, '');
      var a = t.split('(').length, c = t.split(')').length;
      if (t[0] === '(' && (a > c || /^\([^()]*\)$/.test(t))) t = t.slice(1);
      if (t.slice(-1) === ')' && t.split(')').length > t.split('(').length) t = t.slice(0, -1);
    }
    return t;
  }
  function radice(t) {   // scegliere, scegliendo → scegl; integrare, integrale, integrazione → integr
    var r = (t = t.replace(/mente$/, '')).replace(/(ando|endo|are|ere|ire|at[oaie]|ut[oaie]|it[oaie]|ano|ono|iamo|azion[ei]|al[ei])$/, '');
    if (r.length > 3) t = r;
    return t.slice(0, 8).replace(/[aeiou]+$/, '') || t;
  }
  function parole(s) {   // «le ripartizioni di E[X]» → ['ripartiz', 'E[X]']: le radici delle parole piene e i pezzi di formula interi
    var v = [], prec = '', salti = 0;
    v.due = [];            // le parole vicine a due a due: «serie armonica» dice più di «serie» e «armonica» sparse
    incolla(s.replace(/(Analisi [12]|Prerequisiti)?,? ?cap\. [0-9]+|§[0-9]+(\.[0-9]+)*/g, ' ')).replace(/[’'¦]/g, ' ').split(/\s+/).forEach(function (z) {
      var t = pulisci(z), x = '';
      if (/^[(«"“]/.test(z)) prec = '';
      if (/[=\[\](){}|∫Σ√≤≥·×±∞\/^_∩∪⟺→]|[0-9]|[\u0370-\u03ff]/.test(t)) {   // un pezzo di formula
        if (t.length > 1 || /[\u0370-\u03ff]/.test(t)) v.push(t);
        prec = '';
      } else {
        t = senzaAccenti(t).replace(/[^a-z-]/g, '');
        if (t.length > 2 && !VUOTE[t]) x = radice(t);
        if (x) { v.push(x); if (prec && salti < 3) v.due.push(prec + ' ' + x); prec = x; salti = 0; } else salti++;
      }
      if (/[.,;:!?…)»"”]$/.test(z)) prec = '';
    });
    return v;
  }

  /* ---- la sezione d'arrivo, divisa in blocchi */
  var PESO = { teorema: 1.2, def: 1.2, formula: 1, p: 1, li: 0.95, figura: 0.95, tabella: 0.9, box: 0.8, tendina: 0.6, prova: 0.45, guidato: 0.4, es: 0 };

  var A_CAPO = /^(TD|TH|TR|P|LI|DIV|DETAILS|UL|OL|TABLE)$/;
  function leggi(e, cambia) {   // il testo su una riga: x² diventa x^2, x₁ diventa x_1, una frazione a/b; cambia(x) può sostituire un elemento
    var t = '';
    [].forEach.call(e.childNodes, function (x) {
      if (x.nodeType === 3) t += x.nodeValue;
      if (x.nodeType !== 1) return;
      var r = cambia(x);
      if (r === undefined && x.className === 'frac') r = termine(leggi(x.children[0], cambia)) + '/' + termine(leggi(x.children[1], cambia));
      t += r !== undefined ? r : (x.tagName === 'SUP' ? '^' : x.tagName === 'SUB' ? '_' : A_CAPO.test(x.tagName) || x.className === 'r' ? ' ' : '') + leggi(x, cambia);
    });
    return t;
  }
  function termine(t) { t = spazi(t); return /[ +−·]/.test(t.replace(/\([^()]*\)/g, '')) ? '(' + t + ')' : t; }
  function testoDi(e, intero) {   // senza le tendine interne; di una figura, la didascalia
    if (e.matches('figure')) return spazi([].map.call(e.querySelectorAll('figcaption'), function (x) { return testoDi(x); }).join(' '));
    return spazi(leggi(e, function (x) { return !intero && /^(DETAILS|FIGURE|SCRIPT|STYLE)$/.test(x.tagName) ? ' ' : undefined; }));
  }
  var capo = function (e) { var c = e.querySelector('.capo'); return c ? spazi(c.textContent) : ''; };
  function attacco(e) {   // le parole in grassetto con cui comincia un paragrafo: «Se g non è monotona.»
    var b = e.firstElementChild;
    return b && /^(B|I|STRONG|EM)$/.test(b.tagName) && spazi(e.textContent).indexOf(spazi(b.textContent)) === 0 ? spazi(b.textContent) : '';
  }
  function forti(e) {   // i termini in grassetto: il blocco è quello che li introduce
    return [].filter.call(e.querySelectorAll('b'), function (b) { return b.closest('details') === e.closest('details') && b.textContent.length < 60; }).map(function (b) { return b.textContent; });
  }
  function interno(d) { return d.querySelector('.dentro,.soluzione'); }
  function formuleDi(e) {   // le formule della soluzione di un esercizio: si cercano anche lì, ma si mostra solo il testo
    return ' ' + [].map.call(e.querySelectorAll('details'), function (d) { return parole(testoDi(d, true)).filter(function (x) { return !/^[a-z-]+$/.test(x); }).join(' '); }).join(' ');
  }

  function breve(e) { return e.children.length < 4 && testoDi(e).length < 700; }   // una lista che si mostra tutta
  function raccogli(lista, out, dentro, k) {   // dentro: il titolo della tendina che contiene i blocchi; k: quanto contano
    var sotto = '', primo = false;             // il titoletto (h4) sotto cui stanno; il primo blocco dopo il titoletto lo presenta
    [].forEach.call(lista, function (e) {
      function metti(tipo, titolo, peso, el, testo) {
        out.push({ el: el || e, tipo: tipo, titolo: titolo || '', sotto: sotto, dentro: dentro, testo: testo === undefined ? testoDi(el || e) : testo,
          peso: (PESO[tipo] || 1) * k * (peso === undefined ? 1 : peso), primo: primo });
        primo = false;
      }
      var d, t;
      if (e.matches('.pv,.gi,script,style,svg,button,summary,.risorse,.capo')) return;
      if (e.matches('h4')) { sotto = spazi(e.textContent); primo = true; return; }
      if (e.matches('figure')) { t = testoDi(e); return metti('figura', t.split('. ')[0], 1, e, t); }   // la prima frase della didascalia fa da titolo
      if (e.matches('.def')) return metti('def', capo(e));
      if (e.matches('.teorema')) return metti('teorema', capo(e));
      if (e.matches('.prova')) return metti('prova', 'Prova tu', 1, e, testoDi(e) + formuleDi(e));
      if (e.matches('.guidato')) return metti('guidato', capo(e), 1, e, testoDi(e) + formuleDi(e));
      if (e.matches('.es')) return metti('es', capo(e));
      if (e.matches('details')) {
        d = interno(e); t = e.querySelector('summary'); t = t ? spazi(t.textContent) : '';
        if (!d) return;
        if (!e.matches('.dim')) metti('tendina', t);
        return raccogli(d.children, out, t, k * (e.matches('.dim') ? 0.6 : 0.62));
      }
      if (e.matches('.dipendenze')) {
        metti('dip', capo(e), 0);              // si mostra solo quando la frase parla degli argomenti che servono
        return raccogli([].filter.call(e.children, function (x) { return x.matches('details'); }), out, dentro, k);
      }
      if (e.matches('.approfondimento') && e.querySelector('details') && interno(e)) {   // il titolo è nel riquadro, il testo in una tendina
        metti('tendina', capo(e), 1.3, e.querySelector('details'), testoDi(interno(e), true));
        return raccogli(interno(e).children, out, capo(e), k * 0.95);
      }
      if (e.matches('.riepilogo')) return raccogli(e.children, out, dentro, k);
      if (e.matches('.box')) return metti('box', capo(e), /^Esempio/.test(capo(e)) ? 0.75 : 1);
      if (e.matches('.formula,.calc,pre')) return metti('formula');
      if (e.matches('.tabella,table')) { t = e.querySelector('caption'); return metti('tabella', t ? spazi(t.textContent) : ''); }
      if (e.matches('ul,ol')) return breve(e) ? metti('li') : [].forEach.call(e.children, function (li) { metti('li', attacco(li), 1, li); });
      if (e.matches('p')) {
        t = testoDi(e);
        return metti('p', attacco(e), /^(A cosa serve qui|Per leggere questa sezione)/.test(t) ? 0.25 : /^(Ecco un |Per |Un )?[Ee]sempio/.test(t) ? 0.75 : 1);
      }
      raccogli(e.children, out, dentro, k);
    });
  }

  var STORIA = /^La storia:/;   // il paragrafo che presenta una legge, seguito dalla sua formula
  var memoria = {};
  function sezione(id) {   // { h, n: '3.22', titolo, capo: le parole del titolo, blocchi, idf, media }
    if (memoria[id]) return memoria[id];
    var h = document.getElementById(id);
    if (!h) return null;
    var s = { h: h, blocchi: [], idf: {} }, n = h.querySelector('.n'), t = spazi((h.matches('.box') ? h.querySelector('.capo') : h).textContent), el = [], tot = 0;
    s.n = n ? spazi(n.textContent) : (t.match(/^[0-9]+\.[0-9]+/) || [''])[0];
    s.titolo = spazi(t.slice(s.n.length));
    s.capo = parole(s.titolo).filter(function (x) { return x !== 'legg'; });
    if (h.matches('.box')) el = [h];
    else for (var e = h.nextElementSibling; e && !e.hasAttribute('data-toc') && !e.matches('section,.parte') && !e.querySelector('[data-toc]'); e = e.nextElementSibling) el.push(e);
    raccogli(el, s.blocchi, '', 1);
    var storie = s.blocchi.filter(function (b) { return STORIA.test(b.testo); }), leggi = s.titolo.split(/: | e /).slice(-storie.length);   // «Bernoulli e binomiale»: due leggi, due storie
    s.blocchi.forEach(function (b) {
      var p = parole(b.testo);
      b.conta = Object.create(null); b.nomi = []; b.lung = p.length; tot += p.length;
      p.concat(p.map(sagoma), p.due).forEach(function (x) { if (x) b.conta[x] = (b.conta[x] || 0) + 1; });
      function chiama(testo, q) { var v = parole(testo), due = v.due; if (v.length > 1) v = v.filter(function (x) { return x !== 'legg'; }); if (v.length) b.nomi.push({ v: v, due: due, q: q }); }
      chiama(b.titolo, 1); if (STORIA.test(b.testo)) chiama(leggi[storie.indexOf(b)], 1); chiama(b.sotto, b.primo ? 0.9 : 0.6); chiama(b.dentro, 0.6);
      if (!/^(tendina|prova|guidato|es|dip)$/.test(b.tipo)) forti(b.el).forEach(function (x) { chiama(x, 0.8); });
      Object.keys(b.conta).forEach(function (x) { s.idf[x] = (s.idf[x] || 0) + 1; });
    });
    s.media = tot / (s.blocchi.length || 1) || 1;
    Object.keys(s.idf).forEach(function (x) { s.idf[x] = Math.log(1 + (s.blocchi.length - s.idf[x] + 0.5) / (s.idf[x] + 0.5)); });
    s.blocchi.forEach(function (b, i) {   // un paragrafo e la formula che introduce si mostrano insieme: ognuno dei due vale anche per le parole dell'altro
      var q = s.blocchi[i + 1], due = /:$/.test(b.testo), miei = b.conta, suoi, x;
      if (!q || b.tipo !== 'p' || vicino(b.el, 'nextElementSibling') !== q.el || !(q.tipo === 'formula' || due)) return;
      suoi = q.conta; b.conta = Object.create(null); q.conta = Object.create(null);
      for (x in miei) { b.conta[x] = miei[x]; q.conta[x] = 0.6 * miei[x]; }
      for (x in suoi) { if (due) b.conta[x] = (b.conta[x] || 0) + 0.6 * suoi[x]; q.conta[x] = (q.conta[x] || 0) + suoi[x]; }
      q.nomi = q.nomi.concat(b.nomi.filter(function (n) { return n.q >= 0.8; }));
    });
    return (memoria[id] = s);
  }

  /* ---- la frase attorno al rimando */
  function dividi(b, a) {   // il testo di b prima e dopo a, con gli altri rimandi segnati da ¦
    return leggi(b, function (x) { return x === a ? '\u0001' : x.matches('a.ref') ? '¦' : undefined; }).split('\u0001');
  }
  function contesto(a) {   // { prima, dopo } nella stessa frase; tema: di che cosa parla la voce o la riga; indietro: le frasi precedenti
    var cella = a.closest('td,th'), b = cella || a.closest('p,li,summary,.nota,.r,figcaption,caption,h4,.dentro,div') || a.parentElement, t = dividi(b, a), c = {};
    if (cella && parole(t[0] + ' ' + t[1]).length < 3) {   // colonna «Dove»: conta tutta la riga
      t = dividi(cella.parentElement, a);
      return { prima: spazi(t[0]), dopo: spazi(t[1]), tema: spazi(cella.parentElement.cells[0].textContent), indietro: '', riga: true };
    }
    var i = t[0].lastIndexOf('; '), j = t[1].search(/[.!?]\s+[«"(]?[A-ZÀ-Ý]|;\s/);
    t[0].replace(/[.!?∎✓]\s+(?=[«"(]?[A-ZÀ-Ý0-9(])/g, function (m, p) { if (p > i) i = p; });
    c.prima = spazi(t[0].slice(i + 1)); c.dopo = spazi(j < 0 ? t[1] : t[1].slice(0, j)); c.indietro = spazi(t[0].slice(Math.max(0, i - 200), i + 1));
    c.tema = cella ? spazi(cella.parentElement.cells[0].textContent) : attacco(b);
    return c;
  }

  function pesi(c, s) {   // { w: parola → quanto conta, vicine: le due parole attaccate al rimando, attorno: le prime quattro parole che non sono formule, due: coppie di parole }
    var w = {}, vicine = {}, attorno = [], due = {}, prof = 0, ap = -1;   // conta di più ciò che sta vicino o nella stessa parentesi, di meno ciò che sta oltre un altro rimando
    function metti(testo, inverso, forza) {
      var pezzi = incolla(testo).split(/(¦|:\s)/), d = 0, k = 1, frase = 0;
      if (inverso) pezzi.reverse();
      pezzi.forEach(function (z) {
        if (z === '¦') { if (d) k *= 0.4; return; }
        if (z === ': ') { if (inverso && (d || frase > 2)) k *= d ? 0.65 : 0.35; return; }   // prima dei due punti c'è l'argomento della voce, non del rimando
        frase = z.trim().split(/\s+/).length;
        var p = parole(z), q = forza * k / (1 + (d + p.length / 2) / 6);
        p.due.forEach(function (x) { if (!(due[x] >= q)) due[x] = q; });
        if (inverso) p.reverse();
        p.forEach(function (x) { q = forza * k / (1 + d / 6); if (!(w[x] >= q)) w[x] = q; if (inverso && forza === 1 && d < 2 && k === 1) vicine[x] = d ? 1 : 2; if (k === 1 && attorno.length < 4 && /^[a-z-]+$/.test(x)) attorno.push(x); d++; });
      });
    }
    for (var i = c.prima.length - 1; i >= 0 && ap < 0; i--) { if (c.prima[i] === ')') prof++; else if (c.prima[i] === '(') { if (prof) prof--; else ap = i; } }
    var par = ap < 0 ? '' : c.prima.slice(ap + 1);
    if (parole(par).length) { metti(par, true, 1); metti(c.prima.slice(0, ap), true, 0.6); } else metti(c.prima, true, 1);
    var scarso = parole(c.prima).length < 3 && !parole(c.prima).some(function (x) { return s.idf[x]; });
    var tonda = c.dopo.match(/^\s*\(([^)]*)/), libro = tonda && /^(Analisi|Prerequisiti|cap)/.test(tonda[1]);
    if (tonda && !libro) metti(tonda[1], false, 0.95);
    metti(tonda ? c.dopo.slice(tonda[0].length) : c.dopo, false, c.riga ? 0.6 : libro ? 0.15 : /^\s*[);]/.test(c.dopo) ? (scarso ? 0.5 : 0.15) : scarso ? 0.95 : /^\s*:/.test(c.dopo) ? 0.6 : 0.35);
    if (c.tema) metti(c.tema, false, c.riga ? 0.9 : 0.5);
    if (Object.keys(w).length < 3 && c.indietro) metti(c.indietro, true, 0.45);
    (c.prima + ' ' + c.dopo).replace(/[a-zà-ù0-9,)] ([A-Z][a-zà-ù]{3,})/g, function (m, nome) { var x = parole(nome)[0]; if (w[x]) w[x] *= 1.5; });   // i nomi propri: De Morgan, Chebyshev
    Object.keys(w).forEach(function (x) {   // un numero come 0,2668 o una formula lunga dicono esattamente dove guardare
      if (/[0-9],[0-9]{3}/.test(x) || x.length > 4 && !/^[a-z-]+$/.test(x) && (s.idf[x] || s.idf[sagoma(x)]) > 1.5) w[x] = Math.max(w[x] * 1.5, x.length > 11 ? 0.75 : 0);
    });
    var tema = s.capo.length && s.capo.every(function (x) { return w[x] > 0.3; }) && s.capo.some(function (x) { return vicine[x] === 2; });
    if (tema) s.capo.forEach(function (x) { w[x] *= 0.4; });   // la frase nomina l'argomento della sezione: a scegliere il pezzo sono le altre parole
    return { w: w, vicine: vicine, attorno: attorno, due: due, tema: tema };
  }

  /* ---- la scelta */
  function migliore(s, lista, pp, spinta, ordine) {   // il blocco con più parole in comune (BM25), con il peso del suo tipo
    var w = pp.w, tutte = 0, best = null, k, sag = {};
    for (k in w) { sag[k] = sagoma(k); tutte += w[k] * (/^[a-z-]+$/.test(k) || s.idf[k] || s.idf[sag[k]] ? 1 : 0.3); }   // i numeri che nella sezione non ci sono sono quelli del conto che si sta leggendo
    lista.forEach(function (x) {
      var p = 0, colpite = 0, massima = 0, quante = 0, nome = 0, intero = 1, attaccata = '', capi = {};
      if (!x.peso) return;
      x.nomi.forEach(function (n) {           // un nome conta per quanto ne compare nella frase: «una coda» è tutto il nome del secondo caso, «esponenziale» solo una parte di «come si genera un'attesa esponenziale»
        var c = n.v.filter(function (y) { return w[y] > 0.12; }).length / n.v.length, q = n.q * (0.3 + 0.7 * c);
        if (!c) return;
        if (n.q >= 0.8 && n.v.some(function (y) { return pp.vicine[y] || w[y] > 0.4; })) nome = Math.max(nome, c);
        if (n.q >= 0.8 && n.v.every(function (y) { return w[y] > 0.4; }) && (n.v.length > 1 ? n.v.some(function (y) { return pp.attorno.indexOf(y) >= 0; }) : pp.attorno[0] === n.v[0])) intero = 1.5;   // la frase dice il nome del blocco, tutto
        n.v.concat(n.due).forEach(function (y) { if (!(capi[y] >= q)) capi[y] = q; });
      });
      var parte = function (tf, y) { return (s.idf[y] || 1) * (tf * 2.2 / (tf + 1.2 * (0.45 + 0.55 * x.lung / s.media)) + 1.3 * (capi[y] || 0)); };
      for (k in w) {
        var tf = x.conta[k] || 0, q = w[k], y = k;
        if (!tf && !capi[k] && sag[k]) { y = sag[k]; tf = x.conta[y] || 0; q *= 0.6; }   // la stessa formula con altre lettere
        if (!tf && !capi[k]) continue;
        colpite += q;
        if (!pp.tema || s.capo.indexOf(k) < 0) { quante++; massima = Math.max(massima, q); if (pp.vicine[k] === 2) attaccata = k; }
        p += q * (pp.vicine[k] ? 1.25 : 1) * parte(tf, y);
      }
      for (k in pp.due) if (x.conta[k] || capi[k]) p += pp.due[k] * (pp.tema ? 0.4 : 0.8) * parte(x.conta[k] || 0, k);
      if (x.primo && nome >= 0.6) p *= 1.25;
      p *= (0.5 + colpite / (tutte || 1)) * (x.tipo === 'tendina' ? 1 : intero);
      if (attaccata.length > 4 && !/^[a-z-]+$/.test(attaccata) && (s.idf[attaccata] || s.idf[sag[attaccata]]) > 1.5) p *= 2;   // «la densità 6x(1 − x) di 3.7»: la formula attaccata al rimando lo identifica
      p *= x.peso * (spinta[x.tipo] || 1) * (x.dentro ? spinta.dentro || 1 : 1) * (x.el.tagName === 'PRE' ? spinta.pre || 1 : 1);
      if (ordine && x.el.tagName === 'LI' && x.el.parentElement.tagName === 'OL' && [].indexOf.call(x.el.parentElement.children, x.el) + (x.el.parentElement.start || 1) === ordine) p = p * 2.5 + 3;
      if (p > 0 && (!best || p > best.p)) best = { x: x, p: p, massima: massima, quota: colpite / (tutte || 1), quante: quante, nome: nome, attaccata: attaccata };
    });
    return best;
  }

  function scegli(a) {   // { s, b, come } — b è null se la frase non basta a decidere
    var s = sezione(decodeURIComponent(a.getAttribute('href').slice(1)));
    if (!s) return null;
    var c = contesto(a), subito = c.prima.split('¦').pop().slice(-90), w = pesi(c, s), b, m;
    var esito = function (x, come, best) { return { s: s, b: x, come: come, quota: best ? best.quota : 0 }; };

    if (/^\s*[–-]\s*¦/.test(c.dopo) || /¦\s*[–-]\s*$/.test(c.prima) || /\bda\s*$/.test(c.prima) && /^\s*a\s*¦/.test(c.dopo) || /\bda\s*¦\s*a\s*$/.test(c.prima)) return esito(null, 'intervallo');   // «6.6–6.9», «da 4.1 a 4.3»: di che cosa parla la sezione
    if (/(aggiung(e|ono) a quell|in più rispetto a|oltre a quell)[^.;]{0,60}$/.test(c.prima.slice(-120))) {
      b = s.blocchi.filter(function (x) { return x.tipo === 'dip'; })[0];
      if (b) return esito(b, 'dipendenze');
    }
    m = subito.match(/[«"]([^«»"]{4,90})[»"][^«»"]{0,24}$/) || c.dopo.match(/^[^«»"]{0,14}[«"]([^«»"]{4,90})[»"]/);   // «titolo» di 3.10
    if (m && !/^prova tu/i.test(m[1])) {
      var cerco = senzaAccenti(m[1]).replace(/[.,;:]+$/, '');
      b = s.blocchi.filter(function (x) { return senzaAccenti(x.titolo || x.sotto).indexOf(cerco) >= 0; })[0];
      if (b && b.tipo === 'tendina') {        // dentro la tendina, il punto di cui parla la frase
        m = migliore(s, s.blocchi.filter(function (x) { return x.dentro === b.titolo; }), w, {}, 0);
        if (m && m.quante > 1 && m.quota > 0.3) return esito(m.x, 'titolo', m);
      }
      if (b) return esito(b, 'titolo');
    }
    if (/prova tu/i.test(subito)) {
      var pr = s.blocchi.filter(function (x) { return x.tipo === 'prova'; }), q = /ultimo/i.test(subito) ? pr.length - 1 : /second/i.test(subito) ? 1 : /terzo/i.test(subito) ? 2 : /primo/i.test(subito) ? 0 : -1;
      if (pr[q]) return esito(pr[q], 'prova tu');
      m = migliore(s, pr, w, {}, 0);
      if (m || pr[0]) return esito(m ? m.x : pr[0], 'prova tu', m);
    }
    var sp = {}, ord = subito.match(/propriet[àa] (\d)|regol[ae] (\d)|punto (\d)/i);
    if (/teorema|disuguaglianza|criterio|lemma/i.test(subito)) sp.teorema = 1.5;
    if (/definizion|definit|si chiama/i.test(subito)) sp.def = 1.5;
    if (/tabell|tavol/i.test(subito)) sp.tabella = 2;
    if (/\b(figura|disegno|grafo)/i.test(subito)) sp.figura = 2;
    if (/formul|regol/i.test(subito)) { sp.formula = 1.25; sp.teorema = sp.teorema || 1.2; sp.def = sp.def || 1.2; }
    if (/tendin|da zero|riquadr|ripass/i.test(subito)) { sp.tendina = 2.2; sp.dentro = 1.5; sp.box = 0.5; }
    if (/codice|numpy|python|programma/i.test(subito)) sp.pre = 3;
    if (/eserciz/i.test(subito)) sp.guidato = 2.5;
    var quale = subito.match(/(esercizio|domanda|compito) (\d+)/i), es = quale && s.blocchi.filter(function (x) { return x.tipo === 'es' && x.titolo.toLowerCase().indexOf(quale[0].toLowerCase()) === 0; })[0];
    if (es) return esito(es, 'titolo');
    m = migliore(s, s.blocchi, w, sp, ord ? +(ord[1] || ord[2] || ord[3]) : 0);

    var tipo = subito.match(/^.*\b(definizion|teorema|tabell|tavol|figura|grafo|formul)[a-zà-ù]*( [^ ]+){0,4} (di|in|del|della|dalla|nella)\s*$/i);   // «la tabella di 3.4»: uno dei blocchi di quel tipo
    if (tipo) {
      tipo = { definizion: /^def$/, teorema: /^teorema$/, tabell: /^tabella$/, tavol: /^tabella$/, figura: /^figura$/, grafo: /^figura$/, formul: /^(formula|teorema|def)$/ }[tipo[1].toLowerCase()];
      var tutti = s.blocchi.filter(function (x) { return tipo.test(x.tipo); }), primi = tutti.filter(function (x) { return !x.dentro; });
      b = migliore(s, primi.length && !tipo.test('tabella') ? primi : tutti, w, {}, 0);
      if (b && (b.massima < 0.4 || b.quota < 0.12)) b = null;
      if (b || tutti.length) return esito(b ? b.x : primi[0] || tutti[0], 'tipo', b);
    }
    if (w.tema && !(m && m.quante > 1 && m.quota > (m.x.dentro ? 0.6 : 0.4))) {   // il suo enunciato, o l'inizio
      b = migliore(s, s.blocchi.filter(function (x) { return !x.dentro && /^(def|teorema|p|box)$/.test(x.tipo) && x.nomi.some(function (n) { return n.q >= 0.8 && (n.v.length > 1 || s.capo.length === 1) && n.v.every(function (y) { return w.w[y] && s.capo.indexOf(y) >= 0; }); }); }), w, sp, 0);
      return esito(b && b.x, 'argomento', b);
    }
    var soglia = m && m.x.dentro && !sp.dentro ? 0.32 : 0.24;                       // dentro una tendina serve una somiglianza più netta
    if (m && (ord || m.quante && m.massima > 0.4 && (m.nome >= 0.6 || m.attaccata && m.quota > 0.2 || (m.quante > 1 ? m.quota > soglia : m.quota > 0.4)))) return esito(m.x, 'parole', m);
    var e = esito(null, 'inizio', m);
    e.scartato = m && m.x;
    return e;
  }

  /* ---- che cosa si fa vedere */
  function copia(e) {
    var c = e.cloneNode(true);
    [c].concat([].slice.call(c.querySelectorAll('*'))).forEach(function (x) { x.removeAttribute('id'); });
    c.querySelectorAll('details,.pv,.gi,script,style,button').forEach(function (x) { x.remove(); });
    c.querySelectorAll('table').forEach(function (t) { [].slice.call(t.rows, 9).forEach(function (r) { r.remove(); }); });   // di una tavola lunga, l'inizio
    return c;
  }
  function vicino(e, verso) {   // il blocco di testo accanto, saltando video e grafici
    do e = e[verso]; while (e && e.matches('.pv,.gi'));
    return e;
  }
  function paragrafo(e, v) {   // un paragrafo che comincia con «Quindi…» si legge con quello prima, uno che finisce con «:» con quello che introduce
    var p = vicino(e, 'previousElementSibling'), n = vicino(e, 'nextElementSibling');
    if (/^(Quindi|Dunque|Allora|Perciò|Infatti|Invece|Ne segue)\b/.test(testoDi(e)) && p && p.matches('p')) v.push(copia(p));
    v.push(copia(e));
    if ((/:$/.test(testoDi(e)) || STORIA.test(testoDi(e))) && n && n.matches('p,ul,ol,pre,table,.formula,.calc,.tabella,.def,.teorema')) v.push(copia(n));
  }
  function pezzo(b) {   // il blocco scelto → { etichetta, nodi }
    var e = b.el, v = [], et = b.dentro || (b.titolo ? '' : b.sotto), p;   // l'etichetta: la tendina o, se il pezzo non ha un titolo suo, il titoletto
    if (b.tipo === 'p') paragrafo(e, v);
    else if (/^(formula|tabella|figura)$/.test(b.tipo)) {
      p = vicino(e, 'previousElementSibling');
      if (p && p.matches('p') && (b.tipo === 'formula' || /:$/.test(testoDi(p)))) v.push(copia(p));
      v.push(copia(e));
    } else if (b.tipo === 'li') {
      if (e.matches('ul,ol')) {
        p = vicino(e, 'previousElementSibling');
        if (p && p.matches('p') && /:$/.test(testoDi(p)) && testoDi(p).length < 260) v.push(copia(p));
        v.push(copia(e));
      } else {
        var l = document.createElement(e.parentElement.tagName);
        l.className = 'lista';
        if (l.tagName === 'OL') l.start = [].indexOf.call(e.parentElement.children, e) + (e.parentElement.start || 1);
        l.appendChild(copia(e)); v.push(l);
      }
    } else if (b.tipo === 'tendina') {
      var f = [].slice.call(interno(e).children), n = 0;
      et = b.titolo;
      if (f[0] && /^A cosa serve qui/.test(testoDi(f[0]))) f = f.slice(f[0].tagName === 'H4' ? 2 : 1);
      f.forEach(function (x) { if (n < 420 && !x.matches('h4,details,.pv,.gi')) { v.push(copia(x)); n += testoDi(x).length; } });
      if (!v.length) v.push(copia(interno(e)));
    } else v.push(copia(e));
    return { etichetta: et === b.titolo && b.tipo !== 'tendina' ? '' : et, nodi: v };
  }
  function inizio(s) {   // l'enunciato principale della sezione con il paragrafo che lo introduce; prima, l'apertura se è breve
    if (s.h.matches('.box')) { var c = copia(s.h); c.querySelectorAll('.capo').forEach(function (x) { x.remove(); }); return { etichetta: '', nodi: [c] }; }
    var testo = s.blocchi.filter(function (b) { return !b.dentro && !/^(dip|tendina)$/.test(b.tipo); }), v = [];
    var p = testo.filter(function (b) { return b.tipo === 'p'; })[0], f = testo.slice(0, 6).filter(function (b) { return /^(def|teorema|formula)$/.test(b.tipo) && !b.el.matches('.calc,pre'); })[0];
    if (!f) { if (p) paragrafo(p.el, v); return v.length ? { etichetta: '', nodi: v } : s.blocchi.length ? pezzo(testo[0] || s.blocchi[0]) : { etichetta: '', nodi: [] }; }
    if (testo[0] === f) { v.push(copia(f.el)); if (p && p.testo.length < 500) paragrafo(p.el, v); return { etichetta: '', nodi: v }; }
    v = pezzo(f).nodi;
    if (p && p.testo.length < 320 && f.el.previousElementSibling !== p.el) v.unshift(copia(p.el));
    return { etichetta: '', nodi: v };
  }

  /* ---- il riquadro (usa i colori della pagina, quindi segue il tema chiaro e scuro) */
  var st = document.createElement('style');
  st.textContent =
    '.rim{position:fixed;z-index:34;width:min(470px,calc(100vw - 24px));overflow:auto;background:var(--foglio);color:var(--inchiostro);border:1px solid var(--riga);border-top:3px solid var(--inchiostro);border-radius:3px;box-shadow:0 10px 34px rgba(10,20,40,.24);padding:14px 18px 12px;font-size:.93rem;line-height:1.6;scrollbar-width:thin}.rim[hidden]{display:none}' +
    '.rim-testa{font:600 .9rem/1.4 var(--sans);margin:0 0 .55em}.rim-testa .n{color:var(--inchiostro2);font-weight:500;margin-right:.35em}' +
    '.rim-et{font:500 .76rem/1.45 var(--sans);color:var(--inchiostro2);margin:-.25em 0 .7em}' +
    '.rim p{margin:0 0 .7em}.rim ul,.rim ol{margin:0 0 .7em}.rim .corpo>:last-child{margin-bottom:.15em}' +
    '.rim .box,.rim .prova,.rim .guidato,.rim .es{border:0;background:none;padding:0;margin:0 0 .7em}' +
    '.rim .capo{margin-bottom:.35em}.rim .formula,.rim .calc{margin:.5em 0 .8em;padding:10px 12px;font-size:.98em;background:var(--aiuto)}.rim .tabella{margin:.5em 0}.rim table{font-size:.85rem}.rim .figura{margin:.2em 0 .6em}' +
    '@media print{.rim{display:none}}';
  document.head.appendChild(st);
  var box = document.createElement('div');
  box.className = 'rim'; box.hidden = true; box.setAttribute('role', 'tooltip');
  document.body.appendChild(box);

  var su = null, tasti = false, attesa = 0, attesaTasti = 0;   // il rimando mostrato, se l'ha aperto la tastiera, i conti alla rovescia per aprire o chiudere

  function riempi(a) {
    var r = scegli(a);
    if (!r) return false;
    var z = r.b ? pezzo(r.b) : inizio(r.s), riga = function (tag, classe, testo) { var x = document.createElement(tag); x.className = classe; x.textContent = testo; return x; };
    var testa = riga('p', 'rim-testa', ''), corpo = riga('div', 'corpo', '');
    testa.id = 'rim-testa';
    testa.appendChild(riga('span', 'n', r.s.n)); testa.appendChild(document.createTextNode(' ' + r.s.titolo));
    box.textContent = ''; box.appendChild(testa);
    if (z.etichetta) box.appendChild(riga('p', 'rim-et', z.etichetta));
    z.nodi.forEach(function (x) { corpo.appendChild(x); });
    box.appendChild(corpo);
    return true;
  }
  function colloca(a) {   // sotto il rimando se c'è posto, altrimenti sopra
    var r = a.getClientRects()[0], barra = document.querySelector('.barra'), cima = barra ? Math.max(0, barra.getBoundingClientRect().bottom) : 0, h = document.documentElement;
    if (!r) return false;
    var giu = h.clientHeight - r.bottom - 18, insu = r.top - cima - 18, st = box.style;
    st.maxHeight = 'none'; st.left = st.top = '0'; box.hidden = false;
    var alta = box.offsetHeight, sotto = giu >= Math.min(alta, 300) || giu >= insu, max = Math.min(400, Math.max(110, sotto ? giu : insu));
    st.maxHeight = max + 'px';
    st.overscrollBehavior = alta > max ? 'contain' : 'auto';   // se non c'è niente da scorrere, la rotellina scorre la pagina
    alta = Math.min(alta, max);
    st.left = Math.max(12, Math.min(r.left - 28, h.clientWidth - box.offsetWidth - 12)) + 'px';
    st.top = (sotto ? r.bottom + 8 : r.top - 8 - alta) + 'px';
    box.scrollTop = 0;
    return true;
  }
  function chiudi() {
    clearTimeout(attesa); clearTimeout(attesaTasti);
    if (su) su.removeAttribute('aria-describedby');
    su = null; tasti = false; box.hidden = true;
  }
  function apri(a) {
    if (su === a) return;
    chiudi();
    if (!riempi(a) || !colloca(a)) { box.hidden = true; return; }
    su = a; a.setAttribute('aria-describedby', 'rim-testa');
  }
  function tra(ms, f) { clearTimeout(attesa); attesa = setTimeout(f, ms); }
  function rimando(e) { var a = e.target && e.target.closest ? e.target.closest('a.ref') : null; return a && !box.contains(a) ? a : null; }

  document.addEventListener('pointerover', function (e) {
    if (e.pointerType === 'touch') return;
    var a = rimando(e);
    if (a && a !== su) tra(su ? 90 : 180, function () { apri(a); });
    else if (a || box.contains(e.target)) clearTimeout(attesa);   // sul rimando o sul riquadro: resta aperto
    else if (su && !tasti) tra(240, chiudi);
    else clearTimeout(attesa);   // la tastiera ha il suo conto: se la pagina scorre sotto il mouse fermo il browser manda falsi movimenti
  });
  document.documentElement.addEventListener('pointerleave', function () { if (!tasti) tra(240, chiudi); });
  document.addEventListener('focusin', function (e) { var a = rimando(e); if (a && a.matches(':focus-visible')) { clearTimeout(attesaTasti); attesaTasti = setTimeout(function () { apri(a); tasti = su === a; }, 250); } });
  document.addEventListener('focusout', function (e) { clearTimeout(attesaTasti); if (su && e.target === su) chiudi(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') chiudi(); });
  document.addEventListener('click', function (e) { if (rimando(e) || (box.contains(e.target) && e.target.closest('a'))) chiudi(); });
  addEventListener('scroll', function (e) { if (su && e.target === document) chiudi(); }, { passive: true });
  addEventListener('resize', chiudi);

  window.Rimandi = { scegli: scegli, contesto: contesto, pezzo: pezzo, inizio: inizio, sezione: sezione, apri: apri, chiudi: chiudi };
})();
