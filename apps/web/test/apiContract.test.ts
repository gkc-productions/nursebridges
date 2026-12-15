import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, it } from "node:test";
import { forwardEarlyAccess, validateEarlyAccess } from "../lib/earlyAccess";

// The API source is loaded at runtime so the website's own type-check and
// Next.js build never compile API code with the website's dependency set.
const apiRoot = join(process.cwd(), "..", "..", "services", "api");

async function loadApi() {
  const fastifyPath: string = join(apiRoot, "node_modules", "fastify", "fastify.js");
  const routePath: string = join(apiRoot, "src", "routes", "patientAccessRequestRoute.ts");
  const fastify = (await import(fastifyPath)) as { default: (options?: object) => any };
  const route = (await import(routePath)) as { registerPatientAccessRequestRoute: (app: any, deps: any) => Promise<void> };
  return { Fastify: fastify.default, registerPatientAccessRequestRoute: route.registerPatientAccessRequestRoute };
}

// Runs the real, unchanged API route in-process with a fake database so the
// website's payload is proven to satisfy the API schema. No network is used.
describe("website payload against the existing API route", () => {
  it("is accepted and stored with the API's own field mapping", async () => {
    const inserted: Record<string, unknown>[] = [];
    const supabaseAdmin = {
      from(table: string) {
        assert.equal(table, "patient_access_requests");
        return {
          insert(row: Record<string, unknown>) {
            inserted.push(row);
            return { select: () => ({ single: async () => ({ data: { id: "row-1" }, error: null }) }) };
          }
        };
      }
    };
    const { Fastify, registerPatientAccessRequestRoute } = await loadApi();
    const app = Fastify();
    await registerPatientAccessRequestRoute(app, { supabaseAdmin, rateLimiter: { allow: () => true } });
    await app.ready();

    const validation = validateEarlyAccess({
      full_name: "Test Person",
      email: "test@example.com",
      phone: "404-555-0100",
      service_area: "30030",
      requester_type: "patient",
      contact_consent: true,
      website: ""
    });
    assert.equal(validation.ok, true);
    if (!validation.ok) return;

    const result = await forwardEarlyAccess(validation.payload, {
      endpoint: "http://in-process/v1/access-requests/patient",
      fetchImpl: async (url, init) => {
        const res = await app.inject({
          method: "POST",
          url: new URL(url).pathname,
          headers: { "content-type": "application/json" },
          payload: String(init.body)
        });
        return new Response(res.body, { status: res.statusCode, headers: { "content-type": "application/json" } });
      }
    });

    assert.equal(result.status, 202);
    assert.equal(inserted.length, 1);
    assert.equal(inserted[0].email, "test@example.com");
    assert.equal(inserted[0].requester_type, "patient");
    // The API labels every access request with this source; changing that is an API decision.
    assert.equal(inserted[0].source, "patient_ios_app");
    await app.close();
  });
});
