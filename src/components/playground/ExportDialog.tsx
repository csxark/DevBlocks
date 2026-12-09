import { Package } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CodeBlock } from "@/components/editor/CodeBlock";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ExportBundle } from "@/export/composition";
import { useProfile } from "@/profile/store";
import { svgDataUrl } from "@devblocks/renderer-svg/data-url";
import type { PlaygroundBlock } from "@devblocks/core";

/** Loads the exporter (and Satori) only when the dialog opens. */
async function loadExporter() {
  const [mod, svg] = await Promise.all([
    import("@/export/composition"),
    import("@/renderers/svg-engine"),
  ]);
  svg.installBrowserLoaders();
  return mod;
}

export function ExportDialog({
  open,
  onOpenChange,
  blocks,
  name,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  blocks: PlaygroundBlock[];
  name: string;
}) {
  const profile = useProfile();
  const [assetDir, setAssetDir] = useState("assets/devblocks");
  const [bundle, setBundle] = useState<ExportBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    let stale = false;
    setError(null);
    const t = setTimeout(() => {
      loadExporter()
        .then(({ buildExport }) => buildExport(blocks, profile, { assetDir }))
        .then((b) => {
          if (!stale) setBundle(b);
        })
        .catch((e: unknown) => {
          if (!stale) setError(e instanceof Error ? e.message : "Export failed.");
        });
    }, 200);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [open, blocks, profile, assetDir]);
  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "devblocks";

  const downloadZip = async () => {
    if (!bundle) return;
    const { zipBundle } = await loadExporter();
    const data = zipBundle(bundle);
    const url = URL.createObjectURL(new Blob([data.slice().buffer], { type: "application/zip" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${slug}.zip`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Export “{name}”</DialogTitle>
          <DialogDescription>
            Built from the current composition and your profile. Every target uses the same
            settings.
          </DialogDescription>
        </DialogHeader>
        {blocks.length === 0 ? (
          <p className="text-sm text-muted-foreground">Add a block before exporting.</p>
        ) : error ? (
          <p role="alert" className="text-sm text-destructive">
            The SVG files couldn't be generated: {error}
          </p>
        ) : !bundle ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Generating SVG files…</p>
        ) : (
          <>
            <div className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <div className="space-y-1.5">
                <Label htmlFor="export-dir" className="text-sm font-normal">
                  SVG folder (relative to README.md)
                </Label>
                <Input
                  id="export-dir"
                  value={assetDir}
                  onChange={(e) => setAssetDir(e.target.value)}
                  className="h-9 font-mono text-xs"
                />
              </div>
              <Button onClick={downloadZip} disabled={!bundle} className="h-9">
                <Package /> Download bundle (.zip)
              </Button>
            </div>
            <Tabs defaultValue="readme">
              <TabsList className="flex-wrap">
                <TabsTrigger value="readme">README</TabsTrigger>
                <TabsTrigger value="svg">SVG assets ({bundle.assets.length})</TabsTrigger>
                <TabsTrigger value="react">React</TabsTrigger>
                <TabsTrigger value="json">JSON</TabsTrigger>
              </TabsList>
              <TabsContent value="readme" className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  Commit README.md together with the {assetDir || "assets/devblocks"}/ folder.
                  Images use relative paths and alt text.
                </p>
                <CodeBlock code={bundle.readme} filename="README.md" mime="text/markdown" />
              </TabsContent>
              <TabsContent value="svg" className="space-y-4">
                {bundle.assets.map((a) => (
                  <div key={a.path} className="space-y-2">
                    <div className="overflow-auto rounded-lg border bg-muted/40 p-3">
                      <img src={svgDataUrl(a.svg)} alt={a.alt} className="max-w-full" />
                    </div>
                    <CodeBlock
                      code={a.svg}
                      filename={a.path.split("/").pop() ?? a.path}
                      mime="image/svg+xml"
                      maxHeight={180}
                    />
                  </div>
                ))}
              </TabsContent>
              <TabsContent value="react" className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  Usage code for @devblocks/react, a local workspace package that is not published
                  to npm yet.
                </p>
                <CodeBlock code={bundle.react} filename="DeveloperProfile.tsx" />
              </TabsContent>
              <TabsContent value="json" className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  Portable composition and profile data.
                </p>
                <CodeBlock code={bundle.json} filename="devblocks.json" mime="application/json" />
              </TabsContent>
            </Tabs>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
