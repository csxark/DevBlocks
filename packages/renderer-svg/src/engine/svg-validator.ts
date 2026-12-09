import { XMLParser, XMLValidator } from "fast-xml-parser";

/** Elements a DevBlocks SVG may contain. Satori output stays inside this set. */
const ALLOWED = new Set([
  "svg",
  "g",
  "defs",
  "title",
  "desc",
  "path",
  "rect",
  "circle",
  "ellipse",
  "line",
  "polyline",
  "polygon",
  "mask",
  "clipPath",
  "pattern",
  "linearGradient",
  "radialGradient",
  "stop",
  "image",
  "text",
  "tspan",
  "filter",
  "feGaussianBlur",
  "feFlood",
  "feComposite",
  "feOffset",
  "feMerge",
  "feMergeNode",
  "feBlend",
  "feColorMatrix",
  "feDropShadow",
]);
const SAFE_HREF = /^(#[\w-]+|data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/]+={0,2})$/;
const NUM = /^\d+(\.\d+)?$/;

export interface SvgValidation {
  valid: boolean;
  errors: string[];
  width: number;
  height: number;
  viewBox: string;
}

type Node = Record<string, unknown>;

/** Parses the SVG as XML and enforces the security rules. Never trusts a string just because it is non-empty. */
export function validateSvg(svg: string): SvgValidation {
  const errors: string[] = [];
  const fail = (e: string): SvgValidation => ({
    valid: false,
    errors: [...errors, e],
    width: 0,
    height: 0,
    viewBox: "",
  });
  if (typeof svg !== "string" || !svg.trim()) return fail("Output is empty.");
  if (/<!DOCTYPE|<!ENTITY/i.test(svg))
    return fail("DOCTYPE and entity declarations are not allowed.");
  const xml = XMLValidator.validate(svg);
  if (xml !== true) return fail(`Malformed XML: ${xml.err.msg} (line ${xml.err.line}).`);

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "",
    preserveOrder: true,
    allowBooleanAttributes: true,
    processEntities: false,
  });
  const tree = parser.parse(svg) as Node[];
  const roots = tree.filter((n) => !("?xml" in n) && !("#comment" in n));
  if (roots.length !== 1) return fail("Expected exactly one root element.");
  const root = roots[0]!;
  const rootName = Object.keys(root).find((k) => k !== ":@");
  if (rootName !== "svg") return fail("Root element must be <svg>.");
  const rootAttrs = (root[":@"] ?? {}) as Record<string, string>;
  if (rootAttrs["xmlns"] !== "http://www.w3.org/2000/svg")
    errors.push("Root <svg> must declare the SVG namespace.");
  const w = rootAttrs["width"] ?? "",
    h = rootAttrs["height"] ?? "",
    vb = rootAttrs["viewBox"] ?? "";
  if (!NUM.test(w) || Number(w) <= 0) errors.push("Width must be a positive number.");
  if (!NUM.test(h) || Number(h) <= 0) errors.push("Height must be a positive number.");
  const vbParts = vb.trim().split(/\s+/).map(Number);
  if (
    vbParts.length !== 4 ||
    vbParts.some((n) => !Number.isFinite(n)) ||
    (vbParts[2] ?? 0) <= 0 ||
    (vbParts[3] ?? 0) <= 0
  )
    errors.push("viewBox must be four numbers with positive size.");

  const walk = (nodes: Node[]) => {
    for (const node of nodes) {
      const name = Object.keys(node).find((k) => k !== ":@");
      if (!name || name === "#text" || name === "#comment") continue;
      if (!ALLOWED.has(name)) {
        errors.push(`Element <${name}> is not allowed.`);
        continue;
      }
      const attrs = (node[":@"] ?? {}) as Record<string, string>;
      for (const [k, v] of Object.entries(attrs)) {
        const val = String(v);
        if (/^on/i.test(k)) errors.push(`Event handler attribute "${k}" is not allowed.`);
        if ((k === "href" || k === "xlink:href") && !SAFE_HREF.test(val.trim()))
          errors.push(`Reference "${val.slice(0, 40)}" is not allowed.`);
        if (/javascript:|vbscript:/i.test(val)) errors.push(`Script URL in "${k}" is not allowed.`);
        if (/url\(\s*['"]?(?!#)/i.test(val))
          errors.push(`External url() in "${k}" is not allowed.`);
      }
      const children = node[name];
      if (Array.isArray(children)) walk(children as Node[]);
    }
  };
  walk([root]);
  return {
    valid: errors.length === 0,
    errors,
    width: Number(w) || 0,
    height: Number(h) || 0,
    viewBox: vb,
  };
}
