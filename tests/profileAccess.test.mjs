// Run with: npm test. The server-side twin of firestore.rules' profile check.
import { test } from "node:test";
import assert from "node:assert/strict";
import { canAccessProfile } from "../lib/profileAccess.ts";

const profile = { owner_user_id: "kid", member_user_ids: ["kid", "parent"] };

test("the kid and their linked parent can use the profile", () => {
  assert.equal(canAccessProfile(profile, "kid"), true);
  assert.equal(canAccessProfile(profile, "parent"), true);
});

test("anyone else, a missing profile or a bad shape is refused", () => {
  assert.equal(canAccessProfile(profile, "stranger"), false);
  assert.equal(canAccessProfile(profile, ""), false);
  assert.equal(canAccessProfile(undefined, "kid"), false);
  assert.equal(canAccessProfile({ owner_user_id: "kid" }, "kid"), false); // owner alone isn't enough
  assert.equal(canAccessProfile({ member_user_ids: "kid,parent" }, "kid"), false);
});
