import { expect, it } from "@effect/vitest";
import { createExecutionContext } from "cloudflare:test";
import { Console, Context, Effect, Layer } from "effect";
import { HttpRouter, HttpServerResponse } from "effect/http";

import type { WorkerEnvironment } from "../src/observability.ts";
import { makeWorkerRequestContext, serveRequest } from "../src/request.ts";
import { recordingConsole } from "./support/console.ts";

const workerRequest = makeWorkerRequestContext<WorkerEnvironment>("Test/WorkerRequest");

class Bucket extends Context.Service<Bucket, { readonly name: string }>()("Test/Bucket") {}

const bucketLayer = (events: Array<string>) =>
  Layer.effect(
    Bucket,
    Effect.acquireRelease(
      Effect.sync(() => {
        events.push("opened");
        return { name: "artifacts" };
      }),
      () => Effect.sync(() => events.push("released")),
    ),
  );

const describeBucket = HttpRouter.toWebHandler(
  HttpRouter.add(
    "GET",
    "/bucket",
    Effect.gen(function* () {
      const { env } = yield* workerRequest.service;
      const bucket = yield* Bucket;
      yield* Effect.logInfo("Bucket described");
      return HttpServerResponse.text(`${bucket.name} in ${env.ENVIRONMENT}`);
    }),
  ),
  { disableLogger: true },
);

const get = new Request("https://api.internal/bucket");

it.live(
  "a handler reads the Worker request and the services its layer builds for the request",
  () =>
    Effect.gen(function* () {
      const events: Array<string> = [];

      const response = yield* Effect.promise(() =>
        serveRequest(
          describeBucket,
          get,
          workerRequest.forRequest({ ENVIRONMENT: "test" }, createExecutionContext()),
          bucketLayer(events),
        ),
      );

      expect(yield* Effect.promise(() => response.text())).toBe("artifacts in test");
      expect(events).toEqual(["opened", "released"]);
    }),
);

it.live("a handler logs in its Worker environment's format", () =>
  Effect.gen(function* () {
    const { console, lines } = recordingConsole();

    yield* Effect.promise(() =>
      serveRequest(
        describeBucket,
        get,
        Context.add(
          workerRequest.forRequest({ ENVIRONMENT: "production" }, createExecutionContext()),
          Console.Console,
          console,
        ),
        bucketLayer([]),
      ),
    );

    expect(lines.map(([method, line]) => [method, JSON.parse(line).message])).toEqual([
      ["info", "Bucket described"],
    ]);
  }),
);
