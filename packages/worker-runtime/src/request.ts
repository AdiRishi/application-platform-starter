import { Context, Effect, Layer } from "effect";

import { type WorkerEnvironment, workerServices } from "./observability.ts";

export interface WorkerRequest<Env> {
  readonly env: Env;
  readonly executionContext: ExecutionContext;
}

/**
 * A service that hands a request's env and execution context to its
 * handlers. `forRequest` adds the invocation's `workerServices`.
 */
export const makeWorkerRequestContext = <Env extends WorkerEnvironment>(key: string) => {
  const service = Context.Service<WorkerRequest<Env>>(key);

  return {
    forRequest: (env: Env, executionContext: ExecutionContext) =>
      Context.add(workerServices(env), service, { env, executionContext }),
    service,
  } as const;
};

/** A web handler, such as `HttpRouter.toWebHandler` makes, that reads its services from `context`. */
export interface WebHandler<R> {
  readonly handler: (request: Request, context: Context.Context<R>) => Promise<Response>;
}

/**
 * Answers `request` with `handler`, giving it `services` and what `layer`
 * builds. `services` is `workerServices(env)` or a request context's
 * `forRequest`. The layer is built for this request and released once the
 * handler returns its response.
 */
export const serveRequest = <Services, Resources, E>(
  handler: WebHandler<NoInfer<Services | Resources>>,
  request: Request,
  services: Context.Context<Services>,
  layer: Layer.Layer<Resources, E>,
): Promise<Response> =>
  Effect.runPromiseWith(services)(
    Layer.build(layer).pipe(
      Effect.flatMap((resources) =>
        Effect.promise(() => handler.handler(request, Context.merge(services, resources))),
      ),
      Effect.scoped,
    ),
  );
