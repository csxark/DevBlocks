/** @devblocks/renderer-svg/browser — fetch-based asset loaders and a Web Worker message handler. */
export {
  createBrowserFontLoader,
  createBrowserLayoutLoader,
  type BrowserAssetUrls,
} from "./loaders.ts";
export { installRenderWorker } from "./worker.ts";
export type { SvgRenderRequest, WorkerIn, WorkerOut } from "./protocol.ts";
