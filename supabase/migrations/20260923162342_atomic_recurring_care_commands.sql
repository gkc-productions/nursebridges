begin;
alter table public.recurring_care_plans add column operations_case_id uuid references public.operations_cases(id) on delete restrict;

-- A patient insert and its review/audit records share one transaction, including
-- inserts through PostgREST. No existing plan or case is rewritten here.
create function app_private.create_recurring_review() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or auth.uid() is distinct from new.patient_user_id then
    raise exception using errcode='42501',message='Patient actor required';
  end if;
  insert into public.operations_cases(case_type,subject_type,subject_id,title,description,priority,reported_by_user_id,due_at)
  values('intake','recurring_care_plan',new.id,'Recurring care request needs review',
    'Confirm scope, occurrence dates, availability and pricing before activation.','normal',new.patient_user_id,now()+interval '2 days')
  returning id into new.operations_case_id;
  insert into public.admin_audit_logs(actor_id,action,entity_type,entity_id,metadata)
  values(new.patient_user_id,'recurring_care_requested','recurring_care_plan',new.id,
    jsonb_build_object('operations_case_id',new.operations_case_id,'status',new.status));
  return new;
end $$;
revoke all on function app_private.create_recurring_review() from public,anon,authenticated;
create trigger recurring_review_create before insert on public.recurring_care_plans
for each row execute function app_private.create_recurring_review();

create function public.transition_recurring_care(p_plan_id uuid,p_actor_id uuid,p_expected_updated_at timestamptz,p_next_status text)
returns public.recurring_care_plans language plpgsql security definer set search_path = '' as $$
declare
  v_plan public.recurring_care_plans%rowtype;
  v_case public.operations_cases%rowtype;
  v_from text;
  v_case_status text;
begin
  if not exists(select 1 from public.profiles where id=p_actor_id and role::text='admin') then
    raise exception using errcode='42501',message='Admin required';
  end if;
  if exists(select 1 from public.admin_team_members) and not exists(select 1 from public.admin_team_members
    where admin_user_id=p_actor_id and active and operations_role in ('operator','supervisor')) then
    raise exception using errcode='42501',message='Operator or supervisor required';
  end if;
  select * into v_plan from public.recurring_care_plans where id=p_plan_id for update;
  if not found then raise exception using errcode='P0002',message='Plan unavailable'; end if;
  if p_expected_updated_at is null or v_plan.updated_at is distinct from p_expected_updated_at then
    raise exception using errcode='40001',message='Plan changed; refresh before retrying';
  end if;
  v_from:=v_plan.status;
  if (case v_from
    when 'draft' then p_next_status in ('pending_review','cancelled')
    when 'pending_review' then p_next_status in ('active','cancelled')
    when 'active' then p_next_status in ('paused','completed','cancelled')
    when 'paused' then p_next_status in ('active','completed','cancelled')
    else false end) is not true then
    raise exception using errcode='23514',message='Invalid recurring care transition';
  end if;
  if v_plan.operations_case_id is not null then
    select * into v_case from public.operations_cases where id=v_plan.operations_case_id for update;
    if not found or v_case.subject_type is distinct from 'recurring_care_plan' or v_case.subject_id is distinct from p_plan_id or v_case.case_type is distinct from 'intake' then
      raise exception using errcode='23514',message='Review case link requires operator attention';
    end if;
  else
    -- Adopt an active historical intake case, otherwise preserve history and add a new one.
    select * into v_case from public.operations_cases where subject_type='recurring_care_plan'
      and subject_id=p_plan_id and case_type='intake' and status not in ('resolved','closed')
      order by created_at,id limit 1 for update;
  end if;
  -- A pause after approval opens fresh work; never erase a closed review's disposition.
  if v_case.id is null or v_case.status in ('resolved','closed') then
    insert into public.operations_cases(case_type,subject_type,subject_id,title,priority,owner_user_id,reported_by_user_id)
    values('intake','recurring_care_plan',p_plan_id,'Recurring care transition review','normal',p_actor_id,v_plan.patient_user_id)
    returning * into v_case;
  end if;
  v_case_status:=case when p_next_status in ('active','completed','cancelled') then 'resolved'
    when p_next_status='paused' then 'waiting' else 'in_progress' end;
  update public.operations_cases set status=v_case_status,owner_user_id=coalesce(owner_user_id,p_actor_id),
    resolution_summary=case when v_case_status='resolved' then
      'Recurring care pattern ' || p_next_status || '. Each occurrence still requires individual scope, availability, assignment and pricing review.' else resolution_summary end,
    resolved_at=case when v_case_status='resolved' then now() else null end,
    version=version+1,last_activity_at=now(),updated_at=now() where id=v_case.id;
  update public.recurring_care_plans set status=p_next_status,operations_case_id=v_case.id,updated_at=clock_timestamp()
    where id=p_plan_id returning * into v_plan;
  insert into public.admin_audit_logs(actor_id,action,entity_type,entity_id,metadata)
  values(p_actor_id,'recurring_care_status_changed','recurring_care_plan',p_plan_id,
    jsonb_build_object('from_status',v_from,'to_status',p_next_status,'operations_case_id',v_case.id));
  return v_plan;
end $$;
revoke all on function public.transition_recurring_care(uuid,uuid,timestamptz,text) from public,anon,authenticated;
grant execute on function public.transition_recurring_care(uuid,uuid,timestamptz,text) to service_role;
commit;
