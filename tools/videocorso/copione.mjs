/* copione.mjs — legge un copione (copioni/capN.txt) e lo controlla. Formato in BRIEF.md.
   Uso: node tools/videocorso/copione.mjs N        controllo: sezioni mancanti, simboli nella voce, sottotitoli coperti, durata stimata */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { daDire, daVedere, fuoriGraffe, autoLetture } from './dici.mjs';
export const QUI = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(QUI, '../..');
const JS = path.join(ROOT, 'sito/assets/js');

export function caricaClip() {
  const ctx = vm.createContext({ console, Math, Number, String, Array, Object, JSON, RangeError, Error });
  ctx.globalThis = ctx;
  for (const f of ['pv.js', ...fs.readdirSync(JS).filter((x) => /^pv-parte.*\.js$/.test(x)).sort()]) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
  return ctx.PV.videos;
}
export function sezioni(cap) {
  const s = fs.readFileSync(path.join(ROOT, 'sito/probabilita.html'), 'utf8');
  const a = s.indexOf(`<section class="parte" id="parte${cap}"`), b = s.indexOf('<section class="parte" id="parte' + (cap + 1) + '"');
  const body = s.slice(a, b < 0 ? undefined : b), out = [];
  const titolo = /<h2>(.*?)<\/h2>/s.exec(body)[1].replace(/<[^>]+>/g, '').trim();
  const re = /<h3 id="(s-[\w-]+)"[^>]*><span class="n">([\d.]+)<\/span>\s*(.*?)<\/h3>/gs;
  let m; while ((m = re.exec(body))) out.push({ id: m[1], n: m[2], t: m[3].replace(/<[^>]+>/g, '').trim(), at: m.index });
  const figure = {};
  out.forEach((z, i) => { const p = body.slice(z.at, out[i + 1] ? out[i + 1].at : undefined); let k = 0; for (const f of p.matchAll(/<figure class="figura"[^>]*>\s*(<svg.*?<\/svg>)/gs)) figure[z.n + '#' + ++k] = f[1]; });
  return { titolo, corpo: body, sez: out, figure, css: /<style>(.*?)<\/style>/s.exec(s)[1] };
}
export function leggi(cap, file) {
  const src = fs.readFileSync(file || path.join(QUI, 'copioni', `cap${cap}.txt`), 'utf8').split('\n');
  const scene = []; let sc = null, sez = null, bl = null;
  src.forEach((r0, i) => {
    const r = r0.trimEnd(), dove = `riga ${i + 1}`; let m;
    if (!r.trim() || r.startsWith('//')) return;
    if ((m = /^=== (\S+)\s*(.*)$/.exec(r))) { sez = m[1]; sc = { tipo: 'sez', sez, nota: m[2], blocchi: [], dove }; bl = null; scene.push(sc); return; }
    if ((m = /^--- clip:\s*(\w+)/.exec(r))) { sc = { tipo: 'clip', sez, id: m[1], blocchi: [], dove }; bl = null; scene.push(sc); return; }
    if ((m = /^--- (.+)$/.exec(r))) { sc = { tipo: 'lav', sez, titolo: m[1].replace(/^lavagna:\s*/, ''), blocchi: [], dove }; bl = null; scene.push(sc); return; }
    if (!sc) throw new Error(dove + ': testo prima della prima sezione');
    if ((m = /^@(\d+)(?:-(\d+))?\s*(?:>\s*(.*))?$/.exec(r))) { bl = { da: +m[1], a: +(m[2] || m[1]), voce: m[3] || '', dove }; sc.blocchi.push(bl); return; }
    if ((m = /^\[([^\]]*)\]\s?(.*)$/.exec(r)) && !r.startsWith('>')) { bl = { tipo: m[1].trim(), cont: m[2].trim(), voce: '', dove }; sc.blocchi.push(bl); return; }
    if ((m = /^>\s?(.*)$/.exec(r))) { if (!bl) { bl = { voce: '', dove }; sc.blocchi.push(bl); } bl.voce += (bl.voce ? ' ' : '') + m[1].trim(); return; }
    throw new Error(dove + ': riga non riconosciuta: ' + r.slice(0, 80));
  });
  return scene;
}
export function controlla(cap, file) {
  const err = [], avv = [], S = sezioni(cap), scene = leggi(cap, file), V = caricaClip();
  const viste = scene.filter((s) => s.tipo === 'sez').map((s) => s.sez), attese = S.sez.map((z) => z.n);
  attese.forEach((n) => viste.includes(n) || err.push(`manca la sezione ${n}`));
  const ord = viste.filter((n) => attese.includes(n)); if (ord.join() !== attese.filter((n) => ord.includes(n)).join()) err.push('sezioni non in ordine');
  viste.forEach((n) => attese.includes(n) || ['inizio', 'fine'].includes(n) || err.push('sezione sconosciuta: ' + n));
  const per = {}; let tot = 0;
  // numeri che nel libro (stesso capitolo) non ci sono: o sono un conto intermedio tuo, da ricontrollare, o sono un errore
  const norma = (x) => x.replace(/&nbsp;|&#8239;|&thinsp;/g, ' ').replace(/(\d)[ \u00a0\u202f\u2009.](?=\d{3}(?!\d))/g, '$1').replace(/\{,\}/g, ',');
  const num = (x) => norma(x).match(/\d+(?:,\d+)?/g) || [];
  const noti = new Set(num(S.corpo.replace(/<[^>]+>/g, ' '))); Object.values(V).forEach((v) => v.caps.forEach((c) => num(c[1]).forEach((n) => noti.add(n))));
  const nuovi = {};
  for (const s of scene) {
    if (s.tipo === 'clip') {
      const v = V[s.id]; if (!v) { err.push(`${s.dove}: clip inesistente ${s.id}`); continue; }
      let att = 0; for (const b of s.blocchi) { if (b.da === undefined) { err.push(`${b.dove}: in una clip ogni blocco comincia con @numero`); continue; } if (b.da !== att) err.push(`${b.dove}: clip ${s.id}: atteso @${att}, trovato @${b.da}`); att = b.a + 1; }
      if (att !== v.caps.length) err.push(`${s.dove}: clip ${s.id}: coperti ${att} sottotitoli su ${v.caps.length}`);
    }
    if (s.tipo !== 'sez' && !s.blocchi.length) err.push(`${s.dove}: scena vuota`);
    if (s.tipo === 'lav' && s.blocchi[0] && !s.blocchi[0].cont) avv.push(`${s.dove}: la lavagna comincia senza niente di scritto`);
    for (const b of s.blocchi) {
      if (!b.voce.trim()) { err.push(`${b.dove}: blocco senza voce`); continue; }
      const f = fuoriGraffe(b.voce), m = /[=<>≤≥≠≈∪∩∈⊆∅Ωω→×·÷±^_|√∑∫²³ⁿ₀-₉+−\\$*]|(?<![\w])\d+\/\d+/u.exec(f);
      if (m) err.push(`${b.dove}: simbolo «${m[0]}» fuori dalle graffe: …${f.slice(Math.max(0, m.index - 25), m.index + 20)}…`);
      const sola = /(?<![\p{L}\d'’])[b-df-hj-np-zB-DF-HJ-NP-Z](?![\p{L}\d'’])/u.exec(f); if (sola) avv.push(`${b.dove}: lettera sola «${sola[0]}» fuori dalle graffe: …${f.slice(Math.max(0, sola.index - 20), sola.index + 15)}…`);
      if (/<[a-z]/i.test(b.voce)) err.push(`${b.dove}: tag HTML nella voce`);
      for (const [v] of autoLetture(b.voce)) if (/^\s*\||[|]\s*(=|$)/.test(v)) err.push(`${b.dove}: valore assoluto o cardinalità {${v}}: scrivi la lettura con ::`);
      const d = daDire(b.voce); if (/[^\p{L}\p{M}\d\s.,;:?!'’%()\-–—]/u.test(d)) err.push(`${b.dove}: carattere non leggibile nella voce: ${/[^\p{L}\p{M}\d\s.,;:?!'’%()\-–—]/u.exec(d)[0]} in «${d.slice(0, 60)}»`);
      if (d.length > 700) avv.push(`${b.dove}: blocco lungo (${d.length} caratteri): dividilo, sulla lavagna non succede niente per ${Math.round(d.length / 15)} s`);
      for (const n of [...num(fuoriGraffe(b.voce)), ...num(daVedere(b.voce)), ...num((b.cont || '').replace(/\{,\}/g, ',').replace(/(\d)\\,(?=\d{3})/g, '$1').replace(/\\[a-z]+|\{|\}/gi, ' ')).filter(() => !['grafico', 'barre', 'fig'].includes(b.tipo))]) if ((n.includes(',') || +n > 12) && !noti.has(n)) (nuovi[s.sez] ||= new Set()).add(n);
      const ch = d.length + 6; per[s.sez] = (per[s.sez] || 0) + ch; tot += ch;
    }
  }
  return { err, avv, per, tot, scene, S, V, nuovi };
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , a, b] = process.argv;
  if (a === 'clip') { // elenco delle clip di un capitolo con i sottotitoli numerati
    const V = caricaClip(), s = fs.readFileSync(path.join(ROOT, 'sito/probabilita.html'), 'utf8'), cap = +b;
    const p0 = s.indexOf(`id="parte${cap}"`), p1 = s.indexOf(`id="parte${cap + 1}"`), body = s.slice(p0, p1 < 0 ? undefined : p1);
    const inPag = [...body.matchAll(/data-pv="(\w+)"/g)].map((m) => m[1]).filter((x) => !/^parte\d$/.test(x));
    const extra = Object.values(V).filter((v) => String(v.sec || '').startsWith(cap + '.') && !inPag.includes(v.id)).map((v) => v.id);
    for (const id of [...inPag, ...extra]) { const v = V[id]; console.log(`\n## ${id} (${v.sec || '?'}) ${v.title} — ${v.dur} s${extra.includes(id) ? ' [non ancora in pagina]' : ''}`); v.caps.forEach((c, i) => console.log(`@${i} ${c[1]}`)); }
  } else {
    const cap = +a, r = controlla(cap, b);
    r.err.forEach((e) => console.log('ERRORE  ' + e)); r.avv.forEach((e) => console.log('avviso  ' + e));
    console.log(Object.entries(r.per).map(([k, v]) => `${k}: ${Math.round(v / 15)}s`).join('  '));
    for (const [k, v] of Object.entries(r.nuovi)) console.log(`numeri che nel capitolo non compaiono, ${k}: ${[...v].join('  ')}`);
    const usate = new Set(r.scene.filter((s) => s.tipo === 'clip').map((s) => s.id));
    console.log('clip del capitolo non usate:', Object.values(r.V).filter((v) => String(v.sec || '').startsWith(cap + '.') && !usate.has(v.id)).map((v) => v.id).join(', ') || 'nessuna');
    console.log(`capitolo ${cap}: ${r.scene.length} scene, ${r.tot} caratteri di voce, circa ${Math.round(r.tot / 15 / 60)} minuti; ${r.err.length} errori, ${r.avv.length} avvisi`);
    process.exit(r.err.length ? 1 : 0);
  }
}
