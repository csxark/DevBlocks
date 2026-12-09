import { Check, Copy, Download } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { copyText, downloadText } from "@/lib/clipboard";
import { highlight } from "./highlight";

export function CodeBlock({
  code,
  filename,
  mime = "text/plain",
  maxHeight = 360,
}: {
  code: string;
  filename: string;
  mime?: string;
  maxHeight?: number;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="overflow-hidden rounded-lg border bg-code-bg">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-1.5">
        <span className="truncate font-mono text-xs text-muted-foreground">{filename}</span>
        <div className="flex shrink-0 gap-1">
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2"
            aria-label={`Copy ${filename}`}
            onClick={async () => {
              await copyText(code, `Copied ${filename}`);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2"
            aria-label={`Download ${filename}`}
            onClick={() => downloadText(code, filename, mime)}
          >
            <Download className="size-3.5" />
          </Button>
        </div>
      </div>
      <pre
        className="overflow-auto p-4 font-mono text-[12.5px] leading-relaxed"
        style={{ maxHeight }}
      >
        <code>{highlight(code)}</code>
      </pre>
    </div>
  );
}
