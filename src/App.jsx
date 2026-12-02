import React, { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { modules, lessons, lessonById, totalLessons } from './data/curriculum.js';
import { practice } from './data/practice.js';
import Sidebar from './components/Sidebar.jsx';
import Timeline from './components/Timeline.jsx';
import Guide from './components/Guide.jsx';
import Search from './components/Search.jsx';
import Practice from './components/Practice.jsx';
import { describeEntity } from './data/entity-info.js';

/* Three.js is the heaviest dependency and is only needed once a lesson is on
   screen, so the stage is loaded on demand (keeps the first paint small). */
const SceneCanvas = lazy(() => import('./components/SceneCanvas.jsx'));

/* ---------------------------- hash routing ---------------------------- */
function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const parts = h.split('/').filter(Boolean);
  if (parts[0] === 'practice') {
    const track = practice[parts[1]] ? parts[1] : 'os';
    const t = practice[track];
    const lab = t.labs.find((l) => l.id === parts[2]) || t.labs[0];
    return { view: 'practice', track, labId: lab.id };
  }
  if (parts[0] === 'lesson' && lessonById[parts[1]]) {
    const lesson = lessonById[parts[1]];
    const step = Math.max(0, Math.min(lesson.steps.length - 1, parseInt(parts[2] || '0', 10) || 0));
    return { view: 'lesson', lessonId: lesson.id, step };
  }
  return { view: 'lesson', lessonId: lessons[0].id, step: 0 };
}

function loadSet(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]');
    return new Set(Array.isArray(v) ? v : []);
  } catch (e) {
    return new Set();
  }
}

function loadLast() {
  try {
    return JSON.parse(localStorage.getItem('kc:last') || 'null');
  } catch (e) {
    return null;
  }
}

const stepKey = (lessonId, step) => `${lessonId}:${step}`;

export default function App() {
  const [route, setRoute] = useState(parseHash);
  const [theme, setTheme] = useState(() => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'));
  const [search, setSearch] = useState(false);
  const [sidebar, setSidebar] = useState(false);
  const [paused, setPaused] = useState(
    () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [replayKey, setReplayKey] = useState(0);
  const [done, setDone] = useState(() => loadSet('kc:done'));
  const [doneLabs, setDoneLabs] = useState(() => loadSet('kc:labs'));
  const [seen, setSeen] = useState(() => loadSet('kc:seen'));
  const [last, setLast] = useState(loadLast);
  const [buildStep, setBuildStep] = useState(null);
  const [building, setBuilding] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);

  const lesson = route.view === 'lesson' ? lessonById[route.lessonId] : null;
  const mod = lesson ? lesson.module : null;
  const step = lesson ? lesson.steps[route.step] : null;

  /* persist + react to hash changes */
  useEffect(() => {
    const onHash = () => {
      setRoute(parseHash());
      setSidebar(false);
      document.querySelector('.main')?.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onHash);
    if (!location.hash) location.hash = `#/lesson/${lessons[0].id}/0`;
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    localStorage.setItem('kc:done', JSON.stringify([...done]));
  }, [done]);
  useEffect(() => {
    localStorage.setItem('kc:labs', JSON.stringify([...doneLabs]));
  }, [doneLabs]);
  useEffect(() => {
    localStorage.setItem('kc:seen', JSON.stringify([...seen]));
  }, [seen]);
  useEffect(() => {
    if (last) localStorage.setItem('kc:last', JSON.stringify(last));
    else localStorage.removeItem('kc:last');
  }, [last]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('kc:theme', JSON.stringify(theme));
  }, [theme]);

  /* remember the exact step for “resume”, and tick it off as visited */
  useEffect(() => {
    if (route.view === 'lesson') {
      const key = stepKey(route.lessonId, route.step);
      setSeen((prev) => {
        if (prev.has(key)) return prev;
        const next = new Set(prev);
        next.add(key);
        return next;
      });
      setLast({ lessonId: route.lessonId, step: route.step });
    } else if (route.view === 'practice') {
      setLast({ view: 'practice', track: route.track, labId: route.labId });
    }
  }, [route]);

  /* reset the diagram build whenever the lesson step changes */
  useEffect(() => {
    const n = step?.scene?.entities?.length || 0;
    setBuildStep(n || null);
    setBuilding(false);
  }, [step]);

  /* auto-advance the build strip while “playing” */
  useEffect(() => {
    if (!building || !buildStep) return undefined;
    const total = step?.scene?.entities?.length || 0;
    if (buildStep >= total) {
      setBuilding(false);
      return undefined;
    }
    const id = setTimeout(() => setBuildStep((n) => Math.min(total, (n || 1) + 1)), 1100);
    return () => clearTimeout(id);
  }, [building, buildStep, step]);

  const go = useCallback((lessonId, step = 0) => {
    location.hash = `#/lesson/${lessonId}/${step}`;
    setSidebar(false);
  }, []);

  const goPractice = useCallback((track = 'os', labId) => {
    const t = practice[track] || practice.os;
    location.hash = `#/practice/${t.id}/${labId || t.labs[0].id}`;
    setSidebar(false);
  }, []);

  const toggleDone = useCallback(() => {
    if (!lesson) return;
    setDone((prev) => {
      const next = new Set(prev);
      next.has(lesson.id) ? next.delete(lesson.id) : next.add(lesson.id);
      return next;
    });
  }, [lesson]);

  const toggleLab = useCallback((id) => {
    setDoneLabs((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }, []);

  const resume = useCallback(() => {
    if (!last) return;
    if (last.view === 'practice') goPractice(last.track, last.labId);
    else go(last.lessonId, last.step || 0);
  }, [last, go, goPractice]);

  const resetProgress = useCallback(() => {
    if (!window.confirm('Reset all progress, completed lessons and labs?')) return;
    setDone(new Set());
    setDoneLabs(new Set());
    setSeen(new Set());
    setLast(null);
  }, []);

  /* keyboard shortcuts */
  useEffect(() => {
    const onKey = (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearch(true);
      } else if (e.key === '/') {
        e.preventDefault();
        setSearch(true);
      } else if (e.key === ' ' && lesson) {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key.toLowerCase() === 'r' && lesson) {
        setReplayKey((k) => k + 1);
      } else if (e.key === 'ArrowRight' && lesson && route.step < lesson.steps.length - 1) {
        go(lesson.id, route.step + 1);
      } else if (e.key === 'ArrowLeft' && lesson && route.step > 0) {
        go(lesson.id, route.step - 1);
      } else if (e.key === 'Escape') {
        setSidebar(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lesson, route.step, go]);

  const legend = useMemo(() => {
    if (!step) return [];
    const seen = new Map();
    for (const e of step.scene?.entities || []) {
      if (e.tags) for (const t of e.tags) if (!seen.has(t)) seen.set(t, e.color);
    }
    return [...seen.entries()].slice(0, 4);
  }, [step]);

  const entities = step?.scene?.entities || [];
  const activeEntityIndex = Math.max(
    0,
    Math.min(entities.length - 1, (buildStep || entities.length) - 1)
  );
  const currentEntity = entities[activeEntityIndex] || null;
  const dossier = currentEntity
    ? describeEntity(currentEntity, step.scene, activeEntityIndex, entities.length)
    : null;

  const pct = Math.round((done.size / totalLessons) * 100);
  const seenSteps = useMemo(() => {
    if (!lesson) return new Set();
    const out = new Set();
    lesson.steps.forEach((_, i) => {
      if (seen.has(stepKey(lesson.id, i))) out.add(i);
    });
    return out;
  }, [lesson, seen]);
  const resumeLabel = useMemo(() => {
    if (!last) return null;
    if (last.view === 'practice') return 'Resume lab';
    const l = lessonById[last.lessonId];
    return l ? `Resume: ${l.title}` : null;
  }, [last]);

  return (
    <div className="window">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <button
          className="icon-btn menu-btn"
          type="button"
          aria-label="Menu"
          onClick={() => setSidebar((s) => !s)}
        >
          ☰
        </button>
        <div className="topbar__brand">
          <span className="topbar__mark">⌘</span>
          <span>Kernel Craft</span>
        </div>
        <span className="topbar__sep" />
        <span className="topbar__crumb">
          {lesson ? `${mod.num}. ${mod.title} / ${lesson.title}` : 'Practice labs'}
        </span>
        <div className="topbar__spacer" />
        <button className="searchbtn" type="button" onClick={() => setSearch(true)}>
          <span>Search lessons &amp; steps…</span>
          <kbd>/</kbd>
          <kbd className="searchbtn__alt">⌘K</kbd>
        </button>
        <button
          className="icon-btn"
          type="button"
          title="Toggle theme"
          onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        >
          {theme === 'dark' ? '☀' : '☾'}
        </button>
      </header>
      <div className="scrollbar" aria-hidden="true">
        <span style={{ width: `${scrollPct}%` }} />
      </div>

      <div className="body">
        {sidebar ? (
          <button
            className="sidebar__scrim"
            type="button"
            aria-label="Close menu"
            onClick={() => setSidebar(false)}
          />
        ) : null}
        <Sidebar
          open={sidebar}
          lessonId={route.view === 'lesson' ? route.lessonId : null}
          done={done}
          onNavigate={go}
          onPractice={() => goPractice()}
          practiceActive={route.view === 'practice'}
          onResume={resume}
          resumeLabel={resumeLabel}
          onReset={resetProgress}
        />

        <main
          className="main"
          id="main"
          tabIndex={-1}
          onScroll={(e) => {
            const el = e.currentTarget;
            const max = el.scrollHeight - el.clientHeight;
            setScrollPct(max > 0 ? Math.min(100, (el.scrollTop / max) * 100) : 0);
          }}
        >
          {route.view === 'practice' ? (
            <Practice
              track={route.track}
              setTrack={(t) => goPractice(t)}
              labId={route.labId}
              setLabId={(id) => goPractice(route.track, id)}
              doneLabs={doneLabs}
              toggleLab={toggleLab}
            />
          ) : lesson && step ? (
            <div className="wrap">
              <div className="lesson-head">
                <div>
                  <div className="lesson-head__eyebrow">
                    <span style={{ color: mod.color }}>●</span>
                    Module {mod.num} · {mod.title}
                    <span style={{ color: 'var(--muted-2)' }}>
                      lesson {mod.lessons.findIndex((l) => l.id === lesson.id) + 1} of {mod.lessons.length}
                    </span>
                  </div>
                  <h1>{lesson.title}</h1>
                  <div className="lesson-head__sub">{lesson.summary}</div>
                </div>
                <div className="tags">
                  {lesson.tags.map((t) => (
                    <span className="tag" key={t}>
                      {t}
                    </span>
                  ))}
                  <span className="tag tag--accent">{pct}% course</span>
                </div>
              </div>

              <div className="stage">
                <Suspense fallback={<div className="stage__loading">loading the 3D stage…</div>}>
                  <SceneCanvas
                    scene={step.scene}
                    paused={paused}
                    themeKey={theme}
                    replayKey={replayKey}
                    buildStep={buildStep}
                  />
                </Suspense>
                <div className="stage__tools">
                  <button className="icon-btn" type="button" title="Fit (double-click)" onClick={() => setReplayKey((k) => k + 1)}>
                    ⤢ fit
                  </button>
                  <button className="icon-btn" type="button" title="Replay build (R)" onClick={() => setReplayKey((k) => k + 1)}>
                    ↻ rebuild
                  </button>
                  <button
                    className="icon-btn"
                    type="button"
                    aria-pressed={paused}
                    title="Pause (Space)"
                    onClick={() => setPaused((p) => !p)}
                  >
                    {paused ? '▶' : '❙❙'}
                  </button>
                  <button
                    className="icon-btn"
                    type="button"
                    title="Full screen"
                    onClick={() => {
                      const el = document.querySelector('.stage');
                      if (!document.fullscreenElement) el?.requestFullscreen?.();
                      else document.exitFullscreen?.();
                    }}
                  >
                    ⛶
                  </button>
                </div>
                {legend.length ? (
                  <div className="stage__legend">
                    {legend.map(([t, c]) => (
                      <span key={t}>
                        <i style={{ background: `var(--${c}-2, var(--${c}))` }} />
                        {t}
                      </span>
                    ))}
                  </div>
                ) : null}
                <div className="stage__hint">drag to pan · ctrl+scroll to zoom · double-click to fit · R to rebuild</div>
              </div>

              {entities.length > 1 ? (
                <section className="build" aria-label="Diagram build steps">
                  <div className="build__head">
                    <div>
                      <span className="build__eyebrow">Build the diagram</span>
                      <span className="build__count">
                        {buildStep || entities.length}/{entities.length} entities
                      </span>
                    </div>
                    <button
                      className="btn btn--ghost build__play"
                      type="button"
                      onClick={() => {
                        if (building) setBuilding(false);
                        else {
                          setBuildStep(1);
                          setBuilding(true);
                        }
                      }}
                    >
                      {building ? '❙❙ pause' : '▶ build step by step'}
                    </button>
                  </div>
                  <ol className="build__track">
                    {entities.map((e, i) => {
                      const on = i < (buildStep || entities.length);
                      return (
                        <li key={e.id}>
                          <button
                            className="build__chip"
                            type="button"
                            data-on={on ? 'true' : 'false'}
                            aria-current={i === activeEntityIndex ? 'true' : 'false'}
                            onClick={() => {
                              setBuildStep(i + 1);
                              setBuilding(false);
                            }}
                          >
                            <span className="build__n">{i + 1}</span>
                            <span className="build__t">{e.label || e.id}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              ) : null}

              {dossier ? (
                <aside className="dossier" aria-live="polite">
                  <header className="dossier__head">
                    <span
                      className="dossier__dot"
                      style={{ background: `var(--${currentEntity.color}-2, var(--${currentEntity.color}))` }}
                    />
                    <h3>{currentEntity.label || currentEntity.id}</h3>
                    <span className="tag">{dossier.typeLabel}</span>
                    <span className="dossier__pos">
                      {activeEntityIndex + 1}/{entities.length}
                    </span>
                  </header>
                  {dossier.role ? <div className="dossier__role">{dossier.role}</div> : null}
                  <p className="dossier__desc">{dossier.description}</p>
                  <div className="dossier__grid">
                    <div>
                      <div className="dossier__k">Connections</div>
                      {dossier.connections.length ? (
                        <ul className="dossier__list">
                          {dossier.connections.map((c, i) => (
                            <li key={i}>
                              <b>{c.direction === 'out' ? '→' : '←'}</b> {c.other}{' '}
                              <span>{c.label}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <div className="dossier__none">none — this entity stands alone</div>
                      )}
                    </div>
                    <div>
                      <div className="dossier__k">Flows</div>
                      {dossier.routes.length ? (
                        <ul className="dossier__list">
                          {dossier.routes.map((r, i) => (
                            <li key={i}>
                              <b>{r.kind}</b> {r.route}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <div className="dossier__none">no packets route through it</div>
                      )}
                    </div>
                    <div>
                      <div className="dossier__k">Shape</div>
                      <div className="dossier__mono">
                        {dossier.type} · pos [{dossier.position.join(', ')}]
                        {dossier.size.length ? ` · size [${dossier.size.join(', ')}]` : ''}
                      </div>
                      {dossier.tags.length ? (
                        <div className="dossier__tags">
                          {dossier.tags.map((t) => (
                            <span className="tag" key={t}>
                              {t}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </aside>
              ) : null}

              <Timeline
                steps={lesson.steps}
                index={route.step}
                onSelect={(i) => go(lesson.id, i)}
                doneSteps={seenSteps}
              />

              <Guide
                lesson={lesson}
                index={route.step}
                onPrev={() => go(lesson.id, Math.max(0, route.step - 1))}
                onNext={() => go(lesson.id, Math.min(lesson.steps.length - 1, route.step + 1))}
                onToggleDone={toggleDone}
                isDone={done.has(lesson.id)}
              />
            </div>
          ) : null}
        </main>
      </div>

      {search ? <Search onClose={() => setSearch(false)} onGo={go} /> : null}
    </div>
  );
}