// Isolated executable PostgreSQL checks, NOT a full migration replay or concurrent DB test.
// Setup: npm install --prefix .local-validation --no-save --package-lock=false @electric-sql/pglite@0.5.8
// Run: node --test scripts/test-visit-write-migration.mjs
import { PGlite } from '../.local-validation/node_modules/@electric-sql/pglite/dist/index.js';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const nurse = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
const patient = '00000000-0000-4000-8000-000000000003';
const admin = '00000000-0000-4000-8000-000000000004';
const job = '00000000-0000-4000-8000-000000000005';
const caseId = '00000000-0000-4000-8000-000000000006';
const fixture = `
create role anon; create role authenticated; create role service_role;
create schema auth; create schema app_private;
create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.actor',true),'')::uuid $$;
create table public.profiles(id uuid primary key, role text not null);
create table public.jobs(id uuid primary key, status text not null, patient_user_id uuid, assigned_nurse_user_id uuid);
create table public.visit_events(id uuid default gen_random_uuid() primary key, job_id uuid references jobs(id), nurse_user_id uuid, event_type text, occurred_at timestamptz, patient_visible boolean);
create unique index steps_unique on visit_events(job_id,event_type) where event_type <> 'escalation_requested';
create table public.visit_reports(id uuid default gen_random_uuid() primary key, job_id uuid unique references jobs(id), nurse_user_id uuid, status text, visit_summary text, provider_instructions text, follow_up_tasks text, transportation_outcome text, submitted_at timestamptz);
create table public.job_messages(id uuid default gen_random_uuid(),job_id uuid references jobs(id),sender_user_id uuid,body text);
create table public.operations_cases(id uuid primary key, case_type text,subject_type text,subject_id uuid,title text,status text,owner_user_id uuid,handoff_note text,resolution_summary text,version integer,last_activity_at timestamptz,resolved_at timestamptz,updated_at timestamptz);
create table public.admin_team_members(admin_user_id uuid,active boolean,operations_role text);
create table public.admin_audit_logs(actor_id uuid,action text,entity_type text,entity_id uuid,metadata jsonb);
insert into profiles values('${nurse}','nurse'),('${other}','nurse'),('${patient}','patient'),('${admin}','admin');
insert into jobs values('${job}','assigned','${patient}','${nurse}');
insert into operations_cases(id,case_type,subject_type,subject_id,status,version) values('${caseId}','support','job','${job}','open',1);
`;

test('visit guards and exception resolution execute against isolated PostgreSQL', async (t) => {
  const db = new PGlite();
  try {
    await db.exec(fixture);
    await db.exec(await readFile(new URL('../supabase/migrations/20260923153456_guard_visit_writes_and_exception_resolution.sql', import.meta.url), 'utf8'));
    const actor = (id) => db.query("select set_config('test.actor',$1,false)", [id]);
    const event = (step) => db.query('insert into visit_events(job_id,nurse_user_id,event_type) values($1,$2,$3)', [job,nurse,step]);
    const fails = async (fn, code) => assert.rejects(fn, (error) => error.code === code);
    await actor(nurse);
    await t.test('out-of-order and forged actor writes are blocked', async () => {
      await fails(() => event('patient_met'), '23514');
      await actor(other); await fails(() => event('pre_visit_confirmed'), '42501'); await actor(nurse);
    });
    await t.test('cancelled, completed, and reassigned jobs reject late writes', async () => {
      for (const status of ['cancelled','completed']) {
        await db.query('update jobs set status=$1', [status]);
        await fails(() => event('pre_visit_confirmed'), '23514');
      }
      await db.query('update jobs set status=$1,assigned_nurse_user_id=$2', ['assigned',other]);
      await fails(() => event('pre_visit_confirmed'), '42501');
      await db.query('update jobs set assigned_nurse_user_id=$1', [nurse]);
    });
    await t.test('all checkpoints use server time and duplicates are rejected', async () => {
      for (const step of ['pre_visit_confirmed','en_route','arrived','patient_met','facility_check_in','appointment_started','appointment_ended','return_started','patient_handoff']) await event(step);
      await fails(() => event('patient_handoff'), '23514');
      const { rows } = await db.query('select count(*)::int as n from visit_events where occurred_at is not null and patient_visible');
      assert.equal(rows[0].n,9);
    });
    await t.test('reports require all sections, preserve versions, and cannot be downgraded', async () => {
      await db.query("insert into visit_reports(job_id,nurse_user_id,status,visit_summary) values($1,$2,'draft','synthetic draft')", [job,nurse]);
      await fails(() => db.exec("update visit_reports set status='submitted'"), '23514');
      await db.exec("update visit_reports set status='submitted',provider_instructions='None provided',follow_up_tasks='None identified',transportation_outcome='Synthetic handoff'");
      await fails(() => db.exec("update visit_reports set status='draft'"), '23514');
      const { rows } = await db.query('select snapshot from app_private.visit_report_revisions');
      assert.equal(rows.length,1); assert.equal(rows[0].snapshot.visit_summary,'synthetic draft');
      await db.exec("update jobs set status='completed'");
      await fails(() => db.exec("update visit_reports set visit_summary='late overwrite'"), '23514');
      await db.exec("update jobs set status='assigned'");
    });
    await t.test('messages reject nonparticipants, including null assignment, and terminal visits', async () => {
      await db.exec('update jobs set assigned_nurse_user_id=null');
      await fails(() => db.query('insert into job_messages(job_id,sender_user_id,body) values($1,$2,$3)',[job,nurse,'synthetic']), '42501');
      await actor(patient);
      await db.query('insert into job_messages(job_id,sender_user_id,body) values($1,$2,$3)',[job,patient,'synthetic']);
      await db.exec("update jobs set status='cancelled'");
      await fails(() => db.query('insert into job_messages(job_id,sender_user_id,body) values($1,$2,$3)',[job,patient,'synthetic']), '23514');
    });
    const resolution = { interruption_kind:'patient_no_show',handoff_status:'not_required',handoff_note:'Patient never entered care — synthetic fixture',resolution_summary:'No-show reviewed',follow_up_plan:'Operator: contact patient tomorrow' };
    const resolve = (id, version, payload) => db.query('select * from resolve_visit_exception($1,$2,$3,$4)',[caseId,id,version,JSON.stringify(payload)]);
    await t.test('unstructured close, unauthorized actor, stale version and missing handoff fail atomically', async () => {
      await fails(() => db.exec("update operations_cases set status='resolved'"), '23514');
      await fails(() => resolve(nurse,1,resolution), '42501');
      await fails(() => resolve(admin,2,resolution), '40001');
      await fails(() => resolve(admin,1,{...resolution,handoff_status:'unconfirmed'}), '23514');
      assert.equal((await db.query('select count(*)::int as n from admin_audit_logs')).rows[0].n,0);
    });
    await t.test('clients cannot bypass the audited command or remove a claimed owner', async () => {
      await db.exec('grant select,update on operations_cases to authenticated,service_role');
      await db.query('update operations_cases set owner_user_id=$1',[admin]);
      for (const role of ['authenticated','service_role']) {
        await db.exec(`set role ${role}`);
        try {
          await fails(() => db.exec('update operations_cases set owner_user_id=null'),'42501');
          await fails(() => db.exec("update operations_cases set status='resolved'"),'42501');
        } finally { await db.exec('reset role'); }
      }
      await db.exec('update operations_cases set owner_user_id=null');
    });
    await t.test('audit failure rolls back case resolution', async () => {
      await db.exec("create function public.fail_audit_fixture() returns trigger language plpgsql as $$ begin raise exception using errcode='P0001',message='synthetic audit failure'; end $$; create trigger fail_audit before insert on admin_audit_logs for each row execute function public.fail_audit_fixture()");
      await fails(() => resolve(admin,1,resolution),'P0001');
      const state = (await db.query('select status,version from operations_cases')).rows[0];
      assert.deepEqual(state,{status:'open',version:1});
      await db.exec('drop trigger fail_audit on admin_audit_logs');
    });
    await t.test('team role and case ownership enforced; resolution does not complete care', async () => {
      await db.query("insert into admin_team_members values($1,true,'finance')",[admin]);
      await fails(() => resolve(admin,1,resolution),'42501');
      await db.exec("update admin_team_members set operations_role='operator'");
      await db.query('update operations_cases set owner_user_id=$1',[other]);
      await fails(() => resolve(admin,1,resolution),'42501');
      await db.exec('update operations_cases set owner_user_id=null');
      const { rows } = await resolve(admin,1,resolution);
      assert.equal(rows[0].status,'resolved'); assert.equal(rows[0].owner_user_id,admin);
      assert.equal((await db.query('select status from jobs')).rows[0].status,'cancelled');
      assert.equal((await db.query('select count(*)::int as n from admin_audit_logs')).rows[0].n,1);
      await fails(() => resolve(admin,1,resolution),'40001');
      const grants = await db.query("select has_function_privilege('authenticated','public.resolve_visit_exception(uuid,uuid,integer,jsonb)','execute') as client,has_table_privilege('authenticated','app_private.visit_report_revisions','select') as history");
      assert.equal(grants.rows[0].client,false); assert.equal(grants.rows[0].history,false);
    });
  } finally { await db.close(); }
});
