/**
 * Satori's layout engine (yoga, satori/layout.wasm) is shipped as its own binary file instead of the
 * base64 copy inlined in Satori's default build. Each environment supplies the bytes: the browser fetches
 * the same-origin asset, Node reads it from disk. Nothing is fetched from remote hosts.
 */
export type LayoutLoader = () => Promise<ArrayBuffer>;

let loader: LayoutLoader | null = null;
export function setLayoutLoader(l: LayoutLoader) {
  loader = l;
}
export function hasLayoutLoader() {
  return loader !== null;
}

const MAX_WASM_BYTES = 4_000_000;

export async function loadLayoutWasm(): Promise<ArrayBuffer> {
  if (!loader) throw new Error("No layout loader configured. Call setLayoutLoader() first.");
  const bytes = await loader();
  if (!bytes || bytes.byteLength < 1000 || bytes.byteLength > MAX_WASM_BYTES)
    throw new Error("layout.wasm is empty, unreadable or too large");
  return bytes;
}
