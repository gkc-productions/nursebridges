import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { accessRequestEndpoint, forwardEarlyAccess, NOT_OPEN_MESSAGE, validateEarlyAccess } from "../lib/earlyAccess";

const valid = {
  full_name: "  Test Person ",
  email: " Test.Person@Example.com ",
  phone: "",
  service_area: "Decatur, GA",
  requester_type: "family",
  contact_consent: true,
  website: ""
};

describe("validateEarlyAccess", () => {
  it("normalizes a valid request and drops an empty phone", () => {
    const result = validateEarlyAccess(valid);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.payload, {
      full_name: "Test Person",
      email: "test.person@example.com",
      service_area: "Decatur, GA",
      requester_type: "family",
      contact_consent: true,
      website: ""
    });
  });

  it("keeps an optional phone when provided", () => {
    const result = validateEarlyAccess({ ...valid, phone: " (404) 555-0100 " });
    assert.equal(result.ok && result.payload.phone, "(404) 555-0100");
  });

  it("reports every invalid field", () => {
    const result = validateEarlyAccess({ full_name: "A", email: "nope", phone: "12", service_area: "", requester_type: "friend", contact_consent: false });
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.deepEqual(Object.keys(result.errors).sort(), ["contact_consent", "email", "full_name", "phone", "requester_type", "service_area"]);
  });

  it("requires consent to be exactly true", () => {
    const result = validateEarlyAccess({ ...valid, contact_consent: "yes" });
    assert.equal(result.ok, false);
  });

  it("handles non-object input", () => {
    assert.equal(validateEarlyAccess(null).ok, false);
    assert.equal(validateEarlyAccess("x").ok, false);
  });
});

describe("accessRequestEndpoint", () => {
  it("is disabled when no API URL is configured", () => {
    assert.equal(accessRequestEndpoint({}), null);
    assert.equal(accessRequestEndpoint({ NURSEBRIDGE_API_URL: "  " }), null);
  });

  it("targets the existing patient access-request route", () => {
    assert.equal(
      accessRequestEndpoint({ NURSEBRIDGE_API_URL: "http://127.0.0.1:9/" }),
      "http://127.0.0.1:9/v1/access-requests/patient"
    );
  });
});

describe("forwardEarlyAccess", () => {
  const payload = (() => {
    const result = validateEarlyAccess(valid);
    if (!result.ok) throw new Error("fixture invalid");
    return result.payload;
  })();

  const respond = (status: number, body: unknown) => async () =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

  it("refuses to submit when the endpoint is not configured", async () => {
    let called = false;
    const result = await forwardEarlyAccess(payload, { endpoint: null, fetchImpl: async () => { called = true; return new Response(); } });
    assert.equal(called, false);
    assert.equal(result.status, 503);
    assert.equal(result.body.message, NOT_OPEN_MESSAGE);
  });

  it("sends the validated payload as JSON", async () => {
    let sent: { url: string; init: RequestInit } | undefined;
    const result = await forwardEarlyAccess(payload, {
      endpoint: "http://api.test/v1/access-requests/patient",
      fetchImpl: async (url, init) => {
        sent = { url, init };
        return new Response(JSON.stringify({ ok: true, requestId: "req-1" }), { status: 202 });
      }
    });
    assert.equal(result.status, 202);
    assert.equal(result.body.reference, "req-1");
    assert.equal(sent?.init.method, "POST");
    assert.deepEqual(JSON.parse(String(sent?.init.body)), payload);
  });

  it("maps rate limiting, validation, and server failures without leaking upstream detail", async () => {
    const endpoint = "http://api.test/x";
    assert.equal((await forwardEarlyAccess(payload, { endpoint, fetchImpl: respond(429, { error: "slow", requestId: "r" }) })).status, 429);
    assert.equal((await forwardEarlyAccess(payload, { endpoint, fetchImpl: respond(400, { error: "bad" }) })).status, 400);
    const failed = await forwardEarlyAccess(payload, { endpoint, fetchImpl: respond(500, { error: "db exploded: secret detail" }) });
    assert.equal(failed.status, 503);
    assert.ok(!JSON.stringify(failed.body).includes("secret"));
  });

  it("treats a network error as temporarily unavailable", async () => {
    const result = await forwardEarlyAccess(payload, { endpoint: "http://api.test/x", fetchImpl: async () => { throw new Error("ECONNREFUSED"); } });
    assert.equal(result.status, 503);
    assert.equal(result.body.ok, false);
  });
});
