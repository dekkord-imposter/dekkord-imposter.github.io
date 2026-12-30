// Alt som lagres på enheten. Hver del har sin egen nøkkel. Uten lagring lever alt i minnet.
import { DEFAULT_RULES, sanitizeRules } from './core/rules.js';
import { shelve } from './core/game.js';
import { newId } from './core/rng.js';
import { builtin } from './core/words.js';
import { inLang, isLang, LANGS, say, setLang, t } from './core/lang.js';

const PREFIX = 'dekkord:1:';
export const DEFAULT_SETTINGS = { theme: 'midnatt', sound: true, vibrate: true, calm: false, big: false, reveal: 'hold', autoClose: 6, awake: true };
export const STARTER_SETS = [
  { id: 'hytta', name: 'På hytta', rules: { ...DEFAULT_RULES, mode: 'blandet', series: 5, joke: true, levels: ['lett', 'normal'], discussTime: 0 } },
  { id: 'friminutt', name: 'Friminutt', rules: { ...DEFAULT_RULES, mode: 'klassisk', lightning: true, discussTime: 30, levels: ['lett'] } },
  { id: 'kaosgjeng', name: 'Kaos med gjengen', rules: { ...DEFAULT_RULES, mode: 'kaos', chaosSpecial: true, order: 'tilfeldig', levels: ['normal', 'vanskelig'] } },
];
const fresh = () => ({
  settings: { ...DEFAULT_SETTINGS }, seenHow: false,
  groups: [], sets: STARTER_SETS, draft: { groupId: null, name: 'Gjengen', players: [], rules: { ...DEFAULT_RULES } },
  custom: [], edits: {}, used: {}, sett: [], history: [], series: null, live: null, past: {}, net: null, myName: '', lang: null, // null: språket er ikke valgt siden spillet ble åpnet
});

export let persistent = true;
let storage = null;
try { storage = globalThis.localStorage; storage.setItem(PREFIX + 'test', '1'); storage.removeItem(PREFIX + 'test'); } catch { storage = null; persistent = false; }

// Språket velges på nytt hver gang spillet eller nettsiden åpnes. Valget ligger derfor i økten, som nettleseren glemmer når fanen eller appen lukkes. Nettsiden bruker den samme.
let session = null;
try { session = globalThis.sessionStorage; session.getItem(PREFIX + 'lang'); } catch { session = null; }
const place = k => k === 'lang' ? session : storage;

try { for (const k of ['last', 'lang']) storage?.removeItem(PREFIX + k); } catch { /* Ble brukt av eldre versjoner. */ }

export const db = fresh();
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
for (const k of Object.keys(db)) {
  try {
    const raw = place(k)?.getItem(PREFIX + k);
    if (raw == null) continue;
    const v = JSON.parse(raw);
    if (Array.isArray(db[k]) ? Array.isArray(v) : isObj(db[k]) ? isObj(v) : true) db[k] = isObj(db[k]) ? { ...db[k], ...v } : v;
  } catch { /* En ødelagt del skal ikke stoppe resten. */ }
}
if (!isLang(db.lang)) db.lang = null;
setLang(db.lang);
if (!db.sett.length) db.sett = [...new Set(Object.values(db.used).flat())]; // Eldre versjoner hadde bare én liste per gjeng.
db.draft.rules = sanitizeRules(db.draft.rules);
db.sets = db.sets.filter(s => s?.rules).map(s => ({ ...s, rules: sanitizeRules(s.rules) }));
// Et avbrutt parti hentes alltid frem med lukkede kort og stoppet klokke.
if (db.live) { try { db.live = { ...db.live, game: shelve(db.live.game, db.live.savedAt), paused: true }; } catch { db.live = null; } }

const subs = new Set();
export const subscribe = f => { subs.add(f); return () => subs.delete(f); };
export const notify = () => subs.forEach(f => f());
export function set(key, value) {
  db[key] = typeof value === 'function' ? value(db[key]) : value;
  const to = place(key);
  if (to) {
    try {
      if (db[key] == null) to.removeItem(PREFIX + key);
      else to.setItem(PREFIX + key, JSON.stringify(key === 'live' ? { ...db.live, game: shelve(db.live.game, Date.now()), savedAt: Date.now() } : db[key]));
    } catch { if (key !== 'lang') persistent = false; }
  }
  notify();
}
// Alle ord denne mobilen har sett, uansett gjeng og om det var på nett. De nyeste ligger sist.
export const sawPairs = ids => { const now = ids.filter(id => typeof id === 'string'); if (now.length && now.join() !== db.sett.slice(-now.length).join()) set('sett', [...db.sett.filter(id => !now.includes(id)), ...now].slice(-2000)); };
export const patch = (key, part) => set(key, { ...db[key], ...part });
export const setRules = part => patch('draft', { rules: { ...db.draft.rules, ...part } });
export function wipe() {
  const f = fresh(), l = db.lang; delete f.lang; // Språket er ikke spilldata.
  for (const k of Object.keys(f)) set(k, f[k]);
  if (l) chooseLang(l);
}

// Bytter språk. Navnene vi selv har satt, følger med. Navn som spillerne har skrevet, røres ikke.
const OURS = ['Gjengen', 'På hytta', 'Friminutt', 'Kaos med gjengen'];
export function chooseLang(l) {
  const to = n => { const k = OURS.find(k => LANGS.some(([x]) => inLang(x, () => say(k)) === n)); return k ? inLang(l, () => say(k)) : n; };
  // Et utvalg som bare peker på ordpakker fra det andre språket, ville gitt et parti uten ord.
  const has = new Set([...builtin(l), ...db.custom.filter(p => (p.lang ?? 'nb') === l)].map(p => p.id));
  const fix = o => { const name = to(o.name), lost = o.rules && o.rules.packs !== 'alle' && o.rules.packs.length > 0 && !o.rules.packs.some(id => has.has(id)); return name === o.name && !lost ? o : { ...o, name, ...(lost ? { rules: { ...o.rules, packs: 'alle' } } : {}) }; };
  const put = (k, v) => { if (JSON.stringify(v) !== JSON.stringify(db[k])) set(k, v); };
  setLang(l); put('draft', fix(db.draft)); put('groups', db.groups.map(fix)); put('sets', db.sets.map(fix)); set('lang', l);
}
if (db.lang) chooseLang(db.lang); // Valgt på nettsiden rett før. Da skal navn og ordpakker følge med hit også.
export const askLang = () => { if (db.lang) set('lang', null); };

/* ---------- vennegjenger ---------- */
export { NAME_MAX } from './core/game.js';
export function saveGroup({ id, name, players }) {
  const g = { id: id ?? newId('g'), name: name.trim() || t`Gjengen`, players, at: Date.now() };
  set('groups', list => [g, ...list.filter(x => x.id !== g.id)]);
  return g;
}
export function freeLook(players) {
  const colors = players.map(p => p.color), symbols = players.map(p => p.symbol);
  const pick = (n, taken) => { for (let i = 0; i < n; i++) if (!taken.includes(i)) return i; return taken.length % n; };
  return { color: pick(10, colors), symbol: pick(12, symbols) };
}
