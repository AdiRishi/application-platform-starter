import { appRequestErrorSerialization } from "@repo/contracts/app";
import { createSerializationAdapter } from "@tanstack/react-router";
import { createCsrfMiddleware, createStart } from "@tanstack/react-start";

const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);

// Checks every server function and every request that can change state,
// since a route handler such as `POST /api/artifacts` acts on the caller's
// behalf as a server function does. A route that other sites call by design,
// such as a webhook or an OAuth callback, must be exempted here by path and
// authenticate its caller another way.
const csrfMiddleware = createCsrfMiddleware({
  filter: ({ handlerType, request }) =>
    handlerType === "serverFn" || !safeMethods.has(request.method),
});

export const startInstance = createStart(() => ({
  requestMiddleware: [csrfMiddleware],
  serializationAdapters: [createSerializationAdapter(appRequestErrorSerialization)],
}));
