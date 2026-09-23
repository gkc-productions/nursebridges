import assert from "node:assert/strict";
import { test } from "node:test";
import { shouldExpireAdminSession } from "../lib/adminSessionPolicy";
test("permission denial, conflict and upstream outages do not sign operators out", () => {
  for (const status of [200,400,403,409,423,429,500,503]) assert.equal(shouldExpireAdminSession(status),false);
  assert.equal(shouldExpireAdminSession(401),true);
});
