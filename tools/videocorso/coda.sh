#!/bin/bash
# Monta più capitoli uno dopo l'altro: tools/videocorso/coda.sh 1 2 4   (registro in $VC_LAVORO/capN.log)
cd "$(dirname "$0")/../.." || exit 1
L=${VC_LAVORO:-../lavoro-probabilita/videocorso}
for n in "$@"; do node tools/videocorso/monta.mjs "$n" > "$L/cap$n.log" 2>&1; tail -1 "$L/cap$n.log"; done
