import { renderErrorPage } from "./lib/error-page";
import { handleGithubContributionRequest } from "./server/github-contributions";

export { GithubAuthStore } from "./server/github-auth-store";

export type WorkerAssetsBinding = {
  fetch(request: Request): Promise<Response>;
};

export type WorkerEnv = Record<string, unknown> & {
  ASSETS?: WorkerAssetsBinding;
};

/**
 * Native Web Fetch request handler for DevBlocks on Cloudflare Workers.
 * Routes `/api/github/*` to the server-side authorization and GraphQL boundary
 * and delegates static/SPA requests to Cloudflare Static Assets.
 */
export async function handleWorkerFetch(request: Request, env: WorkerEnv): Promise<Response> {
  try {
    const githubResponse = await handleGithubContributionRequest(request, env);
    if (githubResponse) return githubResponse;

    if (env.ASSETS && typeof env.ASSETS.fetch === "function") {
      return await env.ASSETS.fetch(request);
    }

    return new Response("Not Found", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  } catch (error) {
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
}

export default {
  fetch(request: Request, env: WorkerEnv) {
    return handleWorkerFetch(request, env);
  },
};
