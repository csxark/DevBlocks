import { Link, useSearchParams } from "react-router";
import { PackageSearch, Search } from "lucide-react";
import { useEffect, useRef } from "react";
import { z } from "zod";
import { useDocumentMeta } from "@/application/DocumentHead";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ComponentCard } from "@/components/registry/ComponentCard";
import { categories, registry } from "@devblocks/registry";
import { filterComponents } from "@devblocks/registry";

const schema = z.object({
  q: z.string().default("").catch(""),
  category: z.string().default("all").catch("all"),
  sort: z.string().default("popular").catch("popular"),
});

type RegistrySearch = z.infer<typeof schema>;

export function RegistryPage() {
  useDocumentMeta({
    title: "Components — DevBlocks",
    description: "Browse developer components for GitHub READMEs and React.",
    ogType: "website",
    twitterCard: "summary",
  });
  const [searchParams, setSearchParams] = useSearchParams();
  const search = schema.parse(Object.fromEntries(searchParams.entries()));
  const latestSearchRef = useRef<RegistrySearch>(search);
  useEffect(() => {
    latestSearchRef.current = schema.parse(Object.fromEntries(searchParams.entries()));
  }, [searchParams]);
  const results = filterComponents(registry, search);
  const set = (patch: Partial<RegistrySearch>) => {
    const next = { ...latestSearchRef.current, ...patch };
    latestSearchRef.current = next;
    const params = new URLSearchParams();
    if (next.q) params.set("q", next.q);
    if (next.category && next.category !== "all") params.set("category", next.category);
    if (next.sort && next.sort !== "popular") params.set("sort", next.sort);
    setSearchParams(params, { replace: true });
  };
  const count = (cat: string) => registry.filter((c) => c.meta.category === cat).length;

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Components</h1>
          <p className="mt-2 text-muted-foreground">
            {registry.length} components · every block exports to SVG, Markdown and React.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/community">Explore Community Registry</Link>
        </Button>
      </div>

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)_auto] gap-3">
        <div className="relative">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search components"
            placeholder="Search by name, tag or category…"
            value={search.q}
            onChange={(e) => set({ q: e.target.value })}
            className="h-10 pl-9"
          />
        </div>
        <Select value={search.sort} onValueChange={(v) => set({ sort: v })}>
          <SelectTrigger className="h-10 w-40" aria-label="Sort">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="popular">Most popular</SelectItem>
            <SelectItem value="newest">Newest</SelectItem>
            <SelectItem value="name">Name A–Z</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Categories">
        {["all", ...categories].map((cat) => {
          const active = search.category === cat;
          const n = cat === "all" ? registry.length : count(cat);
          return (
            <button
              key={cat}
              onClick={() => set({ category: cat })}
              aria-pressed={active}
              className={`rounded-full border px-3 py-1 text-xs transition-colors ${active ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground"}`}
            >
              {cat === "all" ? "All" : cat} <span className="opacity-60">{n}</span>
            </button>
          );
        })}
      </div>

      {results.length === 0 ? (
        <div className="mt-16 flex flex-col items-center rounded-xl border border-dashed py-16 text-center">
          <PackageSearch className="size-8 text-muted-foreground" />
          <p className="mt-3 font-medium">No components match</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {search.category !== "all" && count(search.category) === 0
              ? `Nothing in ${search.category} yet. Community components are coming.`
              : "Try a different search or category."}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => set({ q: "", category: "all" })}
          >
            Clear filters
          </Button>
        </div>
      ) : (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {results.map((c) => (
            <ComponentCard key={c.meta.slug} component={c} />
          ))}
        </div>
      )}

      <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-6">
        <div>
          <h2 className="font-semibold">Community Presets &amp; Compositions</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Explore declarative community presets and multi-block compositions built on these eight
            trusted renderers.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/community/submit">Contribute manifest</Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/community">Browse Community Registry</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
