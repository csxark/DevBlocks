import { Download, Plus, RotateCcw, Trash2, Upload } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { downloadText } from "@/lib/clipboard";
import { parseProfileJson, serializeProfile } from "@devblocks/core";
import { defaultProfile } from "@/profile/defaults";
import { resetProfile, setProfile, useProfile } from "@/profile/store";
import { isValidUrl } from "@devblocks/core";
import type { DeveloperProfile } from "@devblocks/core";
import { GithubConnection } from "./GithubConnection";

const urlError = (v: string) =>
  v && !isValidUrl(v) ? "Use a full URL starting with https://" : undefined;

function Field({
  id,
  label,
  value,
  onChange,
  url,
  multiline,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  url?: boolean | undefined;
  multiline?: boolean;
  placeholder?: string;
}) {
  const err = url ? urlError(value) : undefined;
  const common = {
    id,
    value,
    placeholder,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
    ...(err ? { "aria-invalid": true, "aria-describedby": `${id}-err` } : {}),
  };
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id} className="text-sm font-normal">
        {label}
      </Label>
      {multiline ? (
        <Textarea rows={3} {...common} />
      ) : (
        <Input type={url ? "url" : "text"} className="h-10" {...common} />
      )}
      {err && (
        <p id={`${id}-err`} className="text-xs text-destructive">
          {err}
        </p>
      )}
    </div>
  );
}

function Section({
  title,
  desc,
  children,
  action,
}: {
  title: string;
  desc?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="rounded-xl border bg-card p-4 sm:p-5">
      <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold">{title}</h2>
          {desc && <p className="mt-0.5 text-sm text-muted-foreground">{desc}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

type TextFieldKey<T> = {
  [K in keyof T]: Exclude<T[K], undefined> extends string | string[] ? K : never;
}[keyof T] &
  string;

/** Repeatable rows of string fields (links, projects, experience, contributions). */
function Rows<T extends object>({
  name,
  items,
  blank,
  fields,
  onChange,
}: {
  name: string;
  items: T[];
  blank: T;
  fields: { key: TextFieldKey<T>; label: string; url?: boolean; list?: boolean; wide?: boolean }[];
  onChange: (items: T[]) => void;
}) {
  const set = (i: number, key: TextFieldKey<T>, v: string | string[]) =>
    onChange(items.map((it, j) => (j === i ? ({ ...it, [key]: v } as T) : it)));
  return (
    <div className="space-y-3">
      {items.length === 0 && <p className="text-sm text-muted-foreground">None yet.</p>}
      {items.map((it, i) => (
        <div key={i} className="grid gap-3 rounded-lg border p-3 sm:grid-cols-2">
          {fields.map((f) => {
            const v = it[f.key];
            const id = `${name}-${i}-${f.key}`;
            return (
              <div key={f.key} className={f.wide ? "sm:col-span-2" : ""}>
                {f.list ? (
                  <Field
                    id={id}
                    label={`${f.label} (comma separated)`}
                    value={Array.isArray(v) ? v.join(", ") : ""}
                    onChange={(s) =>
                      set(
                        i,
                        f.key,
                        s.split(",").map((x) => x.trimStart()),
                      )
                    }
                  />
                ) : (
                  <Field
                    id={id}
                    label={f.label}
                    value={typeof v === "string" ? v : ""}
                    url={f.url}
                    onChange={(s) => set(i, f.key, s)}
                  />
                )}
              </div>
            );
          })}
          <div className="sm:col-span-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-9 text-destructive hover:text-destructive"
              onClick={() => onChange(items.filter((_, j) => j !== i))}
            >
              <Trash2 /> Remove
            </Button>
          </div>
        </div>
      ))}
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="h-9"
        onClick={() => onChange([...items, { ...blank }])}
      >
        <Plus /> Add
      </Button>
    </div>
  );
}

export function ProfileEditor() {
  const p = useProfile();
  const fileRef = useRef<HTMLInputElement>(null);
  const patch = (part: Partial<DeveloperProfile>) => {
    const githubFieldSources = { ...p.githubFieldSources };
    for (const field of ["displayName", "bio", "githubUrl", "blogUrl", "avatarUrl"] as const) {
      if (Object.hasOwn(part, field)) githubFieldSources[field] = { source: "manual" };
    }
    setProfile({
      ...p,
      ...part,
      ...(Object.keys(githubFieldSources).length ? { githubFieldSources } : {}),
    });
  };

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 1_000_000) {
      toast.error("That file is larger than 1 MB.");
      return;
    }
    const r = parseProfileJson(await file.text(), defaultProfile);
    if (r.ok) {
      setProfile(r.profile);
      toast.success("Profile imported");
    } else toast.error(`Couldn't import: ${r.error}`);
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="h-10" onClick={() => fileRef.current?.click()}>
          <Upload /> Import JSON
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-label="Import profile JSON"
          onChange={(e) => onImport(e.target.files?.[0])}
        />
        <Button
          variant="outline"
          className="h-10"
          onClick={() =>
            downloadText(serializeProfile(p), "devblocks-profile.json", "application/json")
          }
        >
          <Download /> Export JSON
        </Button>
        <Button
          variant="ghost"
          className="h-10"
          onClick={() => {
            resetProfile();
            toast("Profile reset to defaults");
          }}
        >
          <RotateCcw /> Reset to defaults
        </Button>
      </div>

      <Section
        title="Identity"
        desc="Used by Profile Hero, stats, timeline, terminal and maintainer blocks."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="pf-name"
            label="Display name"
            value={p.displayName}
            onChange={(v) => patch({ displayName: v })}
            placeholder="Your name"
          />
          <Field
            id="pf-username"
            label="GitHub username"
            value={p.username}
            onChange={(v) => patch({ username: v })}
            placeholder="Enter your GitHub username"
          />
          <Field
            id="pf-github"
            label="GitHub profile URL"
            url
            value={p.githubUrl}
            onChange={(v) => patch({ githubUrl: v })}
            placeholder="https://github.com/your-username"
          />
          <Field
            id="pf-blog"
            label="Blog URL"
            url
            value={p.blogUrl ?? ""}
            onChange={(v) => patch({ blogUrl: v })}
          />
          <Field
            id="pf-avatar"
            label="Avatar URL"
            url
            value={p.avatarUrl}
            onChange={(v) => patch({ avatarUrl: v })}
            placeholder="https://…"
          />
          <div className="sm:col-span-2">
            <Field
              id="pf-tagline"
              label="Tagline"
              value={p.tagline}
              onChange={(v) => patch({ tagline: v })}
              placeholder="One line about what you build"
            />
          </div>
          <div className="sm:col-span-2">
            <Field
              id="pf-bio"
              label="Biography"
              multiline
              value={p.bio}
              onChange={(v) => patch({ bio: v })}
            />
          </div>
        </div>
      </Section>

      <GithubConnection />

      <Section title="Skills" desc="One per line. Feeds Skill Matrix, Tech Stack and Terminal.">
        <Label htmlFor="pf-skills" className="sr-only">
          Skills
        </Label>
        <Textarea
          id="pf-skills"
          rows={5}
          className="font-mono text-sm"
          value={p.skills.join("\n")}
          onChange={(e) => patch({ skills: e.target.value.split("\n") })}
          placeholder={"TypeScript\nReact"}
        />
      </Section>

      <Section title="Projects" desc="The first project appears in Project Showcase.">
        <Rows
          name="project"
          items={p.projects}
          blank={{ name: "", description: "", url: "", tags: [] }}
          onChange={(projects) => patch({ projects })}
          fields={[
            { key: "name", label: "Name" },
            { key: "url", label: "Repository URL", url: true },
            { key: "description", label: "Description", wide: true },
            { key: "tags", label: "Tags", list: true, wide: true },
          ]}
        />
      </Section>

      <Section title="Open-source contributions" desc="Listed in the Maintainer Card.">
        <Rows
          name="contrib"
          items={p.contributions}
          blank={{ project: "", description: "", url: "" }}
          onChange={(contributions) => patch({ contributions })}
          fields={[
            { key: "project", label: "Project" },
            { key: "url", label: "URL", url: true },
            { key: "description", label: "What you did", wide: true },
          ]}
        />
      </Section>

      <Section title="Experience">
        <Rows
          name="exp"
          items={p.experience}
          blank={{ role: "", organization: "", period: "" }}
          onChange={(experience) => patch({ experience })}
          fields={[
            { key: "role", label: "Role" },
            { key: "organization", label: "Organization" },
            { key: "period", label: "Period" },
          ]}
        />
      </Section>

      <Section title="Social links">
        <Rows
          name="link"
          items={p.links}
          blank={{ label: "", url: "" }}
          onChange={(links) => patch({ links })}
          fields={[
            { key: "label", label: "Label" },
            { key: "url", label: "URL", url: true },
          ]}
        />
      </Section>
    </div>
  );
}
