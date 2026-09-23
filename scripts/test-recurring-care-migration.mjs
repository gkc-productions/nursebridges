// Synthetic isolated PostgreSQL policy checks; no live database connection.
import { PGlite } from '../.local-validation/node_modules/@electric-sql/pglite/dist/index.js';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { test } from 'node:test';

test('recurring care clients may request review but cannot approve, edit or delete plans', async () => {
  const db = new PGlite();
  const patient='00000000-0000-4000-8000-000000000001';
  const other='00000000-0000-4000-8000-000000000002';
  const nurse='00000000-0000-4000-8000-000000000003';
  const job='00000000-0000-4000-8000-000000000004';
  try {
    await db.exec(`create role authenticated; create schema auth; create schema app_private;
      create function auth.uid() returns uuid language sql as $$ select current_setting('test.actor')::uuid $$;
      create function app_private.is_admin() returns boolean language sql as $$ select false $$;
      create table profiles(id uuid primary key, role text);
      create table jobs(id uuid primary key,patient_user_id uuid,status text,assigned_nurse_user_id uuid);
      create table preferred_nurses(patient_user_id uuid,nurse_user_id uuid,status text);
      create table recurring_care_plans(id uuid default gen_random_uuid(),patient_user_id uuid,source_job_id uuid,preferred_nurse_user_id uuid,status text);
      alter table recurring_care_plans enable row level security;
      create policy recurring_care_patient_all on recurring_care_plans for all to authenticated using(true) with check(true);
      grant usage on schema auth,app_private to authenticated;
      grant select on profiles,jobs,preferred_nurses to authenticated;
      grant select,insert,update,delete on recurring_care_plans to authenticated;
      insert into profiles values('${patient}','patient'),('${other}','patient'),('${nurse}','nurse');
      insert into jobs values('${job}','${patient}','completed','${nurse}');
      insert into recurring_care_plans(patient_user_id,status) values('${other}','pending_review');`);
    await db.exec(await readFile(new URL('../supabase/migrations/20260923161027_restrict_recurring_care_client_transitions.sql',import.meta.url),'utf8'));
    await db.query("select set_config('test.actor',$1,false)",[patient]);
    await db.exec('set role authenticated');
    const insert=(owner,status,source=null,preferred=null) => db.query('insert into recurring_care_plans(patient_user_id,status,source_job_id,preferred_nurse_user_id) values($1,$2,$3,$4)',[owner,status,source,preferred]);
    const denied=(fn) => assert.rejects(fn,(e)=>e.code==='42501');
    await insert(patient,'pending_review',job,nurse);
    assert.equal((await db.query('select * from recurring_care_plans')).rows.length,1);
    await denied(()=>insert(patient,'active'));
    await denied(()=>insert(other,'pending_review'));
    await denied(()=>insert(patient,'pending_review',null,nurse));
    await denied(()=>db.exec("update recurring_care_plans set status='active'"));
    await denied(()=>db.exec('delete from recurring_care_plans'));
    await db.query("select set_config('test.actor',$1,false)",[other]);
    await denied(()=>insert(other,'pending_review',job));
    await db.query("select set_config('test.actor',$1,false)",[nurse]);
    await denied(()=>insert(nurse,'pending_review'));
  } finally { await db.close(); }
});
