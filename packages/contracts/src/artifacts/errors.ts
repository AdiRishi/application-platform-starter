import { Schema } from "effect";

import { ArtifactId } from "./schema.ts";

export class ArtifactNotFound extends Schema.TaggedError<
  ArtifactNotFound,
  { readonly brand: unique symbol }
>()("ArtifactNotFound", {
  artifactId: ArtifactId,
}) {}

export class ArtifactsUnavailable extends Schema.TaggedError<
  ArtifactsUnavailable,
  { readonly brand: unique symbol }
>()("ArtifactsUnavailable", {}) {}

export class ProcessingUnavailable extends Schema.TaggedError<
  ProcessingUnavailable,
  { readonly brand: unique symbol }
>()("ProcessingUnavailable", {}) {}
