import { resetQueue } from "@repo/testing/queue";
import { applyD1Migrations, reset } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeEach } from "vitest";

beforeEach(async () => {
  // `reset()` empties D1 only while the Durable Object holding it runs.
  // workerd stops that object after ten idle seconds, and a stopped object
  // keeps every row through the reset. The query starts it again.
  await env.DB.prepare("SELECT 1").run();
  await reset();
  resetQueue();
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
});
