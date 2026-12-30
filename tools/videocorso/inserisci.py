#!/usr/bin/env python3
"""Mette (o aggiorna) in sito/probabilita.html la sezione «Videocorso» all'inizio di ogni capitolo, la voce nell'indice laterale e lo script.
Legge sito/assets/corso/capN/indice.json. Si può rilanciare quante volte si vuole.  python3 tools/videocorso/inserisci.py [--apply]"""
import html, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P = os.path.join(ROOT, 'sito', 'probabilita.html'); s0 = s = open(P, encoding='utf-8').read()
def hms(t):
    t = int(t); h, m, x = t // 3600, t // 60 % 60, t % 60
    return '%d:%02d:%02d' % (h, m, x) if h else '%d:%02d' % (m, x)
s = re.sub(r'\n<section class="videocorso".*?</section>\n', '\n', s, flags=re.S)
s = re.sub(r'<li><a href="#videocorso-\d"><span class="n">▶</span>.*?</a></li>', '', s, flags=re.S)
for n in range(1, 7):
    d = os.path.join(ROOT, 'sito/assets/corso/cap%d' % n)
    if not os.path.exists(d + '/indice.json'): print('capitolo', n, 'senza video: salto'); continue
    j = json.load(open(d + '/indice.json', encoding='utf-8')); e = lambda x: html.escape(html.unescape(x), quote=True)
    minuti = round(j['durata'] / 60)
    voci = ''.join('<li><button type="button" data-t="%s" data-id="%s" data-n="%s" data-tit="%s"><span class="m">%s</span><span>%s %s</span></button></li>\n' % (t, i, num, e(tit), hms(t), num, e(tit)) for t, num, tit, i in j['sezioni'])
    blocco = '''
<section class="videocorso" id="videocorso-%d" data-corso="%d" data-toc>
<h3>Videocorso del capitolo %d</h3>
<p class="co-info">Tutto il capitolo in un solo video di %d minuti, con voce in italiano e sottotitoli. Dall’elenco delle sezioni salti al punto che ti serve.</p>
<video controls playsinline preload="none" poster="assets/corso/cap%d/copertina.jpg"><track kind="captions" srclang="it" label="Italiano" src="assets/corso/cap%d/sottotitoli.vtt"></video>
<div class="co-ora"><a>Introduzione</a><span class="co-vel" role="group" aria-label="Velocità"><button type="button" data-v="0.85" aria-pressed="false">0,85×</button><button type="button" data-v="1" aria-pressed="true">1×</button><button type="button" data-v="1.25" aria-pressed="false">1,25×</button><button type="button" data-v="1.5" aria-pressed="false">1,5×</button></span></div>
<details><summary>Le sezioni del video, con il minuto</summary><ol>
%s</ol></details>
</section>
''' % (n, n, n, minuti, n, n, voci)
    a = s.index('<section class="parte" id="parte%d"' % n); h = s.index('</header>', a) + len('</header>')
    s = s[:h] + blocco + s[h:].lstrip('\n')
    m = re.search(r'(<li class="macro"><a href="#parte%d">.*?<ol class="sotto">)' % n, s, re.S)
    s = s[:m.end()] + '<li><a href="#videocorso-%d"><span class="n">▶</span>Videocorso del capitolo</a></li>' % n + s[m.end():]
    print('capitolo', n, minuti, 'minuti,', len(j['sezioni']), 'sezioni')
if 'src="assets/js/corso.js"' not in s:
    s = s.replace('<script src="assets/js/segnaposto.js" defer></script>', '<script src="assets/js/corso.js" defer></script>\n<script src="assets/js/segnaposto.js" defer></script>')
if '--apply' in sys.argv: open(P, 'w', encoding='utf-8').write(s); print('scritto')
else: print('prova a secco: %+d caratteri' % (len(s) - len(s0)))
