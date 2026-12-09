import { describe, expect, it } from "vitest";
import { handleWorkerFetch } from "@/server";

describe("Cloudflare Worker native Fetch handler", () => {
  it("routes /api/github/auth/status without external frameworks", async () => {
    const response = await handleWorkerFetch(
      new Request("https://devblocks.example/api/github/auth/status"),
      {},
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as { availability: string; enabled: boolean };
    expect(body.availability).toBe("unconfigured");
    expect(body.enabled).toBe(false);
  });

  it("delegates non-API requests to the Cloudflare ASSETS binding", async () => {
    const response = await handleWorkerFetch(new Request("https://devblocks.example/components"), {
      ASSETS: {
        async fetch(request) {
          return new Response(`asset:${new URL(request.url).pathname}`, { status: 200 });
        },
      },
    });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("asset:/components");
  });

  it("returns 404 when neither API nor ASSETS handles the request", async () => {
    const response = await handleWorkerFetch(new Request("https://devblocks.example/unknown"), {});
    expect(response.status).toBe(404);
  });
});
