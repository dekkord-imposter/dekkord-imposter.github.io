// Lager bildene som vises når noen deler lenken til nettsiden, ett per språk. Kjøres bare når forsiden endrer utseende.
import { chromium, startServer } from '../tests/nettleser/felles.mjs';
const srv = await startServer(9320), b = await chromium.launch(), CSS = '.top,.cta,.turn,.help,main,.app,footer{display:none!important}.hero{height:630px;min-height:0!important}.first{padding:0 70px!important;grid-template-columns:1.25fr .75fr!important}h1{font-size:104px!important}.pitch p{font-size:29px!important;line-height:1.4}.deck{width:310px!important}.pitch::before{content:"DEKKORD";display:block;font:700 34px/1 var(--display);color:var(--ink);margin-bottom:26px}';
for (const [lang, page, text, out] of [['nb', 'index.html', 'Imposter-spill for 3 til 20 venner, på norsk og engelsk.', 'del.jpg'], ['en', 'en/', 'An Imposter game for 3 to 20 friends around one phone.', 'en/del.jpg']]) {
  const p = await b.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' }); await p.addInitScript(l => sessionStorage.setItem('dekkord:1:lang', JSON.stringify(l)), lang);
  await p.goto(srv.url + page); await p.addStyleTag({ content: CSS }); await p.locator('.pitch p').first().evaluate((e, t) => { e.textContent = t; }, text); await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: new URL('../nettside/bilder/' + out, import.meta.url).pathname, type: 'jpeg', quality: 88 }); await p.close();
}
await b.close(); srv.stop();
