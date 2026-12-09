import { z } from "zod";
import type { ComponentInstance, PlaygroundBlock, PropValue } from "@devblocks/core";

/** Pure, serialisable composition logic. The React hook only wires these to state and storage. */
export interface Composition {
  id: string;
  name: string;
  blocks: PlaygroundBlock[];
  updatedAt: number;
}
export interface Library {
  version: 2;
  activeId: string;
  compositions: Composition[];
}

export const newId = (prefix = "b") =>
  `${prefix}${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;

// ---------- block operations ----------
export function addBlock(blocks: PlaygroundBlock[], block: PlaygroundBlock): PlaygroundBlock[] {
  return [...blocks, block];
}
export const removeBlock = (blocks: PlaygroundBlock[], id: string) =>
  blocks.filter((b) => b.id !== id);
export function duplicateBlock(
  blocks: PlaygroundBlock[],
  id: string,
  copyId: string,
): PlaygroundBlock[] {
  const i = blocks.findIndex((b) => b.id === id);
  const src = blocks[i];
  if (!src) return blocks;
  const out = [...blocks];
  out.splice(i + 1, 0, { ...src, id: copyId, config: structuredClone(src.config) });
  return out;
}
export function moveBlock(blocks: PlaygroundBlock[], id: string, dir: -1 | 1): PlaygroundBlock[] {
  const i = blocks.findIndex((b) => b.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= blocks.length) return blocks;
  const out = [...blocks];
  const [b] = out.splice(i, 1);
  if (b) out.splice(j, 0, b);
  return out;
}
const patch = (
  blocks: PlaygroundBlock[],
  id: string,
  fn: (b: PlaygroundBlock) => PlaygroundBlock,
) => blocks.map((b) => (b.id === id ? fn(b) : b));
export const setProp = (blocks: PlaygroundBlock[], id: string, key: string, value: PropValue) =>
  patch(blocks, id, (b) => ({ ...b, config: { ...b.config, [key]: value } }));
/** Removes an override so a bound property follows the profile again. */
export const clearProp = (blocks: PlaygroundBlock[], id: string, key: string) =>
  patch(blocks, id, (b) => {
    const config = { ...b.config };
    delete config[key];
    return { ...b, config };
  });
export const resetBlock = (
  blocks: PlaygroundBlock[],
  id: string,
  defaults: PlaygroundBlock["config"],
) => patch(blocks, id, (b) => ({ ...b, config: structuredClone(defaults) }));
export const setBlockTheme = (blocks: PlaygroundBlock[], id: string, themeId: string) =>
  patch(blocks, id, (b) => ({ ...b, themeId }));
export const setAllThemes = (blocks: PlaygroundBlock[], themeId: string) =>
  blocks.map((b) => ({ ...b, themeId }));

// ---------- undo / redo ----------
export interface History {
  past: PlaygroundBlock[][];
  present: PlaygroundBlock[];
  future: PlaygroundBlock[][];
  lastKey: string | null;
  lastAt: number;
}
const LIMIT = 100;
const COALESCE_MS = 800;

export const createHistory = (present: PlaygroundBlock[]): History => ({
  past: [],
  present,
  future: [],
  lastKey: null,
  lastAt: 0,
});

/**
 * Records a change. Consecutive edits with the same `key` within 800 ms (typing in one field)
 * merge into one undo step.
 */
export function commit(
  h: History,
  next: PlaygroundBlock[],
  key: string | null = null,
  now = Date.now(),
): History {
  if (next === h.present) return h;
  const merge = key !== null && key === h.lastKey && now - h.lastAt < COALESCE_MS;
  return {
    past: merge ? h.past : [...h.past, h.present].slice(-LIMIT),
    present: next,
    future: [],
    lastKey: key,
    lastAt: now,
  };
}
export function undo(h: History): History {
  const prev = h.past[h.past.length - 1];
  if (!prev) return h;
  return {
    past: h.past.slice(0, -1),
    present: prev,
    future: [h.present, ...h.future],
    lastKey: null,
    lastAt: 0,
  };
}
export function redo(h: History): History {
  const next = h.future[0];
  if (!next) return h;
  return {
    past: [...h.past, h.present],
    present: next,
    future: h.future.slice(1),
    lastKey: null,
    lastAt: 0,
  };
}

// ---------- portable JSON ----------
export const toInstances = (blocks: PlaygroundBlock[]): ComponentInstance[] =>
  blocks.map((b, order) => ({
    componentId: b.slug,
    instanceId: b.id,
    props: b.config,
    theme: b.themeId,
    order,
  }));
export const fromInstances = (items: ComponentInstance[]): PlaygroundBlock[] =>
  [...items]
    .sort((a, b) => a.order - b.order)
    .map((i) => ({ id: i.instanceId, slug: i.componentId, themeId: i.theme, config: i.props }));

const propValue = z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]);
const originSchema = z.object({
  artifactId: z.string(),
  version: z.string(),
  registryId: z.string(),
  kind: z.enum(["component-preset", "composition"]),
  presetProps: z.record(z.string(), propValue).optional(),
});
const blockSchema = z.object({
  id: z.string(),
  slug: z.string(),
  themeId: z.string(),
  config: z.record(z.string(), propValue),
  origin: originSchema.optional(),
});
const librarySchema = z.object({
  version: z.literal(2),
  activeId: z.string(),
  compositions: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        blocks: z.array(blockSchema),
        updatedAt: z.number(),
      }),
    )
    .min(1),
});
const legacySchema = z.object({ blocks: z.array(blockSchema) });

export function makeComposition(
  name: string,
  blocks: PlaygroundBlock[] = [],
  id = newId("c"),
): Composition {
  return { id, name, blocks, updatedAt: Date.now() };
}

/** Parses stored data, migrating the Phase 1 single-composition format. Returns null when unusable. */
export function parseLibrary(raw: unknown, legacy?: unknown): Library | null {
  const r = librarySchema.safeParse(raw);
  if (r.success) {
    const lib = r.data as Library;
    return lib.compositions.some((c) => c.id === lib.activeId)
      ? lib
      : { ...lib, activeId: lib.compositions[0]!.id };
  }
  const l = legacySchema.safeParse(legacy);
  if (l.success) {
    // Phase 1 stored full configs filled with sample identity data; keep layout and theme, drop the values.
    const c = makeComposition(
      "My profile",
      l.data.blocks.map((b) => ({ ...b, config: {} })),
    );
    return { version: 2, activeId: c.id, compositions: [c] };
  }
  return null;
}
