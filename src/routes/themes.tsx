import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ComponentPreview } from "@/components/preview/ComponentPreview";
import { getComponent } from "@devblocks/registry";
import { themes } from "@devblocks/core";
import type { ThemeTokens } from "@devblocks/core";

export const Route = createFileRoute("/themes")({
  head: () => ({
    meta: [
      { title: "Themes — DevBlocks" },
      { name: "description", content: "Reusable color token sets for every DevBlocks component." },
      { property: "og:title", content: "Themes — DevBlocks" },
      { property: "og:description", content: "Reusable color token sets for every DevBlocks component." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ThemesPage,
});

function ThemesPage() {
  const sample = getComponent("project-showcase")!;
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">Themes</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">Each theme is a set of reusable tokens. Every component reads the same tokens, so one switch restyles a whole profile.</p>
      <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {themes.map((t) => (
          <article key={t.id} className="flex flex-col overflow-hidden rounded-xl border bg-card">
            <div className="p-4" style={{ background: t.tokens.background }}>
              <ComponentPreview component={sample} config={{ ...sample.defaults, layout: "compact" }} theme={t} />
            </div>
            <div className="flex flex-1 flex-col gap-3 border-t p-4">
              <div>
                <h2 className="font-medium">{t.name}</h2>
                <p className="text-sm text-muted-foreground">{t.description}</p>
              </div>
              <div className="flex gap-1">
                {(Object.keys(t.tokens) as (keyof ThemeTokens)[]).map((k) => (
                  <span key={k} title={`${k}: ${t.tokens[k]}`} className="h-6 flex-1 rounded border" style={{ background: t.tokens[k] }} />
                ))}
              </div>
              <Button asChild size="sm" variant="outline" className="mt-auto">
                <Link to="/playground" search={{ theme: t.id }}>Use in playground <ArrowRight /></Link>
              </Button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
