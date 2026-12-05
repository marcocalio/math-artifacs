# -*- coding: utf-8 -*-
"""Citazioni tra virgolette che nella versione committata riprendevano alla lettera un'altra frase del libro
e che ora non la ritrovano più. uso: citazioni.py [riga_inizio riga_fine]"""
import sys,re,subprocess
from comune import *
norm=lambda s: re.sub(r'\s+',' ',nudo(s)).strip()
def cit(L):
    T=[norm(x) for x in L]; tutto='\n'.join(T); out={}
    for i,t in enumerate(T):
        for m in re.finditer(r'"([^"]{18,400})"|«([^»]{18,400})»',t):
            q=(m.group(1) or m.group(2)).strip(' .,;:')
            if len(q)<18: continue
            altrove = tutto.count(q) - t.count(q) > 0
            out[(i,q)]=altrove
    return out
vecchio=subprocess.run(['git','show','HEAD:sito/probabilita.html'],capture_output=True,text=True,cwd=os.path.dirname(os.path.dirname(LIBRO))).stdout.split('\n')
nuovo=righe(LIBRO)
a,b=(int(sys.argv[1]),int(sys.argv[2])) if len(sys.argv)>2 else (1,len(nuovo))
cv,cn=cit(vecchio),cit(nuovo)
agganciate=[(i,q) for (i,q),ok in cv.items() if ok]
print('citazioni agganciate nella versione committata:',len(agganciate))
rotte=0
Tn=[norm(x) for x in nuovo]; tutto='\n'.join(Tn)
for i,q in agganciate:
    if not (a<=i+1<=b): continue
    # la citazione nella nuova versione, stessa riga
    nuove=[qq for (j,qq),ok in cn.items() if j==i]
    ok=any(tutto.count(qq)-Tn[i].count(qq)>0 for qq in nuove if qq[:12]==q[:12] or qq[-12:]==q[-12:]) if nuove else False
    if q in Tn[i] and tutto.count(q)-Tn[i].count(q)>0: ok=True
    if not ok:
        rotte+=1; print(f'riga {i+1}: "{q[:150]}"')
print('citazioni che non ritrovano più l\'originale:',rotte)
