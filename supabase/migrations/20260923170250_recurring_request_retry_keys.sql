begin;
alter table public.recurring_care_plans add column request_key text,
  add column request_payload jsonb;
create unique index recurring_patient_request_key on public.recurring_care_plans(patient_user_id,request_key) where request_key is not null;

-- Keep a minimal immutable creation snapshot, never arbitrary caller JSON.
create function app_private.capture_recurring_request() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.request_key is null then new.request_payload := null; return new; end if;
  if length(new.request_key) not between 16 and 128 then
    raise exception using errcode='23514',message='Invalid request key';
  end if;
  new.request_payload := jsonb_strip_nulls(jsonb_build_object(
    'source_job_id',new.source_job_id,'preferred_nurse_user_id',new.preferred_nurse_user_id,
    'cadence',new.cadence,'starts_on',to_char(new.starts_on,'YYYY-MM-DD'),'ends_on',to_char(new.ends_on,'YYYY-MM-DD'),
    'local_time',new.local_time::text,'timezone',new.timezone,'occurrences_limit',new.occurrences_limit));
  return new;
end $$;
revoke all on function app_private.capture_recurring_request() from public,anon,authenticated;
create trigger recurring_request_snapshot before insert on public.recurring_care_plans
for each row execute function app_private.capture_recurring_request();

-- Invoker rights preserve the existing patient RLS and creation/audit trigger.
create function public.request_recurring_care(p_request_key text,p_payload jsonb)
returns public.recurring_care_plans language plpgsql security invoker set search_path = '' as $$
declare v_plan public.recurring_care_plans%rowtype;
begin
  if auth.uid() is null or not exists(select 1 from public.profiles where id=auth.uid() and role::text='patient') then
    raise exception using errcode='42501',message='Patient required'; end if;
  if p_request_key is null or length(p_request_key) not between 16 and 128 or p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception using errcode='23514',message='Request key and payload required';
  end if;
  if (p_payload - array['source_job_id','preferred_nurse_user_id','cadence','starts_on','ends_on','local_time','timezone','occurrences_limit']) <> '{}'::jsonb
    or (p_payload->>'cadence' in ('weekly','biweekly','monthly')) is not true
    or (p_payload->>'starts_on' ~ '^\d{4}-\d{2}-\d{2}$') is not true
    or (p_payload->>'ends_on' is not null and p_payload->>'ends_on' !~ '^\d{4}-\d{2}-\d{2}$')
    or (p_payload->>'local_time' ~ '^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$') is not true then
    raise exception using errcode='23514',message='Invalid request details';
  end if;
  p_payload := jsonb_strip_nulls(jsonb_build_object(
    'source_job_id',(p_payload->>'source_job_id')::uuid,'preferred_nurse_user_id',(p_payload->>'preferred_nurse_user_id')::uuid,
    'cadence',p_payload->>'cadence','starts_on',to_char((p_payload->>'starts_on')::date,'YYYY-MM-DD'),
    'ends_on',to_char((p_payload->>'ends_on')::date,'YYYY-MM-DD'),
    'local_time',((p_payload->>'local_time')::time)::text,
    'timezone',btrim(coalesce(p_payload->>'timezone','America/New_York')),'occurrences_limit',(p_payload->>'occurrences_limit')::integer));
  if length(p_payload->>'timezone') not between 1 and 80 then
    raise exception using errcode='23514',message='Invalid time zone';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(auth.uid()::text || ':' || p_request_key,0));
  select * into v_plan from public.recurring_care_plans where patient_user_id=auth.uid() and request_key=p_request_key;
  if found then
    if v_plan.request_payload is distinct from p_payload then raise exception using errcode='23505',message='Request key payload conflict'; end if;
    return v_plan;
  end if;
  insert into public.recurring_care_plans(patient_user_id,request_key,request_payload,source_job_id,preferred_nurse_user_id,cadence,starts_on,ends_on,local_time,timezone,occurrences_limit,status)
  values(auth.uid(),p_request_key,p_payload,(p_payload->>'source_job_id')::uuid,(p_payload->>'preferred_nurse_user_id')::uuid,
    p_payload->>'cadence',(p_payload->>'starts_on')::date,(p_payload->>'ends_on')::date,(p_payload->>'local_time')::time,
    coalesce(p_payload->>'timezone','America/New_York'),(p_payload->>'occurrences_limit')::integer,'pending_review') returning * into v_plan;
  return v_plan;
end $$;
revoke all on function public.request_recurring_care(text,jsonb) from public,anon;
grant execute on function public.request_recurring_care(text,jsonb) to authenticated;
commit;
