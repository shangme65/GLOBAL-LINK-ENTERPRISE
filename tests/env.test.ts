import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  validateCoreEnvironment,
  validateProductionEnvironment,
} from "../src/lib/env";

const core = {
  DATABASE_URL: "postgresql://user:password@localhost:5432/database",
  NEXTAUTH_URL: "https://example.com",
  NEXTAUTH_SECRET: "a".repeat(32),
  NEXT_PUBLIC_APP_URL: "https://example.com",
};

describe("environment validation", () => {
  it("accepts valid core environment values", () => {
    assert.equal(validateCoreEnvironment(core).valid, true);
  });

  it("reports missing core values", () => {
    const result = validateCoreEnvironment({});

    assert.equal(result.valid, false);
    assert.equal(result.missing.includes("DATABASE_URL"), true);
  });

  it("requires production provider credentials", () => {
    const result = validateProductionEnvironment(core);

    assert.equal(result.valid, false);
    assert.equal(result.missing.includes("NOWPAYMENTS_API_KEY"), true);
  });
});
