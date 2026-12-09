/**
 * The only way an SVG component may reference an image. Remote URLs are never fetched or embedded
 * in this phase; only small inline raster data URLs are allowed. Anything else returns null and the
 * component draws its fallback (for example avatar initials).
 */
const DATA_IMAGE = /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const MAX_INLINE_IMAGE_BYTES = 150_000;

export function resolveImage(src: string | undefined): string | null {
  if (!src) return null;
  const s = src.trim();
  if (s.length > MAX_INLINE_IMAGE_BYTES * 1.4) return null;
  return DATA_IMAGE.test(s) ? s : null;
}

/** Strips scheme and trailing slash for display; never used as a link target. */
export const displayUrl = (url: string) =>
  url
    .trim()
    .replace(/^https?:\/\/(www\.)?/i, "")
    .replace(/\/+$/, "");
