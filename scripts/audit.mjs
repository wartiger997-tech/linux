import puppeteer from 'puppeteer';

const PORT = process.env.PORT || '4173';
const BASE = `http://127.0.0.1:${PORT}`;
import { modules, lessons } from '../src/data/curriculum.js';
import { practice } from '../src/data/practice.js';

const errors = [];
const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox','--disable-setuid-sandbox','--enable-unsafe-swiftshader','--use-gl=swiftshader','--window-size=1440,900'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });

const go = async (hash) => {
  await page.goto(BASE + '/#' + hash, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await new Promise(r => setTimeout(r, 700));
};

let checked = 0, bad = [];
for (const l of lessons) {
  for (let i = 0; i < l.steps.length; i++) {
    await go(`/lesson/${l.id}/${i}`);
    const r = await page.evaluate(() => ({
      canvas: !!document.querySelector('.stage canvas'),
      labels: document.querySelectorAll('.lbl').length,
      title: document.querySelector('.guide__title')?.textContent || '',
      body: document.querySelector('.guide__body')?.textContent?.length || 0,
      steps: document.querySelectorAll('.tl-step').length,
      active: document.querySelectorAll('.tl-step[aria-current="true"]').length,
    }));
    checked++;
    if (!r.canvas || r.labels < 2 || !r.title || r.body < 80 || r.steps !== l.steps.length || r.active !== 1) {
      bad.push(`${l.id}#${i} ${JSON.stringify(r)} expectedSteps=${l.steps.length}`);
    }
  }
}

// every lab: terminal + quiz
let labs = 0;
for (const t of ['os','linux']) {
  for (const lab of practice[t].labs) {
    await go(`/practice/${t}/${lab.id}`);
    const hasTerm = await page.$('.term__form input');
    if (!hasTerm) { bad.push(`lab ${t}/${lab.id}: no terminal`); continue; }
    for (const c of Object.keys(lab.terminal.commands)) {
      await page.click('.term__form input');
      await page.type('.term__form input', c);
      await page.keyboard.press('Enter');
      await new Promise(r => setTimeout(r, 120));
    }
    const term = await page.evaluate(() => document.querySelector('.term__out')?.textContent || '');
    if (term.length < 10) bad.push(`lab ${t}/${lab.id}: terminal output too short`);
    const quiz = await page.evaluate(() => {
      const b = document.querySelector('.quiz__opts button');
      if (!b) return 'no quiz';
      b.click(); return 'ok';
    });
    if (quiz !== 'ok') bad.push(`lab ${t}/${lab.id}: ${quiz}`);
    labs++;
  }
}

// search
await go('/lesson/what-is-an-os/0');
await page.keyboard.down('Control'); await page.keyboard.press('KeyK'); await page.keyboard.up('Control');
await new Promise(r => setTimeout(r, 400));
const search = await page.evaluate(() => ({
  open: !!document.querySelector('.sx__dialog'),
  results: document.querySelectorAll('.sx__item').length,
}));
if (!search.open) bad.push('search did not open with Ctrl+K');

console.log(`lessons checked=${checked} labs=${labs}`);
console.log(`problems=${bad.length}`);
bad.slice(0, 20).forEach(b => console.log('  ' + b));
console.log(`runtimeErrors=${errors.length}`);
errors.slice(0, 10).forEach(e => console.log('  ' + e));
await browser.close();
process.exit(bad.length || errors.length ? 1 : 0);
