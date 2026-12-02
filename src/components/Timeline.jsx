import React, { useEffect, useRef } from 'react';

/* The horizontal step strip. Steps are the unit of navigation: one idea, one
   diagram, one page of text. */
export default function Timeline({ steps, index, onSelect, doneSteps }) {
  const trackRef = useRef(null);
  const activeRef = useRef(null);

  useEffect(() => {
    const track = trackRef.current;
    const el = activeRef.current;
    if (!track || !el) return;
    const left = el.offsetLeft - track.clientWidth / 2 + el.clientWidth / 2;
    track.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }, [index]);

  const pct = steps.length > 1 ? (index / (steps.length - 1)) * 100 : 100;

  return (
    <div className="timeline">
      <div className="timeline__head">
        <span className="timeline__title">Steps</span>
        <span className="timeline__count">
          {index + 1} / {steps.length} · scroll →
        </span>
      </div>
      <div className="timeline__track" ref={trackRef}>
        <div className="timeline__rail">
          <span style={{ width: `${pct}%` }} />
        </div>
        <ol className="timeline__steps">
          {steps.map((s, i) => (
            <li key={i}>
              <button
                ref={i === index ? activeRef : null}
                type="button"
                className="tl-step"
                aria-current={i === index ? 'true' : 'false'}
                onClick={() => onSelect(i)}
              >
                <span className="tl-step__top">
                  <span className="tl-step__n">{i + 1}</span>
                  <span className="tl-step__t">{s.title}</span>
                  {doneSteps?.has(i) ? <span className="tl-step__done">✓</span> : null}
                </span>
                <span className="tl-step__s">{s.chapter}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}