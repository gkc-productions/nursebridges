import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { CONTACT_PLACEHOLDER, contactEmail } from "../lib/contact";

describe("removal and stop-contact address", () => {
  it("is absent until a valid address is configured, so the placeholder shows", () => {
    assert.equal(contactEmail({}), null);
    assert.equal(contactEmail({ NURSEBRIDGE_CONTACT_EMAIL: "not-an-email" }), null);
    assert.match(CONTACT_PLACEHOLDER, /TO BE PROVIDED BEFORE LAUNCH/);
  });

  it("uses a configured address", () => {
    assert.equal(contactEmail({ NURSEBRIDGE_CONTACT_EMAIL: " privacy@example.test " }), "privacy@example.test");
  });

  it("is offered on the privacy notice without requiring a prior message", () => {
    const privacy = readFileSync(join(process.cwd(), "app", "privacy", "page.tsx"), "utf8");
    assert.match(privacy, /id="remove"/);
    assert.match(privacy, /<ContactLink/);
    assert.match(privacy, /don't need to have heard from us first/);
    assert.doesNotMatch(privacy, /reply to any message/i);
  });

  it("is offered next to the early-access form", () => {
    const page = readFileSync(join(process.cwd(), "app", "early-access", "page.tsx"), "utf8");
    assert.match(page, /<ContactLink/);
  });
});
