import { getTheme } from "@devblocks/core";
import { renderToSvg } from "../engine/render-to-svg.ts";
import { serializeError } from "../engine/errors.ts";
import { setFontLoader } from "../engine/font-manager.ts";
import { setLayoutLoader } from "../engine/layout-wasm.ts";
import {
  createBrowserFontLoader,
  createBrowserLayoutLoader,
  type BrowserAssetUrls,
} from "./loaders.ts";
import type { WorkerIn, WorkerOut } from "./protocol.ts";

/**
 * Turns a module Web Worker into a DevBlocks render worker. Call it from your own worker file so your
 * bundler can emit the font and wasm URLs:
 *
 *   installRenderWorker(self, { fonts: { "inter-latin-400-normal.woff": interUrl, … }, layoutWasm: wasmUrl });
 */
export function installRenderWorker(
  scope: {
    onmessage: ((e: MessageEvent<WorkerIn>) => void) | null;
    postMessage: (m: WorkerOut) => void;
  },
  urls: BrowserAssetUrls,
) {
  setFontLoader(createBrowserFontLoader(urls.fonts));
  setLayoutLoader(createBrowserLayoutLoader(urls.layoutWasm));
  scope.onmessage = async (e) => {
    const { id, request: r } = e.data;
    let msg: WorkerOut;
    try {
      msg = {
        id,
        ok: true,
        result: await renderToSvg(r.componentId, r.configuration, r.profile, getTheme(r.themeId)),
      };
    } catch (err) {
      msg = { id, ok: false, error: serializeError(err) };
    }
    scope.postMessage(msg);
  };
}
