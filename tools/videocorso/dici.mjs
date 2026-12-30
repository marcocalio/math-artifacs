/* dici.mjs — dal testo del copione a (1) ciò che la voce legge e (2) ciò che si vede nei sottotitoli.
   Nel copione la matematica dentro la narrazione sta fra graffe:
     {P(A ∪ B)}                la lettura si ricava da sola: «pi di a unito bi»
     {P(A ∪ B)::pi di a unito bi}   lettura scritta a mano, quando quella automatica non va bene */
const LET = { a: 'à', /* accentata: «a» secca si confonde con la preposizione */ b: 'bi', c: 'ci', d: 'di', e: 'e', f: 'effe', g: 'gi', h: 'acca', i: 'i', j: 'i lunga', k: 'cappa', l: 'elle', m: 'emme', n: 'enne', o: 'o', p: 'pi', q: 'cu', r: 'erre', s: 'esse', t: 'ti', u: 'u', v: 'vu', w: 'doppia vu', x: 'ics', y: 'ipsilon', z: 'zeta' };
const GR = { α: 'alfa', β: 'beta', γ: 'gamma', δ: 'delta', ε: 'epsilon', θ: 'teta', λ: 'lambda', μ: 'mu', ν: 'nu', π: 'pi greco', ρ: 'ro', σ: 'sigma', τ: 'tau', φ: 'fi', χ: 'chi', ψ: 'psi', ω: 'omega', Γ: 'gamma', Φ: 'fi', Ω: 'omega', Λ: 'lambda', Θ: 'teta', Σ: 'somma', Π: 'prodotto', Δ: 'delta' };
const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁺': '+', '⁻': '−', 'ⁿ': 'n', 'ᵏ': 'k', 'ᶜ': 'c', 'ˣ': 'x', 'ᵗ': 't', 'ᵐ': 'm', 'ʲ': 'j', 'ⁱ': 'i', '⁽': '(', '⁾': ')' };
const SUB = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9', '₊': '+', '₋': '−', 'ₙ': 'n', 'ₖ': 'k', 'ᵢ': 'i', 'ⱼ': 'j', 'ₓ': 'x', 'ₘ': 'm', 'ₜ': 't', 'ₐ': 'a', 'ₚ': 'p' };
const OPS = { '=': 'uguale a', '≠': 'diverso da', '≈': 'circa', '≤': 'minore o uguale a', '≥': 'maggiore o uguale a', '<': 'minore di', '>': 'maggiore di', '+': 'più', '−': 'meno', '-': 'meno', '×': 'per', '·': 'per', '÷': 'diviso', '±': 'più o meno', '∪': 'unito', '∩': 'intersecato', '∖': 'meno', '∈': 'appartiene a', '∉': 'non appartiene a', '⊆': 'è contenuto in', '⊂': 'è contenuto in', '∅': 'insieme vuoto', '∞': 'infinito', '→': 'tende a', '∼': 'ha distribuzione', '~': 'ha distribuzione', '√': 'radice di', '∫': 'integrale di', '∑': 'somma di', '∏': 'prodotto di', '|': 'dato', '!': 'fattoriale', '%': 'per cento', '…': 'eccetera', '′': 'primo', "'": 'primo', '⇒': 'implica', '⟹': 'implica', '⇔': 'equivale a' };
const NOMI = { Var: 'varianza', Cov: 'covarianza', Corr: 'correlazione', exp: 'esponenziale', ln: 'logaritmo', log: 'logaritmo', max: 'massimo', min: 'minimo', lim: 'limite', sup: 'estremo superiore', inf: 'estremo inferiore', Bin: 'binomiale', Geom: 'geometrica', Pois: 'Poisson', Poisson: 'Poisson', Unif: 'uniforme', Exp: 'esponenziale', sen: 'seno', sin: 'seno', cos: 'coseno', dx: 'in di ics', dy: 'in di ipsilon', dt: 'in di ti', ds: 'in di esse', du: 'in di u', dz: 'in di zeta' };
const ORD = { 2: ['mezzo', 'mezzi'], 3: ['terzo', 'terzi'], 4: ['quarto', 'quarti'], 5: ['quinto', 'quinti'], 6: ['sesto', 'sesti'], 7: ['settimo', 'settimi'], 8: ['ottavo', 'ottavi'], 9: ['nono', 'noni'], 10: ['decimo', 'decimi'] };
const uniNum = (s) => s.replace(/(\d)[ \u00a0\u202f\u2009.](?=\d{3}(?!\d))/g, '$1'); // 10 000 e 10.000 → 10000

export function formula(src) {
  let s = uniNum(String(src).normalize('NFC')).replace(/<[^>]+>/g, '');
  // apici e pedici unicode → ^{…} e _{…}
  s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿᵏᶜˣᵗᵐʲⁱ⁽⁾]+/g, (m) => '^{' + [...m].map((c) => SUP[c]).join('') + '}');
  s = s.replace(/[₀₁₂₃₄₅₆₇₈₉₊₋ₙₖᵢⱼₓₘₜₐₚ]+/g, (m) => '_{' + [...m].map((c) => SUB[c]).join('') + '}');
  s = s.replace(/([\^_])([^{\s])/g, '$1{$2}');
  const out = [];
  let i = 0;
  const gruppo = () => { let d = 0, j = i; do { if (s[j] === '{') d++; if (s[j] === '}') d--; j++; } while (d && j < s.length); const r = s.slice(i + 1, j - 1); i = j; return r; };
  while (i < s.length) {
    const c = s[i], rest = s.slice(i);
    let m;
    if (/\s/.test(c)) { i++; continue; }
    if ((m = /^(\d+(?:,\d+)?)\/(\d+)(?![\d,])/.exec(rest))) {
      i += m[0].length;
      const [a, b] = [m[1], m[2]];
      out.push(ORD[b] && !a.includes(',') ? (a === '1' ? 'un ' + ORD[b][0] : a + ' ' + ORD[b][1]) : a + ' su ' + b);
      continue;
    }
    if ((m = /^\d+(?:,\d+)?/.exec(rest))) { i += m[0].length; out.push(m[0]); continue; }
    if (c === '^') {
      i++; const e = gruppo();
      out.push(e === 'c' ? 'complementare' : e === '2' ? 'al quadrato' : e === '3' ? 'al cubo' : e === '−1' || e === '-1' ? 'alla meno 1' : 'alla ' + formula(e));
      continue;
    }
    if (c === '_') { i++; const e = gruppo(); out.push(/^[a-zà-ú]{3,}$/i.test(e) ? e : formula(e)); continue; }
    if ((m = /^E\s*[\[(]/.exec(rest))) { i += 1; out.push('valore atteso'); continue; }
    if ((m = /^[A-Za-zàèéìòù]{2,}/.exec(rest))) {
      i += m[0].length; out.push(NOMI[m[0]] || m[0]); continue;
    }
    if (/[A-Za-z]/.test(c)) { i++; out.push(LET[c.toLowerCase()]); if (s[i] === '\u0304') { i++; out.push('medio'); } if (s[i] === '\u0302') { i++; out.push('stimato'); } continue; }
    if (GR[c]) { i++; out.push(GR[c]); continue; }
    if (c === '(' || c === '[') {
      // f(x), P(A), E[X]: «di»; parentesi di raggruppamento: niente
      const pr = out[out.length - 1], prima = s.slice(0, i).trimEnd().slice(-1);
      if (pr && /[A-Za-zΑ-ω}′']/.test(prima) && !/^(per|più|meno|dato|uguale a)$/.test(pr)) out.push('di');
      i++; continue;
    }
    if (c === '/') { i++; out.push('fratto'); continue; }
    if (c === ',' || c === ';') { i++; out.push(','); continue; }
    if (c === '.' && rest.startsWith('...')) { i += 3; out.push('eccetera'); continue; }
    if (OPS[c]) { i++; out.push(OPS[c]); continue; }
    i++; // parentesi chiuse, graffe, punti: niente
  }
  return out.join(' ').replace(/ ,/g, ',').replace(/\s+/g, ' ').trim();
}

/* pezzi di una narrazione: [{v: ciò che si vede, d: ciò che si dice}] */
function pezzi(txt) {
  const out = [];
  let i = 0, buf = '';
  const chiudi = () => { if (buf) out.push({ v: buf, d: uniNum(buf) }); buf = ''; };
  while (i < txt.length) {
    if (txt[i] === '{') {
      let d = 0, j = i;
      do { if (txt[j] === '{') d++; if (txt[j] === '}') d--; j++; } while (d && j < txt.length);
      if (d) throw new Error('graffa non chiusa: ' + txt.slice(i, i + 60));
      chiudi();
      const inn = txt.slice(i + 1, j - 1), k = inn.indexOf('::');
      out.push(k < 0 ? { v: inn, d: formula(inn), auto: true } : { v: inn.slice(0, k), d: inn.slice(k + 2).trim() });
      i = j;
    } else buf += txt[i++];
  }
  chiudi();
  return out;
}
const pulisci = (s) => s.replace(/[«»"“”]/g, '').replace(/\s+/g, ' ').replace(/ ([,.;:?!])/g, '$1').trim();
const bello = (s) => s.replace(/\^\{([^}]*)\}/g, (m, e) => '^' + (e.length > 1 ? '(' + e + ')' : e)).replace(/_\{([^}]*)\}/g, '_$1').replace(/\s+/g, ' ').trim();
// nelle letture scritte a mano la lettera «a» si riconosce dal contesto
const letteraA = (s) => s.replace(/\b(di|dato|unito|intersecato|evento) a\b(?=[ ,.;:?!]|$)/g, '$1 à').replace(/(^| )a (?=(unito|intersecato|dato|complementare)\b)/g, '$1à ');
export const daDire = (txt) => pulisci(pezzi(txt).map((x) => (x.auto || x.v === x.d ? x.d : letteraA(x.d))).join('').replace(/(\d)\.(\d)/g, '$1 punto $2'));
export const daVedere = (txt) => bello(pezzi(txt).map((x) => x.v).join(''));
export const autoLetture = (txt) => pezzi(txt).filter((x) => x.auto).map((x) => [x.v, x.d]);
/* narrazione senza graffe: qui non devono comparire simboli */
export const fuoriGraffe = (txt) => { let o = '', d = 0; for (const c of txt) { if (c === '{') d++; else if (c === '}') d--; else if (!d) o += c; } return o; };

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) for (const a of process.argv.slice(2)) console.log(a, ' → ', daDire(a));
