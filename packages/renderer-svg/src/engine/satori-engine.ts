import satori, { init } from "satori/standalone";
import type { ReactNode } from "react";
import { FontLoadError, RenderError } from "./errors.ts";
import { getEmojiProvider, loadFonts } from "./font-manager.ts";
import { resolveImage } from "./asset-resolver.ts";
import { loadLayoutWasm } from "./layout-wasm.ts";

let ready: Promise<void> | null = null;
/** Initialises Satori's layout engine once from the separately shipped layout.wasm (see layout-wasm.ts). */
function ensureLayout(): Promise<void> {
  ready ??= loadLayoutWasm()
    .then((bytes) => init(bytes))
    .catch((e) => {
      ready = null;
      throw e;
    });
  return ready;
}

/** Thin wrapper around Satori with the bundled fonts. Text is drawn as paths, so output never depends on viewer fonts. */
export async function satoriRender(
  element: ReactNode,
  width: number,
  packIds: string[] = ["latin"],
): Promise<string> {
  let fonts;
  try {
    [fonts] = await Promise.all([loadFonts(packIds), ensureLayout()]);
  } catch (e) {
    throw new FontLoadError(e instanceof Error ? e.message : String(e));
  }
  try {
    const emoji = getEmojiProvider();
    return await satori(element, {
      width,
      fonts,
      // Only emoji are resolved here, and only from the app-supplied local provider. Other missing glyphs
      // are left out (reported as coverage.missing) instead of being fetched from anywhere.
      loadAdditionalAsset: async (code: string, segment: string) => {
        if (code !== "emoji" || !emoji) return [];
        return resolveImage(await emoji(segment)) ?? [];
      },
    });
  } catch (e) {
    throw new RenderError(
      "ENGINE_FAILED",
      `Satori could not lay out this component: ${e instanceof Error ? e.message : String(e)}`,
    );
  }
}
