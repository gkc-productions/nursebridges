begin;

-- Recurring transitions compare the version the operator saw with updated_at.
-- The shared set_updated_at() uses transaction time, which can equal an older
-- value during multiple transitions in one transaction. Keep this correction
-- specific to recurring care so unrelated update behavior does not change.
create function app_private.set_recurring_care_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := greatest(pg_catalog.clock_timestamp(), old.updated_at + interval '1 microsecond');
  return new;
end;
$$;

revoke all on function app_private.set_recurring_care_updated_at() from public, anon, authenticated;
drop trigger recurring_care_set_updated_at on public.recurring_care_plans;
create trigger recurring_care_set_updated_at
before update on public.recurring_care_plans
for each row execute function app_private.set_recurring_care_updated_at();

commit;
