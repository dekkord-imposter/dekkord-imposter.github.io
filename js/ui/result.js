import { html, useState, useEffect, useRef, Button, IconButton, Sheet, Screen, cx, nav, toast, durationText, genitive, joinNames, buzz, sound } from './lib.js';
import { Icon, Avatar, Burst, CardBack, Mark, Star, RoleIcon } from './art.js';
import { RoleChip } from './setup.js';
import { HintList, wordSize } from './play.js';
import { explain } from '../core/forklar.js';
import { db, set } from '../store.js';
import { modeById, ROLES } from '../core/rules.js';
import { t } from '../core/lang.js';
import { clean } from '../core/words.js';
import { champions, seriesDone, standings } from '../core/evening.js';
import { startLocal } from '../local.js';
import { drawShareCard, saveFile, shareImage } from './share.js';

const who = (r, id) => r.players.find(p => p.id === id);
export function headline(r) {
  const n = who(r, r.pids[0])?.name;
  if (r.winner === 'ingen') { const p = who(r, r.out.filter(o => o.left).at(-1)?.pid), bad = !r.joke && ROLES[p?.role]?.team === 'bedrager'; return [t`Partiet stoppet`, !p ? t`Ingen får poeng.` : bad ? t`${p.name} var ${ROLES[p.role].name} og ble tatt ut. Ingen får poeng.` : t`Dere ble for få da ${p.name} ble tatt ut. Ingen får poeng.`]; }
  if (r.winner === 'tull' && r.each) return [t`Alle var Imposter`, t`Dere hadde hvert sitt ord. Runden gir ingen poeng.`];
  if (r.winner === 'tull') return [t`Ingen hadde et ord`, t`Alle var Mr. White. Runden gir ingen poeng.`];
  if (r.winner === 'solo' && r.solo === 'narr') return [t`${n} lurte alle`, t`Narren ville bli stemt ut og vant alene.`];
  if (r.winner === 'solo') return [t`${n} tok alle på senga`, t`Mr. White gjettet riktig og vant alene.`];
  if (r.winner === 'sivile') return [t`De sivile vant`, r.players.some(p => p.role === 'livvakt') ? t`Imposteren er ute, og Livvakten klarte ikke jobben.` : r.players.filter(p => ROLES[p.role].team === 'bedrager').length === 1 ? t`Dere fant bedrageren.` : r.out.some(o => o.left && ROLES[who(r, o.pid).role].team === 'bedrager') ? t`Ingen bedragere er igjen.` : t`Alle bedragerne er stemt ut.`];
  return r.pids.length === 1 ? [t`${n} slapp unna`, t`Bare to var igjen, og den ene var bedrageren.`] : [t`Bedragerne vant`, t`Det er minst like mange bedragere som andre igjen.`];
}

export function Words({ r, still }) {
  if (!r.civ) return html`<div class="words one"><div class="rcard"><${CardBack} /><div><${Mark} size="48" color="var(--r-mrwhite)" eyes="var(--flate)" /><b>${t`Tullerunde`}</b></div></div></div>`;
  const card = (label, word, role) => { const hva = explain(word, r.sprak); return html`<div class="rcard">${!still && html`<${CardBack} />`}<div><${Mark} size="46" color=${`var(--r-${role})`} eyes="var(--flate)" /><span class="mono" style=${{ color: `var(--r-${role})` }}>${label}</span><div class="cq"><div class="word" style=${{ '--ws': wordSize(word, 1.7, 0.95) }}>${word}</div></div>${hva && html`<p class="hva">${hva}</p>`}</div></div>`; };
  return html`<div class=${cx('words', !r.alt && 'one', r.alt && Math.max(...[r.civ, r.alt].flatMap(w => w.split(/[\s-]+/)).map(w => w.length)) > 13 && 'tall')}>${card(r.alt ? t`Sivile` : t`Ordet`, r.civ, 'sivil')}${r.alt && card('Imposter', r.alt, 'imposter')}</div>`;
}

export function Result({ id, rec, actions, fresh, net }) {
  const r = db.history.find(h => h.id === (id ?? rec?.id)) ?? rec, [more, setMore] = useState(false);
  if (!r) return html`<${Screen} title=${t`Resultat`}><p>${t`Partiet er slettet.`}</p><//>`;
  const [h, why] = headline(r), good = r.guesses.find(g => g.right), series = !net && r.seriesId && db.series?.id === r.seriesId ? db.series : null;
  const done = series && seriesDone(series), bounty = r.bounty.map(b => who(r, b));
  const again = () => { const p = startLocal(); if (p) nav.root('oppsett', { start: p.empty }); };
  return html`<div class="screen play"><header class="top"><span class="mono">${t`Resultat`}</span><div class="right"><span class="mono">${r.winner === 'ingen' ? t`Runde ${r.rounds}` : series ? t`Parti ${series.games.length} av ${series.length}` : net?.series ? t`Parti ${net.series.played} av ${net.series.length}` : t`Runde ${r.rounds}`}</span><${IconButton} n="x" label=${net ? t`Forlat rommet` : t`Til forsiden`} cls="edge" onClick=${net ? net.leave : () => nav.root('hjem')} /></div></header>
    <main class="scroll"><div class=${cx('mid', fresh && 'fersk')}>
      <h1 class="big" style="position:relative">${fresh && r.winner !== 'ingen' && html`<${Burst} />`}<span>${h}</span></h1><p>${why}</p>
      ${r.each ? html`<div class="table">${r.players.map(p => html`<div class="tline" key=${p.id}><${Avatar} p=${p} size="34" /><b>${p.name}</b><span style="font-family:var(--word);font-weight:700;color:var(--r-imposter);text-align:right;overflow-wrap:anywhere">${r.each[p.id]}</span></div>`)}</div>` : html`<${Words} r=${r} still=${!fresh} />`}
      ${good && html`<div><span class="mono">${t`${genitive(who(r, good.pid).name)} svar`}</span><br /><span class="guess" style="color:var(--r-sivil)">${good.text}<${Icon} n="check" size="22" /></span></div>`}
      ${bounty.length > 0 && html`<p><b>${joinNames(bounty.map(p => p.name))}</b> ${t`fikk dusøren og vinner også.`}</p>`}
      ${r.quote && html`<${Quote} r=${r} onEdit=${() => setMore(true)} />`}
      ${series && html`<${Table} rows=${standings(series, r.players)} max=${done ? 20 : 3} />`}
      ${net?.series && html`<${Table} rows=${net.series.rows} max=${net.series.done ? 20 : 3} />`}
      <${Button} kind="text" onClick=${() => setMore(true)}>${r.joke ? t`Vis detaljer` : r.votes[0]?.pointed ? t`Vis roller` : t`Vis roller og stemmetall`}<//>
    </div></main>
    <footer class="foot">${actions ?? html`${done ? html`<${Button} arrow onClick=${() => nav.go('karing')}>${t`Se hvem som vant serien`}<//>` : html`<${Button} arrow onClick=${again}>${series ? t`Neste parti` : t`Spill igjen`}<//>`}
      <${Button} kind="quiet" onClick=${() => nav.root('oppsett')}>${t`Endre oppsett`}<//>`}</footer>
    ${more && html`<${Sheet} title=${t`Slik gikk det`} onClose=${() => setMore(false)}><${Details} r=${r} editable=${db.history.includes(r)} /><//>`}
  </div>`;
}
const Quote = ({ r, onEdit }) => html`<button type="button" class="quote" onClick=${onEdit}><span class="note">${t`Kveldens sitat`}</span><q>${r.quote.text}</q>${r.quote.why && html`<span>${r.quote.why}</span>`}</button>`;
export const Table = ({ rows, max = 20 }) => html`<div class="table">${rows.slice(0, max).map(p => html`<div class="tline" key=${p.id}><span class="mono">${p.place}</span><${Avatar} p=${p} size="34" /><b>${p.name}</b><b style="flex:none">${t`${p.points} poeng`}</b></div>`)}</div>`;

export function Details({ r, editable }) {
  const [q, setQ] = useState(null), rounds = [...new Set(r.votes.map(v => v.round))];
  const outAt = id => { const i = r.out.findIndex(o => o.pid === id); return i < 0 ? t`Var med helt til slutt` : r.out[i].left ? t`Tatt ut i runde ${r.out[i].round}` : t`Ut som nummer ${i + 1}, i runde ${r.out[i].round}`; };
  return html`<div class="facts"><div><b>${r.rounds}</b>${r.rounds === 1 ? t`runde` : t`runder`}</div><div><b>${t`${Math.max(1, Math.round(r.ms / 60000))} min`}</b>${t`spilletid`}</div><div><b>${modeById(r.mode).name}</b>${r.lightning ? t`med lynrunde` : t`modus`}</div>${r.category && html`<div><b style="font-size:1rem">${r.category}</b>${t`kategori`}</div>`}</div>
    ${!r.joke && html`<h3 class="sec">${t`Roller`}</h3><div class="table">${r.players.map(p => html`<div class="tline" key=${p.id}><${Avatar} p=${p} size="36" /><b>${p.name}<small>${outAt(p.id)}</small></b><${RoleChip} role=${p.role} /></div>`)}</div>`}
    ${r.guesses.length > 0 && html`<h3 class="sec">${t`Siste sjanse`}</h3><div class="table">${r.guesses.map(g => html`<div class="tline"><b>${who(r, g.pid).name}<small>${g.right ? t`Riktig` : t`Feil`}</small></b><span style="font-family:var(--word);font-weight:700;color:var(--head)">${g.text}</span></div>`)}</div>`}
    ${r.votes.length > 0 && html`<h3 class="sec">${t`Stemmer`}</h3>`}
    <div class="stack gap-l">${r.votes.map(v => { if (v.pointed) return html`<p>${v.ballot === 2 ? t`Runde ${v.round}, omvalg` : t`Runde ${v.round}`}: ${t`Dere pekte på ${html`<b>${joinNames(v.pointed.map(id => who(r, id).name))}</b>`}.`}</p>`; const max = Math.max(...Object.values(v.tally)); return html`<div><p class="note" style="margin-bottom:7px">${v.ballot === 2 ? t`Runde ${v.round}, omvalg` : t`Runde ${v.round}`}</p><div class="table">${Object.entries(v.tally).sort((a, b) => b[1] - a[1]).map(([id, n]) => html`<div class="tline"><b>${who(r, id).name}${v.named && html`<small>${t`Fra ${joinNames(v.named.filter(x => x.to === id).map(x => who(r, x.from).name))}`}</small>`}</b><span class="meter" aria-hidden="true"><i style=${{ width: `${n / max * 100}%` }} /></span><b style="flex:none">${n}</b></div>`)}</div></div>`; })}</div>
    ${r.votes.length > 0 && !r.votes[0].named && !r.votes[0].pointed && html`<p class="note" style="margin-top:9px">${t`Stemmene var anonyme. Bare antallet er lagret.`}</p>`}
    <h3 class="sec">${t`Kveldens sitat`}</h3>
    ${r.hints.length > 0 && html`<p style="margin-bottom:10px">${t`Trykk på hintet dere vil huske.`}</p><${HintList} hints=${r.hints} players=${r.players} onPick=${editable ? h => setQ({ text: h.text, pid: h.pid, why: '' }) : null} />`}
    ${editable && html`<div style="height:12px" /><${Button} kind="line" icon="quote" onClick=${() => setQ(r.quote ?? { text: '', pid: null, why: '' })}>${r.quote ? t`Endre sitatet` : t`Skriv et sitat`}<//>`}
    ${r.quote && html`<div style="height:10px" /><${ShareQuote} r=${r} />`}
    ${q && html`<${QuoteForm} r=${r} q=${q} onClose=${() => setQ(null)} />`}`;
}

function QuoteForm({ r, q, onClose }) {
  const [text, setText] = useState(q.text), [why, setWhy] = useState(q.why ?? ''), [pid, setPid] = useState(q.pid);
  const put = quote => { set('history', db.history.map(h => h.id === r.id ? { ...h, quote } : h)); onClose(); };
  return html`<${Sheet} title=${t`Kveldens sitat`} onClose=${onClose} foot=${html`<${Button} disabled=${!clean(text)} onClick=${() => { put({ text: clean(text).slice(0, 60), why: clean(why).slice(0, 120), pid }); toast(t`Sitatet er lagret.`); }}>${t`Lagre sitatet`}<//>${r.quote && html`<${Button} kind="quiet" onClick=${() => put(null)}>${t`Fjern sitatet`}<//>`}`}>
    <label class="lbl" for="sitat">${t`Hva ble sagt?`}</label><input id="sitat" class="field" maxlength="60" value=${text} onInput=${e => setText(e.target.value)} />
    <label class="lbl" for="hvorfor" style="margin-top:18px">${t`Kort forklaring (valgfritt)`}</label><input id="hvorfor" class="field" maxlength="120" value=${why} placeholder=${t`Jeg leste lilje som linje`} onInput=${e => setWhy(e.target.value)} />
    <h3 class="sec">${t`Hvem sa det?`}</h3><div class="chips" style="margin:0">${r.players.map(p => html`<button type="button" class=${cx('chip', pid === p.id && 'on')} aria-pressed=${pid === p.id ? 'true' : 'false'} onClick=${() => setPid(pid === p.id ? null : p.id)}>${p.name}</button>`)}</div>
  <//>`;
}

function ShareQuote({ r }) {
  const [open, setOpen] = useState(false), [name, setName] = useState(false), [url, setUrl] = useState(null), blob = useRef();
  useEffect(() => { if (!open) return; let on = true; drawShareCard({ quote: r.quote.text, why: r.quote.why, word: r.civ, name: name && r.quote.pid ? who(r, r.quote.pid).name : null }).then(b => { if (on) { blob.current = b; setUrl(u => { if (u) URL.revokeObjectURL(u); return URL.createObjectURL(b); }); } }); return () => { on = false; }; }, [open, name]);
  return html`<${Button} kind="line" icon="share" onClick=${() => setOpen(true)}>${t`Lag delekort`}<//>
    ${open && html`<${Sheet} title=${t`Delekort`} onClose=${() => setOpen(false)} foot=${html`<${Button} icon="share" disabled=${!url} onClick=${() => shareImage(blob.current)}>${t`Del eller lagre`}<//>`}>
      ${url && html`<img class="sharepic" src=${url} alt=${t`Delekort med sitatet ${r.quote.text}`} />`}
      ${r.quote.pid && html`<div class="panel"><button type="button" role="switch" aria-checked=${name ? 'true' : 'false'} class="row toggle" onClick=${() => setName(!name)}><span class="lab">${t`Vis navn på kortet`}<small>${t`Bare dere bestemmer hvor kortet deles.`}</small></span><i class="switch"><i /></i></button></div>`}
    <//>`}`;
}

export function Champion() {
  const s = db.series, g = db.groups.find(x => x.id === s?.groupId), last = db.history.find(h => h.seriesId === s?.id);
  if (!s || !last) return html`<${Screen} title=${t`Serien`}><p>${t`Serien er slettet.`}</p><//>`;
  const players = last.players, best = champions(s, players), rows = standings(s, players);
  return html`<${Screen} title=${t`Serien er ferdig`} cls="play" back=${false} right=${html`<${IconButton} n="x" label=${t`Til forsiden`} cls="edge" onClick=${() => nav.root('hjem')} />`}
    foot=${html`<${Button} arrow onClick=${() => { const p = startLocal(); if (p) nav.root('oppsett', { start: p.empty }); }}>${t`Spill en ny serie`}<//><${Button} kind="quiet" onClick=${() => nav.root('oppsett')}>${t`Endre oppsett`}<//>`}>
    <div class="mid reveal fersk"><div class="crowd" style="position:relative">${best.length > 0 && html`<${Burst} />`}${best.map(p => html`<${Avatar} p=${p} size=${best.length > 2 ? 76 : 112} key=${p.id} />`)}</div>
      <h1 class="big">${best.length > 1 ? t`Delt seier` : best.length ? t`${best[0].name} vant serien` : t`Ingen fikk poeng`}</h1>
      <p class="sub">${best.length > 1 ? t`${joinNames(best.map(p => p.name))} fikk like mange poeng.` : t`${g?.name ?? t`Dere`} spilte ${s.length} partier.`}</p>
      <${Table} rows=${rows} /></div><//>`;
}
