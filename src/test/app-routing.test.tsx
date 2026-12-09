import { matchRoutes } from "react-router";
import { describe, expect, it } from "vitest";
import { appRoutes } from "@/application/routes";

describe("App routing", () => {
  it("matches all application routes cleanly without falling back solely to wildcard 404", () => {
    for (const url of [
      "/",
      "/components",
      "/components/profile-hero",
      "/community",
      "/community/community.neon-profile",
      "/community/submit",
      "/playground",
      "/profile",
      "/react",
      "/themes",
      "/docs",
    ]) {
      const matches = matchRoutes(appRoutes, url);
      expect(matches, url).not.toBeNull();
      expect(matches?.at(-1)?.route.path, url).not.toBe("*");
    }
  });
});
