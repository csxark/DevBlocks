import type { ValidationIssue } from "@devblocks/core";

export type RenderErrorCode =
  | "UNKNOWN_COMPONENT"
  | "INVALID_CONFIGURATION"
  | "FONT_LOAD_FAILED"
  | "ENGINE_FAILED"
  | "UNSAFE_SVG";

/** Base class for every typed rendering failure. `code` is stable and safe to show or branch on. */
export class RenderError extends Error {
  constructor(
    readonly code: RenderErrorCode,
    message: string,
    readonly issues: ValidationIssue[] = [],
  ) {
    super(message);
    this.name = "RenderError";
  }
}
export class UnknownComponentError extends RenderError {
  constructor(id: string) {
    super("UNKNOWN_COMPONENT", `No SVG renderer is registered for “${id}”.`);
    this.name = "UnknownComponentError";
  }
}
export class InvalidConfigurationError extends RenderError {
  constructor(issues: ValidationIssue[]) {
    super(
      "INVALID_CONFIGURATION",
      issues.map((i) => i.message).join(" ") || "Invalid configuration.",
      issues,
    );
    this.name = "InvalidConfigurationError";
  }
}
export class FontLoadError extends RenderError {
  constructor(detail: string) {
    super("FONT_LOAD_FAILED", `Bundled fonts could not be loaded: ${detail}`);
    this.name = "FontLoadError";
  }
}
export class UnsafeSvgError extends RenderError {
  constructor(errors: string[]) {
    super("UNSAFE_SVG", `Generated SVG failed validation: ${errors.join("; ")}`);
    this.name = "UnsafeSvgError";
  }
}

/** Plain, serialisable form used across the worker boundary. */
export interface SerializedRenderError {
  code: RenderErrorCode;
  message: string;
  issues: ValidationIssue[];
}
export function serializeError(e: unknown): SerializedRenderError {
  if (e instanceof RenderError) return { code: e.code, message: e.message, issues: e.issues };
  return { code: "ENGINE_FAILED", message: e instanceof Error ? e.message : String(e), issues: [] };
}
