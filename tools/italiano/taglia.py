# -*- coding: utf-8 -*-
import sys,re,json
from comune import *
# uso: taglia.py <prefisso> <riga_inizio> <riga_fine> <n_blocchi>
pre,a,b,n=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4])
L=righe(LIBRO); seg=L[a-1:b]
tot=sum(len(x.encode()) for x in seg); meta=tot/n
tagli=[0]; acc=0
for i,x in enumerate(seg):
    if i>0 and re.match(r'\s*<h3 id="s-',x) and acc>=meta*len(tagli) and len(tagli)<n:
        tagli.append(i)
    acc+=len(x.encode())
tagli.append(len(seg))
man=json.load(open(QUI+'/manifest.json')) if os.path.exists(QUI+'/manifest.json') else {}
for k in range(len(tagli)-1):
    nm=pre+'abcdefgh'[k]; blocco=seg[tagli[k]:tagli[k+1]]
    for d in ('chunks','orig'):
        open(f'{QUI}/{d}/{nm}.html','w',encoding='utf-8').write('\n'.join(blocco))
    man[nm]={'a':a+tagli[k],'b':a+tagli[k+1]-1}
    print(nm,man[nm],len(blocco),'righe',sum(len(x.encode()) for x in blocco)//1024,'KB',' max riga',max(len(x) for x in blocco))
json.dump(man,open(QUI+'/manifest.json','w'),indent=1)
