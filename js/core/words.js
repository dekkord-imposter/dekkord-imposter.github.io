// Ordpakker: identitet, utvalg, trekning og import. Ingen DOM her.
import { BANK } from './wordbank.js';
import { BANK_EN } from './wordbank.en.js';
import { lang, live, t } from './lang.js';
import { LEVEL_NAMES } from './rules.js';

export const LEVELS = Object.entries(LEVEL_NAMES).map(([id, name]) => live({ id, name }, 'name'));
export const LEVEL_IDS = LEVELS.map(l => l.id);
export const levelName = id => (LEVELS.find(l => l.id === id) ?? LEVELS[1]).name;
export const MAX_WORD = 40;

// Rydder mellomrom og usynlige tegn, men beholder skrivemåten.
export const clean = s => String(s ?? '').normalize('NFC')
  .replace(/[\u200B-\u200D\u2060\uFEFF\u00AD]/g, '')
  .replace(/[\u0000-\u001F\u007F]/g, ' ')
  .replace(/\s+/g, ' ').trim();

// Brukes til sammenligning. Æ, ø og å er egne bokstaver og beholdes.
export const norm = s => clean(s).toLocaleLowerCase('nb');

// Samme ID uansett hvilken vei paret trekkes.
export const pairId = (a, b) => 'p:' + [norm(a), norm(b)].sort().join('~');
export const wordId = a => 'o:' + norm(a);

const slug = s => norm(s).replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a').replace(/[^a-z0-9]+/g, '-');

// Tre lette par, tre normale, to vanskelige og to ekstreme.
const LEVEL_AT = [0, 0, 0, 1, 1, 1, 2, 2, 3, 3];

// De engelske linjene begynner med ID-en til kategorien. Den er lik i begge språk når kategorien er den samme, så et utvalg tåler at språket byttes.
const read = bank => bank.split('\n').map(line => {
  const [head, ...pairs] = line.split('|'), [name, id = slug(name)] = head.split(':').reverse();
  return {
    id, name, type: 'par', builtin: true,
    items: pairs.map((p, i) => {
      const [a, b] = p.split('/');
      return { id: pairId(a, b), a, b, level: LEVEL_IDS[LEVEL_AT[i]], okA: [], okB: [] };
    }),
  };
});
export const BUILTIN = read(BANK), BUILTIN_EN = read(BANK_EN);
export const builtin = (l = lang()) => l === 'en' ? BUILTIN_EN : BUILTIN;

// Slår sammen innebygde pakker, brukerens justeringer og egne pakker.
export function buildCatalog({ custom = [], edits = {}, sprak = lang() } = {}) {
  const own = builtin(sprak).map(p => ({ ...p, items: p.items.map(i => ({ ...i, ...(edits[i.id] ?? {}) })) }));
  return [...own, ...custom.map(p => ({ ...p, builtin: false }))];
}

export const packIds = (catalog, packs) => packs === 'alle' ? catalog.map(p => p.id) : packs.filter(id => catalog.some(p => p.id === id));

// needPair = false betyr at modusen bare trenger hovedordet (Mr. White uten Imposter).
export function pool(catalog, { packs, levels, needPair = true }) {
  const ids = new Set(packIds(catalog, packs));
  const seen = new Set(), out = [];
  for (const p of catalog) {
    if (!ids.has(p.id) || (needPair && p.type === 'enkel')) continue;
    for (const i of p.items) {
      if (i.off || !levels.includes(i.level) || seen.has(i.id)) continue;
      seen.add(i.id);
      out.push({ ...i, packId: p.id, packName: p.name });
    }
  }
  return out;
}

const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];

// Ordene mobilen har sett før, hviler så lenge som mulig. «seen» har de eldste først.
// Minst en firedel av utvalget er alltid ledig, så trekningen ikke blir forutsigbar. Da slippes de eldste først.
export function resting(items, seen) {
  const ids = new Set(items.map(i => i.id)), known = [...new Set([...seen].reverse())].reverse().filter(id => ids.has(id));
  return known.slice(Math.max(0, Math.ceil(ids.size / 4) - (ids.size - known.length)));
}
export const pairIdOf = (catalog, word) => { const w = norm(word); if (w) for (const p of catalog) for (const i of p.items) if (norm(i.a) === w || norm(i.b) === w) return i.id; return null; };

// Trekker uten tilbakelegging. Kategori først, så nivå, så ord. Da får små pakker samme sjanse som store.
// Tullerunden: alle er Imposter og får hvert sitt ord fra samme kategori. Ingen står igjen med tomt kort.
export function drawEach(catalog, packs, n, rng, seen = []) {
  const old = new Set(seen), words = (p, all) => [...new Map(p.items.filter(i => !i.off && (all || !old.has(i.id))).flatMap(i => [i.a, i.b]).filter(Boolean).map(w => [norm(w), w])).values()];
  const ids = new Set(packIds(catalog, packs)), own = catalog.filter(p => ids.has(p.id)), full = own.map(p => ({ name: p.name, list: words(p, true) })), unseen = own.map(p => ({ name: p.name, list: words(p) })).filter(p => p.list.length >= Math.max(n, 2)), all = unseen.length ? unseen : full;
  const most = Math.max(0, ...all.map(p => p.list.length)), fit = all.filter(p => p.list.length >= Math.min(n, most) && p.list.length > 1);
  if (!fit.length) return drawEach(catalog.filter(p => p.builtin), 'alle', n, rng);
  const p = pick(fit, rng), bag = [...p.list], out = [];
  while (out.length < n) { if (!bag.length) bag.push(...p.list); out.push(bag.splice(Math.floor(rng() * bag.length), 1)[0]); }
  return { category: p.name, each: out };
}

export function drawWord(items, used, rng, needPair = true) {
  const free = items.filter(i => !used.includes(i.id));
  if (!free.length) return null;
  // Kategoriene fra de siste partiene hviler litt, så lenge det er andre å ta av.
  const from = new Map(items.map(i => [i.id, i.packId])), cats = [...new Set(free.map(i => i.packId))], rest = Math.min(8, Math.floor(new Set(from.values()).size / 2));
  const tired = rest ? used.filter(id => from.has(id)).slice(-rest).map(id => from.get(id)) : [], fresh = cats.filter(c => !tired.includes(c));
  const cat = pick(fresh.length ? fresh : cats.filter(c => c !== tired.at(-1)).length ? cats.filter(c => c !== tired.at(-1)) : cats, rng);
  const inCat = free.filter(i => i.packId === cat);
  const level = pick([...new Set(inCat.map(i => i.level))], rng);
  const item = pick(inCat.filter(i => i.level === level), rng);
  const flip = item.b && rng() < 0.5;
  return {
    pairId: item.id, category: item.packName,
    civ: flip ? item.b : item.a,
    alt: needPair && item.b ? (flip ? item.a : item.b) : null,
    ok: (flip ? item.okB : item.okA) ?? [],
  };
}

// «Bland på nytt»: gjør utvalget ledig igjen, men hold siste par utenfor hvis det finnes andre.
export function reshuffle(items, used) {
  const ids = new Set(items.map(i => i.id));
  const last = [...used].reverse().find(id => ids.has(id));
  const rest = used.filter(id => !ids.has(id));
  return ids.size > 1 && last ? [...rest, last] : rest;
}

export function guessIsRight(text, words) {
  const g = norm(text);
  return !!g && [words.civ, ...(words.ok ?? [])].some(w => norm(w) === g);
}

// Muntlige regler håndheves av spillerne. Skriftlige hint kan sjekkes for form, aldri for treff på ordet.
export function hintProblem(text, earlier = []) {
  const t = clean(text);
  if (!t) return 'tomt';
  if (/\s/.test(t)) return 'flere';
  if (earlier.some(h => norm(h) === norm(t))) return 'gjentatt';
  return null;
}
export const HINT_PROBLEMS = live({
  tomt: 'Skriv ett ord.',
  flere: 'Bruk bare ett ord.',
  gjentatt: 'Dette hintet er brukt. Finn på et nytt.',
}, 'tomt', 'flere', 'gjentatt');

export function checkItem({ a, b }, type = 'par', existing = []) {
  a = clean(a); b = clean(b);
  if (!a || (type === 'par' && !b)) return type === 'par' ? t`Paret mangler et ord.` : t`Linjen er tom.`;
  if (a.length > MAX_WORD || b.length > MAX_WORD) return t`Et ord kan ha høyst ${MAX_WORD} tegn.`;
  if (type === 'par' && norm(a) === norm(b)) return t`De to ordene er like.`;
  const id = type === 'par' ? pairId(a, b) : wordId(a);
  const twin = existing.find(i => i.id === id);
  if (twin) return type === 'par' && norm(twin.a) !== norm(a) ? t`Paret finnes fra før, i omvendt rekkefølge.` : (type === 'par' ? t`Paret finnes fra før.` : t`Ordet finnes fra før.`);
  return null;
}

export function makeItem({ a, b, level, okA, okB }, type = 'par') {
  a = clean(a); b = clean(b);
  const list = v => [...new Set((Array.isArray(v) ? v : String(v ?? '').split(',')).map(clean).filter(Boolean))].slice(0, 20).map(s => s.slice(0, MAX_WORD));
  const lvl = LEVEL_IDS.includes(level) ? level : 'normal';
  return type === 'par'
    ? { id: pairId(a, b), a, b, level: lvl, okA: list(okA), okB: list(okB) }
    : { id: wordId(a), a, level: lvl, okA: list(okA) };
}

// Leser JSON fra DEKKORD, eller vanlig tekst med «Hund/Katt» eller «Dyr|Hund/Katt|Hest/Ku» per linje.
export function parseImport(text, catalog = []) {
  const packs = [], problems = [];
  const all = catalog.flatMap(p => p.items);
  const seen = { par: [...all], enkel: [...all] };
  const add = (pack, raw, where) => {
    const why = checkItem(raw, pack.type, seen[pack.type]);
    if (why) { problems.push({ where, text: [clean(raw.a), clean(raw.b)].filter(Boolean).join('/').slice(0, 90), why }); return; }
    const item = makeItem(raw, pack.type);
    pack.items.push(item); seen[pack.type].push(item);
  };
  const packFor = (name, type) => {
    name = clean(name).slice(0, 40) || (type === 'par' ? t`Egne par` : t`Mr. White-ord`);
    let p = packs.find(x => norm(x.name) === norm(name) && x.type === type);
    if (!p) packs.push(p = { name, type, items: [] });
    return p;
  };
  const src = String(text ?? '').trim();
  if (!src) return { packs, count: 0, problems: [{ where: t`Fil`, text: '', why: t`Det er ingenting å importere.` }] };
  if (/^[{[]/.test(src)) {
    let data;
    try { data = JSON.parse(src); } catch { return { packs, count: 0, problems: [{ where: t`Fil`, text: '', why: t`Filen er ikke gyldig JSON.` }] }; }
    const list = Array.isArray(data) ? data : Array.isArray(data.pakker) ? data.pakker : [data];
    list.forEach((p, pi) => {
      const type = p?.type === 'enkel' ? 'enkel' : 'par';
      const rows = p && (type === 'par' ? p.par : p.ord);
      if (!Array.isArray(rows)) { problems.push({ where: t`Pakke ${pi + 1}`, text: clean(p?.navn).slice(0, 60), why: t`Pakken mangler en liste med ord.` }); return; }
      const pack = packFor(p.navn, type);
      rows.slice(0, 3000).forEach((r, ri) => {
        const where = t`${pack.name}, linje ${ri + 1}`;
        if (typeof r === 'string') { const [a, b] = type === 'par' ? r.split('/') : [r]; return add(pack, { a, b }, where); }
        if (!r || typeof r !== 'object') return problems.push({ where, text: '', why: t`Linjen kan ikke leses.` });
        add(pack, { a: r.a ?? r.ord, b: r.b, level: r.niva, okA: r.godkjentA ?? r.godkjent, okB: r.godkjentB }, where);
      });
    });
  } else {
    src.split(/\r?\n/).slice(0, 3000).forEach((line, li) => {
      if (!clean(line)) return;
      const where = t`Linje ${li + 1}`;
      if (line.includes('|')) {
        const [name, ...cells] = line.split('|');
        const pack = packFor(name, 'par');
        cells.forEach((c, i) => {
          const parts = c.split('/');
          if (parts.length !== 2) return problems.push({ where, text: clean(c).slice(0, 90), why: t`Skriv paret som «Hund/Katt».` });
          add(pack, { a: parts[0], b: parts[1], level: cells.length === 8 ? LEVEL_IDS[LEVEL_AT[i]] : 'normal' }, where);
        });
      } else {
        const parts = line.split('/');
        if (parts.length > 2) return problems.push({ where, text: clean(line).slice(0, 90), why: t`Skriv paret som «Hund/Katt».` });
        if (parts.length === 2) add(packFor(t`Egne par`, 'par'), { a: parts[0], b: parts[1] }, where);
        else add(packFor(t`Mr. White-ord`, 'enkel'), { a: parts[0] }, where);
      }
    });
  }
  const good = packs.filter(p => p.items.length);
  return { packs: good, count: good.reduce((n, p) => n + p.items.length, 0), problems };
}

export const exportPacks = packs => JSON.stringify({
  dekkord: 1,
  pakker: packs.map(p => p.type === 'par'
    ? { navn: p.name, type: 'par', par: p.items.map(i => ({ a: i.a, b: i.b, niva: i.level, ...(i.okA?.length ? { godkjentA: i.okA } : {}), ...(i.okB?.length ? { godkjentB: i.okB } : {}) })) }
    : { navn: p.name, type: 'enkel', ord: p.items.map(i => ({ ord: i.a, niva: i.level, ...(i.okA?.length ? { godkjent: i.okA } : {}) })) }),
}, null, 2);
