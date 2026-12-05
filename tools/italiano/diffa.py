# -*- coding: utf-8 -*-
"""uso: diffa.py <nome>  -> diff/<nome>.txt  (testo nudo, solo i tratti cambiati con un po' di contesto)"""
import sys,difflib
from comune import *
nm=sys.argv[1]; man=json.load(open(QUI+'/manifest.json'))[nm]
O=righe(f'{QUI}/orig/{nm}.html'); N=righe(f'{QUI}/chunks/{nm}.html'); E=enunciati(O)
out=[]
for i,(o,n) in enumerate(zip(O,N)):
    if o==n: continue
    a,b=nudo(o).strip(),nudo(n).strip()
    if a==b: out.append(f'{man["a"]+i} [solo tag]'); continue
    ops=[x for x in difflib.SequenceMatcher(None,a,b,autojunk=False).get_opcodes() if x[0]!='equal']
    # raggruppa i tratti vicini
    gr=[]
    for op in ops:
        if gr and op[1]-gr[-1][1]<70: gr[-1]=[gr[-1][0],op[2],gr[-1][2],op[4]]
        else: gr.append([op[1],op[2],op[3],op[4]])
    out.append(f'{man["a"]+i}'+(' [ENUNCIATO]' if E[i] else ''))
    for s1,e1,s2,e2 in gr:
        c=40
        out.append('  - '+a[max(0,s1-c):e1+c]); out.append('  + '+b[max(0,s2-c):e2+c])
open(f'{QUI}/diff/{nm}.txt','w',encoding='utf-8').write('\n'.join(out)+'\n')
print(nm,'righe cambiate:',sum(1 for o,n in zip(O,N) if o!=n),'| caratteri diff:',sum(len(x) for x in out))
