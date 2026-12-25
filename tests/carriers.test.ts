import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { describe, it } from "node:test";
import {
  GlobalLinkCarrierProvider,
  verifyCarrierWebhook,
} from "../src/lib/carriers";

describe("carrier provider", () => {
  it("creates a deterministic shipment label", async () => {
    const provider = new GlobalLinkCarrierProvider();
    const label = await provider.createLabel({
      trackingNumber: "GL-2026-ABC123",
      origin: "Los Angeles, USA",
      destination: "New York, USA",
      weight: 10,
      dimensions: "30x20x15 cm",
    });

    assert.equal(label.format, "text/plain");
    assert.match(label.reference, /^GLC-/);
    assert.match(
      Buffer.from(label.labelData, "base64").toString("utf8"),
      /GL-2026-ABC123/
    );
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
