import { Link, createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, Copy, RotateCcw, ShieldCheck, SlidersHorizontal, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CodeBlock } from "@/components/editor/CodeBlock";
import { CodeTabs } from "@/components/editor/CodeTabs";
import { PropertyField } from "@/components/playground/PropertyField";
import { ComponentPreview, PreviewStage } from "@/components/preview/ComponentPreview";
import { ThemePicker } from "@/components/preview/ThemePicker";
import { FormatBadges } from "@/components/registry/FormatBadges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  findCommunityManifestSync,
  installCommunityManifest,
  resolveCommunityManifest,
  uninstallCommunityManifest,
  useCommunityStore,
} from "@/community/store";
import { copyText } from "@/lib/clipboard";
import { useProfile } from "@/profile/store";
import { getTheme, pascal, propToJsx, resolveConfig, type ComponentConfiguration } from "@devblocks/core";
import {
  INTEGRITY_NOTE,
  evaluateCompatibility,
  resolveSampleArtifact,
  resolveTrustedRenderer,
  serializeManifestCanonical,
  sha256Hex,
  type CommunityArtifactManifest,
} from "@devblocks/registry";

export const Route = createFileRoute("/community/$artifactId")({
  loader: ({ params }) => {
    const syncFound = resolveSampleArtifact(params.artifactId) ?? findCommunityManifestSync(params.artifactId);
    return {
      artifactId: params.artifactId,
      initialName: syncFound?.name ?? params.artifactId,
      initialDescription: syncFound?.description ?? "Community DevBlocks artifact",
    };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.initialName ?? "Artifact"} — Community — DevBlocks` },
      { name: "description", content: loaderData?.initialDescription ?? "Community DevBlocks artifact" },
    ],
  }),
  notFoundComponent: () => (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-2xl font-semibold">Community artifact not found</h1>
      <p className="mt-2 text-muted-foreground">It may have been removed from your configured registries.</p>
      <Button asChild className="mt-6">
        <Link to="/community">Back to community gallery</Link>
      </Button>
    </div>
  ),
  component: CommunityDetailPage,
});

function CommunityDetailPage() {
  const { artifactId } = Route.useLoaderData();
  const navigate = useNavigate();
  const store = useCommunityStore();
  const profile = useProfile();

  const [manifest, setManifest] = useState<CommunityArtifactManifest | null>(() => findCommunityManifestSync(artifactId) ?? null);
  const [sha256, setSha256] = useState<string>(() => (manifest ? sha256Hex(serializeManifestCanonical(manifest)) : ""));
  const [registrySource, setRegistrySource] = useState<string>("local://devblocks-examples");
  const [stale, setStale] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!manifest);

  const [themeId, setThemeId] = useState<string>(manifest?.defaultTheme ?? "github-dark");
  const [presetProps, setPresetProps] = useState<ComponentConfiguration>(() =>
    manifest?.type === "component-preset" ? structuredClone(manifest.props) : {},
  );

  useEffect(() => {
    let active = true;
    setError(null);
    const hadSync = !!findCommunityManifestSync(artifactId);
    if (!hadSync) setLoading(true);
    resolveCommunityManifest(artifactId).then((res) => {
      if (!active) return;
      setLoading(false);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setManifest((prev) => {
        if (!prev || prev.id !== res.manifest.id) {
          setThemeId(res.manifest.defaultTheme);
          if (res.manifest.type === "component-preset") {
            setPresetProps(structuredClone(res.manifest.props));
          }
        }
        return res.manifest;
      });
      setSha256(res.sha256);
      setRegistrySource(res.registrySource);
      setStale(res.stale);
    });
    return () => {
      active = false;
    };
  }, [artifactId]);

  if (loading && !manifest) {
    return (
      <div className="mx-auto max-w-[1400px] px-4 py-16 text-sm text-muted-foreground sm:px-6">
        Loading validated manifest…
      </div>
    );
  }

  if (error || !manifest) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-2xl font-semibold">Artifact unavailable</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error ?? "Could not resolve this community artifact."}</p>
        <Button asChild className="mt-6">
          <Link to="/community">Back to community gallery</Link>
        </Button>
      </div>
    );
  }

  const installedEntry = store.installed.find((i) => i.manifest.id === manifest.id);
  const renderers = manifest.type === "component-preset" ? [manifest.renderer] : manifest.components.map((c) => c.renderer);
  const compat = evaluateCompatibility(manifest.compatibility, renderers);
  const theme = getTheme(themeId);
  const installCmd = `npx devblocks add community:${manifest.id}`;

  const primaryBuiltIn =
    manifest.type === "component-preset" ? resolveTrustedRenderer(manifest.renderer) : undefined;

  const handleInstallAndOpen = () => {
    const res = installCommunityManifest(manifest, sha256, registrySource);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`Installed ${manifest.name}`);
    navigate({ to: "/playground", search: { community: manifest.id, theme: themeId } });
  };

  const compositionReactExample =
    manifest.type === "composition"
      ? [
          `import { ${[...new Set(manifest.components.map((c) => pascal(c.renderer)))].join(", ")} } from "@devblocks/react";`,
          ``,
          `export function ${pascal(manifest.slug)}() {`,
          `  return (`,
          `    <>`,
          ...manifest.components.map((c) => {
            const comp = resolveTrustedRenderer(c.renderer);
            const resolved = comp ? resolveConfig(comp, c.props, profile) : c.props;
            const propsStr = Object.entries(resolved)
              .filter(([, v]) => v !== "")
              .map(([k, v]) => `        ${propToJsx(k, v)}`)
              .join("\n");
            return `      <${pascal(c.renderer)}\n        theme="${c.theme ?? themeId}"\n${propsStr}\n      />`;
          }),
          `    </>`,
          `  );`,
          `}`,
        ].join("\n")
      : "";

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6">
      <Link to="/community" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Community Registry
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs uppercase tracking-widest text-primary">{manifest.category}</span>
            <Badge variant="secondary">{manifest.type}</Badge>
            {manifest.sample && <Badge variant="outline">Local Example</Badge>}
            {stale && <Badge variant="outline">Cached offline copy</Badge>}
            <Badge variant="outline" className="gap-1">
              <ShieldCheck className="size-3 text-primary" aria-hidden /> Trusted renderer
            </Badge>
          </div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">{manifest.name}</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">{manifest.description}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {installedEntry && (
            <Button
              variant="outline"
              onClick={() => {
                uninstallCommunityManifest(manifest.id);
                toast(`Removed ${manifest.name} from workspace`);
              }}
            >
              <Trash2 className="size-4" /> Uninstall
            </Button>
          )}
          <Button onClick={handleInstallAndOpen} disabled={!compat.compatible}>
            {installedEntry ? <CheckCircle2 className="size-4" /> : <SlidersHorizontal className="size-4" />}
            {installedEntry ? "Open in playground" : "Install & open in playground"}
          </Button>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-8">
          <PreviewStage className="grid min-h-80 place-items-center p-6 sm:p-10">
            {manifest.type === "component-preset" && primaryBuiltIn ? (
              <div className="w-full max-w-xl">
                <ComponentPreview component={primaryBuiltIn} config={presetProps} theme={theme} />
              </div>
            ) : (
              <div className="w-full max-w-xl space-y-3">
                {manifest.type === "composition" &&
                  manifest.components.map((item, idx) => {
                    const comp = resolveTrustedRenderer(item.renderer);
                    if (!comp) return null;
                    return (
                      <ComponentPreview
                        key={`${item.renderer}-${idx}`}
                        component={comp}
                        config={item.props}
                        theme={getTheme(item.theme ?? themeId)}
                      />
                    );
                  })}
              </div>
            )}
          </PreviewStage>

          <section>
            <h2 className="text-lg font-semibold">CLI Installation</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Installs the validated declarative manifest and pins its SHA-256 hash in <code className="font-mono">devblocks.lock.json</code>. No remote scripts are executed.
            </p>
            <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border bg-code-bg px-4 py-3 font-mono text-sm">
              <span className="truncate">
                <span className="text-primary">$</span> {installCmd}
              </span>
              <Button size="sm" variant="ghost" className="h-7 shrink-0" aria-label="Copy install command" onClick={() => copyText(installCmd, "Copied install command")}>
                <Copy className="size-3.5" />
              </Button>
            </div>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold">Exports &amp; Manifest</h2>
            {manifest.type === "component-preset" && primaryBuiltIn ? (
              <div className="space-y-4">
                <CodeTabs component={primaryBuiltIn} config={presetProps} theme={theme} />
                <CodeBlock code={serializeManifestCanonical(manifest)} filename={`${manifest.slug}.manifest.json`} mime="application/json" maxHeight={260} />
              </div>
            ) : (
              <Tabs defaultValue="react">
                <TabsList>
                  <TabsTrigger value="react">React Example</TabsTrigger>
                  <TabsTrigger value="manifest">Manifest JSON</TabsTrigger>
                </TabsList>
                <TabsContent value="react" className="space-y-3">
                  <CodeBlock code={compositionReactExample} filename={`${manifest.slug}.tsx`} />
                </TabsContent>
                <TabsContent value="manifest" className="space-y-3">
                  <CodeBlock code={serializeManifestCanonical(manifest)} filename={`${manifest.slug}.manifest.json`} mime="application/json" maxHeight={320} />
                </TabsContent>
              </Tabs>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <div className="rounded-xl border bg-card p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Theme &amp; Preview</h2>
              {manifest.type === "component-preset" && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7"
                  onClick={() => {
                    setThemeId(manifest.defaultTheme);
                    setPresetProps(structuredClone(manifest.props));
                  }}
                >
                  <RotateCcw className="size-3.5" /> Reset
                </Button>
              )}
            </div>
            <div className="mt-4 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="community-detail-theme" className="text-sm">
                  Theme
                </label>
                <ThemePicker id="community-detail-theme" value={themeId} onChange={setThemeId} />
              </div>
              {manifest.type === "component-preset" &&
                primaryBuiltIn?.properties.map((p) => (
                  <PropertyField
                    key={p.key}
                    idPrefix="community-detail"
                    prop={p}
                    value={presetProps[p.key]}
                    onChange={(v) => setPresetProps((prev) => ({ ...prev, [p.key]: v }))}
                  />
                ))}
            </div>
          </div>

          <div className="rounded-xl border bg-card p-4 text-sm">
            <h2 className="font-semibold">Manifest Metadata</h2>
            <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2">
              <dt className="text-muted-foreground">Artifact ID</dt>
              <dd className="truncate font-mono text-xs">{manifest.id}</dd>
              <dt className="text-muted-foreground">Version</dt>
              <dd className="font-mono">{manifest.version}</dd>
              <dt className="text-muted-foreground">Schema</dt>
              <dd className="font-mono">{manifest.schemaVersion}</dd>
              <dt className="text-muted-foreground">Author</dt>
              <dd>{manifest.author.name}</dd>
              <dt className="text-muted-foreground">License</dt>
              <dd>{manifest.license}</dd>
              <dt className="text-muted-foreground">Origin</dt>
              <dd className="truncate">{manifest.origin.registryName ?? manifest.origin.registryId}</dd>
              <dt className="text-muted-foreground">Renderers</dt>
              <dd className="font-mono text-xs">{renderers.join(", ")}</dd>
              <dt className="text-muted-foreground">Formats</dt>
              <dd>
                <FormatBadges formats={manifest.supportedExportFormats} />
              </dd>
              <dt className="text-muted-foreground">Core min</dt>
              <dd className="font-mono">v{manifest.compatibility.minCoreVersion}</dd>
              <dt className="text-muted-foreground">Status</dt>
              <dd>{compat.compatible ? "Compatible" : "Incompatible"}</dd>
              <dt className="text-muted-foreground">SHA-256</dt>
              <dd className="truncate font-mono text-xs" title={sha256}>
                {sha256.slice(0, 16)}…
              </dd>
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">{INTEGRITY_NOTE}</p>
          </div>

          <div className="rounded-xl border bg-card p-4 text-sm">
            <h2 className="font-semibold">Documentation</h2>
            <p className="mt-2 text-muted-foreground">{manifest.docs.usage}</p>
            {manifest.docs.notes.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                {manifest.docs.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
