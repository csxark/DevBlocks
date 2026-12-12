import { Link } from "react-router";
import {
  ArrowRight,
  Boxes,
  Code2,
  FileCode2,
  GitFork,
  Search,
  SlidersHorizontal,
  SquareTerminal,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { useDocumentMeta } from "@/application/DocumentHead";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ComponentPreview, PreviewStage } from "@/components/preview/ComponentPreview";
import { ComponentCard } from "@/components/registry/ComponentCard";
import { setProfile, useProfile } from "@/profile/store";
import { getComponent } from "@devblocks/registry";
import { getTheme, themes } from "@devblocks/core";

const HERO_THEMES = ["github-dark", "tokyo-night", "nord", "github-light", "dracula"];

export function LandingPage() {
  useDocumentMeta({
    title: "DevBlocks — Build beautiful developer profiles",
    description: "An open-source component registry for GitHub READMEs and React applications.",
    ogType: "website",
    twitterCard: "summary_large_image",
  });
  return (
    <>
      <Hero />
      <Showcase />
      <HowItWorks />
      <Capabilities />
      <Composition />
      <OpenSource />
      <FinalCta />
    </>
  );
}

function Section({
  eyebrow,
  title,
  desc,
  children,
}: {
  eyebrow: string;
  title: string;
  desc?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6">
      <p className="font-mono text-xs uppercase tracking-widest text-primary">{eyebrow}</p>
      <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h2>
      {desc && <p className="mt-3 max-w-2xl text-muted-foreground">{desc}</p>}
      <div className="mt-10">{children}</div>
    </section>
  );
}

function Hero() {
  const [themeId, setThemeId] = useState("github-dark");
  const profile = useProfile();
  const [handleInput, setHandleInput] = useState("");
  const hero = getComponent("profile-hero")!;
  const stats = getComponent("developer-stats")!;
  const theme = getTheme(themeId);
  const currentHandle = profile.username.trim();
  const previewProfile = currentHandle
    ? profile
    : { ...profile, displayName: profile.displayName || "Your name" };
  return (
    <section className="relative overflow-hidden border-b">
      <div className="absolute inset-0 bg-[linear-gradient(var(--border)_1px,transparent_1px),linear-gradient(90deg,var(--border)_1px,transparent_1px)] [background-size:48px_48px] opacity-40 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
      <div className="relative mx-auto grid max-w-[1200px] items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:py-28">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Link
            to="/docs"
            className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <span className="size-1.5 rounded-full bg-primary" /> Open source · Phase 1 preview{" "}
            <ArrowRight className="size-3" />
          </Link>
          <h1 className="mt-6 text-4xl font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl">
            Build beautiful developer profiles.{" "}
            <span className="text-muted-foreground">One component at a time.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            An open-source component registry for GitHub READMEs and React applications. Discover,
            customize, preview and export developer-focused components.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/components">
                Explore Components <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/playground">Open Playground</Link>
            </Button>
          </div>
          <div className="mt-8 inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 font-mono text-xs text-muted-foreground">
            <span className="text-primary">$</span> devblocks add profile-hero{" "}
            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px]">local CLI</span>
          </div>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
        >
          <PreviewStage className="p-5 sm:p-8">
            <div
              className="mb-4 flex flex-wrap gap-1.5"
              role="radiogroup"
              aria-label="Preview theme"
            >
              {HERO_THEMES.map((id) => {
                const t = getTheme(id);
                return (
                  <button
                    key={id}
                    role="radio"
                    aria-checked={id === themeId}
                    onClick={() => setThemeId(id)}
                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors ${id === themeId ? "border-primary bg-card text-foreground" : "bg-card/60 text-muted-foreground hover:text-foreground"}`}
                  >
                    <span
                      className="size-2.5 rounded-full"
                      style={{ background: t.tokens.accent }}
                    />
                    {t.name}
                  </button>
                );
              })}
            </div>
            <form
              className="mb-4 flex flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const clean = handleInput.trim().replace(/^@+/, "");
                if (!clean) return;
                setProfile({
                  ...profile,
                  username: clean,
                  githubUrl: profile.githubUrl || `https://github.com/${encodeURIComponent(clean)}`,
                });
                setHandleInput("");
              }}
            >
              <Input
                aria-label="Enter your GitHub username"
                placeholder={
                  currentHandle ? `GitHub: @${currentHandle}` : "Enter your GitHub username"
                }
                value={handleInput}
                onChange={(e) => setHandleInput(e.target.value)}
                className="h-8 min-w-0 flex-1 bg-background text-xs sm:max-w-56"
              />
              <Button
                type="submit"
                size="sm"
                variant="secondary"
                className="h-8 text-xs"
                disabled={!handleInput.trim().replace(/^@+/, "")}
              >
                Preview handle
              </Button>
            </form>
            <div className="grid gap-3">
              <ComponentPreview
                component={hero}
                config={{
                  ...hero.defaults,
                  name: previewProfile.displayName,
                  username: previewProfile.username,
                }}
                theme={theme}
              />
              <ComponentPreview
                component={stats}
                config={{ ...stats.defaults, username: previewProfile.username }}
                theme={theme}
              />
            </div>
          </PreviewStage>
        </motion.div>
      </div>
    </section>
  );
}

function Showcase() {
  const slugs = ["skill-matrix", "project-showcase", "terminal-intro"];
  return (
    <Section
      eyebrow="Registry"
      title="Real components, ready to ship."
      desc="Each block is themeable, typed, and exports to GitHub Markdown, SVG or React."
    >
      <div className="grid gap-5 md:grid-cols-3">
        {slugs.map((s) => {
          const c = getComponent(s);
          return c ? (
            <ComponentCard
              key={s}
              component={c}
              themeId={s === "terminal-intro" ? "tokyo-night" : "github-dark"}
            />
          ) : null;
        })}
      </div>
      <div className="mt-8">
        <Button asChild variant="outline">
          <Link to="/components">
            Browse all components <ArrowRight />
          </Link>
        </Button>
      </div>
    </Section>
  );
}

function HowItWorks() {
  const steps = [
    {
      icon: Search,
      title: "Discover",
      text: "Search the registry by category, tag or format to find reusable blocks.",
    },
    {
      icon: SlidersHorizontal,
      title: "Customize",
      text: "Tune every property in the visual playground and see changes instantly.",
    },
    {
      icon: FileCode2,
      title: "Export",
      text: "Copy README Markdown, download the SVG, or drop the React component in.",
    },
  ];
  return (
    <div className="border-y bg-card/40">
      <Section eyebrow="How it works" title="From idea to README in three steps.">
        <ol className="grid gap-px overflow-hidden rounded-xl border bg-border md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="bg-background p-6">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs text-muted-foreground">0{i + 1}</span>
                <s.icon className="size-4 text-primary" />
              </div>
              <h3 className="mt-4 font-medium">{s.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>
      </Section>
    </div>
  );
}

function Capabilities() {
  const items = [
    {
      icon: Boxes,
      title: "Component registry",
      text: "Typed metadata, property schemas and theme tokens: one source of truth for every block.",
    },
    {
      icon: SlidersHorizontal,
      title: "Visual playground",
      text: "Compose blocks, edit properties, switch themes and preview GitHub, web and mobile views.",
    },
    {
      icon: Code2,
      title: "Export pipeline",
      text: "Deterministic adapters turn each block into Markdown, SVG or React. A full renderer is planned.",
    },
    {
      icon: SquareTerminal,
      title: "CLI",
      text: "devblocks add installs blocks into your repository from the same registry and renders them locally. Not on npm yet.",
    },
  ];
  return (
    <Section eyebrow="Platform" title="Built like real developer tooling.">
      <div className="grid gap-5 sm:grid-cols-2">
        {items.map((i) => (
          <div key={i.title} className="rounded-xl border bg-card p-6 shadow-(--shadow-panel)">
            <i.icon className="size-5 text-primary" />
            <h3 className="mt-4 font-medium">{i.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{i.text}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}

function Composition() {
  const profile = useProfile();
  const theme = getTheme("catppuccin-mocha");
  const blocks = ["profile-hero", "terminal-intro", "contribution-timeline", "tech-stack-grid"]
    .map((s) => getComponent(s))
    .filter((c) => c !== undefined);
  return (
    <Section
      eyebrow="Composition"
      title="Assemble blocks into one profile."
      desc="Stack components in any order with a shared theme. This is the same composition the playground produces."
    >
      <PreviewStage className="mx-auto max-w-2xl p-4 sm:p-8">
        <div className="mb-4 flex items-center gap-2 font-mono text-xs text-muted-foreground">
          <span className="size-2 rounded-full bg-primary" /> {profile.username || "you"} /
          README.md · {theme.name}
        </div>
        <div className="grid gap-3">
          {blocks.map((c) => (
            <ComponentPreview key={c.meta.slug} component={c} config={c.defaults} theme={theme} />
          ))}
        </div>
      </PreviewStage>
    </Section>
  );
}

function OpenSource() {
  return (
    <div className="border-y bg-card/40">
      <Section
        eyebrow="Open source"
        title="Owned by the community. Owned by you."
        desc="Components are plain, typed definitions you can fork, restyle and keep in your own repository. No lock-in and no hosted dependency."
      >
        <div className="grid gap-5 md:grid-cols-3">
          {[
            {
              icon: GitFork,
              title: "Contribute components",
              text: "Add a metadata file, a property schema and a renderer.",
            },
            {
              icon: Users,
              title: "Share themes",
              text: `Start from ${themes.length} built-in token sets, or publish your own.`,
            },
            {
              icon: Boxes,
              title: "Local ownership",
              text: "Exports are static files committed to your repo.",
            },
          ].map((i) => (
            <div key={i.title} className="flex gap-4">
              <i.icon className="mt-0.5 size-5 shrink-0 text-primary" />
              <div>
                <h3 className="font-medium">{i.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{i.text}</p>
              </div>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}

function FinalCta() {
  return (
    <section className="mx-auto max-w-[1200px] px-4 py-24 text-center sm:px-6">
      <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        Start building with DevBlocks.
      </h2>
      <p className="mx-auto mt-3 max-w-lg text-muted-foreground">
        Pick a component, make it yours, and ship it to your profile today.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button asChild size="lg">
          <Link to="/playground">
            Open Playground <ArrowRight />
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/components">Explore Components</Link>
        </Button>
      </div>
    </section>
  );
}
