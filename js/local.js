// Styrer partier på én mobil: starter, lagrer, avslutter og teller.
import { db, set, patch, saveGroup, sawPairs } from './store.js';
import { act, createGame, GameError, planGame, remember } from './core/game.js';
import { lang, t } from './core/lang.js';
import { eitherBad, modeById, needsPair, resolveCounts, setupProblem } from './core/rules.js';
import { buildCatalog, drawEach, drawWord, packIds, pairIdOf, pool, reshuffle, resting } from './core/words.js';
import { addRecord, countGame, jokeIsNext, makeRecord, newSeries, seriesDone } from './core/evening.js';
import { newId, random } from './core/rng.js';
import { lockTaps, nav, sound, toast, buzz, turn } from './ui/lib.js';

// Egne pakker hører til språket de ble laget på, så et engelsk parti aldri får norske ord.
export const inThisLang = p => (p.lang ?? 'nb') === lang();
export const catalog = () => buildCatalog({ custom: db.custom.filter(inThisLang), edits: db.edits });
export const groupKey = () => db.draft.groupId ?? 'uten';
export const usedWords = () => db.used[groupKey()] ?? [];

// Hva utvalget inneholder nå, for skjermen med oppsett.
export function wordStatus(rules, n) {
  const m = modeById(rules.mode);
  const counts = resolveCounts(rules, Math.max(n, m.min));
  const needPair = m.joke ? false : !counts || needsPair(counts);
  const cat = catalog(), items = pool(cat, { packs: rules.packs, levels: rules.levels, needPair });
  const used = new Set(usedWords());
  return { needPair, items, packs: packIds(cat, rules.packs).length, all: cat.length, total: items.length, left: items.filter(i => !used.has(i.id)).length };
}
export function startProblem(rules, n) {
  const why = setupProblem(rules, n);
  if (why) return { why, fix: n < modeById(rules.mode).min ? 'spillere' : 'modus' };
  if (modeById(rules.mode).joke) return null;
  const w = wordStatus(rules, n);
  if (!w.packs) return { why: t`Ingen ordpakker er valgt.`, fix: 'pakker' };
  if (!w.total) return { why: rules.levels.length ? t`Utvalget har ingen ord på dette nivået.` : t`Velg minst ett nivå.`, fix: 'pakker' };
  return null;
}
export const activeSeries = () => {
  const s = db.series;
  return s && db.draft.rules.series && s.length === db.draft.rules.series && s.groupId === db.draft.groupId && !seriesDone(s) ? s : null;
};

// Bare testene kan sette denne før siden lastes. Vanlige spill trekkes alltid tilfeldig.
const fixture = () => globalThis.__DEKKORD_TEST__ ?? null;

export function startLocal({ mix = false } = {}) {
  const { rules, players, name } = db.draft;
  const problem = startProblem(rules, players.length);
  if (problem) return problem;
  const old = db.groups.find(g => g.id === db.draft.groupId);
  const g = saveGroup({ id: old?.id, name: old?.name ?? name, players });
  if (db.draft.groupId !== g.id) patch('draft', { groupId: g.id, name: g.name });

  const counts = rules.series > 0 && !modeById(rules.mode).joke;
  let series = counts ? (activeSeries() ?? newSeries({ id: newId('s'), groupId: g.id, length: rules.series, joke: rules.joke, rng: random })) : null;
  const joke = jokeIsNext(series);
  const past = Array.isArray(db.past[g.id]) ? db.past[g.id] : [], has = db.used[g.id] ?? [];
  const pairs = mix || !eitherBad(rules, players.length) || pool(catalog(), { packs: rules.packs, levels: rules.levels, needPair: true }).some(i => !has.includes(i.id));
  const plan = planGame(rules, players.length, random, { joke, past, pairs });
  const items = pool(catalog(), { packs: rules.packs, levels: rules.levels, needPair: joke || plan.needPair });
  let used = usedWords();
  if (mix) { used = reshuffle(items, used); set('used', { ...db.used, [g.id]: used }); }
  // Tullerunden trenger bare et kategorinavn, og bruker ikke opp noe ord.
  let word = plan.each ? drawEach(catalog(), rules.packs, players.length, random, db.sett) : plan.joke ? drawWord(pool(catalog(), { packs: 'alle', levels: ['lett', 'normal'] }), [], random) : drawWord(items, [...resting(items.filter(i => !used.includes(i.id)), db.sett), ...used], random, plan.needPair); // Bare ord gjengen ikke har hatt, og helst ord mobilen ikke har sett.
  if (!word) return { empty: true };

  const fx = fixture(), byName = n => players.find(p => p.name === n)?.id;
  let force = null;
  if (fx?.roles && !plan.joke) {
    force = Object.fromEntries(players.map(p => [p.id, fx.roles[p.name] ?? 'sivil']));
    plan.counts = {}; for (const r of Object.values(force)) if (r !== 'sivil') plan.counts[r] = (plan.counts[r] ?? 0) + 1;
    plan.needPair = needsPair(plan.counts);
  }
  if (fx?.word && !plan.joke) word = { ...word, ...fx.word };

  const game = createGame({ id: newId('p'), players, rules, plan, word, rng: random, now: Date.now(), past, forceRoles: force, forceStart: fx?.start ? byName(fx.start) : null });
  if (!plan.joke) set('used', { ...db.used, [g.id]: [...used.filter(id => id !== word.pairId), word.pairId] });
  sawPairs(plan.each ? word.each.map(w => pairIdOf(catalog(), w)) : plan.joke ? [] : [word.pairId]);
  set('past', { ...db.past, [g.id]: remember(past, game) }); // Også partier som avbrytes, for kortene er sett.
  set('series', series);
  set('live', { game, groupId: g.id, seriesId: series?.id ?? null, savedAt: Date.now() });
  nav.root('spill');
  return null;
}

export function play(type, extra = {}) {
  const live = db.live;
  if (!live) return false;
  try {
    const game = act(live.game, { type, ...extra }, { now: Date.now(), rng: random });
    if (game.phase === 'resultat') { finish(game, live); return true; }
    if (game.phase !== live.game.phase || game.n !== live.game.n) { turn(type === 'back' ? 'bak' : 'frem'); lockTaps(); }
    set('live', { ...live, game, paused: false });
    return true;
  } catch (e) {
    if (!(e instanceof GameError)) throw e;
    if (!['fase', 'gammel', 'lukket'].includes(e.code)) toast(e.message);
    return false;
  }
}

function finish(game, live) {
  const rec = { ...makeRecord(game, { groupId: live.groupId, seriesId: live.seriesId }), sprak: lang() };
  const stopped = rec.winner === 'ingen'; if (!stopped) set('history', addRecord(db.history, rec)); // Et parti som måtte stoppe, teller ikke.
  if (live.seriesId && db.series?.id === live.seriesId) set('series', countGame(db.series, game));
  set('live', null); // Det midlertidige partiet tømmes. Bare avtalt historikk blir igjen.
  sound(stopped ? 'kort' : 'seier'); buzz([20, 60, 20]);
  nav.root('resultat', { id: rec.id, fresh: true, ...(stopped ? { rec } : {}) });
}
// Navnet følger med til neste parti og til gjengen.
export function renameLocal(pid, name) {
  if (!play('rename', { pid, name })) return false;
  const fresh = db.live.game.players.find(p => p.id === pid).name, put = ps => ps.map(p => p.id === pid ? { ...p, name: fresh } : p);
  patch('draft', { players: put(db.draft.players) }); set('groups', db.groups.map(g => ({ ...g, players: put(g.players) })));
  return true;
}
export function abortLocal() { set('live', null); }
