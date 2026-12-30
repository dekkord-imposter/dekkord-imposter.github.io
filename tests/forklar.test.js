import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILTIN, BUILTIN_EN, norm } from '../js/core/words.js';
import { FORKLAR } from '../js/core/forklar.nb.js';
import { FORKLAR_EN } from '../js/core/forklar.en.js';
import { explain, explainAll } from '../js/core/forklar.js';

// Ordet står for seg selv, eller som siste eller første del av et lengre ord.
const mentions = (text, word) => new RegExp(`(^|[^a-zæøå0-9])${norm(word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(s|es|en|et|er|ene|a|n|r)?($|[^a-zæøå0-9])`).test(norm(text));

for (const [name, bank, text, sprak] of [['norske', BUILTIN, FORKLAR, 'nb'], ['engelske', BUILTIN_EN, FORKLAR_EN, 'en']]) {
  const pairs = bank.flatMap(p => p.items.map(i => ({ ...i, cat: p.name }))), lines = text.split('\n');
  test(`alle de ${name} ordene har fem korte og ulike forklaringer`, () => {
    const words = pairs.flatMap(i => [i.a, i.b]), keys = lines.map(l => norm(l.split('=')[0])), all = lines.flatMap(l => l.slice(l.indexOf('=') + 1).split('|'));
    assert.equal(new Set(words.map(norm)).size, words.length, 'hvert ord finnes bare én gang, ellers kan forklaringen bli feil');
    assert.deepEqual(words.filter(w => !keys.includes(norm(w))), []); assert.deepEqual(keys.filter(k => !words.some(w => norm(w) === k)), []); assert.equal(new Set(keys).size, keys.length);
    for (const w of words) assert.equal(explainAll(w, sprak).length, 5, w);
    for (const e of all) { assert.ok(e.length >= 8 && e.length <= 52, `${e} (${e.length})`); assert.match(e, /^[A-ZÆØÅÉ0-9«“]/, e); assert.doesNotMatch(e, /[^\d][.!]$|  |=/, e); }
    assert.equal(new Set(all.map(norm)).size, all.length, 'ingen forklaring er brukt to ganger');
  });
  test(`de ${name} forklaringene røper aldri ordet selv eller det andre ordet i paret`, () => {
    const bad = []; for (const i of pairs) for (const [w, other] of [[i.a, i.b], [i.b, i.a]]) explainAll(w, sprak).forEach((e, n) => { if (mentions(e, other) || (n && mentions(e, w))) bad.push(`${w} / ${other}: ${e}`); });
    assert.deepEqual(bad, []); assert.ok(mentions('En stor storm fra havet', 'Storm'), 'store og små bokstaver er like');
  });
}
test('spillere med samme ord får hver sin forklaring, og den er den samme hver gang kortet åpnes', () => {
  const same = []; for (const w of ['Hund', 'Pizza', 'Oslo', 'Tillit']) for (let g = 0; g < 60; g++) {
    const get = n => Array.from({ length: n }, (_, i) => explain(w, 'nb', i, 'p' + g)); assert.equal(new Set(get(5)).size, 5); assert.deepEqual(get(8), get(8));
    const twelve = get(12), most = Math.max(...twelve.map(e => twelve.filter(x => x === e).length)); assert.ok(most <= 3, 'aldri den samme på alle'); same.push(get(1)[0]);
  }
  assert.ok(new Set(same).size > 15, 'hvem som får hvilken, skifter fra parti til parti'); assert.equal(explain('Hund', 'nb'), explainAll('Hund', 'nb')[0], 'resultatet viser den første');
});
test('forklaringen følger språket på ordene, og egne ord har ingen', () => {
  assert.match(explain('Island', 'nb'), /vulkaner/); assert.match(explain('Island', 'en'), /water/); assert.match(explain('  hUND ', 'nb'), /bjeffer/); assert.match(explain('Hund', 'en'), /bjeffer/, 'er språket byttet midt i et parti, finnes ordet likevel');
  for (const w of ['Onkel Kåre', '', null, undefined]) { assert.equal(explain(w, 'nb'), null); assert.equal(explain(w, 'nb', 2, 'x'), null); }
});
