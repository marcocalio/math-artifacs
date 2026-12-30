#!/usr/bin/env python3
"""Collaudo di un video montato: tratti con lo schermo quasi vuoto, silenzi lunghi, durate, sottotitoli, pezzi HLS.
Uso: python3 tools/videocorso/collauda.py N [N…]"""
import json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAV = os.environ.get('VC_LAVORO', os.path.join(ROOT, '../lavoro-probabilita/videocorso'))
def sh(*a): return subprocess.run(a, capture_output=True)
def ora(t): return '%d:%02d:%02d' % (t // 3600, t // 60 % 60, t % 60)
def prova(n):
    mp4, d, o = f'{LAV}/cap{n}.mp4', f'{ROOT}/sito/assets/corso/cap{n}', []
    dur = {}
    for k in ('v', 'a'): dur[k] = float(sh('ffprobe', '-v', 'error', '-select_streams', k, '-show_entries', 'stream=duration', '-of', 'csv=p=0', mp4).stdout.decode().strip().strip(','))
    o.append(f'capitolo {n}: {dur["v"] / 60:.1f} min, scarto audio-video {dur["a"] - dur["v"]:+.2f} s')
    # a pezzi in parallelo: la decodifica in 1080p è la parte lenta
    K = 4; passo = -(-dur['v'] // K // 20) * 20 + 20
    def pezzo(k): return sh('ffmpeg', '-v', 'error', '-ss', str(k * passo), '-skip_frame', 'noref', '-threads', '3', '-i', mp4, '-t', str(passo), '-an', '-vf', 'fps=2,scale=160:90:flags=fast_bilinear,format=gray', '-f', 'rawvideo', '-').stdout
    with ThreadPoolExecutor(K) as ex: parti = [x[:int(passo * 2) * 160 * 90] for x in ex.map(pezzo, [k for k in range(K) if k * passo < dur['v']])]
    raw = b''.join(parti)
    N = 160 * 90; vuoti, ini = [], None
    for i in range(len(raw) // N):
        f = raw[i * N:i * N + 160 * 82]           # senza la barra in basso
        ink = sum(1 for p in f[::3] if p < 225)
        if ink < 12: ini = i if ini is None else ini
        elif ini is not None:
            if i - ini >= 4: vuoti.append((ini / 2, (i - ini) / 2))
            ini = None
    o.append('  schermo vuoto oltre 2 s: ' + (', '.join(f'{ora(t)} ({k:.1f} s)' for t, k in vuoti) or 'mai'))
    e = sh('ffmpeg', '-hide_banner', '-nostats', '-i', mp4, '-vn', '-af', 'silencedetect=n=-45dB:d=3', '-f', 'null', '-').stderr.decode()
    sil = [(float(a) - float(b), float(b)) for a, b in re.findall(r'silence_end: ([\d.]+) \| silence_duration: ([\d.]+)', e)]
    o.append('  silenzi oltre 3 s: ' + (', '.join(f'{ora(t)} ({k:.1f} s)' for t, k in sil) or 'nessuno'))
    m3 = open(d + '/video.m3u8').read(); pz = re.findall(r'^s\d+\.m4s$', m3, re.M); manca = [p for p in pz if not os.path.exists(f'{d}/{p}')]
    peso = [os.path.getsize(f'{d}/{f}') for f in os.listdir(d)]
    vtt = open(d + '/sottotitoli.vtt').read(); idx = json.load(open(d + '/indice.json'))
    o.append(f'  pezzi {len(pz)} (mancanti {len(manca)}), {sum(peso) / 1e6:.0f} MB, il più grande {max(peso) / 1e6:.1f} MB; sottotitoli {vtt.count("-->")}, graffe rimaste {len(re.findall(r"::", vtt))}; sezioni {len(idx["sezioni"])}')
    return '\n'.join(o)
for n in sys.argv[1:]: print(prova(n), flush=True)
