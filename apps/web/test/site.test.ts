import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { indexingAllowed, siteUrl } from "../lib/site";

describe("site configuration", () => {
  it("keeps search indexing off unless explicitly enabled", () => {
    assert.equal(indexingAllowed({}), false);
    assert.equal(indexingAllowed({ NURSEBRIDGE_ALLOW_INDEXING: "1" }), false);
    assert.equal(indexingAllowed({ NURSEBRIDGE_ALLOW_INDEXING: "true" }), true);
  });

  it("normalizes the site URL", () => {
    assert.equal(siteUrl({}), "https://nursebridges.com");
    assert.equal(siteUrl({ NURSEBRIDGE_SITE_URL: "https://preview.example/" }), "https://preview.example");
  });
});
