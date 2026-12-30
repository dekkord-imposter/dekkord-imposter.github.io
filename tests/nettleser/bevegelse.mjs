// Bevegelsene: like for alle roller, aldri i veien, og aldri en kopi av et privat kort.
import assert from 'node:assert/strict';
import { NAMES, open } from './felles.mjs';
const clean = p => assert.deepEqual(p.errors, []);
const word = { pairId: 'p:lilje~tulipan', category: 'Blomster og planter', civ: 'Lilje', alt: 'Tulipan', ok: [] };
// Alt som beveger seg akkurat nå: hva det heter, hvor lenge det varer og hvor det sitter.
const moving = p => p.evaluate(() => document.getAnimations().filter(a => a.effect.target?.closest('.mid,.foot,.cardfoot,.bars')).map(a => { const e = a.effect, t = e.getTiming(), c = e.target.closest('.badge') ? 'merke' : (e.target.getAttribute('class') ?? e.target.tagName).split(' ')[0]; return [a.animationName ?? a.transitionProperty, c, e.pseudoElement ?? '', t.duration, t.delay, t.easing].join(' '); }).sort());

export const bevegelse = {
  '40 bevegelsene røper ikke rollen': async ({ browser, url }) => {
    const names = [...NAMES, 'Nora'], p = await open(browser, url, { names, rules: { mode: 'egen', counts: { imposter: 1, mrwhite: 1, agent: 1 }, blind: false }, fix: { roles: { Henrik: 'imposter', Even: 'mrwhite', Sara: 'agent' }, word, start: 'Olav' } });
    await p.tap('Spill på én mobil'); await p.tap('Del ut kort'); const seen = [], roles = new Set();
    for (const name of names) {
      await p.locator('h1', { hasText: name }).waitFor(); await p.waitForTimeout(700); const b = await p.locator('.flip').boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      // Målt i samme øyeblikk for alle: idet kortet kommer, og idet det går.
      await p.evaluate(() => { globalThis.__kort = null; const o = new MutationObserver(() => { const f = document.querySelector('.face-up'); if (f && !globalThis.__kort) { globalThis.__kort = f.getAnimations({ subtree: true }).map(a => { const t = a.effect.getTiming(); return [a.animationName, a.effect.pseudoElement ?? '', t.duration, t.delay, t.easing].join(' '); }).sort(); o.disconnect(); } }); o.observe(document.getElementById('app'), { childList: true, subtree: true }); });
      await p.mouse.down(); const press = await moving(p); await p.locator('.face-up').waitFor(); const role = await p.locator('.face-up h2').innerText(), card = await p.evaluate(() => globalThis.__kort); roles.add(role);
      await p.mouse.up(); await p.locator('.flip .cardback').waitFor(); const close = await p.evaluate(() => document.querySelector('.flip .cardback').getAnimations().map(a => [a.animationName, a.effect.getTiming().duration].join(' ')));
      assert.ok(card.length >= 3, 'kortet skal bevege seg: ' + card); seen.push(JSON.stringify([press.filter(x => /cardback|oye|lad/.test(x)), card, close])); await p.tap('Skjul og gå videre');
    }
    assert.deepEqual([...roles].sort(), ['Dobbeltagent', 'Imposter', 'Mr. White', 'Sivil']); assert.equal(new Set(seen).size, 1, 'alle rollene skal ha helt like bevegelser:\n' + [...new Set(seen)].join('\n')); clean(p); return p;
  },
  '41 et privat kort blir aldri hengende igjen': async ({ browser, url }) => {
    const p = await open(browser, url, { fix: { roles: { Henrik: 'imposter' }, word, start: 'Olav' } }), left = () => p.evaluate(() => ({ kort: document.querySelectorAll('.face-up').length, ord: /Lilje|Tulipan/.test(document.body.innerHTML) }));
    await p.tap('Spill på én mobil'); await p.tap('Del ut kort');
    // Sjekkes i siden rett etter at fingeren slapp, før noen bevegelse rekker å gå.
    await p.evaluate(() => { globalThis.__etter = []; addEventListener('pointerup', () => setTimeout(() => __etter.push(/Lilje|Tulipan/.test(document.body.innerHTML)), 20)); });
    await p.deal(); await p.waitForTimeout(60); assert.ok(!(await p.evaluate(() => __etter)).includes(true), 'ordet skal være borte 20 ms etter at fingeren slapp'); assert.deepEqual(await left(), { kort: 0, ord: false });
    await p.btn('Meny').click(); await p.btn(/^Se kortet ditt igjen/).click(); await p.locator('.sheet').getByRole('button', { name: 'Olav' }).click(); await p.waitForTimeout(400);
    const b = await p.locator('.sheet .flip').boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.locator('.face-up').waitFor(); await p.keyboard.press('Escape');
    assert.equal(await p.locator('.ut .sheet').count(), 0, 'arket med kortet skal ikke få noen kopi'); assert.deepEqual(await left(), { kort: 0, ord: false }); await p.mouse.up(); clean(p); return p;
  },
  '42 ark og beskjeder glir ut uten å være i veien': async ({ browser, url }) => {
    const p = await open(browser, url), copies = () => p.locator('.ut').count(); await p.tap('Spill på én mobil'); await p.waitForTimeout(350);
    await p.btn('Regelsett').click(); await p.locator('.sheet').waitFor(); await p.waitForTimeout(400); await p.btn('Lukk').click(); assert.equal(await p.locator('#app .sheet').count(), 0, 'selve arket er borte med en gang');
    const [n, hidden] = await p.evaluate(() => { const u = document.querySelector('.ut'); return [document.querySelectorAll('.ut').length, u?.inert && u.getAttribute('aria-hidden') === 'true' && !u.querySelector('[role],[id]')]; }); assert.equal(n, 1); assert.ok(hidden, 'kopien er død for trykk og skjermlesere');
    await p.btn('Flere valg').click(); await p.locator('h1', { hasText: 'Flere valg' }).waitFor(); await p.waitForTimeout(350); assert.equal(await copies(), 0); assert.equal(await p.evaluate(() => document.documentElement.dataset.vei), 'frem'); await p.btn('Tilbake').click(); assert.equal(await p.evaluate(() => document.documentElement.dataset.vei), 'bak');
    // Ringen starter der fingeren traff, og et valg spretter bare når noen trykker.
    await p.waitForTimeout(400); const b = await p.btn('Flere valg').boundingBox(); await p.mouse.click(b.x + 20, b.y + 10); clean(p);
    await p.locator('h1', { hasText: 'Flere valg' }).waitFor(); await p.waitForTimeout(400); const chip = p.getByRole('radio', { name: 'Fri kveld' }), alt = p.getByRole('radio', { name: 'Serie på 3' }); await alt.click();
    assert.ok(await alt.evaluate(e => e.hasAttribute('data-klikk') && e.getAnimations().some(a => a.animationName === 'pop'))); assert.ok(!(await chip.evaluate(e => e.hasAttribute('data-klikk')))); return p;
  },
  '43 mindre bevegelse slår alt av': async ({ browser, url }) => {
    for (const [settings, media] of [[{ calm: true }, {}], [{}, { reducedMotion: 'reduce' }]]) {
      const p = await open(browser, url, { settings, media }); await p.tap('Spill på én mobil'); await p.waitForTimeout(350); await p.btn('Regelsett').click(); await p.locator('.sheet').waitFor(); await p.btn('Lukk').click(); assert.equal(await p.locator('.ut').count(), 0);
      await p.btn('Tilbake').click(); await p.tap('Innstillinger'); await p.evaluate(() => { document.startViewTransition = () => { throw new Error('temaet skal bytte rett over'); }; }); await p.waitForTimeout(350); await p.getByRole('radio', { name: /Papir/ }).click(); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), 'papir');
      const long = await p.evaluate(() => document.getAnimations().filter(a => a.effect.getTiming().duration > 1 || a.effect.getTiming().delay > 1).length); assert.equal(long, 0); clean(p); await p.context().close();
    }
  },
};
