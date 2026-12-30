// Norsk og engelsk: alt skal ha tekst på begge språk, og ordene skal følge språket.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { EN } from '../js/core/en.js';
import { inLang, lang, missing, setLang, t } from '../js/core/lang.js';
import { BUILTIN, BUILTIN_EN, buildCatalog, LEVELS, HINT_PROBLEMS, levelName, norm } from '../js/core/words.js';
import { countsText, MODES, modeById, resolveCounts, ROLES, rulesSummary, setupProblem, DEFAULT_RULES } from '../js/core/rules.js';
import { Room } from '../server/room.js';

const root = new URL('..', import.meta.url).pathname, src = d => readdirSync(root + d).filter(f => f.endsWith('.js')).map(f => `${d}/${f}`);
const FILES = [...src('js'), ...src('js/ui'), ...src('js/core').filter(f => !/wordbank|en\.js/.test(f)), 'server/room.js', 'server/sky.js', 'server/server.js'];
// Finner t`…` i kildekoden, også når de ligger inni hverandre.
function keysIn(code) {
  const out = [];
  const read = i => { // i peker på tegnet etter `. Gir nøkkelen og hvor den slutter.
    let key = '', n = 0;
    for (; code[i] !== '`'; i++) {
      if (code[i] === '\\') { key += code[++i]; continue; }
      if (code[i] === '$' && code[i + 1] === '{') { key += `{${n++}}`; let depth = 1; for (i += 2; depth; i++) { if (code[i] === '`') i = read(i + 1)[1]; else if (code[i] === "'") { while (code[++i] !== "'") if (code[i] === '\\') i++; } else if (code[i] === '{') depth++; else if (code[i] === '}') depth--; } i--; continue; }
      key += code[i];
    }
    return [key.trim(), i];
  };
  for (const m of code.matchAll(/(?<![\w$])t`/g)) out.push(read(m.index + 2)[0]);
  return out;
}

test('alt har engelsk tekst, og ingen tekst er til overs', () => {
  const used = new Set(FILES.flatMap(f => keysIn(readFileSync(root + f, 'utf8'))));
  for (const f of ['server/sky.js', 'server/server.js']) for (const m of readFileSync(root + f, 'utf8').matchAll(/(?:RoomError\('\w+', |msg\()'([^']+)'/g)) used.add(m[1]);
  assert.ok(used.size > 600, `fant bare ${used.size}`);
  assert.deepEqual([...used].filter(k => !Object.hasOwn(EN, k)), [], 'mangler engelsk');
  const all = FILES.map(f => readFileSync(root + f, 'utf8')).join('\n');
  assert.deepEqual(Object.keys(EN).filter(k => !used.has(k) && !all.includes(`'${k}'`)), [], 'brukes ikke');
});
test('engelsken har de samme innsettingene, og ingen norske tegn', () => {
  for (const [nb, en] of Object.entries(EN)) {
    assert.deepEqual([...en.matchAll(/\{\d\}/g)].map(String).sort(), [...nb.matchAll(/\{\d\}/g)].map(String).sort(), nb);
    assert.ok(en && !/[æøåÆØÅ«»]/.test(en), en); assert.ok(!/ [–—] /.test(en), en); assert.ok(!/['"]/.test(en), en);
    if (/[.?!]$/.test(nb)) assert.match(en, /[.?!”]$/, nb);
  }
});
test('t setter inn tall, navn og biter av skjermen, og beholder mellomrom', () => {
  const n = 3; setLang('nb'); assert.equal(t`Runde ${n}`, 'Runde 3'); assert.equal(t` og `, ' og ');
  setLang('en'); assert.equal(t`Runde ${n}`, 'Round 3'); assert.equal(t` og `, ' and ');
  const node = { type: 'b' }; assert.deepEqual(t`Kategorien er ${node}.`, ['The category is ', node, '.']);
  setLang('nb'); assert.equal(inLang('en', () => lang()), 'en'); assert.equal(lang(), 'nb');
  assert.throws(() => inLang('en', () => { throw new Error('x'); })); assert.equal(lang(), 'nb'); setLang('xx'); assert.equal(lang(), 'nb');
});
test('roller, moduser, nivåer og regler følger språket', () => {
  missing.clear();
  inLang('en', () => {
    assert.equal(ROLES.jeger.name, 'Bounty Hunter'); assert.equal(levelName('vanskelig'), 'Hard'); assert.equal(HINT_PROBLEMS.flere, 'Use one word only.');
    for (const m of MODES) for (const k of ['name', 'line', 'how']) assert.ok(m[k]); for (const l of LEVELS) assert.ok(l.name);
    assert.equal(rulesSummary({ ...DEFAULT_RULES, series: 5, levels: ['lett', 'normal'] }), 'Mixed, series of 5, level: easy and normal');
    assert.equal(countsText({ imposter: 2 }, 7), '5 civilians · 2 Imposters');
    assert.equal(setupProblem({ ...DEFAULT_RULES, mode: 'klassisk' }, 2), 'You need at least three players. Add one player.');
    for (const m of MODES) for (let n = 1; n < 22; n++) { setupProblem({ ...DEFAULT_RULES, mode: m.id }, n); const c = resolveCounts({ ...DEFAULT_RULES, mode: m.id }, n); countsText(c, n, m.id); }
  });
  assert.deepEqual([...missing], []); assert.equal(modeById('kaos').name, 'Kaos');
});
test('den engelske ordbanken er like stor og like ryddig som den norske', () => {
  assert.equal(BUILTIN_EN.length, 30); const nb = new Set(BUILTIN.map(p => p.id)), ids = BUILTIN_EN.map(p => p.id), seen = new Set(), words = [];
  assert.equal(new Set(ids).size, 30); assert.equal(ids.filter(id => nb.has(id)).length, 28, `egne: ${ids.filter(id => !nb.has(id))} / ${[...nb].filter(id => !ids.includes(id))}`);
  for (const p of BUILTIN_EN) {
    assert.equal(p.items.length, 10, p.name); for (const [l, n] of [['lett', 3], ['normal', 3], ['vanskelig', 2], ['ekstrem', 2]]) assert.equal(p.items.filter(i => i.level === l).length, n);
    for (const i of p.items) { assert.ok(!seen.has(i.id), i.id); seen.add(i.id); assert.notEqual(norm(i.a), norm(i.b)); for (const w of [i.a, i.b]) { assert.ok(w && w.length <= 40 && !/[æøå]/i.test(w), w); words.push(w); } }
  }
  assert.equal(seen.size, 300);
  assert.equal(buildCatalog({ sprak: 'en' })[0].name, 'Animals'); assert.equal(buildCatalog()[0].name, 'Dyr');
});
test('i et rom får alle sin egen tekst, men de samme ordene', () => {
  const room = new Room('ABCDE', { now: () => 1e6 }), ids = [['Olav', 'nb'], ['Emma', 'en'], ['Sara', undefined], ['Liam', 'en'], ['Ida', 'nb']].map(([name, l], i) => { const m = room.join({ name, tokenHash: 'h' + i, lang: l }); room.connect(m.id); return m.id; });
  assert.throws(() => room.join({ name: 'olav', tokenHash: 'x', lang: 'en' }), /is already in the room/);
  assert.throws(() => room.do(ids[1], { type: 'las', on: true }), /Only the host/); assert.throws(() => room.do(ids[2], { type: 'las', on: true }), /Bare verten/);
  for (const id of ids) room.do(id, { type: 'klar', on: true });
  room.do(ids[0], { type: 'regler', rules: { ...DEFAULT_RULES, mode: 'klassisk', category: 'offentlig' } }); room.do(ids[0], { type: 'start' });
  const nbNames = new Set(BUILTIN.map(p => p.name)), enNames = new Set(BUILTIN_EN.map(p => p.name)), card = i => room.view(ids[i]).me.card;
  assert.equal(room.view(ids[1]).sprak, 'nb'); assert.ok(nbNames.has(room.game.words.category));
  for (const i of [1, 3]) assert.match(JSON.stringify(card(i)), /Most players have|The others have/); for (const i of [0, 2, 4]) assert.match(JSON.stringify(card(i)), /De fleste har|De andre har/);
  // Verten bytter språk. Neste parti får engelske ord, og bare vertens egen tekst endrer seg.
  room.speak(ids[0], 'en'); room.do(ids[0], { type: 'avbryt' }); assert.equal(room.view(ids[2]).sprak, 'en'); room.do(ids[0], { type: 'start' });
  assert.ok(enNames.has(room.game.words.category)); assert.match(JSON.stringify(card(2)), /De fleste har|De andre har/); assert.match(JSON.stringify(card(0)), /Most players have|The others have/);
  assert.equal(lang(), 'nb');
});
