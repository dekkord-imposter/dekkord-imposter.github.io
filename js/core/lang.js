// Språket. Teksten i koden er norsk, og en.js har den engelske teksten til hver av dem.
import { EN } from './en.js';

export const LANGS = [['nb', 'Norsk'], ['en', 'English']];
export const isLang = l => LANGS.some(([id]) => id === l);
let now = 'nb';
export const lang = () => now;
export const setLang = l => { now = isLang(l) ? l : 'nb'; };
// Serveren svarer mobiler på ulike språk. Bare for kode som er ferdig med en gang, aldri for async.
export const inLang = (l, f) => { const was = now; setLang(l); try { return f(); } finally { now = was; } };

export const missing = new Set(); // Leses av testene.
const find = key => { if (now === 'nb') return key; const v = Object.hasOwn(EN, key) ? EN[key] : null; if (v == null) { missing.add(key); return key; } return v; };

// t`Runde ${n}` slår opp «Runde {0}». Er noe av det som settes inn et skjermelement, blir svaret en liste med biter.
const keys = new WeakMap();
export function t(strings, ...vals) {
  let k = keys.get(strings); if (!k) { const raw = strings.map((s, i) => (i ? `{${i - 1}}` : '') + s).join(''), key = raw.trim(); keys.set(strings, k = { key, a: raw.slice(0, raw.indexOf(key)), b: raw.slice(raw.indexOf(key) + key.length) }); }
  const parts = (k.a + find(k.key) + k.b).split(/\{(\d+)\}/).map((s, i) => i % 2 ? vals[s] ?? '' : s).filter(s => s !== '' && s !== false && s !== true);
  return parts.some(p => typeof p === 'object') ? parts : parts.join('');
}
// For tekst som ligger i tabeller. Skrives som vanlig tekst der, og slås opp når den leses.
export const say = text => text ? find(text) : text;
// For meldinger som kan være oversatt alt.
export const late = text => now !== 'nb' && Object.hasOwn(EN, text) ? EN[text] : text;
export const live = (o, ...fields) => { for (const f of fields) { const v = o[f]; if (typeof v === 'string') Object.defineProperty(o, f, { get: () => say(v), enumerable: true }); } return o; };
