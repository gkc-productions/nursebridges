import assert from "node:assert/strict";
import { test } from "node:test";
import { isVisitExceptionCase, parseVisitResolution, resolveVisitException } from "../lib/visitException";
const valid = { expected_version: 1, interruption_kind:"patient_no_show", handoff_status:"not_required", handoff_note:"Patient did not enter care — synthetic", resolution_summary:"Synthetic no-show reviewed", follow_up_plan:"Operator to call tomorrow" };
test("only linked support/incident/recovery cases use exception disposition", () => {
  assert.equal(isVisitExceptionCase({subject_type:"job",case_type:"support"}),true);
  assert.equal(isVisitExceptionCase({subject_type:"job",case_type:"finance"}),false);
});
test("resolution validation requires evidence and follow-up, including no-show", () => {
  assert.ok(parseVisitResolution(valid));
  for (const change of [{handoff_status:"unconfirmed"},{handoff_note:" "},{follow_up_plan:""},{resolution_summary:""},{expected_version:0},{interruption_kind:"unknown"},{follow_up_plan:"x".repeat(2001)}]) assert.equal(parseVisitResolution({...valid,...change}),null);
});
test("invalid resolution cannot call RPC; actor comes from verified route identity", async () => {
  const invalid = await resolveVisitException({},"admin","case",async () => { throw new Error("must not call"); });
  assert.equal(invalid.status,400);
  let args: any;
  const result = await resolveVisitException({...valid,p_actor_id:"forged"},"admin","case", async (name,input) => { assert.equal(name,"resolve_visit_exception"); args=input; return {data:{status:"resolved"},error:null}; });
  assert.equal(result.status,200); assert.equal(args.p_actor_id,"admin"); assert.equal(args.p_case_id,"case");
  assert.equal(args.p_resolution.p_actor_id,undefined);
});
test("RPC errors are safe and version/permission aware", async () => {
  for (const [code,status] of [["42501",403],["40001",409],["23514",409],["P0002",404],["unknown",503]] as const) {
    const result = await resolveVisitException(valid,"admin","case",async () => ({data:null,error:{code}}));
    assert.equal(result.status,status);
  }
});
