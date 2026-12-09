import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import { useDocumentMeta } from "@/application/DocumentHead";
import { Button } from "@/components/ui/button";
import { ComponentPreview } from "@/components/preview/ComponentPreview";
import { getComponent } from "@devblocks/registry";
import { themes } from "@devblocks/core";
import type { ThemeTokens } from "@devblocks/core";

export function ThemesPage() {
  useDocumentMeta({
    title: "Themes — DevBlocks",
    description: "Reusable color token sets for every DevBlocks component.",
    ogType: "website",
    twitterCard: "summary",
  });
  const sample = getComponent("project-showcase")!;
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">Themes</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        Each theme is a set of reusable tokens. Every component reads the same tokens, so one switch
        restyles a whole profile.
      </p>
      <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {themes.map((t) => (
          <article key={t.id} className="flex flex-col overflow-hidden rounded-xl border bg-card">
            <div className="p-4" style={{ background: t.tokens.background }}>
              <ComponentPreview
                component={sample}
                config={{ ...sample.defaults, layout: "compact" }}
                theme={t}
              />
            </div>
            <div className="flex flex-1 flex-col gap-3 border-t p-4">
              <div>
                <h2 className="font-medium">{t.name}</h2>
                <p className="text-sm text-muted-foreground">{t.description}</p>
              </div>
              <div className="flex gap-1">
                {(Object.keys(t.tokens) as (keyof ThemeTokens)[]).map((k) => (
                  <span
                    key={k}
                    title={`${k}: ${t.tokens[k]}`}
                    className="h-6 flex-1 rounded border"
                    style={{ background: t.tokens[k] }}
                  />
                ))}
              </div>
              <Button asChild size="sm" variant="outline" className="mt-auto">
                <Link to={`/playground?theme=${encodeURIComponent(t.id)}`}>
                  Use in playground <ArrowRight />
                </Link>
              </Button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
