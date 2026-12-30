// Språkvalget, prøvekortet øverst og installasjon. Resten av siden virker uten JavaScript.
const root = document.documentElement, L = root.lang === 'en' ? 'en' : 'nb';
/* ---------- språk ---------- */
// Valget gjelder til fanen lukkes, og deles med spillet. Neste gang siden åpnes, velges språket på nytt.
const KEY = 'dekkord:1:lang', keep = l => { try { sessionStorage.setItem(KEY, JSON.stringify(l)); } catch { /* Sperret lagring: spillet spør selv. */ } }, chosen = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } };
const rest = [...document.querySelectorAll('.skip, .hero, main, .app, footer')], lock = on => rest.forEach(e => { e.inert = on; });
if (root.classList.contains('velg')) lock(true);
for (const a of document.querySelectorAll('[data-lang]')) a.addEventListener('click', e => { keep(a.dataset.lang); a.classList.add('on'); if (a.dataset.lang === L) { e.preventDefault(); lock(false); root.classList.add('valgt'); setTimeout(() => root.classList.remove('velg', 'valgt'), 700); document.querySelector('h1').focus({ preventScroll: true }); } });
for (const a of document.querySelectorAll('a[href$="spill.html"]')) a.addEventListener('click', () => keep(L)); // Spillet åpnes på samme språk som siden.
addEventListener('pageshow', e => { if (e.persisted) for (const a of document.querySelectorAll('.lcard.on')) a.classList.remove('on'); if (e.persisted && L === 'nb' && chosen() === 'en') location.replace('en/'); else if (e.persisted && chosen() === L) { lock(false); root.classList.remove('velg'); } });
const TEXT = { nb: { you: 'Du er ', none: 'Du har ikke fått noe ord.', word: 'Ditt ord ', let: 'Slipp for å skjule det', hold: 'Hold på kortet for å se det', more: 'Hold litt lenger', card: n => 'Kortet til ' + n }, en: { you: 'You are ', none: 'You didn’t get a word.', word: 'Your word ', let: 'Let go to hide it', hold: 'Hold the card to look at it', more: 'Hold a little longer', card: n => n + '’s card' } }[L];
/* ---------- trykk ---------- */
// En ring brer seg fra der fingeren traff, som i spillet.
document.addEventListener('touchstart', () => {}, { passive: true }); // Uten denne reagerer ikke iPhone på :active.
document.addEventListener('click', e => { const b = e.target.closest?.('.btn'); if (!b) return; const r = b.getBoundingClientRect(), mid = !e.detail; b.style.setProperty('--tx', (mid ? r.width / 2 : e.clientX - r.left) + 'px'); b.style.setProperty('--ty', (mid ? r.height / 2 : e.clientY - r.top) + 'px'); b.dataset.trykk = b.dataset.trykk === 'a' ? 'b' : 'a'; });
const $ = id => document.getElementById(id), card = $('kort'), deck = card.parentElement, front = $('forside');

/* ---------- prøvekortet ---------- */
const NAMES = { nb: ['Olav', 'Henrik', 'Sara', 'Ida', 'Jonas', 'Nora'], en: ['Emma', 'Liam', 'Olivia', 'Noah', 'Mia', 'Lucas'] }[L];
const PAIRS = { nb: [['Vaffel', 'Pannekake'], ['Kaffe', 'Te'], ['Hytte', 'Lavvo'], ['Troll', 'Nisse'], ['Lefse', 'Lompe']], en: [['Waffle', 'Pancake'], ['Coffee', 'Tea'], ['Cabin', 'Tent'], ['Dragon', 'Dinosaur'], ['Bagel', 'Donut']] }[L];
const ROLES = L === 'en' ? {
  sivil: ['Civilian', 'Most players have the same word as you. Find the one who’s bluffing.'],
  imposter: ['Imposter', 'The others have a similar word. Pretend you have the same one.'],
  mrwhite: ['Mr. White', 'Listen to the others and bluff your way through the round.'],
} : {
  sivil: ['Sivil', 'De fleste har samme ord som deg. Finn den som bløffer.'],
  imposter: ['Imposter', 'De andre har et ord som ligner. Lat som du har det samme.'],
  mrwhite: ['Mr. White', 'Lytt til de andre og bløff deg gjennom runden.'],
};
let turn = 0, round = [], pairs = [], pair, open = false, held = false, timer, pressedAt = 0;
const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
// Nytt ord hver gang alle har sett kortet sitt, og de som hadde en spesialrolle, blir Sivil neste gang.
const deal = () => {
  if (!pairs.length) pairs = shuffle(PAIRS.filter(p => p !== pair));
  const last = round; pair = pairs.pop();
  do round = shuffle(['sivil', 'sivil', 'sivil', 'sivil', 'imposter', 'mrwhite']); while (round.some((r, i) => r !== 'sivil' && last[i] && last[i] !== 'sivil'));
};
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const icon = id => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', '#r-' + id); s.append(u); s.setAttribute('aria-hidden', 'true'); return s; };
function show() {
  const role = round[turn % NAMES.length], [name, job] = ROLES[role], word = role === 'imposter' ? pair[1] : pair[0];
  front.className = 'front ' + role;
  front.replaceChildren(el('span', 'who', el('span', 'badge', icon(role)), el('span', '', TEXT.you, el('b', '', name))), role === 'mrwhite' ? el('span', 'word none', el('b', '', TEXT.none)) : el('span', 'word', TEXT.word, el('b', '', word)), el('span', 'job', job));
  open = true; card.classList.remove('press'); card.classList.add('open'); card.setAttribute('aria-pressed', 'true'); $('hjelp').textContent = TEXT.let; navigator.vibrate?.(12);
}
function hide() {
  clearTimeout(timer); card.classList.remove('press'); if (!open) return;
  open = false; card.classList.remove('open'); card.setAttribute('aria-pressed', 'false'); turn++; if (turn % NAMES.length === 0) deal();
  const next = NAMES[turn % NAMES.length]; const who = $('tur').querySelector('b'); who.textContent = next; if (!matchMedia('(prefers-reduced-motion: reduce)').matches) who.animate?.([{ transform: 'translateX(26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.2,.8,.3,1)' }); card.querySelector('.sr').textContent = TEXT.card(next); $('hjelp').textContent = TEXT.hold;
  setTimeout(() => { if (!open) front.replaceChildren(); }, 380);
}
const press = () => { if (open) return; clearTimeout(timer); pressedAt = performance.now(); card.classList.add('press'); timer = setTimeout(show, 220); };
deal();
// Bunken tar imot fingeren. Selve kortet er for smalt å treffe mens det snur seg.
deck.addEventListener('pointerdown', e => { if (e.button > 0 || !e.isPrimary) return; held = true; if (e.pointerType === 'mouse') deck.setPointerCapture(e.pointerId); press(); });
card.addEventListener('blur', () => { if (!held) hide(); }); // Et trykk ved siden av kortet tar fokuset, men skal ikke avbrytes.
addEventListener('blur', hide);
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) deck.addEventListener(t, () => { held = false; if (!open && t === 'pointerup' && performance.now() - pressedAt < 220) $('hjelp').textContent = TEXT.more; hide(); });
deck.addEventListener('contextmenu', e => e.preventDefault());
card.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(); } });
card.addEventListener('keyup', hide);
// Skjermlesere sender bare et klikk. Da åpnes kortet, og neste klikk lukker det.
card.addEventListener('click', e => { if (e.detail === 0 && performance.now() - pressedAt > 400) open ? hide() : show(); });

/* ---------- appen ---------- */
const os = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : null;
if (os) { const box = $('telefoner'); box.prepend(box.querySelector(`[data-os="${os}"]`)); }
let ask = null; const install = $('installer');
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; install.hidden = false; });
addEventListener('appinstalled', () => { install.hidden = true; });
install.querySelector('button').addEventListener('click', async () => { const a = ask; ask = null; install.hidden = true; await a?.prompt(); });
try { if (isSecureContext) navigator.serviceWorker?.register(new URL('../sw.js', import.meta.url)).catch(() => {}); } catch { /* Noen rammer sperrer dette. */ }
