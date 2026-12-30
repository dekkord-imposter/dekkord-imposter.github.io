// To veier til en ny versjon. Den som åpner siden, får den med en gang (se freshen). Og moderatoren kan starte spillet på nytt hos alle som har det åpent.
// Mobilen ser etter beskjeden én gang i minuttet mens spillet er fremme. Et åpent kort får lukkes først.
import { nav } from './ui/lib.js';
import { db } from './store.js';
import { net, probe } from './net.js';
import { t } from './core/lang.js';

const SEEN = 'dekkord:1:omstart', BACK = 'dekkord:1:tilbake', EVERY = globalThis.__DEKKORD_TEST__?.sjekk ?? 60000, IDLE = 15 * 60000, AGAIN = globalThis.__DEKKORD_TEST__?.sjekk ?? 5 * 60000;
const sleep = ms => new Promise(r => setTimeout(r, ms)), box = (kind, f) => { try { return f(globalThis[kind]); } catch { return null; } };
let seen = box('localStorage', s => { const v = s.getItem(SEEN); return v == null ? null : Number(v); }), used = 0, at = 0, going = false;
const back = box('sessionStorage', s => { const v = s.getItem(BACK); s.removeItem(BACK); return v; }) ?? null;
export const wasRestarted = () => back != null;

const keep = n => { seen = n; box('localStorage', s => s.setItem(SEEN, String(n))); };
function decide(n) {
  if (typeof n !== 'number' || going) return;
  if (seen == null) keep(n); else if (n > seen) { keep(n); restart(); } // Lagres først, så siden aldri kan starte om og om igjen.
}

const typing = () => { const e = document.activeElement; return !!e?.matches?.('input,textarea') && !!e.value; };
async function restart() {
  going = true;
  for (let i = 0; document.querySelector('.face-up') || (typing() && i < 90); i++) await sleep(500);
  const el = document.createElement('div'), put = (tag, text) => { const x = el.appendChild(document.createElement(tag)); if (text) x.textContent = text; };
  el.className = 'omstart'; el.setAttribute('role', 'status'); put('i'); put('b', t`Ny versjon`); put('span', t`Spillet starter på nytt. Du kommer tilbake dit du var.`); document.body.append(el);
  box('sessionStorage', s => s.setItem(BACK, nav.stack.some(r => r.name === 'spill') ? 'spill' : 'hjem'));
  await Promise.all([fetchNew(), sleep(1600)]); location.reload();
}
// Spillet ligger lagret på mobilen. Den nye versjonen må være på plass før siden lastes på nytt, ellers kommer den gamle opp igjen.
async function fetchNew() {
  const sw = navigator.serviceWorker, reg = await sw?.getRegistration().catch(() => null); if (!reg) return;
  const swapped = new Promise(r => sw.addEventListener('controllerchange', r, { once: true }));
  await Promise.race([reg.update().catch(() => {}), sleep(9000)]);
  if (reg.installing || reg.waiting) await Promise.race([swapped, sleep(20000)]);
}

// Siden åpnes fra mobilens lager, og det er den versjonen som var ny forrige gang. Derfor sjekkes det hver gang siden åpnes eller hentes frem igjen.
// Finnes det en nyere, tar den over på språkvalget, på forsiden eller i venterommet. Et parti og et åpent ark blir aldri avbrutt. Da skjer det først når spilleren er tilbake.
function freshen() {
  let sw = null; try { sw = navigator.serviceWorker; } catch { /* Siden ligger i en lukket ramme. */ }
  if (!sw?.controller) return; // Første besøk er alltid nyeste versjon.
  let ready = globalThis.DEKKORD_NY === true, asked = Date.now();
  const waits = () => db.net ? net.state === 'pa' && net.view?.status === 'lobby' && nav.top.name === 'nett' : nav.stack.length === 1; // Rommet huskes, så venterommet kommer frem igjen av seg selv.
  const free = () => waits() && !document.querySelector('[role=dialog], .face-up') && !typing() && Date.now() - used > 1000;
  sw.addEventListener('controllerchange', () => { ready = true; });
  setInterval(() => { if (ready && !going && !document.hidden && free()) { going = true; box('sessionStorage', s => s.setItem(BACK, 'hjem')); location.reload(); } }, 200);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - asked > AGAIN) { asked = Date.now(); sw.getRegistration().then(r => r?.update()).catch(() => {}); } });
}

export function startOmstart() {
  freshen();
  if (back === 'spill' && db.live && !db.net) nav.root('spill');
  used = Date.now() - 1000; net.onStatus = s => { at = Date.now(); decide(s.omstart); };
  const look = () => { if (seen != null && !document.hidden && !going && Date.now() - at > EVERY * 0.9 && Date.now() - used < IDLE) { at = Date.now(); probe(); } }; // Uten server finnes det ingen beskjed å se etter.
  const touch = () => { const idle = Date.now() - used > IDLE; used = Date.now(); if (idle) look(); };
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, touch, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { used = Date.now(); look(); } }); setInterval(look, Math.min(EVERY, 5000));
}
