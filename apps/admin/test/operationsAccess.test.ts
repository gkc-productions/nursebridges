import assert from "node:assert/strict";
import { test } from "node:test";
import { hasOperationsAccess, canTransitionRecurringPlan } from "../lib/operationsAccess";
test("finance/continuity lookup failures never grant bootstrap access", () => {
  const member = {data:{active:true,operations_role:"supervisor"}};
  assert.equal(hasOperationsAccess({count:null},member,["supervisor"]),false);
  assert.equal(hasOperationsAccess({count:0,error:{}},member,["supervisor"]),false);
  assert.equal(hasOperationsAccess({count:0},{...member,error:{}},["supervisor"]),false);
  assert.equal(hasOperationsAccess({count:0},{data:null},["supervisor"]),true);
});
test("an inactive roster is configured, not an empty bootstrap roster", () => {
  assert.equal(hasOperationsAccess({count:1},{data:{active:false,operations_role:"finance"}},["finance","supervisor"]),false);
  assert.equal(hasOperationsAccess({count:1},{data:{active:true,operations_role:"support"}},["finance","supervisor"]),false);
  assert.equal(hasOperationsAccess({count:1},{data:{active:true,operations_role:"finance"}},["finance","supervisor"]),true);
});
test("recurring review follows explicit transitions and cannot reopen terminal plans", () => {
  for (const [from,to] of [["pending_review","active"],["active","paused"],["paused","active"],["active","cancelled"]]) assert.equal(canTransitionRecurringPlan(from,to),true);
  for (const [from,to] of [["draft","active"],["completed","active"],["cancelled","active"],["unknown","active"],["active","active"]]) assert.equal(canTransitionRecurringPlan(from,to),false);
});
