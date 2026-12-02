import React, { useMemo, useState } from 'react';

/* A small, dependency-free highlighter. It escapes first, then wraps tokens in
   spans in a single pass, so nothing is ever interpreted as HTML. */
const KEYWORDS =
  'if|else|for|while|return|void|int|char|static|const|struct|typedef|sizeof|break|continue|switch|case|default|do|unsigned|long|short|extern|signed|enum|union|goto|inline|volatile|register|auto|double|float|bool|true|false|NULL';

const ASM =
  'mov|push|pop|call|ret|jmp|hlt|cli|sti|lea|add|sub|xor|cmp|test|syscall|sysret|int|iret|iretd|iretq|lgdt|lidt|ltr|in|out|inb|outb|ins|outs|rep|stos|stosb|stosd|lods|lodsw|loop|je|jne|jz|jnz|ja|jb|jg|jl|jg|dec|inc|and|or|not|neg|mul|div|cdq|cqo|nop|pusha|popa|movabs|rdmsr|wrmsr|swapgs';

function highlight(code, lang) {
  const esc = code.replace(/&/g, '&amp;').replace(/</g, '&lt;/g').replace(/>/g, '&gt;/g');
  const kw = lang === 'asm' ? ASM : KEYWORDS;
  const re = new RegExp(
    [
      '(\\/\\*[\\s\\S]*?\\*\\/|\\/\\/[^\\n]*|;[^\\n]*|^[ \\t]*#[^\\n]*)', // comments / pre
      '("(?:[^"\\\\]|\\\\.)*"|\'(?:[^\'\\\\]|\\\\.)*\')', // strings
      '\\b(0x[0-9a-fA-F]+|\\d+)\\b', // numbers
      `\\b(${kw})\\b`, // keywords
    ].join('|'),
    'gm'
  );

  let out = '';
  let lastIndex = 0;
  for (const m of esc.matchAll(re)) {
    out += esc.slice(lastIndex, m.index);
    const [text, comment, str, num, key] = m;
    if (comment) {
      const cls = /^\s*#/.test(comment) ? 'tok-pre' : 'tok-com';
      out += `<span class="${cls}">${text}</span>`;
    } else if (str) {
      out += `<span class="tok-str">${text}</span>`;
    } else if (num) {
      out += `<span class="tok-num">${text}</span>`;
    } else if (key) {
      out += `<span class="tok-key">${text}</span>`;
    } else {
      out += text;
    }
    lastIndex = m.index + text.length;
  }
  out += esc.slice(lastIndex);
  return out;
}

export default function CodeBlock({ file, lang = 'text', text, small = false }) {
  const [copied, setCopied] = useState(false);
  const html = useMemo(() => highlight(text, lang), [text, lang]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch (e) {
      setCopied(false);
    }
  };

  return (
    <div className="code" style={small ? { fontSize: 12 } : undefined}>
      <div className="code__bar">
        <span className="code__file">{file || 'code'}</span>
        <span className="code__lang">{lang}</span>
        <button className="icon-btn" type="button" onClick={copy} title="Copy">
          {copied ? 'copied' : 'copy'}
        </button>
      </div>
      <pre>
        <code dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
    </div>
  );
}