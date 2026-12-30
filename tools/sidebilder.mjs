// Lager skjermbildene på nettsiden, på begge språk. Kjøres bare når skjermene endrer utseende: node tools/sidebilder.mjs [nb|en]
import { writeFileSync, mkdirSync } from 'node:fs';
import { chromium, open, startServer } from '../tests/nettleser/felles.mjs';
import { startSky } from '../tests/skyserver.js';
const WHO = { nb: ['Olav', 'Henrik', 'Sara', 'Ida', 'Jonas', 'Nora'], en: ['Emma', 'Liam', 'Olivia', 'Noah', 'Mia', 'Lucas'] }, WORD = { nb: ['Vaffel', 'Pannekake'], en: ['Waffle', 'Pancake'] };
const srv = await startServer(9330, { DEKKORD_TEST: '1' }), sky = await startSky({ allowFixture: true }), b = await chromium.launch(), paint = await b.newPage();
async function make(lang) {
  const names = WHO[lang], [A, B, C, D, E] = names, [civ, alt] = WORD[lang], out = new URL(`../nettside/bilder/${lang === 'nb' ? '' : lang + '/'}`, import.meta.url).pathname; mkdirSync(out, { recursive: true });
  const fix = { roles: { [B]: 'imposter', [C]: 'mrwhite' }, word: { pairId: 'p:x', category: 'x', civ, alt, ok: [] }, start: A };
  const shot = async (p, n) => { await p.waitForTimeout(600); const png = (await p.screenshot()).toString('base64'); writeFileSync(out + n + '.webp', Buffer.from(await paint.evaluate(async png => { const i = new Image(); i.src = 'data:image/png;base64,' + png; await i.decode(); const c = document.createElement('canvas'); c.width = 640; c.height = 1313; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, 640, 1313); return c.toDataURL('image/webp', 0.86).split(',')[1]; }, png), 'base64')); };
  const p = await open(b, srv.url, { lang, names, scale: 2, h: 800, settings: { sound: false }, fix }), T = p.T;
  await p.tap(T('Spill på én mobil')); await p.tap(T('Del ut kort')); await shot(p, 'gi'); await p.deal(6, async i => { if (i === 1) await shot(p, 'kort'); });
  await p.tap(T('Start runden')); await shot(p, 'hint'); for (let i = 0; i < 6; i++) await p.tap(T(i < 5 ? 'Neste spiller' : 'Start diskusjon'));
  await p.tap(T('Gå til avstemning')); await p.tap(T('Jeg er {0}', A)); await p.getByRole('radio', { name: B, exact: true }).click(); await shot(p, 'stemme'); await p.tap(T('Bekreft stemme'));
  await p.votes(names.slice(1).map(n => [n, n === B ? C : B]), { start: false }); await p.tap(T('Vis resultatet')); await p.waitForTimeout(400); await p.tap(T('Fortsett')); await shot(p, 'ut'); await p.context().close();
  const five = names.slice(0, 5), P = {}; for (const n of five) P[n] = await open(b, sky.url, { lang, h: 800, scale: 2, names: [], fix, settings: { sound: false }, store: { seenHow: true, draft: { groupId: null, name: T('Gjengen'), players: [], rules: { hintTime: 30 } } } });
  const h = P[A]; await h.tap(T('Spill på nett')); await h.tap(T('Lag et rom')); await h.locator('#mittnavn').fill(A); await h.tap(T('Lag rommet')); const code = (await h.locator('.code').innerText()).replace(/\s/g, '');
  for (const n of five.slice(1)) { const q = P[n]; await q.tap(T('Spill på nett')); await q.tap(T('Bli med i et rom')); await q.locator('#romkode').fill(code); await q.locator('#mittnavn').fill(n); await q.tap(T('Bli med')); await q.tap(T('Jeg er klar')); }
  await h.getByText(`5 ${T('spillere')}`).waitFor(); await h.waitForTimeout(500); await shot(h, 'rom'); await h.tap(T('Del ut kort')); for (const n of five) { await P[n].hold(); await P[n].tap(T('Jeg har sett kortet')); }
  await h.tap(T('Neste spiller')); await P[B].getByText(T('Din tur, {0}', B)).waitFor(); await shot(P[B], 'tur'); for (const n of [B, C, D]) await P[n].tap(T('Neste spiller')); await P[E].tap(T('Ferdig'));
  await h.tap(T('Gå til avstemning')); await P[D].getByRole('radio', { name: B, exact: true }).click(); await shot(P[D], 'valg'); for (const n of five) await P[n].context().close(); console.log('ferdig:', lang);
}
try { await Promise.all((process.argv[2] ? [process.argv[2]] : ['nb', 'en']).map(make)); } finally { await b.close(); srv.stop(); sky.stop(); }
