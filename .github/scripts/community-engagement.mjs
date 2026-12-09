/**
 * Central GitHub community engagement formatter and duplicate-safe commenter.
 * Consumed by `.github/workflows/community-engagement.yml` via trusted base-branch checkout.
 */

export function isBotAccount(user) {
  if (!user || typeof user.login !== "string" || !user.login) return true;
  if (user.type === "Bot") return true;
  return user.login.toLowerCase().endsWith("[bot]");
}

export function buildCommentMarker(kind, number) {
  switch (kind) {
    case "welcome-issue":
      return `<!-- devblocks:welcome:issue:${number} -->`;
    case "welcome-pr":
      return `<!-- devblocks:welcome:pr:${number} -->`;
    case "closed-issue":
      return `<!-- devblocks:closed:issue:${number} -->`;
    case "merged-pr":
      return `<!-- devblocks:merged:pr:${number} -->`;
    case "closed-unmerged-pr":
      return `<!-- devblocks:closed-unmerged:pr:${number} -->`;
    default:
      throw new Error(`Unknown community engagement comment kind: ${kind}`);
  }
}

export async function classifyParticipantHistory({ github, owner, repo, login, currentNumber }) {
  try {
    const response = await github.rest.issues.listForRepo({
      owner,
      repo,
      creator: login,
      state: "all",
      per_page: 20,
      page: 1,
    });
    const items = Array.isArray(response?.data) ? response.data : [];
    const hasPriorActivity = items.some(
      (item) => typeof item?.number === "number" && item.number !== currentNumber,
    );
    return hasPriorActivity ? "returning" : "first-time";
  } catch {
    return "unknown";
  }
}

export function formatEngagementMessage({
  kind,
  username,
  number,
  history = "unknown",
  stateReason,
  contributingUrl,
}) {
  const marker = buildCommentMarker(kind, number);
  const docsHint = contributingUrl
    ? `While you wait, we encourage you to explore our [contribution guidelines](${contributingUrl}) and project documentation.`
    : "While you wait, we encourage you to explore our contribution guidelines (`CONTRIBUTING.md`) and project documentation.";

  let body;
  switch (kind) {
    case "welcome-issue":
      if (history === "first-time") {
        body = [
          `Hello @${username},`,
          "",
          "Thank you for taking the time to open your first issue in DevBlocks.",
          "",
          "We appreciate you helping us identify improvements and make the project better.",
          "",
          "A maintainer will review your report and follow up as appropriate.",
          "",
          docsHint,
          "",
          "Welcome to the DevBlocks community.",
        ].join("\n");
      } else if (history === "returning") {
        body = [
          `Welcome back, @${username}.`,
          "",
          "It's great to see you contributing to DevBlocks again.",
          "",
          "Thank you for continuing to share feedback and helping us improve the project. Your ongoing involvement is genuinely appreciated.",
        ].join("\n");
      } else {
        body = [
          `Hello @${username},`,
          "",
          "Thank you for taking the time to open this issue in DevBlocks.",
          "",
          "A maintainer will review your report and follow up as appropriate.",
          "",
          docsHint,
        ].join("\n");
      }
      break;

    case "welcome-pr":
      if (history === "first-time") {
        body = [
          `Hello @${username},`,
          "",
          "Thank you for submitting your first pull request to DevBlocks.",
          "",
          "We appreciate the time and effort you've invested in contributing to the project.",
          "",
          "Our maintainers will review your changes and provide feedback where needed.",
          "",
          docsHint,
          "",
          "Thank you for becoming part of the DevBlocks community.",
        ].join("\n");
      } else if (history === "returning") {
        body = [
          `Welcome back, @${username}.`,
          "",
          "Thank you for contributing to DevBlocks again.",
          "",
          "Your continued participation and technical contributions are valued. We appreciate your commitment to improving the project.",
        ].join("\n");
      } else {
        body = [
          `Hello @${username},`,
          "",
          "Thank you for submitting a pull request to DevBlocks.",
          "",
          "Our maintainers will review your changes and provide feedback where needed.",
        ].join("\n");
      }
      break;

    case "closed-issue":
      if (stateReason === "not_planned") {
        body = [
          `Thank you, @${username}, for taking the time to share this suggestion with DevBlocks.`,
          "",
          "Although this issue is being closed as not planned at this time, your perspective and participation are genuinely appreciated.",
          "",
          "We value your involvement and hope to see you participating again.",
        ].join("\n");
      } else {
        body = [
          `Thank you, @${username}, for taking the time to report this issue.`,
          "",
          "Your feedback and participation help improve DevBlocks.",
          "",
          "We appreciate your involvement and hope to see you participating again.",
        ].join("\n");
      }
      break;

    case "merged-pr":
      body = [
        `Congratulations, @${username}.`,
        "",
        "Your pull request has been successfully merged into DevBlocks.",
        "",
        "Thank you for the work, thought and effort behind this contribution. Your work is now part of the project, and we genuinely appreciate your involvement.",
        "",
        "We look forward to building more together.",
      ].join("\n");
      break;

    case "closed-unmerged-pr":
      body = [
        `Thank you, @${username}, for the time and effort you invested in this pull request.`,
        "",
        "Although these changes were not merged, your willingness to contribute is appreciated.",
        "",
        "We welcome future contributions and hope to work with you again.",
      ].join("\n");
      break;

    default:
      throw new Error(`Unsupported engagement kind: ${kind}`);
  }

  return `${body}\n\n${marker}`;
}

export async function hasExistingMarker({ github, owner, repo, issueNumber, marker }) {
  let page = 1;
  while (true) {
    const response = await github.rest.issues.listComments({
      owner,
      repo,
      issue_number: issueNumber,
      per_page: 100,
      page,
    });
    const comments = Array.isArray(response?.data) ? response.data : [];
    if (
      comments.some((comment) => typeof comment?.body === "string" && comment.body.includes(marker))
    ) {
      return true;
    }
    if (comments.length < 100) return false;
    page += 1;
  }
}

export async function runCommunityEngagement({ github, context }) {
  const { eventName, payload, repo } = context;
  const action = payload?.action;

  let subject;
  let kind;
  let stateReason;

  if (eventName === "issues" && payload?.issue) {
    subject = payload.issue;
    if (action === "opened") kind = "welcome-issue";
    else if (action === "closed") {
      kind = "closed-issue";
      stateReason = payload.issue.state_reason;
    }
  } else if (
    (eventName === "pull_request_target" || eventName === "pull_request") &&
    payload?.pull_request
  ) {
    subject = payload.pull_request;
    if (action === "opened") kind = "welcome-pr";
    else if (action === "closed") {
      kind = payload.pull_request.merged === true ? "merged-pr" : "closed-unmerged-pr";
    }
  }

  if (!subject || !kind) {
    return { skipped: true, reason: "unsupported-event" };
  }

  if (isBotAccount(subject.user) || typeof subject.user?.id !== "number") {
    return { skipped: true, reason: "bot-or-missing-user" };
  }

  const username = subject.user.login;
  const issueNumber = subject.number;
  const marker = buildCommentMarker(kind, issueNumber);

  const duplicate = await hasExistingMarker({
    github,
    owner: repo.owner,
    repo: repo.repo,
    issueNumber,
    marker,
  });
  if (duplicate) {
    return { skipped: true, reason: "duplicate-marker", marker };
  }

  let history = "unknown";
  if (kind === "welcome-issue" || kind === "welcome-pr") {
    history = await classifyParticipantHistory({
      github,
      owner: repo.owner,
      repo: repo.repo,
      login: username,
      currentNumber: issueNumber,
    });
  }

  const serverUrl = context.serverUrl ?? "https://github.com";
  const defaultBranch = payload?.repository?.default_branch;
  const contributingUrl = defaultBranch
    ? `${serverUrl}/${repo.owner}/${repo.repo}/blob/${encodeURIComponent(defaultBranch)}/CONTRIBUTING.md`
    : undefined;

  const body = formatEngagementMessage({
    kind,
    username,
    number: issueNumber,
    history,
    stateReason,
    contributingUrl,
  });

  await github.rest.issues.createComment({
    owner: repo.owner,
    repo: repo.repo,
    issue_number: issueNumber,
    body,
  });

  return { skipped: false, kind, history, marker, userId: subject.user.id };
}
