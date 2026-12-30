// Vertpanelet på nett, og «Spillere» i menyen på én mobil.
import assert from 'node:assert/strict';
import { FIX, NAMES, open } from './felles.mjs';
import { startSky } from '../skyserver.js';

const PANEL = /^Vertpanel/;
async function rom(browser, names, { w, h } = {}) {
  const s = await startSky({ allowFixture: true, away: 6000, beat: 500, grace: 2500, hostGrace: 60000, stuck: 4000 }), P = {}; let code;
  for (const n of names) {
    const p = P[n] = await open(browser, s.url, { w, h, names: [], settings: { sound: false }, store: { seenHow: true, draft: { groupId: null, name: 'Gjengen', players: [], rules: { series: 3 } } } }); await p.tap('Spill på nett');
    if (!code) { await p.tap('Lag et rom'); await p.locator('#mittnavn').fill(n); await p.tap('Lag rommet'); code = (await p.locator('.code').innerText()).replace(/\s/g, ''); }
    else { await p.tap('Bli med i et rom'); await p.locator('#romkode').fill(code); await p.locator('#mittnavn').fill(n); await p.tap('Bli med'); await p.tap('Jeg er klar'); }
    p.panel = async pid => { await p.btn(PANEL).click(); await p.locator('.hjorne .folk').waitFor(); if (pid) await p.btn('Valg for ' + pid, { exact: true }).click(); };
    p.lukk = async () => { await p.btn('Lukk').click(); await p.locator('.sheet').first().waitFor({ state: 'detached' }); };
  }
  return { P, stop: () => s.stop() };
}
const inside = async p => { await p.waitForTimeout(400); const b = await p.locator('.hjorne > .sheet').boundingBox(), v = p.viewportSize(); assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.width <= v.width && b.y + b.height <= v.height, 'panelet er innenfor skjermen: ' + JSON.stringify(b)); };

export const vert = {
  '44 vertpanelet: hopp over, nytt navn, ta ut, ny vert og «jeg er tilbake»': async ({ browser, snap }) => {
    const names = ['Olav', 'Henrik', 'Even', 'Sara', 'Ida', 'Jonas'], { P, stop } = await rom(browser, names), { Olav, Henrik, Even, Sara, Ida, Jonas } = P;
    try {
      await Olav.getByText('6 spillere').waitFor(); assert.equal(await Sara.btn(PANEL).count(), 0, 'bare verten har panelet'); await Olav.panel(); await inside(Olav); await Olav.lukk(); await Olav.tap('Del ut kort');
      await Promise.all(['Olav', 'Henrik', 'Even', 'Ida', 'Jonas'].map(async n => { await P[n].hold(); await P[n].tap('Jeg har sett kortet'); }));
      await Olav.btn('Vertpanel, 1 svarer ikke').waitFor(); await Olav.getByText('Sara svarer ikke.').waitFor(); await Olav.tap('Åpne vertpanelet'); await inside(Olav); await snap?.(Olav, 'vert-afk');
      await Olav.btn('Hopp over Sara').click(); await Olav.locator('.hjorne').getByText('Alle venter på deg').waitFor(); // Hintrunden er i gang, og verten har turen.
      await Sara.getByText('Olav gir hint').waitFor(); await Sara.btn('Se kortet ditt').click(); await Sara.hold(async () => assert.match(await Sara.locator('.face-up').innerText(), /Lilje/)); await Sara.lukk(); // Kortet ventet på Sara.

      await Olav.btn('Valg for Ida').click(); await Olav.locator('#nyttnavn').fill('sara'); await Olav.btn('Lagre').click(); await Olav.getByText('sara er med fra før').waitFor(); await Olav.locator('#nyttnavn').fill('Ida K'); await Olav.btn('Lagre').click();
      await Ida.getByText('Verten endret navnet ditt til Ida K.').waitFor(); await Olav.locator('.hjorne .tline b').getByText('Ida K').waitFor(); await snap?.(Olav, 'vert-valg');

      await Olav.btn(/^Ta ut av partiet/).click(); await Olav.btn('Ta ut', { exact: true }).click(); await Ida.getByText('Du tar en pause').waitFor(); await Sara.getByText('Ida K er tatt ut av partiet.').waitFor(); await snap?.(Ida, 'vert-pause');
      await Olav.locator('.hjorne').getByText('Tar pause').waitFor(); for (const n of ['Olav', 'Sara', 'Jonas']) assert.ok(!(await P[n].content()).match(/Lilje|Tulipan/), `${n} har et hemmelig ord i siden`);
      await Olav.btn('Alle spillerne').count().then(n => n && Olav.btn('Alle spillerne').click()); await Olav.btn('Valg for Henrik').click(); await Olav.btn('Gjør til vert').click(); await Olav.btn('Gi vertrollen').click();
      await Henrik.getByText('Du er vert nå.').waitFor(); await Olav.locator('.sheet').first().waitFor({ state: 'detached' }); assert.equal(await Olav.btn(PANEL).count(), 0); await Henrik.btn(PANEL).waitFor();

      await Olav.btn('Spillmeny').click(); await Olav.btn('Forlat rommet').click(); await Olav.locator('.sheet').getByRole('button', { name: 'Forlat rommet' }).last().click(); await Henrik.getByText('Olav er borte').waitFor(); await snap?.(Henrik, 'vert-borte'); await Henrik.btn('Fortsett uten Olav').click();
      await Henrik.getByText('Partiet stoppet').waitFor(); await Sara.getByText('Dere ble for få da Olav ble tatt ut').waitFor(); assert.equal(await Henrik.evaluate(() => JSON.parse(localStorage.getItem('dekkord:1:history') ?? '[]').length), 0, 'teller ikke i historikken'); await snap?.(Sara, 'vert-stoppet');

      await Ida.tap('Jeg er tilbake'); await Ida.getByText('Partiet stoppet').waitFor(); await Henrik.tap('Neste parti'); await Promise.all(['Henrik', 'Even', 'Sara', 'Ida', 'Jonas'].map(n => P[n].btn('Hold for å se').waitFor())); await Henrik.getByText('5 spillere').waitFor();
      await Henrik.panel('Jonas'); await Henrik.btn('Fjern fra rommet').click(); await Henrik.btn('Fjern', { exact: true }).click(); await Jonas.getByText('Du er ikke med i rommet lenger.').waitFor();
      for (const n of names) assert.deepEqual(P[n].errors.filter(e => !/Failed to load|ERR_/.test(e)), [], n);
    } finally { stop(); await Promise.all(names.map(n => P[n].context().close())); }
  },
  '45 den som er tatt ut, får ikke kort før hen er tilbake, også på en liten mobil': async ({ browser, snap }) => {
    const names = ['Olav', 'Henrik', 'Even', 'Sara', 'Ida', 'Jonas'], { P, stop } = await rom(browser, names, { w: 320, h: 568 }), { Olav, Sara, Ida } = P;
    try {
      await Olav.getByText('6 spillere').waitFor(); await Olav.tap('Del ut kort'); await Olav.btn('Hold for å se').waitFor(); await Olav.panel('Ida'); await inside(Olav); await snap?.(Olav, 'vert-liten'); await Olav.btn(/^Ta ut av partiet/).click(); await Olav.btn('Ta ut', { exact: true }).click(); await Ida.getByText('Du tar en pause').waitFor(); await Olav.lukk();
      await Olav.btn('Spillmeny').click(); await Olav.btn('Avbryt og del ut på nytt').click(); await Olav.btn('Del ut nye kort').click(); await Sara.getByText('5 spillere').waitFor(); await Ida.getByText('Du tar en pause og får ikke kort.').waitFor(); await Ida.tap('Jeg er tilbake'); await Ida.getByText('Du er med fra det neste').waitFor();
      await Olav.btn('Spillmeny').click(); await Olav.btn('Avbryt og del ut på nytt').click(); await Olav.btn('Del ut nye kort').click(); await Ida.btn('Hold for å se').waitFor(); await Olav.getByText('6 spillere').waitFor();
      assert.ok(await Olav.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); for (const n of names) assert.deepEqual(P[n].errors.filter(e => !/Failed to load|ERR_/.test(e)), [], n);
    } finally { stop(); await Promise.all(names.map(n => P[n].context().close())); }
  },
  '46 én mobil: endre navn og ta ut en spiller fra menyen': async ({ browser, url, snap }) => {
    const p = await open(browser, url, { names: NAMES, fix: FIX }), people = async n => { await p.waitForFunction(() => !('laas' in document.documentElement.dataset)); await p.btn('Spillmeny').click(); await p.btn(/^Spillere/).click(); await p.locator('.sheet .picks').getByRole('button', { name: n }).click(); };
    await p.tap('Spill på én mobil'); await p.tap('Del ut kort'); await people('Olav'); await p.locator('#nyttnavn').fill('henrik'); await p.btn('Lagre').click(); await p.getByText('henrik er med fra før').waitFor(); await p.locator('#nyttnavn').fill('Ola'); await p.btn('Lagre').click(); await p.getByText('Navnet er endret til Ola.').waitFor(); await snap?.(p, 'lokalt-navn'); await p.btn('Lukk').click();
    await p.locator('h1', { hasText: /^Ola$/ }).waitFor(); await p.hold(); await p.tap('Skjul og gå videre'); await people('Sara'); await p.btn('Ta ut av partiet').click(); await p.btn('Ta ut', { exact: true }).click(); await p.getByText('Sara er tatt ut av partiet.').waitFor(); await p.getByText('2 av 5').waitFor(); await p.deal(4); await p.tap('Start runden');
    await people('Jonas'); await p.btn('Ta ut av partiet').click(); await p.btn('Ta ut', { exact: true }).click(); await p.getByText('Partiet stoppet').waitFor(); await p.getByText('Dere ble for få da Jonas ble tatt ut').waitFor(); await p.tap('Vis roller og stemmetall'); assert.equal(await p.locator('.sheet').getByText('Tatt ut i runde 1').count(), 2); await snap?.(p, 'lokalt-stoppet'); await p.btn('Lukk').click();
    await p.waitForTimeout(350); await p.tap('Endre oppsett'); await p.getByText('6 spillere').first().waitFor(); assert.ok((await p.locator('#app').innerText()).includes('Ola\n') && !(await p.locator('#app').innerText()).includes('Olav'), 'navnet følger med til neste parti'); assert.deepEqual(p.errors, []); return p;
  },
};
