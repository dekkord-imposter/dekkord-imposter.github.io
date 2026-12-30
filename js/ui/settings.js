import { html, cx, useState, Button, Screen, Toggle, Choice, Sheet, nav, ask, toast, sound, buzz, spread } from './lib.js';
import { CardBack, Icon, Mark } from './art.js';
import { Groups } from './setup.js';
import { chooseLang, db, patch, wipe, persistent } from '../store.js';
import { LANGS, lang, say, t } from '../core/lang.js';
import { connect } from '../net.js';
import { install } from '../install.js';

export const VERSION = '2.1';
export const THEMES = [['midnatt', 'Midnatt', 'Dyp fiolett og lavendel'], ['nordlys', 'Nordlys', 'Mørk sjøgrønn og mint'], ['papir', 'Papir', 'Varme lyse flater og svart blekk']];
export function applySettings() {
  const s = db.settings, d = document.documentElement;
  d.lang = lang(); d.dataset.theme = s.theme; d.toggleAttribute('data-big', s.big || !!globalThis.DekkordApp?.bigText?.()); d.toggleAttribute('data-calm', s.calm);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(d).getPropertyValue('--bg').trim());
}
// Første skjerm. Alt etter den er på språket som blir valgt.
export function Language() {
  const [on, setOn] = useState(null), pick = l => { if (on) return; setOn(l); sound('trykk'); buzz(12); setTimeout(() => { chooseLang(l); applySettings(); }, db.settings.calm || matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260); };
  return html`<div class="screen lang"><header class="top"><${Mark} size="50" /><b>DEKKORD</b></header>
    <main class="scroll"><h1><span lang="nb">Velg språk</span><span lang="en">Choose language</span></h1>
      <div class="langs">${[['nb', 'Norsk', 'Spill på norsk', 'a'], ['en', 'English', 'Play in English', 'b']].map(([l, n, s, tone]) => html`<button type="button" lang=${l} class=${cx('langcard', on === l && 'on', on && on !== l && 'off')} onClick=${() => pick(l)}><${CardBack} tone=${tone} /><b>${n}</b><small>${s}</small></button>`)}</div></main></div>`;
}
export function Settings() {
  const s = db.settings, put = p => patch('settings', p), [gs, setGs] = useState(false), inst = install.state();
  return html`<${Screen} title=${t`Innstillinger`}>
    <h2 class="sec" style="margin-top:4px">${lang() === 'nb' ? 'Språk / Language' : 'Language / Språk'}</h2>
    <div class="panel"><${Choice} quiet label=${lang() === 'nb' ? 'Språk / Language' : 'Language / Språk'} value=${lang()} options=${LANGS} onChange=${l => { if (l !== lang()) { chooseLang(l); applySettings(); if (db.net) connect(); } }} /></div>
    <h2 class="sec">${t`Tema`}</h2>
    <div class="themepick" role="radiogroup" aria-label=${t`Tema`}>${THEMES.map(([id, n, sub]) => html`<button type="button" class="pick" role="radio" data-theme=${id} aria-checked=${s.theme === id ? 'true' : 'false'} onClick=${e => { buzz(8); if (s.theme !== id) spread(e, () => { put({ theme: id }); applySettings(); }); }}><${CardBack} /><b>${say(n)}<small>${say(sub)}</small></b><span class="tick"><${Icon} n="check" size="15" /></span></button>`)}</div>
    <h2 class="sec">${t`Kort`}</h2>
    <div class="panel"><${Choice} label=${t`Slik åpnes kortet`} value=${s.reveal} options=${[['hold', t`Hold inne`], ['trykk', t`Trykk`]]} onChange=${v => put({ reveal: v })} />
      ${s.reveal === 'trykk' && html`<${Choice} label=${t`Skjul kortet etter`} value=${s.autoClose} options=${[4, 6, 10, 15].map(v => [v, t`${v} sek`])} onChange=${v => put({ autoClose: v })} />`}</div>
    <h2 class="sec">${t`Lyd og skjerm`}</h2>
    <div class="panel"><${Toggle} label=${t`Lyd`} on=${s.sound} onChange=${v => { put({ sound: v }); if (v) sound('avslor'); }} />
      <${Toggle} label=${t`Vibrasjon`} sub=${'vibrate' in navigator ? t`Lik for alle kort, uansett rolle.` : t`Denne enheten lar ikke nettsider vibrere.`} disabled=${!('vibrate' in navigator)} on=${s.vibrate && 'vibrate' in navigator} onChange=${v => { put({ vibrate: v }); if (v) buzz(30); }} />
      <${Toggle} label=${t`Hold skjermen våken`} sub=${'wakeLock' in navigator ? t`Mens et parti er i gang.` : t`Støttes ikke på denne enheten.`} disabled=${!('wakeLock' in navigator)} on=${s.awake && 'wakeLock' in navigator} onChange=${v => put({ awake: v })} />
      <${Toggle} label=${t`Stor tekst`} on=${s.big} onChange=${v => put({ big: v })} />
      <${Toggle} label=${t`Mindre bevegelse`} sub=${t`Slår av animasjonene.`} on=${s.calm} onChange=${v => put({ calm: v })} /></div>
    <h2 class="sec">${t`Appen`}</h2>
    ${inst !== 'skjult' && html`<${InstallCard} inst=${inst} />`}
    <div class="stack gap" style="margin-top:10px"><${Button} kind="line" onClick=${() => nav.go('regler')}>${t`Slik spiller dere`}<//><${Button} kind="line" onClick=${() => setGs(true)}>${t`Gjenger`}<//>
      <${Button} kind="quiet" icon="trash" onClick=${async () => { if (await ask({ title: t`Slette alt?`, text: t`Gjenger, egne ord, regelsett, historikk og innstillinger forsvinner fra denne enheten.`, yes: t`Slett alt`, danger: true })) { nav.root('hjem'); wipe(); toast(t`Alt er slettet.`); } }}>${t`Slett alt på denne enheten`}<//></div>
    ${!persistent && html`<div class="warn" style="margin-top:12px"><${Icon} n="warn" /><span>${t`Lagring er sperret her. Spillet virker, men gjenger og historikk forsvinner når du lukker siden.`}</span></div>`}
    <p class="note" style="text-align:center;margin-top:18px">${t`DEKKORD Premium ${VERSION}.`}${!persistent ? '' : t` Historikk, gjenger og egne ord ligger på denne enheten.`}</p>
    ${gs && html`<${Groups} onClose=${() => setGs(false)} />`}
  <//>`;
}
function InstallCard({ inst }) {
  const [open, setOpen] = useState(false), ios = inst === 'ios';
  return html`<${Button} icon="share" onClick=${async () => { if (inst === 'klar') install.ask(); else setOpen(true); }}>${t`Installer DEKKORD på mobilen`}<//>
    ${open && html`<${Sheet} small title=${t`Installer appen`} onClose=${() => setOpen(false)}><ol class="steps">${(ios ? [t`Åpne siden i Safari.`, t`Trykk på Del nederst på skjermen.`, t`Velg «Legg til på Hjem-skjerm».`] : [t`Åpne siden i Chrome.`, t`Trykk på de tre prikkene øverst.`, t`Velg «Installer app» eller «Legg til på startsiden».`]).map(t => html`<li>${t}</li>`)}</ol><p>${t`Etterpå starter spillet som en vanlig app, også uten nett.`}</p><//>`}`;
}
