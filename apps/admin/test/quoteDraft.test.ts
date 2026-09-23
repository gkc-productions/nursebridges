import { test } from "node:test";
import assert from "node:assert/strict";
import { draftQuote, validQuoteDraft } from "../lib/quoteDraftCommand";
import { prepareQuoteReceipt, readQuoteReceipt, retireQuoteReceipt } from "../lib/quoteDraftRetry";

const input = { job_id: "00000000-0000-4000-8000-000000000001", request_key: "00000000-0000-4000-8000-000000000002", expected_version: 0, expected_nurse_id: null, patient_total_cents: 20000, included_minutes: 180, guaranteed_cents: 12000, overtime_increment_cents: 1000 };
const never = async () => { throw Error("must not call RPC"); };
test("commercial writes stay gated before any draft mutation", async () => {
  assert.equal((await draftQuote(input,"actor",false,never)).status,423);
});
test("quote validation rejects coerced, fractional, overflowing and incomplete values", async () => {
  for (const body of [null, {}, {...input,expected_nurse_id:undefined}, {...input,patient_total_cents:"20000"}, {...input,patient_total_cents:null}, {...input,patient_total_cents:2147483648}, {...input,included_minutes:1441}, {...input,guaranteed_cents:20001}, {...input,guaranteed_cents:-1}, {...input,overtime_increment_cents:1.2}, {...input,expected_version:-1}, {...input,request_key:"bad"}]) {
    assert.equal((await draftQuote(body,"actor",true,never)).status,400);
  }
  assert.equal(validQuoteDraft(input),true);
});
test("quote command forwards exact rendered assignment/version and verified actor", async () => {
  const response=await draftQuote({...input,p_actor_id:"forged"},"verified",true,async(name,args)=>{
    assert.equal(name,"draft_care_quote"); assert.equal(args.p_actor_id,"verified");
    assert.equal(args.p_expected_version,0); assert.equal(args.p_expected_nurse_id,null);
    return { data:{version:1},error:null };
  }); assert.equal(response.status,201);
});
test("quote command sanitizes conflict, auth and upstream failures", async () => {
  for (const [code,status] of [["40001",409],["23505",409],["23514",409],["42501",403],["P0002",404],["XX000",503]] as const) {
    const result=await draftQuote(input,"actor",true,async()=>({data:null,error:{code,message:"private database detail"}}));
    assert.equal(result.status,status); assert.doesNotMatch(JSON.stringify(result),/private database detail/);
  }
});
test("quote retries retain original versions, keys and payload after refresh", () => {
  const receipt=prepareQuoteReceipt(input,null);
  const restored=readQuoteReceipt(JSON.stringify(receipt));
  assert.deepEqual(prepareQuoteReceipt({...input,expected_version:1},restored),receipt);
  assert.throws(()=>prepareQuoteReceipt({...input,guaranteed_cents:15000},restored),/awaiting confirmation/);
  const next=prepareQuoteReceipt({...input,guaranteed_cents:15000},{...receipt,confirmed:true});
  assert.equal(next.command.guaranteed_cents,15000); assert.equal(next.confirmed,false);
  assert.throws(()=>readQuoteReceipt('{}'),/could not be read/);
  assert.throws(()=>readQuoteReceipt('malformed private data'),/^Error: The saved draft attempt could not be read\./);
});
test("explicit revision retires only the receipt and requires a non-stale ledger",()=>{
  const receipt=prepareQuoteReceipt({...input,expected_version:2},null);
  assert.throws(()=>retireQuoteReceipt(receipt,1),/Refresh/);
  const retired=retireQuoteReceipt(receipt,2);
  assert.equal(retired.confirmed,false); assert.equal(retired.retired,true);
  const next=prepareQuoteReceipt({...input,expected_version:2,request_key:"00000000-0000-4000-8000-000000000003"},retired);
  assert.notEqual(next.command.request_key,retired.command.request_key); assert.equal(next.command.expected_version,2);
});
