import type { DeploymentConfig } from "@repo/infra/deployment-config";
import { tracing } from "cloudflare:workers";
import { Context, Logger, Tracer } from "effect";

import { cloudflareTracer } from "./cloudflare-tracer.ts";

/** The binding every Worker carries that names its deployment. */
export interface WorkerEnvironment {
  readonly ENVIRONMENT: DeploymentConfig["environment"];
}

// Workers Logs indexes the fields of a JSON line and takes its severity from
// the console method, so deployed logs are one JSON line per entry.
const deployedLogger = Logger.withLeveledConsole(Logger.formatJson);

// `alchemy dev` prints only the console arguments after the first, which is
// where Effect's default logger puts the level and spans. A logfmt line is
// one argument, so it keeps them.
const localLogger = Logger.withLeveledConsole(Logger.formatLogFmt);

const loggers = {
  local: localLogger,
  test: localLogger,
  staging: deployedLogger,
  production: deployedLogger,
} satisfies Record<WorkerEnvironment["ENVIRONMENT"], Logger.Logger<unknown, void>>;

/**
 * The services every Effect run in a Worker invocation needs: the logger for
 * its environment and, when Cloudflare traces the invocation, a tracer that
 * records Effect spans in Workers Observability.
 *
 * Call it once per invocation, because the tracer captures the invocation's
 * async context.
 */
export const workerServices = ({ ENVIRONMENT }: WorkerEnvironment): Context.Context<never> => {
  const services = Context.make(Logger.CurrentLoggers, new Set([loggers[ENVIRONMENT]]));

  return tracing.getActiveSpan()?.isTraced
    ? Context.add(services, Tracer.Tracer, cloudflareTracer())
    : services;
};
