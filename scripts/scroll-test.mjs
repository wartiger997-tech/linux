import puppeteer from 'puppeteer';
const PORT = process.env.PORT || '4173';
const BASE = `http://127.0.0.1:${PORT}`;
const errors = [];
const out = [];
const ok = (n, p, d = '') => out.push({ n, p, d });
const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox','--disable-setuid-sandbox','--enable-unsafe-swiftshader','--use-gl=swiftshader','--window-size=1440,600'] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 600 });
page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
await page.goto(BASE + '/#/lesson/what-is-an-os/0', { waitUntil: 'domcontentloaded', timeout: 60000 });
await new Promise(r => setTimeout(r, 1400));
const dims = await page.evaluate(() => { const m = document.querySelector('.main'); return { sh: m.scrollHeight, ch: m.clientHeight, top: m.scrollTop }; });
ok('page is scrollable', dims.sh > dims.ch + 100, JSON.stringify(dims));
/* wheel over the guide text */
await page.mouse.move(700, 500);
await page.mouse.wheel({ deltaY: 600 });
await new Promise(r => setTimeout(r, 500));
const afterGuide = await page.$eval('.main', e => e.scrollTop);
ok('wheel over text scrolls', afterGuide > 0, `top=${afterGuide}`);
/* wheel over the canvas should also scroll now (no ctrl) */
await page.evaluate(() => document.querySelector('.main').scrollTo(0, 0));
await page.mouse.move(700, 250);
await page.mouse.wheel({ deltaY: 500 });
await new Promise(r => setTimeout(r, 500));
const afterCanvas = await page.$eval('.main', e => e.scrollTop);
ok('wheel over canvas scrolls', afterCanvas > 0, `top=${afterCanvas}`);
const bar = await page.$eval('.scrollbar span', e => e.style.width);
ok('scroll progress bar moves', parseFloat(bar) > 0, bar);
/* module 9 + used section */
await page.goto(BASE + '/#/lesson/web-server/0', { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 1200));
ok('module 9 lesson loads', await page.$('.guide__title') !== null);
ok('used section present', await page.$('.used') !== null);
ok('used has real file', await page.evaluate(() => (document.querySelector('.used__meta code')?.textContent || '').includes('.c')));
/* practice count */
await page.goto(BASE + '/#/practice/os/lab-kmalloc', { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 800));
ok('new OS lab loads', await page.evaluate(() => document.body.innerText.includes('Kernel heap')));
console.log(out.map(r => `${r.p ? 'PASS' : 'FAIL'}  ${r.n}${r.d ? '  ' + r.d : ''}`).join('\n'));
console.log(`\npassed=${out.filter(r => r.p).length}/${out.length} runtimeErrors=${errors.length}`);
errors.slice(0, 8).forEach(e => console.log('  ' + e));
await browser.close();
process.exit(out.every(r => r.p) && !errors.length ? 0 : 1);
