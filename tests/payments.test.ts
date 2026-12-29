import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { describe, it } from "node:test";
import {
  resolvePaymentUpdate,
  verifyPaymentSignature,
  type LocalPayment,
  type ProviderPayment,
} from "../src/lib/payments";
import { assessFraudRisk } from "../src/lib/fraud";

const local = (changes: Partial<LocalPayment> = {}): LocalPayment => ({
  status: "pending",
  amount: 3450,
  checkoutSessionId: "inv-1",
  providerPaymentId: null,
  ...changes,
});
const provider = (
  payment_status: string,
  changes: Partial<ProviderPayment> = {}
): ProviderPayment => ({
  payment_id: "p-1",
  payment_status,
  price_amount: 34.5,
  price_currency: "usd",
  order_id: "ship-1",
  invoice_id: "inv-1",
  ...changes,
});
const status = (l: LocalPayment, p: ProviderPayment) =>
  resolvePaymentUpdate(l, p)?.status ?? null;

describe("crypto payment updates", () => {
  it("marks a payment paid only when it is finished", () => {
    assert.equal(status(local(), provider("confirming")), "processing");
    assert.equal(status(local(), provider("confirmed")), "processing");
    assert.equal(status(local(), provider("finished")), "paid");
  });

  it("never treats a short payment as paid", () => {
    assert.equal(status(local(), provider("partially_paid")), "underpaid");
  });

  it("sends a wrong price or currency to review", () => {
    assert.equal(status(local(), provider("finished", { price_amount: 1 })), "review");
    assert.equal(status(local(), provider("finished", { price_currency: "eur" })), "review");
  });

  it("ignores updates after a payment is settled", () => {
    for (const late of ["waiting", "expired", "failed", "partially_paid", "finished"]) {
      assert.equal(status(local({ status: "paid" }), provider(late)), null);
    }
  });

  it("accepts an older invoice but ignores its expiry", () => {
    const current = local({ checkoutSessionId: "inv-2" });
    assert.equal(status(current, provider("finished")), "paid");
    assert.equal(status(current, provider("expired")), null);
  });

  it("does not let an abandoned attempt expire an active one", () => {
    const active = local({ status: "processing", providerPaymentId: "p-2" });
    assert.equal(status(active, provider("expired")), null);
    assert.equal(status(active, provider("expired", { payment_id: "p-2" })), "expired");
  });

  it("remembers a waiting payment without changing its status", () => {
    assert.deepEqual(resolvePaymentUpdate(local(), provider("waiting")), {
      status: "pending",
      providerPaymentId: "p-1",
    });
  });
});

describe("crypto payment signatures", () => {
  const payload = { payment_id: 1, fee: { b: 2, a: 1 }, actually_paid: 0.5 };
  const signature = createHmac("sha512", "secret")
    .update('{"actually_paid":0.5,"fee":{"a":1,"b":2},"payment_id":1}')
    .digest("hex");

  it("verifies the sorted payload, including nested keys", () => {
    assert.equal(verifyPaymentSignature(payload, signature, "secret"), true);
  });

  it("rejects changed payloads and missing or wrong signatures", () => {
    assert.equal(verifyPaymentSignature({ ...payload, payment_id: 2 }, signature, "secret"), false);
    assert.equal(verifyPaymentSignature(payload, null, "secret"), false);
    assert.equal(verifyPaymentSignature(payload, "bad", "secret"), false);
    assert.equal(verifyPaymentSignature(payload, signature, "other"), false);
  });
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
