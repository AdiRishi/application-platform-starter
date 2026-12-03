import type { ApiEnv } from "@repo/infra/worker-bindings";
import { makeWorkerRequestContext, type WorkerRequest } from "@repo/worker-runtime/request";

export type ApiRequest = WorkerRequest<ApiEnv>;

export const apiRequest = makeWorkerRequestContext<ApiEnv>("Api/WorkerRequest");
