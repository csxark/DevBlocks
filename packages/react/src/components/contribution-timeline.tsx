import type { RenderProps } from "@devblocks/core";
import { bool, hash, num, str } from "@devblocks/core";
import { Frame, FONT_MONO } from "../frame.tsx";

export function ContributionTimelineBlock({ config, theme, profile }: RenderProps) {
  const t = theme.tokens;
  const requestedWeeks = Math.max(8, Math.min(52, Math.round(num(config, "weeks", 26))));
  const u = str(config, "username", "dev");
  const storedCalendar = profile?.githubContributionCalendar;
  const calendar =
    storedCalendar?.username.toLowerCase() === u.toLowerCase() ? storedCalendar : undefined;
  const weeks = calendar?.weeks.slice(-requestedWeeks);
  const level = (i: number) => hash(`${u}:${i}`) % 5;
  const color = (l: number) =>
    l === 0 ? t.surface : `color-mix(in srgb, ${t.accentAlt} ${l * 25}%, ${t.surface})`;
  const days = weeks
    ? weeks.flatMap((week) => week.days)
    : Array.from({ length: requestedWeeks * 7 }, (_, i) => ({
        date: "",
        count: 0,
        level: level(i),
        weekday: i % 7,
      }));
  const visibleWeeks = weeks?.length ?? requestedWeeks;
  const contributionCountLabel =
    calendar === undefined
      ? ""
      : `${calendar.totalContributions} contribution${calendar.totalContributions === 1 ? "" : "s"}`;
  return (
    <Frame theme={theme} style={{ padding: 20, overflowX: "auto" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          fontSize: 13,
          color: t.muted,
          marginBottom: 12,
        }}
      >
        <span>
          {u} · last {visibleWeeks} weeks
        </span>
        <span style={{ fontSize: 10, fontFamily: FONT_MONO }}>
          {calendar ? `GITHUB · ${calendar.status === "stale" ? "CACHED" : "CURRENT"}` : "SAMPLE"}
        </span>
      </div>
      <div
        style={{
          display: "grid",
          gridAutoFlow: "column",
          gridTemplateRows: "repeat(7, 10px)",
          gap: 3,
          width: "max-content",
        }}
      >
        {days.map((day, i) => {
          const date = day.date || undefined;
          const dayLevel = day.level;
          return (
            <span
              key={date ?? i}
              aria-label={
                date
                  ? `${date}: ${day.count} contributions`
                  : `Sample contribution level ${dayLevel}`
              }
              title={date ? `${date}: ${day.count} contributions` : undefined}
              style={{ width: 10, height: 10, borderRadius: 2, background: color(dayLevel) }}
            />
          );
        })}
      </div>
      {bool(config, "showLabels", true) && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            width: visibleWeeks * 13 - 3,
            marginTop: 6,
            fontSize: 10,
            color: t.muted,
            fontFamily: FONT_MONO,
          }}
        >
          <span>{visibleWeeks}w ago</span>
          <span>{Math.round(visibleWeeks / 2)}w ago</span>
          <span>now</span>
        </div>
      )}
      {calendar && (
        <div style={{ marginTop: 8, fontSize: 10, color: t.muted }}>
          {contributionCountLabel} · retrieved {calendar.fetchedAt.slice(0, 10)}
        </div>
      )}
      {bool(config, "showLegend", true) && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            marginTop: 12,
            fontSize: 11,
            color: t.muted,
          }}
        >
          Less{" "}
          {[0, 1, 2, 3, 4].map((l) => (
            <span
              key={l}
              style={{ width: 10, height: 10, borderRadius: 2, background: color(l) }}
            />
          ))}{" "}
          More
        </div>
      )}
    </Frame>
  );
}
