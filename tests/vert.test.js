// Når noen er borte: verten hopper over, tar ut, endrer navn og gir vertrollen videre.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, cardFor, publicView, stepKey } from '../js/core/game.js';
import { countGame, makeRecord, newSeries } from '../js/core/evening.js';
import { seeded } from '../js/core/rng.js';
import { DEFAULT_RULES, MODES, ROLES } from '../js/core/rules.js';
import { Room } from '../server/room.js';
import { BLANDET, game } from './hjelp.js';

const net = (o = {}) => { // Et nettparti der alle har sett kortet.
  const g = game({ roles: BLANDET, device: 'nett', ...o }); g.deal = () => { for (const p of [...g.s.active]) if (g.s.phase === 'utdeling' && !g.s.step.done.includes(p)) g.do('confirm', { pid: p }); return g; };
  g.vote = v => { if (g.s.phase === 'diskusjon') g.do('vote'); for (const [pid, target] of Object.entries(v)) g.do('cast', { pid, target }); return g; }; return g;
};

test('tar ut en spiller under utdelingen, også den som skulle begynne', () => {
  const g = net(); for (const p of ['henrik', 'even', 'sara', 'ida', 'jonas']) g.do('confirm', { pid: p });
  assert.equal(g.s.phase, 'utdeling'); g.do('remove', { pid: 'olav' }); assert.equal(g.s.phase, 'hint', 'ingen flere å vente på'); assert.deepEqual([...g.s.order].sort(), ['even', 'henrik', 'ida', 'jonas', 'sara']); assert.notEqual(g.s.starter, 'olav'); assert.notEqual(g.s.starter, 'even', 'Mr. White begynner ikke første runde');
  const k = net(); k.do('confirm', { pid: 'ida' }); k.do('remove', { pid: 'ida' }); assert.deepEqual(k.s.step.done, []); assert.equal(k.s.order.length, 5);
  assert.throws(() => k.do('remove', { pid: 'ida' }), /ikke med/); assert.throws(() => k.do('confirm', { pid: 'ida' }));
});

test('tar ut den som har turen, en som har hatt turen og en som venter', () => {
  const more = { ...BLANDET, p6: 'sivil' }, g = net({ n: 7, roles: more }).deal(), turn = () => g.s.order[g.s.step.i]; g.do('next', { pid: 'olav' }); assert.equal(turn(), 'henrik');
  g.do('remove', { pid: 'olav' }); assert.equal(turn(), 'henrik', 'turen er den samme'); g.do('remove', { pid: 'jonas' }); assert.equal(turn(), 'henrik'); assert.equal(g.s.phase, 'hint');
  g.do('next', { pid: 'henrik' }); g.do('next', { pid: 'even' }); g.do('next', { pid: 'sara' }); assert.equal(turn(), 'ida'); g.do('remove', { pid: 'ida' }); assert.equal(g.s.phase, 'resultat', 'to bedragere og to sivile igjen');
  const h = net({ n: 7, roles: more }).deal(); for (const p of ['olav', 'henrik', 'even', 'sara', 'ida', 'jonas']) h.do('next', { pid: p }); const key = stepKey(h.s);
  h.do('remove', { pid: 'p6' }); assert.equal(h.s.phase, 'diskusjon', 'den siste som manglet, er ute'); assert.notEqual(stepKey(h.s), key);
});

test('tar ut noen under avstemningen: stemmene står, bortsett fra når noen stemte på den som gikk', () => {
  const g = net().deal().hints().vote({ olav: 'even', henrik: 'even', even: 'olav', sara: 'even', ida: 'even' }); g.do('remove', { pid: 'jonas' });
  assert.equal(g.s.phase, 'opptelling', 'alle andre har stemt'); g.do('show'); assert.deepEqual(g.s.step.top, ['even']);
  const k = net().deal().hints().vote({ olav: 'jonas', henrik: 'even' }); k.do('remove', { pid: 'jonas' }); assert.equal(k.s.phase, 'avstemning'); assert.deepEqual(k.s.step.voted, [], 'alle får stemme på nytt'); assert.deepEqual(k.s.step.tally, {}); assert.ok(!k.s.step.candidates.includes('jonas'));
  const f = net().deal().hints().vote({ olav: 'jonas', henrik: 'jonas', even: 'ida', sara: 'ida', ida: 'olav', jonas: 'even' }); f.do('show'); f.do('next'); assert.equal(f.s.phase, 'forsvar');
  f.do('remove', { pid: 'jonas' }); assert.equal(f.s.phase, 'avstemning'); assert.equal(f.s.step.ballot, 1, 'ingen å velge mellom, så alle stemmer på nytt'); assert.equal(f.s.step.candidates.length, 5);
});

test('partiet stopper uten vinner når det blir avgjort av at noen måtte gå', () => {
  const only = { olav: 'sivil', henrik: 'imposter', even: 'sivil', sara: 'sivil', ida: 'sivil' }, g = net({ n: 5, roles: only }).deal(); g.do('remove', { pid: 'henrik' });
  assert.equal(g.s.phase, 'resultat'); assert.equal(g.s.result.winner, 'ingen'); const rec = makeRecord(g.s, { groupId: 'x', seriesId: 's' }); assert.ok(rec.players.every(p => p.points === 0 && !p.won));
  const series = newSeries({ id: 's', groupId: 'x', length: 3, rng: seeded(1) }); assert.equal(countGame(series, g.s), series, 'teller ikke i serien');
  const few = net({ n: 3, roles: { olav: 'sivil', henrik: 'imposter', even: 'sivil' } }).deal(); few.do('remove', { pid: 'even' }); assert.equal(few.s.result.winner, 'ingen', 'for få igjen');
  // Er den siste bedrageren alt stemt ut, vinner de sivile selv om en annen går rett etterpå.
  const won = net({ n: 5, roles: only }).deal().hints().vote({ olav: 'henrik', henrik: 'olav', even: 'henrik', sara: 'henrik', ida: 'henrik' }); won.do('show'); won.do('next'); assert.equal(won.s.phase, 'eliminert'); won.do('remove', { pid: 'ida' }); assert.equal(won.s.phase, 'eliminert'); won.do('next');
  assert.equal(won.s.result.winner, 'sivile'); assert.deepEqual([...won.s.result.pids].sort(), ['even', 'olav', 'sara'], 'den som gikk, får ikke poeng');
});

test('den som tas ut, røper ingen rolle før partiet er over', () => {
  const g = net({ rules: { revealRoles: true } }).deal(); for (const pid of ['even', 'jonas']) g.do('remove', { pid });
  const v = publicView(g.s, g.now); assert.deepEqual(v.out.map(o => [o.pid, o.role, o.left]), [['even', null, true], ['jonas', null, true]]); assert.ok(!JSON.stringify(v).includes('mrwhite'));
});

test('hopper over den alle venter på, i alle faser', () => {
  const g = net(); for (const p of ['olav', 'henrik', 'even', 'sara', 'ida']) g.do('confirm', { pid: p }); g.do('skip', { pid: 'jonas' }); assert.equal(g.s.phase, 'hint'); assert.equal(cardFor(g.s, 'jonas').word, 'Lilje', 'kortet venter');
  assert.throws(() => g.do('skip', { pid: 'ida' }), /tur/); g.do('skip', { pid: 'olav' }); assert.equal(g.s.order[g.s.step.i], 'henrik'); g.hints().do('vote');
  for (const p of ['olav', 'henrik', 'sara', 'ida']) g.do('cast', { pid: p, target: 'even' }); g.do('skip', { pid: 'even' }); assert.throws(() => g.do('cast', { pid: 'even', target: 'olav' }), /allerede/); g.do('skip', { pid: 'jonas' });
  assert.equal(g.s.phase, 'opptelling'); g.do('show'); g.do('next'); assert.equal(g.s.phase, 'sistesjanse'); assert.throws(() => g.do('skip', { pid: 'ida' })); g.do('skip', { pid: 'even' }); assert.equal(g.s.phase, 'feilgjett'); assert.equal(g.s.guesses.length, 0); g.do('next'); assert.equal(g.s.round, 2);
  g.hints().do('vote'); for (const p of [...g.s.active]) g.do('skip', { pid: p }); assert.equal(g.s.phase, 'opptelling'); g.do('show'); assert.deepEqual(g.s.step.top, []); g.do('next'); assert.equal(g.s.round, 3, 'ingen stemte, ingen ryker');
});

test('navn kan endres midt i partiet, men to kan ikke hete det samme', () => {
  const g = game({ n: 5, roles: { olav: 'livvakt', henrik: 'imposter', even: 'sivil', sara: 'sivil', ida: 'sivil' } }); g.do('rename', { pid: 'henrik', name: '  Henke  ' }); assert.equal(g.s.players[1].name, 'Henke'); assert.match(cardFor(g.s, 'olav').note, /Henke/, 'kortene følger navnet');
  assert.throws(() => g.do('rename', { pid: 'ida', name: 'HENKE' }), /med fra før/); assert.throws(() => g.do('rename', { pid: 'ida', name: '   ' }), /navn/); g.do('rename', { pid: 'henrik', name: 'henke' }); assert.equal(g.s.players[1].name, 'henke'); assert.equal(g.s.phase, 'utdeling');
  g.do('rename', { pid: 'ida', name: 'x'.repeat(60) }); assert.equal(g.s.players[4].name.length, 24);
});

test('på én mobil går utdeling, hint og stemmer videre når noen tas ut', () => {
  const g = game({ roles: BLANDET }); g.do('open', { pid: 'olav' }); g.do('close'); g.do('remove', { pid: 'olav' }); assert.equal(g.s.phase, 'utdeling'); assert.equal(g.s.step.seen, false, 'neste må se sitt eget kort');
  g.deal(); g.hints(); g.do('vote'); assert.equal(g.s.active.length, 5);
  const k = game({ roles: BLANDET, rules: { hintTime: 30 } }).deal(); k.do('remove', { pid: k.s.order[0] }); assert.equal(k.s.phase, 'hint'); assert.equal(k.s.step.ready, false); assert.equal(k.s.timer, null, 'klokken venter på «Start runden»'); k.do('begin'); assert.ok(k.s.timer);
});

// Tilfeldige partier i alle modusene, der noen tas ut eller hoppes over når som helst. Partiet skal alltid kunne spilles ferdig.
test('ingen kombinasjon av fravær låser partiet', () => {
  let ended = 0, stopped = 0;
  for (let seed = 1; seed <= 1500; seed++) {
    const rng = seeded(seed), pick = l => l[Math.floor(rng() * l.length)], mode = MODES[seed % MODES.length], n = Math.max(mode.min, 3 + Math.floor(rng() * 7)), en = seed % 3 === 0; let g;
    try { g = game({ n, seed, device: en ? 'en' : 'nett', joke: seed % 11 === 0 && !mode.joke, rules: { mode: mode.id, simple: en && seed % 2 === 0, namedVotes: seed % 5 === 0, order: seed % 2 ? 'tilfeldig' : 'fast' }, ...(seed % 11 === 0 || mode.joke ? { word: { category: 'x', each: Array.from({ length: n }, (_, i) => 'Ord' + i) } } : {}) }); } catch (e) { if (e.code === 'oppsett') continue; throw e; }
    let steps = 0;
    while (g.s.phase !== 'resultat') {
      assert.ok(++steps < 900, `parti ${seed} (${mode.id}) tar aldri slutt i ${g.s.phase}`); const s = g.s, st = s.step, a = s.active;
      assert.ok((a.length >= 2 || ['eliminert', 'sistesjanse', 'feilgjett'].includes(s.phase)) && a.every(p => !s.out.some(o => o.pid === p))); if (s.phase === 'hint') assert.ok(a.includes(s.order[st.i]), `parti ${seed}: en som er ute, har turen`); if (s.phase === 'forsvar') assert.ok(a.includes(st.order[st.i])); if (s.phase === 'avstemning') assert.ok(st.candidates.every(c => a.includes(c)) && st.voted.every(c => a.includes(c)));
      if (a.length && rng() < .05) { g.do('remove', { pid: pick(a) }); continue; }
      if (s.phase === 'utdeling') { const p = a.find(x => !st.done.includes(x)); if (en) { g.do('open', { pid: p }); g.do('close'); } g.do(!en && rng() < .2 ? 'skip' : 'confirm', { pid: p }); }
      else if (s.phase === 'hint') { if (!st.ready) g.do(s.rules.simple ? 'talk' : 'begin'); else g.do(rng() < .2 ? 'skip' : 'next', { pid: s.order[st.i] }); }
      else if (s.phase === 'diskusjon') g.do('vote');
      else if (s.phase === 'avstemning') { if (st.point) { g.do('point', { targets: [pick(st.candidates)] }); continue; } const p = a.find(x => !st.voted.includes(x)); if (en) { g.do('open', { pid: p }); if (rng() < .1) { g.do('remove', { pid: p }); continue; } } if (!en && rng() < .3) g.do('skip', { pid: p }); else g.do('cast', { pid: p, target: pick(st.candidates.filter(c => c !== p)) }); }
      else if (s.phase === 'opptelling') { if (!st.shown) g.do('show'); else g.do('next'); }
      else if (s.phase === 'sistesjanse') rng() < .5 ? g.do('skip', { pid: st.pid }) : g.do('guess', { pid: st.pid, text: 'feil' });
      else g.do('next');
    }
    ended++; if (g.s.result.winner === 'ingen') stopped++; const r = makeRecord(g.s, { groupId: 'x' }); assert.equal(r.players.length, n);
  }
  assert.ok(ended > 1200 && stopped > 50 && stopped < ended, `${ended} ferdige, ${stopped} stoppet`);
});

/* ---------- rommet ---------- */
const FIX = { roles: { Henrik: 'imposter', Even: 'mrwhite' }, word: { pairId: 'p:test', category: 'Blomster og planter', civ: 'Lilje', alt: 'Tulipan', ok: [] }, start: 'Olav' };
function room(names = ['Olav', 'Henrik', 'Even', 'Sara', 'Ida', 'Jonas'], rules = {}) {
  const box = { now: 1000 }, r = box.r = new Room('ABCDE', { rng: seeded(3), now: () => box.now, allowFixture: true }); box.id = {};
  for (const n of names) { const m = r.join({ name: n, tokenHash: 't' + n }); r.connect(m.id); box.id[n] = m.id; } const host = box.id[names[0]]; r.do(host, { type: 'regler', rules: { ...DEFAULT_RULES, ...rules } });
  for (const n of names) r.do(box.id[n], { type: 'klar', on: true }); r.do(host, { type: 'start', fixture: FIX });
  box.do = (n, type, a = {}) => r.do(box.id[n], { type, ...a }); box.view = n => r.view(box.id[n]); box.act = (n, act, a = {}) => box.do(n, 'spill', { act, key: stepKey(r.game), ...a }); box.deal = (...skip) => names.filter(n => !skip.includes(n)).forEach(n => box.act(n, 'confirm'));
  box.err = (n, type, a) => { try { box.do(n, type, a); } catch (e) { return e.code; } return null; }; return box;
}

test('bare verten har vertpanelet', () => {
  const g = room(), key = stepKey(g.r.game), pid = g.id.Jonas;
  for (const [type, a] of [['hopp', { pid, key }], ['taut', { pid }], ['navn', { pid, name: 'X' }], ['vert', { pid }], ['fjern', { pid }]]) assert.equal(g.err('Sara', type, a), 'vert', type);
  assert.equal(g.err('Olav', 'taut', { pid: g.id.Olav }), 'selv'); assert.equal(g.err('Olav', 'spill', { act: 'remove', key, pid }), 'fase'); assert.equal(g.err('Olav', 'spill', { act: 'skip', key, pid }), 'fase', 'går bare gjennom panelet');
  assert.equal(g.err('Olav', 'hopp', { pid, key: 'gammel' }), 'gammel');
});

test('verten ser hvem alle venter på, og hopper over den som er AFK', () => {
  const g = room(); g.deal('Jonas'); g.now += 50000; const v = g.view('Olav'); assert.deepEqual(v.game.waiting, [g.id.Jonas]); assert.equal(v.game.waited, 50000); assert.equal(v.members.find(m => m.name === 'Jonas').on, true, 'mobilen er på, men ingen svarer');
  g.do('Olav', 'hopp', { pid: g.id.Jonas, key: v.game.key }); assert.equal(g.view('Olav').game.phase, 'hint'); assert.equal(g.view('Olav').game.waited, 0); assert.equal(g.err('Olav', 'hopp', { pid: g.id.Jonas, key: v.game.key }), 'gammel', 'dobbelttrykk stopper'); assert.equal(g.view('Jonas').me.card.word, 'Lilje');
  assert.ok(!/imposter|mrwhite|Tulipan/.test(JSON.stringify({ ...g.view('Olav'), rules: 0, game: { ...g.view('Olav').game, rules: 0 } })), 'verten får ikke vite mer enn de andre');
});

test('den som tas ut, får ikke kort igjen før hen sier fra', () => {
  const g = room(); g.deal('Jonas'); g.do('Olav', 'taut', { pid: g.id.Jonas }); assert.equal(g.view('Olav').game.phase, 'hint'); assert.equal(g.view('Jonas').me.rest, true); assert.deepEqual(g.view('Sara').game.out, [{ pid: g.id.Jonas, round: 1, left: true, role: null }]);
  g.do('Olav', 'avbryt', { again: true }); assert.equal(g.r.game.players.length, 5); assert.equal(g.view('Jonas').me.playing, false); g.do('Jonas', 'tilbake'); assert.equal(g.view('Jonas').me.rest, false); g.do('Olav', 'avbryt', { again: true }); assert.equal(g.r.game.players.length, 6);
});

test('klokken går videre når den alle ventet på, er borte og tas ut', () => {
  const g = room(undefined, { hintTime: 30 }); g.deal(); g.act('Olav', 'next'); g.r.disconnect(g.id.Henrik); assert.equal(g.view('Olav').game.timer.paused, true); g.do('Olav', 'taut', { pid: g.id.Henrik }); const v = g.view('Olav'); assert.equal(v.game.timer.paused, false); assert.equal(v.game.order[v.game.step.i], g.id.Even);
  g.r.leave(g.id.Even); assert.equal(g.view('Olav').game.timer.paused, true, 'en som har forlatt rommet, må også kunne tas ut'); g.do('Olav', 'taut', { pid: g.id.Even }); assert.equal(g.view('Olav').status, 'resultat'); assert.equal(g.view('Olav').rec.winner, 'ingen');
});

test('navn, vertrolle og fjerning midt i partiet', () => {
  const g = room(); g.deal(); g.do('Olav', 'navn', { pid: g.id.Sara, name: ' Sara K ' }); const v = g.view('Ida'); assert.equal(v.members.find(m => m.id === g.id.Sara).name, 'Sara K'); assert.equal(v.game.players.find(m => m.id === g.id.Sara).name, 'Sara K');
  assert.equal(g.err('Olav', 'navn', { pid: g.id.Sara, name: 'ida' }), 'opptatt'); assert.equal(g.err('Olav', 'navn', { pid: g.id.Sara, name: '' }), 'navn'); assert.equal(g.err('Olav', 'navn', { pid: g.id.Sara, name: { a: 1 } }), null, 'rare data blir bare tekst'); assert.equal(g.err('Olav', 'navn', { pid: 'tull', name: 'Per' }), 'borte');
  g.r.disconnect(g.id.Ida); assert.equal(g.err('Olav', 'vert', { pid: g.id.Ida }), 'borte'); g.do('Olav', 'vert', { pid: g.id.Henrik }); assert.equal(g.view('Olav').me.host, false); assert.equal(g.err('Olav', 'taut', { pid: g.id.Ida }), 'vert');
  g.do('Henrik', 'fjern', { pid: g.id.Ida }); assert.equal(g.view('Ida').borte, true); assert.equal(g.view('Henrik').game.active.length, 5); assert.equal(g.view('Henrik').game.phase, 'hint');
});
