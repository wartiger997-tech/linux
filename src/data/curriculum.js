import { m1 } from './m1-foundations.js';
import { m2 } from './m2-boot.js';
import { m3 } from './m3-kernel.js';
import { m4 } from './m4-processes.js';
import { m5 } from './m5-files.js';
import { m6 } from './m6-linux.js';
import { m7 } from './m7-internals.js';
import { m8 } from './m8-craft.js';
import { m9 } from './m9-workloads.js';

export const modules = [m1, m2, m3, m4, m5, m6, m7, m8, m9];

export const lessons = modules.flatMap((m) => m.lessons.map((l) => ({ ...l, module: m })));

export const lessonById = Object.fromEntries(lessons.map((l) => [l.id, l]));

export const lessonModule = Object.fromEntries(lessons.map((l) => [l.id, l.module]));

export const totalLessons = lessons.length;

export const totalSteps = lessons.reduce((n, l) => n + l.steps.length, 0);

/* Flattened search index: one entry per step, plus one per lesson. */
export const searchIndex = lessons.flatMap((l) => {
  const rows = [
    {
      kind: 'lesson',
      lessonId: l.id,
      step: 0,
      title: l.title,
      text: l.summary,
      module: l.module.title,
      color: l.module.color,
    },
  ];
  l.steps.forEach((s, i) => {
    rows.push({
      kind: 'step',
      lessonId: l.id,
      step: i,
      title: s.title,
      text: s.body.map((p) => p.replace(/<[^>]+>/g, '')).join(' ').slice(0, 180),
      module: l.module.title,
      color: l.module.color,
      chapter: s.chapter,
    });
  });
  return rows;
});

export function findLesson(id) {
  return lessonById[id] || null;
}