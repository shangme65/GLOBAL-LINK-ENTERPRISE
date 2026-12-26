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
    it("calculates a standard quote", () => {
      const input = quoteSchema.parse({
        origin: "Los Angeles, USA",
        destination: "New York, USA",
        weight: 10,
        dimensions: "30x20x15 cm",
        service: "standard",
        declaredValue: 100,
      });

      const quote = calculateShippingQuote(input);

      assert.equal(quote.total > 0, true);
      assert.equal(quote.estimatedDays, 5);
    });

    it("charges more for express delivery", () => {
      const standard = calculateShippingQuote(
        quoteSchema.parse({
          origin: "Los Angeles, USA",
          destination: "New York, USA",
          weight: 10,
          dimensions: "30x20x15 cm",
          service: "standard",
        })
      );
      const express = calculateShippingQuote(
        quoteSchema.parse({
          origin: "Los Angeles, USA",
          destination: "New York, USA",
          weight: 10,
          dimensions: "30x20x15 cm",
          service: "express",
        })
      );

      assert.equal(express.total > standard.total, true);
      assert.equal(express.estimatedDays, 2);
    });

    it("only adds insurance when selected", () => {
      const uninsured = calculateShippingQuote(
        quoteSchema.parse({
          origin: "Los Angeles, USA",
          destination: "New York, USA",
          weight: 10,
          dimensions: "30x20x15 cm",
          service: "standard",
          declaredValue: 100,
        })
      );
      const insured = calculateShippingQuote(
        quoteSchema.parse({
          origin: "Los Angeles, USA",
          destination: "New York, USA",
          weight: 10,
          dimensions: "30x20x15 cm",
          service: "standard",
          declaredValue: 100,
          insuranceSelected: true,
        })
      );

      assert.equal(uninsured.insurance, 0);
      assert.equal(insured.insurance, 1);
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
