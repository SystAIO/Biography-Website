import test from "node:test";
import assert from "node:assert/strict";
import { generateOtp, hashOtp } from "../lib/otp";
import { canTransition, slugify } from "../lib/biography";
import { biographySchema } from "../lib/validate";

test("OTP is always six digits", () => {
  for (let i = 0; i < 200; i++) {
    const code = generateOtp();
    assert.match(code, /^\d{6}$/);
  }
});

test("OTP hash is deterministic, secret-bound and never the code", () => {
  const a = hashOtp("user-1", "VERIFY_EMAIL", "482913");
  const b = hashOtp("user-1", "VERIFY_EMAIL", "482913");
  const otherUser = hashOtp("user-2", "VERIFY_EMAIL", "482913");
  const otherPurpose = hashOtp("user-1", "RESET_PASSWORD", "482913");
  assert.equal(a, b);
  assert.notEqual(a, otherUser);
  assert.notEqual(a, otherPurpose);
  assert.notEqual(a, "482913");
  assert.match(a, /^[0-9a-f]{64}$/);
});

test("status transitions follow the review lifecycle", () => {
  assert.equal(canTransition("DRAFT", "PENDING"), true);
  assert.equal(canTransition("DRAFT", "APPROVED"), false);
  assert.equal(canTransition("PENDING", "APPROVED"), true);
  assert.equal(canTransition("PENDING", "CHANGES_REQUESTED"), true);
  assert.equal(canTransition("PENDING", "REJECTED"), true);
  assert.equal(canTransition("CHANGES_REQUESTED", "PENDING"), true);
  assert.equal(canTransition("APPROVED", "PENDING"), true);
  assert.equal(canTransition("APPROVED", "CHANGES_REQUESTED"), false);
});

test("slugify produces kebab-case slugs", () => {
  assert.equal(slugify("Aarav Mehta"), "aarav-mehta");
  assert.equal(slugify("  Naina  Kapoor! "), "naina-kapoor");
  assert.equal(slugify("Café — Star"), "cafe-star");
});

test("short bio is capped at 150 characters on the server", () => {
  const base = { fullName: "Test Person", shortBio: "x".repeat(150) };
  assert.equal(biographySchema.safeParse(base).success, true);
  const tooLong = biographySchema.safeParse({ ...base, shortBio: "x".repeat(151) });
  assert.equal(tooLong.success, false);
  if (!tooLong.success) {
    assert.ok(tooLong.error.issues.some((issue) => issue.path.join(".") === "shortBio"));
  }
});
