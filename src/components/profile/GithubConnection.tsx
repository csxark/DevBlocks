import { useEffect, useMemo, useRef, useState } from "react";
import {
  createGithubRestProvider,
  GITHUB_CONTRIBUTION_CACHE_TTL_MS,
  GITHUB_CACHE_TTL_MS,
  GithubApiError,
  githubSnapshotSchema,
  githubContributionCalendarSchema,
  makeGithubSnapshot,
  type GithubProvider,
  type GithubContributionCalendar,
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
type ContributionAuthStatus = {
  availability: "unconfigured" | "configured" | "temporarily-unavailable" | "invalid";
  enabled: boolean;
  connected: boolean;
  username?: string | undefined;
};
function isContributionAvailability(
  value: unknown,
): value is ContributionAuthStatus["availability"] {
  return (
    value === "unconfigured" ||
    value === "configured" ||
    value === "temporarily-unavailable" ||
    value === "invalid"
  );
}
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
    const snapshotAge = Date.now() - Date.parse(parsed.data.fetchedAt);
    const snapshotStale =
      !Number.isFinite(snapshotAge) || snapshotAge < 0 || snapshotAge > GITHUB_CACHE_TTL_MS;
    const calendar = parsed.data.contributionCalendar;
    const calendarAge = calendar ? Date.now() - Date.parse(calendar.fetchedAt) : 0;
    const calendarStale =
      calendar &&
      (!Number.isFinite(calendarAge) ||
        calendarAge < 0 ||
        calendarAge > GITHUB_CONTRIBUTION_CACHE_TTL_MS);
    return {
      ...parsed.data,
      ...(snapshotStale ? { status: "stale" as const } : {}),
      ...(calendarStale ? { contributionCalendar: { ...calendar, status: "stale" as const } } : {}),
    };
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
  const [contributionAuth, setContributionAuth] = useState<ContributionAuthStatus>({
    availability: "unconfigured",
    enabled: false,
    connected: false,
  });
  const [contributionAuthMessage, setContributionAuthMessage] = useState("");
  const [contributionCalendar, setContributionCalendar] =
    useState<GithubContributionCalendar | null>(
      () => profile.githubContributionCalendar ?? snapshot?.contributionCalendar ?? null,
    );
  const [contributionRateLimit, setContributionRateLimit] = useState<GithubRateLimit | undefined>();
  const [contributionLoading, setContributionLoading] = useState(false);
  const [contributionError, setContributionError] = useState("");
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

  const fetchContributionCalendar = async () => {
    setContributionLoading(true);
    setContributionError("");
    try {
      const response = await fetch("/api/github/contributions", { credentials: "same-origin" });
      const body: unknown = await response.json();
      const result =
        body && typeof body === "object" ? (body as Record<string, unknown>) : undefined;
      if (!response.ok) {
        const detail =
          typeof result?.["error"] === "string"
            ? result["error"]
            : "Contribution data could not be loaded.";
        throw new Error(detail);
      }
      const parsed = githubContributionCalendarSchema.safeParse(result?.["calendar"]);
      if (!parsed.success) throw new Error("The contribution response was invalid.");
      const next = parsed.data;
      setContributionCalendar(next);
      const limit = result?.["rateLimit"];
      setContributionRateLimit(
        limit && typeof limit === "object" ? (limit as GithubRateLimit) : undefined,
      );
      setContributionAuthMessage(
        `Loaded ${next.totalContributions} public contribution${next.totalContributions === 1 ? "" : "s"} for @${next.username}.`,
      );
      if (snapshot?.username.toLowerCase() === next.username.toLowerCase()) {
        const updated = githubSnapshotSchema.parse({ ...snapshot, contributionCalendar: next });
        setSnapshot(updated);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        } catch {
          setContributionAuthMessage("Loaded the calendar, but browser storage is unavailable.");
        }
      }
    } catch (error) {
      setContributionError(
        error instanceof Error ? error.message : "Contribution data could not be loaded.",
      );
    } finally {
      setContributionLoading(false);
    }
  };

  const importContributionCalendar = () => {
    if (!contributionCalendar) return;
    setProfile({ ...profile, githubContributionCalendar: contributionCalendar });
    setContributionAuthMessage("Imported the GitHub contribution calendar into your profile.");
  };

  const downloadCliSnapshot = () => {
    if (!snapshot) return;
    const portable = githubSnapshotSchema.parse({
      ...snapshot,
      ...(contributionCalendar?.username.toLowerCase() === snapshot.username.toLowerCase()
        ? { contributionCalendar }
        : {}),
    });
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(portable, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "github-profile.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const disconnectContributionAuth = async () => {
    setContributionAuthMessage("");
    try {
      const response = await fetch("/api/github/auth/disconnect", {
        method: "POST",
        credentials: "same-origin",
      });
      const result: unknown = await response.json();
      const details =
        result && typeof result === "object" ? (result as Record<string, unknown>) : undefined;
      if (!response.ok || details?.["disconnected"] !== true)
        throw new Error(
          typeof details?.["error"] === "string"
            ? details["error"]
            : "GitHub authorization could not be disconnected.",
        );
      setContributionAuth((current) => ({ ...current, connected: false, username: undefined }));
      setContributionAuthMessage(
        details["revoked"] === true
          ? "GitHub authorization disconnected and revoked. Imported calendar data remains in your profile."
          : typeof details["message"] === "string"
            ? details["message"]
            : "GitHub authorization removed from this browser. Imported calendar data remains in your profile.",
      );
    } catch (error) {
      setContributionAuthMessage(
        error instanceof Error ? error.message : "GitHub authorization could not be disconnected.",
      );
    }
  };

  useEffect(() => {
    let active = true;
    void fetch("/api/github/auth/status", { credentials: "same-origin" })
      .then(async (response) => {
        if (response.status === 404) {
          if (active) {
            setContributionAuth({ availability: "unconfigured", enabled: false, connected: false });
          }
          return;
        }
        if (!response.ok) throw new Error("Could not check GitHub authorization status.");
        const contentType = response.headers.get("content-type") ?? "";
        if (!contentType.includes("application/json")) {
          if (active) {
            setContributionAuth({ availability: "unconfigured", enabled: false, connected: false });
          }
          return;
        }
        const data: unknown = await response.json();
        if (!data || typeof data !== "object")
          throw new Error("Invalid authorization status response.");
        const value = data as Record<string, unknown>;
        const availability = value["availability"];
        if (
          !isContributionAvailability(availability) ||
          typeof value["enabled"] !== "boolean" ||
          typeof value["connected"] !== "boolean"
        )
          throw new Error("Invalid authorization status response.");
        if (active) {
          setContributionAuth({
            availability,
            enabled: value["enabled"],
            connected: value["connected"],
            ...(typeof value["username"] === "string" ? { username: value["username"] } : {}),
          });
        }
      })
      .catch((error: unknown) => {
        if (active)
          setContributionAuthMessage(
            error instanceof Error ? error.message : "Could not check GitHub authorization status.",
          );
      });
    const authResult = new URLSearchParams(window.location.search).get("github-contributions");
    if (authResult) {
      setContributionAuthMessage(
        authResult === "connected"
          ? "GitHub is connected. Load the contribution calendar when you are ready."
          : authResult === "unavailable"
            ? "GitHub contribution authorization is temporarily unavailable on this server."
            : "GitHub authorization did not complete.",
      );
      window.history.replaceState({}, "", `${window.location.pathname}${window.location.hash}`);
    }
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setContributionCalendar(
      profile.githubContributionCalendar ?? snapshot?.contributionCalendar ?? null,
    );
  }, [profile.githubContributionCalendar, snapshot?.contributionCalendar]);

  useEffect(() => {
    const now = Date.now();
    const isExpired = (fetchedAt: string | undefined, ttl = GITHUB_CACHE_TTL_MS) => {
      if (!fetchedAt) return false;
      const age = now - Date.parse(fetchedAt);
      return !Number.isFinite(age) || age < 0 || age > ttl;
    };
    const githubStats =
      profile.githubStats?.status === "fresh" && isExpired(profile.githubStats.fetchedAt)
        ? { ...profile.githubStats, status: "stale" as const }
        : profile.githubStats;
    const calendar = profile.githubContributionCalendar;
    const githubContributionCalendar =
      calendar?.status === "fresh" &&
      isExpired(calendar.fetchedAt, GITHUB_CONTRIBUTION_CACHE_TTL_MS)
        ? { ...calendar, status: "stale" as const }
        : calendar;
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
    if (
      githubStats !== profile.githubStats ||
      githubContributionCalendar !== profile.githubContributionCalendar ||
      fieldsChanged
    ) {
      setProfile({
        ...profile,
        ...(githubStats ? { githubStats } : {}),
        ...(githubContributionCalendar ? { githubContributionCalendar } : {}),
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
        snapshot?.username.toLowerCase() === user.data.username.toLowerCase()
          ? snapshot.contributionCalendar
          : undefined,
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
      <div className="mt-4 rounded-lg border p-3" aria-labelledby="github-calendar-title">
        <h3 id="github-calendar-title" className="text-sm font-semibold">
          Contribution calendar
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          GitHub GraphQL is separate from public REST data. Only your public calendar is requested;
          public events are not used to estimate contributions.
        </p>
        {contributionAuth.availability !== "configured" || !contributionAuth.enabled ? (
          <p role="status" className="mt-2 text-sm text-muted-foreground">
            {contributionAuth.availability === "unconfigured"
              ? "Authorization is disabled until the server is configured with a GitHub App client ID, client secret, callback URL, and session encryption secret."
              : contributionAuth.availability === "invalid"
                ? "GitHub authorization configuration is invalid. Check the server bindings and registered callback URL."
                : "GitHub authorization is temporarily unavailable. Try again later."}
          </p>
        ) : !contributionAuth.connected ? (
          <Button
            type="button"
            className="mt-3 h-9"
            onClick={() => window.location.assign("/api/github/auth/start")}
          >
            Connect contribution calendar
          </Button>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">
              Authorized as @{contributionAuth.username}
            </span>
            <Button
              type="button"
              variant="outline"
              className="h-9"
              disabled={contributionLoading}
              onClick={() => void fetchContributionCalendar()}
            >
              {contributionLoading ? "Loading calendar…" : "Load / refresh calendar"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="h-9"
              onClick={() => void disconnectContributionAuth()}
            >
              Disconnect authorization
            </Button>
          </div>
        )}
        {contributionAuthMessage && (
          <p role="status" className="mt-2 text-sm text-muted-foreground">
            {contributionAuthMessage}
          </p>
        )}
        {contributionError && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {contributionError}
          </p>
        )}
        {contributionRateLimit && contributionRateLimit.remaining !== undefined && (
          <p className="mt-2 text-xs text-muted-foreground">
            GraphQL rate limit remaining: {contributionRateLimit.remaining}
            {contributionRateLimit.resetAt
              ? ` · resets ${new Date(contributionRateLimit.resetAt).toLocaleTimeString()}`
              : ""}
          </p>
        )}
        {contributionCalendar && (
          <div className="mt-3 rounded border p-3">
            <p className="text-sm font-medium">
              @{contributionCalendar.username}: {contributionCalendar.totalContributions}{" "}
              contribution{contributionCalendar.totalContributions === 1 ? "" : "s"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {contributionCalendar.status === "stale" ? "Cached" : "Current"} · retrieved{" "}
              {new Date(contributionCalendar.fetchedAt).toLocaleString()} · commits{" "}
              {contributionCalendar.totalCommits} · issues{" "}
              {contributionCalendar.totalIssueContributions} · pull requests{" "}
              {contributionCalendar.totalPullRequestContributions}
            </p>
            <Button
              type="button"
              variant="outline"
              className="mt-3 h-9"
              onClick={importContributionCalendar}
            >
              Import contribution calendar into profile
            </Button>
          </div>
        )}
      </div>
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
          <Button type="button" variant="outline" className="h-9" onClick={downloadCliSnapshot}>
            Download snapshot for CLI
          </Button>
          <p className="text-xs text-muted-foreground">
            Repository language is a suggestion only. Importing a project does not add a technology
            skill. Calendar data is separate and imported explicitly above.
          </p>
          <Button type="button" onClick={confirmImport}>
            Import selected data
          </Button>
        </div>
      )}
    </section>
  );
}
