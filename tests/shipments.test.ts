import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canTransitionShipmentStatus,
  getShipmentProgress,
  shipmentCreateSchema,
  shipmentStatusUpdateSchema,
  formatAddress,
  validateAddress,
} from "../src/lib/shipments";

describe("shipment status transitions", () => {
  it("allows valid transitions", () => {
    assert.equal(canTransitionShipmentStatus("pending", "in-transit"), true);
    assert.equal(canTransitionShipmentStatus("in-transit", "delivered"), true);
    assert.equal(canTransitionShipmentStatus("pending", "cancelled"), true);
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
  const shipment = {
    sender: { name: "A", line1: "1 Main St", city: "Dubai", country: "ae" },
    recipient: {
      name: "B",
      line1: "2 High St",
      city: "Austin",
      state: "TX",
      postalCode: "78701",
      country: "US",
    },
    category: "fashion",
    weight: 2,
    length: 30,
    width: 20,
    height: 10,
    declaredValue: 50,
    service: "standard",
    quoteToken: "token",
  };

  it("accepts valid shipment creation data", () => {
    const result = shipmentCreateSchema.parse(shipment);
    assert.equal(
      formatAddress(result.sender),
      "A, 1 Main St, Dubai, United Arab Emirates"
    );
    assert.equal(
      formatAddress(result.recipient),
      "B, 2 High St, Austin, TX 78701, United States"
    );
  });

  it("rejects invalid shipment creation data", () => {
    for (const change of [
      { weight: -1 },
      { length: 0 },
      { declaredValue: 0 },
      { category: "unknown" },
      { service: "overnight" },
      { recipient: { ...shipment.recipient, country: "USA" } },
    ]) {
      assert.equal(
        shipmentCreateSchema.safeParse({ ...shipment, ...change }).success,
        false
      );
    }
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
      country: "US",
    });
    const invalid = validateAddress({
      label: "Home",
      type: "sender",
      name: "Test User",
      line1: "---",
      city: "Los Angeles",
      state: "California",
      postalCode: "---",
      country: "US",
    });

    const noState = validateAddress({
      label: "Home",
      type: "sender",
      name: "Test User",
      line1: "123 Main Street",
      city: "Los Angeles",
      state: "",
      postalCode: "90001",
      country: "US",
    });

    assert.equal(noState.valid, false);
    assert.equal(valid.valid, true);
    assert.equal(invalid.valid, false);
  });
});
