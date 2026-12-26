import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { retryWebhookDispatch } from "../src/lib/webhooks";

describe("webhook delivery retries", () => {
  it("returns a successful response", async () => {
    const response = await retryWebhookDispatch(
      async () => new Response("ok", { status: 200 })
    );

    assert.equal(response.status, 200);
  });

  it("retries failed deliveries", async () => {
    let attempts = 0;
    const response = await retryWebhookDispatch(async () => {
      attempts++;
      return new Response("error", {
        status: attempts < 3 ? 500 : 200,
      });
    });

    assert.equal(response.status, 200);
    assert.equal(attempts, 3);
  });
});
