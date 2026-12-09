import { getTheme } from "@devblocks/core";
import type { SerializedRenderError, SvgRenderResult } from "@devblocks/renderer-svg";
import type { SvgRenderRequest, WorkerIn, WorkerOut } from "@devblocks/renderer-svg/browser";

/**
 * Browser entry point. Renders in a Web Worker when available, otherwise on the main thread.
 * Results are cached by a stable hash of the request (component, overrides, profile, theme).
 */
let worker: Worker | null = null;
let workerFailed = false;
let seq = 0;
const pending = new Map<
  number,
  { resolve: (r: SvgRenderResult) => void; reject: (e: SerializedRenderError) => void }
>();
const cache = new Map<string, Promise<SvgRenderResult>>();

function getWorker(): Worker | null {
  if (workerFailed || typeof Worker === "undefined") return null;
  if (worker) return worker;
  try {
    worker = new Worker(new URL("./svg-worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<WorkerOut>) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      if (e.data.ok) p.resolve(e.data.result);
      else p.reject(e.data.error);
    };
    worker.onerror = () => {
      workerFailed = true;
      worker?.terminate();
      worker = null;
      for (const p of pending.values())
        p.reject({ code: "ENGINE_FAILED", message: "worker-crashed", issues: [] });
      pending.clear();
    };
    return worker;
  } catch {
    workerFailed = true;
    return null;
  }
}

async function renderOnMainThread(r: SvgRenderRequest): Promise<SvgRenderResult> {
  const { renderToSvg, serializeError, installBrowserLoaders } = await import("./svg-engine");
  installBrowserLoaders();
  try {
    return await renderToSvg(r.componentId, r.configuration, r.profile, getTheme(r.themeId));
  } catch (e) {
    throw serializeError(e);
  }
}

function viaWorker(w: Worker, request: SvgRenderRequest): Promise<SvgRenderResult> {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    w.postMessage({ id, request } satisfies WorkerIn);
  });
}

/** Stable cache key without importing the engine (and Satori) into the main bundle. */
const keyOf = (r: SvgRenderRequest) =>
  JSON.stringify([r.componentId, r.themeId, Object.entries(r.configuration).sort(), r.profile]);

export function requestSvg(request: SvgRenderRequest): Promise<SvgRenderResult> {
  const key = keyOf(request);
  const hit = cache.get(key);
  if (hit) return hit;
  const w = getWorker();
  const p = w
    ? viaWorker(w, request).catch((e: SerializedRenderError) =>
        e.message === "worker-crashed" ? renderOnMainThread(request) : Promise.reject(e),
      )
    : renderOnMainThread(request);
  cache.set(key, p);
  p.catch(() => cache.delete(key));
  if (cache.size > 200) cache.delete(cache.keys().next().value as string);
  return p;
}

export const isRenderError = (e: unknown): e is SerializedRenderError =>
  !!e && typeof e === "object" && "code" in e && "message" in e;
