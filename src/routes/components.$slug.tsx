import { Link, createFileRoute, notFound } from "@tanstack/react-router";
import { ArrowLeft, Copy, RotateCcw, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CodeTabs } from "@/components/editor/CodeTabs";
import { PropertyField } from "@/components/playground/PropertyField";
import { ComponentPreview, PreviewStage } from "@/components/preview/ComponentPreview";
import { ThemePicker } from "@/components/preview/ThemePicker";
import { FormatBadges } from "@/components/registry/FormatBadges";
import { copyText } from "@/lib/clipboard";
import { getComponent } from "@devblocks/registry";
import { defaultThemeId, getTheme, themes } from "@devblocks/core";
import type { ComponentConfiguration } from "@devblocks/core";

export const Route = createFileRoute("/components/$slug")({
  loader: ({ params }) => {
    const c = getComponent(params.slug);
    if (!c) throw notFound();
    return { slug: c.meta.slug, name: c.meta.name, description: c.meta.description };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.name} — DevBlocks` },
          { name: "description", content: loaderData.description },
          { property: "og:title", content: `${loaderData.name} — DevBlocks` },
          { property: "og:description", content: loaderData.description },
          { property: "og:type", content: "article" },
          { name: "twitter:card", content: "summary" },
        ]
      : [{ title: "Component — DevBlocks" }, { name: "robots", content: "noindex" }],
  }),
  notFoundComponent: () => (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-2xl font-semibold">Component not found</h1>
      <p className="mt-2 text-muted-foreground">It may have been renamed or not published yet.</p>
      <Button asChild className="mt-6"><Link to="/components">Back to components</Link></Button>
    </div>
  ),
  errorComponent: () => <div className="p-12 text-center text-muted-foreground">This component failed to load.</div>,
  component: DetailPage,
});

function DetailPage() {
  const { slug } = Route.useLoaderData();
  const component = getComponent(slug)!;
  const { meta } = component;
  const [themeId, setThemeId] = useState(defaultThemeId);
  const [config, setConfig] = useState<ComponentConfiguration>(() => structuredClone(component.defaults));
  const theme = getTheme(themeId);
  const install = `npx devblocks add ${meta.slug}`;

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6">
      <Link to="/components" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Components</Link>
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 sm:flex sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-xs uppercase tracking-widest text-primary">{meta.category}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">{meta.name}</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">{meta.description}</p>
        </div>
        <Button asChild><Link to="/playground" search={{ component: meta.slug, theme: themeId }}><SlidersHorizontal /> Open in playground</Link></Button>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-8 min-w-0">
          <PreviewStage className="grid min-h-80 place-items-center p-6 sm:p-12">
            <div className="w-full max-w-xl"><ComponentPreview component={component} config={config} theme={theme} /></div>
          </PreviewStage>

          <section>
            <h2 className="text-lg font-semibold">Installation</h2>
            <p className="mt-1 text-sm text-muted-foreground">Proposed CLI, not yet published. This command shows the planned interface.</p>
            <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border bg-code-bg px-4 py-3 font-mono text-sm">
              <span className="truncate"><span className="text-primary">$</span> {install}</span>
              <Button size="sm" variant="ghost" className="h-7 shrink-0" aria-label="Copy install command" onClick={() => copyText(install, "Copied install command")}><Copy className="size-3.5" /></Button>
            </div>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold">Usage</h2>
            <CodeTabs component={component} config={config} theme={theme} />
          </section>
        </div>

        <aside className="space-y-6">
          <div className="rounded-xl border bg-card p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Customize</h2>
              <Button size="sm" variant="ghost" className="h-7" onClick={() => setConfig(structuredClone(component.defaults))}><RotateCcw className="size-3.5" /> Reset</Button>
            </div>
            <div className="mt-4 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="detail-theme" className="text-sm">Theme</label>
                <ThemePicker id="detail-theme" value={themeId} onChange={setThemeId} />
              </div>
              {component.properties.map((p) => (
                <PropertyField key={p.key} idPrefix="detail" prop={p} value={config[p.key]} onChange={(v) => setConfig((c) => ({ ...c, [p.key]: v }))} />
              ))}
            </div>
          </div>
          <div className="rounded-xl border bg-card p-4 text-sm">
            <h2 className="font-semibold">Metadata</h2>
            <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2">
              <dt className="text-muted-foreground">Version</dt><dd className="font-mono">{meta.version}</dd>
              <dt className="text-muted-foreground">License</dt><dd>{meta.license}</dd>
              <dt className="text-muted-foreground">Author</dt><dd>@{meta.author}</dd>
              <dt className="text-muted-foreground">Dependencies</dt><dd>{meta.dependencies.length ? meta.dependencies.join(", ") : "None"}</dd>
              <dt className="text-muted-foreground">Formats</dt><dd><FormatBadges formats={meta.targets} /></dd>
              <dt className="text-muted-foreground">Themes</dt><dd>{themes.length} built-in</dd>
              <dt className="text-muted-foreground">Tags</dt><dd className="truncate">{meta.tags.join(", ")}</dd>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}
