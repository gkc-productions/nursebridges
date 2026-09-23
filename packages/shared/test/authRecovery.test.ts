import assert from "node:assert/strict";
import { test } from "node:test";
import { isInvalidRefreshTokenError, signInErrorMessage, manageAuthRefresh } from "../src/authRecovery.ts";
test("session expiry is distinct from retryable network failure", () => {
  assert.equal(isInvalidRefreshTokenError({code:"refresh_token_not_found"}),true);
  assert.equal(isInvalidRefreshTokenError("Refresh token not found"),true);
  assert.equal(isInvalidRefreshTokenError(new Error("Invalid Refresh Token: Refresh Token Not Found")),true);
  assert.equal(isInvalidRefreshTokenError(new TypeError("Network request failed")),false);
  assert.match(signInErrorMessage(new TypeError("Network request failed")),/connection/);
});
test("sign-in copy is actionable and never echoes raw provider content", () => {
  assert.match(signInErrorMessage({code:"invalid_credentials"}),/Email or password/);
  assert.match(signInErrorMessage({status:429}),/Wait/);
  assert.match(signInErrorMessage({code:"email_not_confirmed"}),/invitation/);
  assert.ok(!signInErrorMessage({message:"secret synthetic value"}).includes("secret"));
});
test("refresh runs only in foreground and cleans up on unmount", () => {
  const calls: string[] = []; let listener = (_: string) => {};
  const cleanup = manageAuthRefresh({startAutoRefresh:() => calls.push("start"),stopAutoRefresh:() => calls.push("stop")}, {
    currentState:"background",addEventListener:(_,callback) => { listener=callback; return {remove:() => calls.push("remove")}; }
  });
  listener("active"); listener("inactive"); cleanup();
  assert.deepEqual(calls,["stop","start","stop","remove","stop"]);
});
