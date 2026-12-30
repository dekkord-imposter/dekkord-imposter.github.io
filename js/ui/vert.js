// Vertpanelet på nett, og listen over spillerne på én mobil. For når noen er borte, eller når et navn er feil.
import { html, useState, useEffect, useRef, plain, Button, IconButton, Sheet, cx, toast, ask, joinNames, useNow, buzz } from './lib.js';
import { Icon, Avatar } from './art.js';
import { NAME_MAX } from '../store.js';
import { t } from '../core/lang.js';
import { clean } from '../core/words.js';
import { net, send } from '../net.js';
import { play, renameLocal } from '../local.js';

const say = async p => { const r = await p; if (r?.error && !['gammel', 'fase', 'ute'].includes(r.error)) toast(r.message); return !r?.error; };
const took = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return s < 60 ? t`${s} sek` : t`${Math.floor(s / 60)} min`; };

// Klokken går ut, eller det har vært stille lenge. Da er spilleren trolig AFK. Den som har mistet nettet, regnes som borte med en gang.
export function slow(v, now) {
  const s = v.game; if (!s?.waiting || v.status !== 'spill') return [];
  const on = id => v.members.find(m => m.id === id)?.on, late = s.timer ? !s.timer.paused && s.timer.left - (now - net.at) <= 0 : s.stuckIn - (now - net.at) <= 0;
  return s.waiting.filter(id => id !== v.me.id && (late || !on(id)));
}

export function HostButton({ v, open, onClick }) {
  const now = useNow(v.status === 'spill', 1000), late = slow(v, now), key = late.join(), told = useRef('');
  useEffect(() => { // Første gang noen ikke svarer, får verten vite hvor hjelpen er.
    const quiet = v.members.filter(m => m.on && late.includes(m.id)); if (!quiet.length || open || told.current === v.game.key) return; told.current = v.game.key;
    toast(t`${joinNames(quiet.map(m => m.name))} svarer ikke.`, { name: t`Åpne vertpanelet`, do: onClick }); buzz([15, 40, 15]);
  }, [key]);
  return html`<button type="button" class=${cx('iconbtn', 'vert', late.length > 0 && 'varsel')} aria-label=${late.length ? t`Vertpanel, ${late.length} svarer ikke` : t`Vertpanel`} title=${t`Vertpanel`} aria-haspopup="dialog" aria-expanded=${open ? 'true' : 'false'} onClick=${onClick}><${Icon} n="crown" />${late.length > 0 && html`<i key=${late.length}>${late.length}</i>`}</button>`;
}

function NameForm({ p, onSave }) {
  const [name, setName] = useState(p.name), [busy, setBusy] = useState(false), v = clean(name), same = v === p.name;
  const save = async e => { e?.preventDefault(); if (busy || !v || same) return; setBusy(true); const ok = await onSave(v); setBusy(false); if (ok) { document.activeElement?.blur?.(); toast(t`Navnet er endret til ${v}.`); } };
  return html`<form onSubmit=${save}><label class="lbl" for="nyttnavn">${t`Navn`}</label><div class="addline"><input id="nyttnavn" class="field" value=${name} maxlength=${NAME_MAX} autocomplete="off" autocapitalize="words" ref=${plain} spellcheck=${false} onInput=${e => setName(e.target.value)} /><${Button} disabled=${busy || !v || same} onClick=${save}>${t`Lagre`}<//></div></form>`;
}
const Back = ({ onClick }) => html`<button type="button" class="tilbake" onClick=${onClick}><${Icon} n="back" size="18" />${t`Alle spillerne`}</button>`;
const takeOut = (p, more) => ask({ title: t`Ta ut ${p.name}?`, text: more, yes: t`Ta ut`, danger: true });

export function HostPanel({ v, onClose }) {
  const s = v.status === 'spill' ? v.game : null, me = v.me.id, [pid, setPid] = useState(null), [busy, setBusy] = useState(false), now = useNow(!!s, 1000), late = slow(v, now), waited = s ? s.waited + (now - net.at) : 0;
  const all = [...v.members, ...(s ? s.players.filter(p => s.active.includes(p.id) && !v.members.some(m => m.id === p.id)).map(p => ({ ...p, left: 0, gone: true })) : [])], wait = p => !!s?.waiting?.includes(p.id), rank = p => p.id === me ? 3 : late.includes(p.id) ? 0 : wait(p) ? 1 : 2;
  const list = [...all].sort((a, b) => rank(a) - rank(b)), p = all.find(x => x.id === pid);
  useEffect(() => { if (pid && !p) setPid(null); if (!v.me.host) onClose(); }, [!p, v.me.host]);
  const run = async (type, extra) => { if (busy) return false; setBusy(true); const ok = await say(send(type, extra)); setBusy(false); return ok; };
  const skip = async p => { const key = s.key; if (!late.includes(p.id) && !await ask({ title: t`Hoppe over ${p.name}?`, text: s.phase === 'avstemning' ? t`${p.name} får ikke stemt denne gangen.` : t`Dere har bare ventet i ${took(waited)}.`, yes: t`Hopp over` })) return; if (await run('hopp', { pid: p.id, key })) buzz(12); };
  const state = p => p.gone ? t`Har forlatt rommet` : !p.on ? t`Frakoblet` : p.rest ? t`Tar pause` : wait(p) && p.id === me ? t`Alle venter på deg` : wait(p) ? t`Vi har ventet i ${took(waited)}` : s && !s.players.some(x => x.id === p.id) ? t`Blir med fra neste parti` : s && !s.active.includes(p.id) ? t`Ute` : p.id === v.host ? t`Vert` : s ? t`Er med` : p.ready ? t`Klar` : t`Ikke klar ennå`;
  const line = p => html`<small class=${cx(late.includes(p.id) && 'sen')}>${state(p)}</small>`, clock = s?.timer, left = clock ? clock.paused ? clock.left : clock.left - (now - net.at) : 0;
  const act = (a, key = s.key) => say(send('spill', { act: a, key }));
  return html`<${Sheet} hjorne=".iconbtn.vert" title=${t`Vertpanel`} onClose=${onClose}>${p ? html`<div class="hvem" key=${p.id}><${Back} onClick=${() => setPid(null)} />
      <div class="tline"><${Avatar} p=${p} size="44" /><b>${p.name}${p.id === me ? t` (deg)` : ''}${line(p)}</b></div>
      <${NameForm} key=${p.name} p=${p} onSave=${name => run('navn', { pid: p.id, name })} />
      ${p.id !== me && html`<div class="stack gap">
        ${wait(p) && html`<${Button} icon="skip" disabled=${busy} onClick=${() => skip(p)}>${t`Hopp over`}<//>`}
        ${s?.active.includes(p.id) && html`<${Button} kind="line" icon="out" disabled=${busy} onClick=${async () => { if (await takeOut(p, t`Partiet går videre uten ${p.name}, men stopper hvis dere blir for få. Rollen blir ikke vist før partiet er over.`) && await run('taut', { pid: p.id })) setPid(null); }}><span class="two">${t`Ta ut av partiet`}<small>${t`Blir i rommet, men får ikke kort`}</small></span><//>`}
        ${p.on && html`<${Button} kind="line" icon="crown" disabled=${busy} onClick=${async () => { if (await ask({ title: t`Gjøre ${p.name} til vert?`, text: t`Da er det ${p.name} som styrer rommet.`, yes: t`Gi vertrollen` }) && await run('vert', { pid: p.id })) { toast(t`${p.name} er vert nå.`); onClose(); } }}>${t`Gjør til vert`}<//>`}
        ${!p.gone && html`<${Button} kind="quiet" disabled=${busy} onClick=${async () => { if (await ask({ title: t`Fjerne ${p.name}?`, text: s?.active.includes(p.id) ? t`Partiet går videre uten ${p.name}, som også må ut av rommet.` : null, yes: t`Fjern`, danger: true }) && await run('fjern', { pid: p.id })) setPid(null); }}>${t`Fjern fra rommet`}<//>`}</div>`}</div>`
    : html`<div class="folk">${list.map(p => html`<div class="tline" key=${p.id}><button type="button" class="hen" aria-label=${t`Valg for ${p.name}`} onClick=${() => { setPid(p.id); buzz(8); }}><${Avatar} p=${p} size="38" /><b>${p.name}${p.id === me ? t` (deg)` : ''}${line(p)}</b></button>${wait(p) && p.id !== me ? html`<button type="button" class=${cx('hopp', late.includes(p.id) && 'na')} disabled=${busy} aria-label=${t`Hopp over ${p.name}`} onClick=${() => skip(p)}>${t`Hopp over`}</button>` : html`<${Icon} n="chev" size="18" />`}</div>`)}</div>
      ${clock && left > 0 && html`<div class=${s.phase === 'diskusjon' ? 'pair' : ''} style="margin-top:10px"><${Button} kind="line" icon=${clock.paused ? 'play' : 'pause'} onClick=${() => act(clock.paused ? 'resume' : 'pause')}>${clock.paused ? t`Start klokken` : t`Stopp klokken`}<//>${s.phase === 'diskusjon' && html`<${Button} kind="line" onClick=${() => act('more')}>${t`+30 sek`}<//>`}</div>`}`}<//>`;
}

// På én mobil er det den som holder mobilen, som styrer.
export function LocalPeople({ s, onClose }) {
  const [pid, setPid] = useState(null), p = s.players.find(x => x.id === pid), on = p && s.active.includes(pid);
  return html`<${Sheet} title=${p ? p.name : t`Spillere`} onClose=${onClose}>${p ? html`<div class="hvem" key=${pid}><${Back} onClick=${() => setPid(null)} /><${NameForm} key=${p.name} p=${p} onSave=${name => renameLocal(pid, name)} />
      ${on && html`<div class="stack gap"><${Button} kind="line" icon="out" onClick=${async () => { if (await takeOut(p, t`Partiet går videre uten ${p.name}, som er med igjen fra neste parti.`)) { onClose(); if (play('remove', { pid })) toast(t`${p.name} er tatt ut av partiet.`); } }}>${t`Ta ut av partiet`}<//></div>`}</div>`
    : html`<div class="picks">${s.players.map(p => html`<button type="button" class="pick" key=${p.id} onClick=${() => { setPid(p.id); buzz(8); }}><${Avatar} p=${p} size="38" /><b style="text-align:left">${p.name}${!s.active.includes(p.id) && html`<small class="note" style="display:block;font-weight:400">${t`Ute`}</small>`}</b><${Icon} n="chev" size="18" /></button>`)}</div>`}<//>`;
}
