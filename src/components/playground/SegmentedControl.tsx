import { Check } from "lucide-react";
import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface Segment<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
}

/** Accessible single-choice segmented control (radiogroup with roving focus and arrow-key support). */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: Segment<T>[];
  label: string;
  className?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const enabled = options.filter((o) => !o.disabled);
  const onKey = (e: KeyboardEvent) => {
    const dir =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? -1
          : 0;
    if (!dir) return;
    e.preventDefault();
    const i = enabled.findIndex((o) => o.value === value);
    const next = enabled[(i + dir + enabled.length) % enabled.length];
    if (!next) return;
    onChange(next.value);
    refs.current[options.indexOf(next)]?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKey}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-lg border bg-muted/60 p-0.5",
        className,
      )}
    >
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={o.label}
            disabled={o.disabled}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            data-state={on ? "on" : "off"}
            className={cn(
              "relative inline-flex h-8 min-w-11 items-center justify-center gap-1.5 rounded-md border px-2.5 text-xs transition-[background-color,color,border-color,box-shadow] duration-200 sm:px-3",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-40",
              on
                ? "border-primary bg-primary font-semibold text-primary-foreground shadow-sm"
                : "border-transparent font-normal text-muted-foreground hover:bg-background/70 hover:text-foreground active:bg-background",
            )}
          >
            {on && <Check className="hidden size-3.5 sm:block" aria-hidden />}
            <span className={on ? "sm:hidden" : ""}>{o.icon}</span>
            <span className={on ? "inline" : "hidden sm:inline"}>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
