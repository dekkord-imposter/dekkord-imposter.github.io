// Ordredigering. Ligger for seg selv, slik at den som setter opp spillet også kan være med.
import { html, useState, useRef, Button, IconButton, Screen, Sheet, Tabs, cx, nav, toast, ask, buzz } from './lib.js';
import { Icon } from './art.js';
import { db, set } from '../store.js';
import { lang, t } from '../core/lang.js';
import { LEVELS, checkItem, clean, exportPacks, levelName, makeItem, norm, parseImport, MAX_WORD } from '../core/words.js';
import { catalog, inThisLang } from '../local.js';
import { explain } from '../core/forklar.js';
import { newId } from '../core/rng.js';
import { saveFile } from './share.js';

const savePack = p => set('custom', db.custom.some(x => x.id === p.id) ? db.custom.map(x => x.id === p.id ? p : x) : [...db.custom, p]);

export function WordsHome() {
  const cat = catalog(), own = cat.filter(p => !p.builtin), other = db.custom.length - own.length, [sheet, setSheet] = useState(null), [q, setQ] = useState('');
  const list = cat.filter(p => p.builtin && norm(p.name).includes(norm(q)));
  return html`<${Screen} title=${t`Ord`} foot=${html`<${Button} icon="plus" onClick=${() => setSheet('ny')}>${t`Lag egen ordpakke`}<//>`}>
    <h2 class="sec" style="margin-top:4px">${t`Egne pakker`}</h2>
    ${own.length ? html`<div class="picks">${own.map(p => html`<button type="button" class="pick" key=${p.id} onClick=${() => nav.go('pakke', { id: p.id })}><b>${p.name}<small>${p.items.length} ${p.type === 'par' ? t`par` : t`ord til Mr. White`}</small></b><${Icon} n="chev" size="18" /></button>`)}</div>` : html`<p>${t`Lag par med interne vitser, steder dere kjenner eller folk dere vet hvem er.`}</p>`}
    ${other > 0 && html`<p class="note" style="margin-top:10px">${other === 1 ? t`Én egen pakke hører til det andre språket. Du ser den når du bytter språk.` : t`${other} egne pakker hører til det andre språket. Du ser dem når du bytter språk.`}</p>`}
    <div class="pair" style="margin-top:12px"><${Button} kind="line" onClick=${() => setSheet('inn')}>${t`Importer`}<//><${Button} kind="line" disabled=${!own.length} onClick=${() => setSheet('ut')}>${t`Eksporter`}<//></div>
    <h2 class="sec">${t`Følger med`}</h2>
    <div class="warn" style="margin-bottom:12px"><${Icon} n="eye" /><span>${t`Når du åpner en pakke, ser du ordene. Vil du være med og spille, kan du la være.`}</span></div>
    <input id="ordsok" class="field" type="search" placeholder=${t`Søk i kategorier`} aria-label=${t`Søk i kategorier`} value=${q} onInput=${e => setQ(e.target.value)} /><div style="height:10px" />
    <div class="picks">${list.map(p => html`<button type="button" class="pick" key=${p.id} onClick=${() => nav.go('pakke', { id: p.id })}><b>${p.name}<small>${t`${p.items.filter(i => !i.off).length} par`}</small></b><${Icon} n="chev" size="18" /></button>`)}</div>
    ${sheet === 'ny' && html`<${NewPack} onClose=${() => setSheet(null)} />`}
    ${sheet === 'inn' && html`<${Import} onClose=${() => setSheet(null)} />`}
    ${sheet === 'ut' && html`<${Export} packs=${own} onClose=${() => setSheet(null)} />`}
  <//>`;
}

function NewPack({ onClose }) {
  const [name, setName] = useState(''), [type, setType] = useState('par'), twin = db.custom.some(p => inThisLang(p) && norm(p.name) === norm(name));
  const make = () => { const p = { id: newId('o'), name: clean(name).slice(0, 40), type, items: [], lang: lang() }; savePack(p); onClose(); nav.go('pakke', { id: p.id }); };
  return html`<${Sheet} title=${t`Ny ordpakke`} onClose=${onClose} foot=${html`<${Button} disabled=${!clean(name) || twin} onClick=${make}>${t`Lag pakken`}<//>`}>
    <label class="lbl" for="pakkenavn">${t`Navn`}</label><input id="pakkenavn" class="field" maxlength="40" placeholder=${t`Hyttekveld`} value=${name} onInput=${e => setName(e.target.value)} />
    ${twin && html`<p class="err" style="margin:8px 0 0">${t`Du har allerede en pakke med dette navnet.`}</p>`}
    <h3 class="sec">${t`Innhold`}</h3><${Tabs} label=${t`Innhold`} value=${type} onChange=${setType} options=${[[t`par`, t`Ordpar`], ['enkel', t`Enkle ord`]]} />
    <p class="note" style="margin-top:10px">${type === 'par' ? t`To ord som ligner på hverandre. Virker i alle moduser.` : t`Ett ord om gangen. Brukes når Mr. White er eneste bedrager.`}</p><//>`;
}

export function Pack({ id }) {
  const p = catalog().find(x => x.id === id), [edit, setEdit] = useState(null), [a, setA] = useState(''), [b, setB] = useState(''), [level, setLevel] = useState('normal'), [err, setErr] = useState(null), first = useRef();
  if (!p) return html`<${Screen} title=${t`Ordpakke`}><p>${t`Pakken er slettet.`}</p><//>`;
  const pair = p.type === 'par', all = catalog().filter(x => x.type === p.type).flatMap(x => x.items);
  const add = e => {
    e.preventDefault(); let [x, y] = [a, b];
    if (pair && !clean(y) && x.includes('/')) [x, y] = x.split('/');
    const why = checkItem({ a: x, b: y }, p.type, all); if (why) return setErr(why);
    savePack({ ...db.custom.find(c => c.id === p.id), items: [...p.items, makeItem({ a: x, b: y, level }, p.type)] }); setA(''); setB(''); setErr(null); first.current.focus();
  };
  const del = async () => { if (await ask({ title: t`Slette «${p.name}»?`, text: pair ? t`Pakken med ${p.items.length} par forsvinner fra denne enheten.` : t`Pakken med ${p.items.length} ord forsvinner fra denne enheten.`, yes: t`Slett pakken`, danger: true })) { nav.back(); set('custom', db.custom.filter(x => x.id !== p.id)); const r = db.draft.rules; if (r.packs !== 'alle') set('draft', { ...db.draft, rules: { ...r, packs: r.packs.filter(x => x !== p.id) } }); } };
  return html`<${Screen} title=${p.name} right=${!p.builtin && html`<${IconButton} n="trash" label=${t`Slett pakken`} cls="edge" onClick=${del} />`}>
    ${!p.builtin && html`<form class="stack gap" onSubmit=${add} style="margin-bottom:22px">
      <div class=${pair ? 'pair' : ''}><input ref=${first} id="orda" class="field" value=${a} maxlength=${MAX_WORD * 2} placeholder=${pair ? t`Badstue` : t`Skriv et ord`} aria-label=${pair ? t`Første ord` : t`Ordet`} autocomplete="off" onInput=${e => { setA(e.target.value); setErr(null); }} />${pair && html`<input id="ordb" class="field" value=${b} maxlength=${MAX_WORD} placeholder=${t`Vedfyring`} aria-label=${t`Andre ord`} autocomplete="off" onInput=${e => { setB(e.target.value); setErr(null); }} />`}</div>
      <div class="levels">${LEVELS.map(l => html`<button type="button" class=${cx('chip', level === l.id && 'on')} aria-pressed=${level === l.id ? 'true' : 'false'} onClick=${() => setLevel(l.id)}>${l.name}</button>`)}</div>
      ${err && html`<p class="err" role="alert">${err}</p>`}<button type="submit" class="btn main"><${Icon} n="plus" /><span>${pair ? t`Legg til paret` : t`Legg til ordet`}</span></button></form>`}
    <div class="picks">${p.items.map(i => html`<button type="button" class="pick" key=${i.id} onClick=${() => setEdit(i.id)}><b style=${i.off ? 'opacity:.5;text-decoration:line-through' : ''}>${i.a}${pair ? ` / ${i.b}` : ''}<small>${i.off ? t`Tatt ut av spillet` : levelName(i.level)}${(i.okA?.length || i.okB?.length) ? t`, egne godkjente svar` : ''}</small></b><${Icon} n="edit" size="18" /></button>`)}</div>
    ${!p.items.length && html`<p style="text-align:center;padding:14px 0">${pair ? t`Pakken er tom. Skriv det første paret over.` : t`Pakken er tom. Skriv det første ordet over.`}</p>`}
    ${edit && html`<${EditItem} p=${p} item=${p.items.find(i => i.id === edit)} onClose=${() => setEdit(null)} />`}
  <//>`;
}

function EditItem({ p, item, onClose }) {
  const pair = p.type === 'par', [a, setA] = useState(item.a), [b, setB] = useState(item.b ?? ''), [level, setLevel] = useState(item.level), [okA, setOkA] = useState((item.okA ?? []).join(', ')), [okB, setOkB] = useState((item.okB ?? []).join(', ')), [err, setErr] = useState(null);
  const save = () => {
    const next = makeItem({ a, b, level, okA, okB }, p.type);
    if (p.builtin) set('edits', { ...db.edits, [item.id]: { ...db.edits[item.id], level: next.level, okA: next.okA, okB: next.okB } });
    else {
      const why = checkItem({ a, b }, p.type, catalog().filter(x => x.type === p.type).flatMap(x => x.items).filter(i => i.id !== item.id)); if (why) return setErr(why);
      savePack({ ...db.custom.find(x => x.id === p.id), items: p.items.map(i => i.id === item.id ? next : i) });
    }
    onClose();
  };
  const off = () => { if (p.builtin) set('edits', { ...db.edits, [item.id]: { ...db.edits[item.id], off: !item.off } }); else { const before = db.custom; savePack({ ...db.custom.find(x => x.id === p.id), items: p.items.filter(i => i.id !== item.id) }); toast(t`Fjernet.`, { name: t`Angre`, do: () => set('custom', before) }); } onClose(); };
  const facts = [item.a, item.b].map(w => [w, explain(w)]).filter(([, e]) => e);
  return html`<${Sheet} title=${pair ? `${item.a} / ${item.b}` : item.a} onClose=${onClose} foot=${html`<${Button} onClick=${save}>${t`Lagre`}<//><${Button} kind="quiet" onClick=${off}>${p.builtin ? (item.off ? t`Ta med i spillet igjen` : t`Ta ut av spillet`) : t`Slett`}<//>`}>
    ${facts.length > 0 && html`<dl class="fakta">${facts.map(([w, e]) => html`<div><dt>${w}</dt><dd>${e}</dd></div>`)}</dl>`}
    ${!p.builtin && html`<label class="lbl" for="ea">${pair ? t`Første ord` : t`Ordet`}</label><input id="ea" class="field" maxlength=${MAX_WORD} value=${a} onInput=${e => setA(e.target.value)} />${pair && html`<label class="lbl" for="eb" style="margin-top:16px">${t`Andre ord`}</label><input id="eb" class="field" maxlength=${MAX_WORD} value=${b} onInput=${e => setB(e.target.value)} />`}${err && html`<p class="err" style="margin:8px 0 0">${err}</p>`}`}
    <h3 class="sec">${t`Nivå`}</h3><div class="levels">${LEVELS.map(l => html`<button type="button" class=${cx('chip', level === l.id && 'on')} aria-pressed=${level === l.id ? 'true' : 'false'} onClick=${() => setLevel(l.id)}>${l.name}</button>`)}</div>
    <h3 class="sec">${t`Andre godkjente svar`}</h3><p class="note" style="margin-bottom:12px">${t`Mr. White må ellers treffe ordet nøyaktig. Skriv for eksempel bøyninger, med komma mellom.`}</p>
    <label class="lbl" for="oa">${t`For ${item.a}`}</label><input id="oa" class="field" value=${okA} maxlength="300" autocomplete="off" onInput=${e => setOkA(e.target.value)} />
    ${pair && html`<label class="lbl" for="ob" style="margin-top:16px">${t`For ${item.b}`}</label><input id="ob" class="field" value=${okB} maxlength="300" autocomplete="off" onInput=${e => setOkB(e.target.value)} />`}
  <//>`;
}

function Import({ onClose }) {
  const [text, setText] = useState(''), [res, setRes] = useState(null);
  const check = t => setRes(parseImport(t, catalog()));
  const file = async e => { const f = e.target.files[0]; if (!f) return; if (f.size > 2e6) return toast(t`Filen er for stor.`); const ord = await f.text(); setText(ord.length < 20000 ? ord : ''); check(ord); };
  const use = async () => {
    const same = res.packs.filter(p => db.custom.some(c => inThisLang(c) && norm(c.name) === norm(p.name) && c.type === p.type)); let replace = false;
    if (same.length) replace = await ask({ title: t`Pakken finnes fra før`, text: t`Vil du overskrive ${same.map(p => `«${p.name}»`).join(t` og `)}? Ellers legges de nye ordene til i pakken.`, yes: t`Overskriv`, no: t`Legg til`, danger: true });
    let list = [...db.custom];
    for (const p of res.packs) { const old = list.find(c => inThisLang(c) && norm(c.name) === norm(p.name) && c.type === p.type); if (old) list = list.map(c => c === old ? { ...old, items: replace ? p.items : [...old.items, ...p.items] } : c); else list.push({ id: newId('o'), ...p, lang: lang() }); }
    set('custom', list); onClose(); toast(t`${res.count} ord og par er lagt til.`);
  };
  return html`<${Sheet} title=${t`Importer ord`} onClose=${onClose} foot=${res?.count ? html`<${Button} onClick=${use}>${t`Legg til ${res.count}`}<//>` : html`<${Button} disabled=${!clean(text)} onClick=${() => check(text)}>${t`Sjekk listen`}<//>`}>
    <p>${t`Velg en fil fra DEKKORD, eller lim inn ett par per linje, som «Hund/Katt».`}</p>
    <label class="btn line" style="cursor:pointer"><span>${t`Velg fil`}</span><input type="file" accept=".json,.txt,application/json,text/plain" onChange=${file} style="position:absolute;opacity:0;width:1px;height:1px" /></label><div style="height:12px" />
    <textarea id="importtekst" class="field" aria-label=${t`Ord å importere`} value=${text} onInput=${e => { setText(e.target.value); setRes(null); }} />
    ${res && html`<div aria-live="polite" style="margin-top:14px"><p class="lead"><b>${res.count ? t`${res.count} kan legges til` : t`Ingen linjer kan brukes`}</b>${res.packs.length ? ` i ${res.packs.map(p => p.name).join(', ')}.` : '.'}</p>
      ${res.problems.length > 0 && html`<h3 class="sec">${t`${res.problems.length} ble ikke brukt`}</h3><div class="table">${res.problems.slice(0, 60).map(x => html`<div class="tline"><b>${x.text || x.where}<small>${x.text ? x.where + '. ' : ''}${x.why}</small></b></div>`)}</div>`}</div>`}
  <//>`;
}

function Export({ packs, onClose }) {
  const [on, setOn] = useState(packs.map(p => p.id)), text = exportPacks(packs.filter(p => on.includes(p.id)));
  const copy = async () => { try { await navigator.clipboard.writeText(text); toast(t`Listen er kopiert.`); } catch { toast(t`Kunne ikke kopiere. Merk teksten og kopier selv.`); } };
  return html`<${Sheet} title=${t`Eksporter ord`} onClose=${onClose} foot=${html`<${Button} disabled=${!on.length} onClick=${() => saveFile('dekkord-ord.json', new Blob([text], { type: 'application/json' }))}>${t`Lagre som fil`}<//><${Button} kind="line" icon="copy" disabled=${!on.length} onClick=${copy}>${t`Kopier`}<//>`}>
    <div class="picks">${packs.map(p => html`<button type="button" class="pick" role="checkbox" aria-checked=${on.includes(p.id) ? 'true' : 'false'} onClick=${() => setOn(on.includes(p.id) ? on.filter(x => x !== p.id) : [...on, p.id])}><b>${p.name}<small>${p.items.length} ${p.type === 'par' ? t`par` : t`ord`}</small></b><span class="tick"><${Icon} n="check" size="15" /></span></button>`)}</div>
    <h3 class="sec">${t`Innhold`}</h3><textarea class="field" readonly aria-label=${t`Eksportert tekst`} value=${text} style="font-family:var(--mono);font-size:.8125rem" />
  <//>`;
}
