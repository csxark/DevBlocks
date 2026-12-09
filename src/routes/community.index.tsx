import { Link, useNavigate, useSearchParams } from "react-router";
import { Globe, PackageSearch, Plus, RefreshCw, Search, Shield, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { useDocumentMeta } from "@/application/DocumentHead";
import { CommunityArtifactCard } from "@/components/community/CommunityArtifactCard";
import { ComponentCard } from "@/components/registry/ComponentCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  addRemoteRegistrySource,
  getAvailableCommunityArtifacts,
  installCommunityManifest,
  refreshRemoteRegistries,
  removeRemoteRegistrySource,
  resolveCommunityManifest,
  useCommunityStore,
} from "@/community/store";
import { themes } from "@devblocks/core";
import {
  categories,
  filterComponents,
  filterDiscoveredArtifacts,
  registry,
  resolveSampleArtifact,
  type DiscoveredArtifact,
} from "@devblocks/registry";

const schema = z.object({
  q: z.string().default("").catch(""),
  category: z.string().default("all").catch("all"),
  theme: z.string().default("all").catch("all"),
  type: z.enum(["all", "component-preset", "composition", "built-in"]).default("all").catch("all"),
  sort: z.enum(["name", "version", "id"]).default("name").catch("name"),
  page: z.coerce.number().int().min(1).default(1).catch(1),
});

type CommunitySearch = z.infer<typeof schema>;

function buildCommunitySearchParams(next: CommunitySearch): URLSearchParams {
  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  if (next.category && next.category !== "all") params.set("category", next.category);
  if (next.theme && next.theme !== "all") params.set("theme", next.theme);
  if (next.type && next.type !== "all") params.set("type", next.type);
  if (next.sort && next.sort !== "name") params.set("sort", next.sort);
  if (next.page && next.page > 1) params.set("page", String(next.page));
  return params;
}

export function CommunityGalleryPage() {
  useDocumentMeta({
    title: "Community Registry — DevBlocks",
    description: "Discover declarative DevBlocks component presets and compositions.",
    ogType: "website",
    twitterCard: "summary",
  });
  const [searchParams, setSearchParams] = useSearchParams();
  const search = schema.parse(Object.fromEntries(searchParams.entries()));
  const latestSearchRef = useRef<CommunitySearch>(search);
  const navigate = useNavigate();
  const store = useCommunityStore();

  useEffect(() => {
    latestSearchRef.current = schema.parse(Object.fromEntries(searchParams.entries()));
  }, [searchParams]);

  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [adding, setAdding] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [sourceError, setSourceError] = useState<string | null>(null);

  const set = (patch: Partial<CommunitySearch>) => {
    const next = { ...latestSearchRef.current, page: 1, ...patch };
    latestSearchRef.current = next;
    setSearchParams(buildCommunitySearchParams(next), { replace: true });
  };

  const allCommunity = getAvailableCommunityArtifacts();
  const communityPage =
    search.type === "built-in"
      ? { items: [], total: 0, page: 1, pageSize: 12, totalPages: 1 }
      : filterDiscoveredArtifacts(allCommunity, {
          q: search.q,
          category: search.category,
          theme: search.theme,
          type: search.type === "all" ? "all" : search.type,
          sort: search.sort,
          page: search.page,
          pageSize: 12,
        });

  const builtInResults =
    search.type === "all" || search.type === "built-in"
      ? filterComponents(registry, { q: search.q, category: search.category, sort: "name" })
      : [];

  const handleUseArtifact = async (item: DiscoveredArtifact) => {
    const resolved = await resolveCommunityManifest(item.entry.id);
    if (!resolved.ok) {
      toast.error(resolved.error);
      return;
    }
    const inst = installCommunityManifest(
      resolved.manifest,
      resolved.sha256,
      resolved.registrySource,
    );
    if (!inst.ok) {
      toast.error(inst.error);
      return;
    }
    const theme = search.theme !== "all" ? search.theme : resolved.manifest.defaultTheme;
    toast.success(`Installed ${resolved.manifest.name}`);
    navigate(
      `/playground?${new URLSearchParams({ community: resolved.manifest.id, theme }).toString()}`,
    );
  };

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    setSourceError(null);
    setAdding(true);
    try {
      const res = await addRemoteRegistrySource(newName, newUrl);
      if (!res.ok) {
        setSourceError(res.error);
        return;
      }
      toast.success(
        `Added registry "${res.source.name}" (${res.source.index?.artifactCount ?? 0} artifacts)`,
      );
      setNewName("");
      setNewUrl("");
    } finally {
      setAdding(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const { failed } = await refreshRemoteRegistries();
      if (failed.length) {
        toast.warning(
          `Failed to refresh: ${failed.join(", ")}. Cached entries kept where available.`,
        );
      } else {
        toast.success("Refreshed registry indexes");
      }
    } finally {
      setRefreshing(false);
    }
  };

  const staleRegistries = store.registries.filter((r) => r.stale || r.error);

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <p className="font-mono text-xs uppercase tracking-widest text-primary">
              Community Registry
            </p>
            <Badge variant="outline" className="gap-1 text-[10px]">
              <Shield className="size-3 text-primary" aria-hidden /> Declarative only · No remote JS
            </Badge>
          </div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            Community presets &amp; compositions
          </h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Discover validated component presets and multi-block compositions that render strictly
            through DevBlocks&apos; eight trusted built-in renderers.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Dialog open={sourcesOpen} onOpenChange={setSourcesOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                <Globe className="size-4" /> Registry sources ({store.registries.length + 1})
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Configured Registry Sources</DialogTitle>
                <DialogDescription>
                  Static HTTPS JSON registries only. Remote manifests are schema-validated and
                  hash-checked against their index; no code is executed and no tokens are sent.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="rounded-lg border bg-muted/40 p-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">DevBlocks Sample Registry (Local Examples)</span>
                    <Badge variant="secondary">Built-in · Offline</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Contains local development sample presets and compositions. Not a published
                    community marketplace.
                  </p>
                </div>

                {store.registries.map((r) => (
                  <div key={r.url} className="rounded-lg border p-3 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{r.name}</p>
                        <p className="truncate font-mono text-xs text-muted-foreground">{r.url}</p>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Remove ${r.name}`}
                        onClick={() => {
                          removeRemoteRegistrySource(r.url);
                          toast(`Removed ${r.name}`);
                        }}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {r.index ? `${r.index.artifactCount} artifacts` : "Unavailable"}
                      {r.stale ? " · Stale cache" : ""}
                      {r.error ? ` · ${r.error}` : ""}
                    </p>
                  </div>
                ))}

                {store.registries.length > 0 && (
                  <Button variant="outline" size="sm" onClick={handleRefresh} disabled={refreshing}>
                    <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
                    indexes
                  </Button>
                )}

                <form onSubmit={handleAddSource} className="space-y-3 border-t pt-3">
                  <p className="text-sm font-medium">Add HTTPS Registry</p>
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-name">Alias</Label>
                    <Input
                      id="reg-name"
                      placeholder="my-team"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-url">Registry Index URL (HTTPS)</Label>
                    <Input
                      id="reg-url"
                      placeholder="https://example.org/registry.json"
                      value={newUrl}
                      onChange={(e) => setNewUrl(e.target.value)}
                      required
                    />
                  </div>
                  {sourceError && (
                    <p role="alert" className="text-xs text-destructive">
                      {sourceError}
                    </p>
                  )}
                  <Button type="submit" size="sm" disabled={adding}>
                    <Plus className="size-3.5" /> {adding ? "Validating…" : "Add registry"}
                  </Button>
                </form>
              </div>
            </DialogContent>
          </Dialog>

          <Button asChild size="sm">
            <Link to="/community/submit">Submit manifest</Link>
          </Button>
        </div>
      </div>

      <div className="mt-6 rounded-lg border bg-card/70 px-4 py-3 text-xs text-muted-foreground">
        <strong className="text-foreground">Local Examples Notice:</strong> Sample entries bundled
        with this build are local development examples for testing presets and compositions — they
        are not published third-party packages. Installed community artifacts remain cached locally
        and continue rendering offline.
      </div>

      {staleRegistries.length > 0 && (
        <div
          role="status"
          className="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
        >
          One or more configured registries are currently unavailable (
          {staleRegistries.map((r) => r.name).join(", ")}). Showing cached entries where available.
        </div>
      )}

      <div className="mt-6 grid gap-3 md:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
        <div className="relative">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search community artifacts"
            placeholder="Search presets, compositions, renderers, keywords…"
            value={search.q}
            onChange={(e) => set({ q: e.target.value })}
            className="h-10 pl-9"
          />
        </div>
        <Select
          value={search.type}
          onValueChange={(v) => set({ type: v as CommunitySearch["type"] })}
        >
          <SelectTrigger className="h-10 w-44" aria-label="Artifact type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All artifact types</SelectItem>
            <SelectItem value="component-preset">Community presets</SelectItem>
            <SelectItem value="composition">Community compositions</SelectItem>
            <SelectItem value="built-in">Built-in renderers</SelectItem>
          </SelectContent>
        </Select>
        <Select value={search.theme} onValueChange={(v) => set({ theme: v })}>
          <SelectTrigger className="h-10 w-44" aria-label="Theme filter">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All themes</SelectItem>
            {themes.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={search.sort}
          onValueChange={(v) => set({ sort: v as CommunitySearch["sort"] })}
        >
          <SelectTrigger className="h-10 w-36" aria-label="Sort artifacts">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="name">Name A–Z</SelectItem>
            <SelectItem value="version">Version</SelectItem>
            <SelectItem value="id">Artifact ID</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Community categories">
        {["all", ...categories].map((cat) => {
          const active = search.category === cat;
          return (
            <button
              key={cat}
              onClick={() => set({ category: cat })}
              aria-pressed={active}
              className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {cat === "all" ? "All" : cat}
            </button>
          );
        })}
      </div>

      {communityPage.items.length === 0 && builtInResults.length === 0 ? (
        <div className="mt-12 flex flex-col items-center rounded-xl border border-dashed py-16 text-center">
          <PackageSearch className="size-8 text-muted-foreground" />
          <p className="mt-3 font-medium">No matching artifacts</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Try adjusting your search query, theme, or artifact type filter.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => set({ q: "", category: "all", theme: "all", type: "all" })}
          >
            Clear filters
          </Button>
        </div>
      ) : (
        <div className="mt-8 space-y-12">
          {communityPage.items.length > 0 && (
            <section aria-labelledby="community-artifacts-heading">
              <div className="flex items-center justify-between">
                <h2 id="community-artifacts-heading" className="text-lg font-semibold">
                  Community Artifacts ({communityPage.total})
                </h2>
                {communityPage.totalPages > 1 && (
                  <div className="flex items-center gap-2 text-xs">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={communityPage.page <= 1}
                      onClick={() => {
                        const next = { ...latestSearchRef.current, page: communityPage.page - 1 };
                        latestSearchRef.current = next;
                        setSearchParams(buildCommunitySearchParams(next), { replace: true });
                      }}
                    >
                      Previous
                    </Button>
                    <span>
                      Page {communityPage.page} of {communityPage.totalPages}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={communityPage.page >= communityPage.totalPages}
                      onClick={() => {
                        const next = { ...latestSearchRef.current, page: communityPage.page + 1 };
                        latestSearchRef.current = next;
                        setSearchParams(buildCommunitySearchParams(next), { replace: true });
                      }}
                    >
                      Next
                    </Button>
                  </div>
                )}
              </div>
              <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {communityPage.items.map((item) => {
                  const installed = store.installed.find(
                    (i) => i.manifest.id === item.entry.id,
                  )?.manifest;
                  const sample =
                    installed ??
                    (item.entry.sample ? resolveSampleArtifact(item.entry.id) : undefined);
                  return (
                    <CommunityArtifactCard
                      key={`${item.registryId}:${item.entry.id}`}
                      item={item}
                      manifest={sample}
                      themeId={search.theme}
                      onInstall={handleUseArtifact}
                    />
                  );
                })}
              </div>
            </section>
          )}

          {builtInResults.length > 0 && (
            <section aria-labelledby="builtin-renderers-heading">
              <div className="flex items-center gap-2">
                <h2 id="builtin-renderers-heading" className="text-lg font-semibold">
                  Built-in Trusted Renderers ({builtInResults.length})
                </h2>
                <Badge variant="secondary">Core Trusted Implementations</Badge>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Every community preset and composition renders through one or more of these eight
                built-in renderers.
              </p>
              <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {builtInResults.map((c) => (
                  <ComponentCard
                    key={c.meta.slug}
                    component={c}
                    themeId={search.theme !== "all" ? search.theme : "github-dark"}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
