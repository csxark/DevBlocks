import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { pathToFileURL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { workspaceAliases } from "./scripts/workspace-aliases";
import type { handleGithubContributionRequest } from "./src/server/github-contributions";

async function readNodeRequestBody(req: IncomingMessage): Promise<Uint8Array | undefined> {
  if (req.method === "GET" || req.method === "HEAD") return undefined;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  return chunks.length ? new Uint8Array(Buffer.concat(chunks)) : undefined;
}

async function toWebRequest(req: IncomingMessage): Promise<Request> {
  const host = req.headers.host ?? "localhost:8080";
  const url = new URL(req.url ?? "/", `http://${host}`);
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) headers.append(key, item);
    } else {
      headers.set(key, value);
    }
  }
  const body = await readNodeRequestBody(req);
  const init: RequestInit = {
    method: req.method ?? "GET",
    headers,
    ...(body ? { body: body as BodyInit } : {}),
  };
  return new Request(url.toString(), init);
}

async function writeWebResponse(res: ServerResponse, response: Response) {
  res.statusCode = response.status;
  response.headers.forEach((value, key) => {
    res.setHeader(key, value);
  });
  const payload = Buffer.from(await response.arrayBuffer());
  res.end(payload);
}

/** Handles `/api/github/*` requests identically during local Vite dev and preview without bundling server deps at config load time. */
function devGithubApiPlugin(): Plugin {
  type Handler = typeof handleGithubContributionRequest;
  const createMiddleware =
    (loadHandler: () => Promise<Handler>) =>
    async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
      if (!req.url?.startsWith("/api/github/")) {
        next();
        return;
      }
      try {
        const handleRequest = await loadHandler();
        const request = await toWebRequest(req);
        const response = await handleRequest(request, process.env);
        if (!response) {
          next();
          return;
        }
        await writeWebResponse(res, response);
      } catch (error) {
        console.error(error);
        res.statusCode = 500;
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ error: "Internal server error" }));
      }
    };
  return {
    name: "devblocks-github-api",
    configureServer(server) {
      server.middlewares.use(
        createMiddleware(async () => {
          const mod = await server.ssrLoadModule("/src/server/github-contributions.ts");
          return mod["handleGithubContributionRequest"] as Handler;
        }),
      );
    },
    configurePreviewServer(server) {
      const handlerUrl = pathToFileURL(
        path.resolve(import.meta.dirname, "./src/server/github-contributions.ts"),
      ).href;
      server.middlewares.use(
        createMiddleware(async () => {
          const mod = (await import(/* @vite-ignore */ handlerUrl)) as {
            handleGithubContributionRequest: Handler;
          };
          return mod.handleGithubContributionRequest;
        }),
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), devGithubApiPlugin()],
  server: {
    port: 8080,
    host: "::",
  },
  preview: {
    port: 8080,
  },
  build: {
    outDir: "dist/client",
  },
  worker: {
    format: "es",
  },
  resolve: {
    tsconfigPaths: true,
    alias: [
      ...workspaceAliases,
      { find: /^@\//, replacement: path.resolve(import.meta.dirname, "./src") + "/" },
    ],
  },
});
