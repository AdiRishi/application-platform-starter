import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { basename, resolve } from "node:path";

import type { Stage, WorktreeStage } from "./deployment-config.ts";

/**
 * A linked worktree's stage, named after its folder with a short hash of its
 * full path so folders that normalize the same or have no ASCII letters still
 * produce distinct, valid stages.
 */
export const worktreeStage = (worktree: string): WorktreeStage => {
  const slug = basename(worktree)
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, "-")
    .replaceAll(/^-|-$/gu, "");
  const hash = createHash("sha256").update(resolve(worktree)).digest("hex").slice(0, 8);
  return slug.length > 0 ? `dev-${slug}-${hash}` : `dev-${hash}`;
};

/**
 * The dev stage of the checkout holding `directory`. The main checkout and a
 * non-Git copy such as a fresh `degit` directory run `dev`. Each linked
 * worktree runs a stage of its own, so worktrees can run their stacks side by
 * side.
 */
export const checkoutStage = (directory: string): Stage => {
  const result = spawnSync(
    "git",
    ["rev-parse", "--path-format=absolute", "--git-dir", "--git-common-dir", "--show-toplevel"],
    { cwd: directory, encoding: "utf8" },
  );
  if (result.status !== 0) return "dev";
  const [gitDirectory, commonDirectory, root = directory] = result.stdout.split("\n");
  return gitDirectory === commonDirectory ? "dev" : worktreeStage(root);
};
