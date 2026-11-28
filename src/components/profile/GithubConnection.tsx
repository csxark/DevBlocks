import { useEffect, useMemo, useRef, useState } from "react";
import {
  createGithubRestProvider,
  GITHUB_CACHE_TTL_MS,
  GithubApiError,
  githubSnapshotSchema,
  makeGithubSnapshot,
  type GithubProvider,
  type GithubRateLimit,
  type GithubSnapshot,
} from "@devblocks/github";
import type { DeveloperProfile } from "@devblocks/core";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useProfile, setProfile } from "@/profile/store";

const STORAGE_KEY = "devblocks.github.snapshot.v1";
const FIELD_SELECTION_KEY = "devblocks.github.fields.v1";
let provider: GithubProvider | undefined;
const getProvider = () => {
  if (!provider) provider = createGithubRestProvider();
  return provider;
};
const FIELDS = ["displayName", "bio", "githubUrl", "blogUrl", "avatarUrl"] as const;
type Field = (typeof FIELDS)[number];
const METRICS = ["publicRepositories", "followers", "following", "publicGists"] as const;
type Metric = (typeof METRICS)[number];
const METRIC_LABELS: Record<Metric, string> = {
  publicRepositories: "Public repositories",
  followers: "Followers",
  following: "Following",
  publicGists: "Public gists",
};
const LABELS: Record<Field, string> = {
  displayName: "Display name",
  bio: "Bio",
  githubUrl: "Profile URL",
  blogUrl: "Blog URL",
  avatarUrl: "Avatar URL",
};

function readSnapshot(): GithubSnapshot | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = githubSnapshotSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    return Date.now() - Date.parse(parsed.data.fetchedAt) > GITHUB_CACHE_TTL_MS
      ? { ...parsed.data, status: "stale" }
      : parsed.data;
  } catch {
    return null;
  }
}
function readFields(): Field[] {
  try {
    const values = JSON.parse(localStorage.getItem(FIELD_SELECTION_KEY) ?? "[]") as unknown;
    return Array.isArray(values)
      ? values.filter((v): v is Field => FIELDS.includes(v as Field))
      : [];
  } catch {
    return [];
  }
}

export function GithubConnection() {
  const profile = useProfile();
  const [username, setUsername] = useState(profile.username);
  const [snapshot, setSnapshot] = useState<GithubSnapshot | null>(() =>
    typeof window === "undefined" ? null : readSnapshot(),
  );
  const [selected, setSelected] = useState<Field[]>(() =>
    typeof window === "undefined" ? [] : readFields(),
  );
  const [selectedRepos, setSelectedRepos] = useState<number[]>([]);
  const [selectedMetrics, setSelectedMetrics] = useState<Metric[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "preview" | "error" | "rate-limited">(
    snapshot ? "preview" : "idle",
  );
  const [message, setMessage] = useState("");
  const [rateLimit, setRateLimit] = useState<GithubRateLimit | undefined>(
    () => snapshot?.rateLimit,
  );
  const operationId = useRef(0);
  const repos = useMemo(
    () =>
      (snapshot?.repositories ?? []).filter((r) =>
        `${r.name} ${r.description ?? ""} ${r.language ?? ""}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [snapshot, query],
  );

  useEffect(() => {
    const now = Date.now();
    const isExpired = (fetchedAt: string | undefined) => {
      if (!fetchedAt) return false;
      const age = now - Date.parse(fetchedAt);
      return Number.isFinite(age) && age > GITHUB_CACHE_TTL_MS;
    };
    const githubStats =
      profile.githubStats?.status === "fresh" && isExpired(profile.githubStats.fetchedAt)
        ? { ...profile.githubStats, status: "stale" as const }
        : profile.githubStats;
    const githubFieldSources = { ...profile.githubFieldSources };
    let fieldsChanged = false;
    for (const field of FIELDS) {
      const source = githubFieldSources[field];
      if (source?.source === "github" && source.status === "fresh" && isExpired(source.fetchedAt)) {
        githubFieldSources[field] = { ...source, status: "stale" };
        fieldsChanged = true;
      }
    }
    const projects = profile.projects.map((project) => {
      if (
        project.source === "github" &&
        project.dataFreshness === "fresh" &&
        isExpired(project.fetchedAt)
      ) {
        fieldsChanged = true;
        return { ...project, dataFreshness: "stale" as const };
      }
      return project;
    });
    if (githubStats !== profile.githubStats || fieldsChanged) {
      setProfile({
        ...profile,
        ...(githubStats ? { githubStats } : {}),
        ...(fieldsChanged ? { githubFieldSources, projects } : {}),
      });
    }
  }, [profile]);

  const fetchProfile = async (refresh: boolean) => {
    const operation = ++operationId.current;
    const requestedUsername = username.trim().replace(/^@/, "");
    if (
      !refresh &&
      snapshot?.username.toLowerCase() === requestedUsername.toLowerCase() &&
      snapshot.status === "fresh" &&
      Date.now() - Date.parse(snapshot.fetchedAt) < GITHUB_CACHE_TTL_MS
    ) {
      setStatus("preview");
      setMessage(
        "Using the recently fetched public GitHub snapshot. Refresh data to check GitHub for updates.",
      );
      return;
    }
    setStatus("loading");
    setMessage("");
    try {
      const github = getProvider();
      const user = await github.getUserProfile(requestedUsername, { refresh });
      if (operation !== operationId.current) return;
      const repositories = await github.getRepositories(user.data.username, {
        maxResults: 100,
        sort: "updated",
        ownership: "owner",
        refresh,
      });
      if (operation !== operationId.current) return;
      const next = makeGithubSnapshot(
        user.data,
        repositories.data,
        user.fetchedAt,
        github.getRateLimitStatus(),
        user.cache === "stale" || repositories.cache === "stale" ? "stale" : "fresh",
      );
      setRateLimit(next.rateLimit);
      setSnapshot(next);
      setStatus("preview");
      setMessage(
        `Retrieved public profile and ${next.repositories.length} repositories${repositories.cache === "stale" ? " from cache" : ""}.`,
      );
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        setMessage(
          "Retrieved the public GitHub data, but browser storage is unavailable; this preview will not persist after closing the page.",
        );
      }
      setSelected((old) => (old.length ? old : FIELDS.filter((f) => !profile[f])));
    } catch (e) {
      if (operation !== operationId.current) return;
      setRateLimit(
        e instanceof GithubApiError
          ? (e.rateLimit ?? getProvider().getRateLimitStatus())
          : getProvider().getRateLimitStatus(),
      );
      if (snapshot) {
        const stale = { ...snapshot, status: "stale" as const };
        setSnapshot(stale);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(stale));
        } catch {
          /* keep the in-memory snapshot */
        }
      }
      const limited = e instanceof GithubApiError && (e.status === 403 || e.status === 429);
      setStatus(snapshot ? "preview" : limited ? "rate-limited" : "error");
      setMessage(
        e instanceof Error
          ? `${e.message}${snapshot ? " Showing the saved snapshot as cached data." : ""}`
          : "GitHub could not be reached.",
      );
    }
  };
  const confirmImport = () => {
    if (!snapshot) return;
    const fields: Partial<DeveloperProfile> = {};
    const importedFieldSources = { ...profile.githubFieldSources };
    const canImport = (field: Field, current: string) =>
      !current || profile.githubFieldSources?.[field]?.source === "github";
    if (
      selected.includes("displayName") &&
      canImport("displayName", profile.displayName) &&
      snapshot.profile.displayName
    ) {
      fields.displayName = snapshot.profile.displayName;
      importedFieldSources.displayName = {
        source: "github",
        fetchedAt: snapshot.fetchedAt,
        status: snapshot.status,
      };
    }
    if (selected.includes("bio") && canImport("bio", profile.bio) && snapshot.profile.bio) {
      fields.bio = snapshot.profile.bio;
      importedFieldSources.bio = {
        source: "github",
        fetchedAt: snapshot.fetchedAt,
        status: snapshot.status,
      };
    }
    if (selected.includes("githubUrl") && canImport("githubUrl", profile.githubUrl)) {
      fields.githubUrl = snapshot.profile.profileUrl;
      importedFieldSources.githubUrl = {
        source: "github",
        fetchedAt: snapshot.fetchedAt,
        status: snapshot.status,
      };
    }
    if (
      selected.includes("blogUrl") &&
      canImport("blogUrl", profile.blogUrl ?? "") &&
      snapshot.profile.blogUrl
    ) {
      fields.blogUrl = snapshot.profile.blogUrl;
      importedFieldSources.blogUrl = {
        source: "github",
        fetchedAt: snapshot.fetchedAt,
        status: snapshot.status,
      };
    }
    if (
      selected.includes("avatarUrl") &&
      canImport("avatarUrl", profile.avatarUrl) &&
      snapshot.profile.avatarUrl
    ) {
      fields.avatarUrl = snapshot.profile.avatarUrl;
      importedFieldSources.avatarUrl = {
        source: "github",
        fetchedAt: snapshot.fetchedAt,
        status: snapshot.status,
      };
    }
    if (Object.keys(importedFieldSources).length) fields.githubFieldSources = importedFieldSources;
    if (selectedMetrics.length)
      fields.githubStats = {
        source: "github",
        fetchedAt: snapshot.fetchedAt,
        status: snapshot.status,
        ...(selectedMetrics.includes("publicRepositories") &&
        snapshot.profile.publicRepositories !== undefined
          ? { publicRepositories: snapshot.profile.publicRepositories }
          : {}),
        ...(selectedMetrics.includes("followers") && snapshot.profile.followers !== undefined
          ? { followers: snapshot.profile.followers }
          : {}),
        ...(selectedMetrics.includes("following") && snapshot.profile.following !== undefined
          ? { following: snapshot.profile.following }
          : {}),
        ...(selectedMetrics.includes("publicGists") && snapshot.profile.publicGists !== undefined
          ? { publicGists: snapshot.profile.publicGists }
          : {}),
      };
    const existingUrls = new Set(profile.projects.map((p) => p.url));
    const projects = snapshot.repositories
      .filter((r) => selectedRepos.includes(r.id) && !existingUrls.has(r.url))
      .sort((a, b) => selectedRepos.indexOf(a.id) - selectedRepos.indexOf(b.id))
      .map((r) => ({
        name: r.name,
        description: r.description ?? "",
        url: r.url,
        tags: [r.language, ...r.topics].filter((x): x is string => !!x),
        ...(r.stars !== undefined ? { stars: r.stars } : {}),
        ...(r.forks !== undefined ? { forks: r.forks } : {}),
        ...(r.language ? { language: r.language } : {}),
        ...(r.updatedAt ? { updatedAt: r.updatedAt } : {}),
        dataFreshness: snapshot.status,
        source: "github" as const,
        fetchedAt: snapshot.fetchedAt,
      }));
    setProfile({
      ...profile,
      ...fields,
      ...(projects.length ? { projects: [...profile.projects, ...projects] } : {}),
    });
    localStorage.setItem(FIELD_SELECTION_KEY, JSON.stringify(selected));
    setMessage(
      `Imported ${Object.keys(fields).length} profile fields and ${projects.length} projects. Existing profile values were preserved.`,
    );
  };
  const disconnect = () => {
    operationId.current++;
    provider?.clearCache();
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(FIELD_SELECTION_KEY);
      setMessage(
        "GitHub snapshot disconnected and cache cleared. Previously imported profile values remain in your profile.",
      );
    } catch {
      setMessage(
        "GitHub was disconnected for this session, but browser storage could not clear the saved snapshot.",
      );
    }
    setSnapshot(null);
    setSelected([]);
    setSelectedRepos([]);
    setRateLimit(undefined);
    setStatus("idle");
  };
  const toggle = (field: Field) =>
    setSelected((all) => (all.includes(field) ? all.filter((f) => f !== field) : [...all, field]));

  return (
    <section
      className="rounded-xl border bg-card p-4 sm:p-5"
      aria-labelledby="github-connection-title"
    >
      <div className="mb-4">
        <h2 id="github-connection-title" className="font-semibold">
          GitHub public data
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Preview public profile and repository data before importing. No token or account
          connection is required.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Input
          aria-label="GitHub username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="GitHub username"
          className="h-10 max-w-xs"
        />
        <Button
          type="button"
          className="h-10"
          disabled={status === "loading" || !username.trim()}
          onClick={() => void fetchProfile(false)}
        >
          {status === "loading" ? "Fetching…" : snapshot ? "Connect / preview" : "Connect"}
        </Button>
        {snapshot && (
          <>
            <Button
              type="button"
              variant="outline"
              className="h-10"
              disabled={status === "loading"}
              onClick={() => void fetchProfile(true)}
            >
              Refresh data
            </Button>
            <Button type="button" variant="ghost" className="h-10" onClick={disconnect}>
              Disconnect
            </Button>
          </>
        )}
      </div>
      {message && (
        <p
          role={status === "error" || status === "rate-limited" ? "alert" : "status"}
          className="mt-3 text-sm text-muted-foreground"
        >
          {message}
        </p>
      )}
      {rateLimit &&
        (rateLimit.remaining !== undefined ||
          rateLimit.resetAt ||
          rateLimit.retryAfterSeconds !== undefined) && (
          <p className="mt-2 text-xs text-muted-foreground">
            Rate limit remaining: {rateLimit.remaining ?? "unknown"}
            {rateLimit.resetAt
              ? ` · resets ${new Date(rateLimit.resetAt).toLocaleTimeString()}`
              : ""}
            {rateLimit.retryAfterSeconds !== undefined
              ? ` · retry after ${rateLimit.retryAfterSeconds}s`
              : ""}
          </p>
        )}
      {snapshot && (
        <div className="mt-4 space-y-4 rounded-lg border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <strong>Preview: @{snapshot.profile.username}</strong>
            <span className="text-muted-foreground">
              Retrieved {new Date(snapshot.fetchedAt).toLocaleString()}
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {FIELDS.map((field) => {
              const value =
                field === "githubUrl" ? snapshot.profile.profileUrl : snapshot.profile[field];
              const source =
                profile.githubFieldSources?.[field]?.source ??
                (profile[field] ? "manual" : "default");
              const manualOverride = !!profile[field] && source !== "github";
              const fieldStatus = profile.githubFieldSources?.[field]?.status;
              return (
                <label
                  key={field}
                  className="flex min-w-0 items-start gap-2 rounded-md border p-2 text-sm"
                >
                  <Checkbox
                    checked={selected.includes(field)}
                    onCheckedChange={() => toggle(field)}
                    disabled={!value || manualOverride}
                  />
                  <span className="min-w-0">
                    <span className="block font-medium">
                      {LABELS[field]}
                      {source === "github"
                        ? ` · synchronized${fieldStatus === "stale" ? " (cached)" : ""}`
                        : manualOverride
                          ? " · manually managed"
                          : ""}
                    </span>
                    <span className="block truncate text-muted-foreground">
                      {value || "Unavailable"}
                      {manualOverride ? " · existing value preserved" : ""}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          <div>
            <p className="mb-2 text-sm font-medium">Choose public metrics to import</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {METRICS.map((metric) => {
                const value = snapshot.profile[metric];
                return (
                  <label
                    key={metric}
                    className="flex items-center gap-2 rounded-md border p-2 text-sm"
                  >
                    <Checkbox
                      checked={selectedMetrics.includes(metric)}
                      onCheckedChange={() =>
                        setSelectedMetrics((all) =>
                          all.includes(metric)
                            ? all.filter((item) => item !== metric)
                            : [...all, metric],
                        )
                      }
                      disabled={value === undefined}
                    />
                    <span>
                      {METRIC_LABELS[metric]}: {value === undefined ? "Unavailable" : value}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <strong className="text-sm">Repositories ({snapshot.repositories.length})</strong>
              <Input
                aria-label="Search repositories"
                className="h-9 max-w-xs"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search repositories"
              />
            </div>
            <div className="max-h-64 space-y-2 overflow-auto">
              {repos.map((repo) => (
                <label
                  key={repo.id}
                  className="flex items-start gap-2 rounded-md border p-2 text-sm"
                >
                  <Checkbox
                    checked={selectedRepos.includes(repo.id)}
                    onCheckedChange={() =>
                      setSelectedRepos((ids) =>
                        ids.includes(repo.id)
                          ? ids.filter((id) => id !== repo.id)
                          : [...ids, repo.id],
                      )
                    }
                  />
                  <span className="min-w-0">
                    <span className="block font-medium">
                      {repo.fullName} · ★ {repo.stars ?? "Unavailable"} · forks{" "}
                      {repo.forks ?? "Unavailable"}
                    </span>
                    <span className="block text-muted-foreground">
                      {repo.description || "No public description"}
                      {repo.language ? ` · ${repo.language}` : ""}
                      {repo.updatedAt
                        ? ` · updated ${new Date(repo.updatedAt).toLocaleDateString()}`
                        : ""}
                      {repo.archived ? " · archived" : ""}
                      {repo.fork ? " · fork" : ""}
                    </span>
                  </span>
                </label>
              ))}
              {repos.length === 0 && (
                <p className="text-sm text-muted-foreground">No matching repositories.</p>
              )}
            </div>
          </div>
          {selectedRepos.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-medium">Pinned project order</p>
              <ol className="space-y-1">
                {selectedRepos.map((id, index) => {
                  const repo = snapshot.repositories.find((item) => item.id === id);
                  if (!repo) return null;
                  return (
                    <li
                      key={id}
                      className="flex items-center justify-between gap-2 rounded border px-2 py-1 text-sm"
                    >
                      <span>
                        {index + 1}. {repo.name}
                      </span>
                      <span className="flex gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={index === 0}
                          aria-label={`Move ${repo.name} up`}
                          onClick={() =>
                            setSelectedRepos((ids) => {
                              const next = [...ids];
                              [next[index - 1], next[index]] = [next[index]!, next[index - 1]!];
                              return next;
                            })
                          }
                        >
                          ↑
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={index === selectedRepos.length - 1}
                          aria-label={`Move ${repo.name} down`}
                          onClick={() =>
                            setSelectedRepos((ids) => {
                              const next = [...ids];
                              [next[index], next[index + 1]] = [next[index + 1]!, next[index]!];
                              return next;
                            })
                          }
                        >
                          ↓
                        </Button>
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            {snapshot.status === "stale" ? "Cached snapshot" : "Fresh snapshot"}
          </p>
          <p className="text-xs text-muted-foreground">
            Repository language is a suggestion only. Importing a project does not add a technology
            skill. Contribution calendar remains sample or unavailable.
          </p>
          <Button type="button" onClick={confirmImport}>
            Import selected data
          </Button>
        </div>
      )}
    </section>
  );
}
