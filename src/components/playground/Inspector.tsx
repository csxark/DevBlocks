import { AlertTriangle, CopyPlus, FileDown, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { CodeTabs } from "@/components/editor/CodeTabs";
import { useResolvedConfig } from "@/components/preview/ComponentPreview";
import { ThemePicker } from "@/components/preview/ThemePicker";
import { getComponent } from "@devblocks/registry";
import { validateConfig } from "@devblocks/core";
import { getTheme } from "@devblocks/core";
import type { PlaygroundBlock, PropValue, RegistryComponent } from "@devblocks/core";
import { PropertyField } from "./PropertyField";

interface Props {
  block: PlaygroundBlock | null;
  onUpdate: (id: string, key: string, v: PropValue) => void;
  onClear: (id: string, key: string) => void;
  onReset: (id: string) => void;
  onDuplicate: (id: string) => void;
  onRemove: (id: string) => void;
  onTheme: (id: string, themeId: string) => void;
  onAllThemes: (themeId: string) => void;
}

export function Inspector(props: Props) {
  const component = props.block ? getComponent(props.block.slug) : undefined;
  if (!props.block || !component) {
    return (
      <div className="p-4">
        <p className="text-sm text-muted-foreground">
          Select a block on the canvas to edit its properties.
        </p>
      </div>
    );
  }
  return <BlockInspector {...props} block={props.block} component={component} />;
}

function BlockInspector({
  block,
  component,
  onUpdate,
  onClear,
  onReset,
  onDuplicate,
  onRemove,
  onTheme,
  onAllThemes,
}: Props & { block: PlaygroundBlock; component: RegistryComponent }) {
  const [exportOpen, setExportOpen] = useState(false);
  const theme = getTheme(block.themeId);
  const resolved = useResolvedConfig(component, block.config);
  const issues = validateConfig(component, resolved);
  const fieldError = (key: string) => issues.find((i) => i.field === key)?.message;
  const general = issues.filter((i) => !i.field);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b p-3">
        <p className="text-xs text-muted-foreground">{component.meta.category}</p>
        <h2 className="truncate font-medium">{component.meta.name}</h2>
        {block.origin && (
          <p className="mt-1 truncate font-mono text-[11px] text-primary">
            {block.origin.kind === "composition" ? "From composition" : "Community preset"} ·{" "}
            {block.origin.artifactId} v{block.origin.version}
          </p>
        )}
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          <Button
            size="sm"
            variant="outline"
            className="h-9"
            onClick={() => onReset(block.id)}
            title="Reset this block's properties"
          >
            <RotateCcw /> Reset
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-9"
            onClick={() => onDuplicate(block.id)}
            title="Duplicate this block"
          >
            <CopyPlus /> Duplicate
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-9 text-destructive hover:text-destructive"
            onClick={() => onRemove(block.id)}
          >
            <Trash2 /> Remove
          </Button>
        </div>
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
        {issues.length > 0 && (
          <div
            role="status"
            className="flex gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-2.5 text-xs"
          >
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-destructive" />
            <div>
              <p className="font-medium">
                {issues.length} {issues.length === 1 ? "issue" : "issues"} to fix before exporting
              </p>
              {general.map((g) => (
                <p key={g.message} className="text-muted-foreground">
                  {g.message}
                </p>
              ))}
            </div>
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="pg-theme" className="text-sm font-normal">
            Theme
          </Label>
          <ThemePicker id="pg-theme" value={block.themeId} onChange={(t) => onTheme(block.id, t)} />
          <button
            className="py-1 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            onClick={() => onAllThemes(block.themeId)}
          >
            Apply {theme.name} to all blocks
          </button>
        </div>
        {component.properties.map((p) => (
          <PropertyField
            key={`${block.id}-${p.key}`}
            idPrefix={`pg-${block.id}`}
            prop={p}
            value={resolved[p.key]}
            onChange={(v) => onUpdate(block.id, p.key, v)}
            error={fieldError(p.key)}
            binding={
              p.bind
                ? {
                    overridden: block.config[p.key] !== undefined,
                    onUseProfile: () => onClear(block.id, p.key),
                  }
                : undefined
            }
          />
        ))}
      </div>
      <div className="border-t p-3">
        <Button size="sm" className="h-9 w-full" onClick={() => setExportOpen(true)}>
          <FileDown /> Export this block
        </Button>
      </div>
      <Dialog open={exportOpen} onOpenChange={setExportOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Export {component.meta.name}</DialogTitle>
            <DialogDescription>
              Copy or download this block as GitHub Markdown, SVG or React.
            </DialogDescription>
          </DialogHeader>
          <CodeTabs component={component} config={block.config} theme={theme} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
