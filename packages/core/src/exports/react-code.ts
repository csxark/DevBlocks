import type {
  ComponentConfiguration,
  PropValue,
  RegistryComponent,
  ThemeDefinition,
} from "../types.ts";

export const pascal = (slug: string) =>
  slug
    .split("-")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join("");

export function propToJsx(key: string, v: PropValue): string {
  if (typeof v === "string") return `${key}=${JSON.stringify(v)}`;
  if (typeof v === "boolean") return v ? key : `${key}={false}`;
  if (typeof v === "number") return `${key}={${v}}`;
  return `${key}={${JSON.stringify(v)}}`;
}

/** React usage example for @devblocks/react (a local workspace package; not on npm yet). */
export function renderReact(
  component: RegistryComponent,
  config: ComponentConfiguration,
  theme: ThemeDefinition,
): string {
  const name = pascal(component.meta.slug);
  const props = Object.entries(config)
    .filter(([, v]) => v !== "")
    .map(([k, v]) => `      ${propToJsx(k, v)}`);
  return [
    `// @devblocks/react is a local workspace package and is not published to npm yet.`,
    `import { ${name} } from "@devblocks/react";`,
    ``,
    `export function Profile() {`,
    `  return (`,
    `    <${name}`,
    `      theme="${theme.id}"`,
    ...props,
    `    />`,
    `  );`,
    `}`,
  ].join("\n");
}
