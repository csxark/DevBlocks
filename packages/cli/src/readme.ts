export const START = "<!-- devblocks:start -->";
export const END = "<!-- devblocks:end -->";

export type SyncPlan =
  { ok: true; changed: boolean; content: string; inserted: boolean } | { ok: false; error: string };

const count = (s: string, needle: string) => s.split(needle).length - 1;

/** Builds the managed block: markers, optional heading and the Markdown image lines. Plain Markdown only. */
export function managedBlock(body: string, heading: string): string {
  const h = heading.replace(/[\r\n]+/g, " ").trim();
  const lines = [
    START,
    "<!-- Managed by `devblocks sync`. Edits between these markers are replaced. -->",
  ];
  if (h) lines.push(`## ${h.replace(/^#+\s*/, "")}`, "");
  lines.push(body.trim(), END);
  return lines.join("\n");
}

/**
 * Replaces only the text between the markers. Without markers, appends a managed section at the end.
 * Everything outside the markers is preserved byte for byte. Unbalanced or repeated markers are refused.
 */
export function planReadmeSync(existing: string | null, body: string, heading: string): SyncPlan {
  const block = managedBlock(body, heading);
  if (existing === null || existing.trim() === "")
    return { ok: true, changed: true, inserted: true, content: block + "\n" };
  const starts = count(existing, START),
    ends = count(existing, END);
  if (starts === 0 && ends === 0) {
    const sep = existing.endsWith("\n\n") ? "" : existing.endsWith("\n") ? "\n" : "\n\n";
    return { ok: true, changed: true, inserted: true, content: existing + sep + block + "\n" };
  }
  if (starts !== 1 || ends !== 1)
    return {
      ok: false,
      error: `README must contain exactly one ${START} and one ${END} marker (found ${starts} and ${ends}). Fix the markers by hand, then run sync again.`,
    };
  const a = existing.indexOf(START),
    b = existing.indexOf(END);
  if (b < a)
    return {
      ok: false,
      error: `${END} appears before ${START} in the README. Fix the markers by hand, then run sync again.`,
    };
  const content = existing.slice(0, a) + block + existing.slice(b + END.length);
  return { ok: true, changed: content !== existing, inserted: false, content };
}
