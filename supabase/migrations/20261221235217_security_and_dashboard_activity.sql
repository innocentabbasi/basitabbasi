-- Security and dashboard activity improvements.
-- The view-only account is read-only at the database layer, not just in the UI.
do $$
declare t text;
begin
  foreach t in array array['activity_log','car_deals','car_payments','categories','partner_invest_log','partner_investments','partner_profit_paid','partner_profit_payments','transactions']
  loop
    execute format('drop policy if exists %I on public.%I', 'no viewer insert', t);
    execute format('drop policy if exists %I on public.%I', 'no viewer update', t);
    execute format('drop policy if exists %I on public.%I', 'no viewer delete', t);
    execute format('create policy %I on public.%I as restrictive for insert to public with check (not public.is_cars_viewer())', 'no viewer insert', t);
    execute format('create policy %I on public.%I as restrictive for update to public using (not public.is_cars_viewer()) with check (not public.is_cars_viewer())', 'no viewer update', t);
    execute format('create policy %I on public.%I as restrictive for delete to public using (not public.is_cars_viewer())', 'no viewer delete', t);
  end loop;
end $$;

-- These helpers only inspect the caller's own profile, so SECURITY INVOKER is sufficient.
create or replace function public.can_do(act text)
returns boolean language sql stable security invoker set search_path=public
as $$
 select coalesce((select case when perms ? act then (perms->>act)::boolean else true end
                  from public.profiles where id=auth.uid()), true)
$$;
create or replace function public.is_admin()
returns boolean language sql stable security invoker set search_path=public
as $$
 select exists(select 1 from public.profiles where id=auth.uid() and role='admin' and approved
 and (access_until is null or access_until>=current_date))
$$;
create or replace function public.is_approved()
returns boolean language sql stable security invoker set search_path=public
as $$
 select exists(select 1 from public.profiles where id=auth.uid() and approved
 and (access_until is null or access_until>=current_date))
$$;
create or replace function public.is_cars_viewer()
returns boolean language sql stable security invoker set search_path=public
as $$
 select exists(select 1 from public.profiles where id=auth.uid() and access='cars_view' and approved
 and (access_until is null or access_until>=current_date))
$$;
create or replace function public.viewer_owner()
returns uuid language sql stable security invoker set search_path=public
as $$
 select owner_id from public.profiles where id=auth.uid() and access='cars_view' and approved
 and (access_until is null or access_until>=current_date)
$$;

-- Trigger-only function: no direct RPC execution is needed.
revoke execute on function public.page_code_track() from public, anon, authenticated;

-- Let each approved user see their own recent actions on the dashboard.
drop policy if exists "activity read own" on public.activity_log;
create policy "activity read own" on public.activity_log for select to authenticated
using (user_id = auth.uid() and public.is_approved());
