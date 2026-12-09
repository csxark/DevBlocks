#!/usr/bin/env node

const baseInput = process.env["DEVBLOCKS_SMOKE_BASE_URL"];
const cookie = process.env["DEVBLOCKS_SMOKE_SESSION_COOKIE"];
if (!baseInput || !cookie) {
  console.error(
    "Set DEVBLOCKS_SMOKE_BASE_URL and DEVBLOCKS_SMOKE_SESSION_COOKIE for an authorized test session.",
  );
  process.exitCode = 2;
} else {
  await runSmokeTest(baseInput, cookie);
}

async function runSmokeTest(baseInput, cookie) {
  try {
    const base = new URL(baseInput);
    if (
      (base.protocol !== "https:" &&
        !["localhost", "127.0.0.1", "[::1]"].includes(base.hostname)) ||
      base.username ||
      base.password
    ) {
      throw new Error("The base URL must use HTTPS, except for a local development server.");
    }
    if (
      !/^(__Host-devblocks_github_session|devblocks_github_session)=[A-Za-z0-9_-]{43}$/.test(cookie)
    ) {
      throw new Error("The session cookie must be an opaque DevBlocks GitHub session cookie.");
    }

    const to = process.env["DEVBLOCKS_SMOKE_TO"] ?? new Date().toISOString().slice(0, 10);
    const from = process.env["DEVBLOCKS_SMOKE_FROM"] ?? defaultStartDate(to);
    if (!isDate(from) || !isDate(to) || from > to) {
      throw new Error("Set a valid contribution date range using YYYY-MM-DD.");
    }
    if (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`) > 366 * 86_400_000) {
      throw new Error("The contribution range cannot exceed 367 days.");
    }

    const endpoint = new URL("/api/github/contributions", base.origin);
    endpoint.searchParams.set("from", from);
    endpoint.searchParams.set("to", to);
    const requestStartedAt = Date.now();
    let response;
    try {
      response = await fetch(endpoint, {
        headers: { cookie, accept: "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      throw new Error("The contribution endpoint could not be reached.");
    }
    if (!response.ok) {
      throw new Error(`The contribution endpoint returned HTTP ${response.status}.`);
    }

    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new Error("The contribution endpoint returned malformed JSON.");
    }
    const calendar = isRecord(payload) ? payload["calendar"] : undefined;
    if (!isRecord(calendar)) throw new Error("The response did not contain a normalized calendar.");

    const expectedUsername = process.env["DEVBLOCKS_SMOKE_USERNAME"];
    if (
      calendar["source"] !== "github" ||
      typeof calendar["username"] !== "string" ||
      (expectedUsername && calendar["username"].toLowerCase() !== expectedUsername.toLowerCase()) ||
      calendar["from"] !== from ||
      calendar["to"] !== to ||
      calendar["status"] !== "fresh" ||
      !Number.isInteger(calendar["totalContributions"]) ||
      calendar["totalContributions"] < 0 ||
      !Array.isArray(calendar["weeks"]) ||
      calendar["weeks"].length > 54
    ) {
      throw new Error("The normalized contribution calendar failed its metadata checks.");
    }

    const fetchedAt = Date.parse(calendar["fetchedAt"]);
    if (
      !Number.isFinite(fetchedAt) ||
      fetchedAt < requestStartedAt - 2_000 ||
      fetchedAt > Date.now() + 5_000
    ) {
      throw new Error(
        "The response was cached rather than fetched during this smoke test; try an unused date range.",
      );
    }

    let previousDate = "";
    let dailyTotal = 0;
    let dayCount = 0;
    for (const week of calendar["weeks"]) {
      if (!isRecord(week) || !isDate(week["firstDay"]) || !Array.isArray(week["days"])) {
        throw new Error("A contribution week has an invalid shape.");
      }
      if (week["days"].length > 7) throw new Error("A contribution week has too many days.");
      if (week["days"].length > 0 && week["days"][0]?.["date"] !== week["firstDay"]) {
        throw new Error("A contribution week starts on an inconsistent date.");
      }
      for (const day of week["days"]) {
        if (
          !isRecord(day) ||
          !isDate(day["date"]) ||
          day["date"] <= previousDate ||
          !Number.isInteger(day["count"]) ||
          day["count"] < 0 ||
          !Number.isInteger(day["level"]) ||
          day["level"] < 0 ||
          day["level"] > 4 ||
          !Number.isInteger(day["weekday"]) ||
          day["weekday"] < 0 ||
          day["weekday"] > 6 ||
          new Date(`${day["date"]}T00:00:00Z`).getUTCDay() !== day["weekday"]
        ) {
          throw new Error("A contribution day is invalid or out of order.");
        }
        previousDate = day["date"];
        dailyTotal += day["count"];
        dayCount++;
      }
    }
    if (dailyTotal !== calendar["totalContributions"]) {
      throw new Error("Daily contribution counts do not match the calendar total.");
    }

    const rateLimit =
      isRecord(payload) && isRecord(payload["rateLimit"]) ? payload["rateLimit"] : {};
    console.log(
      JSON.stringify({
        ok: true,
        username: calendar["username"],
        range: { from, to },
        fetchedAt: calendar["fetchedAt"],
        dayCount,
        totalContributions: calendar["totalContributions"],
        rateLimitRemaining: Number.isInteger(rateLimit["remaining"])
          ? rateLimit["remaining"]
          : null,
      }),
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : "The smoke test failed.");
    process.exitCode = 1;
  }
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

function defaultStartDate(to) {
  const end = new Date(`${to}T00:00:00Z`);
  if (!Number.isFinite(end.getTime())) return "";
  end.setUTCDate(end.getUTCDate() - 30);
  return end.toISOString().slice(0, 10);
}
