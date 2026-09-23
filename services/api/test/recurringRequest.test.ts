import { test } from "node:test";
import assert from "node:assert/strict";
import { recurringCarePlanSchema } from "../src/validators.js";
const input={cadence:"weekly",starts_on:"2026-10-01",local_time:"10:00",request_key:"recurring-example-retry-key"};
test("recurring payload validates retry key while retaining legacy compatibility",()=>{
  assert.equal(recurringCarePlanSchema.parse(input).request_key,input.request_key);
  assert.equal(recurringCarePlanSchema.parse({...input,request_key:undefined}).request_key,undefined);
  assert.equal(recurringCarePlanSchema.safeParse({...input,request_key:"short"}).success,false);
  assert.equal(recurringCarePlanSchema.safeParse({...input,request_key:"x".repeat(129)}).success,false);
});
test("recurring payload never passes forged ownership or approval fields",()=>{
  const parsed=recurringCarePlanSchema.parse({...input,patient_user_id:"forged",status:"active",request_payload:{secret:"untrusted"}});
  assert.equal('patient_user_id' in parsed,false); assert.equal('status' in parsed,false); assert.equal('request_payload' in parsed,false);
});
