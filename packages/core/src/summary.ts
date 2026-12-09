import { formatCount } from "./config.ts";
import type { ComponentConfiguration, ComponentManifest, PropValue } from "./types.ts";

const isBlank = (v: PropValue | undefined) =>
  v === undefined ||
  v === "" ||
  v === 0 ||
  v === false ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === "string" && !v.trim());

function fill(
  template: string,
  config: ComponentConfiguration,
): { text: string; missing: boolean } {
  let missing = false;
  const text = template.replace(
    /\{([a-zA-Z0-9_]+)(?::(count))?(?:\|([^}]*))?\}/g,
    (_m, key: string, fmt: string | undefined, fallback: string | undefined) => {
      const v = config[key];
      if (isBlank(v)) {
        if (fallback === undefined) missing = true;
        return fallback ?? "";
      }
      if (fmt === "count" && typeof v === "number") return formatCount(v);
      return Array.isArray(v) ? v.join(", ") : String(v);
    },
  );
  return { text, missing };
}

/** Expands a manifest summary template. `[...]` groups vanish when a value inside them is empty or zero. */
export function expandTemplate(template: string, config: ComponentConfiguration): string {
  const withGroups = template.replace(/\[([^\]]*)\]/g, (_m, inner: string) => {
    const r = fill(inner, config);
    return r.missing ? "" : r.text;
  });
  return fill(withGroups, config).text;
}

/** Title and subtitle describing a configured component; used for alt text and accessible names. */
export function summarize(
  component: Pick<ComponentManifest, "summary">,
  config: ComponentConfiguration,
): { title: string; subtitle: string } {
  return {
    title: expandTemplate(component.summary.title, config),
    subtitle: component.summary.subtitle ? expandTemplate(component.summary.subtitle, config) : "",
  };
}
