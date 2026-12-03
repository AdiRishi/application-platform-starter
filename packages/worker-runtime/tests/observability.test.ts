import { expect, it } from "@effect/vitest";
import { Console, Effect } from "effect";

import { type WorkerEnvironment, workerServices } from "../src/observability.ts";
import { recordingConsole } from "./support/console.ts";

const rejectUpload = (environment: WorkerEnvironment) =>
  Effect.gen(function* () {
    const { console, lines } = recordingConsole();
    yield* Effect.logWarning("Upload rejected").pipe(
      Effect.annotateLogs({ artifactId: "a1" }),
      Effect.withLogSpan("upload"),
      Effect.provide(workerServices(environment)),
      Effect.provideService(Console.Console, console),
    );
    return lines;
  });

it.effect.each(["staging", "production"] as const)(
  "%s logs one JSON line per entry, written at the entry's console level",
  (ENVIRONMENT) =>
    Effect.gen(function* () {
      const lines = yield* rejectUpload({ ENVIRONMENT });

      expect(lines.map(([method, line]) => [method, JSON.parse(line)])).toEqual([
        [
          "warn",
          {
            message: "Upload rejected",
            level: "WARN",
            timestamp: "1970-01-01T00:00:00.000Z",
            annotations: { artifactId: "a1" },
            spans: { upload: 0 },
            fiberId: expect.stringMatching(/^#\d+$/u),
          },
        ],
      ]);
    }),
);

it.effect.each(["local", "test"] as const)(
  "%s logs one logfmt line per entry, which keeps its level and spans in `alchemy dev`",
  (ENVIRONMENT) =>
    Effect.gen(function* () {
      const lines = yield* rejectUpload({ ENVIRONMENT });

      expect(lines).toEqual([
        [
          "warn",
          expect.stringMatching(
            /^timestamp=1970-01-01T00:00:00\.000Z level=WARN fiber=#\d+ message="Upload rejected" upload=0ms artifactId=a1$/u,
          ),
        ],
      ]);
    }),
);
