import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canChangeRole,
  canDeleteMember,
  isManager,
  isStaff,
} from "../src/lib/roles";

const account = (id: string, role: string, isInitialAdmin = false) => ({
  id,
  role,
  isInitialAdmin,
});

const owner = account("owner", "ADMIN", true);
const extraAdmin = account("extra", "ADMIN");
const moderator = account("mod", "MODERATOR");
const otherModerator = account("mod2", "MODERATOR");
const staff = account("staff", "STAFF");
const member = account("member", "USER");

describe("role changes", () => {
  it("lets the owner appoint and remove staff and moderators", () => {
    assert.equal(canChangeRole(owner, member, "MODERATOR"), true);
    assert.equal(canChangeRole(owner, moderator, "USER"), true);
    assert.equal(canChangeRole(owner, extraAdmin, "USER"), true);
  });

  it("lets moderators manage staff but not moderators or admins", () => {
    assert.equal(canChangeRole(moderator, member, "STAFF"), true);
    assert.equal(canChangeRole(moderator, staff, "USER"), true);
    assert.equal(canChangeRole(moderator, member, "MODERATOR"), false);
    assert.equal(canChangeRole(moderator, otherModerator, "USER"), false);
    assert.equal(canChangeRole(moderator, extraAdmin, "USER"), false);
  });

  it("never assigns ADMIN, changes the owner, or allows self changes", () => {
    assert.equal(canChangeRole(owner, member, "ADMIN"), false);
    assert.equal(canChangeRole(extraAdmin, owner, "USER"), false);
    assert.equal(canChangeRole(extraAdmin, extraAdmin, "USER"), false);
  });

  it("gives staff and members no control over roles", () => {
    assert.equal(canChangeRole(staff, member, "STAFF"), false);
    assert.equal(canChangeRole(member, staff, "USER"), false);
  });
});

describe("member deletion", () => {
  it("is limited to the owner and protects the owner account", () => {
    assert.equal(canDeleteMember(owner, member), true);
    assert.equal(canDeleteMember(owner, owner), false);
    assert.equal(canDeleteMember(extraAdmin, owner), false);
    assert.equal(canDeleteMember(moderator, member), false);
    assert.equal(canDeleteMember(staff, member), false);
  });
});

describe("role groups", () => {
  it("excludes members, old roles and missing roles", () => {
    assert.equal(isStaff("STAFF"), true);
    assert.equal(isManager("STAFF"), false);
    assert.equal(isStaff("USER"), false);
    assert.equal(isStaff("OPERATIONS"), false);
    assert.equal(isStaff(undefined), false);
  });
});
