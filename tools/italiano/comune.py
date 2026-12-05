# -*- coding: utf-8 -*-
import re,html,json,os,collections
QUI=os.path.dirname(os.path.abspath(__file__))
LIBRO='/Users/marcocalio/Desktop/Artifacs-web/analisi-per-cloudflare/sito/probabilita.html'
def righe(p): return open(p,encoding='utf-8').read().split('\n')
def nudo(s): return html.unescape(re.sub(r'<[^<>]+>','',s))
INLINE={'var','sub','sup','b','i','em','strong'}
def tags(s): return re.findall(r'<[^<>]+>',s)
def nome(t): return re.match(r'</?([a-zA-Z0-9]+)',t).group(1).lower()
def strutturali(s): return [t for t in tags(s) if nome(t) not in INLINE]
def bilancio(s):
    c=collections.Counter()
    for t in tags(s):
        if t.endswith('/>'): continue
        c[nome(t)]+= -1 if t.startswith('</') else 1
    return {k:v for k,v in c.items() if v}
def zone(L):
    """righe da non toccare: script, svg, style, riquadri risorse, figure pv/gi"""
    Z=[False]*len(L); dentro=None; prof=0
    for i,x in enumerate(L):
        if dentro is None:
            for ap,ch,nm in [('<script','</script>','script'),('<svg','</svg>','svg'),('<style','</style>','style'),('<figure class="gi"','</figure>','gi'),('<figure class="pv"','</figure>','pv')]:
                if ap in x:
                    Z[i]=True
                    if ch not in x: dentro=(ch,None)
                    break
            else:
                if '<div class="box risorse"' in x:
                    Z[i]=True; prof=len(re.findall(r'<div\b',x))-x.count('</div>')
                    if prof>0: dentro=('div',None)
        else:
            Z[i]=True
            if dentro[0]=='div':
                prof+=len(re.findall(r'<div\b',x))-x.count('</div>')
                if prof<=0: dentro=None
            elif dentro[0] in x: dentro=None
    return Z
def enunciati(L):
    E=[False]*len(L); prof=0
    for i,x in enumerate(L):
        if prof==0 and re.search(r'<div class="box (teorema|def)"',x):
            prof=len(re.findall(r'<div\b',x))-x.count('</div>'); E[i]=True; continue
        if prof>0:
            E[i]=True; prof+=len(re.findall(r'<div\b',x))-x.count('</div>')
    return E
