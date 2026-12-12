import { Link, useSearchParams } from "react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { useDocumentMeta } from "@/application/DocumentHead";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Canvas, type PreviewMode } from "@/components/playground/Canvas";
import { Inspector } from "@/components/playground/Inspector";
import { LibraryPanel } from "@/components/playground/LibraryPanel";
import { PlaygroundToolbar } from "@/components/playground/PlaygroundToolbar";
import { usePlayground } from "@/hooks/use-playground";
import { findCommunityManifestSync, resolveCommunityManifest } from "@/community/store";
import { setProfile, useProfile } from "@/profile/store";
import { getComponent } from "@devblocks/registry";
import { getTheme } from "@devblocks/core";

const schema = z.object({
  component: z.string().optional(),
  community: z.string().optional(),
  theme: z.string().optional(),
});

type Panel = "components" | "preview" | "properties";
const PANELS: { id: Panel; label: string }[] = [
  { id: "components", label: "Components" },
  { id: "preview", label: "Preview" },
  { id: "properties", label: "Properties" },
];

export function PlaygroundPage() {
  useDocumentMeta({
    title: "Playground — DevBlocks",
    description: "Compose, customize and export developer components visually.",
    ogType: "website",
    twitterCard: "summary",
  });
  const pg = usePlayground();
  const profile = useProfile();
  const [promptHandle, setPromptHandle] = useState("");
  const [promptDismissed, setPromptDismissed] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const search = schema.parse(Object.fromEntries(searchParams.entries()));
  const [mode, setMode] = useState<PreviewMode>("react");
  const [zoom, setZoom] = useState(100);
  const [panel, setPanel] = useState<Panel>("preview");
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const handled = useRef(false);

  useEffect(() => {
    if (!pg.ready || handled.current) return;
    handled.current = true;
    if (!search.component && !search.community && !search.theme) return;
    if (search.community) {
      const themeArg = search.theme ? getTheme(search.theme).id : undefined;
      const syncManifest = findCommunityManifestSync(search.community);
      if (syncManifest) {
        pg.addCommunityArtifact(syncManifest, themeArg);
        toast.success(`Added ${syncManifest.name}`);
      } else {
        void resolveCommunityManifest(search.community).then((res) => {
          if (res.ok) {
            pg.addCommunityArtifact(res.manifest, themeArg);
            toast.success(`Added ${res.manifest.name}`);
          } else {
            toast.error(res.error);
          }
        });
      }
    } else if (search.component && getComponent(search.component)) {
      pg.add(search.component, search.theme ? getTheme(search.theme).id : undefined);
      toast.success(`Added ${getComponent(search.component)?.meta.name}`);
    } else if (search.theme) {
      pg.setAllThemes(getTheme(search.theme).id);
      toast.success(`Applied ${getTheme(search.theme).name}`);
    }
    setSearchParams({}, { replace: true });
  }, [pg, search, setSearchParams]);

  // Below md only one panel shows at a time; from md up the library and preview always show.
  const mobile = (p: Panel) => (panel === p ? "flex" : "hidden");
  const inspectorClass = inspectorOpen
    ? "md:absolute md:inset-y-0 md:right-0 md:z-20 md:flex md:w-80 md:shadow-xl lg:static lg:w-auto lg:shadow-none"
    : "md:hidden";
  return (
    <div className="flex h-[calc(100dvh-3.5rem)] flex-col">
      {!pg.ready ? (
        <div className="grid flex-1 place-items-center text-sm text-muted-foreground">
          Loading your composition…
        </div>
      ) : (
        <>
          <PlaygroundToolbar pg={pg} />
          {!profile.username.trim() && !promptDismissed && (
            <form
              className="flex flex-wrap items-center gap-2 border-b bg-muted/40 px-3 py-2 text-xs"
              onSubmit={(e) => {
                e.preventDefault();
                const clean = promptHandle.trim().replace(/^@+/, "");
                if (!clean) return;
                setProfile({
                  ...profile,
                  username: clean,
                  githubUrl: profile.githubUrl || `https://github.com/${encodeURIComponent(clean)}`,
                });
                toast.success(`Set GitHub handle to @${clean}`);
              }}
            >
              <span className="text-muted-foreground">
                Add your GitHub username to personalize previews:
              </span>
              <Input
                aria-label="Enter your GitHub username"
                placeholder="Enter your GitHub username"
                value={promptHandle}
                onChange={(e) => setPromptHandle(e.target.value)}
                className="h-7 w-48 max-w-full bg-background text-xs"
              />
              <Button
                type="submit"
                size="sm"
                variant="secondary"
                className="h-7 px-2.5 text-xs"
                disabled={!promptHandle.trim().replace(/^@+/, "")}
              >
                Apply
              </Button>
              <Link
                to="/profile"
                className="text-muted-foreground underline underline-offset-2 hover:text-foreground"
              >
                Full profile
              </Link>
              <button
                type="button"
                aria-label="Dismiss username prompt"
                onClick={() => setPromptDismissed(true)}
                className="ml-auto rounded px-1.5 py-0.5 text-muted-foreground hover:text-foreground"
              >
                Dismiss
              </button>
            </form>
          )}
          <div
            className="grid grid-cols-3 border-b md:hidden"
            role="tablist"
            aria-label="Playground panels"
          >
            {PANELS.map((p) => (
              <button
                key={p.id}
                role="tab"
                id={`tab-${p.id}`}
                aria-controls={`panel-${p.id}`}
                aria-selected={panel === p.id}
                onClick={() => setPanel(p.id)}
                className={`min-h-11 border-b-2 text-sm transition-colors ${panel === p.id ? "border-primary font-semibold text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div
            className={`relative grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[220px_minmax(0,1fr)] ${inspectorOpen ? "lg:grid-cols-[220px_minmax(0,1fr)_300px]" : ""} xl:grid-cols-[260px_minmax(0,1fr)_320px]`}
          >
            <aside
              id="panel-components"
              className={`${mobile("components")} min-h-0 flex-col border-r bg-card md:flex`}
              aria-label="Component library"
            >
              <LibraryPanel
                blocks={pg.blocks}
                selectedId={pg.selectedId}
                onAdd={(s) => {
                  pg.add(s);
                  setPanel("preview");
                }}
                onAddCommunity={(m) => {
                  pg.addCommunityArtifact(m);
                  setPanel("preview");
                }}
                onSelect={(id) => {
                  pg.select(id);
                  setPanel("properties");
                }}
                onMove={pg.move}
              />
            </aside>
            <section
              id="panel-preview"
              className={`${mobile("preview")} min-h-0 min-w-0 flex-col md:flex`}
              aria-label="Live preview"
            >
              <Canvas
                blocks={pg.blocks}
                selectedId={pg.selectedId}
                onSelect={pg.select}
                mode={mode}
                onModeChange={setMode}
                zoom={zoom}
                onZoomChange={setZoom}
                inspectorOpen={inspectorOpen}
                onToggleInspector={() => setInspectorOpen((o) => !o)}
              />
            </section>
            <aside
              id="panel-properties"
              className={`${mobile("properties")} min-h-0 flex-col border-l bg-card ${inspectorClass} xl:static xl:flex xl:w-auto xl:shadow-none`}
              aria-label="Properties"
            >
              <Inspector
                block={pg.selected}
                onUpdate={pg.update}
                onClear={pg.clear}
                onReset={pg.reset}
                onDuplicate={pg.duplicate}
                onRemove={(id) => {
                  pg.remove(id);
                  toast("Block removed");
                }}
                onTheme={pg.setTheme}
                onAllThemes={(t) => {
                  pg.setAllThemes(t);
                  toast.success("Theme applied to all blocks");
                }}
              />
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
