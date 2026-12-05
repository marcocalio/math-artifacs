# -*- coding: utf-8 -*-
"""uso: monta.py <nome> [...]  -- scrive i blocchi rivisti nel libro (stesso intervallo di righe)"""
import sys
from comune import *
man=json.load(open(QUI+'/manifest.json')); L=righe(LIBRO)
for nm in sys.argv[1:]:
    a,b=man[nm]['a'],man[nm]['b']; O=righe(f'{QUI}/orig/{nm}.html'); N=righe(f'{QUI}/chunks/{nm}.html')
    assert len(O)==len(N)==b-a+1,(nm,'righe')
    assert L[a-1:b]==O,(nm,'il libro non coincide più con la copia di partenza')
    L[a-1:b]=N; print('montato',nm,a,b)
open(LIBRO,'w',encoding='utf-8').write('\n'.join(L))
