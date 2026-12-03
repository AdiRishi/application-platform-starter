import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { workerCompatibility } from "@repo/infra/cloudflare-config";
import { type Json, kCurrentWorker } from "miniflare";

/*
 * How a Worker's bindings are stood in for when its E2E tests run it on the
 * Cloudflare Vitest plugin. Each Worker lists a stand-in for every binding
 * of its env, so a binding added in `@repo/infra/worker-bindings` fails the
 * Worker's test typecheck until its tests say what the binding becomes.
 */

/** A D1 database that Miniflare emulates, empty until the tests apply its migrations. */
interface D1StandIn {
  readonly kind: "d1";
}

/** An R2 bucket that Miniflare emulates, empty at the start of each test. */
interface R2StandIn {
  readonly kind: "r2";
}

/** A Durable Object namespace, with SQLite storage, for a class the Worker under test exports. */
interface DurableObjectStandIn {
  readonly kind: "durable-object";
  readonly className: string;
}

/** A service or queue played by one of the test entry's own entrypoints. */
interface EntrypointStandIn {
  readonly kind: "entrypoint";
  readonly entrypoint: string;
}

/** A service the tests never reach. A call to it fails with a message naming the binding. */
interface UnreachableStandIn {
  readonly kind: "unreachable";
}

interface TextStandIn<Value extends string> {
  readonly kind: "text";
  readonly value: Value;
}

/** A variable the Worker reads as null, such as a secret only production has. */
interface NoneStandIn {
  readonly kind: "none";
}

export const d1: D1StandIn = { kind: "d1" };

export const r2: R2StandIn = { kind: "r2" };

export const durableObject = (className: string): DurableObjectStandIn => ({
  kind: "durable-object",
  className,
});

export const entrypoint = (name: string): EntrypointStandIn => ({
  kind: "entrypoint",
  entrypoint: name,
});

export const unreachable: UnreachableStandIn = { kind: "unreachable" };

export const none: NoneStandIn = { kind: "none" };

export const text = <const Value extends string>(value: Value): TextStandIn<Value> => ({
  kind: "text",
  value,
});

type StandIn<Binding> = Binding extends D1Database
  ? D1StandIn
  : Binding extends R2Bucket
    ? R2StandIn
    : Binding extends DurableObjectNamespace
      ? DurableObjectStandIn
      : Binding extends string
        ? TextStandIn<Binding>
        : Binding extends null
          ? NoneStandIn
          : EntrypointStandIn | UnreachableStandIn;

type AnyStandIn =
  | D1StandIn
  | R2StandIn
  | DurableObjectStandIn
  | EntrypointStandIn
  | UnreachableStandIn
  | TextStandIn<string>
  | NoneStandIn;

export type TestBindings<Env> = { readonly [Name in keyof Env]-?: StandIn<Env[Name]> };

type ServiceBinding =
  | { readonly name: typeof kCurrentWorker; readonly entrypoint: string }
  | (() => Response);

interface WorkerOptions<Env> {
  readonly main: string;
  readonly bindings: TestBindings<Env>;
  readonly migrations?: string;
  /**
   * The test entry's entrypoint that plays the internet. Every request the
   * Worker sends to an outside host reaches its `fetch`, so no test calls a
   * real service.
   */
  readonly outside?: string;
}

const workerTest = <Env>(project: string, options: WorkerOptions<Env>) =>
  cloudflareTest(async () => {
    const d1Databases: Array<string> = [];
    const r2Buckets: Array<string> = [];
    const durableObjects: Record<string, { className: string; useSQLite: true }> = {};
    const serviceBindings: Record<string, ServiceBinding> = {};
    const bindings: Record<string, Json> = {};
    for (const [name, standIn] of Object.entries<AnyStandIn>(options.bindings)) {
      switch (standIn.kind) {
        case "d1":
          d1Databases.push(name);
          break;
        case "r2":
          r2Buckets.push(name);
          break;
        case "durable-object":
          durableObjects[name] = { className: standIn.className, useSQLite: true };
          break;
        case "text":
          bindings[name] = standIn.value;
          break;
        case "none":
          bindings[name] = null;
          break;
        case "entrypoint":
          serviceBindings[name] = { name: kCurrentWorker, entrypoint: standIn.entrypoint };
          break;
        case "unreachable":
          serviceBindings[name] = () =>
            new Response(`${name} is not part of these tests.`, { status: 500 });
          break;
        default: {
          const unknownStandIn: never = standIn;
          return unknownStandIn;
        }
      }
    }
    if (options.migrations !== undefined) {
      bindings["TEST_MIGRATIONS"] = await readD1Migrations(options.migrations);
    }
    return {
      main: options.main,
      miniflare: {
        compatibilityDate: workerCompatibility.date,
        // Gives `exports.default` the `queue()` and `scheduled()` that tests
        // drive a Worker's queue and cron handlers with, rather than treating
        // them as RPC calls to methods of the same name.
        compatibilityFlags: ["service_binding_extra_handlers"],
        bindings,
        d1Databases,
        durableObjects,
        r2Buckets,
        serviceBindings,
        ...(options.outside === undefined
          ? undefined
          : {
              outboundService: {
                // Miniflare takes an outbound Worker by name only, and the
                // plugin names the Worker under test after its Vitest project.
                name: `vitest-plugin-runner-${project}`,
                entrypoint: options.outside,
              },
            }),
      },
    };
  });

const freshIsolateFiles = "tests/e2e/**/*.fresh-isolate.test.ts";

/**
 * The Vitest projects for a Worker's E2E tests. `main` is the test entry,
 * which re-exports the Worker and adds the entrypoints its stand-ins and
 * `outside` name. When given, the D1 migrations reach the tests as
 * `TEST_MIGRATIONS`.
 *
 * Files in the `e2e` project share their Vitest worker's isolate, so the
 * Worker loads once per Vitest worker rather than once per file. What the
 * Worker keeps in module state carries from one file to the next, as it
 * carries between requests to a deployed Worker. A file named
 * `*.fresh-isolate.test.ts` runs in the `e2e-fresh-isolate` project instead,
 * with an isolate of its own.
 */
export const e2eProjects = <Env>(
  options: WorkerOptions<Env> & { readonly setupFiles: Array<string> },
) => [
  {
    plugins: [workerTest("e2e", options)],
    test: {
      name: "e2e",
      include: ["tests/e2e/**/*.test.ts"],
      exclude: [freshIsolateFiles],
      setupFiles: options.setupFiles,
      isolate: false,
    },
  },
  {
    plugins: [workerTest("e2e-fresh-isolate", options)],
    test: {
      name: "e2e-fresh-isolate",
      include: [freshIsolateFiles],
      setupFiles: options.setupFiles,
      isolate: true,
    },
  },
];
