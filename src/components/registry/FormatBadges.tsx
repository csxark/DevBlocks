import type { ExportTarget } from "@devblocks/core";

const LABEL: Record<ExportTarget, string> = { svg: "SVG", github: "MD", react: "React" };

export function FormatBadges({ formats }: { formats: ExportTarget[] }) {
  return (
    <div className="flex gap-1" aria-label="Export formats">
      {formats.map((f) => (
        <span
          key={f}
          className="rounded border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
        >
          {LABEL[f]}
        </span>
      ))}
    </div>
  );
}
