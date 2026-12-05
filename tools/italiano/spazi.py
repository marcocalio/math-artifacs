# -*- coding: utf-8 -*-
"""uso: spazi.py <nome>... -- cerca spazi spariti o doppi nelle righe cambiate (Edit toglie lo spazio finale)"""
import sys,re,collections
from comune import *
PAT=[r'[=≤≥+−×·→,;:](?=<var>)', r'[a-zà-ùA-Z]{2,}(?=<var>)', r'</var>(?=[a-zà-ù]{2,})', r'[.;:,](?=[A-Za-zÀ-ú]{2,})', r'[a-zà-ù](?=<(?:b|i)>)', r'</(?:b|i|sub|sup)>(?=[a-zà-ù]{2,})', r'[=≤≥](?=\d)', r'\d(?=[=≤≥])', r'  +(?=\S)']
for nm in sys.argv[1:]:
    O=righe(f'{QUI}/orig/{nm}.html'); N=righe(f'{QUI}/chunks/{nm}.html'); k=0
    for i,(o,n) in enumerate(zip(O,N)):
        if o==n: continue
        for p in PAT:
            co=collections.Counter(m.group(0)+'|'+o[m.end():m.end()+12] for m in re.finditer(p,o.strip()))
            cn=collections.Counter(m.group(0)+'|'+n.strip()[m.end():m.end()+12] for m in re.finditer(p,n.strip()))
            if len(re.findall(p,n.strip()))>len(re.findall(p,o.strip())):
                for m in re.finditer(p,n.strip()):
                    s=n.strip(); fr=s[max(0,m.start()-40):m.end()+40]
                    if fr not in o: k+=1; print(f'{nm} riga {i+1}: …{fr}…')
    print(nm,'sospetti:',k)
