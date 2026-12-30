// Slår opp en enkel forklaring på et ord. Ligger bare i appen, så serveren sender aldri mer enn ordet.
import { FORKLAR } from './forklar.nb.js';
import { FORKLAR_EN } from './forklar.en.js';
import { lang } from './lang.js';
import { norm } from './words.js';

const read = text => new Map(text.split('\n').map(line => { const i = line.indexOf('='); return [norm(line.slice(0, i)), line.slice(i + 1).split('|')]; }));
const maps = { nb: null, en: null }, list = l => maps[l] ??= read(l === 'en' ? FORKLAR_EN : FORKLAR);
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

// sprak: språket på ordene i partiet. Egne ord uten treff får ingen forklaring.
export function explainAll(word, sprak = lang()) {
  const key = norm(word), first = sprak === 'en' ? 'en' : 'nb';
  return (key && (list(first).get(key) ?? list(first === 'en' ? 'nb' : 'en').get(key))) || [];
}
// Fikk alle samme forklaring, kunne en spiller si den høyt, og bare Imposteren ville ikke kjenne den igjen.
// Derfor får plass nummer 0, 1, 2 … hver sin. Hvem som får hvilken, skifter fra parti til parti, men er den samme hver gang kortet åpnes.
export function explain(word, sprak, plass, parti = '') {
  const all = explainAll(word, sprak); return all[plass == null ? 0 : (plass + hash(parti + norm(word))) % all.length] ?? null;
}
