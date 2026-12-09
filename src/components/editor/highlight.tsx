import type { ReactNode } from "react";

const KEYWORDS = new Set(["import", "from", "export", "function", "return", "const"]);

const isWordChar = (code: number) =>
  (code >= 48 && code <= 57) ||
  (code >= 65 && code <= 90) ||
  (code >= 97 && code <= 122) ||
  code === 95;

const isTagStartChar = (code: number) => (code >= 65 && code <= 90) || (code >= 97 && code <= 122);

const isTagNameChar = (code: number) =>
  isWordChar(code) || code === 46 /* . */ || code === 45; /* - */

function findHtmlCommentEnd(code: string, startAfterOpen: number): number {
  const endStandard = code.indexOf("-->", startAfterOpen);
  const endBang = code.indexOf("--!>", startAfterOpen);
  if (endStandard === -1 && endBang === -1) return code.length;
  if (endStandard === -1) return endBang + 4;
  if (endBang === -1) return endStandard + 3;
  return endBang < endStandard ? endBang + 4 : endStandard + 3;
}

/**
 * Minimal deterministic single-pass lexical highlighter for Markdown, SVG and TSX snippets.
 * Always emits escaped React text nodes inside `<span>` or plain strings; never injects raw HTML.
 */
export function highlight(code: string): ReactNode[] {
  const out: ReactNode[] = [];
  const len = code.length;
  let key = 0;
  let i = 0;
  let plainStart = 0;

  const flushPlain = (end: number) => {
    if (end > plainStart) out.push(code.slice(plainStart, end));
  };

  const pushToken = (end: number, cls: string) => {
    flushPlain(i);
    out.push(
      <span key={key++} className={cls}>
        {code.slice(i, end)}
      </span>,
    );
    i = end;
    plainStart = end;
  };

  while (i < len) {
    const ch = code.charCodeAt(i);

    if (ch === 60 /* < */ && code.startsWith("<!--", i)) {
      pushToken(findHtmlCommentEnd(code, i + 4), "text-code-comment italic");
      continue;
    }

    if (ch === 47 /* / */ && code.charCodeAt(i + 1) === 47) {
      const nl = code.indexOf("\n", i + 2);
      pushToken(nl === -1 ? len : nl, "text-code-comment italic");
      continue;
    }

    if (ch === 34 /* " */ || ch === 39 /* ' */) {
      let j = i + 1;
      let closed = false;
      while (j < len && code.charCodeAt(j) !== 10 /* \n */) {
        const cur = code.charCodeAt(j);
        if (cur === 92 /* \ */ && j + 1 < len && code.charCodeAt(j + 1) !== 10) {
          j += 2;
          continue;
        }
        if (cur === ch) {
          closed = true;
          j += 1;
          break;
        }
        j += 1;
      }
      if (closed) {
        pushToken(j, "text-code-string");
        continue;
      }
      i += 1;
      continue;
    }

    if (ch === 60 /* < */) {
      let j = i + 1;
      if (j < len && code.charCodeAt(j) === 47 /* / */) j += 1;
      if (j < len && isTagStartChar(code.charCodeAt(j))) {
        j += 1;
        while (j < len && isTagNameChar(code.charCodeAt(j))) j += 1;
        pushToken(j, "text-code-tag");
        continue;
      }
      i += 1;
      continue;
    }

    if (ch === 47 /* / */ && code.charCodeAt(i + 1) === 62 /* > */) {
      pushToken(i + 2, "text-code-tag");
      continue;
    }

    if (ch === 62 /* > */) {
      pushToken(i + 1, "text-code-tag");
      continue;
    }

    if (isTagStartChar(ch) && (i === 0 || !isWordChar(code.charCodeAt(i - 1)))) {
      let j = i + 1;
      while (j < len && isWordChar(code.charCodeAt(j))) j += 1;
      const word = code.slice(i, j);
      if (KEYWORDS.has(word)) {
        pushToken(j, "text-code-keyword font-medium");
        continue;
      }
      i = j;
      continue;
    }

    i += 1;
  }

  flushPlain(len);
  return out;
}
