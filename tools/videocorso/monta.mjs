/* monta.mjs — dal copione al video.  node tools/videocorso/monta.mjs N [opzioni]
     --copione file     copione diverso da copioni/capN.txt
     --solo-tempi       voce e tempi, senza immagini (controlla anche che le lavagne si disegnino)
     --foto t1,t2,…     (oppure «scene» = fine di ogni scena, «clip» = fine di ogni frase delle clip) solo i fotogrammi a quei secondi, in un PNG ciascuno ($VC_LAVORO/foto)
     --da s --a s       solo un pezzo
   Uscite: master MP4 in $VC_LAVORO/capN.mp4 (fuori dal repository) e segmenti HLS in sito/assets/corso/capN/. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { controlla, QUI, ROOT } from './copione.mjs';
import { daDire, daVedere } from './dici.mjs';

const arg = process.argv.slice(2), cap = +arg[0], opt = (k, d) => { const i = arg.indexOf('--' + k); return i < 0 ? d : arg[i + 1]; }, ha = (k) => arg.includes('--' + k);
const LAV = process.env.VC_LAVORO || path.resolve(ROOT, '../lavoro-probabilita/videocorso');
const FPS = 25, SEG = 20, DSF = +opt('scala', 1.5), CRF = opt('crf', '30'), VOCE = opt('voce', 'Alice'), RATE = opt('ritmo', '178'), NW = +opt('processi', 6);
const HZ = 22050;
const log = (...a) => console.log(`[cap ${cap}]`, ...a);
for (const d of ['voce', 'foto', 'tmp']) fs.mkdirSync(path.join(LAV, d), { recursive: true });

/* ---------- 1. copione ---------- */
const { err: err0, scene, S, V } = controlla(cap, opt('copione'));
const err = ha('bozza') ? err0.filter((e) => !e.startsWith('manca la sezione')) : err0; // --bozza: accetta un copione incompleto
if (err.length) { err.forEach((e) => console.error('ERRORE ' + e)); process.exit(1); }
for (const s of scene) if (s.tipo === 'sez') {
  const z = S.sez.find((x) => x.n === s.sez);
  if (z) { s.num = 'Sezione ' + z.n; s.titolo = z.t; s.blocchi = [{ voce: s.nota ? `Sezione ${z.n}. ${s.nota}.` : `Sezione ${z.n}. ${z.t}.` }]; }
  else if (s.sez === 'inizio') { s.num = 'Capitolo ' + cap; s.titolo = S.titolo; s.sotto = 'Calcolo delle probabilità · videocorso'; s.blocchi = [{ voce: `Capitolo ${cap}. ${s.nota || S.titolo}.` }]; }
  else { s.num = 'Capitolo ' + cap; s.titolo = s.nota || 'Riepilogo'; s.blocchi = [{ voce: (s.nota || 'Riepilogo') + '.' }]; }
}

/* ---------- 2. voce (con memoria: lo stesso testo non si rilegge due volte) ---------- */
const tutti = scene.flatMap((s) => s.blocchi);
let nTmp = 0;
async function parla(b) {
  const t = daDire(b.voce), h = crypto.createHash('sha1').update([VOCE, RATE, HZ, t].join('|')).digest('hex').slice(0, 20), f = path.join(LAV, 'voce', h + '.wav');
  if (!fs.existsSync(f)) {
    const tmp = f.replace('.wav', `.${process.pid}-${nTmp++}.tmp.wav`); // nome unico: due blocchi possono avere lo stesso testo
    await new Promise((ok, ko) => { const p = spawn('say', ['-v', VOCE, '-r', RATE, '-o', tmp, '--file-format=WAVE', `--data-format=LEI16@${HZ}`]); p.stdin.end(t); p.on('error', ko); p.on('close', (c) => (c ? ko(new Error('say: ' + t.slice(0, 80))) : ok())); });
    fs.renameSync(tmp, f);
  }
  const w = fs.readFileSync(f); let o = 12;
  while (w.toString('ascii', o, o + 4) !== 'data') o += 8 + w.readUInt32LE(o + 4);
  let pcm = w.subarray(o + 8, Math.min(w.length, o + 8 + w.readUInt32LE(o + 4)));
  const n = pcm.length >> 1, forte = (i) => Math.abs(pcm.readInt16LE(i * 2)) > 180; let a = 0, z = n - 1;
  while (a < n && !forte(a)) a += 8; while (z > a && !forte(z)) z -= 8;
  if (a >= n) throw new Error('voce muta: ' + t.slice(0, 80));
  a = Math.max(0, a - 900); z = Math.min(n, z + 2200);
  b.pcm = Buffer.from(pcm.subarray(a * 2, z * 2)); b.d = b.pcm.length / 2 / HZ; b.detto = t;
}
{ const coda = [...tutti]; const t0 = Date.now(); await Promise.all(Array.from({ length: 8 }, async () => { while (coda.length) await parla(coda.shift()); })); log(`voce: ${tutti.length} blocchi in ${((Date.now() - t0) / 1000).toFixed(0)} s`); }

/* ---------- 3. tempi ---------- */
/* quanto disegno c'è in un fotogramma: numero di elementi, ciascuno pesato con la sua opacità (compresa quella dei gruppi) */
function inchiostro(svg) {
  let tot = 0, op = 1; const pila = [];
  for (const m of svg.matchAll(/<(\/?)(\w+)([^>]*?)(\/?)>/g)) {
    if (m[1]) { op = pila.pop(); continue; }
    const o = / opacity="([\d.]+)"/.exec(m[3]), q = op * (o ? +o[1] : 1);
    if (/^(rect|circle|ellipse|line|path)$/.test(m[2])) tot += q; else if (m[2] === 'text') tot += 2 * q;
    if (!m[4]) { pila.push(op); op = q; }
  }
  return tot;
}
/* ultimo istante fra c0 e c1 in cui il disegno è completo, prima della dissolvenza finale */
function pieno(v, c0, c1) {
  const a = Math.max(c0 + 0.35 * (c1 - c0), c1 - 2.6); let max = 0, buono = a;
  for (let t = a; t <= c1 - 0.04; t += 0.05) { const k = inchiostro(v.frame(t)); if (k < 0.86 * max) return buono; if (k >= 0.985 * max) buono = t; max = Math.max(max, k); }
  return c1 - 0.05;
}
let T = 0; const q = (x) => Math.round(x * FPS) / FPS;
let sezN = 0;
for (const s of scene) {
  s.t0 = T; if (s.tipo === 'sez') { const i = S.sez.findIndex((z) => z.n === s.sez); sezN = i + 1; }
  const z = S.sez.find((x) => x.n === s.sez); if (z) { s.sezTit = z.t; s.sezN = sezN; } else s.sez = s.tipo === 'sez' ? '' : '';
  T += s.tipo === 'sez' ? 0.35 : 0.3;
  const v = s.tipo === 'clip' ? V[s.id] : null;
  s.blocchi.forEach((b, i) => {
    b.t0 = q(i ? T : s.t0); const voce0 = Math.max(T, b.t0 + (s.tipo === 'lav' && b.cont ? 0.25 : 0)); b.v0 = voce0;
    let d = voce0 - b.t0 + b.d + (s.tipo === 'sez' ? 0.7 : 0.42);
    if (v) {
      b.c0 = v.caps[b.da][0]; b.fine = b.a + 1 >= v.caps.length; b.c1 = b.fine ? v.dur : v.caps[b.a + 1][0];
      // la clip segue la voce: di norma al più 1,3 volte più svelta o 1,45 più lenta, poi aspetta nel punto in cui il disegno è completo
      // (b.fermo); la coda, dove di solito gli elementi si dissolvono, scorre in fretta alla fine del blocco. Nell'ultimo blocco la coda non si vede.
      b.fermo = pieno(v, b.c0, b.c1); b.coda = (b.c1 - b.fermo) / 1.4;
      const parlato = d, corsa = (k) => (b.fermo - b.c0) / k + (b.fine ? 0 : b.coda);
      d = Math.max(parlato, corsa(1.3)); if (d > parlato + 1.8) d = Math.max(parlato + 1.8, corsa(2.6)); // niente silenzi lunghi: piuttosto la clip corre
      b.tot = d;
      b.vel = Math.max((b.fermo - b.c0) / (d - (b.fine ? 0 : b.coda)), 1 / 1.45);
    }
    T = q(b.t0 + d);
  });
  T = q(T + (s.tipo === 'sez' ? 0 : 0.35)); s.t1 = T;
}
const dur = T; log(`durata ${(dur / 60).toFixed(1)} minuti, ${scene.length} scene`);
{ const f = tutti.filter((b) => b.voce), l = f.slice(1).map((b, i) => [b.v0 - f[i].v0 - f[i].d, f[i].v0 + f[i].d]).filter((x) => x[0] > 3); if (l.length) log('silenzi oltre 3 s: ' + l.map((x) => `${x[1].toFixed(0)} s (${x[0].toFixed(1)})`).join(', ')); }
const dati = { cap, titolo: S.titolo, css: S.css, figure: S.figure, nSez: S.sez.length, dur, scene: scene.map((s) => ({ ...s, blocchi: s.blocchi.map(({ pcm, ...b }) => b) })) };

/* ---------- 4. browser senza finestra, guidato con il protocollo DevTools ---------- */
const CHROME = process.env.CHROME || (() => {
  const base = path.join(os.homedir(), 'Library/Caches/ms-playwright');
  const c = fs.existsSync(base) ? fs.readdirSync(base).filter((x) => x.startsWith('chromium_headless_shell')).map((x) => execFileSync('find', [path.join(base, x), '-maxdepth', '3', '-type', 'f', '-perm', '+111', '-name', '*headless*shell*']).toString().trim().split('\n')[0]).filter(Boolean) : [];
  return c.pop() || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
})();
async function apri() {
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'vc-'));
  const p = spawn(CHROME, ['--headless', '--remote-debugging-port=0', '--user-data-dir=' + prof, '--allow-file-access-from-files', '--hide-scrollbars', '--force-device-scale-factor=' + DSF, '--window-size=1280,720', '--no-first-run', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const url = await new Promise((ok, ko) => { let b = ''; p.stderr.on('data', (d) => { b += d; const m = /ws:\/\/\S+/.exec(b); if (m) ok(m[0]); }); p.on('exit', () => ko(new Error('browser chiuso: ' + b.slice(-300)))); });
  const { host } = new URL(url), pag = (await (await fetch(`http://${host}/json/list`)).json()).find((x) => x.type === 'page');
  const ws = new WebSocket(pag.webSocketDebuggerUrl); await new Promise((ok) => (ws.onopen = ok));
  let id = 0; const att = new Map(), ev = [];
  ws.onmessage = (m) => { const r = JSON.parse(m.data); if (r.id) { const a = att.get(r.id); att.delete(r.id); r.error ? a[1](new Error(r.error.message)) : a[0](r.result); } else ev.forEach((f) => f(r)); };
  const cmd = (method, params = {}) => new Promise((ok, ko) => { att.set(++id, [ok, ko]); ws.send(JSON.stringify({ id, method, params })); });
  const js = async (e) => { const r = await cmd('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  await cmd('Page.enable');
  await cmd('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: DSF, mobile: false });
  const car = new Promise((ok) => ev.push((r) => r.method === 'Page.loadEventFired' && ok()));
  await cmd('Page.navigate', { url: 'file://' + path.join(QUI, 'regia.html') }); await car;
  const lib = fs.readdirSync(path.join(ROOT, 'sito/assets/js')).filter((x) => /^pv-parte.*\.js$/.test(x)).sort();
  for (const f of lib) await js(fs.readFileSync(path.join(ROOT, 'sito/assets/js', f), 'utf8') + '\n;0');
  // due volte: la prima fa caricare i caratteri di KaTeX, la seconda misura le righe con i caratteri giusti
  await js(`window.DATI=${JSON.stringify(dati)};VC.carica(DATI).then(() => Promise.all([...document.fonts].map((f) => f.load().catch(() => 0)))).then(() => document.fonts.ready).then(() => 0)`);
  const errori = await js('VC.carica(DATI)');
  return { cmd, js, errori, scatta: async (o = { format: 'jpeg', quality: 94 }) => Buffer.from((await cmd('Page.captureScreenshot', { ...o, optimizeForSpeed: true })).data, 'base64'), chiudi: async () => { ws.close(); p.kill(); await new Promise((ok) => p.on('close', ok)); fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5 }); } };
}
const prova = await apri();
if (prova.errori.length) { prova.errori.forEach((e) => console.error('ERRORE ' + e)); if (!ha('comunque')) { await prova.chiudi(); process.exit(1); } }
if (ha('solo-tempi')) { await prova.chiudi(); fs.writeFileSync(path.join(LAV, `cap${cap}-tempi.json`), JSON.stringify(dati.scene.map((s) => ({ t0: s.t0, tipo: s.tipo, sez: s.sez, id: s.id, titolo: s.titolo, blocchi: s.blocchi.map((b) => [b.t0, b.detto]) })), null, 1)); log('lavagne a posto'); process.exit(0); }
if (ha('foto')) {
  if (!opt('foto')) { console.error('--foto senza istanti'); await prova.chiudi(); process.exit(1); }
  const ts = opt('foto') === 'clip' ? dati.scene.filter((s) => s.tipo === 'clip').flatMap((s) => s.blocchi.map((b) => b.t0 + b.tot - b.coda - 0.1)) : opt('foto') === 'scene' ? dati.scene.filter((s) => s.tipo !== 'sez').map((s) => s.t1 - 0.4) : opt('foto').split(',').map(Number);
  for (const t of ts) { await prova.js(`VC.disegna(${t})`); fs.writeFileSync(path.join(LAV, 'foto', `cap${cap}-${String(Math.round(t * 10)).padStart(6, '0')}.jpg`), await prova.scatta()); }
  await prova.chiudi(); log(ts.length + ' fotogrammi in ' + path.join(LAV, 'foto')); process.exit(0);
}

/* ---------- 5. immagini: un pezzo per processo, tagliato sui multipli di SEG ---------- */
const da = +opt('da', 0), fino = Math.min(dur, +opt('a', dur)), TMP = path.join(LAV, 'tmp', 'cap' + cap + '-' + process.pid); fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(TMP, { recursive: true });
const nf0 = Math.round(da * FPS), nf1 = Math.round(fino * FPS), blocco = SEG * FPS * 3, pezzi = [];
for (let a = nf0; a < nf1; a += blocco) pezzi.push([a, Math.min(nf1, a + blocco), path.join(TMP, String(pezzi.length).padStart(4, '0') + '.mp4')]);
let fatti = 0, scatti = 0; const t0 = Date.now(), coda = pezzi.slice();
async function lavora(br) {
  while (coda.length) {
    const [a, b, f] = coda.shift();
    // un file per ogni immagine diversa, con la sua durata: i fotogrammi fermi non si ricodificano da capo
    const dir = f.replace('.mp4', ''); fs.mkdirSync(dir);
    let key = null, da0 = a, nome = ''; const lista = [], chiudi = (n) => nome && lista.push(`file '${nome}'\nduration ${((n - da0) / FPS).toFixed(4)}`);
    for (let n = a; n < b; n++) {
      const k = await br.js(`VC.disegna(${n / FPS})`);
      if (k !== key) { chiudi(n); nome = path.join(dir, n + '.jpg'); da0 = n; fs.writeFileSync(nome, await br.scatta()); key = k; scatti++; }
      fatti++;
    }
    chiudi(b); lista.push(`file '${nome}'`); fs.writeFileSync(path.join(dir, 'l.txt'), lista.join('\n'));
    await new Promise((ok, ko) => spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'l.txt'), '-vf', `scale=out_range=tv:out_color_matrix=bt709,format=yuv420p,fps=${FPS}`, '-frames:v', String(b - a), '-c:v', 'libx264', '-preset', opt('preset', 'veryfast'), '-tune', 'animation', '-crf', CRF, '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-profile:v', 'high', '-g', String(SEG * FPS), '-keyint_min', String(SEG * FPS), '-sc_threshold', '0', '-bf', '3', '-threads', '3', f], { stdio: ['ignore', 'inherit', 'inherit'] }).on('close', (c) => (c ? ko(new Error('ffmpeg ' + f)) : ok())));
    fs.rmSync(dir, { recursive: true });
    log(`${Math.round((100 * fatti) / (nf1 - nf0))}%  ${scatti} scatti, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  await br.chiudi();
}
await Promise.all([lavora(prova), ...Array.from({ length: Math.min(NW, pezzi.length) - 1 }, async () => lavora(await apri()))]);

/* ---------- 6. audio, unione, segmenti ---------- */
const pcm = Buffer.alloc(Math.ceil(dur * HZ) * 2);
for (const b of tutti) b.pcm.copy(pcm, Math.round(b.v0 * HZ) * 2);
const raw = path.join(TMP, 'voce.raw'); fs.writeFileSync(raw, pcm.subarray(Math.round(da * HZ) * 2, Math.round(fino * HZ) * 2));
fs.writeFileSync(path.join(TMP, 'lista.txt'), pezzi.map((p) => `file '${p[2]}'`).join('\n'));
const nome = da || fino < dur ? `cap${cap}-prova` : `cap${cap}`, mp4 = path.join(LAV, nome + '.mp4');
const ff = (a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' });
for (const [a, b, f] of pezzi) { const n = parseInt(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=nb_frames', '-of', 'csv=p=0', f]).toString()); if (n !== b - a) throw new Error(`${f}: ${n} fotogrammi invece di ${b - a}`); }
// volume: la voce sintetica è costante, quindi basta misurare i primi 5 minuti e applicare un guadagno fisso (loudnorm è lentissimo)
const mis = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-t', '300', '-f', 's16le', '-ar', String(HZ), '-ac', '1', '-i', raw, '-af', 'highpass=f=70,ebur128', '-f', 'null', '-']).stderr.toString(), guadagno = -17 - parseFloat(/I:\s+(-?[\d.]+) LUFS[^]*$/.exec(mis.slice(mis.lastIndexOf('Integrated')))[1]);
log(`guadagno ${guadagno.toFixed(1)} dB`);
ff(['-f', 'concat', '-safe', '0', '-i', path.join(TMP, 'lista.txt'), '-f', 's16le', '-ar', String(HZ), '-ac', '1', '-i', raw, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', `highpass=f=70,volume=${guadagno.toFixed(2)}dB,alimiter=limit=0.84:level=false`, '-ar', '22050', '-c:a', 'aac', '-b:a', '36k', '-movflags', '+faststart', '-metadata', `title=Capitolo ${cap}. ${S.titolo}`, '-metadata:s:a:0', 'language=ita', mp4]);
log(`master ${mp4}: ${(fs.statSync(mp4).size / 1e6).toFixed(1)} MB`);
const OUT = opt('uscita') ? path.resolve(opt('uscita')) : nome.endsWith('prova') ? path.join(LAV, nome) : path.join(ROOT, 'sito/assets/corso/cap' + cap);
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
ff(['-i', mp4, '-map', '0', '-c', 'copy', '-f', 'hls', '-hls_time', String(SEG), '-hls_playlist_type', 'vod', '-hls_segment_type', 'fmp4', '-hls_fmp4_init_filename', 'inizio.mp4', '-hls_segment_filename', path.join(OUT, 's%03d.m4s'), path.join(OUT, 'video.m3u8')]);

/* ---------- 7. sottotitoli, indice delle sezioni, copertina ---------- */
const hms = (t) => { const s = Math.max(0, t - da), p = (n, k = 2) => String(n).padStart(k, '0'); return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(Math.floor(s) % 60)}.${p(Math.floor((s % 1) * 1000), 3)}`; };
const cue = [];
for (const b of tutti) {
  if (b.v0 < da || b.v0 + b.d > fino + 0.5) continue;
  const testo = daVedere(b.voce), fr = [];
  for (const f of testo.split(/(?<=[.;:?!])\s+(?=\S)/)) { if (fr.length && fr[fr.length - 1].length + f.length < 46) fr[fr.length - 1] += ' ' + f; else fr.push(f); }
  const pz = fr.flatMap((f) => { if (f.length <= 96) return [f]; const n = Math.ceil(f.length / 84), o = []; let r = f; for (let k = n; k > 1; k--) { const m = r.length / k; let c = r.lastIndexOf(', ', m + 18); if (c < m - 26) c = r.lastIndexOf(' ', m + 6); if (c <= 0) break; o.push(r.slice(0, c + 1).trim()); r = r.slice(c + 1).trim(); } o.push(r); return o; });
  const tot = pz.reduce((a, x) => a + x.length + 4, 0); let t = b.v0;
  pz.forEach((x) => { const d = (b.d * (x.length + 4)) / tot; cue.push(`${hms(t)} --> ${hms(t + d - 0.04)}\n${x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}`); t += d; });
}
fs.writeFileSync(path.join(OUT, 'sottotitoli.vtt'), 'WEBVTT\n\n' + cue.join('\n\n') + '\n');
fs.writeFileSync(path.join(OUT, 'indice.json'), JSON.stringify({ capitolo: cap, titolo: S.titolo, durata: Math.round(fino - da), sezioni: scene.filter((s) => s.tipo === 'sez' && s.sezN && s.t0 >= da && s.t0 < fino).map((s) => [Math.round((s.t0 - da) * 100) / 100, s.sez, s.titolo, S.sez.find((z) => z.n === s.sez)?.id]) }));
ff(['-ss', String(Math.min(1.6, (fino - da) / 2)), '-i', mp4, '-frames:v', '1', '-vf', 'scale=1280:-2', '-q:v', '4', path.join(OUT, 'copertina.jpg')]);
fs.rmSync(TMP, { recursive: true, force: true });
const peso = fs.readdirSync(OUT).reduce((a, f) => a + fs.statSync(path.join(OUT, f)).size, 0);
log(`pubblicazione ${OUT}: ${fs.readdirSync(OUT).length} file, ${(peso / 1e6).toFixed(1)} MB; tempo ${((Date.now() - t0) / 1000).toFixed(0)} s`);
