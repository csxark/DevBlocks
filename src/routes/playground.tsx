import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Canvas, type PreviewMode } from "@/components/playground/Canvas";
import { Inspector } from "@/components/playground/Inspector";
import { LibraryPanel } from "@/components/playground/LibraryPanel";
import { PlaygroundToolbar } from "@/components/playground/PlaygroundToolbar";
import { usePlayground } from "@/hooks/use-playground";
import { findCommunityManifestSync, resolveCommunityManifest } from "@/community/store";
import { getComponent } from "@devblocks/registry";
import { getTheme } from "@devblocks/core";

const schema = z.object({
  component: z.string().optional(),
  community: z.string().optional(),
  theme: z.string().optional(),
});

export const Route = createFileRoute("/playground")({
  validateSearch: schema,
  head: () => ({
    meta: [
      { title: "Playground — DevBlocks" },
      { name: "description", content: "Compose, customize and export developer components visually." },
      { property: "og:title", content: "Playground — DevBlocks" },
      { property: "og:description", content: "Compose, customize and export developer components visually." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PlaygroundPage,
});

type Panel = "components" | "preview" | "properties";
const PANELS: { id: Panel; label: string }[] = [
  { id: "components", label: "Components" },
  { id: "preview", label: "Preview" },
  { id: "properties", label: "Properties" },
];

function PlaygroundPage() {
  const pg = usePlayground();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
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
    navigate({ to: ".", search: {}, replace: true });
  }, [pg, search, navigate]);

  // Below md only one panel shows at a time; from md up the library and preview always show.
  const mobile = (p: Panel) => (panel === p ? "flex" : "hidden");
  const inspectorClass = inspectorOpen
    ? "md:absolute md:inset-y-0 md:right-0 md:z-20 md:flex md:w-80 md:shadow-xl lg:static lg:w-auto lg:shadow-none"
    : "md:hidden";
  return (
    <div className="flex h-[calc(100dvh-3.5rem)] flex-col">
      {!pg.ready ? (
        <div className="grid flex-1 place-items-center text-sm text-muted-foreground">Loading your composition…</div>
      ) : (
        <>
          <PlaygroundToolbar pg={pg} />
          <div className="grid grid-cols-3 border-b md:hidden" role="tablist" aria-label="Playground panels">
            {PANELS.map((p) => (
              <button key={p.id} role="tab" id={`tab-${p.id}`} aria-controls={`panel-${p.id}`} aria-selected={panel === p.id} onClick={() => setPanel(p.id)}
                className={`min-h-11 border-b-2 text-sm transition-colors ${panel === p.id ? "border-primary font-semibold text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>{p.label}</button>
            ))}
          </div>
          <div className={`relative grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[220px_minmax(0,1fr)] ${inspectorOpen ? "lg:grid-cols-[220px_minmax(0,1fr)_300px]" : ""} xl:grid-cols-[260px_minmax(0,1fr)_320px]`}>
            <aside id="panel-components" className={`${mobile("components")} min-h-0 flex-col border-r bg-card md:flex`} aria-label="Component library">
              <LibraryPanel blocks={pg.blocks} selectedId={pg.selectedId} onAdd={(s) => { pg.add(s); setPanel("preview"); }} onAddCommunity={(m) => { pg.addCommunityArtifact(m); setPanel("preview"); }} onSelect={(id) => { pg.select(id); setPanel("properties"); }} onMove={pg.move} />
            </aside>
            <section id="panel-preview" className={`${mobile("preview")} min-h-0 min-w-0 flex-col md:flex`} aria-label="Live preview">
              <Canvas blocks={pg.blocks} selectedId={pg.selectedId} onSelect={pg.select} mode={mode} onModeChange={setMode} zoom={zoom} onZoomChange={setZoom}
                inspectorOpen={inspectorOpen} onToggleInspector={() => setInspectorOpen((o) => !o)} />
            </section>
            <aside id="panel-properties" className={`${mobile("properties")} min-h-0 flex-col border-l bg-card ${inspectorClass} xl:static xl:flex xl:w-auto xl:shadow-none`} aria-label="Properties">
              <Inspector block={pg.selected} onUpdate={pg.update} onClear={pg.clear} onReset={pg.reset} onDuplicate={pg.duplicate}
                onRemove={(id) => { pg.remove(id); toast("Block removed"); }} onTheme={pg.setTheme} onAllThemes={(t) => { pg.setAllThemes(t); toast.success("Theme applied to all blocks"); }} />
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
