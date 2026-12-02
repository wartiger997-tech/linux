/* ==========================================================================
   validate.mjs — curriculum integrity check.
   Run: npm run validate
   Catches duplicate ids, empty steps, broken scene references and malformed
   practice labs before they reach the browser.
   ========================================================================== */

import { modules, lessons, totalSteps } from '../src/data/curriculum.js';
import { practice } from '../src/data/practice.js';

const errors = [];
const warnings = [];
const ids = new Set();
const pairKey = (a, b) => [a, b].sort().join('|');

for (const m of modules) {
  if (!m.id || !m.title) errors.push(`module ${m.num}: missing id/title`);
  for (const l of m.lessons) {
    if (ids.has(l.id)) errors.push(`duplicate lesson id: ${l.id}`);
    ids.add(l.id);
    if (!l.title) errors.push(`${l.id}: missing title`);
    if (!Array.isArray(l.steps) || l.steps.length === 0) {
      errors.push(`${l.id}: no steps`);
      continue;
    }
    l.steps.forEach((s, i) => {
      const at = `${l.id}#${i}`;
      if (!s.title) errors.push(`${at}: missing step title`);
      const bodyLen = Array.isArray(s.body)
        ? s.body.join(' ').length
        : String(s.body || '').length;
      if (bodyLen < 40) errors.push(`${at}: body too short`);
      const ents = s.scene?.entities || [];
      const names = new Set(ents.map((e) => e.id));
      if (names.size !== ents.length) errors.push(`${at}: duplicate entity ids`);
      const links = new Set((s.scene?.links || []).map((k) => pairKey(k.from, k.to)));
      for (const f of s.scene?.flows || []) {
        const route = f.route || [];
        for (let n = 0; n < route.length - 1; n++) {
          const a = route[n], b = route[n + 1];
          if (!names.has(a)) errors.push(`${at}: flow references unknown entity ${a}`);
          if (!names.has(b)) errors.push(`${at}: flow references unknown entity ${b}`);
          if (!links.has(pairKey(a, b))) warnings.push(`${at}: flow ${a}->${b} has no link`);
        }
      }
      for (const k of s.scene?.links || []) {
        if (!names.has(k.from) || !names.has(k.to)) {
          errors.push(`${at}: link references unknown entity ${k.from}->${k.to}`);
        }
      }
    });
  }
}

let labs = 0;
for (const track of ['os', 'linux']) {
  const t = practice[track];
  if (!t) { errors.push(`missing practice track: ${track}`); continue; }
  for (const lab of t.labs) {
    labs++;
    if (!lab.id || !lab.title) errors.push(`${track}/${lab.id}: missing id/title`);
    if (!lab.goals?.length) errors.push(`${track}/${lab.id}: no goals`);
    if (!lab.tasks?.length) errors.push(`${track}/${lab.id}: no tasks`);
    if (!lab.files?.length) errors.push(`${track}/${lab.id}: no files`);
    if (!lab.terminal?.commands || !Object.keys(lab.terminal.commands).length) {
      errors.push(`${track}/${lab.id}: no terminal commands`);
    }
    if (!lab.quiz?.q || !lab.quiz?.options?.length) {
      errors.push(`${track}/${lab.id}: incomplete quiz`);
    }
  }
}

console.log(
  `modules=${modules.length} lessons=${lessons.length} steps=${totalSteps} labs=${labs}`
);
console.log(`errors=${errors.length} warnings=${warnings.length}`);
errors.slice(0, 20).forEach((e) => console.log('  ERR  ' + e));
warnings.slice(0, 20).forEach((w) => console.log('  WARN ' + w));
process.exit(errors.length ? 1 : 0);