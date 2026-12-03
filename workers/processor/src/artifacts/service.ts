import type { ArtifactId, ProcessingState, ProfileJob } from "@repo/contracts/artifacts";
import { Context, Effect, Layer } from "effect";
import { Digest } from "effect/crypto";

import { ArtifactClient } from "../platform/artifact-client.ts";
import { ProfileSessions } from "../platform/profile-sessions.ts";
import { ProfileFailure } from "./errors.ts";
import { profileCsv } from "./profile-csv.ts";

export class ArtifactProcessing extends Context.Service<
  ArtifactProcessing,
  {
    readonly exhaust: (job: ProfileJob) => Effect.Effect<void, ProfileFailure>;
    readonly getProcessingState: (
      artifactId: ArtifactId,
    ) => Effect.Effect<ProcessingState, ProfileFailure>;
    readonly process: (job: ProfileJob) => Effect.Effect<void, ProfileFailure>;
  }
>()("Processor/ArtifactProcessing") {
  static readonly layer = Layer.effect(
    ArtifactProcessing,
    Effect.gen(function* () {
      const artifacts = yield* ArtifactClient;
      const sessions = yield* ProfileSessions;
      const digest = yield* Digest.Digest;

      return ArtifactProcessing.of({
        exhaust: Effect.fn("ArtifactProcessing.exhaust")(function* (job) {
          const message = "CSV profiling exhausted its retries.";
          yield* artifacts.failProfile({ artifactId: job.artifactId, message });
        }),
        getProcessingState: sessions.getProcessingState,
        process: Effect.fn("ArtifactProcessing.process")(function* (job) {
          const active = yield* artifacts.startProfile({ artifactId: job.artifactId });
          if (!active) return;
          const bytes = yield* artifacts.getProfileSource({ artifactId: job.artifactId });
          const parsed = yield* Effect.result(
            profileCsv(bytes, (rowsProcessed, totalRows) =>
              sessions.reportProgress({ artifactId: job.artifactId, rowsProcessed, totalRows }),
            ).pipe(Effect.provideService(Digest.Digest, digest)),
          );
          if (parsed._tag === "Failure") {
            yield* artifacts.failProfile({
              artifactId: job.artifactId,
              message: parsed.failure.message,
            });
            return;
          }
          const profile = parsed.success;
          yield* artifacts.completeProfile({ artifactId: job.artifactId, profile });
          yield* Effect.logInfo("CSV profile completed").pipe(
            Effect.annotateLogs({ artifactId: job.artifactId, rows: profile.rowCount }),
          );
        }),
      });
    }),
  );
}
