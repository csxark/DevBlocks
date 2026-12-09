import { useNavigate } from "react-router";
import { BookOpen, Boxes, Globe, Palette, SquareTerminal } from "lucide-react";
import { useEffect } from "react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { SAMPLE_COMMUNITY_MANIFESTS, registry } from "@devblocks/registry";

export function CommandSearch({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const navigate = useNavigate();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const go = (fn: () => void) => {
    onOpenChange(false);
    fn();
  };
  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Search components and pages…" />
      <CommandList>
        <CommandEmpty>No results.</CommandEmpty>
        <CommandGroup heading="Components">
          {registry.map((c) => (
            <CommandItem
              key={c.meta.slug}
              value={`${c.meta.name} ${c.meta.tags.join(" ")}`}
              onSelect={() => go(() => navigate(`/components/${c.meta.slug}`))}
            >
              <Boxes /> {c.meta.name}
              <span className="ml-auto text-xs text-muted-foreground">{c.meta.category}</span>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Community Presets &amp; Compositions">
          {SAMPLE_COMMUNITY_MANIFESTS.map((m) => (
            <CommandItem
              key={m.id}
              value={`${m.name} ${m.id} ${m.keywords.join(" ")}`}
              onSelect={() => go(() => navigate(`/community/${m.id}`))}
            >
              <Globe /> {m.name}
              <span className="ml-auto text-xs text-muted-foreground">{m.type}</span>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Pages">
          <CommandItem onSelect={() => go(() => navigate("/community"))}>
            <Globe /> Community Registry
          </CommandItem>
          <CommandItem onSelect={() => go(() => navigate("/community/submit"))}>
            <Globe /> Submit Community Artifact
          </CommandItem>
          <CommandItem onSelect={() => go(() => navigate("/playground"))}>
            <SquareTerminal /> Playground
          </CommandItem>
          <CommandItem onSelect={() => go(() => navigate("/themes"))}>
            <Palette /> Themes
          </CommandItem>
          <CommandItem onSelect={() => go(() => navigate("/docs"))}>
            <BookOpen /> Documentation
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
