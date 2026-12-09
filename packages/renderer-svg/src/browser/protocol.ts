import type { ComponentConfiguration, DeveloperProfile } from "@devblocks/core";
import type { SerializedRenderError } from "../engine/errors.ts";
import type { SvgRenderResult } from "../types/renderer.types.ts";

export interface SvgRenderRequest {
  componentId: string;
  configuration: ComponentConfiguration;
  profile: DeveloperProfile;
  themeId: string;
}
export type WorkerIn = { id: number; request: SvgRenderRequest };
export type WorkerOut =
  | { id: number; ok: true; result: SvgRenderResult }
  | { id: number; ok: false; error: SerializedRenderError };
