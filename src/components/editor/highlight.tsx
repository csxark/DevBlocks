import type { ReactNode } from "react";

const TOKEN =
  /(<!--[\s\S]*?-->|\/\/[^\n]*)|("[^"\n]*"|'[^'\n]*')|\b(import|from|export|function|return|const)\b|(<\/?[A-Za-z][\w.-]*|\/?>)/g;

/** Minimal deterministic highlighter for Markdown, SVG and TSX snippets. */
export function highlight(code: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of code.matchAll(TOKEN)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push(code.slice(last, idx));
    const cls = m[1]
      ? "text-code-comment italic"
      : m[2]
        ? "text-code-string"
        : m[3]
          ? "text-code-keyword font-medium"
          : "text-code-tag";
    out.push(
      <span key={i++} className={cls}>
        {m[0]}
      </span>,
    );
    last = idx + m[0].length;
  }
  if (last < code.length) out.push(code.slice(last));
  return out;
}
