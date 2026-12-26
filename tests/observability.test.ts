import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getApiRequestId } from "../src/lib/api-observability";

describe("API observability", () => {
  it("uses a valid incoming request ID", () => {
    const request = new Request("http://localhost/api/shipments", {
      headers: { "x-request-id": "shipment-request-123" },
    });

    assert.equal(getApiRequestId(request), "shipment-request-123");
  });

  it("generates a request ID when one is missing", () => {
    assert.match(
      getApiRequestId(new Request("http://localhost/api/shipments")),
      /^[0-9a-f-]{36}$/i
    );
  });
});
