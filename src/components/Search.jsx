import React, { useEffect, useMemo, useRef, useState } from 'react';
import { searchIndex } from '../data/curriculum.js';

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* Wrap every occurrence of the query words in <mark>. */
function highlight(text, q) {
  const words = q.trim().split(/\s+/).filter(Boolean).map(escapeRe);
  if (!words.length) return text;
  const re = new RegExp(`(${words.join('|')})`, 'ig');
  const out = [];
  let last = 0;
  let n = 0;
  for (const m of text.matchAll(re)) {
    out.push(text.slice(last, m.index));
    out.push(
      <mark key={n++} className="sx__mark">
        {m[0]}
      </mark>
    );
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  return out;
}

export default function Search({ onClose, onGo }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const inputRef = useRef(null);
  const dialogRef = useRef(null);

  /* focus the input, restore focus to the trigger on close */
  useEffect(() => {
    const prev = document.activeElement;
    inputRef.current?.focus();
    return () => {
      if (prev && typeof prev.focus === 'function') prev.focus();
    };
  }, []);

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return searchIndex.filter((r) => r.kind === 'lesson').slice(0, 12);
    const words = needle.split(/\s+/);
    return searchIndex
      .map((r) => {
        const hay = `${r.title} ${r.text} ${r.module} ${r.chapter || ''}`.toLowerCase();
        let score = 0;
        for (const w of words) {
          if (r.title.toLowerCase().includes(w)) score += 5;
          else if (hay.includes(w)) score += 1;
        }
        return { r, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 30)
      .map((x) => x.r);
  }, [q]);

  useEffect(() => setSel(0), [q]);
  useEffect(() => {
    document.getElementById(`sx-opt-${sel}`)?.scrollIntoView({ block: 'nearest' });
  }, [sel]);

  const go = (r) => {
    onGo(r.lessonId, r.step);
    onClose();
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab') return;
    /* keep focus inside the dialog */
    const nodes = dialogRef.current?.querySelectorAll(
      'a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])'
    );
    if (!nodes || !nodes.length) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="sx__backdrop" onMouseDown={onClose}>
      <div
        className="sx__dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Search the course"
        ref={dialogRef}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        <div className="sx__bar">
          <span style={{ color: 'var(--muted)' }}>⌕</span>
          <input
            ref={inputRef}
            value={q}
            role="combobox"
            aria-expanded="true"
            aria-controls="sx-list"
            aria-autocomplete="list"
            aria-activedescendant={results[sel] ? `sx-opt-${sel}` : undefined}
            placeholder="Search lessons, steps, code…"
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSel((s) => Math.min(results.length - 1, s + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSel((s) => Math.max(0, s - 1));
              } else if (e.key === 'Enter' && results[sel]) {
                go(results[sel]);
              }
            }}
          />
          <kbd>esc</kbd>
        </div>
        <div className="sx__list" id="sx-list" role="listbox" aria-label="Search results">
          {results.length === 0 ? <div className="sx__empty">Nothing found for “{q}”.</div> : null}
          {results.map((r, i) => (
            <a
              key={`${r.lessonId}-${r.step}-${i}`}
              id={`sx-opt-${i}`}
              className="sx__item"
              role="option"
              aria-selected={i === sel}
              href={`#/lesson/${r.lessonId}/${r.step}`}
              onMouseEnter={() => setSel(i)}
              onClick={(e) => {
                e.preventDefault();
                go(r);
              }}
            >
              <span className="sx__icon" style={{ background: r.color }}>
                {r.kind === 'lesson' ? '◆' : r.step + 1}
              </span>
              <span className="sx__main">
                <span className="sx__title">
                  {highlight(r.title, q)}
                  <span className="sx__meta">
                    {r.module}
                    {r.chapter ? ` · ${r.chapter}` : ''}
                  </span>
                </span>
                <span className="sx__text">{highlight(r.text, q)}</span>
              </span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}