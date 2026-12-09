import { Link } from "react-router";
import {
  CheckCircle2,
  Eye,
  Layers,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  AlertTriangle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ComponentPreview } from "@/components/preview/ComponentPreview";
import { FormatBadges } from "@/components/registry/FormatBadges";
import { getTheme } from "@devblocks/core";
import {
  getComponent,
  resolveTrustedRenderer,
  type CommunityArtifactManifest,
  type DiscoveredArtifact,
} from "@devblocks/registry";

interface Props {
  item: DiscoveredArtifact;
  manifest?: CommunityArtifactManifest | undefined;
  themeId?: string | undefined;
  onInstall?: ((item: DiscoveredArtifact) => void) | undefined;
}

export function CommunityArtifactCard({ item, manifest, themeId, onInstall }: Props) {
  const { entry, status, registryName } = item;
  const effectiveThemeId = themeId && themeId !== "all" ? themeId : entry.defaultTheme;
  const theme = getTheme(effectiveThemeId);

  const primaryRendererSlug =
    entry.type === "component-preset" ? (entry.renderer ?? "") : (entry.renderers?.[0] ?? "");
  const trustedComponent =
    resolveTrustedRenderer(primaryRendererSlug) ?? getComponent(primaryRendererSlug);

  const previewConfig =
    manifest?.type === "component-preset"
      ? manifest.props
      : manifest?.type === "composition"
        ? (manifest.components[0]?.props ?? {})
        : (trustedComponent?.defaults ?? {});

  return (
    <article
      data-testid={`community-card-${entry.id}`}
      className="group flex flex-col overflow-hidden rounded-xl border bg-card shadow-(--shadow-panel) transition-colors hover:border-primary/40"
    >
      <Link
        to={`/community/${entry.id}`}
        className="relative block h-52 overflow-hidden border-b bg-muted/40 p-5"
        aria-label={`${entry.name} preview`}
      >
        {trustedComponent ? (
          <div
            className="pointer-events-none origin-top-left scale-[0.72]"
            style={{ width: "139%" }}
          >
            <ComponentPreview component={trustedComponent} config={previewConfig} theme={theme} />
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
            Preview unavailable (untrusted renderer)
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-linear-to-t from-muted/85 to-transparent" />
        <div className="absolute top-2.5 right-2.5 flex flex-wrap gap-1">
          <Badge variant="secondary" className="gap-1 text-[10px] font-medium">
            {entry.type === "composition" ? (
              <>
                <Layers className="size-3" aria-hidden /> Composition (
                {entry.renderers?.length ?? 0})
              </>
            ) : (
              <>
                <Sparkles className="size-3" aria-hidden /> Preset
              </>
            )}
          </Badge>
          {entry.sample && (
            <Badge variant="outline" className="bg-background/90 text-[10px]">
              Local Example
            </Badge>
          )}
        </div>
      </Link>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate font-medium">{entry.name}</h3>
            <p className="truncate font-mono text-[11px] text-muted-foreground">{entry.id}</p>
          </div>
          <FormatBadges formats={entry.supportedExportFormats} />
        </div>

        <p className="line-clamp-2 text-sm text-muted-foreground">{entry.description}</p>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-foreground">
            <ShieldCheck className="size-3 text-primary" aria-hidden />
            {entry.type === "component-preset"
              ? entry.renderer
              : `${entry.renderers?.length ?? 0} trusted blocks`}
          </span>
          <span className="rounded border px-1.5 py-0.5 font-mono">v{entry.version}</span>
          <span className="rounded border px-1.5 py-0.5">{entry.license}</span>
          {status === "installed" && (
            <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 text-emerald-400">
              <CheckCircle2 className="size-3" aria-hidden /> Installed
            </span>
          )}
          {(status === "incompatible" || status === "deprecated") && (
            <span className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-amber-400">
              <AlertTriangle className="size-3" aria-hidden /> {status}
            </span>
          )}
        </div>

        <div className="text-xs text-muted-foreground">
          By <span className="text-foreground">{entry.author.name}</span> · Origin: {registryName}
        </div>

        <div className="mt-auto flex gap-2 pt-1">
          <Button asChild size="sm" variant="outline" className="flex-1">
            <Link to={`/community/${entry.id}`}>
              <Eye className="size-3.5" /> Inspect
            </Link>
          </Button>
          {onInstall && status !== "incompatible" ? (
            <Button size="sm" className="flex-1" onClick={() => onInstall(item)}>
              <SlidersHorizontal className="size-3.5" /> {status === "installed" ? "Open" : "Use"}
            </Button>
          ) : (
            <Button asChild size="sm" className="flex-1">
              <Link
                to={`/playground?${new URLSearchParams({ community: entry.id, theme: effectiveThemeId }).toString()}`}
              >
                <SlidersHorizontal className="size-3.5" /> Playground
              </Link>
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
