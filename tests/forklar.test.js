import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILTIN, BUILTIN_EN, norm } from '../js/core/words.js';
import { FORKLAR } from '../js/core/forklar.nb.js';
import { FORKLAR_EN } from '../js/core/forklar.en.js';
import { explain } from '../js/core/forklar.js';

// Ordet står for seg selv, eller som siste eller første del av et lengre ord.
const mentions = (text, word) => new RegExp(`(^|[^a-zæøå0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(s|es|en|et|er|ene|a|n|r)?($|[^a-zæøå0-9])`).test(norm(text));

for (const [name, bank, text, sprak] of [['norske', BUILTIN, FORKLAR, 'nb'], ['engelske', BUILTIN_EN, FORKLAR_EN, 'en']]) {
  const pairs = bank.flatMap(p => p.items.map(i => ({ ...i, cat: p.name }))), lines = text.split('\n');
  test(`alle de ${name} ordene har én kort forklaring`, () => {
    const words = pairs.flatMap(i => [i.a, i.b]), keys = lines.map(l => norm(l.split('=')[0]));
    assert.equal(new Set(words.map(norm)).size, words.length, 'hvert ord finnes bare én gang, ellers kan forklaringen bli feil');
    assert.deepEqual(words.filter(w => !keys.includes(norm(w))), []); assert.deepEqual(keys.filter(k => !words.some(w => norm(w) === k)), []); assert.equal(new Set(keys).size, keys.length);
    for (const l of lines) { const e = l.split('=').slice(1).join('='); assert.ok(e.length >= 8 && e.length <= 52, `${l} (${e.length})`); assert.match(e, /^[A-ZÆØÅÉ0-9]/, l); assert.doesNotMatch(e, /[.!]$|  /, l); }
    assert.equal(new Set(lines.map(l => l.slice(l.indexOf('=') + 1))).size, lines.length, 'ingen forklaring er brukt to ganger');
  });
  test(`de ${name} forklaringene røper aldri det andre ordet i paret`, () => {
    const bad = []; for (const i of pairs) for (const [w, other] of [[i.a, i.b], [i.b, i.a]]) if (mentions(explain(w, sprak), other)) bad.push(`${w} / ${other}: ${explain(w, sprak)}`);
    assert.deepEqual(bad, []);
  });
}
test('forklaringen følger språket på ordene, og egne ord har ingen', () => {
  assert.match(explain('Island', 'nb'), /vulkaner/); assert.match(explain('Island', 'en'), /water/); assert.match(explain('  hUND ', 'nb'), /bjeffer/); assert.match(explain('Hund', 'en'), /bjeffer/, 'er språket byttet midt i et parti, finnes ordet likevel');
  for (const w of ['Onkel Kåre', '', null, undefined]) assert.equal(explain(w, 'nb'), null);
});
