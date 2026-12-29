import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canTransitionShipmentStatus,
  getShipmentProgress,
  shipmentCreateSchema,
  shipmentStatusUpdateSchema,
  calculateShippingQuote,
  quoteSchema,
  validateAddress,
} from "../src/lib/shipments";

describe("shipment status transitions", () => {
  it("allows valid transitions", () => {
    assert.equal(canTransitionShipmentStatus("pending", "in-transit"), true);
    assert.equal(canTransitionShipmentStatus("in-transit", "delivered"), true);
    assert.equal(canTransitionShipmentStatus("pending", "cancelled"), true);
  });

  describe("shipping quotes", () => {
    const quoteFor = (input: Record<string, unknown> = {}) =>
      calculateShippingQuote(
        quoteSchema.parse({
          origin: "Los Angeles, USA",
          destination: "New York, USA",
          weight: 10,
          dimensions: "30x20x15 cm",
          service: "standard",
          declaredValue: 100,
          ...input,
        }),
        { baseRate: 12, weightRate: 2.25 }
      );

    it("charges exactly the configured base and weight prices", () => {
      const quote = quoteFor();
      assert.equal(quote.base, 12);
      assert.equal(quote.weightCharge, 22.5);
      assert.equal(quote.total, 34.5);
      assert.equal(quote.estimatedDays, 5);
      assert.equal(quoteFor({ service: "express" }).estimatedDays, 2);
    });

    it("only adds insurance when selected", () => {
      assert.equal(quoteFor().insurance, 0);
      const insured = quoteFor({ insuranceSelected: true });
      assert.equal(insured.insurance, 1);
      assert.equal(insured.total, 35.5);
    });

    it("only accepts Global Link as the carrier", () => {
      assert.throws(() => quoteFor({ carrier: "dhl" }));
    });
  });

  it("rejects invalid and terminal transitions", () => {
    assert.equal(canTransitionShipmentStatus("pending", "delivered"), false);
    assert.equal(canTransitionShipmentStatus("delivered", "cancelled"), false);
    assert.equal(canTransitionShipmentStatus("cancelled", "pending"), false);
  });

  it("returns deterministic progress for a status", () => {
    assert.equal(getShipmentProgress("pending"), 15);
    assert.equal(getShipmentProgress("in-transit"), 65);
    assert.equal(getShipmentProgress("delivered"), 100);
    assert.equal(getShipmentProgress("cancelled"), 0);
  });
});

describe("shipment validation", () => {
  it("accepts valid shipment creation data", () => {
    const result = shipmentCreateSchema.safeParse({
      origin: "Los Angeles, USA",
      destination: "New York, USA",
      weight: 25,
      dimensions: "30x20x15 cm",
      description: "Documents",
    });

    assert.equal(result.success, true);
  });

  it("rejects invalid shipment creation data", () => {
    const result = shipmentCreateSchema.safeParse({
      origin: "",
      destination: "New York, USA",
      weight: -1,
      dimensions: "",
    });

    assert.equal(result.success, false);
  });

  it("requires location and description for status updates", () => {
    const result = shipmentStatusUpdateSchema.safeParse({
      status: "in-transit",
      location: "",
      description: "",
    });

    assert.equal(result.success, false);
  });

  it("validates required address fields", () => {
    const valid = validateAddress({
      label: "Home",
      type: "sender",
      name: "Test User",
      line1: "123 Main Street",
      city: "Los Angeles",
      state: "California",
      postalCode: "90001",
      country: "USA",
    });
    const invalid = validateAddress({
      label: "Home",
      type: "sender",
      name: "Test User",
      line1: "---",
      city: "Los Angeles",
      state: "California",
      postalCode: "---",
      country: "USA",
    });

    assert.equal(valid.valid, true);
    assert.equal(invalid.valid, false);
  });
});
