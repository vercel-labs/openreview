import { expect, test } from "bun:test";

import { buildReviewDispatch, canRequestReview } from "./review-request";

test("accepts only GitHub users with write-equivalent repository access", () => {
  expect(canRequestReview("admin")).toBe(true);
  expect(canRequestReview("maintain")).toBe(true);
  expect(canRequestReview("write")).toBe(true);
  expect(canRequestReview("read")).toBe(false);
  expect(canRequestReview()).toBe(false);
});

test("builds a bounded payload from GitHub-owned pull request data", () => {
  expect(
    buildReviewDispatch({
      actorLogin: "emil",
      baseRef: "main",
      baseSha: "b".repeat(40),
      headRef: "feature/openreview",
      headSha: "a".repeat(40),
      instruction: "Check error handling.",
      pullRequestBody: null,
      pullRequestNumber: 42,
      pullRequestTitle: "Move OpenReview to Eve",
      repoFullName: "UseImpel/openreview",
      triggerCommentId: 99,
    })
  ).toEqual({
    actorLogin: "emil",
    baseRef: "main",
    baseSha: "b".repeat(40),
    deliveryId: "github-comment-99-aaaaaaaaaaaaaaaa",
    headRef: "feature/openreview",
    headSha: "a".repeat(40),
    instruction: "Check error handling.",
    pullRequestBody: "",
    pullRequestNumber: 42,
    pullRequestTitle: "Move OpenReview to Eve",
    repoFullName: "UseImpel/openreview",
    triggerCommentId: 99,
  });
});

test("uses one idempotency key for an unchanged comment delivery", () => {
  const input = {
    actorLogin: "emil",
    baseRef: "main",
    baseSha: "b".repeat(40),
    headRef: "feature/openreview",
    headSha: "a".repeat(40),
    instruction: "Check error handling.",
    pullRequestBody: "",
    pullRequestNumber: 42,
    pullRequestTitle: "Move OpenReview to Eve",
    repoFullName: "UseImpel/openreview",
    triggerCommentId: 99,
  };

  expect(buildReviewDispatch(input).deliveryId).toBe(
    buildReviewDispatch(input).deliveryId
  );
});
