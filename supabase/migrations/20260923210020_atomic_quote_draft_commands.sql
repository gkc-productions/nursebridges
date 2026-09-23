begin;
-- Preserve the intended guarantee even when a request has no assigned nurse yet.
-- Existing quotes remain unchanged; NULL means no historical quote-level snapshot.
alter table public.care_quotes add column guaranteed_cents integer,
  add column request_key uuid, add column request_payload jsonb,
  add constraint care_quote_guarantee_check check(guaranteed_cents is null or guaranteed_cents between 0 and patient_total_cents);
create unique index care_quote_actor_request_key on public.care_quotes(created_by_user_id,request_key) where request_key is not null;
-- Patient quote access must not expose internal nurse economics or retry metadata.
revoke select on public.care_quotes from anon,authenticated;
grant select(id,job_id,version,currency,patient_total_cents,included_minutes,overtime_increment_minutes,
  overtime_increment_cents,status,patient_authorized_at,created_by_user_id,created_at,updated_at)
  on public.care_quotes to authenticated;

-- Only the server service role may call this. Invoker rights, no privilege escalation.
-- The server must also retain COMMERCIAL_LEDGER_ENABLED; this function cannot
-- authorize a charge, make earnings payable, or contact a payment processor.
create function public.draft_care_quote(p_actor_id uuid,p_job_id uuid,p_request_key uuid,
  p_expected_version integer,p_expected_nurse_id uuid,p_patient_total_cents integer,
  p_included_minutes integer,p_guaranteed_cents integer,p_overtime_increment_cents integer)
returns public.care_quotes language plpgsql security invoker set search_path = '' as $$
declare
  v_quote public.care_quotes%rowtype;
  v_job public.jobs%rowtype;
  v_latest integer;
  v_payload jsonb;
begin
  if not exists(select 1 from public.profiles where id=p_actor_id and role::text='admin') then
    raise exception using errcode='42501',message='Admin required';
  end if;
  if exists(select 1 from public.admin_team_members) and not exists(select 1 from public.admin_team_members
    where admin_user_id=p_actor_id and active and operations_role in ('finance','supervisor')) then
    raise exception using errcode='42501',message='Finance or supervisor required';
  end if;
  if p_request_key is null or p_expected_version is null or p_expected_version < 0
    or p_patient_total_cents is null or p_patient_total_cents < 0
    or p_guaranteed_cents is null or p_guaranteed_cents not between 0 and p_patient_total_cents
    or p_included_minutes is null or p_included_minutes not between 30 and 1440
    or p_overtime_increment_cents is null or p_overtime_increment_cents < 0 then
    raise exception using errcode='23514',message='Invalid quote details';
  end if;
  v_payload := jsonb_build_object('job_id',p_job_id,'expected_version',p_expected_version,'expected_nurse_id',p_expected_nurse_id,
    'patient_total_cents',p_patient_total_cents,'included_minutes',p_included_minutes,
    'guaranteed_cents',p_guaranteed_cents,'overtime_increment_cents',p_overtime_increment_cents);
  -- Serialize same-key retries across jobs before locking canonical job then earnings.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('quote:' || p_actor_id::text || ':' || p_request_key::text,0));
  select * into v_quote from public.care_quotes where created_by_user_id=p_actor_id and request_key=p_request_key;
  if found then
    if v_quote.request_payload is distinct from v_payload then
      raise exception using errcode='23505',message='Request key payload conflict';
    end if;
    return v_quote;
  end if;
  select * into v_job from public.jobs where id=p_job_id for update;
  if not found then raise exception using errcode='P0002',message='Care request unavailable'; end if;
  if v_job.status::text not in ('open','assigned') or v_job.assigned_nurse_user_id is distinct from p_expected_nurse_id then
    raise exception using errcode='40001',message='Care request changed';
  end if;
  select coalesce(max(version),0) into v_latest from public.care_quotes where job_id=p_job_id;
  if v_latest <> p_expected_version then raise exception using errcode='40001',message='Quote version changed'; end if;
  if exists(select 1 from public.care_quotes where job_id=p_job_id and status in ('offered','authorized')) then
    raise exception using errcode='23514',message='Outstanding quote requires review';
  end if;
  perform id from public.nurse_earning_records where job_id=p_job_id order by id for update;
  if exists(select 1 from public.nurse_earning_records where job_id=p_job_id and (
    status not in ('estimated','void') or adjustment_cents <> 0 or paid_at is not null or available_at is not null
    or (status <> 'void' and nurse_user_id is distinct from v_job.assigned_nurse_user_id)
    or (status='void' and nurse_user_id=v_job.assigned_nurse_user_id))) then
    raise exception using errcode='23514',message='Existing earnings require review';
  end if;
  insert into public.care_quotes(job_id,version,currency,patient_total_cents,included_minutes,overtime_increment_minutes,
    overtime_increment_cents,status,created_by_user_id,guaranteed_cents,request_key,request_payload)
  values(p_job_id,v_latest+1,'USD',p_patient_total_cents,p_included_minutes,30,p_overtime_increment_cents,
    'draft',p_actor_id,p_guaranteed_cents,p_request_key,v_payload) returning * into v_quote;
  if v_job.assigned_nurse_user_id is not null then
    insert into public.nurse_earning_records(job_id,nurse_user_id,quote_id,currency,guaranteed_cents,status)
    values(p_job_id,v_job.assigned_nurse_user_id,v_quote.id,'USD',p_guaranteed_cents,'estimated')
    on conflict(job_id,nurse_user_id) do update set quote_id=excluded.quote_id,guaranteed_cents=excluded.guaranteed_cents,updated_at=now()
      where public.nurse_earning_records.status='estimated' and public.nurse_earning_records.adjustment_cents=0
        and public.nurse_earning_records.paid_at is null and public.nurse_earning_records.available_at is null;
    if not found then raise exception using errcode='40001',message='Earning changed during drafting'; end if;
  end if;
  insert into public.admin_audit_logs(actor_id,action,entity_type,entity_id,metadata)
  values(p_actor_id,'commercial_quote_drafted','job',p_job_id,jsonb_build_object('quote_id',v_quote.id,'version',v_quote.version));
  return v_quote;
end $$;
revoke all on function public.draft_care_quote(uuid,uuid,uuid,integer,uuid,integer,integer,integer,integer) from public,anon,authenticated;
grant execute on function public.draft_care_quote(uuid,uuid,uuid,integer,uuid,integer,integer,integer,integer) to service_role;
commit;
