import { test } from "node:test";
import assert from "node:assert/strict";
import { LOGIN_DOMAIN, loginEmail, loginName, loginProblem } from "../lib/login.ts";

test("usernames become hidden sign-in addresses, emails stay", () => {
  assert.equal(loginEmail(" Harsha "), `harsha@${LOGIN_DOMAIN}`);
  assert.equal(loginEmail("e2ekid1795917279"), `e2ekid1795917279@${LOGIN_DOMAIN}`);
  assert.equal(loginEmail("Parent1@Example.com"), "parent1@example.com");
});

test("bad usernames are refused with a reason", () => {
  for (const bad of ["ab", "-harsha", "has space", "a".repeat(31), "x@y"]) {
    assert.equal(loginEmail(bad), null, bad);
    assert.ok(loginProblem(bad), bad);
  }
  assert.equal(loginProblem("tanishka_6"), null);
});

test("loginName shows what the person typed", () => {
  assert.equal(loginName(`harsha@${LOGIN_DOMAIN}`), "harsha");
  assert.equal(loginName("mum@example.com"), "mum@example.com");
  assert.equal(loginName(undefined), "");
});
