-- Hisab Kitab: Diamond Car Zone update.
-- Supabase -> SQL Editor -> New query -> paste ALL of this -> Run. Safe to run again.

-- 1) Partner investment log (Date, Amount, Note)
create table if not exists public.partner_invest_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  partner_name text not null,
  entry_date date not null default current_date,
  amount numeric(14,2) not null check (amount > 0),
  note text,
  created_at timestamptz not null default now()
);
alter table public.partner_invest_log enable row level security;
drop policy if exists "own invest log" on public.partner_invest_log;
create policy "own invest log" on public.partner_invest_log
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 2) Profit paid to partners (Date, Amount, Note)
create table if not exists public.partner_profit_paid (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  partner_name text not null,
  pay_date date not null default current_date,
  amount numeric(14,2) not null check (amount > 0),
  note text,
  created_at timestamptz not null default now()
);
alter table public.partner_profit_paid enable row level security;
drop policy if exists "own profit paid" on public.partner_profit_paid;
create policy "own profit paid" on public.partner_profit_paid
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 3) Move old investment (one amount per partner) into the log as the first entry.
--    Skipped automatically if the old table has no user_id column.
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'partner_investments' and column_name = 'user_id') then
    insert into public.partner_invest_log (user_id, partner_name, entry_date, amount, note)
    select pi.user_id, pi.partner_name, pi.created_at::date, pi.amount, 'Opening investment (moved from old list)'
    from public.partner_investments pi
    where pi.amount > 0
      and not exists (select 1 from public.partner_invest_log h
                      where h.user_id = pi.user_id and lower(trim(h.partner_name)) = lower(trim(pi.partner_name)));
  end if;
end $$;

-- 4) Make the new tables visible to the app right away
notify pgrst, 'reload schema';

-- =====================================================================================
-- PART 2 (view-only partners, installments, recycle bin, activity log)
-- ALREADY APPLIED to your Supabase project by Claude. Keep this only as a record / for a fresh project.
-- =====================================================================================
alter table public.profiles add column if not exists access text not null default 'full';
alter table public.profiles drop constraint if exists profiles_access_check;
alter table public.profiles add constraint profiles_access_check check (access in ('full','cars_view'));
alter table public.profiles add column if not exists owner_id uuid references auth.users(id) on delete set null;
grant select (access, owner_id) on public.profiles to authenticated;

create or replace function public.is_cars_viewer() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and access = 'cars_view'); $$;
create or replace function public.viewer_owner() returns uuid language sql stable security definer set search_path = public as $$
  select owner_id from public.profiles where id = auth.uid() and access = 'cars_view' and approved; $$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and approved); $$;

alter table public.car_deals add column if not exists deleted_at timestamptz;
alter table public.car_deals add column if not exists buy_installments boolean not null default false;
alter table public.car_deals add column if not exists sell_installments boolean not null default false;
alter table public.partner_invest_log add column if not exists deleted_at timestamptz;
alter table public.partner_profit_paid add column if not exists deleted_at timestamptz;

create table if not exists public.car_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  car_id uuid not null references public.car_deals(id) on delete cascade,
  kind text not null check (kind in ('purchase','sale')),
  pay_date date not null default current_date,
  amount numeric(14,2) not null check (amount > 0),
  note text, deleted_at timestamptz, created_at timestamptz not null default now()
);
create index if not exists car_payments_car_idx on public.car_payments(car_id);
alter table public.car_payments enable row level security;
drop policy if exists "car_payments own rows" on public.car_payments;
create policy "car_payments own rows" on public.car_payments for all
  using (user_id = auth.uid() and is_approved()) with check (user_id = auth.uid() and is_approved());

create table if not exists public.activity_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  actor_name text, action text not null, entity text not null, summary text,
  created_at timestamptz not null default now()
);
alter table public.activity_log enable row level security;
drop policy if exists "activity admin read" on public.activity_log;
create policy "activity admin read" on public.activity_log for select using (user_id = auth.uid() and is_admin());
drop policy if exists "activity insert own" on public.activity_log;
create policy "activity insert own" on public.activity_log for insert with check (user_id = auth.uid() and is_approved());
drop policy if exists "activity admin delete" on public.activity_log;
create policy "activity admin delete" on public.activity_log for delete using (user_id = auth.uid() and is_admin());

drop policy if exists "viewer read car_deals" on public.car_deals;
create policy "viewer read car_deals" on public.car_deals for select using (user_id = viewer_owner());
drop policy if exists "viewer read invest log" on public.partner_invest_log;
create policy "viewer read invest log" on public.partner_invest_log for select using (user_id = viewer_owner());
drop policy if exists "viewer read profit paid" on public.partner_profit_paid;
create policy "viewer read profit paid" on public.partner_profit_paid for select using (user_id = viewer_owner());
drop policy if exists "viewer read car_payments" on public.car_payments;
create policy "viewer read car_payments" on public.car_payments for select using (user_id = viewer_owner());

do $$
declare t text;
begin
  foreach t in array array['transactions','categories','car_deals','partner_investments','partner_invest_log','partner_profit_paid','partner_profit_payments','car_payments','activity_log']
  loop
    execute format('drop policy if exists "no viewer insert" on public.%I', t);
    execute format('drop policy if exists "no viewer update" on public.%I', t);
    execute format('drop policy if exists "no viewer delete" on public.%I', t);
    execute format('create policy "no viewer insert" on public.%I as restrictive for insert with check (not is_cars_viewer())', t);
    execute format('create policy "no viewer update" on public.%I as restrictive for update using (not is_cars_viewer())', t);
    execute format('create policy "no viewer delete" on public.%I as restrictive for delete using (not is_cars_viewer())', t);
  end loop;
end $$;
notify pgrst, 'reload schema';

-- =====================================================================================
-- PART 3 (Site Settings admin panel). ALREADY APPLIED to your Supabase project by Claude.
-- Keep only as a record / for a fresh project. Everyone can read (branding only), only admin can change.
-- =====================================================================================
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
drop policy if exists "settings read all" on public.app_settings;
create policy "settings read all" on public.app_settings for select to anon, authenticated using (true);
drop policy if exists "settings admin insert" on public.app_settings;
create policy "settings admin insert" on public.app_settings for insert to authenticated with check ((select public.is_admin()));
drop policy if exists "settings admin update" on public.app_settings;
create policy "settings admin update" on public.app_settings for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "settings admin delete" on public.app_settings;
create policy "settings admin delete" on public.app_settings for delete to authenticated using ((select public.is_admin()));
grant select on public.app_settings to anon, authenticated;
grant insert, update, delete on public.app_settings to authenticated;
notify pgrst, 'reload schema';

-- =====================================================================================
-- PART 4 (per-user permissions: add / edit / delete / export, hidden pages, start page).
-- ALREADY APPLIED to your Supabase project. Keep only as a record / for a fresh project.
-- profiles.perms is written only by the admin-users edge function (action set_perms).
-- =====================================================================================
alter table public.profiles add column if not exists perms jsonb not null default '{}'::jsonb;
create or replace function public.can_do(act text) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select case when perms ? act then (perms->>act)::boolean else true end
                   from public.profiles where id = auth.uid()), true) $$;
do $$
declare t text;
begin
  foreach t in array array['transactions','categories','car_deals','partner_investments','partner_invest_log','partner_profit_paid','partner_profit_payments','car_payments']
  loop
    execute format('drop policy if exists "perm add" on public.%I', t);
    execute format('drop policy if exists "perm edit" on public.%I', t);
    execute format('drop policy if exists "perm delete" on public.%I', t);
    execute format('create policy "perm add" on public.%I as restrictive for insert with check ((select public.can_do(''add'')))', t);
    execute format('create policy "perm edit" on public.%I as restrictive for update using ((select public.can_do(''edit'')))', t);
    execute format('create policy "perm delete" on public.%I as restrictive for delete using ((select public.can_do(''delete'')))', t);
  end loop;
end $$;
notify pgrst, 'reload schema';
