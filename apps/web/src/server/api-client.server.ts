import { ArtifactsRpcs, ProcessingRpcs } from "@repo/contracts/artifacts";
import { clientOverBinding } from "@repo/contracts/client";
import { workerServices } from "@repo/worker-runtime/observability";
import { getRequest } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";
import { Effect, type Scope } from "effect";

import { runApiRequest } from "./api-request";

const apiOrigin = "https://api.internal";

export const fetchApi = (path: string, init?: RequestInit) =>
  env.API.fetch(new Request(new URL(path, apiOrigin), init));

export const artifactsApi = clientOverBinding(ArtifactsRpcs, {
  binding: env.ARTIFACTS,
  service: "api",
  timeout: "10 seconds",
});

export const processingApi = clientOverBinding(ProcessingRpcs, {
  binding: env.PROCESSING,
  service: "processor",
  timeout: "5 seconds",
});

/** Runs RPC calls for the current request, closing their clients when it settles. */
export const callApiRpc = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>): Promise<A> =>
  runApiRequest(Effect.scoped(effect), getRequest().signal, workerServices(env));
