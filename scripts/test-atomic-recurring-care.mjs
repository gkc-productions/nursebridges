import { PGlite } from '../.local-validation/node_modules/@electric-sql/pglite/dist/index.js';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('atomic recurring-care creation and transitions (synthetic PostgreSQL fixture)', async (t) => {
  const db = new PGlite();
  const patient='00000000-0000-4000-8000-000000000001';
  const admin='00000000-0000-4000-8000-000000000002';
  let plan;
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema auth; create schema app_private;
      create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.actor',true),'')::uuid $$;
      create table profiles(id uuid primary key,role text);
      insert into profiles values('${patient}','patient'),('${admin}','admin');
      create table admin_team_members(admin_user_id uuid,active boolean,operations_role text);
      create table operations_cases(id uuid primary key default gen_random_uuid(),case_type text,subject_type text,subject_id uuid,title text,description text,priority text,reported_by_user_id uuid,owner_user_id uuid,due_at timestamptz,status text default 'open',resolution_summary text,handoff_note text,version integer default 1,resolved_at timestamptz,created_at timestamptz default now(),updated_at timestamptz default now(),last_activity_at timestamptz default now());
      create table recurring_care_plans(id uuid primary key default gen_random_uuid(),patient_user_id uuid,status text default 'pending_review',updated_at timestamptz default now());
      create table admin_audit_logs(actor_id uuid,action text,entity_type text,entity_id uuid,metadata jsonb);
      create function fail_audit_fixture() returns trigger language plpgsql as $$ begin
        if current_setting('test.fail_audit',true)='yes' then raise exception using errcode='P0001',message='synthetic audit failure'; end if; return new; end $$;
      create trigger test_audit_failure before insert on admin_audit_logs for each row execute function fail_audit_fixture();`);
    await db.exec(await readFile(new URL('../supabase/migrations/20260923162342_atomic_recurring_care_commands.sql',import.meta.url),'utf8'));
    await db.query("select set_config('test.actor',$1,false)",[patient]);
    const create = () => db.query('insert into recurring_care_plans(patient_user_id) values($1) returning *',[patient]);
    const transition = (status, expected=plan.updated_at, actor=admin) => db.query('select * from transition_recurring_care($1,$2,$3,$4)',[plan.id,actor,expected,status]);
    const fails = (fn,code) => assert.rejects(fn,e=>e.code===code);
    const count = async (table) => (await db.query(`select count(*)::int as n from ${table}`)).rows[0].n;
    await t.test('audit failure rolls back plan creation and its case', async () => {
      await db.exec("select set_config('test.fail_audit','yes',false)");
      await fails(create,'P0001');
      assert.equal(await count('recurring_care_plans'),0); assert.equal(await count('operations_cases'),0);
      await db.exec("select set_config('test.fail_audit','no',false)");
    });
    await t.test('case failure rolls back creation and caller cannot forge the patient', async () => {
      await db.exec("create function fail_case_fixture() returns trigger language plpgsql as $$ begin raise exception using errcode='P0001',message='synthetic case failure'; end $$; create trigger fail_case before insert on operations_cases for each row execute function fail_case_fixture()");
      await fails(create,'P0001');
      assert.equal(await count('recurring_care_plans'),0); assert.equal(await count('admin_audit_logs'),0);
      await db.exec('drop trigger fail_case on operations_cases');
      await db.query("select set_config('test.actor',$1,false)",[admin]);
      await fails(create,'42501');
      await db.query("select set_config('test.actor',$1,false)",[patient]);
    });
    await t.test('creation saves linked case and privacy-minimized audit together', async () => {
      plan=(await create()).rows[0];
      const row=(await db.query('select * from operations_cases where id=$1',[plan.operations_case_id])).rows[0];
      assert.equal(row.subject_id,plan.id); assert.equal(row.status,'open');
      assert.equal(await count('admin_audit_logs'),1);
      const meta=(await db.query('select metadata from admin_audit_logs')).rows[0].metadata;
      assert.deepEqual(Object.keys(meta).sort(),['operations_case_id','status']);
    });
    await t.test('wrong actors, unauthorized team and stale versions cannot transition', async () => {
      await fails(()=>transition('active',plan.updated_at,patient),'42501');
      await fails(()=>transition('active',null),'40001');
      await fails(()=>transition('active','2000-01-01T00:00:00Z'),'40001');
      await db.query("insert into admin_team_members values($1,true,'finance')",[admin]);
      await fails(()=>transition('active'),'42501');
      await db.exec("update admin_team_members set operations_role='operator'");
    });
    await t.test('audit failure rolls back plan status, case status and case version', async () => {
      await db.exec("select set_config('test.fail_audit','yes',false)");
      await fails(()=>transition('active'),'P0001');
      assert.equal((await db.query('select status from recurring_care_plans')).rows[0].status,'pending_review');
      const row=(await db.query('select status,version from operations_cases')).rows[0];
      assert.deepEqual(row,{status:'open',version:1}); assert.equal(await count('admin_audit_logs'),1);
      await db.exec("select set_config('test.fail_audit','no',false)");
    });
    await t.test('approval closes review atomically and duplicate stale action is rejected', async () => {
      const old=plan.updated_at;
      plan=(await transition('active')).rows[0];
      assert.equal(plan.status,'active');
      const row=(await db.query('select status,version from operations_cases')).rows[0];
      assert.deepEqual(row,{status:'resolved',version:2});
      await fails(()=>transition('active',old),'40001');
      assert.equal(await count('admin_audit_logs'),2);
    });
    await t.test('pause opens new review work without erasing prior resolved history', async () => {
      const oldCase=plan.operations_case_id;
      plan=(await transition('paused')).rows[0];
      assert.notEqual(plan.operations_case_id,oldCase);
      assert.equal((await db.query('select status from operations_cases where id=$1',[oldCase])).rows[0].status,'resolved');
      assert.equal((await db.query('select status from operations_cases where id=$1',[plan.operations_case_id])).rows[0].status,'waiting');
      plan=(await transition('cancelled')).rows[0];
      await fails(()=>transition('active'),'23514');
    });
    await t.test('clients cannot execute operator command', async () => {
      const row=(await db.query("select has_function_privilege('authenticated','public.transition_recurring_care(uuid,uuid,timestamptz,text)','execute') as allowed")).rows[0];
      assert.equal(row.allowed,false);
    });
    await t.test('legacy plans without a linked case are repaired only within a successful transition', async () => {
      await db.exec('alter table recurring_care_plans disable trigger recurring_review_create');
      const legacy=(await create()).rows[0];
      await db.exec('alter table recurring_care_plans enable trigger recurring_review_create');
      plan=legacy;
      const caseCount=await count('operations_cases');
      await db.exec("select set_config('test.fail_audit','yes',false)");
      await fails(()=>transition('active'),'P0001');
      assert.equal(await count('operations_cases'),caseCount);
      await db.exec("select set_config('test.fail_audit','no',false)");
      plan=(await transition('active')).rows[0];
      assert.ok(plan.operations_case_id); assert.equal(await count('operations_cases'),caseCount+1);
    });
    await db.exec(`alter table recurring_care_plans add column source_job_id uuid, add column preferred_nurse_user_id uuid,
      add column cadence text, add column starts_on date, add column ends_on date, add column local_time time,
      add column timezone text, add column occurrences_limit integer;
      alter table recurring_care_plans enable row level security;
      create function app_private.is_admin() returns boolean language sql as $$ select exists(select 1 from public.profiles where id=auth.uid() and role='admin') $$;
      create table jobs(id uuid primary key,patient_user_id uuid,status text,assigned_nurse_user_id uuid);
      create table preferred_nurses(patient_user_id uuid,nurse_user_id uuid,status text);
      grant usage on schema auth,app_private to authenticated;
      grant select on profiles,jobs,preferred_nurses to authenticated;
      grant select,insert on recurring_care_plans to authenticated;`);
    await db.exec(await readFile(new URL('../supabase/migrations/20260923161027_restrict_recurring_care_client_transitions.sql',import.meta.url),'utf8'));
    await db.exec(await readFile(new URL('../supabase/migrations/20260923170250_recurring_request_retry_keys.sql',import.meta.url),'utf8'));
    const payload={cadence:'weekly',starts_on:'2026-10-01',local_time:'10:00',timezone:'America/New_York'};
    const request=(key,body=payload) => db.query('select * from request_recurring_care($1,$2::jsonb)',[key,JSON.stringify(body)]);
    await t.test('patient retry returns original plan with no extra case or audit; changed payload conflicts', async () => {
      const cases=await count('operations_cases'),audits=await count('admin_audit_logs');
      await db.exec('set role authenticated');
      const first=(await request('retry-test-original')).rows[0];
      const second=(await request('retry-test-original')).rows[0];
      assert.equal(first.id,second.id);
      const equivalent=(await request('retry-test-original',{...payload,local_time:'10:00:00'})).rows[0];
      assert.equal(first.id,equivalent.id);
      await fails(()=>request('retry-test-original',{...payload,cadence:'monthly'}),'23505');
      await db.exec('reset role');
      assert.equal(await count('operations_cases'),cases+1); assert.equal(await count('admin_audit_logs'),audits+1);
    });
    await t.test('failed keyed write can retry; other actors cannot replay patient plan', async () => {
      await db.exec("set role authenticated; select set_config('test.fail_audit','yes',false)");
      await fails(()=>request('retry-test-rollback'),'P0001');
      await db.exec("select set_config('test.fail_audit','no',false)");
      const first=(await request('retry-test-rollback')).rows[0];
      assert.ok(first.id);
      await db.query("select set_config('test.actor',$1,false)",[admin]);
      await fails(()=>request('retry-test-rollback'),'42501');
      await db.query("select set_config('test.actor',$1,false)",[patient]);
      await fails(()=>request('short'),'23514');
      await db.exec('reset role');
      const access=(await db.query("select has_function_privilege('anon','public.request_recurring_care(text,jsonb)','execute') as allowed")).rows[0];
      assert.equal(access.allowed,false);
    });
    await t.test('keyed requests retain source ownership and preferred-nurse RLS', async () => {
      const job='00000000-0000-4000-8000-000000000010';
      const nurse='00000000-0000-4000-8000-000000000011';
      await db.query("insert into jobs values($1,$2,'open',null)",[job,admin]);
      const cases=await count('operations_cases'), audits=await count('admin_audit_logs');
      await db.exec('set role authenticated');
      await fails(()=>request('retry-foreign-source',{...payload,source_job_id:job}),'42501');
      await fails(()=>request('retry-foreign-nurse',{...payload,preferred_nurse_user_id:nurse}),'42501');
      await fails(()=>request('retry-forged-fields',{...payload,status:'active'}),'23514');
      await db.exec('reset role');
      assert.equal(await count('operations_cases'),cases); assert.equal(await count('admin_audit_logs'),audits);
      await db.query("update jobs set patient_user_id=$1,status='completed',assigned_nurse_user_id=$2 where id=$3",[patient,nurse,job]);
      await db.exec('set role authenticated');
      const first=(await request('retry-owned-source',{...payload,source_job_id:job,preferred_nurse_user_id:nurse})).rows[0];
      await db.exec('reset role');
      await db.query("update jobs set assigned_nurse_user_id=null where id=$1",[job]);
      await db.exec('set role authenticated');
      assert.equal((await request('retry-owned-source',{...payload,source_job_id:job,preferred_nurse_user_id:nurse})).rows[0].id,first.id);
      await db.exec('reset role');
    });
  } finally { await db.close(); }
});
