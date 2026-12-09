import { Link } from "react-router";
import { Eye, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ComponentPreview } from "@/components/preview/ComponentPreview";
import { getTheme } from "@devblocks/core";
import type { RegistryComponent } from "@devblocks/core";
import { FormatBadges } from "./FormatBadges";

export function ComponentCard({
  component,
  themeId = "github-dark",
}: {
  component: RegistryComponent;
  themeId?: string;
}) {
  const { meta } = component;
  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border bg-card shadow-(--shadow-panel) transition-colors hover:border-primary/40">
      <Link
        to={`/components/${meta.slug}`}
        className="relative block h-56 overflow-hidden border-b bg-muted/40 p-5"
        aria-label={`${meta.name} preview`}
      >
        <div className="pointer-events-none origin-top-left scale-[0.72]" style={{ width: "139%" }}>
          <ComponentPreview
            component={component}
            config={component.defaults}
            theme={getTheme(themeId)}
          />
        </div>
        <div className="absolute inset-x-0 bottom-0 h-12 bg-linear-to-t from-muted/80 to-transparent" />
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate font-medium">{meta.name}</h3>
            <p className="text-xs text-muted-foreground">{meta.category}</p>
          </div>
          <FormatBadges formats={meta.targets} />
        </div>
        <p className="line-clamp-2 text-sm text-muted-foreground">{meta.description}</p>
        <div className="mt-auto flex gap-2 pt-1">
          <Button asChild size="sm" variant="outline" className="flex-1">
            <Link to={`/components/${meta.slug}`}>
              <Eye /> Preview
            </Link>
          </Button>
          <Button asChild size="sm" className="flex-1">
            <Link to={`/playground?component=${encodeURIComponent(meta.slug)}`}>
              <SlidersHorizontal /> Customize
            </Link>
          </Button>
        </div>
      </div>
    </article>
  );
}
