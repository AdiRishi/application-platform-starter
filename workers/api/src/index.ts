import type { ApiEnv } from "@repo/infra/worker-bindings";
import { serveRequest } from "@repo/worker-runtime/request";
import { WorkerEntrypoint } from "cloudflare:workers";
import { HttpRouter } from "effect/http";

import { dispatchProfiles } from "./artifacts/dispatch.ts";
import { artifactHttpRoutes } from "./artifacts/http.ts";
import { artifactsRpc, profilingRpc } from "./artifacts/rpc.ts";
import { apiResources } from "./platform/resources.ts";
import { apiRequest } from "./platform/worker-request.ts";

const http = HttpRouter.toWebHandler(artifactHttpRoutes);

/** The web app's reads. */
export class ArtifactsApi extends WorkerEntrypoint<ApiEnv> {
  override fetch(request: Request): Promise<Response> {
    return serveRequest(
      artifactsRpc,
      request,
      apiRequest.forRequest(this.env, this.ctx),
      apiResources(this.env),
    );
  }
}

/** The processor's view of an artifact it profiles. */
export class ProfilingApi extends WorkerEntrypoint<ApiEnv> {
  override fetch(request: Request): Promise<Response> {
    return serveRequest(
      profilingRpc,
      request,
      apiRequest.forRequest(this.env, this.ctx),
      apiResources(this.env),
    );
  }
}

export default {
  fetch: (request, env, executionContext) =>
    serveRequest(http, request, apiRequest.forRequest(env, executionContext), apiResources(env)),
  scheduled: (_controller, env) => dispatchProfiles(env),
} satisfies ExportedHandler<ApiEnv>;
