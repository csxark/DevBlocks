import type { ComponentConfiguration } from "./types.ts";

export const str = (c: ComponentConfiguration, k: string, f = ""): string => {
  const v = c[k];
  return typeof v === "string" ? v : f;
};
export const num = (c: ComponentConfiguration, k: string, f = 0): number => {
  const v = c[k];
  return typeof v === "number" && Number.isFinite(v) ? v : f;
};
export const bool = (c: ComponentConfiguration, k: string, f = false): boolean => {
  const v = c[k];
  return typeof v === "boolean" ? v : f;
};
export const list = (c: ComponentConfiguration, k: string): string[] => {
  const v = c[k];
  return Array.isArray(v) ? v.filter((s) => s.trim().length > 0) : [];
};

/** Deterministic string hash used for mock statistics. */
export function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const formatCount = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));
