import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { prepareRecurringRequest, recurringReceiptStorageKey } from "../src/recurringRetry";

test("recurring request receipts preserve keys and block changed ambiguous requests", async () => {
  let saved: string | null = null;
  const read = async () => saved;
  const write = async (value: string) => { saved = value; };
  const first = await prepareRecurringRequest('weekly', '{"source_job_id":"fixture","starts_on":"2026-10-01"}', read, write);
  const retry = await prepareRecurringRequest('weekly', '{"source_job_id":"fixture","starts_on":"2026-10-02"}', read, write);
  assert.equal(retry.key, first.key);
  assert.equal(retry.payload, first.payload);
  await assert.rejects(() => prepareRecurringRequest('monthly', first.payload, read, write), /Retry its original/);
  saved = JSON.stringify({ ...JSON.parse(saved!), confirmed: true });
  assert.notEqual((await prepareRecurringRequest('monthly', first.payload, read, write)).key, first.key);
});

test("recurring receipt storage failure stops submission key creation", async () => {
  await assert.rejects(() => prepareRecurringRequest('weekly', '{}', async () => null, async () => { throw new Error('storage unavailable'); }), /storage unavailable/);
});
test("recurring receipts reject corrupt storage and isolate API, user and job scopes", async () => {
  for (const value of ['bad json', '{}', '{"version":2}']) {
    await assert.rejects(() => prepareRecurringRequest('weekly', '{}', async () => value, async () => { throw Error('must not overwrite'); }), /could not be read/);
  }
  const scope = recurringReceiptStorageKey('https://api.test/a:b','a','job');
  assert.notEqual(scope, recurringReceiptStorageKey('https://api.test/a_b','a','job'));
  assert.notEqual(scope, recurringReceiptStorageKey('https://api.test/a:b','b','job'));
  assert.notEqual(scope, recurringReceiptStorageKey('https://api.test/a:b','a','other'));
  assert.match(scope, /^[a-zA-Z0-9._-]+$/);
});
import { fileURLToPath } from "node:url";
import {
  canUseMobileProduct,
  canUsePatientProduct,
  nurseProduct,
  nurseProductAccessMessage,
  patientProductAccessMessage,
  patientProduct
} from "../src/product";

test("patient product accepts only patient profiles", () => {
  assert.equal(canUsePatientProduct("patient"), true);
  assert.equal(canUsePatientProduct("nurse"), false);
  assert.equal(canUsePatientProduct("admin"), false);
  assert.equal(canUsePatientProduct(null), false);
});

test("patient product keeps the companion nurse app distinct", () => {
  assert.equal(patientProduct.name, "NurseBridges");
  assert.equal(patientProduct.companionName, "NurseBridges Care");
  assert.match(patientProductAccessMessage("nurse"), /NurseBridges Care/);
  assert.match(patientProductAccessMessage("admin"), /web console/);
});

test("nurse product has a separate identity and role boundary", () => {
  assert.equal(nurseProduct.name, "NurseBridges Care");
  assert.equal(canUseMobileProduct("nurse", "nurse"), true);
  assert.equal(canUseMobileProduct("nurse", "patient"), false);
  assert.equal(canUseMobileProduct("patient", "patient"), true);
  assert.match(nurseProductAccessMessage("patient"), /separate app for requesting care/);
});

test("patient app entry cannot be switched into the nurse product shell", () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const appSource = fs.readFileSync(path.join(testDir, "../App.tsx"), "utf8");

  assert.doesNotMatch(appSource, /isNurseProduct/);
  assert.doesNotMatch(appSource, /\.\.\/nurse\/assets/);
  assert.doesNotMatch(appSource, /function App\(\{ product/);
});
