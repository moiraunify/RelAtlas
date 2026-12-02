import { useMemo } from 'react';
import katex from 'katex';

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const mathPattern = /(?<!\\)(\$\$)([\s\S]+?)(?<!\\)\$\$|(?<![\\$])\$([^$\n]+?)(?<!\\)\$(?!\$)/g;

// Titles accept text and explicit math delimiters, never arbitrary HTML/Markdown.
export function titleHtml(text: string) {
  let html = '', at = 0;
  for (const match of text.matchAll(mathPattern)) {
    html += escape(text.slice(at, match.index));
    try {
      if (match[0].length > 2000) throw new Error('Formula too long');
      html += katex.renderToString(match[2] ?? match[3], { displayMode: false, trust: false, throwOnError: true, strict: false, maxExpand: 1000, maxSize: 10 });
    } catch { html += escape(match[0]); }
    at = match.index + match[0].length;
  }
  return html + escape(text.slice(at));
}

export function hasTitleMath(text: string) { return [...text.matchAll(mathPattern)].length > 0; }

export function MathTitle({ text }: { text: string }) {
  const html = useMemo(() => titleHtml(text), [text]);
  return <span className="math-title" dangerouslySetInnerHTML={{ __html: html }} />;
}
