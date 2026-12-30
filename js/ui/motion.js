// Bevegelsene i spillet. Alt oppfører seg som kort på et bord: det gir etter når du trykker, og spretter tilbake.
// Ingenting her vet noe om roller, ord eller stemmer, så bevegelsene er like for alle. Stilene ligger under «bevegelse» i css/app.css.
import { useLayoutEffect, useRef } from '../vendor/preact-htm.js';

const EASE = 'cubic-bezier(.2,.8,.3,1)', SPRETT = 'cubic-bezier(.3,1.6,.5,1)', web = typeof document !== 'undefined';
export const still = () => document.documentElement.hasAttribute('data-calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
// Hvilken vei neste skjerm kommer inn: «frem» fra høyre, «bak» fra venstre.
export const turn = way => { document.documentElement.dataset.vei = way; };

/* ---------- trykk ---------- */
// En ring brer seg fra der fingeren traff. På mobil venter den litt, så den ikke vises når noen bare ruller.
let tap = null, wait;
const place = (el, x, y) => { const r = el.getBoundingClientRect(), mid = x == null; return { el, x: mid ? r.width / 2 : x - r.left, y: mid ? r.height / 2 : y - r.top, done: false }; };
function splash(p) {
  if (p.done) return; p.done = true;
  p.el.style.setProperty('--tx', `${Math.round(p.x)}px`); p.el.style.setProperty('--ty', `${Math.round(p.y)}px`);
  p.el.dataset.trykk = p.el.dataset.trykk === 'a' ? 'b' : 'a'; // To like navn etter tur starter ringen på nytt.
}
if (web) {
  const button = e => { const b = e.target.closest?.('button'); return b && !b.disabled ? b : null; };
  document.addEventListener('touchstart', () => {}, { passive: true }); // Uten denne reagerer ikke iPhone på :active.
  document.addEventListener('pointerdown', e => {
    const b = button(e); clearTimeout(wait); tap = null; if (!b || e.button > 0) return;
    const p = tap = place(b, e.clientX, e.clientY); if (e.pointerType === 'mouse') splash(p); else wait = setTimeout(splash, 70, p);
  });
  document.addEventListener('pointercancel', () => { clearTimeout(wait); tap = null; });
  document.addEventListener('click', e => {
    const b = button(e); clearTimeout(wait); if (!b) return;
    splash(tap?.el === b ? tap : place(b)); tap = null;
    // Merket sier at endringen kom av et trykk. Da kan hake, valg og knott sprette, uten at de gjør det når skjermen åpnes.
    b.dataset.klikk = ''; clearTimeout(b.klikk); b.klikk = setTimeout(() => delete b.dataset.klikk, 600);
  });
}

/* ---------- lister ---------- */
// Rader som flytter seg, glir til den nye plassen. Nye rader spretter inn.
export function useGlide(box) {
  const seen = useRef(null);
  useLayoutEffect(() => {
    if (!box.current) return;
    const same = seen.current?.box === box.current, before = seen.current, now = seen.current = new Map([...box.current.children].map(e => [e, [e.offsetLeft, e.offsetTop]]));
    now.box = box.current;
    if (!same || !Element.prototype.animate || still()) return;
    for (const [e, [x, y]] of now) {
      const old = before.get(e);
      if (!old) { e.animate([{ transform: 'scale(.86)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 340, easing: SPRETT }); continue; }
      let dx = old[0] - x, dy = old[1] - y; if (!dx && !dy) continue;
      if (e.glid?.playState === 'running') { const m = new DOMMatrix(getComputedStyle(e).transform); dx += m.e; dy += m.f; e.glid.cancel(); }
      e.glid = e.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 280, easing: EASE });
    }
  });
}
// «Velg alle» går som en bølge nedover listen.
export function wave(box) { if (!box || still()) return; box.dataset.bolge = ''; clearTimeout(box.bolge); box.bolge = setTimeout(() => delete box.dataset.bolge, 700); }

/* ---------- ut ---------- */
// Ark og beskjeder forsvinner fra spillet med en gang. En livløs kopi glir ut etterpå.
// Et ark med et privat kort får aldri noen kopi. Det skal være borte i samme øyeblikk.
export function leave(e, frame) {
  if (!e?.isConnected || document.hidden || still() || e.querySelector('.mycard,.face-up')) return;
  const c = e.cloneNode(true), from = e.querySelectorAll('input,textarea'), scroll = e.querySelector('.body')?.scrollTop;
  c.querySelectorAll('input,textarea').forEach((x, i) => { x.value = from[i].value; });
  for (const x of [c, ...c.querySelectorAll('*')]) for (const a of ['id', 'role', 'aria-live', 'data-trykk', 'data-klikk']) x.removeAttribute(a);
  let out = c; if (frame) { out = document.createElement('div'); out.className = frame; out.append(c); }
  out.classList.add('ut'); out.inert = true; out.setAttribute('aria-hidden', 'true'); document.body.append(out);
  if (scroll) c.querySelector('.body').scrollTop = scroll;
  setTimeout(() => out.remove(), 230);
}
export function useLeave(ref, frame) { useLayoutEffect(() => { const e = ref.current; return () => leave(e, frame); }, []); }

/* ---------- tema ---------- */
// Et nytt tema brer seg utover skjermen fra knappen. Eldre nettlesere bytter rett over.
export function spread(e, change) {
  if (still() || !document.startViewTransition) return change();
  const d = document.documentElement, r = e.currentTarget.getBoundingClientRect();
  d.style.setProperty('--fx', `${Math.round(e.clientX || r.left + r.width / 2)}px`); d.style.setProperty('--fy', `${Math.round(e.clientY || r.top + r.height / 2)}px`);
  d.dataset.flom = '';
  const v = document.startViewTransition(async () => { change(); await new Promise(ok => setTimeout(ok)); });
  for (const p of [v.ready, v.updateCallbackDone, v.finished]) p.catch(() => {});
  v.finished.catch(() => {}).then(() => delete d.dataset.flom);
}
