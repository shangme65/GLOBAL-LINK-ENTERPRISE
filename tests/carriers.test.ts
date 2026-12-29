import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { describe, it } from "node:test";
import {
  getCarrierProvider,
  LiveCarrierProvider,
  OwnDeliveryProvider,
  retryCarrierOperation,
  verifyCarrierWebhook,
} from "../src/lib/carriers";

describe("carrier provider", () => {
  it("requires live carrier configuration", async () => {
    delete process.env.CARRIER_API_BASE_URL;
    delete process.env.CARRIER_API_TOKEN;
    const provider = new LiveCarrierProvider("global-link");

    await assert.rejects(
      provider.createLabel({
        trackingNumber: "GL-2026-ABC123",
        origin: "Los Angeles, USA",
        destination: "New York, USA",
        weight: 10,
        dimensions: "30x20x15 cm",
      }),
      /CARRIER_API_BASE_URL/
    );
  });
});

describe("own delivery", () => {
  it("creates a label without any outside service", async () => {
    const provider = getCarrierProvider("global-link");
    assert.equal(provider instanceof OwnDeliveryProvider, true);
    const label = await provider.createLabel({
      trackingNumber: "GL-2026-ABC123",
      origin: "São Paulo",
      destination: "New York",
      weight: 10,
      dimensions: "30x20x15 cm",
    });
    const text = Buffer.from(label.labelData, "base64").toString("utf8");
    assert.match(text, /GL-2026-ABC123/);
    assert.match(text, /São Paulo/);
  });
});

describe("carrier webhook verification", () => {
  it("accepts a valid signature", () => {
    process.env.CARRIER_WEBHOOK_SECRET = "test-secret";
    const payload = JSON.stringify({ eventId: "event-1" });
    const signature = createHmac("sha256", "test-secret")
      .update(payload)
      .digest("hex");

    assert.equal(verifyCarrierWebhook(payload, signature), true);
  });

  it("rejects an invalid signature", () => {
    process.env.CARRIER_WEBHOOK_SECRET = "test-secret";

    assert.equal(
      verifyCarrierWebhook(JSON.stringify({ eventId: "event-1" }), "bad"),
      false
    );
  });
});

describe("carrier operation retries", () => {
  it("retries transient failures and succeeds", async () => {
    let attempts = 0;
    const result = await retryCarrierOperation(async () => {
      attempts += 1;
      if (attempts < 3) throw new Error("temporary failure");
      return "recovered";
    }, 3, 0);

    assert.equal(result, "recovered");
    assert.equal(attempts, 3);
  });

  it("throws after the configured attempts", async () => {
    let attempts = 0;

    await assert.rejects(
      retryCarrierOperation(async () => {
        attempts += 1;
        throw new Error("persistent failure");
      }, 2, 0),
      /persistent failure/
    );
    assert.equal(attempts, 2);
  });
});
