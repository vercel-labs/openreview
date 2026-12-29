import { expect, mock, spyOn, test } from "bun:test";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Sandbox } from "@vercel/sandbox";

import { hasUncommittedChanges } from "./has-uncommitted-changes";

test("checks the working tree against HEAD even after a fix is staged", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "openreview-"));
  const git = (...args) => execFileSync("git", args, { cwd });
  const get = spyOn(Sandbox, "get").mockResolvedValue({
    runCommand: (cmd, args) => {
      const result = spawnSync(cmd, args, { cwd, encoding: "utf8" });
      return Promise.resolve({
        exitCode: result.status,
        stdout: () => result.stdout,
      });
    },
  });

  try {
    git("init", "--quiet");
    const file = join(cwd, "example.txt");
    writeFileSync(file, "first");
    git("add", "example.txt");
    git(
      "-c",
      "user.name=Test",
      "-c",
      "user.email=test@example.com",
      "commit",
      "-m",
      "base"
    );
    expect(await hasUncommittedChanges("test")).toBe(false);

    writeFileSync(file, "second");
    expect(await hasUncommittedChanges("test")).toBe(true);
    git("add", "example.txt");
    expect(await hasUncommittedChanges("test")).toBe(true);

    // A subsequent git add -A would undo the staged edit.
    writeFileSync(file, "first");
    expect(await hasUncommittedChanges("test")).toBe(false);

    writeFileSync(join(cwd, "new.txt"), "new");
    git("add", "new.txt");
    expect(await hasUncommittedChanges("test")).toBe(true);
  } finally {
    get.mockRestore();
    rmSync(cwd, { force: true, recursive: true });
  }
});

test("a failed git diff is not a clean working tree", async () => {
  const get = spyOn(Sandbox, "get").mockResolvedValue({
    runCommand: mock().mockResolvedValue({ exitCode: 128, stdout: () => "" }),
  });
  try {
    await expect(hasUncommittedChanges("test")).rejects.toThrow(
      "git diff failed"
    );
  } finally {
    get.mockRestore();
  }
});
