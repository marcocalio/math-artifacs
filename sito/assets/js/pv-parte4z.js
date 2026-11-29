/* =========================================================================
   pv-parte4z.js — ripasso della Parte 4 (Teoremi limite e processi di Poisson): mette in fila, nell'ordine
   del capitolo, le clip delle sezioni 4.1-4.42, che stanno in pv-parte4.js, pv-parte4b.js, pv-parte4c.js,
   pv-parte4d.js, pv-parte4e.js (e philimite, in pv-parte3d.js) e si caricano prima di questo file.
   ========================================================================= */
(function () {
  'use strict';
  PV.seq('parte4', [
    'markovdis', 'chebyshev', 'larghe', 'medianoss', 'convprob', 'lgndebole',
    'quanteprove', 'nondice', 'montecarlo',
    'ondapicco', 'borelcantelli', 'lgnforte', 'cauchylgn', 'legami',
    'campana', 'tlcstandard', 'demoivre', 'correzione', 'quantidati', 'philimite',
    'poissonproc', 'attesepoisson', 'sovrapposizione', 'assottigliamento', 'condpunti', 'simulaproc',
  ], {
    title: 'Ripasso della Parte 4',
    alt: 'Ripasso in video della Parte 4: le animazioni delle singole sezioni una dopo l’altra, ciascuna preceduta da un cartello con il titolo.',
  });
})();
