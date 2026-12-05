# -*- coding: utf-8 -*-
"""uso: python3 verifica.py <nome>   (es. c1a)  -- confronta chunks/<nome>.html con orig/<nome>.html"""
import sys,re,collections
from comune import *
nm=sys.argv[1]
O=righe(f'{QUI}/orig/{nm}.html'); N=righe(f'{QUI}/chunks/{nm}.html')
err=[];avv=[]
if len(O)!=len(N):
    print(f'ERRORE GRAVE: numero di righe diverso ({len(O)} -> {len(N)}). Non si aggiungono né si tolgono righe.'); sys.exit(1)
Z=zone(O); E=enunciati(O)
SIMB='≤≥<>=≠∈∉⊆⊇∪∩Σ∏→⟹⟺±×·∞√∅∖|~≈'
num=lambda s: collections.Counter(re.findall(r'\d+(?:[.,]\d+)*',nudo(s)))
simb=lambda s: collections.Counter(c for c in nudo(s) if c in SIMB)
cont=lambda s,t: collections.Counter(re.findall(r'<%s>(.*?)</%s>'%(t,t),s))
cambiate=0
for i,(o,n) in enumerate(zip(O,N)):
    if o==n: continue
    cambiate+=1; r=i+1
    if Z[i]: err.append(f'riga {r}: zona da non toccare (script/svg/risorse/video/grafico)')
    if strutturali(o)!=strutturali(n): err.append(f'riga {r}: tag strutturali o attributi cambiati')
    if bilancio(o)!=bilancio(n): err.append(f'riga {r}: tag non bilanciati ({bilancio(n)})')
    if ('<' in re.sub(r'<[^<>]+>','',n)) or ('>' in re.sub(r'<[^<>]+>','',n)): err.append(f'riga {r}: carattere < o > nudo nel testo (usa &lt; &gt;)')
    if re.search(r'&(?!(?:[a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);)',n): err.append(f'riga {r}: & non codificata')
    if n.strip()=='' and o.strip()!='': err.append(f'riga {r}: riga svuotata')
    d=[]
    if num(o)!=num(n): d.append('numeri: -%s +%s'%(dict(num(o)-num(n)),dict(num(n)-num(o))))
    if cont(o,'var')!=cont(n,'var'): d.append('variabili: -%s +%s'%(dict(cont(o,'var')-cont(n,'var')),dict(cont(n,'var')-cont(o,'var'))))
    if simb(o)!=simb(n): d.append('simboli: -%s +%s'%(dict(simb(o)-simb(n)),dict(simb(n)-simb(o))))
    lo,ln=len(nudo(o)),len(nudo(n))
    if lo>40 and (ln>1.5*lo or ln<0.75*lo): d.append(f'lunghezza {lo}->{ln}')
    if E[i]: d.append('ENUNCIATO')
    if d: avv.append(f'riga {r}: '+'; '.join(d))
print(f'{nm}: righe cambiate {cambiate} su {len(O)}')
print(f'ERRORI: {len(err)}'); [print('  '+e) for e in err]
if '--avvisi' in sys.argv:
    print(f'AVVISI (da rileggere): {len(avv)}'); [print('  '+a) for a in avv]
else:
    print(f'avvisi (numeri/variabili/simboli/lunghezza/enunciati cambiati): {len(avv)} -- controlla che in quelle righe la matematica sia identica')
    [print('  '+a) for a in avv if 'numeri' in a or 'variabili' in a]
sys.exit(1 if err else 0)
