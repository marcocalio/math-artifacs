/* =========================================================================
   pv-parte5z.js — ripasso della Parte 5 (Catene di Markov): mette in fila, nell'ordine del capitolo, le clip
   delle sezioni 5.1-5.36, che stanno in pv-parte5.js, pv-parte5b.js e pv-parte5c.js e si caricano prima di
   questo file.
   ========================================================================= */
(function () {
  'use strict';
  PV.seq('parte5', [
    'catenameteo', 'matricegrafo', 'percorsomk', 'potenzemk', 'duestati', 'legaleggen',
    'classimk', 'periodomk', 'ricorrenzamk',
    'primopasso', 'patternmk', 'rovinamk',
    'stazionariamk', 'convergenzamk', 'ergodicomk', 'bilanciomk', 'pagerank',
  ], {
    title: 'Ripasso della Parte 5',
    alt: 'Ripasso in video della Parte 5: le animazioni delle singole sezioni una dopo l’altra, ciascuna preceduta da un cartello con il titolo.',
  });
})();
