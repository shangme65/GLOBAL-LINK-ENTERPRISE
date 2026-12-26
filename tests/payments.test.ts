import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculatePaymentAmount,
  getPaymentStatus,
} from "../src/lib/payments";
import { assessFraudRisk } from "../src/lib/fraud";

describe("payment calculation", () => {
  it("returns a positive integer amount in cents", () => {
    const amount = calculatePaymentAmount({
      origin: "Los Angeles, USA",
      destination: "New York, USA",
      weight: 10,
      dimensions: "30x20x15 cm",
      service: "standard",
      declaredValue: 100,
    });

    describe("fraud assessment", () => {
      it("allows ordinary shipments", () => {
        const result = assessFraudRisk({
          amountCents: 5000,
          declaredValue: 100,
          origin: "Los Angeles",
          destination: "New York",
          accountAgeDays: 30,
        });

        assert.equal(result.decision, "allow");
      });

      it("blocks high-risk shipments", () => {
        const result = assessFraudRisk({
          amountCents: 150000,
          declaredValue: 12000,
          origin: "Los Angeles",
          destination: "Los Angeles",
          accountAgeDays: 0,
        });

        assert.equal(result.decision, "block");
      });

      it("flags high payment velocity", () => {
        const result = assessFraudRisk({
          amountCents: 5000,
          declaredValue: 100,
          origin: "Los Angeles",
          destination: "New York",
          accountAgeDays: 30,
          recentPaymentsCount: 5,
        });

        assert.equal(result.reasons.includes("High payment velocity"), true);
        assert.equal(result.score >= 30, true);
      });
    });

    assert.equal(Number.isInteger(amount), true);
    assert.equal(amount > 0, true);
  });

  it("maps checkout statuses", () => {
    assert.equal(getPaymentStatus("complete"), "paid");
    assert.equal(getPaymentStatus("expired"), "expired");
    assert.equal(getPaymentStatus("open"), "pending");
  });
});
