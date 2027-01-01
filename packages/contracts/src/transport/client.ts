import { type Duration, Effect, Layer } from "effect";
import { FetchHttpClient, HttpClient } from "effect/http";
import type { Rpc, RpcGroup } from "effect/rpc";
import { RpcClient, type RpcClientError, RpcSerialization } from "effect/rpc";

import { rpcPath } from "./protocol.ts";

export type ClientFor<Group> = RpcClient.RpcClient<
  RpcGroup.Rpcs<Group>,
  RpcClientError.RpcClientError
>;

export interface ServiceBinding {
  readonly fetch: typeof globalThis.fetch;
}

const httpClientOverBinding = (binding: ServiceBinding, timeout: Duration.Input) =>
  Layer.effect(
    HttpClient.HttpClient,
    Effect.map(HttpClient.HttpClient, HttpClient.timeout(timeout)),
  ).pipe(
    Layer.provide(FetchHttpClient.layer),
    Layer.provide(Layer.succeed(FetchHttpClient.Fetch)(binding.fetch.bind(binding))),
  );

export const clientOverBinding = <Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
  options: {
    readonly binding: ServiceBinding;
    readonly service: string;
    readonly timeout: Duration.Input;
  },
) =>
  RpcClient.make(group).pipe(
    Effect.provide(
      RpcClient.layerProtocolHttp({
        url: `http://${options.service}.internal${rpcPath}`,
      }).pipe(
        Layer.provide(RpcSerialization.layerJson),
        Layer.provide(httpClientOverBinding(options.binding, options.timeout)),
      ),
    ),
  );
