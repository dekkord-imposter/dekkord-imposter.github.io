import { html, useState, useRef, Button, Screen, Icon, cx, nav, sound, buzz, Sheet, genitive } from './lib.js';
import { CardBack, Mark, Star, Avatar } from './art.js';
import { db, set } from '../store.js';
import { t } from '../core/lang.js';
import { modeById } from '../core/rules.js';
import { activeSeries, startLocal, startProblem } from '../local.js';

// Hold på bunken for å vippe den. Et kort trykk stokker: det øverste kortet går bakerst.
function Deck() {
  const [held, hold] = useState(false), [n, setN] = useState(0), at = useRef(0);
  const off = () => hold(false), up = () => { if (held && performance.now() - at.current < 260) { setN(n + 1); sound('kort'); } off(); };
  return html`<div class=${cx('deck', held && 'held')} onPointerDown=${() => { at.current = performance.now(); hold(true); buzz(8); }} onPointerUp=${up} onPointerLeave=${off} onPointerCancel=${off} onContextMenu=${e => e.preventDefault()}>
    ${['c', 'b', 'a'].map((tone, i) => { const p = (i + n) % 3; return html`<${CardBack} key=${tone} tone=${tone} cls=${cx('cba'[p], n > 0 && (p === 0 ? 'bakerst' : p === 2 && 'oppdaget'))} />`; })}
    <${Star} x="9%" y="6%" s=".95" /><${Star} x="83%" y="12%" s=".45" color="var(--head)" /><${Star} x="91%" y="70%" s=".62" color="var(--r-sivil)" />
  </div>`;
}

export function Home({ online }) {
  const { live, draft, history } = db;
  const ready = draft.players.length >= 3;
  const series = activeSeries();
  const played = history.some(h => h.groupId === draft.groupId);
  const quick = () => { const p = startLocal(); if (p) nav.go('oppsett', { start: p.empty }); };
  const local = () => { if (!db.seenHow) nav.go('regler', { first: true }); else nav.go(ready ? 'oppsett' : 'spillere', {}); };
  return html`<div class="screen home">
    <header class="top"><${Mark} size="50" />
      <i /><div class="right"><button type="button" class="pill" onClick=${() => nav.go('premium')}><span><${Icon} n="gem" size="19" />Premium</span></button></div></header>
    <main class="scroll">
      <${Deck} />
      <div class="title"><h1>DEKKORD</h1><p>${t`Hvem bløffer best?`}</p></div>
    </main>
    <footer class="foot">
      ${live ? html`<${Button} arrow onClick=${() => nav.go('spill')}><span class="two">${t`Fortsett partiet`}<small>${t`Runde ${live.game.round}, ${live.game.active.length} spillere igjen`}</small></span><//>
        <${Button} kind="line" arrow onClick=${local}>${t`Spill på én mobil`}<//>`
      : html`<${Button} arrow onClick=${local}>${t`Spill på én mobil`}<//>
        ${ready && played && html`<${Button} kind="line" arrow onClick=${quick}><span class="two">${series ? t`Neste parti i serien` : t`Spill igjen`}<small>${draft.name}, ${modeById(draft.rules.mode).name}${series ? t`, parti ${series.games.length + 1} av ${series.length}` : ''}</small></span><//>`}`}
      ${online && html`<${Button} kind="line" arrow onClick=${() => nav.go('nett')}>${t`Spill på nett`}<//>`}
      <nav aria-label=${t`Mer`}><button type="button" onClick=${() => nav.go('ord')}>${t`Ord`}</button><button type="button" onClick=${() => nav.go('historikk')}>${t`Historikk`}</button><button type="button" onClick=${() => nav.go('innstillinger')}>${t`Innstillinger`}</button></nav>
    </footer>
  </div>`;
}

export function Premium() {
  const items = [
    [t`Ordpakker`, t`30 kategorier med 300 par, og egne par med interne vitser.`, 'edit', () => nav.go('ord')],
    [t`Spesialmoduser`, t`Kaos, Dobbeltagent, Muldvarpen, Narren, Livvakten, Dusørjakt og Duellen.`, 'bolt', () => nav.go('modus', { tab: 'spesial' })],
    [t`Temaer`, t`Midnatt, Nordlys og Papir.`, 'eye', () => nav.go('innstillinger')],
    [t`Statistikk`, t`Seire, roller og gjetninger for hver vennegjeng.`, 'clock', () => nav.go('historikk')],
  ];
  return html`<${Screen} title="Premium">
    <p class="lead">${t`Dette er din egen fullversjon. Alt er åpent for alle som spiller.`}</p>
    <div class="premium-list">${items.map(([navn, s, i, go]) => html`<button type="button" class="pick" onClick=${go}><${Icon} n=${i} /><b>${navn}<small>${s}</small></b><${Icon} n="chev" size="18" /></button>`)}</div>
    <h2 class="sec">${t`Dette er også med`}</h2>
    <p>${t`Lagrede vennegjenger og regelsett, serier på 3, 5 og 7 partier, hintlogg, Kveldens sitat og spill uten nett.`}</p>
  <//>`;
}

const P = (name, color, symbol) => ({ name, color, symbol });
const scenes = () => [
  [t`Alle får et ord. Nesten.`, t`De fleste får samme ord. Imposteren får et ord som ligner. Mr. White får et tomt kort.`,
    html`<div style="width:112px;transform:rotate(-7deg)"><${CardBack} tone="b" /></div><div style="width:122px;transform:rotate(5deg)"><${CardBack} /></div>`],
  [t`Si ett ord hver`, t`Hintet skal vise at du kjenner ordet, uten å røpe det. Ikke si selve ordet, første bokstav eller noe som er sagt før.`,
    html`<div class="talk"><div><${Avatar} p=${P('Olav', 0, 0)} size="38" /><span>${t`påske`}</span></div><div class="me"><${Avatar} p=${P('Henrik', 2, 4)} size="38" /><span>${t`Nederland`}</span></div><div><${Avatar} p=${P('Nora', 3, 2)} size="38" /><span>${t`bukett`}</span></div></div>`],
  [t`Stem ut den dere mistenker`, t`De sivile vinner når alle bedragerne er ute. Bedragerne vinner når de er like mange som de andre. Mr. White får gjette ordet hvis hen blir stemt ut.`,
    html`<div class="crowd" style="max-width:250px">${['Olav', 'Henrik', 'Nora', 'Sara', 'Ida', 'Jonas'].map((n, i) => html`<span class=${cx('face', i === 2 && 'gone')}><${Avatar} p=${P(n, i, i)} size="52" />${n}</span>`)}</div>`],
];
export function How({ first }) {
  const [i, go] = useState(0);
  const end = () => { set('seenHow', true); if (first) nav.swap(db.draft.players.length >= 3 ? 'oppsett' : 'spillere'); else nav.back(); };
  const SCENES = scenes(), [title, text, art] = SCENES[i], x0 = useRef(0), was = useRef(0), way = useRef('');
  if (i !== was.current) { way.current = i > was.current ? 'frem' : 'bak'; was.current = i; }
  const step = d => { const n = i + d; if (n >= 0 && n < 3) { go(n); sound('trykk'); } };
  return html`<${Screen} title=${t`Slik spiller dere`} onBack=${() => i ? go(i - 1) : nav.back()} right=${html`<button type="button" class="btn quiet" onClick=${end}>${first ? t`Hopp over` : t`Lukk`}</button>`}
    foot=${html`<div class="dots" aria-label=${t`Side ${i + 1} av 3`}>${SCENES.map((_, k) => html`<i class=${k === i ? 'on' : ''} />`)}</div><${Button} arrow onClick=${() => i < 2 ? go(i + 1) : end()}>${i < 2 ? t`Neste` : first ? t`Legg til spillere` : t`Ferdig`}<//>`}>
    <div class="stack" style="min-height:100%" onPointerDown=${e => { x0.current = e.clientX; }} onPointerUp=${e => { const d = e.clientX - x0.current; if (Math.abs(d) > 60) step(d < 0 ? 1 : -1); }}>
      <div class=${cx('how', way.current)} key=${i}><div class="scene">${art}</div><h2>${title}</h2><p class="lead">${text}</p></div></div>
  <//>`;
}
