import assert from "node:assert/strict";
import { test } from "node:test";
import Fastify from "fastify";
import { registerVisitWriteRoutes } from "../src/routes/visitWriteRoutes.ts";
import { visitWriteDecision, visitWriteError } from "../src/visitWriteGuard.ts";

const assigned = { status: "assigned", assigned_nurse_user_id: "nurse", patient_user_id: "patient" };
const report = { status: "submitted", visit_summary: "Synthetic support", provider_instructions: "None provided", follow_up_tasks: "None identified", transportation_outcome: "Synthetic safe handoff" };
async function request(results: any[], url = "events", payload: any = { event_type: "pre_visit_confirmed" }, role = "nurse") {
  const writes: any[] = [];
  const client = { from(table: string) {
    const result = results.shift();
    const builder: any = {};
    for (const method of ["select", "eq", "neq", "order", "limit"]) builder[method] = () => builder;
    for (const method of ["insert", "upsert"]) builder[method] = (body: any) => { writes.push({ table, body }); return builder; };
    builder.single = builder.maybeSingle = async () => result;
    return builder;
  } };
  const app = Fastify();
  await registerVisitWriteRoutes(app, { requireAuth: async () => ({ userId: "nurse", role, jwt: "synthetic" }), supabaseForUser: () => client });
  try { return { response: await app.inject({ method: url === "events" ? "POST" : "PUT", url: `/jobs/synthetic/visit/${url}`, payload }), writes }; }
  finally { await app.close(); }
}
test("visit mutation route rejects non-nurse and missing/reassigned/terminal visits without writes", async () => {
  assert.equal((await request([], "events", {}, "patient")).response.statusCode, 403);
  for (const [data,status] of [[null,404],[{...assigned,assigned_nurse_user_id:"other"},404],[{...assigned,status:"cancelled"},409],[{...assigned,status:"completed"},409]] as const) {
    const result = await request([{data,error:null}]);
    assert.equal(result.response.statusCode,status); assert.equal(result.writes.length,0);
  }
});
test("failed access reads fail closed and do not leak database detail", async () => {
  const result = await request([{data:null,error:{message:"private database detail"}}]);
  assert.equal(result.response.statusCode,503); assert.equal(result.writes.length,0);
  assert.ok(!result.response.body.includes("private"));
});
test("successful checkpoint uses verified actor, server time and public progress flag", async () => {
  const result = await request([{data:assigned},{data:null},{data:{id:"event"},error:null}],"events",{event_type:"pre_visit_confirmed",occurred_at:"2000-01-01T00:00:00Z",nurse_user_id:"forged"});
  assert.equal(result.response.statusCode,201);
  assert.equal(result.writes[0].body.nurse_user_id,"nurse"); assert.equal(result.writes[0].body.patient_visible,true);
  assert.ok(result.writes[0].body.occurred_at.startsWith(new Date().getUTCFullYear().toString()));
});
test("database race refusals become safe conflicts, even after eligibility reads succeeded", async () => {
  for (const code of ["23514","23505","40001","40P01","42501"]) {
    const result = await request([{data:assigned},{data:{event_type:"patient_handoff"}},{error:{code,message:"private"}}],"report",report);
    assert.equal(result.response.statusCode,code === "42501" ? 403 : 409);
    assert.ok(!result.response.body.includes("private"));
  }
});
test("report submission requires handoff; draft may save before handoff", async () => {
  const denied = await request([{data:assigned},{data:{event_type:"arrived"}}],"report",report);
  assert.equal(denied.response.statusCode,409); assert.equal(denied.writes.length,0);
  const allowed = await request([{data:assigned},{data:{event_type:"arrived"}},{data:{status:"draft"}}],"report",{status:"draft",visit_summary:"Partial synthetic draft"});
  assert.equal(allowed.response.statusCode,200);
});
test("message participant rules exclude previous nurses, null assignment and terminal jobs", () => {
  assert.equal(visitWriteDecision(assigned,{userId:"patient",role:"patient"},"message"),null);
  assert.equal(visitWriteDecision(assigned,{userId:"admin",role:"admin"},"message"),null);
  assert.equal(visitWriteDecision({...assigned,assigned_nurse_user_id:null},{userId:"nurse",role:"nurse"},"message")?.status,404);
  assert.equal(visitWriteDecision({...assigned,status:"completed"},{userId:"patient",role:"patient"},"message")?.status,409);
  assert.equal(visitWriteError({code:"unknown"})?.status,503);
});
