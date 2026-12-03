import { expect, it } from "@effect/vitest";
import { Effect, Exit, Option, Tracer } from "effect";

import { cloudflareTracer } from "../src/cloudflare-tracer.ts";

const nextTask = Effect.promise(() => new Promise((resolve) => setTimeout(resolve, 1)));

const nameOf = (span: Tracer.AnySpan) => (span._tag === "Span" ? span.name : "external");

const outcomeOf = (span: Tracer.Span) =>
  span.status._tag === "Ended"
    ? Exit.isSuccess(span.status.exit)
      ? "success"
      : "failure"
    : "open";

it.live("a span keeps its parent and attributes across an async boundary", () =>
  Effect.gen(function* () {
    const read = Effect.fn("Artifacts.read")(function* () {
      yield* nextTask;
      yield* Effect.annotateCurrentSpan("artifactId", "a1");
      return yield* Effect.orDie(Effect.currentSpan);
    });
    const serve = Effect.fn("Api.serve")(function* () {
      yield* nextTask;
      return yield* read();
    });

    const span = yield* serve().pipe(Effect.withTracer(cloudflareTracer()));

    expect({
      name: span.name,
      parent: Option.map(span.parent, nameOf),
      artifactId: span.attributes.get("artifactId"),
      outcome: outcomeOf(span),
    }).toEqual({
      name: "Artifacts.read",
      parent: Option.some("Api.serve"),
      artifactId: "a1",
      outcome: "success",
    });
  }),
);

it.live("a span that fails ends with the failure", () =>
  Effect.gen(function* () {
    const read = Effect.fn("Artifacts.read")(function* () {
      const span = yield* Effect.orDie(Effect.currentSpan);
      yield* nextTask;
      return yield* Effect.fail(span);
    });

    const span = yield* Effect.flip(read().pipe(Effect.withTracer(cloudflareTracer())));

    expect(outcomeOf(span)).toBe("failure");
  }),
);
