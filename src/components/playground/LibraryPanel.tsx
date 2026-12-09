import { ArrowDown, ArrowUp, Plus, Search } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useInstalledCommunity } from "@/community/store";
import { getComponent, registry, type CommunityArtifactManifest } from "@devblocks/registry";
import { filterComponents } from "@devblocks/registry";
import type { PlaygroundBlock } from "@devblocks/core";

interface Props {
  blocks: PlaygroundBlock[];
  selectedId: string | null;
  onAdd: (slug: string) => void;
  onAddCommunity?: ((manifest: CommunityArtifactManifest) => void) | undefined;
  onSelect: (id: string) => void;
  onMove: (id: string, dir: -1 | 1) => void;
}

export function LibraryPanel({
  blocks,
  selectedId,
  onAdd,
  onAddCommunity,
  onSelect,
  onMove,
}: Props) {
  const [q, setQ] = useState("");
  const installedCommunity = useInstalledCommunity();
  const filteredCommunity = installedCommunity.filter((item) => {
    const query = q.trim().toLowerCase();
    if (!query) return true;
    const m = item.manifest;
    return `${m.name} ${m.id} ${m.category} ${m.keywords.join(" ")}`.toLowerCase().includes(query);
  });
  const results = filterComponents(registry, { q, category: "all", sort: "name" });
  const grouped = results.reduce<Record<string, typeof results>>((acc, c) => {
    (acc[c.meta.category] ??= []).push(c);
    return acc;
  }, {});
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b p-3">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Composition
        </h2>
        {blocks.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">No blocks yet. Add one below.</p>
        ) : (
          <ol className="space-y-1">
            {blocks.map((b, i) => (
              <li
                key={b.id}
                className={`group flex items-center gap-1 rounded-md pr-1 ${b.id === selectedId ? "bg-accent" : "hover:bg-accent/50"}`}
              >
                <button
                  onClick={() => onSelect(b.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 px-2 py-2.5 text-left text-sm md:py-1.5"
                  aria-current={b.id === selectedId}
                >
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="truncate">{getComponent(b.slug)?.meta.name}</span>
                </button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-8 md:size-6"
                  aria-label="Move up"
                  disabled={i === 0}
                  onClick={() => onMove(b.id, -1)}
                >
                  <ArrowUp className="size-3" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-8 md:size-6"
                  aria-label="Move down"
                  disabled={i === blocks.length - 1}
                  onClick={() => onMove(b.id, 1)}
                >
                  <ArrowDown className="size-3" />
                </Button>
              </li>
            ))}
          </ol>
        )}
      </div>
      <div className="p-3 pb-0">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Library
        </h2>
        <div className="relative">
          <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search library"
            placeholder="Search…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="h-8 pl-8 text-sm"
          />
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {filteredCommunity.length > 0 && onAddCommunity && (
          <div className="mb-4">
            <p className="mb-1 px-1 text-[11px] font-medium text-primary">Community (Installed)</p>
            {filteredCommunity.map((item) => (
              <button
                key={item.manifest.id}
                onClick={() => onAddCommunity(item.manifest)}
                className="group flex w-full items-center justify-between gap-2 rounded-md px-2 py-2.5 text-left text-sm hover:bg-accent md:py-1.5"
                aria-label={`Add ${item.manifest.name}`}
              >
                <span className="truncate">{item.manifest.name}</span>
                <Plus className="size-3.5 shrink-0 text-muted-foreground group-hover:text-primary" />
              </button>
            ))}
          </div>
        )}
        {results.length === 0 && filteredCommunity.length === 0 && (
          <p className="text-sm text-muted-foreground">No components found.</p>
        )}
        {Object.entries(grouped).map(([cat, items]) => (
          <div key={cat} className="mb-3">
            <p className="mb-1 px-1 text-[11px] text-muted-foreground">{cat}</p>
            {items.map((c) => (
              <button
                key={c.meta.slug}
                onClick={() => onAdd(c.meta.slug)}
                className="group flex w-full items-center justify-between gap-2 rounded-md px-2 py-2.5 text-left text-sm hover:bg-accent md:py-1.5"
                aria-label={`Add ${c.meta.name}`}
              >
                <span className="truncate">{c.meta.name}</span>
                <Plus className="size-3.5 shrink-0 text-muted-foreground group-hover:text-primary" />
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
