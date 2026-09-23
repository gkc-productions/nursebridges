-- Apply only after isolated validation and production approval.
-- Every visit mutation takes the same job row lock as assignment/terminal writes.
-- RLS remains enabled; private trigger functions are not RPC entrypoints.
begin;

create table app_private.visit_report_revisions (
  id bigint generated always as identity primary key,
  report_id uuid not null,
  job_id uuid not null,
  archived_at timestamptz not null default now(),
  archived_by uuid,
  snapshot jsonb not null
);
alter table app_private.visit_report_revisions enable row level security;
create index visit_report_revisions_job_time on app_private.visit_report_revisions(job_id,archived_at);
revoke all on app_private.visit_report_revisions from public, anon, authenticated;
grant select on app_private.visit_report_revisions to service_role;
comment on table app_private.visit_report_revisions is 'Restricted previous report versions. No client access; no new retention or deletion policy is introduced.';

create function app_private.guard_visit_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_job public.jobs%rowtype;
  v_actor uuid := auth.uid();
  v_role text;
  v_steps text[] := array['pre_visit_confirmed','en_route','arrived','patient_met','facility_check_in','appointment_started','appointment_ended','return_started','patient_handoff','visit_completed'];
  v_next text;
begin
  if v_actor is null then raise exception using errcode = '42501', message = 'Authenticated visit actor required'; end if;
  select role::text into v_role from public.profiles where id = v_actor;
  select * into v_job from public.jobs where id = new.job_id for update;
  if not found then raise exception using errcode = '42501', message = 'Visit unavailable'; end if;

  if tg_table_name = 'job_messages' then
    if new.sender_user_id is distinct from v_actor or (
      v_role = 'admin' or
      (v_role = 'patient' and v_job.patient_user_id = v_actor) or
      (v_role = 'nurse' and v_job.assigned_nurse_user_id = v_actor)
    ) is not true then raise exception using errcode = '42501', message = 'Visit unavailable'; end if;
    if v_job.status::text not in ('open','assigned') then
      raise exception using errcode = '23514', message = 'Visit is no longer active; contact operations';
    end if;
    return new;
  end if;

  if v_role is distinct from 'nurse' or new.nurse_user_id is distinct from v_actor or v_job.assigned_nurse_user_id is distinct from v_actor then
    raise exception using errcode = '42501', message = 'Active assigned nurse required';
  end if;
  if v_job.status::text <> 'assigned' then raise exception using errcode = '23514', message = 'Visit is no longer active'; end if;

  if tg_table_name = 'visit_events' then
    if new.event_type <> 'escalation_requested' then
      select step into v_next from unnest(v_steps) with ordinality as steps(step, position)
      where not exists (select 1 from public.visit_events e where e.job_id = new.job_id and e.event_type = step)
      order by position limit 1;
      if new.event_type is distinct from v_next then raise exception using errcode = '23514', message = 'Visit checkpoint out of sequence'; end if;
    end if;
    -- Server time is authoritative; callers cannot backdate checkpoints.
    new.occurred_at := clock_timestamp();
    new.patient_visible := true;
  elsif tg_table_name = 'visit_reports' then
    if tg_op = 'UPDATE' then
      if new.job_id is distinct from old.job_id or new.nurse_user_id is distinct from old.nurse_user_id then
        raise exception using errcode = '42501', message = 'Report ownership is immutable';
      end if;
      if old.status in ('submitted','amended') and new.status = 'draft' then
        raise exception using errcode = '23514', message = 'Submitted reports cannot become drafts';
      end if;
    end if;
    if new.status in ('submitted','amended') then
      if exists (select 1 from unnest(v_steps[1:9]) step where not exists (
        select 1 from public.visit_events e where e.job_id = new.job_id and e.event_type = step
      )) or btrim(coalesce(new.visit_summary,'')) = '' or btrim(coalesce(new.provider_instructions,'')) = ''
        or btrim(coalesce(new.follow_up_tasks,'')) = '' or btrim(coalesce(new.transportation_outcome,'')) = '' then
        raise exception using errcode = '23514', message = 'Handoff and all report sections required';
      end if;
      new.submitted_at := clock_timestamp();
    end if;
    if tg_op = 'UPDATE' then
      insert into app_private.visit_report_revisions(report_id,job_id,archived_by,snapshot)
      values (old.id,old.job_id,v_actor,to_jsonb(old));
    end if;
  end if;
  return new;
end $$;
revoke all on function app_private.guard_visit_write() from public, anon, authenticated;
create trigger visit_events_active_guard before insert on public.visit_events for each row execute function app_private.guard_visit_write();
create trigger visit_reports_active_guard before insert or update on public.visit_reports for each row execute function app_private.guard_visit_write();
create trigger job_messages_active_guard before insert on public.job_messages for each row execute function app_private.guard_visit_write();

-- Operations resolves an exception independently from the care lifecycle.
alter table public.operations_cases
  add column interruption_kind text check (interruption_kind in ('cancellation','patient_no_show','nurse_no_show','transportation','other')),
  add column handoff_status text check (handoff_status in ('unconfirmed','confirmed','not_required')),
  add column follow_up_plan text,
  add constraint operations_follow_up_length check (char_length(coalesce(follow_up_plan,'')) <= 2000);

create function app_private.guard_exception_resolution() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.subject_type = 'job' and old.case_type in ('incident','support','service_recovery') then
    if new.subject_type is distinct from old.subject_type or new.subject_id is distinct from old.subject_id or new.case_type is distinct from old.case_type then
      raise exception using errcode = '23514', message = 'Visit case linkage is immutable';
    end if;
    if current_user in ('anon','authenticated','service_role') and old.owner_user_id is not null
      and new.owner_user_id is distinct from old.owner_user_id then
      raise exception using errcode = '42501', message = 'Claimed visit cases require a supervised ownership transfer';
    end if;
  end if;
  if new.subject_type = 'job' and new.case_type in ('incident','support','service_recovery')
    and new.status in ('resolved','closed') then
    if current_user in ('anon','authenticated','service_role') then
      raise exception using errcode = '42501', message = 'Use the authorized visit resolution command';
    end if;
    if new.interruption_kind is null then
      raise exception using errcode = '23514', message = 'Use structured visit exception resolution';
    end if;
  end if;
  if tg_op = 'UPDATE' and old.interruption_kind is not null and (
    new.interruption_kind is null or new.subject_type is distinct from old.subject_type or new.subject_id is distinct from old.subject_id
  ) then raise exception using errcode = '23514', message = 'Exception classification and visit link cannot be removed'; end if;
  if new.interruption_kind is not null then
    if new.subject_type <> 'job' or new.subject_id is null or new.case_type not in ('incident','support','service_recovery') then
      raise exception using errcode = '23514', message = 'Visit exception requires a linked support or incident case';
    end if;
    if new.status in ('resolved','closed') and (
      new.owner_user_id is null or btrim(coalesce(new.resolution_summary,'')) = '' or
      coalesce(new.handoff_status,'unconfirmed') not in ('confirmed','not_required') or
      btrim(coalesce(new.handoff_note,'')) = '' or btrim(coalesce(new.follow_up_plan,'')) = ''
    ) then raise exception using errcode = '23514', message = 'Owner, disposition, handoff evidence and follow-up plan required'; end if;
  end if;
  return new;
end $$;
revoke all on function app_private.guard_exception_resolution() from public, anon, authenticated;
create trigger operations_exception_guard before insert or update on public.operations_cases for each row execute function app_private.guard_exception_resolution();

-- Atomic case update plus privacy-minimized audit. Service-only, actor checked.
create function public.resolve_visit_exception(p_case_id uuid, p_actor_id uuid, p_expected_version integer, p_resolution jsonb)
returns public.operations_cases language plpgsql security definer set search_path = '' as $$
declare v_case public.operations_cases%rowtype; v_owner uuid;
begin
  if not exists(select 1 from public.profiles where id = p_actor_id and role::text = 'admin') then
    raise exception using errcode = '42501', message = 'Admin required';
  end if;
  if exists(select 1 from public.admin_team_members) and not exists(
    select 1 from public.admin_team_members where admin_user_id = p_actor_id and active and operations_role in ('operator','supervisor','support')
  ) then raise exception using errcode = '42501', message = 'Operations role required'; end if;
  select * into v_case from public.operations_cases where id = p_case_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'Case unavailable'; end if;
  if p_expected_version is null or v_case.version <> p_expected_version then raise exception using errcode = '40001', message = 'Case changed; refresh'; end if;
  if v_case.status in ('resolved','closed') then raise exception using errcode = '23514', message = 'Case already resolved'; end if;
  v_owner := coalesce(v_case.owner_user_id,p_actor_id);
  if v_owner <> p_actor_id and not exists(select 1 from public.admin_team_members where admin_user_id = p_actor_id and active and operations_role = 'supervisor') then
    raise exception using errcode = '42501', message = 'Case owner or supervisor required';
  end if;
  if v_case.subject_type <> 'job' or v_case.subject_id is null or not exists(select 1 from public.jobs where id=v_case.subject_id) then
    raise exception using errcode = '23514', message = 'Linked visit required';
  end if;
  if coalesce(p_resolution->>'interruption_kind','') not in ('cancellation','patient_no_show','nurse_no_show','transportation','other') then
    raise exception using errcode = '23514', message = 'Exception type required';
  end if;
  update public.operations_cases set interruption_kind=p_resolution->>'interruption_kind',
    handoff_status=p_resolution->>'handoff_status', handoff_note=p_resolution->>'handoff_note',
    follow_up_plan=p_resolution->>'follow_up_plan', resolution_summary=p_resolution->>'resolution_summary',
    owner_user_id=v_owner, status='resolved', resolved_at=now(), version=version+1,
    last_activity_at=now(), updated_at=now()
  where id=p_case_id returning * into v_case;
  insert into public.admin_audit_logs(actor_id,action,entity_type,entity_id,metadata)
    values(p_actor_id,'visit_exception_resolved','operations_case',p_case_id,
      jsonb_build_object('from_version',p_expected_version,'to_version',v_case.version,'interruption_kind',v_case.interruption_kind,'handoff_status',v_case.handoff_status));
  return v_case;
end $$;
revoke all on function public.resolve_visit_exception(uuid,uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.resolve_visit_exception(uuid,uuid,integer,jsonb) to service_role;

commit;
