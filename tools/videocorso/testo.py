#!/usr/bin/env python3
"""Testo di un capitolo di sito/probabilita.html per chi scrive il copione: una sezione per file, con le frazioni scritte (a)/(b),
senza video, «Dipendenze da Analisi», risorse esterne e tendine di ripasso; le tendine con le dimostrazioni restano.
Uso: python3 tools/videocorso/testo.py N cartella"""
import html, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
cap, out = int(sys.argv[1]), sys.argv[2]
src = open(os.path.join(ROOT, 'sito', 'probabilita.html'), encoding='utf-8').read()
a = src.index('<section class="parte" id="parte%d"' % cap); b = src.find('<section class="parte" id="parte%d"' % (cap + 1))
body = src[a:b if b > 0 else src.index('</main>') if '</main>' in src else len(src)]

def via(s, apre):
    o, i = [], 0
    rx = re.compile(apre)
    while True:
        m = rx.search(s, i)
        if not m: return ''.join(o) + s[i:]
        o.append(s[i:m.start()]); tag = re.match(r'<(\w+)', m.group(0)).group(1)
        d, j, pat = 1, m.end(), re.compile(r'<(/?)%s\b[^>]*>' % tag)
        while d:
            n = pat.search(s, j); d += -1 if n.group(1) else 1; j = n.end()
        i = j

for apre in (r'<div class="box dipendenze"[^>]*>', r'<div class="box risorse"[^>]*>', r'<details class="aiuto"[^>]*>', r'<figure class="(?:pv|gi)"[^>]*>', r'<section class="videocorso"[^>]*>', r'<(?:script|style)\b[^>]*>'):
    body = via(body, apre)
conta = [0]
def pulito(t): return re.sub(r'<[^>]+>', '', t).strip()
def frac(s):
    rx = re.compile(r'<span class="frac"><span>((?:(?!<span class="frac">).)*?)</span><span>((?:(?!<span class="frac">).)*?)</span></span>', re.S)
    rb = re.compile(r'<span class="binom"[^>]*>\s*<span>(.*?)</span>\s*<span>(.*?)</span>\s*</span>', re.S)
    s = rb.sub(lambda m: 'C(%s, %s)' % (m.group(1), m.group(2)), s)
    def f(m):
        n, d = m.group(1), m.group(2)
        p = lambda x: x if re.fullmatch(r'[\w,.!]+', pulito(x)) else '(' + x + ')'
        return p(n) + '/' + p(d)
    while True:
        s2 = rx.sub(f, s)
        if s2 == s: return s
        s = s2
os.makedirs(out, exist_ok=True); tot = 0
intro = body[:body.index('<h3 ')]
for k, part in enumerate(re.split(r'(?=<h3 id="s-)', body)):
    m = re.match(r'<h3 id="(s-[\w-]+)"[^>]*><span class="n">([\d.]+)</span>\s*(.*?)</h3>', part, re.S)
    n = m.group(2) if m else '%d.0-introduzione' % cap
    c = [0]
    def fig(mm): c[0] += 1; al = re.search(r'aria-label="([^"]*)"', mm.group(0)); return '\n[figura %s#%d: %s]\n' % (n, c[0], al.group(1) if al else '')
    t = re.sub(r'<figure class="figura"[^>]*>.*?</figure>', lambda mm: fig(mm) + ''.join(re.findall(r'<figcaption>.*?</figcaption>', mm.group(0), re.S)), part, flags=re.S)
    t = re.sub(r'<svg.*?</svg>', '', t, flags=re.S)
    t = frac(t)
    t = re.sub(r'<summary>(.*?)</summary>', r'\n(\1)\n', t, flags=re.S)
    t = re.sub(r'<h4[^>]*>', '\n\n## ', t); t = re.sub(r'<h3[^>]*>', '\n# ', t); t = re.sub(r'</h[34]>', '\n', t)
    t = re.sub(r'<p class="capo">(.*?)</p>', r'\n[\1]\n', t, flags=re.S); t = re.sub(r'</p>', '\n', t)
    t = re.sub(r'<li[^>]*>', '\n- ', t); t = re.sub(r'<tr[^>]*>', '\n', t); t = re.sub(r'</t[dh]>', ' | ', t)
    t = re.sub(r'<sup>(.*?)</sup>', lambda mm: '^' + (mm.group(1) if len(pulito(mm.group(1))) < 2 else '{' + mm.group(1) + '}'), t, flags=re.S)
    t = re.sub(r'<sub>(.*?)</sub>', lambda mm: '_' + (mm.group(1) if len(pulito(mm.group(1))) < 2 else '{' + mm.group(1) + '}'), t, flags=re.S)
    t = re.sub(r'<br\s*/?>', '\n', t); t = html.unescape(re.sub(r'<[^>]+>', '', t))
    t = re.sub(r'[ \t\u00a0]+', ' ', t); t = re.sub(r'\n ', '\n', t); t = re.sub(r'\n\s*\n+', '\n', t).strip()
    open(os.path.join(out, n + '.txt'), 'w', encoding='utf-8').write(t + '\n'); tot += len(t)
    print(n, len(t), end='  ')
print('\ntotale', tot)
