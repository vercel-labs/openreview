import "server-only";
import { getVercelOidcToken } from "@vercel/oidc";

import { env } from "@/lib/env";

import type { OpenReviewDispatchPayload } from "./review-request";

export const dispatchOpenReview = async (
  payload: OpenReviewDispatchPayload
): Promise<{ runId: string }> => {
  if (!env.IMPEL_CONTROL_PLANE_URL) {
    throw new Error("IMPEL_CONTROL_PLANE_URL is not configured.");
  }

  const response = await fetch(
    new URL("/api/internal/openreview/dispatch", env.IMPEL_CONTROL_PLANE_URL),
    {
      body: JSON.stringify(payload),
      headers: {
        authorization: `Bearer ${await getVercelOidcToken()}`,
        "content-type": "application/json",
      },
      method: "POST",
      signal: AbortSignal.timeout(30_000),
    }
  );

  const body = (await response.json().catch(() => null)) as {
    ok?: unknown;
    runId?: unknown;
  } | null;
  if (!response.ok || body?.ok !== true || typeof body.runId !== "string") {
    throw new Error(
      `Impel review dispatch failed with HTTP ${response.status}.`
    );
  }
  return { runId: body.runId };
};
