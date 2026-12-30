import { html, render, useEffect, useLayoutEffect, useState, useStore, useNav, startNav, Overlays, toast, nav } from './ui/lib.js';
import { Home, How, Premium } from './ui/home.js';
import { Modes, Options, Packs, Players, Setup, party } from './ui/setup.js';
import { Local } from './ui/play.js';
import { Champion, Result } from './ui/result.js';
import { WordsHome, Pack } from './ui/words.js';
import { History } from './ui/history.js';
import { applySettings, Language, Settings } from './ui/settings.js';
import { Online, probe } from './ui/online.js';
import { askLang, db as saved, persistent } from './store.js';
import { t } from './core/lang.js';
import { startInstall } from './install.js';
import { startOmstart, wasRestarted } from './omstart.js';

const SCREENS = { hjem: Home, regler: How, premium: Premium, spillere: Players, oppsett: Setup, modus: Modes, pakker: Packs, valg: Options, spill: Local, resultat: Result, karing: Champion, ord: WordsHome, pakke: Pack, historikk: History, innstillinger: Settings, nett: Online };

function App() {
  const db = useStore(), route = useNav(), [online, setOnline] = useState(false);
  useLayoutEffect(applySettings, [db.settings, db.lang]);
  useEffect(() => {
    if (!db.lang) return; // Beskjeder og rom venter til språket er valgt.
    const code = () => /^#rom-([a-z0-9]{4,6})$/i.exec(location.hash)?.[1].toUpperCase();
    const invited = () => probe().then(ok => { setOnline(ok); const c = code(); if (ok && (c || db.net)) { if (!db.net || nav.top.name !== 'nett') nav.go('nett', { code: c }); } else if (c) toast(t`Får ikke kontakt med spillserveren. Åpne lenken på nytt om litt.`); });
    const changed = () => { if (code()) invited(); }; // Lenken til et rom kan åpnes mens spillet alt er fremme.
    invited(); addEventListener('hashchange', changed);
    if (wasRestarted()) toast(t`Spillet er oppdatert.`);
    if (!persistent) toast(t`Lagring er sperret her. Partiet lever til du lukker siden.`);
    return () => removeEventListener('hashchange', changed);
  }, [!db.lang]);
  if (!nav.stack.some(r => r.name === 'nett')) party.online = null;
  if (!db.lang) return html`<${Language} />`; // Lenker til et rom venter også på språket.
  const View = SCREENS[route.name] ?? Home;
  return html`<${View} key=${db.lang + nav.stack.length + route.name + (route.params.id ?? '')} ...${route.params} online=${online} /><${Overlays} />`;
}

// Høyden følger det synlige området, slik at hovedknappen aldri havner bak skjermtastaturet.
const vv = globalThis.visualViewport;
const fit = () => { if (vv && Math.abs(vv.scale - 1) < 0.02) { document.documentElement.style.setProperty('--h', `${Math.round(vv.height)}px`); scrollTo(0, 0); } };
vv?.addEventListener('resize', fit); fit();
addEventListener('focusin', e => { if (e.target.matches('input,textarea')) setTimeout(() => e.target.scrollIntoView({ block: 'nearest' }), 250); });
// En app blir ofte liggende åpen i bakgrunnen når man går ut av den. Går man ut fra forsiden, velges språket på nytt. Et parti eller et rom blir aldri avbrutt.
const asApp = () => !!globalThis.DekkordApp || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
document.addEventListener('visibilitychange', () => { if (document.hidden && asApp() && nav.stack.length === 1 && nav.top.name === 'hjem' && !saved.net) askLang(); });
startNav(); startInstall(); applySettings(); startOmstart();
render(html`<${App} />`, document.getElementById('app'));
