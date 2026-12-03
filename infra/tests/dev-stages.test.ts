import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, expect, it } from "@effect/vitest";

import { checkoutStage, worktreeStage } from "../src/dev-stages.ts";

const root = mkdtempSync(join(tmpdir(), "dev-stages-"));
const main = join(root, "starter");
const worktree = join(root, "worktrees", "Bold_Oak-A3F2");

const git = (directory: string, ...args: ReadonlyArray<string>) =>
  execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.com", ...args], {
    cwd: directory,
    stdio: "ignore",
  });

beforeAll(() => {
  git(root, "init", "--quiet", main);
  git(main, "commit", "--quiet", "--allow-empty", "--message", "start");
  git(main, "worktree", "add", "--quiet", "--detach", worktree);
  mkdirSync(join(main, "infra"));
  mkdirSync(join(worktree, "infra"));
});

afterAll(() => rmSync(root, { recursive: true }));

it("names a worktree's stage after its folder", () => {
  expect(worktreeStage("/work/.claude/worktrees/Bold_Oak-A3F2")).toBe("dev-bold-oak-a3f2");
  expect(worktreeStage("/work/-feature.login-")).toBe("dev-feature-login");
});

it("runs the main checkout on the dev stage", () => {
  expect(checkoutStage(join(main, "infra"))).toBe("dev");
});

it("runs a linked worktree on a stage of its own", () => {
  expect(checkoutStage(join(worktree, "infra"))).toBe("dev-bold-oak-a3f2");
});

it("falls back to dev outside a git repository", () => {
  const plain = join(root, "plain");
  mkdirSync(plain);
  expect(checkoutStage(plain)).toBe("dev");
});
