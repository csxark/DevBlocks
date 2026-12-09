import { Link } from "react-router";
import { Boxes, FileCode2, Layers, Palette, SquareTerminal } from "lucide-react";
import { useDocumentMeta } from "@/application/DocumentHead";
import { CodeBlock } from "@/components/editor/CodeBlock";

const SCHEMA = `interface RegistryComponent {
  meta: ComponentMetadata;          // id, slug, name, category, version, author, license, targets…
  preview: PreviewMetadata;         // natural width + accessible description
  properties: ComponentProperty[];  // drives inspector controls and validation
  defaults: ComponentConfiguration; // values for unbound properties
  themes: string[] | "all";
  examples: ComponentExample[];
  docs: ComponentDocs;
  renderer: RendererConfig;         // how each export target is produced
  summary: ComponentSummary;        // alt-text template, e.g. "{name|Your name}"
}

// Manifests are plain data in @devblocks/registry. A property with
// \`bind: { field: "displayName" }\` follows the shared DeveloperProfile until overridden.
// React views live in @devblocks/react, SVG renderers in @devblocks/renderer-svg.`;

export function DocsPage() {
  useDocumentMeta({
    title: "Documentation — DevBlocks",
    description: "Learn how DevBlocks components, themes and exports work.",
    ogType: "website",
    twitterCard: "summary",
  });
  const concepts = [
    {
      icon: Boxes,
      title: "Registry",
      text: "Every component is a typed definition with metadata, a property schema and defaults. The website, the CLI and the React library all read the same data from @devblocks/registry.",
    },
    {
      icon: Palette,
      title: "Themes",
      text: "Themes are token sets (background, surface, border, foreground, muted, accent). Components never hard-code colors.",
    },
    {
      icon: Layers,
      title: "Renderers",
      text: "Adapters turn a component plus config plus theme into Markdown, SVG or React code. Markdown and React are text templates; SVG is drawn by the Satori engine with bundled fonts, validated, and identical for identical input.",
    },
    {
      icon: FileCode2,
      title: "GitHub exports",
      text: "READMEs can't run JavaScript. DevBlocks exports a static SVG you commit, plus Markdown that references it with alt text.",
    },
  ];
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <p className="font-mono text-xs uppercase tracking-widest text-primary">Documentation</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Getting started with DevBlocks</h1>
      <p className="mt-3 text-muted-foreground">
        DevBlocks is made of five local packages — core, registry, renderer-svg, react and cli —
        that this website uses directly. None of them is published to npm yet.
      </p>

      <h2 className="mt-12 text-xl font-semibold">Quick start</h2>
      <ol className="mt-4 list-decimal space-y-2 pl-5 text-muted-foreground">
        <li>
          Browse{" "}
          <Link to="/components" className="text-foreground underline underline-offset-2">
            components
          </Link>{" "}
          and open one to preview it.
        </li>
        <li>
          Open the{" "}
          <Link to="/playground" className="text-foreground underline underline-offset-2">
            playground
          </Link>
          , add blocks and edit their properties.
        </li>
        <li>
          Export: download each SVG into <code className="font-mono text-sm">./devblocks/</code> in
          your profile repository, then paste the Markdown into your README.
        </li>
      </ol>

      <h2 className="mt-12 text-xl font-semibold">Core concepts</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {concepts.map((c) => (
          <div key={c.title} className="rounded-xl border bg-card p-5">
            <c.icon className="size-5 text-primary" />
            <h3 className="mt-3 font-medium">{c.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{c.text}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-12 text-xl font-semibold">Component schema</h2>
      <div className="mt-4">
        <CodeBlock code={SCHEMA} filename="types.ts" />
      </div>

      <h2 className="mt-12 flex items-center gap-2 text-xl font-semibold">
        <SquareTerminal className="size-5 text-primary" /> CLI{" "}
        <span className="rounded border px-1.5 py-0.5 font-mono text-[10px] font-normal text-muted-foreground">
          local, not on npm
        </span>
      </h2>
      <p className="mt-2 text-muted-foreground">
        The CLI runs from this repository (npm run build:cli, then npm run devblocks …). It is not
        published to npm yet.
      </p>
      <ul className="mt-4 space-y-2 font-mono text-sm">
        <li className="rounded-md border bg-code-bg px-3 py-2">
          <span className="text-primary">$</span> devblocks init
        </li>
        <li className="rounded-md border bg-code-bg px-3 py-2">
          <span className="text-primary">$</span> devblocks add profile-hero --theme tokyo-night
        </li>
        <li className="rounded-md border bg-code-bg px-3 py-2">
          <span className="text-primary">$</span> devblocks build &amp;&amp; devblocks sync
        </li>
      </ul>

      <h2 className="mt-12 text-xl font-semibold">Community Registry (Declarative Ecosystem)</h2>
      <p className="mt-2 text-muted-foreground">
        Browse declarative presets and compositions in the{" "}
        <Link to="/community" className="text-foreground underline underline-offset-2">
          Community Registry
        </Link>
        , or validate your own JSON manifest on the{" "}
        <Link to="/community/submit" className="text-foreground underline underline-offset-2">
          Submit
        </Link>{" "}
        page. Community artifacts reference only the eight trusted built-in renderers and never
        execute remote code.
      </p>
    </div>
  );
}
