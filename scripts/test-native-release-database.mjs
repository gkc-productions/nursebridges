// Real multi-session PostgreSQL + PostgREST, isolated under .local-validation.
// Never accepts a database URL or loads environment files. Synthetic data only.
import assert from 'node:assert/strict';
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { access, mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';

const root = fileURLToPath(new URL('../', import.meta.url));
const runtime = join(root, '.local-validation/native-runtime');
const exec = promisify(execFile);
const { default: pg } = await import(pathToFileURL(join(runtime, 'node_modules/pg/lib/index.js')));
const { initdb, postgres } = await import(pathToFileURL(join(runtime, 'node_modules/@embedded-postgres/darwin-arm64/dist/index.js')));
const restBinary = join(runtime, 'postgrest');
await access(restBinary);
await mkdir(join(root, '.local-validation'), { recursive: true });
const run = await mkdtemp(join(root, '.local-validation/native-release-'));
const report = { startedAt: new Date().toISOString(), isolated: true, migrations: [], checks: [], processesStopped: false };
const children = [];
const connections = new Set();
let phase = 'initialize';

async function freePort() {
  const server = createServer();
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}
function start(binary, args, env, label) {
  const log = createWriteStream(join(run, `${label}.log`), { mode: 0o600 });
  const child = spawn(binary, args, { env, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.pipe(log, { end: false }); child.stderr.pipe(log, { end: false });
  child.closed = new Promise(resolve => {
    child.once('error', error => { child.startError = error; });
    child.once('close', () => { log.end(); resolve(); });
  });
  children.push(child);
  return child;
}
async function check(name, fn) {
  phase = name;
  await fn();
  report.checks.push({ name, passed: true });
  console.log(`PASS ${name}`);
}
const dbPort = await freePort();
const restPort = await freePort();
assert.notEqual(dbPort, restPort);
const connection = { host: '127.0.0.1', port: dbPort, user: 'validation', database: 'postgres', connectionTimeoutMillis: 1000 };
const cleanEnv = { PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C',
  DYLD_LIBRARY_PATH: join(dirname(postgres), '../lib') };
async function connect(role, actor) {
  const client = new pg.Client(connection);
  await client.connect(); connections.add(client);
  await client.query("set statement_timeout='15s'; set lock_timeout='10s'");
  if (role) {
    assert.ok(['authenticated', 'service_role', 'anon'].includes(role));
    await client.query(`set role ${role}`);
    await client.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ role, sub: actor })]);
  }
  return client;
}
async function close(client) { connections.delete(client); await client.end(); }
async function eventually(fn, child) {
  for (let i = 0; i < 80; i++) {
    if (child.startError || child.exitCode !== null) throw new Error('Isolated runtime exited; inspect its local log');
    try { return await fn(); } catch { await delay(125); }
  }
  throw new Error('Isolated runtime readiness timed out');
}
const ids = Object.fromEntries(['patient', 'otherPatient', 'nurse', 'admin', 'job', 'otherJob'].map((name, i) => [name, `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`]));
const recurringPayload = { cadence: 'weekly', starts_on: '2026-10-01', local_time: '10:00', timezone: 'America/New_York' };
const requestPlan = (client, key, payload = recurringPayload) => client.query('select * from public.request_recurring_care($1,$2)', [key, payload]);
const quoteArgs = (key, version = 0) => [ids.admin, ids.job, key, version, ids.nurse, 20000, 180, 12000, 1000];
const draft = (client, key, version = 0) => client.query('select * from public.draft_care_quote($1,$2,$3,$4,$5,$6,$7,$8,$9)', quoteArgs(key, version));
const code = expected => error => error.code === expected;

try {
  await exec(initdb, ['-D', join(run, 'data'), '-U', 'validation', '-A', 'trust', '--encoding=UTF8', '--no-locale'], { env: cleanEnv });
  const database = start(postgres, ['-D', join(run, 'data'), '-p', String(dbPort), '-c', 'listen_addresses=127.0.0.1', '-c', "unix_socket_directories=", '-c', 'log_statement=none'], cleanEnv, 'postgres');
  const db = await eventually(() => connect(), database);
  report.postgres = (await db.query('show server_version')).rows[0].server_version;
  report.postgrest = (await exec(restBinary, ['--version'], { env: cleanEnv })).stdout.trim();
  await db.query(await readFile(join(root, 'scripts/fixtures/supabase-platform.sql'), 'utf8'));
  const migrationDir = join(root, 'supabase/migrations');
  for (const name of (await readdir(migrationDir)).filter(name => name.endsWith('.sql')).sort()) {
    phase = `migration ${name}`;
    const sql = await readFile(join(migrationDir, name), 'utf8');
    await db.query(sql);
    report.migrations.push({ name, sha256: createHash('sha256').update(sql).digest('hex') });
  }
  console.log(`PASS full migration replay (${report.migrations.length} files)`);
  // Explicit fixture identities have no passwords, email addresses, or live data.
  for (const name of ['patient', 'otherPatient', 'nurse', 'admin']) {
    await db.query('insert into auth.users(id) values($1)', [ids[name]]);
  }
  await db.query("update public.profiles set role='nurse' where id=$1", [ids.nurse]);
  await db.query("update public.profiles set role='admin' where id=$1", [ids.admin]);
  await db.query("insert into public.admin_team_members(admin_user_id,operations_role) values($1,'supervisor')", [ids.admin]);
  await db.query("insert into public.jobs(id,patient_user_id,title,status,assigned_nurse_user_id) values($1,$2,'Synthetic release check','assigned',$3),($4,$5,'Synthetic isolation check','open',null)", [ids.job, ids.patient, ids.nurse, ids.otherJob, ids.otherPatient]);
  await db.query(`create function public.validation_audit_failure() returns trigger language plpgsql as $$ begin
    if current_setting('validation.fail_audit',true)='yes' then raise exception using errcode='P0001',message='Synthetic audit failure'; end if;
    return new; end $$;
    create trigger validation_fail_audit before insert on public.admin_audit_logs for each row execute function public.validation_audit_failure()`);
  const patientA = await connect('authenticated', ids.patient), patientB = await connect('authenticated', ids.patient);
  const serviceA = await connect('service_role'), serviceB = await connect('service_role');
  const counts = async () => (await db.query(`select
    (select count(*)::int from recurring_care_plans) plans,
    (select count(*)::int from operations_cases) cases,
    (select count(*)::int from admin_audit_logs) audits,
    (select count(*)::int from care_quotes) quotes,
    (select count(*)::int from nurse_earning_records) earnings`)).rows[0];
  // Hold the first transaction open until PostgreSQL confirms the contender
  // is waiting for a lock. This proves overlap instead of depending on timing.
  async function contend(writer, contender, first, second) {
    assert.notEqual(writer.processID, contender.processID);
    await writer.query('begin');
    let pending;
    try {
      const value = await first();
      pending = second().then(value => ({ status: 'fulfilled', value }), reason => ({ status: 'rejected', reason }));
      let blocked = false;
      for (let i = 0; i < 100; i++) {
        const state = (await db.query('select wait_event_type from pg_stat_activity where pid=$1', [contender.processID])).rows[0];
        if (state?.wait_event_type === 'Lock') { blocked = true; break; }
        await delay(20);
      }
      assert.ok(blocked, 'Competing session must demonstrably wait on a database lock');
      await writer.query('commit');
      return [value, await pending];
    } catch (error) {
      await writer.query('rollback');
      if (pending) await pending;
      throw error;
    }
  }
  let firstPlan, firstQuote;
  await check('independent concurrent recurring retries create one plan, case and audit', async () => {
    const before = await counts();
    const [first, second] = await contend(patientA, patientB,
      () => requestPlan(patientA, 'native-concurrent-plan'), () => requestPlan(patientB, 'native-concurrent-plan'));
    assert.equal(second.status, 'fulfilled');
    firstPlan = first.rows[0]; assert.equal(firstPlan.id, second.value.rows[0].id);
    assert.deepEqual(await counts(), { ...before, plans: before.plans + 1, cases: before.cases + 1, audits: before.audits + 1 });
    await assert.rejects(() => requestPlan(patientA, 'native-concurrent-plan', { ...recurringPayload, cadence: 'monthly' }), code('23505'));
  });
  await check('audit failure rolls back recurring plan and case; retry safely recovers', async () => {
    const before = await counts();
    await patientA.query("set validation.fail_audit='yes'");
    await assert.rejects(() => requestPlan(patientA, 'native-rollback-plan'), code('P0001'));
    assert.deepEqual(await counts(), before);
    await patientA.query("set validation.fail_audit='no'");
    assert.ok((await requestPlan(patientA, 'native-rollback-plan')).rows[0].id);
  });
  await check('quote audit failure rolls back quote and earnings together', async () => {
    const before = await counts();
    await serviceA.query("set validation.fail_audit='yes'");
    await assert.rejects(() => draft(serviceA, randomUUID()), code('P0001'));
    assert.deepEqual(await counts(), before);
    await serviceA.query("set validation.fail_audit='no'");
  });
  await check('concurrent same-key quote retries create one quote, earning and audit', async () => {
    const before = await counts(), key = randomUUID();
    const [first, second] = await contend(serviceA, serviceB, () => draft(serviceA, key), () => draft(serviceB, key));
    assert.equal(second.status, 'fulfilled');
    firstQuote = first.rows[0]; assert.equal(firstQuote.id, second.value.rows[0].id);
    assert.deepEqual(await counts(), { ...before, quotes: before.quotes + 1, earnings: before.earnings + 1, audits: before.audits + 1 });
  });
  await check('concurrent distinct quote revisions reject the stale writer', async () => {
    const before = await counts();
    const [first, second] = await contend(serviceA, serviceB,
      () => draft(serviceA, randomUUID(), 1), () => draft(serviceB, randomUUID(), 1));
    assert.equal(first.rows[0].version, 2);
    assert.equal(second.status, 'rejected'); assert.equal(second.reason.code, '40001');
    assert.deepEqual(await counts(), { ...before, quotes: before.quotes + 1, audits: before.audits + 1 });
  });
  await check('concurrent recurring transitions preserve one decision, case update and audit', async () => {
    // Preserve PostgreSQL microseconds rather than round-tripping through JS Date.
    const stamp = (await db.query('select updated_at::text stamp from recurring_care_plans where id=$1', [firstPlan.id])).rows[0].stamp;
    const before = await counts();
    const transition = (client, status) => client.query('select * from transition_recurring_care($1,$2,$3,$4)', [firstPlan.id, ids.admin, stamp, status]);
    const [first, second] = await contend(serviceA, serviceB,
      () => transition(serviceA, 'active'), () => transition(serviceB, 'cancelled'));
    assert.equal(first.rows[0].status, 'active');
    assert.equal(second.status, 'rejected'); assert.equal(second.reason.code, '40001');
    assert.deepEqual(await counts(), { ...before, audits: before.audits + 1 });
    const review = (await db.query('select status,version from operations_cases where id=$1', [firstPlan.operations_case_id])).rows[0];
    assert.deepEqual(review, { status: 'resolved', version: 2 });
  });
  const nurseClient = await connect('authenticated', ids.nurse);
  async function createVisit() {
    const job = randomUUID();
    await db.query("insert into jobs(id,patient_user_id,title,status,assigned_nurse_user_id) values($1,$2,'Synthetic visit race','assigned',$3)", [job, ids.patient, ids.nurse]);
    await db.query("insert into applications(job_id,nurse_user_id,status) values($1,$2,'accepted')", [job, ids.nurse]);
    return job;
  }
  const checkpoint = job => nurseClient.query("insert into visit_events(job_id,nurse_user_id,event_type) values($1,$2,'pre_visit_confirmed')", [job, ids.nurse]);
  const reportDraft = job => nurseClient.query("insert into visit_reports(job_id,nurse_user_id,visit_summary) values($1,$2,'Synthetic original draft')", [job, ids.nurse]);
  const message = job => nurseClient.query("insert into job_messages(job_id,sender_user_id,body) values($1,$2,'Synthetic message')", [job, ids.nurse]);
  const cancel = job => serviceA.query("select * from finalize_terminal_job_rpc($1,$2,'admin','assigned','cancelled')", [job, ids.admin]);
  await check('committed cancellation rejects queued checkpoint, report insert/update and message writes', async () => {
    for (const kind of ['checkpoint', 'report insert', 'report update', 'message']) {
      const job = await createVisit();
      if (kind === 'report update') await reportDraft(job);
      const write = () => kind === 'checkpoint' ? checkpoint(job) : kind === 'message' ? message(job)
        : kind === 'report insert' ? reportDraft(job)
        : nurseClient.query("update visit_reports set visit_summary='Synthetic late overwrite' where job_id=$1", [job]);
      const [terminal, queued] = await contend(serviceA, nurseClient, () => cancel(job), write);
      assert.equal(terminal.rows[0].status, 'cancelled');
      assert.equal(queued.status, 'rejected'); assert.equal(queued.reason.code, '23514');
      const retained = (await db.query('select visit_summary from visit_reports where job_id=$1', [job])).rows;
      assert.deepEqual(retained, kind === 'report update' ? [{ visit_summary: 'Synthetic original draft' }] : []);
      for (const table of ['visit_events', 'job_messages', 'app_private.visit_report_revisions']) {
        assert.equal((await db.query(`select count(*)::int n from ${table} where job_id=$1`, [job])).rows[0].n, 0);
      }
    }
  });
  await check('checkpoint committed before cancellation is preserved, not silently lost', async () => {
    const job = await createVisit();
    const [, terminal] = await contend(nurseClient, serviceA, () => checkpoint(job), () => cancel(job));
    assert.equal(terminal.status, 'fulfilled'); assert.equal(terminal.value.rows[0].status, 'cancelled');
    assert.equal((await db.query('select count(*)::int n from visit_events where job_id=$1', [job])).rows[0].n, 1);
  });
  await check('canonical reassignment rejects the previous nurse even with stale accepted evidence', async () => {
    const replacement = randomUUID();
    await db.query('insert into auth.users(id) values($1)', [replacement]);
    await db.query("update profiles set role='nurse' where id=$1", [replacement]);
    // Intentionally retain old accepted application evidence: the canonical
    // guard must reject writes even when the compatibility policy still allows them.
    for (const write of [checkpoint, reportDraft, message]) {
      const job = await createVisit();
      const [, queued] = await contend(serviceA, nurseClient,
        () => serviceA.query('update jobs set assigned_nurse_user_id=$1 where id=$2', [replacement, job]), () => write(job));
      assert.equal(queued.status, 'rejected'); assert.equal(queued.reason.code, '42501');
    }
  });
  // JWT secret exists only in memory/the owned process environment, never logs.
  const secret = randomBytes(48).toString('hex');
  function jwt(role, sub) {
    const enc = object => Buffer.from(JSON.stringify(object)).toString('base64url');
    const value = `${enc({ alg: 'HS256', typ: 'JWT' })}.${enc({ role, sub, exp: Math.floor(Date.now() / 1000) + 300 })}`;
    return `${value}.${createHmac('sha256', secret).update(value).digest('base64url')}`;
  }
  const rest = start(restBinary, [], { ...cleanEnv,
    PGRST_DB_URI: `postgresql://authenticator@127.0.0.1:${dbPort}/postgres`, PGRST_DB_SCHEMAS: 'public',
    PGRST_DB_ANON_ROLE: 'anon', PGRST_JWT_SECRET: secret, PGRST_SERVER_HOST: '127.0.0.1',
    PGRST_SERVER_PORT: String(restPort), PGRST_LOG_LEVEL: 'error', PGRST_DB_POOL: '4',
  }, 'postgrest');
  async function api(path, { role = 'authenticated', actor = ids.patient, method = 'GET', body, headers = {} } = {}) {
    const response = await fetch(`http://127.0.0.1:${restPort}/${path}`, { method,
      headers: { ...(role === 'anon' ? {} : { Authorization: `Bearer ${jwt(role, actor)}` }), 'Content-Type': 'application/json', ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(15000) });
    const text = await response.text();
    return { status: response.status, data: text ? JSON.parse(text) : null };
  }
  await eventually(async () => { const result = await api(''); assert.equal(result.status, 200); }, rest);
  await check('PostgREST serves patient RPC retries and rejects altered retry payload', async () => {
    const result = await api('rpc/request_recurring_care', { method: 'POST', body: { p_request_key: 'native-concurrent-plan', p_payload: recurringPayload } });
    assert.equal(result.status, 200); assert.equal(result.data.id, firstPlan.id);
    assert.equal(result.data.status, 'active'); // Replays remain valid after operator review.
    const changed = await api('rpc/request_recurring_care', { method: 'POST', body: { p_request_key: 'native-concurrent-plan', p_payload: { ...recurringPayload, cadence: 'monthly' } } });
    assert.equal(changed.status, 409); assert.equal(changed.data.code, '23505');
  });
  await check('PostgREST applies recurring ownership, source and role boundaries', async () => {
    const other = await api(`recurring_care_plans?id=eq.${firstPlan.id}&select=id`, { actor: ids.otherPatient });
    assert.equal(other.status, 200); assert.deepEqual(other.data, []);
    const foreign = await api('rpc/request_recurring_care', { method: 'POST', body: { p_request_key: 'native-foreign-source', p_payload: { ...recurringPayload, source_job_id: ids.otherJob } } });
    assert.equal(foreign.status, 403);
    const nurse = await api('rpc/request_recurring_care', { actor: ids.nurse, method: 'POST', body: { p_request_key: 'native-nurse-request', p_payload: recurringPayload } });
    assert.equal(nurse.status, 403);
    const update = await api(`recurring_care_plans?id=eq.${firstPlan.id}`, { method: 'PATCH', body: { status: 'active' } });
    assert.equal(update.status, 403);
  });
  await check('PostgREST denies client execution of service-only finance command', async () => {
    const names = ['p_actor_id','p_job_id','p_request_key','p_expected_version','p_expected_nurse_id','p_patient_total_cents','p_included_minutes','p_guaranteed_cents','p_overtime_increment_cents'];
    const body = Object.fromEntries(names.map((name, i) => [name, quoteArgs(randomUUID(), 2)[i]]));
    for (const role of ['anon', 'authenticated']) {
      const result = await api('rpc/draft_care_quote', { role, actor: ids.admin, method: 'POST', body });
      assert.ok([401, 403, 404].includes(result.status));
    }
    const service = await api('rpc/draft_care_quote', { role: 'service_role', method: 'POST', body });
    assert.equal(service.status, 200); assert.equal(service.data.version, 3);
  });
  await check('PostgREST quote projection hides economics and supports nested version query', async () => {
    // Drafts are intentionally not patient-visible; offer one synthetic quote.
    await db.query("update care_quotes set status='offered' where id=$1", [firstQuote.id]);
    const allowed = await api(`care_quotes?id=eq.${firstQuote.id}&select=id,version,patient_total_cents`);
    assert.equal(allowed.status, 200); assert.equal(allowed.data[0].id, firstQuote.id);
    for (const field of ['guaranteed_cents', 'request_key', 'request_payload']) {
      const blocked = await api(`care_quotes?select=id,${field}`);
      assert.equal(blocked.status, 403);
    }
    const other = await api(`care_quotes?id=eq.${firstQuote.id}&select=id`, { actor: ids.otherPatient });
    assert.equal(other.status, 200); assert.deepEqual(other.data, []);
    const nested = await api(`jobs?id=eq.${ids.job}&select=id,care_quotes(version)`, { role: 'service_role' });
    assert.equal(nested.status, 200); assert.deepEqual(nested.data[0].care_quotes.map(row => row.version).sort(), [1, 2, 3]);
  });
  await check('PostgREST report upsert retains private history and rejects writes after cancellation', async () => {
    const job = await createVisit();
    const send = summary => api('visit_reports?on_conflict=job_id', { actor: ids.nurse, method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: { job_id: job, nurse_user_id: ids.nurse, status: 'draft', visit_summary: summary } });
    const first = await send('Synthetic report first'); assert.equal(first.status, 201);
    const second = await send('Synthetic report second');
    assert.ok([200, 201].includes(second.status));
    assert.equal(second.data[0].visit_summary, 'Synthetic report second');
    const history = (await db.query('select snapshot->>\'visit_summary\' summary from app_private.visit_report_revisions where job_id=$1', [job])).rows;
    assert.deepEqual(history, [{ summary: 'Synthetic report first' }]);
    const privateHistory = await api('visit_report_revisions?select=id', { actor: ids.nurse });
    assert.equal(privateHistory.status, 404);
    const permission = (await db.query("select has_table_privilege('authenticated','app_private.visit_report_revisions','select') allowed")).rows[0];
    assert.equal(permission.allowed, false);
    const hiddenDraft = await api(`visit_reports?job_id=eq.${job}&select=id`);
    assert.equal(hiddenDraft.status, 200); assert.deepEqual(hiddenDraft.data, []);
    await cancel(job);
    const late = await send('Synthetic forbidden overwrite'); assert.equal(late.status, 400); assert.equal(late.data.code, '23514');
    const current = (await db.query('select visit_summary from visit_reports where job_id=$1', [job])).rows[0];
    assert.equal(current.visit_summary, 'Synthetic report second');
  });
  report.passed = true;
} catch (error) {
  // Synthetic database errors only; avoid emitting connection strings or JWTs.
  report.passed = false;
  report.failure = { phase, code: error.code, message: error.message, detail: error.detail, where: error.where };
  console.error(JSON.stringify(report.failure));
  process.exitCode = 1;
} finally {
  await Promise.allSettled([...connections].map(close));
  for (const child of children.reverse()) {
    if (child.exitCode === null) child.kill('SIGTERM');
    await child.closed;
  }
  report.processesStopped = true;
  report.finishedAt = new Date().toISOString();
  await writeFile(join(run, 'report.json'), JSON.stringify(report, null, 2) + '\n', { mode: 0o600 });
  console.log(`Report: ${join(run, 'report.json')}`);
  console.log('Isolated processes stopped; synthetic cluster retained for inspection.');
}
