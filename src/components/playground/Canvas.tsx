import { Github, Monitor, PanelRight, Smartphone } from "lucide-react";
import { ComponentPreview } from "@/components/preview/ComponentPreview";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { getComponent } from "@devblocks/registry";
import { svgDataUrl } from "@devblocks/renderer-svg/data-url";
import { useSvgRender } from "@/hooks/use-svg-render";
import { getTheme } from "@devblocks/core";
import type { PlaygroundBlock, RegistryComponent, ThemeDefinition } from "@devblocks/core";
import { SegmentedControl } from "./SegmentedControl";

export type PreviewMode = "react" | "github" | "mobile";

/** Canvas width in px for each preview mode. Mobile simulates a 375px phone screen. */
export const MODE_WIDTH: Record<PreviewMode, number> = { github: 720, react: 720, mobile: 375 };

interface Props {
  blocks: PlaygroundBlock[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  mode: PreviewMode;
  onModeChange: (m: PreviewMode) => void;
  zoom: number;
  onZoomChange: (z: number) => void;
  inspectorOpen?: boolean;
  onToggleInspector?: () => void;
}

/** The real Satori SVG for one block, rendered in a worker. Keeps the last image visible while re-rendering. */
function GithubImage({
  component,
  block,
  theme,
}: {
  component: RegistryComponent;
  block: PlaygroundBlock;
  theme: ThemeDefinition;
}) {
  const state = useSvgRender(component.meta.id, block.config, theme.id);
  const { result } = state;
  return (
    <div
      className="relative"
      data-testid="svg-preview"
      data-status={state.status}
      aria-busy={state.status === "loading"}
    >
      {result ? (
        <img
          src={svgDataUrl(result.svg)}
          alt={result.metadata.alt}
          width={result.width}
          height={result.height}
          className={`h-auto max-w-full transition-opacity ${state.status === "loading" ? "opacity-60" : ""}`}
        />
      ) : (
        <div className="flex h-28 items-center justify-center rounded-lg border border-dashed text-xs text-muted-foreground">
          Rendering SVG…
        </div>
      )}
      {state.status === "error" && (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {component.meta.name}: {state.message}
        </p>
      )}
    </div>
  );
}

export function Canvas({
  blocks,
  selectedId,
  onSelect,
  mode,
  onModeChange,
  zoom,
  onZoomChange,
  inspectorOpen,
  onToggleInspector,
}: Props) {
  const width = MODE_WIDTH[mode];
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
        <SegmentedControl
          label="Preview mode"
          value={mode}
          onChange={onModeChange}
          options={[
            { value: "github", label: "GitHub", icon: <Github className="size-3.5" aria-hidden /> },
            { value: "react", label: "React", icon: <Monitor className="size-3.5" aria-hidden /> },
            {
              value: "mobile",
              label: "Mobile",
              icon: <Smartphone className="size-3.5" aria-hidden />,
            },
          ]}
        />
        <div className="flex items-center gap-2">
          <span className="hidden text-xs text-muted-foreground sm:inline">Zoom</span>
          <Slider
            aria-label="Zoom"
            min={50}
            max={150}
            step={10}
            value={[zoom]}
            onValueChange={(v) => onZoomChange(v[0] ?? 100)}
            className="w-20 sm:w-28"
          />
          <span className="w-10 font-mono text-xs">{zoom}%</span>
          {onToggleInspector && (
            <Button
              size="sm"
              variant={inspectorOpen ? "secondary" : "outline"}
              className="hidden h-8 md:inline-flex xl:hidden"
              aria-pressed={inspectorOpen}
              onClick={onToggleInspector}
            >
              <PanelRight className="size-3.5" /> Properties
            </Button>
          )}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto bg-muted/30 bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:16px_16px] p-3 sm:p-6">
        <div
          data-testid="canvas-frame"
          className="mx-auto origin-top transition-[width]"
          style={{ width: `min(${width}px, 100%)`, transform: `scale(${zoom / 100})` }}
        >
          {mode === "github" && (
            <div className="mb-3 rounded-md border bg-card px-3 py-2 text-xs text-muted-foreground">
              GitHub mode shows the exact SVG files your README will embed, generated from your
              settings. React and JavaScript don't run on GitHub.
            </div>
          )}
          {mode === "mobile" && (
            <p className="mb-2 text-center font-mono text-[11px] text-muted-foreground">
              375 px · phone width
            </p>
          )}
          <div
            className={
              mode === "github"
                ? "rounded-lg border bg-card p-3 sm:p-6"
                : mode === "mobile"
                  ? "space-y-3 rounded-[28px] border-4 border-border bg-background p-3"
                  : "space-y-3"
            }
          >
            {mode === "github" && (
              <div className="mb-4 border-b pb-2 font-mono text-xs text-muted-foreground">
                README.md
              </div>
            )}
            {blocks.length === 0 && (
              <p className="py-16 text-center text-sm text-muted-foreground">
                Your canvas is empty. Add a component from the library.
              </p>
            )}
            {blocks.map((b) => {
              const c = getComponent(b.slug);
              if (!c) return null;
              const theme = getTheme(b.themeId);
              const active = b.id === selectedId;
              return (
                <button
                  key={b.id}
                  onClick={() => onSelect(b.id)}
                  aria-label={`Select ${c.meta.name}`}
                  aria-pressed={active}
                  className={`block w-full rounded-[14px] p-0.5 text-left outline-offset-2 transition-shadow ${active ? "ring-2 ring-primary" : "hover:ring-1 hover:ring-border"} ${mode === "github" ? "mb-2" : ""}`}
                >
                  {mode === "github" ? (
                    <GithubImage component={c} block={b} theme={theme} />
                  ) : (
                    <ComponentPreview component={c} config={b.config} theme={theme} />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
