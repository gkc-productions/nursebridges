-- Recurring care is a request for operator review, never client-side approval.
-- Existing rows are preserved. Operator transitions use authenticated server routes.
begin;
drop policy if exists recurring_care_patient_all on public.recurring_care_plans;
revoke update, delete on public.recurring_care_plans from authenticated;
create policy recurring_care_owner_read on public.recurring_care_plans
for select to authenticated using (patient_user_id = (select auth.uid()) or app_private.is_admin());
create policy recurring_care_request_insert on public.recurring_care_plans
for insert to authenticated with check (
  patient_user_id = (select auth.uid())
  and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role::text = 'patient')
  and status in ('draft','pending_review')
  and (source_job_id is null or exists (
    select 1 from public.jobs j where j.id = recurring_care_plans.source_job_id and j.patient_user_id = (select auth.uid())
  ))
  and (preferred_nurse_user_id is null or exists (
    select 1 from public.jobs j where j.id = recurring_care_plans.source_job_id and j.patient_user_id = (select auth.uid())
      and j.status::text = 'completed' and j.assigned_nurse_user_id = recurring_care_plans.preferred_nurse_user_id
  ) or exists (
    select 1 from public.preferred_nurses p where p.patient_user_id = (select auth.uid())
      and p.nurse_user_id = recurring_care_plans.preferred_nurse_user_id and p.status = 'preferred'
  ))
);
commit;
