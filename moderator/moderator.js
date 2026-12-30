// Moderatorpanelet. Serveren sjekker koden hver gang. Her ligger den bare på mobilen til den som er logget inn.
const $ = q => document.querySelector(q), KEY = 'dekkord:1:moderator', store = (() => { try { localStorage.getItem(KEY); return localStorage; } catch { return null; } })();
const clean = s => s.toUpperCase().replace(/[^A-Z0-9]/g, ''), show = id => { for (const x of ['inn', 'panel']) $('#' + x).hidden = x !== id; };
const say = text => document.querySelectorAll('.feil').forEach(e => { e.textContent = text ?? ''; });
let code = store?.getItem(KEY) ?? '', last = null, busy = false;

// Adressen til spillserveren står bare ett sted, i spill.html.
const server = fetch('../spill.html').then(r => r.text()).then(h => /name="dekkord-server" content="([^"]+)"/.exec(h)?.[1].replace(/\/*$/, '/')).catch(() => null);
async function call(type) {
  const base = await server; if (!base) return { error: 'nett' };
  try { const r = await fetch(`${base}api/mod?l=nb`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${code}` }, body: JSON.stringify({ type }), cache: 'no-store', signal: AbortSignal.timeout(12000) }), j = await r.json(); return r.ok || j.error ? j : { error: 'nett' }; } catch { return { error: 'nett' }; }
}
const when = ms => { if (!ms) return 'Aldri'; const d = new Date(ms), kl = d.toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? `I dag ${kl}` : `${d.toLocaleDateString('nb-NO', { day: 'numeric', month: 'short' })} ${kl}`; };
async function version() { try { const v = (await (await fetch(`../package.json?${Date.now()}`, { cache: 'no-store' })).json()).version; $('#versjon').textContent = v.replace(/\.0$/, ''); } catch { $('#versjon').textContent = '–'; } }

function out(message) { code = ''; last = null; store?.removeItem(KEY); $('.sendt').hidden = true; show('inn'); say(message); }
function take(r) {
  if (r.error === 'kode') { out('Koden stemmer ikke.'); return false; }
  if (r.error) { say(r.message ?? 'Får ikke kontakt med serveren. Prøv igjen.'); return false; }
  last = r; say(); show('panel'); $('#rom').textContent = r.rom; $('#spillere').textContent = r.spillere; $('#sist').textContent = when(r.omstart); return true;
}
async function look() { if (code && !busy) { version(); take(await call('status')); } }

$('#inn').addEventListener('submit', async e => {
  e.preventDefault(); if (busy) return; busy = true; code = clean($('#kode').value); version(); const r = await call('status'); busy = false;
  if (take(r)) { store?.setItem(KEY, code); $('#kode').value = ''; } else if (r.error !== 'kode') code = '';
});
$('#ut').addEventListener('click', () => out());
$('#start').addEventListener('click', () => { const n = last?.spillere ?? 0; $('#hvem').textContent = n ? `${n} ${n === 1 ? 'spiller' : 'spillere'} er i rom akkurat nå. De får en kort pause og kommer tilbake til samme sted.` : 'Ingen er i et rom akkurat nå.'; $('#sikker').showModal(); });
$('#nei').addEventListener('click', () => $('#sikker').close());
$('#ja').addEventListener('click', async () => {
  $('#sikker').close(); if (busy) return; busy = true; $('#start').disabled = true; const r = await call('omstart'); busy = false; $('#start').disabled = false;
  if (take(r)) { const s = $('.sendt'); s.textContent = `Sendt ${when(r.omstart).toLowerCase()}. Alle som har spillet åpent, starter på nytt innen omtrent ett minutt.`; s.hidden = false; s.scrollIntoView({ block: 'nearest' }); }
});
if (code) look(); else show('inn');
setInterval(() => { if (!document.hidden) look(); }, 30000); document.addEventListener('visibilitychange', () => { if (!document.hidden) look(); });
