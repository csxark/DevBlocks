export type EngagementKind =
  "welcome-issue" | "welcome-pr" | "closed-issue" | "merged-pr" | "closed-unmerged-pr";

export type EngagementUser = {
  login?: string;
  id?: number;
  type?: string;
};

export function isBotAccount(user: EngagementUser | undefined | null): boolean;
export function buildCommentMarker(kind: EngagementKind, number: number): string;
export function formatEngagementMessage(params: {
  kind: EngagementKind;
  username: string;
  number: number;
  history?: "first-time" | "returning" | "unknown";
  stateReason?: string | null;
  contributingUrl?: string;
}): string;
export function runCommunityEngagement(params: {
  github: {
    rest: {
      issues: {
        listForRepo(args: Record<string, unknown>): Promise<{ data: Array<{ number?: number }> }>;
        listComments(args: Record<string, unknown>): Promise<{ data: Array<{ body?: string }> }>;
        createComment(args: {
          owner: string;
          repo: string;
          issue_number: number;
          body: string;
        }): Promise<unknown>;
      };
    };
  };
  context: {
    eventName: string;
    serverUrl?: string;
    repo: { owner: string; repo: string };
    payload: Record<string, unknown>;
  };
}): Promise<{
  skipped: boolean;
  reason?: string;
  kind?: string;
  history?: string;
  marker?: string;
}>;
