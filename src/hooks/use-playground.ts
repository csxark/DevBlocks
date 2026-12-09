import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PlaygroundBlock, PropValue } from "@devblocks/core";
import {
  getComponent,
  resolveTrustedRenderer,
  type CommunityArtifactManifest,
} from "@devblocks/registry";
import { defaultThemeId, getTheme } from "@devblocks/core";
import * as C from "@/playground/composition";

export const LIBRARY_KEY = "devblocks.compositions.v2";
const LEGACY_KEY = "devblocks.playground.v1";

function makeBlock(slug: string, themeId: string): PlaygroundBlock | null {
  const c = getComponent(slug);
  return c ? { id: C.newId(), slug, themeId, config: structuredClone(c.defaults) } : null;
}
const seedBlocks = () =>
  ["profile-hero", "skill-matrix", "project-showcase"]
    .map((s) => makeBlock(s, defaultThemeId))
    .filter((b): b is PlaygroundBlock => b !== null);
const known = (blocks: PlaygroundBlock[]) => blocks.filter((b) => getComponent(b.slug));

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}

/** Playground state: several saved compositions, undo/redo for the active one, persisted to localStorage after mount. */
export function usePlayground() {
  const [library, setLibrary] = useState<C.Library | null>(null);
  const [history, setHistory] = useState<C.History>(() => C.createHistory([]));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const historyRef = useRef(history);
  historyRef.current = history;

  useEffect(() => {
    let lib = C.parseLibrary(readJson(LIBRARY_KEY), readJson(LEGACY_KEY));
    if (!lib) {
      const c = C.makeComposition("My profile", seedBlocks());
      lib = { version: 2, activeId: c.id, compositions: [c] };
    }
    const active = lib.compositions.find((c) => c.id === lib.activeId)!;
    const blocks = known(active.blocks);
    setLibrary(lib);
    setHistory(C.createHistory(blocks));
    setSelectedId(blocks[0]?.id ?? null);
  }, []);

  // Keep the active composition in the library in sync with history, then persist.
  useEffect(() => {
    if (!library) return;
    const active = library.compositions.find((c) => c.id === library.activeId);
    if (active && active.blocks !== history.present) {
      setLibrary({
        ...library,
        compositions: library.compositions.map((c) =>
          c.id === library.activeId ? { ...c, blocks: history.present, updatedAt: Date.now() } : c,
        ),
      });
      return;
    }
    try {
      localStorage.setItem(LIBRARY_KEY, JSON.stringify(library));
    } catch {
      /* storage full or blocked */
    }
  }, [library, history.present]);

  const change = useCallback(
    (fn: (b: PlaygroundBlock[]) => PlaygroundBlock[], key: string | null = null) => {
      setHistory((h) => C.commit(h, fn(h.present), key));
    },
    [],
  );

  const blocks = history.present;
  const add = useCallback(
    (slug: string, themeId?: string) => {
      const b = makeBlock(
        slug,
        themeId ?? historyRef.current.present.at(-1)?.themeId ?? defaultThemeId,
      );
      if (!b) return;
      change((bs) => C.addBlock(bs, b));
      setSelectedId(b.id);
    },
    [change],
  );
  const addCommunityArtifact = useCallback(
    (manifest: CommunityArtifactManifest, themeOverride?: string) => {
      const fallbackTheme = themeOverride ?? manifest.defaultTheme ?? defaultThemeId;
      const newBlocks: PlaygroundBlock[] = [];
      if (manifest.type === "component-preset") {
        const target = resolveTrustedRenderer(manifest.renderer);
        if (!target) return 0;
        newBlocks.push({
          id: C.newId(),
          slug: target.meta.slug,
          themeId: getTheme(fallbackTheme).id,
          config: { ...structuredClone(target.defaults), ...structuredClone(manifest.props) },
          origin: {
            artifactId: manifest.id,
            version: manifest.version,
            registryId: manifest.origin.registryId,
            kind: "component-preset",
            presetProps: structuredClone(manifest.props),
          },
        });
      } else {
        for (const item of manifest.components) {
          const target = resolveTrustedRenderer(item.renderer);
          if (!target) continue;
          const itemTheme = themeOverride ?? item.theme ?? manifest.defaultTheme ?? defaultThemeId;
          newBlocks.push({
            id: C.newId(),
            slug: target.meta.slug,
            themeId: getTheme(itemTheme).id,
            config: { ...structuredClone(target.defaults), ...structuredClone(item.props) },
            origin: {
              artifactId: manifest.id,
              version: manifest.version,
              registryId: manifest.origin.registryId,
              kind: "composition",
              presetProps: structuredClone(item.props),
            },
          });
        }
      }
      if (!newBlocks.length) return 0;
      change((bs) => newBlocks.reduce((acc, blk) => C.addBlock(acc, blk), bs));
      setSelectedId(newBlocks[0]!.id);
      return newBlocks.length;
    },
    [change],
  );
  const remove = useCallback(
    (id: string) => {
      const bs = historyRef.current.present;
      change((x) => C.removeBlock(x, id));
      setSelectedId((s) => (s === id ? (bs.find((b) => b.id !== id)?.id ?? null) : s));
    },
    [change],
  );
  const duplicate = useCallback(
    (id: string) => {
      const copy = C.newId();
      change((bs) => C.duplicateBlock(bs, id, copy));
      setSelectedId(copy);
    },
    [change],
  );
  const move = useCallback(
    (id: string, dir: -1 | 1) => change((bs) => C.moveBlock(bs, id, dir)),
    [change],
  );
  const update = useCallback(
    (id: string, key: string, v: PropValue) =>
      change((bs) => C.setProp(bs, id, key, v), `${id}:${key}`),
    [change],
  );
  const clear = useCallback(
    (id: string, key: string) => change((bs) => C.clearProp(bs, id, key)),
    [change],
  );
  const reset = useCallback(
    (id: string) =>
      change((bs) => {
        const b = bs.find((x) => x.id === id);
        const base = b ? getComponent(b.slug)?.defaults : undefined;
        if (!base) return bs;
        const d = b?.origin?.presetProps ? { ...base, ...b.origin.presetProps } : base;
        return C.resetBlock(bs, id, d);
      }),
    [change],
  );
  const setTheme = useCallback(
    (id: string, t: string) => change((bs) => C.setBlockTheme(bs, id, t)),
    [change],
  );
  const setAllThemes = useCallback((t: string) => change((bs) => C.setAllThemes(bs, t)), [change]);
  const resetComposition = useCallback(() => {
    const s = seedBlocks();
    change(() => s);
    setSelectedId(s[0]?.id ?? null);
  }, [change]);
  const clearComposition = useCallback(() => {
    change(() => []);
    setSelectedId(null);
  }, [change]);
  const undo = useCallback(() => setHistory(C.undo), []);
  const redo = useCallback(() => setHistory(C.redo), []);

  // Compositions
  const switchTo = useCallback((id: string) => {
    setLibrary((lib) => {
      const target = lib?.compositions.find((c) => c.id === id);
      if (!lib || !target) return lib;
      const bs = known(target.blocks);
      setHistory(C.createHistory(bs));
      setSelectedId(bs[0]?.id ?? null);
      return { ...lib, activeId: id };
    });
  }, []);
  const createComposition = useCallback((name: string, from: PlaygroundBlock[] = []) => {
    const c = C.makeComposition(
      name,
      from.map((b) => ({ ...b, id: C.newId(), config: structuredClone(b.config) })),
    );
    setLibrary((lib) =>
      lib ? { ...lib, activeId: c.id, compositions: [...lib.compositions, c] } : lib,
    );
    setHistory(C.createHistory(c.blocks));
    setSelectedId(c.blocks[0]?.id ?? null);
  }, []);
  const renameComposition = useCallback((id: string, name: string) => {
    setLibrary((lib) =>
      lib
        ? {
            ...lib,
            compositions: lib.compositions.map((c) =>
              c.id === id ? { ...c, name: name.trim() || c.name } : c,
            ),
          }
        : lib,
    );
  }, []);
  const deleteComposition = useCallback((id: string) => {
    setLibrary((lib) => {
      if (!lib || lib.compositions.length <= 1) return lib;
      const rest = lib.compositions.filter((c) => c.id !== id);
      if (lib.activeId !== id) return { ...lib, compositions: rest };
      const next = rest[0]!;
      const bs = known(next.blocks);
      setHistory(C.createHistory(bs));
      setSelectedId(bs[0]?.id ?? null);
      return { ...lib, activeId: next.id, compositions: rest };
    });
  }, []);

  const selected = blocks.find((b) => b.id === selectedId) ?? null;
  const active = useMemo(
    () => library?.compositions.find((c) => c.id === library.activeId) ?? null,
    [library],
  );
  return {
    ready: library !== null,
    blocks,
    selectedId,
    selected,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    compositions: library?.compositions ?? [],
    active,
    add,
    addCommunityArtifact,
    remove,
    duplicate,
    move,
    update,
    clear,
    reset,
    setTheme,
    setAllThemes,
    select: setSelectedId,
    resetComposition,
    clearComposition,
    undo,
    redo,
    switchTo,
    createComposition,
    renameComposition,
    deleteComposition,
  };
}

export type PlaygroundApi = ReturnType<typeof usePlayground>;
