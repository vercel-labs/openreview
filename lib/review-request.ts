export interface OpenReviewDispatchPayload {
  actorLogin: string;
  baseRef: string;
  baseSha: string;
  deliveryId: string;
  headRef: string;
  headSha: string;
  instruction: string;
  pullRequestBody: string;
  pullRequestNumber: number;
  pullRequestTitle: string;
  repoFullName: string;
  triggerCommentId: number;
}

export const canRequestReview = (permission?: unknown): boolean =>
  permission === "admin" || permission === "maintain" || permission === "write";

export const buildReviewDispatch = (
  input: Omit<OpenReviewDispatchPayload, "deliveryId" | "pullRequestBody"> & {
    pullRequestBody: string | null;
  }
): OpenReviewDispatchPayload => ({
  ...input,
  deliveryId: `github-comment-${input.triggerCommentId}-${input.headSha.slice(0, 16)}`,
  pullRequestBody: input.pullRequestBody ?? "",
});
