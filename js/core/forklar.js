// Slår opp en enkel forklaring på et ord. Ligger bare i appen, så serveren sender aldri mer enn ordet.
import { FORKLAR } from './forklar.nb.js';
import { FORKLAR_EN } from './forklar.en.js';
import { lang } from './lang.js';
import { norm } from './words.js';

const read = text => new Map(text.split('\n').map(line => { const i = line.indexOf('='); return [norm(line.slice(0, i)), line.slice(i + 1)]; }));
const maps = { nb: null, en: null }, list = l => maps[l] ??= read(l === 'en' ? FORKLAR_EN : FORKLAR);

// sprak: språket på ordene i partiet. Egne ord uten treff får ingen forklaring.
export function explain(word, sprak = lang()) {
  const key = norm(word), first = sprak === 'en' ? 'en' : 'nb';
  return key ? list(first).get(key) ?? list(first === 'en' ? 'nb' : 'en').get(key) ?? null : null;
}
