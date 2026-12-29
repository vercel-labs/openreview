import { Sandbox } from "@vercel/sandbox";

import { parseError } from "@/lib/error";

export const hasUncommittedChanges = async (
  sandboxId: string
): Promise<boolean> => {
  "use step";

  let sandbox: Sandbox | null = null;

  try {
    sandbox = await Sandbox.get({ sandboxId });
  } catch (error) {
    throw new Error(
      `[hasUncommittedChanges] Failed to get sandbox: ${parseError(error)}`,
      { cause: error }
    );
  }

  // commitAndPush stages the working tree with git add -A. An edit already in
  // the index is invisible to a plain git diff.
  const diffResult = await sandbox
    .runCommand("git", ["diff", "--quiet", "HEAD", "--"])
    .catch((error: unknown) => {
      throw new Error(
        `[hasUncommittedChanges] Failed to check git diff: ${parseError(error)}`
      );
    });

  if (diffResult.exitCode === 0) {
    return false;
  }
  if (diffResult.exitCode === 1) {
    return true;
  }
  throw new Error(
    `[hasUncommittedChanges] git diff failed with exit code ${diffResult.exitCode}`
  );
};
