import React, { useEffect, useMemo, useRef, useState } from 'react';
import { practice } from '../data/practice.js';
import CodeBlock from './CodeBlock.jsx';

/* ------------------------------------------------------------------ */
/* Terminal emulator: a virtual cwd plus a command → output table.     */
/* ------------------------------------------------------------------ */
function Terminal({ lab }) {
  const spec = lab.terminal;
  const [lines, setLines] = useState(() => [
    { t: 'dim', text: `${spec.cwd} — type "help" for the commands this lab uses` },
  ]);
  const [input, setInput] = useState('');
  const outRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    setLines([{ t: 'dim', text: `${spec.cwd} — type "help" for the commands this lab uses` }]);
    setInput('');
  }, [lab.id]);

  useEffect(() => {
    const el = outRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  const run = (raw) => {
    const cmd = raw.trim();
    if (!cmd) return;
    if (cmd === 'clear') {
      setLines([]);
      setInput('');
      return;
    }
    if (cmd === 'help') {
      setLines((prev) => [
        ...prev,
        { t: 'cmd', text: `${spec.prompt} ${cmd}` },
        { t: 'dim', text: Object.keys(spec.commands).join('\n') },
      ]);
      setInput('');
      return;
    }

    let entry = spec.commands[cmd];
    if (!entry) {
      const head = cmd.split(/\s+/)[0];
      const key = Object.keys(spec.commands).find((k) => k === head || k.split(/\s+/)[0] === head);
      if (key) entry = spec.commands[key];
    }

    const out = entry ? entry.out : spec.fallback;
    const cls = /error|denied|not found|No such/i.test(out || '') ? 'err' : 'dim';
    setLines((prev) => [...prev, { t: 'cmd', text: `${spec.prompt} ${cmd}` }, { t: cls, text: out || '(no output)' }]);
    setInput('');
  };

  const chips = useMemo(() => Object.keys(spec.commands).slice(0, 6), [spec]);

  return (
    <div className="term">
      <div className="term__bar">
        <span className="term__dot" style={{ background: '#e0714a' }} />
        <span className="term__dot" style={{ background: '#e3ae3c' }} />
        <span className="term__dot" style={{ background: '#7fc278' }} />
        <span className="term__title">
          {spec.cwd} — {lab.title.toLowerCase()}
        </span>
        <button
          className="term__reset"
          type="button"
          onClick={() => setLines([{ t: 'dim', text: `${spec.cwd} — cleared` }])}
        >
          reset
        </button>
      </div>
      <div className="term__out" ref={outRef}>
        {lines.map((l, i) => (
          <div key={i} className={`t-${l.t}`}>
            {l.text}
          </div>
        ))}
      </div>
      <form
        className="term__form"
        onSubmit={(e) => {
          e.preventDefault();
          run(input);
        }}
      >
        <span>{spec.prompt}</span>
        <input
          ref={inputRef}
          value={input}
          spellCheck={false}
          autoComplete="off"
          onChange={(e) => setInput(e.target.value)}
          placeholder="run a command…"
        />
      </form>
      <div className="term__chips">
        {chips.map((c) => (
          <button key={c} type="button" onClick={() => run(c)}>
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Quiz                                                               */
/* ------------------------------------------------------------------ */
function Quiz({ quiz }) {
  const [picked, setPicked] = useState(null);
  useEffect(() => setPicked(null), [quiz]);
  return (
    <div className="quiz">
      <p className="quiz__q">{quiz.q}</p>
      <div className="quiz__opts">
        {quiz.options.map((o, i) => {
          let state = '';
          if (picked !== null) {
            if (i === quiz.answer) state = 'right';
            else if (i === picked) state = 'wrong';
          }
          return (
            <button key={i} type="button" data-state={state} onClick={() => setPicked(i)}>
              {String.fromCharCode(65 + i)}. {o}
            </button>
          );
        })}
      </div>
      {picked !== null ? (
        <p className="quiz__fb">{picked === quiz.answer ? 'Correct. ' : 'Not quite. '}{quiz.why}</p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                               */
/* ------------------------------------------------------------------ */
export default function Practice({ track, setTrack, labId, setLabId, doneLabs, toggleLab }) {
  const [checks, setChecks] = useState({});
  const t = practice[track] || practice.os;
  const lab = t.labs.find((l) => l.id === labId) || t.labs[0];

  useEffect(() => {
    setChecks({});
  }, [lab.id]);

  const key = (i) => `${lab.id}:${i}`;
  const toggleCheck = (i) =>
    setChecks((prev) => ({ ...prev, [key(i)]: !prev[key(i)] }));

  const doneCount = lab.tasks.filter((_, i) => checks[key(i)]).length;

  return (
    <div className="wrap">
      <div className="practice__head">
        <div>
          <div className="lesson-head__eyebrow">Practice</div>
          <h1>Labs you can actually run</h1>
          <p>{t.blurb}</p>
        </div>
        <div className="tags">
          <span className="tag tag--accent">
            {doneLabs.size}/{practice.os.labs.length + practice.linux.labs.length} labs done
          </span>
        </div>
      </div>

      <div className="tracks" role="tablist">
        {Object.values(practice).map((p) => (
          <button
            key={p.id}
            type="button"
            className="track"
            role="tab"
            aria-selected={p.id === track}
            onClick={() => {
              /* navigate once: setTrack already selects the new track’s first lab */
              setTrack(p.id);
            }}
          >
            {p.label} · {p.labs.length} labs
          </button>
        ))}
      </div>

      <div className="labs">
        <div className="lablist">
          {t.labs.map((l) => (
            <button
              key={l.id}
              type="button"
              aria-current={l.id === lab.id ? 'true' : 'false'}
              onClick={() => setLabId(l.id)}
            >
              <b>
                {l.num}. {l.title}
              </b>
              <span>
                {l.minutes} min{doneLabs.has(l.id) ? ' · ✓ done' : ''}
              </span>
            </button>
          ))}
        </div>

        <article className="lab">
          <div className="lab__head">
            <h2>
              {lab.num}. {lab.title}
            </h2>
            <p>{lab.blurb}</p>
          </div>
          <div className="lab__body">
            <h3>What you will practise</h3>
            <ul className="goals">
              {lab.goals.map((g, i) => (
                <li key={i} dangerouslySetInnerHTML={{ __html: g }} />
              ))}
            </ul>

            <h3>
              Checklist · {doneCount}/{lab.tasks.length}
            </h3>
            <ul className="checklist">
              {lab.tasks.map((task, i) => (
                <li key={i}>
                  <input type="checkbox" checked={!!checks[key(i)]} onChange={() => toggleCheck(i)} />
                  <span>{task.text}</span>
                </li>
              ))}
            </ul>

            <h3>Files</h3>
            {lab.files.map((f, i) => (
              <CodeBlock key={i} file={f.file} lang={f.lang} text={f.text} />
            ))}

            <h3>Terminal</h3>
            <Terminal lab={lab} />

            <h3>Check yourself</h3>
            <Quiz quiz={lab.quiz} />

            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              <button
                className="btn btn--primary"
                type="button"
                onClick={() => toggleLab(lab.id)}
              >
                {doneLabs.has(lab.id) ? '✓ Lab done' : 'Mark lab done'}
              </button>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}