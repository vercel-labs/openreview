import { FatalError } from "workflow";

import { dispatchOpenReview } from "@/lib/impel-dispatch";
import type { OpenReviewDispatchPayload } from "@/lib/review-request";

import { addPRComment } from "./steps/add-pr-comment";

export interface WorkflowParams {
  dispatch: OpenReviewDispatchPayload;
  threadId: string;
}

export const botWorkflow = async (params: WorkflowParams): Promise<void> => {
  "use workflow";

  try {
    await dispatchOpenReview(params.dispatch);
  } catch (error) {
    try {
      await addPRComment(
        params.threadId,
        `## Error

OpenReview could not start the managed reviewer. Please mention the bot again in a moment.

---
*Powered by [OpenReview](https://github.com/vercel-labs/openreview)*`
      );
    } catch {
      // Ignore comment failure
    }

    throw new FatalError(
      error instanceof Error ? error.message : "Managed review dispatch failed"
    );
  }
};
