import puppeteer from 'puppeteer';

const PORT = process.env.PORT || '4173';
const BASE = `http://127.0.0.1:${PORT}`;
const errors = [];
const results = [];
const ok = (n, p, d = '') => results.push({ n, p, d });

const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox','--disable-setuid-sandbox','--enable-unsafe-swiftshader','--use-gl=swiftshader','--window-size=1440,900'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });

await page.goto(BASE + '/#/lesson/what-is-an-os/0', { waitUntil: 'domcontentloaded', timeout: 60000 });
await new Promise(r => setTimeout(r, 1400));

const count = await page.$$eval('.build__chip', els => els.length);
ok('horizontal build chips exist', count > 1, `chips=${count}`);
ok('dossier visible', await page.$('.dossier') !== null);
ok('dossier has deep sections', await page.evaluate(() => {
  const t = document.querySelector('.dossier')?.textContent || '';
  return t.includes('Connections') && t.includes('Flows') && t.includes('Shape');
}));

/* select the first entity: later labels must be hidden */
await page.$$eval('.build__chip', els => els[0].click());
await new Promise(r => setTimeout(r, 500));
const vis = await page.$$eval('.lbl', els => els.map(e => getComputedStyle(e).visibility));
ok('only first entity visible', vis.filter(v => v === 'visible').length === 1, JSON.stringify(vis));
ok('dossier shows entity 1', await page.evaluate(() => document.querySelector('.dossier__pos')?.textContent === '1/' + document.querySelectorAll('.build__chip').length));

/* play the build and confirm it advances */
await page.$$eval('.build__play', els => els[0].click());
await new Promise(r => setTimeout(r, 1400));
const countText = await page.$eval('.build__count', e => e.textContent.trim());
ok('auto build advances', !countText.startsWith('1/'), countText);

/* jump to last chip: everything visible */
await page.$$eval('.build__chip', els => els[els.length - 1].click());
await new Promise(r => setTimeout(r, 500));
const vis2 = await page.$$eval('.lbl', els => els.map(e => getComputedStyle(e).visibility));
ok('all entities visible at last step', vis2.every(v => v === 'visible'), JSON.stringify(vis2));

/* deep info changes per entity */
const firstTitle = await page.$eval('.dossier__head h3', e => e.textContent);
await page.$$eval('.build__chip', els => els[1].click());
await new Promise(r => setTimeout(r, 300));
const secondTitle = await page.$eval('.dossier__head h3', e => e.textContent);
ok('dossier follows selection', firstTitle !== secondTitle, `${firstTitle} -> ${secondTitle}`);

console.log(results.map(r => `${r.p ? 'PASS' : 'FAIL'}  ${r.n}${r.d ? '  ' + r.d : ''}`).join('\n'));
console.log(`\npassed=${results.filter(r => r.p).length}/${results.length} runtimeErrors=${errors.length}`);
errors.slice(0, 8).forEach(e => console.log('  ' + e));
await browser.close();
process.exit(results.every(r => r.p) && !errors.length ? 0 : 1);
