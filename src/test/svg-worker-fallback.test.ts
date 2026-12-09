import { afterEach, describe, expect, it, vi } from "vitest";

const mainThread = vi.fn(async (componentId: string) => ({ svg: `<svg>${componentId}</svg>` }));
vi.mock("@/renderers/svg-engine", () => ({
  renderToSvg: mainThread,
  installBrowserLoaders: () => {},
  serializeError: (e: unknown) => e,
}));

const request = (id: string) => ({
  componentId: id,
  configuration: {},
  profile: {} as never,
  themeId: "nord",
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
  mainThread.mockClear();
});

describe("SVG worker client", () => {
  it("falls back to the main thread when the worker crashes", async () => {
    class CrashingWorker {
      onmessage: unknown = null;
      onerror: (() => void) | null = null;
      postMessage() {
        setTimeout(() => this.onerror?.(), 0);
      }
      terminate() {}
    }
    vi.stubGlobal("Worker", CrashingWorker);
    const { requestSvg } = await import("@/renderers/svg-client");
    await expect(requestSvg(request("profile-hero"))).resolves.toEqual({
      svg: "<svg>profile-hero</svg>",
    });
    expect(mainThread).toHaveBeenCalledOnce();
  });

  it("renders on the main thread when workers are unavailable", async () => {
    vi.stubGlobal("Worker", undefined);
    const { requestSvg } = await import("@/renderers/svg-client");
    await expect(requestSvg(request("skill-matrix"))).resolves.toEqual({
      svg: "<svg>skill-matrix</svg>",
    });
  });

  it("does not create the worker until the first render is requested", async () => {
    const created = vi.fn();
    class LazyWorker {
      onmessage: ((e: { data: unknown }) => void) | null = null;
      onerror = null;
      constructor() {
        created();
      }
      postMessage(m: { id: number }) {
        setTimeout(
          () => this.onmessage?.({ data: { id: m.id, ok: true, result: { svg: "<svg/>" } } }),
          0,
        );
      }
      terminate() {}
    }
    vi.stubGlobal("Worker", LazyWorker);
    const { requestSvg } = await import("@/renderers/svg-client");
    expect(created).not.toHaveBeenCalled();
    await requestSvg(request("terminal-intro"));
    await requestSvg(request("terminal-intro"));
    expect(created).toHaveBeenCalledOnce();
  });
});
