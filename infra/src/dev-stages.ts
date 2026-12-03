import { spawnSync } from "node:child_process";
import { basename } from "node:path";

import type { Stage, WorktreeStage } from "./deployment-config.ts";

/** A linked worktree's stage, named after its folder: `worktrees/Bold_Oak-A3F2` runs `dev-bold-oak-a3f2`. */
export const worktreeStage = (worktree: string): WorktreeStage =>
  `dev-${basename(worktree)
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, "-")
    .replaceAll(/^-|-$/gu, "")}`;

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
