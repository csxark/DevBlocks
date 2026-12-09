import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SvgRenderResult } from "@devblocks/renderer-svg";

/** Controllable stand-in for the worker client: each request returns a promise the test resolves. */
const calls: {
  request: { configuration: Record<string, unknown>; themeId: string };
  resolve: (r: SvgRenderResult) => void;
  reject: (e: unknown) => void;
}[] = [];
vi.mock("@/renderers/svg-client", () => ({
  requestSvg: (request: { configuration: Record<string, unknown>; themeId: string }) =>
    new Promise((resolve, reject) => {
      calls.push({ request, resolve, reject });
    }),
  isRenderError: (e: unknown) => !!e && typeof e === "object" && "code" in e,
}));

const { useSvgRender } = await import("@/hooks/use-svg-render");
const fake = (svg: string) => ({ svg }) as SvgRenderResult;

beforeEach(() => {
  calls.length = 0;
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("useSvgRender (playground preview)", () => {
  it("re-renders after an edit and shows the new SVG", async () => {
    const { result, rerender } = renderHook(({ c, t }) => useSvgRender("profile-hero", c, t), {
      initialProps: { c: { tagline: "one" }, t: "github-dark" },
    });
    await act(async () => {
      vi.advanceTimersByTime(150);
    });
    await act(async () => {
      calls[0]!.resolve(fake("<svg>one</svg>"));
    });
    expect(result.current).toMatchObject({ status: "ready", result: { svg: "<svg>one</svg>" } });

    rerender({ c: { tagline: "two" }, t: "github-dark" });
    // While the next render runs, the previous image stays but is marked as not current.
    expect(result.current).toMatchObject({ status: "loading", result: { svg: "<svg>one</svg>" } });
    await act(async () => {
      vi.advanceTimersByTime(150);
    });
    expect(calls[1]!.request.configuration).toEqual({ tagline: "two" });
    await act(async () => {
      calls[1]!.resolve(fake("<svg>two</svg>"));
    });
    expect(result.current).toMatchObject({ status: "ready", result: { svg: "<svg>two</svg>" } });
  });

  it("requests a new render when the theme switches to Dracula", async () => {
    const { rerender } = renderHook(({ t }) => useSvgRender("profile-hero", {}, t), {
      initialProps: { t: "github-dark" },
    });
    await act(async () => {
      vi.advanceTimersByTime(150);
    });
    rerender({ t: "dracula" });
    await act(async () => {
      vi.advanceTimersByTime(150);
    });
    expect(calls.map((c) => c.request.themeId)).toEqual(["github-dark", "dracula"]);
  });

  it("debounces rapid edits into a single request", async () => {
    const { rerender } = renderHook(({ c }) => useSvgRender("profile-hero", c, "nord"), {
      initialProps: { c: { tagline: "a" } },
    });
    for (const v of ["ab", "abc", "abcd"]) {
      rerender({ c: { tagline: v } });
      await act(async () => {
        vi.advanceTimersByTime(50);
      });
    }
    await act(async () => {
      vi.advanceTimersByTime(150);
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.request.configuration).toEqual({ tagline: "abcd" });
  });

  it("ignores a stale result that arrives after a newer request", async () => {
    const { result, rerender } = renderHook(({ c }) => useSvgRender("profile-hero", c, "nord"), {
      initialProps: { c: { tagline: "old" } },
    });
    await act(async () => {
      vi.advanceTimersByTime(150);
    });
    rerender({ c: { tagline: "new" } });
    await act(async () => {
      vi.advanceTimersByTime(150);
    });
    await act(async () => {
      calls[1]!.resolve(fake("<svg>new</svg>"));
    });
    await act(async () => {
      calls[0]!.resolve(fake("<svg>old</svg>"));
    });
    expect(result.current.result?.svg).toBe("<svg>new</svg>");
  });

  it("keeps the last good image when a render fails", async () => {
    const { result, rerender } = renderHook(({ c }) => useSvgRender("profile-hero", c, "nord"), {
      initialProps: { c: { tagline: "ok" } },
    });
    await act(async () => {
      vi.advanceTimersByTime(150);
    });
    await act(async () => {
      calls[0]!.resolve(fake("<svg>ok</svg>"));
    });
    rerender({ c: { tagline: "bad" } });
    await act(async () => {
      vi.advanceTimersByTime(150);
    });
    await act(async () => {
      calls[1]!.reject({ code: "ENGINE_FAILED", message: "boom", issues: [] });
    });
    expect(result.current).toMatchObject({
      status: "error",
      message: "boom",
      result: { svg: "<svg>ok</svg>" },
    });
  });
});
