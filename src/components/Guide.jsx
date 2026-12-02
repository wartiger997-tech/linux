import React from 'react';
import CodeBlock from './CodeBlock.jsx';
import CommandBlock from './CommandBlock.jsx';

const CALLOUT_ICON = { key: '★', warn: '!', tip: '✦', note: 'i' };

export default function Guide({ lesson, index, onPrev, onNext, onToggleDone, isDone }) {
  const step = lesson.steps[index];
  const total = lesson.steps.length;
  if (!step) return null;

  return (
    <article className="guide">
      <div className="guide__head">
        <span className="guide__stepno">
          STEP {index + 1}/{total}
        </span>
        <h2 className="guide__title">{step.title}</h2>
        <span className="guide__chapter">{step.chapter}</span>
      </div>

      <div className="guide__body">
        {step.body.map((p, i) => (
          <p key={i} dangerouslySetInnerHTML={{ __html: p }} />
        ))}

        {(step.code || []).map((c, i) => (
          <CodeBlock key={i} file={c.file} lang={c.lang} text={c.text} />
        ))}

        {step.commands?.length ? <CommandBlock commands={step.commands} /> : null}

        {step.used?.length ? (
          <section className="used">
            <div className="used__head">
              <span>Where it is used</span>
              <span className="used__sub">real code from real systems</span>
            </div>
            {step.used.map((u, i) => (
              <div className="used__item" key={i}>
                <div className="used__meta">
                  <b>{u.place}</b>
                  {u.file ? <code>{u.file}</code> : null}
                </div>
                {u.text ? <CodeBlock file={u.file} lang={u.lang || 'text'} text={u.text} small /> : null}
                {u.note ? (
                  <p className="used__note" dangerouslySetInnerHTML={{ __html: u.note }} />
                ) : null}
              </div>
            ))}
          </section>
        ) : null}

        {step.callout ? (
          <div className={`callout callout--${step.callout.kind}`}>
            <div className="callout__icon">{CALLOUT_ICON[step.callout.kind] || 'i'}</div>
            <div>
              <div className="callout__title">{step.callout.kind === 'key' ? 'Key idea' : step.callout.kind}</div>
              <p dangerouslySetInnerHTML={{ __html: step.callout.text }} />
            </div>
          </div>
        ) : null}

        {step.internals ? (
          <div className="internals">
            <div className="internals__head">{step.internals.title}</div>
            <table>
              <tbody>
                {step.internals.rows.map((r, i) => (
                  <tr key={i}>
                    <td dangerouslySetInnerHTML={{ __html: r[0] }} />
                    <td dangerouslySetInnerHTML={{ __html: r[1] }} />
                  </tr>
                ))}
              </tbody>
            </table>
            {step.internals.note ? (
              <div className="internals__note" dangerouslySetInnerHTML={{ __html: step.internals.note }} />
            ) : null}
          </div>
        ) : null}

        {step.metrics?.length ? (
          <div className="metrics">
            {step.metrics.map((m, i) => (
              <div className="metric" key={i}>
                <div className="metric__k">{m.k}</div>
                <div className="metric__v">{m.v}</div>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      <div className="guide__nav">
        <button className="btn btn--ghost" type="button" onClick={onPrev} disabled={index === 0}>
          ← Previous
        </button>
        <button className="btn" type="button" onClick={onToggleDone}>
          {isDone ? '✓ Done' : 'Mark done'}
        </button>
        {index < total - 1 ? (
          <button className="btn btn--primary" type="button" onClick={onNext}>
            Next step →
          </button>
        ) : (
          <button className="btn btn--primary" type="button" onClick={onToggleDone}>
            {isDone ? 'Lesson complete ✓' : 'Finish lesson →'}
          </button>
        )}
      </div>
    </article>
  );
}