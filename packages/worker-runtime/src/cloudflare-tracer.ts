/// <reference types="node" />

import { AsyncLocalStorage } from "node:async_hooks";

import { tracing } from "cloudflare:workers";
import { Cause, Exit, Option, Predicate, Tracer } from "effect";

type RunInContext = <R>(run: () => R) => R;

type SpanOptions = Parameters<Tracer.Tracer["span"]>[0];

type WorkersSpan = ReturnType<typeof tracing.startSpan>;

class CloudflareSpan extends Tracer.NativeSpan {
  readonly runInContext: RunInContext;
  private readonly workersSpan: WorkersSpan;

  constructor(options: SpanOptions, runInContext: RunInContext, workersSpan: WorkersSpan) {
    super(options);
    this.runInContext = runInContext;
    this.workersSpan = workersSpan;
  }

  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- Effect's `Span` interface fixes this signature.
  override attribute(key: string, value: unknown): void {
    if (Predicate.isTagged(this.status, "Ended")) return;
    super.attribute(key, value);

    if (Predicate.isString(value) || Predicate.isNumber(value) || Predicate.isBoolean(value)) {
      this.workersSpan.setAttribute(key, value);
    }
  }

  override end(endTime: bigint, exit: Exit.Exit<unknown, unknown>): void {
    if (Predicate.isTagged(this.status, "Ended")) return;
    super.end(endTime, exit);

    if (Exit.isSuccess(exit)) {
      this.workersSpan.setAttribute("effect.exit", "success").setStatus({ code: "ok" });
    } else if (Cause.hasInterruptsOnly(exit.cause)) {
      this.workersSpan.setAttribute("effect.exit", "interrupted");
    } else {
      this.workersSpan.setAttribute("effect.exit", "failure").setStatus({ code: "error" });
    }

    this.workersSpan.end();
  }
}

/**
 * Records Effect spans as custom spans in Workers Observability, nested with
 * the platform's own spans for D1, R2, and fetch. Workers Observability does
 * not show span status yet, so `effect.exit` carries the outcome there.
 *
 * Build one per invocation: it captures the invocation's async context.
 */
export const cloudflareTracer = (): Tracer.Tracer => {
  const invocation: RunInContext = AsyncLocalStorage.snapshot();

  // A Workers span nests under whichever span is active in the async context
  // it starts in, so each span and each fiber step runs in the context of
  // its nearest recorded ancestor.
  const contextOf = (span: Tracer.AnySpan | undefined): RunInContext => {
    let current = span;

    while (current?._tag === "Span") {
      if (current instanceof CloudflareSpan) return current.runInContext;
      current = Option.getOrUndefined(current.parent);
    }

    return invocation;
  };

  return Tracer.make({
    span: (options) => {
      if (!options.sampled) return new Tracer.NativeSpan(options);

      const parent = options.root ? undefined : Option.getOrUndefined(options.parent);

      return contextOf(parent)(() =>
        tracing.startActiveSpan(
          options.name,
          (span) => new CloudflareSpan(options, AsyncLocalStorage.snapshot(), span),
        ),
      );
    },
    context: (primitive, fiber) =>
      contextOf(fiber.cache.span)(() => primitive["~effect/Effect/evaluate"](fiber)),
  });
};
