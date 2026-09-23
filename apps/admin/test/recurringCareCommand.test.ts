import assert from "node:assert/strict";
import { test } from "node:test";
import { transitionRecurringCare } from "../lib/recurringCareCommand";
const input = { status: "active", expected_updated_at: "2026-09-23T10:00:00.123456+00:00" };
test("recurring command requires the version rendered to the operator", async () => {
  for (const payload of [null,{}, {status:"active"},{...input,expected_updated_at:"bad"},{...input,status:"unknown"}]) {
    const result=await transitionRecurringCare(payload,"plan","actor",async()=>{throw Error("must not call");});
    assert.equal(result.status,400);
  }
});
test("recurring command passes verified actor and preserves exact timestamp precision", async () => {
  const result=await transitionRecurringCare({...input,p_actor_id:"forged"},"plan","actor",async(name,args)=>{
    assert.equal(name,"transition_recurring_care"); assert.equal(args.p_actor_id,"actor");
    assert.equal(args.p_expected_updated_at,input.expected_updated_at);
    return {data:{status:"active"},error:null};
  }); assert.equal(result.status,200);
});
test("recurring command maps conflict, permission and upstream errors safely", async () => {
  for(const [code,status] of [["42501",403],["40001",409],["23514",409],["P0002",404],["unknown",503]] as const) {
    const result=await transitionRecurringCare(input,"plan","actor",async()=>({data:null,error:{code}}));
    assert.equal(result.status,status);
  }
});
