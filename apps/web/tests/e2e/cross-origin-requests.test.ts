import { exports } from "cloudflare:workers";
import { expect, it } from "vitest";

import { receivedRequests } from "./support/api.ts";

const foreignRequests: Array<[string, Record<string, string>]> = [
  ["cross-site fetch metadata", { "sec-fetch-site": "cross-site" }],
  ["a foreign origin", { origin: "https://other.test" }],
  ["no origin evidence", {}],
];

it.each(foreignRequests)("refuses a server-function call with %s", async (_, headers) => {
  const response = await exports.default.fetch("https://web.test/_serverFn/any", { headers });

  expect({ status: response.status, body: await response.text() }).toEqual({
    status: 403,
    body: "Forbidden",
  });
});

it.each(foreignRequests)("refuses an upload with %s", async (_, headers) => {
  const form = new FormData();
  form.set("file", new File(["a\n1\n"], "a.csv", { type: "text/csv" }));

  const response = await exports.default.fetch("https://web.test/api/artifacts", {
    method: "POST",
    headers,
    body: form,
  });

  expect({ status: response.status, body: await response.text() }).toEqual({
    status: 403,
    body: "Forbidden",
  });
  expect(receivedRequests()).toEqual([]);
});

it("renders a page another site links to", async () => {
  const response = await exports.default.fetch("https://web.test/", {
    headers: { "sec-fetch-site": "cross-site" },
  });

  expect(response.status).toBe(200);
});
