import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { decideSetup, getConfiguredOwner } from "../src/lib/owner-setup";

const owner = { id: "1", role: "ADMIN", isInitialAdmin: true };
const member = { id: "2", role: "USER", isInitialAdmin: false };

describe("admin setup", () => {
  it("creates the owner on first-time setup", () => {
    assert.equal(
      decideSetup({ ownerExists: false, callerIsOwner: false, configuredAccount: null }),
      "create"
    );
  });

  it("blocks everyone except the owner once an owner exists", () => {
    for (const configuredAccount of [null, owner, member]) {
      assert.equal(
        decideSetup({ ownerExists: true, callerIsOwner: false, configuredAccount }),
        "forbidden"
      );
    }
    assert.equal(
      decideSetup({ ownerExists: true, callerIsOwner: true, configuredAccount: owner }),
      "update"
    );
  });

  it("never promotes a registered member", () => {
    for (const callerIsOwner of [true, false]) {
      assert.equal(
        decideSetup({ ownerExists: callerIsOwner, callerIsOwner, configuredAccount: member }),
        "email-taken"
      );
    }
  });

  it("requires an email and a password of at least 8 characters", () => {
    assert.equal(getConfiguredOwner({}), null);
    assert.equal(
      getConfiguredOwner({ ORIGIN_ADMIN_EMAIL: "a@b.co", ORIGIN_ADMIN_PASSWORD: "short" }),
      null
    );
  });
});
