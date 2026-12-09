import { FileDown, FolderOpen, MoreHorizontal, Redo2, Undo2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { PlaygroundApi } from "@/hooks/use-playground";
import { ExportDialog } from "./ExportDialog";

type NameDialog = { kind: "new" | "copy" | "rename"; value: string } | null;

export function PlaygroundToolbar({ pg }: { pg: PlaygroundApi }) {
  const [dialog, setDialog] = useState<NameDialog>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const active = pg.active;

  // Ctrl/Cmd+Z and Shift+Ctrl/Cmd+Z, ignored while typing so fields keep native undo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)))
        return;
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z") return;
      e.preventDefault();
      if (e.shiftKey) pg.redo();
      else pg.undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pg]);

  const submit = () => {
    if (!dialog || !active) return;
    const name = dialog.value.trim();
    if (!name) return;
    if (dialog.kind === "rename") {
      pg.renameComposition(active.id, name);
      toast.success("Composition renamed");
    } else {
      pg.createComposition(name, dialog.kind === "copy" ? pg.blocks : []);
      toast.success(`Saved “${name}”`);
    }
    setDialog(null);
  };

  return (
    <div className="flex items-center gap-1.5 border-b px-2 py-1.5 sm:px-3">
      <FolderOpen className="hidden size-4 shrink-0 text-muted-foreground sm:block" aria-hidden />
      <Select value={active?.id ?? ""} onValueChange={pg.switchTo}>
        <SelectTrigger aria-label="Saved compositions" className="h-9 w-36 min-w-0 sm:w-52">
          <SelectValue placeholder="Composition" />
        </SelectTrigger>
        <SelectContent>
          {pg.compositions.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              {c.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="icon"
            variant="ghost"
            className="size-9 shrink-0"
            aria-label="Composition actions"
          >
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onSelect={() => setDialog({ kind: "new", value: "" })}>
            New empty composition
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() =>
              setDialog({ kind: "copy", value: `${active?.name ?? "Composition"} copy` })
            }
          >
            Save as copy…
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => setDialog({ kind: "rename", value: active?.name ?? "" })}
          >
            Rename…
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => {
              pg.resetComposition();
              toast("Composition reset to the starter blocks");
            }}
          >
            Reset composition
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => {
              pg.clearComposition();
              toast("All blocks removed");
            }}
          >
            Remove all blocks
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={pg.compositions.length <= 1}
            className="text-destructive focus:text-destructive"
            onSelect={() => {
              if (active) {
                pg.deleteComposition(active.id);
                toast("Composition deleted");
              }
            }}
          >
            Delete composition
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <div className="ml-auto flex items-center gap-1">
        <Button
          size="icon"
          variant="ghost"
          className="size-9"
          aria-label="Undo"
          title="Undo (Ctrl+Z)"
          disabled={!pg.canUndo}
          onClick={pg.undo}
        >
          <Undo2 className="size-4" />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          className="size-9"
          aria-label="Redo"
          title="Redo (Shift+Ctrl+Z)"
          disabled={!pg.canRedo}
          onClick={pg.redo}
        >
          <Redo2 className="size-4" />
        </Button>
        <Button size="sm" className="h-9" onClick={() => setExportOpen(true)}>
          <FileDown /> <span className="hidden sm:inline">Export profile</span>
          <span className="sm:hidden">Export</span>
        </Button>
      </div>
      <Dialog open={dialog !== null} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {dialog?.kind === "rename" ? "Rename composition" : "Save composition"}
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            className="space-y-2"
          >
            <Label htmlFor="comp-name" className="text-sm font-normal">
              Name
            </Label>
            <Input
              id="comp-name"
              autoFocus
              maxLength={60}
              value={dialog?.value ?? ""}
              onChange={(e) => setDialog((d) => (d ? { ...d, value: e.target.value } : d))}
            />
            <DialogFooter className="pt-2">
              <Button type="submit" disabled={!dialog?.value.trim()}>
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        blocks={pg.blocks}
        name={active?.name ?? "DevBlocks"}
      />
    </div>
  );
}
