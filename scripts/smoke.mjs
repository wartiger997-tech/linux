import puppeteer from 'puppeteer';

const PORT = process.env.PORT || '4173';
const BASE = `http://127.0.0.1:${PORT}`;

const errors = [];
const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox','--disable-setuid-sandbox','--enable-unsafe-swiftshader','--use-gl=swiftshader','--window-size=1440,900'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
page.on('requestfailed', r => errors.push('REQFAIL ' + r.url() + ' ' + r.failure()?.errorText));

await page.goto(BASE + '/#/lesson/what-is-an-os/0', { waitUntil: 'domcontentloaded', timeout: 60000 });
await new Promise(r => setTimeout(r, 1800));

const info = await page.evaluate(() => ({
  canvas: !!document.querySelector('.stage canvas'),
  labels: document.querySelectorAll('.lbl').length,
  steps: document.querySelectorAll('.tl-step').length,
  title: document.querySelector('.lesson-head h1')?.textContent,
  guide: document.querySelector('.guide__title')?.textContent,
  bodyLen: document.querySelector('.guide__body')?.textContent.length,
}));
console.log('lesson:', JSON.stringify(info));
await page.screenshot({ path: '/tmp/shot-lesson.png' });

// next step
await page.evaluate(() => [...document.querySelectorAll('.guide__nav .btn')].find(b=>b.textContent.includes('Next step'))?.click());
await new Promise(r => setTimeout(r, 1200));
console.log('step2:', await page.evaluate(() => document.querySelector('.guide__title')?.textContent));
await page.screenshot({ path: '/tmp/shot-step2.png' });

// command block run
const ran = await page.evaluate(() => {
  const row = document.querySelector('.cmds__row');
  if (!row) return 'no cmd block';
  row.click();
  return 'clicked';
});
await new Promise(r => setTimeout(r, 400));
console.log('cmd:', ran, await page.evaluate(() => document.querySelectorAll('.cmds__out').length));

// practice
await page.goto(BASE + '/#/practice/os/lab-boot', { waitUntil: 'domcontentloaded', timeout: 60000 });
await new Promise(r => setTimeout(r, 1200));
await page.type('.term__form input', 'qemu-system-x86_64 -drive format=raw,file=boot.bin');
await page.keyboard.press('Enter');
await new Promise(r => setTimeout(r, 500));
console.log('term:', await page.evaluate(() => document.querySelector('.term__out')?.textContent.slice(-160)));
await page.screenshot({ path: '/tmp/shot-practice.png' });

// quiz
await page.evaluate(() => document.querySelector('.quiz__opts button')?.click());
await new Promise(r => setTimeout(r, 300));
console.log('quiz:', await page.evaluate(() => document.querySelector('.quiz__fb')?.textContent?.slice(0,80)));

// theme toggle
await page.evaluate(() => [...document.querySelectorAll('.topbar .icon-btn')].find(b=>b.textContent.trim()==='☾'||b.textContent.trim()==='☀')?.click());
await new Promise(r => setTimeout(r, 600));
console.log('theme:', await page.evaluate(() => document.documentElement.dataset.theme));
await page.screenshot({ path: '/tmp/shot-dark.png' });

console.log('errors:', errors.length);
errors.slice(0,12).forEach(e => console.log('  ' + e));
await browser.close();
