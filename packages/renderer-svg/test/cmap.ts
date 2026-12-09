import { inflateSync } from "node:zlib";

/** Reads the Unicode code points a WOFF 1.0 font actually has glyphs for (cmap formats 4 and 12). Test-only. */
export function woffCodepoints(buf: Buffer): Set<number> {
  if (buf.toString("ascii", 0, 4) !== "wOFF") throw new Error("not a WOFF 1.0 file");
  const numTables = buf.readUInt16BE(12);
  let cmap: Buffer | null = null;
  for (let i = 0; i < numTables; i++) {
    const o = 44 + i * 20;
    if (buf.toString("ascii", o, o + 4) !== "cmap") continue;
    const off = buf.readUInt32BE(o + 4),
      comp = buf.readUInt32BE(o + 8),
      orig = buf.readUInt32BE(o + 12);
    const raw = buf.subarray(off, off + comp);
    cmap = comp < orig ? inflateSync(raw) : Buffer.from(raw);
  }
  if (!cmap) throw new Error("no cmap table");
  const out = new Set<number>();
  const n = cmap.readUInt16BE(2);
  for (let i = 0; i < n; i++) {
    const platform = cmap.readUInt16BE(4 + i * 8),
      enc = cmap.readUInt16BE(6 + i * 8),
      off = cmap.readUInt32BE(8 + i * 8);
    if (!(platform === 3 && (enc === 1 || enc === 10)) && platform !== 0) continue;
    const fmt = cmap.readUInt16BE(off);
    if (fmt === 4) {
      const segX2 = cmap.readUInt16BE(off + 6),
        ends = off + 14,
        starts = ends + segX2 + 2,
        deltas = starts + segX2,
        ro = deltas + segX2;
      for (let s = 0; s < segX2 / 2; s++) {
        const end = cmap.readUInt16BE(ends + s * 2),
          start = cmap.readUInt16BE(starts + s * 2);
        const delta = cmap.readInt16BE(deltas + s * 2),
          rangeOff = cmap.readUInt16BE(ro + s * 2);
        for (let c = start; c <= end && c !== 0xffff; c++) {
          let g: number;
          if (rangeOff === 0) g = (c + delta) & 0xffff;
          else {
            const p = ro + s * 2 + rangeOff + (c - start) * 2;
            g = cmap.readUInt16BE(p);
            if (g) g = (g + delta) & 0xffff;
          }
          if (g) out.add(c);
        }
      }
    } else if (fmt === 12) {
      const groups = cmap.readUInt32BE(off + 12);
      for (let g = 0; g < groups; g++) {
        const b = off + 16 + g * 12,
          s = cmap.readUInt32BE(b),
          e = cmap.readUInt32BE(b + 4);
        for (let c = s; c <= e; c++) out.add(c);
      }
    }
  }
  return out;
}

/** Compresses a sorted code point set into [start, end] ranges. */
export function toRanges(set: Set<number>): [number, number][] {
  const cps = [...set].sort((a, b) => a - b);
  const out: [number, number][] = [];
  for (const c of cps) {
    const last = out[out.length - 1];
    if (last && last[1] === c - 1) last[1] = c;
    else out.push([c, c]);
  }
  return out;
}
