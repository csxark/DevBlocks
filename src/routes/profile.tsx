import { createFileRoute, Link } from "@tanstack/react-router";
import { ProfileEditor } from "@/components/profile/ProfileEditor";
import { ComponentPreview, PreviewStage } from "@/components/preview/ComponentPreview";
import { Button } from "@/components/ui/button";
import { getComponent } from "@devblocks/registry";
import { getTheme } from "@devblocks/core";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Developer profile — DevBlocks" },
      { name: "description", content: "Edit the developer profile every DevBlocks component uses. Saved in your browser." },
      { property: "og:title", content: "Developer profile — DevBlocks" },
      { property: "og:description", content: "Edit the developer profile every DevBlocks component uses." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const hero = getComponent("profile-hero");
  const stats = getComponent("developer-stats");
  const contributions = getComponent("contribution-timeline");
  const theme = getTheme("github-dark");
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6">
      <p className="font-mono text-xs uppercase tracking-widest text-primary">Profile</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Your developer profile</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">Every component reads from this one profile, so changes show up everywhere. It's saved in this browser only. Statistics remain labelled as sample data until you explicitly import public GitHub metrics.</p>
      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <ProfileEditor />
        <aside className="space-y-3 lg:sticky lg:top-20 lg:self-start">
          <h2 className="text-sm font-semibold">Live preview</h2>
          <PreviewStage className="grid gap-3 p-4">
            {hero && <ComponentPreview component={hero} config={hero.defaults} theme={theme} />}
            {stats && <ComponentPreview component={stats} config={stats.defaults} theme={theme} />}
            {contributions && <ComponentPreview component={contributions} config={contributions.defaults} theme={theme} />}
          </PreviewStage>
          <Button asChild variant="outline" className="h-10 w-full"><Link to="/playground">Open the playground</Link></Button>
        </aside>
      </div>
    </div>
  );
}
