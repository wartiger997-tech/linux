import React, { useState } from 'react';

/* Commands you can "run": click a row (or press the run chip) to reveal the
   output the real command produces. */
export default function CommandBlock({ commands = [] }) {
  const [open, setOpen] = useState(() => new Set());
  const [copied, setCopied] = useState(false);

  const toggle = (i) =>
    setOpen((prev) => {
      const next = new Set(prev);
      next.has(i) ? next.delete(i) : next.add(i);
      return next;
    });

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(commands.map((c) => c.cmd).join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch (e) {
      setCopied(false);
    }
  };

  if (!commands.length) return null;

  return (
    <div className="cmds">
      <div className="cmds__bar">
        <span>terminal</span>
        <button className="icon-btn" type="button" onClick={copyAll}>
          {copied ? 'copied' : 'copy all'}
        </button>
      </div>
      {commands.map((c, i) => (
        <div key={i}>
          <div
            className="cmds__row cmds__run"
            role="button"
            tabIndex={0}
            onClick={() => toggle(i)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && toggle(i)}
            title="Run"
          >
            <span className="cmds__prompt">$</span>
            <span className="cmds__cmd">{c.cmd}</span>
          </div>
          {open.has(i) && c.out ? <pre className="cmds__out">{c.out}</pre> : null}
          {open.has(i) && !c.out ? <pre className="cmds__out">(no output)</pre> : null}
        </div>
      ))}
    </div>
  );
}