// Synthetic isolated PostgreSQL execution, no credentials or live data.
// Uses the real quote/earnings table definitions and the draft-command migration.
import { PGlite } from '../.local-validation/node_modules/@electric-sql/pglite/dist/index.js';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const admin='00000000-0000-4000-8000-000000000001';
const patient='00000000-0000-4000-8000-000000000002';
const nurse='00000000-0000-4000-8000-000000000003';
const otherNurse='00000000-0000-4000-8000-000000000004';
const job='00000000-0000-4000-8000-000000000005';
const unassigned='00000000-0000-4000-8000-000000000006';
const key=(n)=>`10000000-0000-4000-8000-${String(n).padStart(12,'0')}`;

test('quote drafts, estimated earnings and audit are one guarded transaction', async t => {
  const db=new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create table profiles(id uuid primary key,role text);
      create table jobs(id uuid primary key,patient_user_id uuid,status text,assigned_nurse_user_id uuid);
      create table admin_team_members(admin_user_id uuid,active boolean,operations_role text);
      create table admin_audit_logs(actor_id uuid,action text,entity_type text,entity_id uuid,metadata jsonb);
      insert into profiles values('${admin}','admin'),('${patient}','patient'),('${nurse}','nurse'),('${otherNurse}','nurse');
      insert into jobs values('${job}','${patient}','assigned','${nurse}'),('${unassigned}','${patient}','open',null);
      create function fail_audit_fixture() returns trigger language plpgsql as $$ begin
        if current_setting('test.fail_audit',true)='yes' then raise exception using errcode='P0001',message='synthetic audit failure'; end if; return new; end $$;
      create trigger fail_audit before insert on admin_audit_logs for each row execute function fail_audit_fixture();`);
    const foundation=await readFile(new URL('../supabase/migrations/20260814070000_milestones3_5_operations_foundation.sql',import.meta.url),'utf8');
    await db.exec(foundation.slice(foundation.indexOf('create table if not exists public.care_quotes ('),foundation.indexOf('create table if not exists public.marketplace_quality_signals (')));
    await db.exec(`alter table care_quotes enable row level security; alter table nurse_earning_records enable row level security;
      grant select on care_quotes to authenticated;
      grant select,insert,update on all tables in schema public to service_role;`);
    await db.exec(await readFile(new URL('../supabase/migrations/20260923210020_atomic_quote_draft_commands.sql',import.meta.url),'utf8'));
    const count=async(table)=>(await db.query(`select count(*)::int as n from ${table}`)).rows[0].n;
    const fails=(fn,code)=>assert.rejects(fn,e=>e.code===code);
    const draft=async({request=key(1),version=0,actor=admin,jobId=job,expectedNurse=nurse,total=20000,guarantee=12000,minutes=180,overtime=1000}={}) => {
      await db.exec('set role service_role');
      try { return (await db.query('select * from draft_care_quote($1,$2,$3,$4,$5,$6,$7,$8,$9)',[actor,jobId,request,version,expectedNurse,total,minutes,guarantee,overtime])).rows[0]; }
      finally { await db.exec('reset role'); }
    };
    let first;
    await t.test('audit failure rolls back quote, earnings and retry key; same key can recover',async()=>{
      await db.exec("select set_config('test.fail_audit','yes',false)");
      await fails(()=>draft(),'P0001');
      assert.equal(await count('care_quotes'),0); assert.equal(await count('nurse_earning_records'),0);
      await db.exec("select set_config('test.fail_audit','no',false)");
      first=await draft(); assert.equal(first.version,1); assert.equal(first.guaranteed_cents,12000);
      assert.equal(await count('admin_audit_logs'),1);
    });
    await t.test('lost-response retry returns original without duplicate records; changed payload conflicts',async()=>{
      assert.equal((await draft()).id,first.id);
      await fails(()=>draft({total:21000}),'23505');
      assert.equal(await count('care_quotes'),1); assert.equal(await count('nurse_earning_records'),1); assert.equal(await count('admin_audit_logs'),1);
    });
    await t.test('stale version, assignment changes and terminal jobs block new drafts',async()=>{
      await fails(()=>draft({request:key(2)}),'40001');
      await fails(()=>draft({request:key(2),version:1,expectedNurse:otherNurse}),'40001');
      await db.exec("update jobs set status='completed' where id='"+job+"'");
      await fails(()=>draft({request:key(2),version:1}),'40001');
      assert.equal((await draft()).id,first.id); // Replay remains safe after job status changed.
      await db.exec("update jobs set status='assigned' where id='"+job+"'");
    });
    await t.test('unauthorized actors and configured team memberships cannot draft',async()=>{
      await fails(()=>draft({request:key(2),version:1,actor:patient}),'42501');
      await db.query("insert into admin_team_members values($1,false,'finance')",[admin]);
      await fails(()=>draft({request:key(2),version:1}),'42501');
      await db.exec("update admin_team_members set active=true,operations_role='operator'");
      await fails(()=>draft({request:key(2),version:1}),'42501');
      await db.exec("update admin_team_members set operations_role='finance'");
    });
    await t.test('new drafts cannot downgrade settled, adjusted or reassigned earnings',async()=>{
      for (const status of ['approved','available','paid','void']) {
        await db.query('update nurse_earning_records set status=$1',[status]);
        await fails(()=>draft({request:key(2),version:1}),'23514');
        assert.equal((await db.query('select status from nurse_earning_records')).rows[0].status,status);
      }
      await db.exec("update nurse_earning_records set status='estimated',adjustment_cents=100");
      await fails(()=>draft({request:key(2),version:1}),'23514');
      await db.exec("update nurse_earning_records set adjustment_cents=0,paid_at=now()");
      await fails(()=>draft({request:key(2),version:1}),'23514');
      await db.exec('update nurse_earning_records set paid_at=null,available_at=now()');
      await fails(()=>draft({request:key(2),version:1}),'23514');
      await db.query('update nurse_earning_records set available_at=null,nurse_user_id=$1',[otherNurse]);
      await fails(()=>draft({request:key(2),version:1}),'23514');
      await db.query('update nurse_earning_records set nurse_user_id=$1',[nurse]);
      assert.equal(await count('care_quotes'),1);
    });
    await t.test('outstanding offered or authorized quotes require explicit review',async()=>{
      for (const status of ['offered','authorized']) {
        await db.query('update care_quotes set status=$1',[status]);
        await fails(()=>draft({request:key(2),version:1}),'23514');
      }
      await db.exec("update care_quotes set status='draft'");
    });
    await t.test('earning write failure rolls back new version and audit',async()=>{
      await db.exec("create function fail_earning_fixture() returns trigger language plpgsql as $$ begin raise exception using errcode='P0001',message='synthetic earning failure'; end $$; create trigger fail_earning before update on nurse_earning_records for each row execute function fail_earning_fixture()");
      await fails(()=>draft({request:key(2),version:1,total:25000}),'P0001');
      assert.equal(await count('care_quotes'),1); assert.equal(await count('admin_audit_logs'),1);
      await db.exec('drop trigger fail_earning on nurse_earning_records');
      const second=await draft({request:key(2),version:1,total:25000,guarantee:15000});
      assert.equal(second.version,2);
      const earning=(await db.query('select * from nurse_earning_records')).rows[0];
      assert.equal(earning.status,'estimated'); assert.equal(earning.guaranteed_cents,15000); assert.equal(earning.quote_id,second.id);
    });
    await t.test('unassigned request retains quote guarantee without inventing earnings',async()=>{
      const quote=await draft({request:key(3),jobId:unassigned,expectedNurse:null});
      assert.equal(quote.guaranteed_cents,12000); assert.equal(await count('nurse_earning_records'),1);
    });
    await t.test('conflict-update guard rejects earnings that change after the earlier check',async()=>{
      // Deterministically inject a late change; this is not multi-session concurrency proof.
      await db.exec(`create function late_earning_fixture() returns trigger language plpgsql as $$ begin
        update public.nurse_earning_records set status='approved' where job_id=new.job_id;
        return new; end $$;
        create trigger late_earning after insert on care_quotes for each row execute function late_earning_fixture()`);
      const before=await count('care_quotes');
      await fails(()=>draft({request:key(4),version:2}),'40001');
      assert.equal(await count('care_quotes'),before);
      assert.equal((await db.query('select status from nurse_earning_records')).rows[0].status,'estimated');
      await db.exec('drop trigger late_earning on care_quotes');
    });
    await t.test('database rejects invalid money, duration and missing retry state',async()=>{
      for (const invalid of [{guarantee:20001},{guarantee:-1},{total:null},{request:null},{version:null},{minutes:1441},{overtime:-1}]) {
        await fails(()=>draft({request:key(4),version:2,...invalid}),'23514');
      }
    });
    await t.test('public clients cannot draft or read internal economics/retry metadata',async()=>{
      await db.exec('set role authenticated');
      await fails(()=>db.query('select * from draft_care_quote($1,$2,$3,2,$4,20000,180,12000,0)',[admin,job,key(5),nurse]),'42501');
      await fails(()=>db.exec('select guaranteed_cents,request_payload from care_quotes'),'42501');
      await db.exec('select id,version,patient_total_cents from care_quotes');
      await db.exec('set role anon');
      await fails(()=>db.exec('select id from care_quotes'),'42501');
      await db.exec('reset role');
    });
  } finally { await db.close(); }
});
