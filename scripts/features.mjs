import puppeteer from 'puppeteer';

const PORT = process.env.PORT || '4173';
const BASE = `http://127.0.0.1:${PORT}`;
const errors = [];
const results = [];
const ok = (name, pass, detail = '') => results.push({ name, pass, detail });

const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox','--disable-setuid-sandbox','--enable-unsafe-swiftshader','--use-gl=swiftshader','--window-size=1440,900'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
page.on('dialog', d => d.accept());

const go = async (hash) => {
  await page.goto(BASE + '/#' + hash, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await new Promise(r => setTimeout(r, 900));
};

/* fresh state */
await go('/lesson/what-is-an-os/0');
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 900));

/* 1. lazy 3D stage still renders */
ok('lazy stage canvas', await page.$('.stage canvas') !== null);
ok('lazy stage labels', (await page.$$('.lbl')).length >= 2);

/* 2. per-step progress + resume */
const seen = await page.evaluate(() => JSON.parse(localStorage.getItem('kc:seen') || '[]'));
ok('step recorded as seen', seen.includes('what-is-an-os:0'), JSON.stringify(seen));
await go('/lesson/what-is-an-os/1');
await page.reload({ waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 900));
ok('resume button after reload', await page.$('.sidebar__resume') !== null);
ok('timeline ticks visited step', (await page.$$('.tl-step__done')).length >= 1);

/* 3. reset progress */
await page.click('.linkbtn');
await new Promise(r => setTimeout(r, 400));
const afterReset = await page.evaluate(() => ({
  done: localStorage.getItem('kc:done'),
  seen: localStorage.getItem('kc:seen'),
  resume: !!document.querySelector('.sidebar__resume'),
}));
ok('reset clears progress', afterReset.resume === false, JSON.stringify(afterReset));

/* 4. search: highlight, focus trap, escape + focus restore */
await page.focus('.searchbtn');
await page.keyboard.down('Control'); await page.keyboard.press('KeyK'); await page.keyboard.up('Control');
await new Promise(r => setTimeout(r, 300));
await page.type('.sx__bar input', 'page');
await new Promise(r => setTimeout(r, 300));
ok('search opens', await page.$('.sx__dialog') !== null);
ok('search highlights matches', (await page.$$('.sx__mark')).length > 0);
for (let i = 0; i < 12; i++) await page.keyboard.press('Tab');
ok('focus stays in dialog', await page.evaluate(() => !!document.activeElement?.closest('.sx__dialog')));
await page.keyboard.press('Escape');
await new Promise(r => setTimeout(r, 300));
ok('escape closes search', await page.$('.sx__dialog') === null);
ok('focus restored to trigger', await page.evaluate(() => document.activeElement?.classList.contains('searchbtn')));

/* 5. reduced motion starts paused */
const rm = await browser.newPage();
await rm.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await rm.goto(BASE + '/#/lesson/what-is-an-os/0', { waitUntil: 'domcontentloaded', timeout: 60000 });
await new Promise(r => setTimeout(r, 1200));
const rmState = await rm.evaluate(() => ({
  canvas: !!document.querySelector('.stage canvas'),
  paused: document.querySelector('.stage__tools button[title^="Pause"]')?.getAttribute('aria-pressed'),
}));
ok('reduced-motion canvas', rmState.canvas);
ok('reduced-motion starts paused', rmState.paused === 'true', JSON.stringify(rmState));
await rm.close();

/* 6. mobile sidebar scrim + escape */
await page.setViewport({ width: 820, height: 900 });
await go('/lesson/what-is-an-os/0');
await page.click('.menu-btn');
await new Promise(r => setTimeout(r, 300));
ok('mobile sidebar opens', await page.evaluate(() => document.querySelector('.sidebar')?.dataset.open === 'true'));
ok('mobile scrim visible', await page.evaluate(() => getComputedStyle(document.querySelector('.sidebar__scrim')).display !== 'none'));
await page.keyboard.press('Escape');
await new Promise(r => setTimeout(r, 300));
ok('escape closes mobile sidebar', await page.evaluate(() => document.querySelector('.sidebar')?.dataset.open === 'false'));

/* 7. social meta */
ok('og:title present', await page.$('meta[property="og:title"]') !== null);
ok('color-scheme present', await page.$('meta[name="color-scheme"]') !== null);

console.log(results.map(r => `${r.pass ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? '  ' + r.detail : ''}`).join('\n'));
console.log(`\npassed=${results.filter(r => r.pass).length}/${results.length} runtimeErrors=${errors.length}`);
errors.slice(0, 8).forEach(e => console.log('  ' + e));
await browser.close();
process.exit(results.every(r => r.pass) && !errors.length ? 0 : 1);
