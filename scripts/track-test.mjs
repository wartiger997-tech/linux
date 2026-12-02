import puppeteer from 'puppeteer';
const BASE = `http://127.0.0.1:${process.env.PORT || '4179'}`;
const errors = [];
const out = [];
const ok = (n, p, d = '') => out.push({ n, p, d });
const b = await puppeteer.launch({ headless: true, args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=swiftshader'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
p.on('pageerror', e => errors.push(e.message));
p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await p.goto(BASE + '/#/practice/os/lab-boot', { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 800));
const osTitle = await p.$eval('.lab__head h2', e => e.textContent.trim());
ok('OS track first', osTitle.includes('Boot sector'), osTitle);
/* click Linux tab */
await p.$$eval('.track', els => els.find(e => e.textContent.includes('Linux')).click());
await new Promise(r => setTimeout(r, 800));
const linuxTitle = await p.$eval('.lab__head h2', e => e.textContent.trim());
const hash = await p.evaluate(() => location.hash);
ok('Linux tab switches', linuxTitle.includes('Navigate'), `${linuxTitle} hash=${hash}`);
ok('Linux content differs', linuxTitle !== osTitle, `${osTitle} -> ${linuxTitle}`);
/* click OS tab again */
await p.$$eval('.track', els => els.find(e => e.textContent.includes('OS Dev')).click());
await new Promise(r => setTimeout(r, 800));
const backTitle = await p.$eval('.lab__head h2', e => e.textContent.trim());
ok('OS tab switches back', backTitle.includes('Boot sector'), backTitle);
/* direct Linux lab hash */
await p.goto(BASE + '/#/practice/linux/lab-cgroups', { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 700));
const cgTitle = await p.$eval('.lab__head h2', e => e.textContent.trim());
ok('direct Linux lab', cgTitle.includes('cgroups'), cgTitle);
console.log(out.map(r => `${r.p ? 'PASS' : 'FAIL'}  ${r.n}${r.d ? '  ' + r.d : ''}`).join('\n'));
console.log(`\npassed=${out.filter(r => r.p).length}/${out.length} errors=${errors.length}`);
errors.slice(0,5).forEach(e => console.log('  ' + e));
await b.close();
process.exit(out.every(r => r.p) && !errors.length ? 0 : 1);
