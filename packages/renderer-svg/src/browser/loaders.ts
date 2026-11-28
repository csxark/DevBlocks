import type { FontLoader } from "../engine/font-manager.ts";
import type { LayoutLoader } from "../engine/layout-wasm.ts";

/**
 * Browser adapters. They fetch only the URLs you pass in, which should be same-origin files your bundler
 * emits (for example with Vite's `?url` imports). Nothing is fetched from font services or other hosts.
 */
export interface BrowserAssetUrls {
  /** Font file name (FontFile.file) → URL. Must cover every file of each pack you render with. */
  fonts: Readonly<Record<string, string>>;
  /** URL of satori/layout.wasm. */
  layoutWasm: string;
}

const MAX_BYTES = 4_000_000;

async function fetchBytes(url: string, what: string): Promise<ArrayBuffer> {
  const res = await fetch(url, { credentials: "same-origin" });
  if (!res.ok) throw new Error(`${what}: HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  if (buf.byteLength > MAX_BYTES) throw new Error(`${what} is too large`);
  return buf;
}

export function createBrowserFontLoader(urls: BrowserAssetUrls["fonts"]): FontLoader {
  return async (font) => {
    const url = Object.hasOwn(urls, font.file) ? urls[font.file] : undefined;
    if (!url) throw new Error(`No URL configured for font ${font.file}`);
    return fetchBytes(url, font.file);
  };
}

export function createBrowserLayoutLoader(url: string): LayoutLoader {
  return () => fetchBytes(url, "layout.wasm");
}
