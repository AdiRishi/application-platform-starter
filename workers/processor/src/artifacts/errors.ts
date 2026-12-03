import { Schema } from "effect";

export class InvalidProfileJob extends Schema.TaggedError<
  InvalidProfileJob,
  { readonly brand: unique symbol }
>()("InvalidProfileJob", { cause: Schema.Defect() }) {}

export class ProfileFailure extends Schema.TaggedError<
  ProfileFailure,
  { readonly brand: unique symbol }
>()("ProfileFailure", {
  cause: Schema.Defect(),
  message: Schema.String,
}) {}

export class InvalidCsv extends Schema.TaggedError<InvalidCsv, { readonly brand: unique symbol }>()(
  "InvalidCsv",
  {
    cause: Schema.Defect(),
    message: Schema.String,
  },
) {}
