import "server-only";
import type { GitHubRawMessage } from "@chat-adapter/github";
import { createGitHubAdapter } from "@chat-adapter/github";
import { createMemoryState } from "@chat-adapter/state-memory";
import { createRedisState } from "@chat-adapter/state-redis";
import { Chat, emoji } from "chat";
import type { Message, Thread } from "chat";
import { start } from "workflow/api";

import { env } from "@/lib/env";
import { botWorkflow } from "@/workflow";
import type { WorkflowParams } from "@/workflow";

import { getAppInfo, getInstallationOctokit } from "./github";
import { buildReviewDispatch, canRequestReview } from "./review-request";

interface ThreadState {
  baseBranch: string;
  prBranch: string;
  prNumber: number;
  repoFullName: string;
}

const state = env.REDIS_URL
  ? createRedisState({ url: env.REDIS_URL })
  : createMemoryState();

let botInstance: Chat | null = null;

const handleMention = async (thread: Thread, message: Message) => {
  const raw = message.raw as GitHubRawMessage;
  const repoFullName = raw.repository.full_name;
  const { prNumber } = raw;
  const octokit = await getInstallationOctokit();
  const [owner, repo] = repoFullName.split("/");

  const { data: pr } = await octokit.rest.pulls.get({
    owner,
    pull_number: prNumber,
    repo,
  });

  const { data: access } =
    await octokit.rest.repos.getCollaboratorPermissionLevel({
      owner,
      repo,
      username: raw.comment.user.login,
    });
  if (!canRequestReview(access.permission)) {
    await thread.post(
      `@${raw.comment.user.login} Write access to this repository is required to request a review.`
    );
    return;
  }

  await thread.adapter.addReaction(thread.id, message.id, emoji.eyes);

  await thread.setState({
    baseBranch: pr.base.ref,
    prBranch: pr.head.ref,
    prNumber,
    repoFullName,
  } satisfies ThreadState);

  const dispatch = buildReviewDispatch({
    actorLogin: raw.comment.user.login,
    baseRef: pr.base.ref,
    baseSha: pr.base.sha,
    headRef: pr.head.ref,
    headSha: pr.head.sha,
    instruction: message.text,
    pullRequestBody: pr.body,
    pullRequestNumber: prNumber,
    pullRequestTitle: pr.title,
    repoFullName,
    triggerCommentId: raw.comment.id,
  });

  await start(botWorkflow, [
    {
      dispatch,
      threadId: thread.id,
    } satisfies WorkflowParams,
  ]);
};

const initBot = async (): Promise<Chat> => {
  if (botInstance) {
    return botInstance;
  }

  if (
    !env.GITHUB_APP_ID ||
    !env.GITHUB_APP_INSTALLATION_ID ||
    !env.GITHUB_APP_PRIVATE_KEY ||
    !env.GITHUB_APP_WEBHOOK_SECRET
  ) {
    throw new Error("Missing required GitHub App environment variables");
  }

  const appInfo = await getAppInfo();

  botInstance = new Chat({
    adapters: {
      github: createGitHubAdapter({
        appId: env.GITHUB_APP_ID,
        botUserId: appInfo.botUserId,
        installationId: env.GITHUB_APP_INSTALLATION_ID,
        privateKey: env.GITHUB_APP_PRIVATE_KEY.replaceAll("\\n", "\n"),
        userName: appInfo.slug,
        webhookSecret: env.GITHUB_APP_WEBHOOK_SECRET,
      }),
    },
    logger: "debug",
    state,
    userName: appInfo.slug,
  });

  botInstance.onNewMention(handleMention);

  botInstance.onSubscribedMessage(async (thread, message) => {
    if (!message.isMention) {
      return;
    }

    await handleMention(thread, message);
  });

  return botInstance;
};

export const getBot = (): Promise<Chat> => initBot();
