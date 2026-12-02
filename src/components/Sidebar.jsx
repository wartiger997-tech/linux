import React from 'react';
import { modules } from '../data/curriculum.js';

export default function Sidebar({
  open,
  lessonId,
  done,
  onNavigate,
  onPractice,
  practiceActive,
  onResume,
  resumeLabel,
  onReset,
}) {
  const totalLessons = modules.reduce((n, m) => n + m.lessons.length, 0);
  const pct = Math.round((done.size / totalLessons) * 100);

  return (
    <aside className="sidebar" id="sidebar" data-open={open ? 'true' : 'false'}>
      <div className="sidebar__scroll">
        <div className="sidebar__eyebrow">Course</div>
        {modules.map((m) => {
          const openMod = m.lessons.some((l) => l.id === lessonId) || m.id === 'foundations';
          const doneCount = m.lessons.filter((l) => done.has(l.id)).length;
          return (
            <section className="mod" data-mod={m.id} data-open={openMod ? 'true' : 'false'} key={m.id}>
              <button className="mod__head" type="button" data-mod={m.id}>
                <span className="mod__dot" style={{ background: m.color }} />
                <span className="mod__title">
                  {m.num}. {m.title}
                </span>
                <span className="mod__count">
                  {doneCount}/{m.lessons.length}
                </span>
                <span className="mod__chev">›</span>
              </button>
              <div className="mod__body">
                <div className="mod__clip">
                  <ul className="mod__lessons">
                    {m.lessons.map((l, i) => (
                      <li key={l.id}>
                        <a
                          href={`#/lesson/${l.id}/0`}
                          aria-current={l.id === lessonId ? 'true' : 'false'}
                          onClick={(e) => {
                            e.preventDefault();
                            onNavigate(l.id, 0);
                          }}
                        >
                          <span className="idx">{String(i + 1).padStart(2, '0')}</span>
                          <span style={{ flex: 1 }}>{l.title}</span>
                          {done.has(l.id) ? <span className="tick">✓</span> : null}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          );
        })}
      </div>

      <div className="progress">
        <div className="progress__head">
          <span>Progress</span>
          <span>
            {done.size}/{totalLessons}
          </span>
        </div>
        <div className="progress__bar">
          <span style={{ width: `${pct}%` }} />
        </div>
        <ul className="progress__list">
          {modules.map((m) => {
            const c = m.lessons.filter((l) => done.has(l.id)).length;
            return (
              <li key={m.id}>
                <i style={{ background: m.color }} />
                <span style={{ flex: 1 }}>{m.title}</span>
                <span>
                  {c}/{m.lessons.length}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="sidebar__foot">
        {resumeLabel ? (
          <button className="btn btn--primary sidebar__resume" type="button" onClick={onResume}>
            {resumeLabel}
          </button>
        ) : null}
        <a
          href="#/practice"
          onClick={(e) => {
            e.preventDefault();
            onPractice();
          }}
          style={{
            textDecoration: 'none',
            padding: '6px 10px',
            borderRadius: 8,
            border: '1px solid var(--line-strong)',
            background: practiceActive ? 'var(--green)' : 'var(--card)',
            fontWeight: 700,
          }}
        >
          Practice labs →
        </a>
        <div className="sidebar__meta">
          <span>v1.0</span>
          <button className="linkbtn" type="button" onClick={onReset}>
            reset progress
          </button>
        </div>
      </div>
    </aside>
  );
}