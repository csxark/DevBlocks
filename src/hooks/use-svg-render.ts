import { useEffect, useState } from "react";
import { useProfile } from "@/profile/store";
import { isRenderError, requestSvg } from "@/renderers/svg-client";
import type { SvgRenderResult } from "@devblocks/renderer-svg";
import type { ComponentConfiguration } from "@devblocks/core";

export type SvgRenderState =
  | { status: "loading"; result: SvgRenderResult | null }
  | { status: "ready"; result: SvgRenderResult }
  | { status: "error"; message: string; result: SvgRenderResult | null };

/**
 * Renders a block to SVG off the main thread. Debounces edits, keeps showing the previous image
 * while the next one renders, and ignores results that arrive after a newer request.
 */
export function useSvgRender(
  componentId: string,
  configuration: ComponentConfiguration,
  themeId: string,
  debounceMs = 150,
): SvgRenderState {
  const profile = useProfile();
  const [state, setState] = useState<SvgRenderState>({ status: "loading", result: null });
  const key = JSON.stringify([componentId, configuration, themeId, profile]);

  useEffect(() => {
    let stale = false;
    setState((s) => ({ status: "loading", result: s.result }));
    const t = setTimeout(() => {
      requestSvg({ componentId, configuration, profile, themeId })
        .then((result) => {
          if (!stale) setState({ status: "ready", result });
        })
        .catch((e: unknown) => {
          if (!stale)
            setState((s) => ({
              status: "error",
              message: isRenderError(e) ? e.message : "The image couldn't be generated.",
              result: s.result,
            }));
        });
    }, debounceMs);
    return () => {
      stale = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, debounceMs]);

  return state;
}
