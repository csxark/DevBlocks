import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { ComponentProperty, PropValue } from "@devblocks/core";

/** One control per property type; driven entirely by the component's schema. */
export interface FieldBinding {
  overridden: boolean;
  onUseProfile: () => void;
}

export function PropertyField({
  prop,
  value,
  onChange,
  idPrefix,
  error,
  binding,
}: {
  prop: ComponentProperty;
  value: PropValue | undefined;
  onChange: (v: PropValue) => void;
  idPrefix: string;
  /** Inline validation message. */
  error?: string | undefined;
  /** Present when the property follows the shared profile. */
  binding?: FieldBinding | undefined;
}) {
  const id = `${idPrefix}-${prop.key}`;
  const errId = `${id}-error`;
  const hint = (
    <>
      {prop.description && <p className="text-xs text-muted-foreground">{prop.description}</p>}
      {error && (
        <p id={errId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </>
  );
  const bindBadge =
    prop.bind && binding ? (
      binding.overridden ? (
        <button
          type="button"
          onClick={binding.onUseProfile}
          className="ml-auto text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
        >
          Use profile value
        </button>
      ) : (
        <span
          className="ml-auto rounded border border-primary/40 px-1.5 text-[10px] text-primary"
          title={`Follows your profile: ${prop.bind.label}`}
        >
          Profile
        </span>
      )
    ) : null;
  const invalid = error ? ({ "aria-invalid": true, "aria-describedby": errId } as const) : {};

  if (prop.type === "boolean") {
    return (
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={id} className="text-sm font-normal">
          {prop.label}
        </Label>
        <Switch id={id} checked={value === true} onCheckedChange={(v) => onChange(v)} />
      </div>
    );
  }
  let control;
  switch (prop.type) {
    case "textarea":
      control = (
        <Textarea
          id={id}
          {...invalid}
          rows={3}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
        />
      );
      break;
    case "list":
      control = (
        <Textarea
          id={id}
          {...invalid}
          rows={4}
          className="font-mono text-xs"
          value={Array.isArray(value) ? value.join("\n") : ""}
          onChange={(e) => onChange(e.target.value.split("\n"))}
        />
      );
      break;
    case "select":
      control = (
        <Select value={typeof value === "string" ? value : ""} onValueChange={onChange}>
          <SelectTrigger id={id} className="h-9">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {prop.options?.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
      break;
    case "number": {
      const n = typeof value === "number" ? value : (prop.min ?? 0);
      control = (
        <div className="flex items-center gap-3">
          <Slider
            id={id}
            aria-label={prop.label}
            min={prop.min ?? 0}
            max={prop.max ?? 100}
            step={prop.step ?? 1}
            value={[n]}
            onValueChange={(v) => onChange(v[0] ?? n)}
            className="flex-1"
          />
          <Input
            aria-label={`${prop.label} value`}
            type="number"
            className="h-8 w-20 font-mono text-xs"
            value={n}
            min={prop.min}
            max={prop.max}
            onChange={(e) => onChange(Number(e.target.value))}
          />
        </div>
      );
      break;
    }
    case "color": {
      const s = typeof value === "string" ? value : "";
      control = (
        <div className="flex items-center gap-2">
          <input
            aria-label={`${prop.label} picker`}
            type="color"
            value={/^#[0-9a-f]{6}$/i.test(s) ? s : "#fe7f2d"}
            onChange={(e) => onChange(e.target.value)}
            className="h-9 w-10 shrink-0 cursor-pointer rounded-md border bg-transparent p-1"
          />
          <Input
            id={id}
            {...invalid}
            placeholder="Theme default"
            className="h-9 font-mono text-xs"
            value={s}
            onChange={(e) => onChange(e.target.value)}
          />
        </div>
      );
      break;
    }
    default:
      control = (
        <Input
          id={id}
          {...invalid}
          type={prop.type === "url" ? "url" : "text"}
          className="h-9"
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
        />
      );
  }
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <Label htmlFor={id} className="text-sm font-normal">
          {prop.label}
          {prop.required && <span className="text-muted-foreground"> *</span>}
        </Label>
        {bindBadge}
      </div>
      {control}
      {hint}
    </div>
  );
}
