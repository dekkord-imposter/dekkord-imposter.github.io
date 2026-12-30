// Forklaringene på ordene, og moderatorpanelet som starter spillet på nytt for alle.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { FIX, NAMES, open } from './felles.mjs';
import { startSky } from '../skyserver.js';
import { explain, explainAll } from '../../js/core/forklar.js';

const draft = rules => ({ groupId: null, name: 'Gjengen', players: [], rules });
async function inn(p, n, code) {
  await p.tap(p.T('Spill på nett')); if (!code) { await p.tap(p.T('Lag et rom')); await p.locator('#mittnavn').fill(n); await p.tap(p.T('Lag rommet')); return (await p.locator('.code').innerText()).replace(/\s/g, ''); }
  await p.tap(p.T('Bli med i et rom')); await p.locator('#romkode').fill(code); await p.locator('#mittnavn').fill(n); await p.tap(p.T('Bli med')); await p.tap(p.T('Jeg er klar')); return code;
}

export const nyversjon = {
  '47 spillerne får hver sin forklaring på ordet, og den står på resultatet og i ordlista': async ({ browser, url, snap }) => {
    const p = await open(browser, url, { fix: { ...FIX, roles: { Henrik: 'imposter', Even: 'mrwhite', Sara: 'agent' } } }); await p.tap('Spill på én mobil'); await p.tap('Del ut kort'); const seen = [];
    await p.deal(6, async i => { seen.push(await p.locator('.face-up .hva').allInnerTexts()); if (i === 0) await snap?.(p, 'forklaring'); });
    const civ = explain('Lilje', 'nb'), alt = explain('Tulipan', 'nb'); assert.ok(civ && alt); const L = explainAll('Lilje', 'nb'), T = explainAll('Tulipan', 'nb'); assert.deepEqual(seen.map(x => x.map(e => L.includes(e) ? 'L' : T.includes(e) ? 'T' : '?').join('')), ['L', 'T', '', 'LT', 'L', 'L'], 'hver spiller får bare forklaring på sitt eget ord'); assert.equal(new Set(seen.map(x => x[0]).filter(e => L.includes(e))).size, 4, 'ingen har samme forklaring');
    { const now = await p.locator('#app').innerText(); assert.ok(![...L, ...T].some(e => now.includes(e)), 'forklaringen er borte når kortet er lukket'); }
    const q = await open(browser, url, { names: ['Olav', 'Henrik', 'Sara'], fix: { ...FIX, roles: { Henrik: 'imposter' } }, rules: { mode: 'klassisk' } }); await q.tap('Spill på én mobil'); await q.tap('Del ut kort'); await q.deal(3); await q.hints(3); await q.allVote('Henrik', ['Olav', 'Henrik', 'Sara'], 'Olav'); await q.tap('Vis resultatet'); await q.tap('Fortsett'); await q.getByText('Henrik er ute').waitFor(); await q.tap('Fortsett');
    await q.locator('.rcard').first().waitFor(); assert.deepEqual(await q.locator('.rcard .hva').allInnerTexts(), [civ, alt]); await q.waitForTimeout(1300); await snap?.(q, 'forklaring-resultat'); assert.deepEqual(q.errors, []); await q.context().close();
    await p.goto(url); await p.tap('Ord'); await p.btn(/^Blomster og planter/).click(); await p.btn(/^Lilje \/ Tulipan/).click(); assert.deepEqual(await p.locator('.fakta dd').allInnerTexts(), [civ, alt]); await snap?.(p, 'forklaring-ordliste'); assert.deepEqual(p.errors, []); return p;
  },
  '48 forklaringene følger språket på ordene når mobilene i rommet har hvert sitt språk': async ({ browser, snap }) => {
    const s = await startSky({ allowFixture: true }), P = {}, fix = { roles: { Henrik: 'imposter' }, word: { pairId: 'p:island~danmark', category: 'Land', civ: 'Island', alt: 'Danmark', ok: [] }, start: 'Olav' }; let code;
    try {
      for (const n of ['Olav', 'Henrik', 'Sara']) { P[n] = await open(browser, s.url, { names: [], fix, lang: n === 'Sara' ? 'en' : 'nb', store: { seenHow: true, draft: draft({ mode: 'klassisk' }) } }); code = await inn(P[n], n, code); }
      await P.Olav.getByText('3 spillere').waitFor(); await P.Olav.tap('Del ut kort'); const get = n => P[n].hold(() => P[n].locator('.face-up .hva').innerText());
      const a = await get('Olav'), b = await get('Sara'), c = await get('Henrik'), I = explainAll('Island', 'nb'); assert.ok(I.includes(a)); assert.ok(I.includes(b), 'landet, ikke en øy'); assert.notEqual(a, b, 'to sivile får hver sin'); assert.ok(explainAll('Danmark', 'nb').includes(c)); assert.equal(await get('Olav'), a, 'den samme hver gang'); await snap?.(P.Sara, 'forklaring-nett');
      for (const n in P) assert.deepEqual(P[n].errors, [], n);
    } finally { s.stop(); await Promise.all(Object.values(P).map(p => p.context().close())); }
  },
  '49 moderatoren starter spillet på nytt: alle får ny versjon og kommer tilbake dit de var': async ({ browser, snap }) => {
    const s = await startSky({ allowFixture: true }), kode = 'ABCDE23456FGHJK78942', P = {}; let code; s.lager.styring.kode = createHash('sha256').update('mod:' + kode).digest('hex');
    const fix = { roles: { Henrik: 'imposter' }, word: FIX.word, start: 'Olav', sjekk: 700 }, ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    try {
      for (const n of ['Olav', 'Henrik', 'Sara']) { P[n] = await open(browser, s.url, { names: [], fix, store: { seenHow: true, draft: draft({ mode: 'klassisk' }) } }); code = await inn(P[n], n, code); }
      const L = P.lokal = await open(browser, s.url, { fix: { ...FIX, sjekk: 700 } }); await L.tap('Spill på én mobil'); await L.tap('Del ut kort'); await L.deal(2);
      await P.Olav.getByText('3 spillere').waitFor(); await P.Olav.tap('Del ut kort'); await P.Olav.hold(); await P.Olav.tap('Jeg har sett kortet'); await Promise.all(Object.values(P).map(p => p.evaluate(() => navigator.serviceWorker.ready)));
      for (const p of Object.values(P)) await p.waitForFunction(async () => (await caches.keys()).length === 1 && !!navigator.serviceWorker.controller);

      // En ny versjon legges ut. Ingen merker noe før moderatoren sier fra.
      s.server.endre = (f, d) => f === '/sw.js' ? String(d).replace(/VERSION = '\w+'/, "VERSION = 'nyversjon999'") : f === '/js/ui/settings.js' ? String(d).replace(/VERSION = '[\d.]+'/, "VERSION = '99.9'") : d;
      const m = await ctx.newPage(), errs = []; m.on('pageerror', e => errs.push(e.message)); await m.goto(s.url + 'moderator/'); await m.locator('#kode').fill('feil kode her 12345'); await m.getByRole('button', { name: 'Logg inn' }).click(); await m.locator('#inn .feil', { hasText: 'Koden stemmer ikke.' }).waitFor(); await snap?.(m, 'moderator-inn');
      await m.locator('#kode').fill('abcde-23456-fghjk-78942'); await m.getByRole('button', { name: 'Logg inn' }).click(); await m.locator('#rom', { hasText: '1' }).waitFor(); assert.equal(await m.locator('#spillere').innerText(), '3'); assert.match(await m.locator('#versjon').innerText(), /^\d+\.\d+$/); assert.equal(await m.locator('#sist').innerText(), 'Aldri'); await snap?.(m, 'moderator');
      await m.waitForTimeout(900); for (const p of Object.values(P)) assert.equal(await p.locator('.omstart').count(), 0);

      const b = await L.btn(/^Hold for å se/).boundingBox(); await L.mouse.move(b.x + 40, b.y + 20); await L.mouse.down(); await L.locator('.face-up').waitFor(); // Et åpent kort skal aldri bli stående, og heller ikke avbrytes.
      const loads = {}; for (const n in P) { loads[n] = 0; P[n].on('load', () => loads[n]++); } await m.getByRole('button', { name: 'Start på nytt for alle' }).click(); await m.getByText('3 spillere er i rom akkurat nå.', { exact: false }).waitFor(); await m.waitForTimeout(250); await snap?.(m, 'moderator-sikker'); await m.locator('#ja').click(); await m.getByText('Sendt i dag', { exact: false }).waitFor(); await snap?.(m, 'moderator-sendt');
      await P.Sara.locator('.omstart').waitFor(); await snap?.(P.Sara, 'ny-versjon'); await Promise.all(['Olav', 'Henrik', 'Sara'].map(n => P[n].getByText('Spillet er oppdatert.').waitFor({ timeout: 15000 }))); assert.equal(loads.lokal, 0, 'venter til kortet er lukket'); await L.mouse.up(); await L.getByText('Spillet er oppdatert.').waitFor({ timeout: 15000 });

      await P.Olav.getByText('Du er klar').waitFor(); await P.Henrik.btn('Hold for å se').waitFor(); await P.Sara.btn('Hold for å se').waitFor(); await snap?.(L, 'ny-versjon-lokalt'); await L.tap('Fortsett partiet'); await L.getByText(/3 av 6/i).waitFor(); // Midt i rommet og midt i partiet på én mobil.
      for (const n in P) { assert.equal(await P[n].evaluate(async () => (await import('./js/ui/settings.js')).VERSION ?? (await (await fetch('js/ui/settings.js')).text()).match(/VERSION = '([\d.]+)'/)[1]), '99.9', n + ' har den nye versjonen'); assert.equal(await P[n].evaluate(() => sessionStorage['dekkord:1:lang']), '"nb"'); }
      await P.Olav.waitForTimeout(2200); for (const n in loads) assert.equal(loads[n], 1, n + ' startet på nytt nøyaktig én gang');
      await P.Henrik.hold(); await P.Henrik.tap('Jeg har sett kortet'); await P.Sara.hold(); await P.Sara.tap('Jeg har sett kortet'); await P.Olav.getByText('Din tur, Olav').waitFor(); // Partiet går videre som om ingenting hadde hendt.
      await m.reload(); await m.locator('#rom', { hasText: '1' }).waitFor(); await m.getByRole('button', { name: 'Logg ut' }).click(); assert.equal(await m.evaluate(() => localStorage['dekkord:1:moderator'] ?? null), null); assert.deepEqual(errs, []);
      for (const n in P) assert.deepEqual(P[n].errors.filter(e => !/Failed to load|ERR_/.test(e)), [], n);
    } finally { s.stop(); await ctx.close(); await Promise.all(Object.values(P).map(p => p.context().close())); }
  },
  '50 den som åpner siden, får nyeste versjon med en gang, men et parti blir aldri avbrutt': async ({ browser }) => {
    const s = await startSky({ allowFixture: true }), ver = p => p.evaluate(async () => (await (await fetch('js/ui/settings.js')).text()).match(/VERSION = '([\d.]+)'/)[1]);
    const put = v => { s.server.endre = (f, d) => f === '/sw.js' ? String(d).replace(/VERSION = '\w+'/, `VERSION = 'v${v}'`) : f === '/js/ui/settings.js' ? String(d).replace(/VERSION = '[\d.]+'/, `VERSION = '${v}'`) : d; };
    let p = null; try {
      p = await open(browser, s.url, { fix: { ...FIX, sjekk: 300 } }); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => !!navigator.serviceWorker.controller); put('98.1');
      await p.goto(s.url); await p.getByText('Spillet er oppdatert.').waitFor({ timeout: 15000 }); assert.equal(await ver(p), '98.1', 'ny versjon på første besøk'); await p.btn('Spill på én mobil').waitFor();
      let loads = 0; p.on('load', () => loads++); await p.tap('Spill på én mobil'); await p.tap('Del ut kort'); await p.deal(1); put('98.2');
      await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(), ny = new Promise(f => navigator.serviceWorker.addEventListener('controllerchange', f, { once: true })); await r.update(); await ny; }); await p.waitForTimeout(1500); assert.equal(loads, 0, 'partiet blir ikke avbrutt'); await p.getByText(/2 av 6/i).waitFor();
      await p.tap('Spillmeny'); await p.tap('Avslutt partiet'); await p.getByRole('dialog', { name: 'Avslutte partiet?' }).getByRole('button', { name: 'Avslutt partiet' }).click(); await p.getByText('Spillet er oppdatert.').waitFor({ timeout: 15000 }); assert.equal(await ver(p), '98.2'); assert.equal(loads, 1, 'nøyaktig én gang'); await p.waitForTimeout(1500); assert.equal(loads, 1);
      const code = await inn(p, 'Olav'); put('98.3'); await p.evaluate(async () => { await (await navigator.serviceWorker.getRegistration()).update(); }); for (let i = 0; loads < 2 && i < 60; i++) await p.waitForTimeout(250); // I venterommet tar den også over, og spilleren er fortsatt med.
      await p.getByText('Olav (deg)').waitFor({ timeout: 15000 }); assert.equal(await p.locator('.code').innerText().then(t => t.replace(/\s/g, '')), code); assert.equal(await ver(p), '98.3'); assert.equal(loads, 2);
      assert.deepEqual(p.errors.filter(e => !/Failed to load|ERR_/.test(e)), []);
    } finally { s.stop(); await p?.context().close(); }
  },
  '51 ord kommer ikke igjen i en ny gjeng, i et nytt rom eller etter et avbrutt parti': async ({ browser }) => {
    const s = await startSky({}), P = {}, seen = []; let code;
    try {
      const store = { seenHow: true, draft: draft({ mode: 'klassisk', levels: ['ekstrem'] }) }; for (const n of ['Olav', 'Henrik', 'Sara']) P[n] = await open(browser, s.url, { names: [], fix: null, store });
      const sett = p => p.evaluate(() => JSON.parse(localStorage['dekkord:1:sett'] ?? '[]'));
      for (let room = 0; room < 2; room++) { // To rom etter hverandre, som to ulike kvelder. Partiene avbrytes, så ingen får se resultatet.
        code = null; for (const n of ['Olav', 'Henrik', 'Sara']) code = await inn(P[n], n, code); await P.Olav.getByText('3 spillere').waitFor();
        await P.Olav.tap('Del ut kort'); for (const n in P) await P[n].btn('Hold for å se').waitFor(); const now = await sett(P.Olav); assert.equal(now.length, seen.length + 1, 'ordet huskes med en gang'); seen.push(now.at(-1)); for (const n in P) assert.equal((await sett(P[n])).at(-1), seen.at(-1), n + ' husker det samme');
        for (const p of Object.values(P)) { await p.evaluate(async () => { const m = await import('./js/net.js'); await m.leave(); }); await p.goto(s.url); }
      }
      assert.equal(new Set(seen).size, 2);
      const sent = await P.Olav.evaluate(async () => { const { resting } = await import('./js/core/words.js'), { wordStatus } = await import('./js/local.js'), { db } = await import('./js/store.js'); return resting(wordStatus(db.draft.rules, 3).items, db.sett); }); assert.deepEqual([...sent].sort(), [...seen].sort(), 'verten ber serveren om å unngå dem');
      for (const n in P) assert.deepEqual(P[n].errors, [], n);
    } finally { s.stop(); await Promise.all(Object.values(P).map(p => p.context().close())); }
  },
};
