import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildRateRequest, pickRates } from "../src/lib/easyship";
import { withMargin } from "../src/lib/pricing";
import { signQuote, verifyQuote } from "../src/lib/quotes";
import { quoteSchema } from "../src/lib/shipments";

process.env.NEXTAUTH_SECRET = "s".repeat(32);

const input = quoteSchema.parse({
  sender: { name: "Secret Name", line1: "Hidden St", city: "Dubai", country: "AE" },
  recipient: { line1: "2 High St", city: "Austin", state: "TX", postalCode: "78701", country: "US" },
  category: "fashion",
  weight: 6,
  length: 30,
  width: 20,
  height: 10,
  quantity: 3,
  declaredValue: 100,
});

const rate = (total_charge: number, max_delivery_time: number, currency = "USD") => ({
  total_charge,
  max_delivery_time,
  currency,
});

describe("live rates", () => {
  it("adds 20% to the carrier's price", () => {
    assert.equal(withMargin(100), 12000);
    assert.equal(withMargin(19.99), 2399);
  });

  it("uses the cheapest rate for standard and the fastest for express", () => {
    assert.deepEqual(pickRates([rate(80, 2), rate(20, 9), rate(60, 2), rate(30, 5)]), [
      { service: "standard", carrierCharge: 20, estimatedDays: 9 },
      { service: "express", carrierCharge: 60, estimatedDays: 2 },
    ]);
  });

  it("offers only standard when the cheapest rate is also the fastest", () => {
    assert.equal(pickRates([rate(20, 2), rate(60, 5)]).length, 1);
  });

  it("ignores rates in other currencies or without a price", () => {
    assert.deepEqual(pickRates([rate(5, 1, "HKD"), rate(0, 1), { currency: "USD" }]), []);
  });

  it("splits weight and value across packages and sends no personal details", () => {
    const request = buildRateRequest(input);
    assert.equal(request.parcels.length, 3);
    assert.equal(request.parcels[0].total_actual_weight, 2);
    assert.equal(request.parcels[0].items[0].declared_customs_value, 33.33);
    assert.equal(request.origin_address.postal_code, "0");
    assert.doesNotMatch(JSON.stringify(request), /Secret Name|Hidden St/);
  });
});

describe("locked quote price", () => {
  const price = { totalCents: 2400, estimatedDays: 9 };
  const token = signQuote(price, "standard", input, "user-1", 1_000);

  it("returns the price that was quoted", () => {
    assert.deepEqual(verifyQuote(token, "standard", input, "user-1", 2_000), price);
  });

  it("rejects a changed price, service, shipment or customer, and expired quotes", () => {
    const check = (...args: Parameters<typeof verifyQuote>) =>
      assert.equal(verifyQuote(...args), null);
    check(token.replace("2400", "1"), "standard", input, "user-1", 2_000);
    check(token, "express", input, "user-1", 2_000);
    check(token, "standard", { ...input, weight: 60 }, "user-1", 2_000);
    check(token, "standard", input, "user-2", 2_000);
    check(token, "standard", input, "user-1", 1_000 + 31 * 60_000);
    check("", "standard", input, "user-1", 2_000);
  });
});
