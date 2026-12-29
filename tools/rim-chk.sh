#!/bin/bash
# Collaudo dell'anteprima dei rimandi (sito/assets/js/rimandi.js) con Chrome da riga di comando.
# Per ogni rimando della pagina (a.ref) fa scegliere allo script il pezzo da mostrare e controlla che la sezione esista, che l'anteprima
# non sia vuota e che non restino id doppi. Scrive anche $RIM_OUT/scelte.tsv, da leggere a campione: riga, rimando, come ha scelto,
# tipo di blocco, somiglianza, frase attorno, inizio dell'anteprima (e, se ha mostrato l'inizio della sezione, il blocco scartato), sezione in cui sta il rimando, testo completo.
# Uso: tools/rim-chk.sh          (default RIM_OUT=/tmp/rim-out)
ROOT=$(cd "$(dirname "$0")/.." && pwd); OUT=${RIM_OUT:-/tmp/rim-out}; mkdir -p "$OUT"
CHROME=${CHROME:-"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"}
W=$(mktemp -d)
python3 - "$ROOT" "$W/pagina.html" <<'PY'
import re, sys
root, dest = sys.argv[1:]
s = open(root + '/sito/probabilita.html', encoding='utf-8').read()
s = re.sub(r'<script src="assets/js/[^"]+" defer></script>\n?', '', s)          # qui serve solo rimandi.js
s = s.replace('<head>', '<head><base href="file://%s/sito/">' % root, 1)
prova = r'''<script src="assets/js/rimandi.js"></script>
<script>
(function () {
  var R = window.Rimandi, righe = [], t0 = performance.now();
  var pulito = function (s) { return s.replace(/\s+/g, ' ').trim(); };
  var toc = [].slice.call(document.querySelectorAll('.wrap [data-toc]')), qui = 0;   // in quale sezione sta il rimando
  [].forEach.call(document.querySelectorAll('a.ref'), function (a) {
    if (a.closest('.rim')) return;
    while (toc[qui + 1] && (toc[qui + 1] === a.closest('[data-toc]') || toc[qui + 1].compareDocumentPosition(a) & 4)) qui++;
    var da = pulito(toc[qui].textContent).split(' ')[0].match(/^[0-9]+\.[0-9]+/);
    var c = R.contesto(a), r = R.scegli(a), n = pulito(a.textContent);
    if (!r) { righe.push([n, 'MANCA', '', '', '']); return; }
    var z = r.b ? R.pezzo(r.b) : R.inizio(r.s), t = pulito(z.nodi.map(function (x) { return x.textContent; }).join(' '));
    var id = z.nodi.some(function (x) { return x.id || x.querySelector('[id]'); });
    righe.push([n, r.come || 'inizio', r.b ? r.b.tipo : '', (r.quota || 0).toFixed(2), pulito(c.prima).slice(-150) + ' [[' + n + ']] ' + pulito(c.dopo).slice(0, 70), (z.etichetta ? '{' + z.etichetta + '} ' : '') + t.slice(0, 230), t.length ? '' : 'VUOTA', id ? 'ID' : '', r.scartato ? pulito(r.scartato.testo).slice(0, 150) : '', da ? da[0] : '', (z.etichetta || '') + ' ' + t]);
  });
  var ms = Math.round(performance.now() - t0), p = document.createElement('pre');
  p.id = 'esito'; p.textContent = JSON.stringify({ ms: ms, righe: righe });
  document.body.textContent = ''; document.body.appendChild(p);
})();
</script>'''
s = s.replace('</body>', prova + '</body>', 1)
open(dest, 'w', encoding='utf-8').write(s)
PY
"$CHROME" --headless=new --disable-gpu --allow-file-access-from-files --user-data-dir="$W/prof" --enable-logging=stderr --v=0 --virtual-time-budget=60000 --dump-dom "file://$W/pagina.html" > "$W/dom.html" 2> "$W/log"
python3 - "$W/dom.html" "$OUT/scelte.tsv" <<'PY'
import collections, html, json, re, sys
s = open(sys.argv[1], encoding='utf-8').read()
m = re.search(r'<pre id="esito">(.*?)</pre>', s, re.S)
if not m: sys.exit('ERRORE: la prova non è partita (vedi la console qui sotto)')
d = json.loads(html.unescape(m.group(1))); R = d['righe']
open(sys.argv[2], 'w', encoding='utf-8').write('\n'.join('\t'.join(str(x) for x in r) for r in R))
come = collections.Counter(r[1] for r in R); tipo = collections.Counter(r[2] for r in R if r[2])
print('rimandi', len(R), '| scelti', dict(come), '| blocchi', dict(tipo.most_common()))
print('tempo medio %.1f ms a rimando' % (d['ms'] / len(R)))
err = [r for r in R if r[1] == 'MANCA' or 'VUOTA' in r or 'ID' in r]
print('ERRORI', len(err), err[:5]); sys.exit(1 if err else 0)
PY
E=$?
grep -i 'CONSOLE' "$W/log" | grep -v -i 'DevTools' | head -5
rm -rf "$W"; exit $E
