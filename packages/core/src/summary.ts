import { formatCount } from "./config.ts";
import type { ComponentConfiguration, ComponentManifest, PropValue } from "./types.ts";

const isBlank = (v: PropValue | undefined) =>
  v === undefined ||
  v === "" ||
  v === 0 ||
  v === false ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === "string" && !v.trim());

const isKeyChar = (code: number) =>
  (code >= 48 && code <= 57) || // 0-9
  (code >= 65 && code <= 90) || // A-Z
  (code >= 97 && code <= 122) || // a-z
  code === 95; // _

function fill(
  template: string,
  config: ComponentConfiguration,
): { text: string; missing: boolean } {
  let missing = false;
  let out = "";
  let pos = 0;
  const len = template.length;

  while (pos < len) {
    const open = template.indexOf("{", pos);
    if (open === -1) {
      out += template.slice(pos);
      break;
    }
    out += template.slice(pos, open);

    let k = open + 1;
    while (k < len && isKeyChar(template.charCodeAt(k))) k += 1;
    if (k === open + 1) {
      out += "{";
      pos = open + 1;
      continue;
    }

    const key = template.slice(open + 1, k);
    let fmt: "count" | undefined;
    if (template.startsWith(":count", k)) {
      fmt = "count";
      k += 6;
    }

    let fallback: string | undefined;
    if (k < len && template.charCodeAt(k) === 124 /* | */) {
      const close = template.indexOf("}", k + 1);
      if (close === -1) {
        out += template.slice(open);
        break;
      }
      fallback = template.slice(k + 1, close);
      pos = close + 1;
    } else if (k < len && template.charCodeAt(k) === 125 /* } */) {
      pos = k + 1;
    } else {
      out += template.slice(open, k);
      pos = k;
      continue;
    }

    const v = config[key];
    if (isBlank(v)) {
      if (fallback === undefined) missing = true;
      out += fallback ?? "";
    } else if (fmt === "count" && typeof v === "number") {
      out += formatCount(v);
    } else {
      out += Array.isArray(v) ? v.join(", ") : String(v);
    }
  }
  return { text: out, missing };
}

/** Expands a manifest summary template in linear time. `[...]` groups vanish when a value inside them is empty or zero. */
export function expandTemplate(template: string, config: ComponentConfiguration): string {
  let withGroups = "";
  let pos = 0;
  while (pos < template.length) {
    const open = template.indexOf("[", pos);
    if (open === -1) {
      withGroups += template.slice(pos);
      break;
    }
    const close = template.indexOf("]", open + 1);
    if (close === -1) {
      withGroups += template.slice(pos);
      break;
    }
    withGroups += template.slice(pos, open);
    const r = fill(template.slice(open + 1, close), config);
    withGroups += r.missing ? "" : r.text;
    pos = close + 1;
  }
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
