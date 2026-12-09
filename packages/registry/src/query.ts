import type { RegistryComponent } from "@devblocks/core";

export type SortKey = "popular" | "name" | "newest";

export function filterComponents(
  list: RegistryComponent[],
  opts: { q: string; category: string; sort: string },
): RegistryComponent[] {
  const q = opts.q.trim().toLowerCase();
  const out = list.filter((c) => {
    if (opts.category !== "all" && c.meta.category !== opts.category) return false;
    if (!q) return true;
    const hay = [c.meta.name, c.meta.description, c.meta.category, ...c.meta.tags]
      .join(" ")
      .toLowerCase();
    return q.split(/\s+/).every((w) => hay.includes(w));
  });
  const sorted = [...out];
  if (opts.sort === "name") sorted.sort((a, b) => a.meta.name.localeCompare(b.meta.name));
  else if (opts.sort === "newest")
    sorted.sort((a, b) => b.meta.addedAt.localeCompare(a.meta.addedAt));
  else sorted.sort((a, b) => b.meta.popularity - a.meta.popularity);
  return sorted;
}
