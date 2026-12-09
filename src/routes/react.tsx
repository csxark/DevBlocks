import { useState } from "react";
import { useDocumentMeta } from "@/application/DocumentHead";
import { CodeBlock } from "@/components/editor/CodeBlock";
import { registry } from "@devblocks/registry";
import { themes } from "@devblocks/core";
import {
  ContributionTimeline,
  DeveloperStats,
  MaintainerCard,
  ProfileHero,
  ProjectShowcase,
  SkillMatrix,
  TechnologyStack,
  TerminalIntroduction,
} from "@devblocks/react";
import type { ComponentType } from "react";

/** Public component name for each registry slug, with a realistic advanced example. Example data is illustrative. */
const DEMOS: {
  slug: string;
  name: string;
  C: ComponentType<Record<string, unknown>>;
  basic: Record<string, unknown>;
  advanced: Record<string, unknown>;
}[] = [
  {
    slug: "profile-hero",
    name: "ProfileHero",
    C: ProfileHero as never,
    basic: { name: "Ada Lovelace", username: "ada" },
    advanced: {
      name: "Ada Lovelace",
      username: "ada",
      tagline: "Writing the first algorithms.",
      background: "bar",
      links: ["https://example.dev"],
    },
  },
  {
    slug: "developer-stats",
    name: "DeveloperStats",
    C: DeveloperStats as never,
    basic: { username: "ada" },
    advanced: { username: "ada", layout: "grid", showIssues: true },
  },
  {
    slug: "skill-matrix",
    name: "SkillMatrix",
    C: SkillMatrix as never,
    basic: { skills: ["TypeScript", "React", "Rust"] },
    advanced: { skills: ["TypeScript", "React", "Rust", "Go"], layout: "pills" },
  },
  {
    slug: "project-showcase",
    name: "ProjectShowcase",
    C: ProjectShowcase as never,
    basic: { title: "analytical-engine", description: "A general-purpose computer." },
    advanced: {
      title: "analytical-engine",
      description: "A general-purpose computer.",
      tags: ["math", "hardware"],
      status: "Active",
      repoUrl: "https://example.dev/engine",
    },
  },
  {
    slug: "contribution-timeline",
    name: "ContributionTimeline",
    C: ContributionTimeline as never,
    basic: { username: "ada" },
    advanced: { username: "ada", weeks: 52 },
  },
  {
    slug: "terminal-intro",
    name: "TerminalIntroduction",
    C: TerminalIntroduction as never,
    basic: { user: "ada", lines: ["$ whoami", "Ada Lovelace"] },
    advanced: {
      user: "ada",
      lines: ["$ whoami", "Ada Lovelace", "$ cat skills.txt", "Math · Engines"],
      showCursor: false,
    },
  },
  {
    slug: "maintainer-card",
    name: "MaintainerCard",
    C: MaintainerCard as never,
    basic: { name: "Ada Lovelace", projects: ["analytical-engine"] },
    advanced: {
      name: "Ada Lovelace",
      projects: ["analytical-engine", "notes"],
      since: "1843",
      sponsorsUrl: "https://example.dev/sponsor",
    },
  },
  {
    slug: "tech-stack-grid",
    name: "TechnologyStack",
    C: TechnologyStack as never,
    basic: { frontend: ["React"], backend: ["Node.js"] },
    advanced: {
      frontend: ["React", "Vite"],
      backend: ["Node.js", "Postgres"],
      tooling: ["Git"],
      showHeadings: false,
    },
  },
];

const jsx = (name: string, theme: string, props: Record<string, unknown>) =>
  `<${name}\n  theme="${theme}"\n${Object.entries(props)
    .map(
      ([k, v]) => `  ${k}=${typeof v === "string" ? JSON.stringify(v) : `{${JSON.stringify(v)}}`}`,
    )
    .join("\n")}\n/>`;

export function ReactPage() {
  useDocumentMeta({
    title: "React library — DevBlocks",
    description: "Use the eight DevBlocks components in any React app with @devblocks/react.",
    ogType: "website",
    twitterCard: "summary",
  });
  const [theme, setTheme] = useState("github-dark");
  return (
    <div className="mx-auto max-w-[1100px] px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">React library</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        <code className="font-mono text-sm">@devblocks/react</code> gives you the same eight
        components as real React components. Every preview on this page is the package itself,
        rendered live (and on the server first).
      </p>

      <section className="mt-10 min-w-0 space-y-3" aria-labelledby="install">
        <h2 id="install" className="text-xl font-semibold">
          Install
        </h2>
        <p className="text-sm text-muted-foreground">
          The packages are not on npm yet. Inside this repository they are workspace packages;
          outside it, build them and install the tarballs:
        </p>
        <CodeBlock
          filename="install.sh"
          code={`npm run build:packages\nnpm pack ./packages/core ./packages/registry ./packages/react\nnpm install ./devblocks-core-0.1.0.tgz ./devblocks-registry-0.1.0.tgz ./devblocks-react-0.1.0.tgz`}
        />
        <CodeBlock
          filename="Portfolio.tsx"
          code={`import { ProfileHero, SkillMatrix } from "@devblocks/react";\nimport "@devblocks/react/styles.css"; // optional\n\nexport function Portfolio() {\n  return (\n    <>\n      <ProfileHero name="Ada Lovelace" username="ada" theme="github-dark" />\n      <SkillMatrix skills={["Python", "React", "TypeScript"]} theme="github-dark" />\n    </>\n  );\n}`}
        />
        <p className="text-sm text-muted-foreground">
          React 18.2 or 19 is a peer dependency. No Tailwind required: styles are inline, theme
          tokens are exposed as <code className="font-mono">--db-*</code> CSS variables, and the
          optional stylesheet only adds focus rings, reduced-motion and small-screen padding.
        </p>
      </section>

      <section className="mt-10" aria-labelledby="theme-label">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="theme-label" className="text-xl font-semibold">
            Components
          </h2>
          <label className="ml-auto flex items-center gap-2 text-sm">
            Theme
            <select
              className="rounded-md border bg-background px-2 py-1"
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
            >
              {themes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-6 space-y-12">
          {DEMOS.map(({ slug, name, C, basic, advanced }) => {
            const m = registry.find((c) => c.meta.slug === slug)!;
            return (
              <article key={slug} id={slug} className="min-w-0 space-y-4">
                <h3 className="font-mono text-lg font-semibold">&lt;{name} /&gt;</h3>
                <p className="text-sm text-muted-foreground">{m.meta.description}</p>
                <div className="grid min-w-0 gap-4 md:grid-cols-2">
                  <div className="min-w-0 space-y-2">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">Basic</p>
                    <C theme={theme} {...basic} />
                    <CodeBlock
                      filename={`${name}.basic.tsx`}
                      code={jsx(name, theme, basic)}
                      maxHeight={200}
                    />
                  </div>
                  <div className="min-w-0 space-y-2">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">
                      Advanced
                    </p>
                    <C theme={theme} {...advanced} />
                    <CodeBlock
                      filename={`${name}.advanced.tsx`}
                      code={jsx(name, theme, advanced)}
                      maxHeight={200}
                    />
                  </div>
                </div>
                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full text-left text-sm">
                    <caption className="sr-only">{name} props</caption>
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="p-2">Prop</th>
                        <th className="p-2">Type</th>
                        <th className="p-2">Default</th>
                        <th className="p-2">Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {m.properties.map((p) => (
                        <tr key={p.key} className="border-t">
                          <td className="p-2 font-mono">{p.key}</td>
                          <td className="p-2 font-mono text-xs">
                            {p.type === "select"
                              ? p.options?.map((o) => `"${o.value}"`).join(" | ")
                              : p.type === "list"
                                ? "string[]"
                                : ["number", "boolean"].includes(p.type)
                                  ? p.type
                                  : "string"}
                          </td>
                          <td className="p-2 font-mono text-xs">
                            {m.defaults[p.key] !== undefined
                              ? JSON.stringify(m.defaults[p.key])
                              : "—"}
                          </td>
                          <td className="p-2 text-muted-foreground">
                            {p.bind ? `Follows profile: ${p.bind.label}. ` : ""}
                            {p.description ?? ""}
                          </td>
                        </tr>
                      ))}
                      <tr className="border-t">
                        <td className="p-2 font-mono">
                          theme, profile, className, style, id, aria-label
                        </td>
                        <td className="p-2 text-xs" colSpan={3}>
                          Shared by every component.
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="mt-12 space-y-2 text-sm text-muted-foreground" aria-labelledby="a11y">
        <h2 id="a11y" className="text-xl font-semibold text-foreground">
          Accessibility and SSR
        </h2>
        <p>
          Each component is a labelled region named from its content. Avatars have alt text, links
          only appear for valid http(s) URLs, decorative symbols are hidden from screen readers, and
          the stylesheet stops animation for people who prefer reduced motion.
        </p>
        <p>
          Components use no browser APIs while rendering, so they work with renderToString,
          streaming SSR and React Server Components that render client components.
        </p>
      </section>
    </div>
  );
}
