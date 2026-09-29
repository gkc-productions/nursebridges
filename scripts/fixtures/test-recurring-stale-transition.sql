-- Run inside a transaction; the savepoint keeps the synthetic run free of persistent rows.
SAVEPOINT synthetic_smoke;
SELECT set_config('nursebridge.smoke_patient',gen_random_uuid()::text,true);
SELECT set_config('nursebridge.smoke_admin',gen_random_uuid()::text,true);
INSERT INTO auth.users(id,raw_user_meta_data)
VALUES(current_setting('nursebridge.smoke_patient')::uuid,'{}'),
      (current_setting('nursebridge.smoke_admin')::uuid,'{}');
UPDATE public.profiles SET role='admin' WHERE id=current_setting('nursebridge.smoke_admin')::uuid;
INSERT INTO public.admin_team_members(admin_user_id,operations_role)
VALUES(current_setting('nursebridge.smoke_admin')::uuid,'supervisor');
SELECT set_config('request.jwt.claims',json_build_object('sub',current_setting('nursebridge.smoke_patient'),'role','authenticated')::text,true);
SET LOCAL ROLE authenticated;
DO $$ DECLARE first_plan public.recurring_care_plans; replay public.recurring_care_plans;
BEGIN
  SELECT * INTO first_plan FROM public.request_recurring_care('release-smoke-retry-key',
    '{"cadence":"weekly","starts_on":"2026-11-01","local_time":"10:00","timezone":"America/New_York"}');
  SELECT * INTO replay FROM public.request_recurring_care('release-smoke-retry-key',
    '{"cadence":"weekly","starts_on":"2026-11-01","local_time":"10:00","timezone":"America/New_York"}');
  IF first_plan.id IS DISTINCT FROM replay.id OR first_plan.operations_case_id IS NULL THEN
    RAISE EXCEPTION 'Recurring retry/case linkage failed'; END IF;
  PERFORM set_config('nursebridge.smoke_plan',first_plan.id::text,true);
  BEGIN
    PERFORM public.request_recurring_care('release-smoke-retry-key',
      '{"cadence":"monthly","starts_on":"2026-11-01","local_time":"10:00","timezone":"America/New_York"}');
    RAISE EXCEPTION 'Conflicting payload unexpectedly accepted';
  EXCEPTION WHEN unique_violation THEN NULL; END;
END $$;
RESET ROLE;
DO $$ DECLARE plan public.recurring_care_plans;
BEGIN
  SELECT * INTO plan FROM public.recurring_care_plans WHERE id=current_setting('nursebridge.smoke_plan')::uuid;
  IF (SELECT count(*) FROM public.operations_cases WHERE subject_id=plan.id AND subject_type='recurring_care_plan')<>1
    OR (SELECT count(*) FROM public.admin_audit_logs WHERE entity_id=plan.id AND action='recurring_care_requested')<>1 THEN
    RAISE EXCEPTION 'Recurring case/audit count failed'; END IF;
END $$;
SET LOCAL ROLE service_role;
DO $$ DECLARE plan public.recurring_care_plans; result public.recurring_care_plans;
BEGIN
  SELECT * INTO plan FROM public.recurring_care_plans WHERE id=current_setting('nursebridge.smoke_plan')::uuid;
  SELECT * INTO result FROM public.transition_recurring_care(plan.id,current_setting('nursebridge.smoke_admin')::uuid,plan.updated_at,'active');
  IF result.status<>'active' THEN RAISE EXCEPTION 'Transition failed'; END IF;
  BEGIN
    PERFORM public.transition_recurring_care(plan.id,current_setting('nursebridge.smoke_admin')::uuid,plan.updated_at,'paused');
    RAISE EXCEPTION 'Stale transition unexpectedly accepted';
  EXCEPTION WHEN serialization_failure THEN NULL; END;
END $$;
RESET ROLE;
DO $$ BEGIN
 IF has_function_privilege('authenticated','public.transition_recurring_care(uuid,uuid,timestamptz,text)','EXECUTE')
 OR has_function_privilege('anon','public.request_recurring_care(text,jsonb)','EXECUTE')
 OR has_function_privilege('authenticated','public.draft_care_quote(uuid,uuid,uuid,integer,uuid,integer,integer,integer,integer)','EXECUTE') THEN
 RAISE EXCEPTION 'Role isolation failed'; END IF;
END $$;
ROLLBACK TO SAVEPOINT synthetic_smoke;
RELEASE SAVEPOINT synthetic_smoke;
