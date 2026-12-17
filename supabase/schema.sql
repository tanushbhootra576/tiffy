-- =====================================================================
-- Tiffy — "Your Campus. Your Food. Smarter."
-- Supabase PostgreSQL schema (19 tables, FKs, indexes, checks, RLS)
-- =====================================================================
-- Run in the Supabase SQL editor or:  supabase db reset / psql -f schema.sql
--
-- Security model
--   * Supabase Auth owns credentials (auth.users). public.users mirrors the
--     auth user with an app role: student | restaurant_partner | campus_admin.
--   * Students can read campus-wide reference data (campuses, hostels,
--     pickup points, mess menus, kitchens, menus, meal windows, published
--     demand predictions) and can only write their own votes, feedback,
--     profiles, notifications' read state and agent logs.
--   * Restaurant partners can read orders for their own kitchens and advance
--     order status (confirmed -> ready) / toggle their menu availability.
--   * Campus admins manage the directory, menus, pickup points, windows and
--     can read every order and report.
--   * pickup_tokens has RLS enabled with NO select/insert/update policy for
--     anon/authenticated: QR payloads and OTP hashes are only touched by the
--     service role and the SECURITY DEFINER verify_pickup_token() function.
--   * All money/PII writes that matter (orders, payments, pickup verification)
--     are expected to go through the Node server (service role) in production.
--
-- Everything in the seeded rows is demo data for Garden City Institute of
-- Technology. Swiggy Food / Instamart / payments are simulated in the demo.
-- =====================================================================

create extension if not exists pgcrypto;      -- gen_random_uuid(), digest(), crypt()

-- ---------------------------------------------------------------------
-- Helper: updated_at trigger
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =====================================================================
-- 1. users  (mirror of auth.users + app role)
-- =====================================================================
create table if not exists public.users (
  id           uuid primary key references auth.users (id) on delete cascade,
  role         text not null default 'student'
               check (role in ('student', 'restaurant_partner', 'campus_admin')),
  full_name    text not null default '' check (char_length(full_name) <= 120),
  phone        text check (phone is null or phone ~ '^\+?[0-9 ()-]{6,20}$'),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create trigger users_set_updated_at
before update on public.users
for each row execute function public.set_updated_at();

-- Role lookup helpers (SECURITY DEFINER so policies on other tables do not
-- recurse into users' own RLS).
create or replace function public.current_app_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select u.role from public.users u where u.id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_app_role() = 'campus_admin', false);
$$;

create or replace function public.owns_restaurant(p_restaurant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.restaurants r
    where r.id = p_restaurant_id and r.owner_user_id = auth.uid()
  );
$$;

revoke all on function public.current_app_role() from public;
revoke all on function public.is_admin() from public;
revoke all on function public.owns_restaurant(uuid) from public;
grant execute on function public.current_app_role() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.owns_restaurant(uuid) to authenticated;

-- New auth user -> public.users row. Role always starts as 'student'; an
-- admin promotes partners/admins out-of-band (service role).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, role, full_name, phone)
  values (
    new.id,
    'student',
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), ''),
    nullif(new.raw_user_meta_data ->> 'phone', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Students may edit their own name/phone but never promote themselves.
create or replace function public.guard_user_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role
     and auth.uid() is not null            -- service role (no auth.uid()) may change roles
     and not public.is_admin() then
    raise exception 'only campus admins can change roles' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger users_guard_role
before update on public.users
for each row execute function public.guard_user_role();

alter table public.users enable row level security;

drop policy if exists "users: read own or admin reads all" on public.users;
create policy "users: read own or admin reads all"
  on public.users for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "users: update own row" on public.users;
create policy "users: update own row"
  on public.users for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "users: admin manages users" on public.users;
create policy "users: admin manages users"
  on public.users for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- 2. campuses
-- =====================================================================
create table if not exists public.campuses (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (char_length(name) between 2 and 160),
  city        text not null default '',
  timezone    text not null default 'Asia/Kolkata',
  created_at  timestamptz not null default now()
);

alter table public.campuses enable row level security;

drop policy if exists "campuses: any signed-in user reads" on public.campuses;
create policy "campuses: any signed-in user reads"
  on public.campuses for select to authenticated using (true);
drop policy if exists "campuses: admin writes" on public.campuses;
create policy "campuses: admin writes"
  on public.campuses for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- 3. hostels
-- =====================================================================
create table if not exists public.hostels (
  id          uuid primary key default gen_random_uuid(),
  campus_id   uuid not null references public.campuses (id) on delete cascade,
  name        text not null check (char_length(name) between 2 and 100),
  residents   integer not null check (residents > 0 and residents <= 100000),
  gate_name   text not null default '' check (char_length(gate_name) <= 80),
  walk_min    smallint not null default 5 check (walk_min between 0 and 60),
  created_at  timestamptz not null default now(),
  unique (campus_id, name)
);

create index if not exists hostels_campus_idx on public.hostels (campus_id);

alter table public.hostels enable row level security;

drop policy if exists "hostels: signed-in read" on public.hostels;
create policy "hostels: signed-in read"
  on public.hostels for select to authenticated using (true);
drop policy if exists "hostels: admin writes" on public.hostels;
create policy "hostels: admin writes"
  on public.hostels for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- 4. student_profiles
-- =====================================================================
create table if not exists public.student_profiles (
  user_id       uuid primary key references public.users (id) on delete cascade,
  campus_id     uuid not null references public.campuses (id),
  hostel_id     uuid not null references public.hostels (id),
  year_of_study smallint check (year_of_study between 1 and 6),
  dietary_pref  text not null default 'any'
                check (dietary_pref in ('any', 'veg', 'vegan', 'jain', 'halal', 'no_beef')),
  spice_pref    text not null default 'medium'
                check (spice_pref in ('mild', 'medium', 'spicy')),
  notif_orders  boolean not null default true,
  notif_windows boolean not null default true,
  notif_votes   boolean not null default false,
  onboarded_at  timestamptz,
  updated_at    timestamptz not null default now()
);

create index if not exists student_profiles_campus_hostel_idx
  on public.student_profiles (campus_id, hostel_id);

create trigger student_profiles_set_updated_at
before update on public.student_profiles
for each row execute function public.set_updated_at();

alter table public.student_profiles enable row level security;

drop policy if exists "student_profiles: own read" on public.student_profiles;
create policy "student_profiles: own read"
  on public.student_profiles for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "student_profiles: own insert" on public.student_profiles;
create policy "student_profiles: own insert"
  on public.student_profiles for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "student_profiles: own update" on public.student_profiles;
create policy "student_profiles: own update"
  on public.student_profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "student_profiles: admin manages" on public.student_profiles;
create policy "student_profiles: admin manages"
  on public.student_profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- 5. pickup_locations  (CampusDrop points)
-- =====================================================================
create table if not exists public.pickup_locations (
  id           uuid primary key default gen_random_uuid(),
  campus_id    uuid not null references public.campuses (id) on delete cascade,
  name         text not null check (char_length(name) between 2 and 120),
  gate_name    text not null default '',
  landmark     text not null default '',
  capacity     integer not null default 40 check (capacity between 0 and 1000),
  is_open      boolean not null default true,
  instructions text not null default '',
  created_at   timestamptz not null default now(),
  unique (campus_id, name)
);

create index if not exists pickup_locations_campus_open_idx
  on public.pickup_locations (campus_id, is_open);

alter table public.pickup_locations enable row level security;

drop policy if exists "pickup_locations: signed-in read" on public.pickup_locations;
create policy "pickup_locations: signed-in read"
  on public.pickup_locations for select to authenticated using (true);
drop policy if exists "pickup_locations: admin writes" on public.pickup_locations;
create policy "pickup_locations: admin writes"
  on public.pickup_locations for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- 6. restaurants  (campus kitchens + simulated Instamart storefront)
-- =====================================================================
create table if not exists public.restaurants (
  id                uuid primary key default gen_random_uuid(),
  campus_id         uuid not null references public.campuses (id) on delete cascade,
  owner_user_id     uuid references public.users (id) on delete set null,
  name              text not null check (char_length(name) between 2 and 120),
  cuisine           text not null default '',
  kind              text not null default 'food' check (kind in ('food', 'instamart')),
  rating            numeric(2, 1) not null default 4.5 check (rating between 0 and 5),
  prep_min          smallint not null default 10 check (prep_min between 1 and 120),
  capacity          integer not null default 40 check (capacity >= 0),
  capacity_accepted boolean not null default true,
  is_active         boolean not null default true,
  created_at        timestamptz not null default now(),
  unique (campus_id, name)
);

create index if not exists restaurants_campus_kind_idx on public.restaurants (campus_id, kind, is_active);
create index if not exists restaurants_owner_idx on public.restaurants (owner_user_id);

alter table public.restaurants enable row level security;

drop policy if exists "restaurants: signed-in read" on public.restaurants;
create policy "restaurants: signed-in read"
  on public.restaurants for select to authenticated using (true);

drop policy if exists "restaurants: admin writes" on public.restaurants;
create policy "restaurants: admin writes"
  on public.restaurants for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "restaurants: partner updates own kitchen" on public.restaurants;
create policy "restaurants: partner updates own kitchen"
  on public.restaurants for update to authenticated
  using (owner_user_id = auth.uid()) with check (owner_user_id = auth.uid());

-- =====================================================================
-- 7. menu_items  (restaurant dishes)
-- =====================================================================
create table if not exists public.menu_items (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  name          text not null check (char_length(name) between 2 and 120),
  description   text not null default '',
  price         numeric(10, 2) not null check (price >= 0 and price <= 100000),
  category      text not null default 'main' check (category in ('main', 'combo', 'drink', 'dessert')),
  is_veg        boolean not null default true,
  prep_min      smallint not null default 8 check (prep_min between 1 and 120),
  tags          text[] not null default '{}',
  is_available  boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (restaurant_id, name)
);

create index if not exists menu_items_restaurant_available_idx
  on public.menu_items (restaurant_id, is_available);

create trigger menu_items_set_updated_at
before update on public.menu_items
for each row execute function public.set_updated_at();

alter table public.menu_items enable row level security;

drop policy if exists "menu_items: signed-in read" on public.menu_items;
create policy "menu_items: signed-in read"
  on public.menu_items for select to authenticated using (true);

drop policy if exists "menu_items: admin writes" on public.menu_items;
create policy "menu_items: admin writes"
  on public.menu_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "menu_items: partner inserts own kitchen items" on public.menu_items;
create policy "menu_items: partner inserts own kitchen items"
  on public.menu_items for insert to authenticated
  with check (public.owns_restaurant(restaurant_id));

drop policy if exists "menu_items: partner updates own kitchen items" on public.menu_items;
create policy "menu_items: partner updates own kitchen items"
  on public.menu_items for update to authenticated
  using (public.owns_restaurant(restaurant_id)) with check (public.owns_restaurant(restaurant_id));

drop policy if exists "menu_items: partner deletes own kitchen items" on public.menu_items;
create policy "menu_items: partner deletes own kitchen items"
  on public.menu_items for delete to authenticated
  using (public.owns_restaurant(restaurant_id));

-- =====================================================================
-- 8. mess_menus  (daily board; hostel_id null = campus-wide)
-- =====================================================================
create table if not exists public.mess_menus (
  id          uuid primary key default gen_random_uuid(),
  campus_id   uuid not null references public.campuses (id) on delete cascade,
  hostel_id   uuid references public.hostels (id) on delete cascade,
  meal_date   date not null,
  meal        text not null check (meal in ('breakfast', 'lunch', 'snacks', 'dinner')),
  dishes      jsonb not null default '[]'::jsonb
              check (jsonb_typeof(dishes) = 'array' and jsonb_array_length(dishes) <= 40),
  source      text not null default 'manual' check (source in ('manual', 'ocr', 'seed')),
  is_published boolean not null default true,
  created_by  uuid references public.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique nulls not distinct (campus_id, hostel_id, meal_date, meal)
);

create index if not exists mess_menus_campus_date_idx on public.mess_menus (campus_id, meal_date desc);

create trigger mess_menus_set_updated_at
before update on public.mess_menus
for each row execute function public.set_updated_at();

alter table public.mess_menus enable row level security;

drop policy if exists "mess_menus: read published or admin" on public.mess_menus;
create policy "mess_menus: read published or admin"
  on public.mess_menus for select to authenticated
  using (is_published or public.is_admin());

drop policy if exists "mess_menus: admin writes" on public.mess_menus;
create policy "mess_menus: admin writes"
  on public.mess_menus for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- 9. meal_votes  (Mess Pulse: eat / skip / unsure, one per student per meal)
-- =====================================================================
create table if not exists public.meal_votes (
  id         bigint generated always as identity primary key,
  campus_id  uuid not null references public.campuses (id) on delete cascade,
  user_id    uuid not null references public.users (id) on delete cascade,
  hostel_id  uuid not null references public.hostels (id) on delete cascade,
  meal_date  date not null,
  meal       text not null check (meal in ('breakfast', 'lunch', 'snacks', 'dinner')),
  choice     text not null check (choice in ('eat', 'skip', 'unsure')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, meal_date, meal)
);

create index if not exists meal_votes_tally_idx on public.meal_votes (campus_id, meal_date, meal, choice);
create index if not exists meal_votes_hostel_idx on public.meal_votes (hostel_id, meal_date, meal);

create trigger meal_votes_set_updated_at
before update on public.meal_votes
for each row execute function public.set_updated_at();

alter table public.meal_votes enable row level security;

drop policy if exists "meal_votes: read own or admin" on public.meal_votes;
create policy "meal_votes: read own or admin"
  on public.meal_votes for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "meal_votes: student inserts own vote" on public.meal_votes;
create policy "meal_votes: student inserts own vote"
  on public.meal_votes for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "meal_votes: student updates own vote" on public.meal_votes;
create policy "meal_votes: student updates own vote"
  on public.meal_votes for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "meal_votes: admin reads all and deletes" on public.meal_votes;
create policy "meal_votes: admin reads all and deletes"
  on public.meal_votes for delete to authenticated using (public.is_admin());

-- Aggregate vote tallies for any signed-in student (never exposes who voted).
create or replace function public.get_meal_vote_tally(
  p_campus_id uuid,
  p_meal_date date,
  p_meal text,
  p_hostel_id uuid default null
)
returns table (eat integer, skip integer, unsure integer, total integer, skip_share numeric)
language sql
stable
security definer
set search_path = public
as $$
  with t as (
    select
      count(*) filter (where v.choice = 'eat')    as eat,
      count(*) filter (where v.choice = 'skip')   as skip,
      count(*) filter (where v.choice = 'unsure') as unsure,
      count(*)                                    as total
    from public.meal_votes v
    where v.campus_id = p_campus_id
      and v.meal_date = p_meal_date
      and v.meal = p_meal
      and (p_hostel_id is null or v.hostel_id = p_hostel_id)
      and auth.uid() is not null
  )
  select t.eat::integer, t.skip::integer, t.unsure::integer, t.total::integer,
         case when t.total = 0 then 0 else round(t.skip::numeric / t.total, 3) end
  from t;
$$;

revoke all on function public.get_meal_vote_tally(uuid, date, text, uuid) from public;
grant execute on function public.get_meal_vote_tally(uuid, date, text, uuid) to authenticated;

-- =====================================================================
-- 10. meal_feedback
-- =====================================================================
create table if not exists public.meal_feedback (
  id            uuid primary key default gen_random_uuid(),
  campus_id     uuid not null references public.campuses (id) on delete cascade,
  user_id       uuid not null references public.users (id) on delete cascade,
  hostel_id     uuid not null references public.hostels (id) on delete cascade,
  meal_date     date not null default current_date,
  meal          text not null check (meal in ('breakfast', 'lunch', 'snacks', 'dinner')),
  dish          text check (dish is null or char_length(dish) <= 120),
  taste         numeric(3, 2) not null check (taste between -1 and 1),
  variety       numeric(3, 2) not null check (variety between -1 and 1),
  temperature   numeric(3, 2) not null check (temperature between -1 and 1),
  comment       text not null default '' check (char_length(comment) <= 600),
  created_at    timestamptz not null default now()
);

create index if not exists meal_feedback_meal_idx on public.meal_feedback (campus_id, meal_date desc, meal);
create index if not exists meal_feedback_hostel_idx on public.meal_feedback (hostel_id, meal, created_at desc);
create index if not exists meal_feedback_user_idx on public.meal_feedback (user_id);

alter table public.meal_feedback enable row level security;

drop policy if exists "meal_feedback: read own or admin" on public.meal_feedback;
create policy "meal_feedback: read own or admin"
  on public.meal_feedback for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "meal_feedback: student inserts own feedback" on public.meal_feedback;
create policy "meal_feedback: student inserts own feedback"
  on public.meal_feedback for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "meal_feedback: admin reads and moderates" on public.meal_feedback;
create policy "meal_feedback: admin reads and moderates"
  on public.meal_feedback for delete to authenticated using (public.is_admin());

-- =====================================================================
-- 11. demand_predictions
-- =====================================================================
create table if not exists public.demand_predictions (
  id                    uuid primary key default gen_random_uuid(),
  campus_id             uuid not null references public.campuses (id) on delete cascade,
  hostel_id             uuid references public.hostels (id) on delete cascade, -- null = campus-wide
  prediction_date       date not null,
  meal                  text not null check (meal in ('breakfast', 'lunch', 'snacks', 'dinner')),
  skip_risk             numeric(4, 3) not null check (skip_risk between 0 and 1),
  risk_low              numeric(4, 3) not null check (risk_low between 0 and 1),
  risk_high             numeric(4, 3) not null check (risk_high between 0 and 1),
  expected_skips        integer not null check (expected_skips >= 0),
  alternative_orders    integer not null check (alternative_orders >= 0),
  recommended_capacity  integer not null check (recommended_capacity >= 0),
  drivers               jsonb not null default '[]'::jsonb check (jsonb_typeof(drivers) = 'array'),
  model_version         text not null default 'forecast-v1',
  generated_at          timestamptz not null default now(),
  check (risk_low <= skip_risk and skip_risk <= risk_high),
  unique nulls not distinct (campus_id, hostel_id, prediction_date, meal, model_version)
);

create index if not exists demand_predictions_lookup_idx
  on public.demand_predictions (campus_id, prediction_date desc, meal);

alter table public.demand_predictions enable row level security;

drop policy if exists "demand_predictions: signed-in read" on public.demand_predictions;
create policy "demand_predictions: signed-in read"
  on public.demand_predictions for select to authenticated using (true);

drop policy if exists "demand_predictions: admin writes" on public.demand_predictions;
create policy "demand_predictions: admin writes"
  on public.demand_predictions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- 12. meal_windows  (Smart Meal Windows)
-- =====================================================================
create table if not exists public.meal_windows (
  id            uuid primary key default gen_random_uuid(),
  campus_id     uuid not null references public.campuses (id) on delete cascade,
  meal_date     date not null,
  meal          text not null check (meal in ('breakfast', 'lunch', 'snacks', 'dinner')),
  label         text not null default '',
  opens_at      time not null,
  closes_at     time not null,
  service_at    time not null,
  capacity      integer not null check (capacity between 1 and 5000),
  price_ceiling numeric(10, 2) not null default 120 check (price_ceiling >= 0),
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (closes_at > opens_at),
  unique (campus_id, meal_date, meal)
);

create index if not exists meal_windows_campus_date_idx on public.meal_windows (campus_id, meal_date, opens_at);

create trigger meal_windows_set_updated_at
before update on public.meal_windows
for each row execute function public.set_updated_at();

alter table public.meal_windows enable row level security;

drop policy if exists "meal_windows: signed-in read" on public.meal_windows;
create policy "meal_windows: signed-in read"
  on public.meal_windows for select to authenticated using (true);

drop policy if exists "meal_windows: admin writes" on public.meal_windows;
create policy "meal_windows: admin writes"
  on public.meal_windows for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- 13. orders
-- =====================================================================
create table if not exists public.orders (
  id                 uuid primary key default gen_random_uuid(),
  short_code         text not null unique check (short_code ~ '^MM-[0-9]{4,}$'),
  campus_id          uuid not null references public.campuses (id),
  user_id            uuid not null references public.users (id),
  restaurant_id      uuid not null references public.restaurants (id),
  meal_window_id     uuid references public.meal_windows (id) on delete set null,
  pickup_location_id uuid references public.pickup_locations (id) on delete set null,
  channel            text not null check (channel in ('window', 'swiggy_food', 'instamart')),
  status             text not null default 'confirmed'
                     check (status in ('confirmed', 'ready', 'in_wave', 'completed', 'cancelled')),
  window_label       text not null default '',
  item_total         numeric(10, 2) not null check (item_total >= 0),
  delivery_fee       numeric(10, 2) not null default 0 check (delivery_fee >= 0),
  packaging_fee      numeric(10, 2) not null default 0 check (packaging_fee >= 0),
  gst                numeric(10, 2) not null default 0 check (gst >= 0),
  total              numeric(10, 2) not null check (total >= 0),
  currency           char(3) not null default 'INR',
  client_key         text not null check (char_length(client_key) between 8 and 128),
  is_simulated       boolean not null default true,
  placed_at          timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  -- Prevents double-submit / duplicate orders from the same student.
  unique (user_id, client_key),
  check (total = item_total + delivery_fee + packaging_fee + gst)
);

create index if not exists orders_user_placed_idx on public.orders (user_id, placed_at desc);
create index if not exists orders_restaurant_status_idx on public.orders (restaurant_id, status);
create index if not exists orders_campus_placed_idx on public.orders (campus_id, placed_at desc);
create index if not exists orders_window_idx on public.orders (meal_window_id) where meal_window_id is not null;

create trigger orders_set_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

-- Financial fields are immutable after insert; status only moves forward.
-- (auth.uid() is null for the service role / SQL editor, which bypasses this.)
create or replace function public.guard_order_update()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if new.user_id is distinct from old.user_id
     or new.campus_id is distinct from old.campus_id
     or new.restaurant_id is distinct from old.restaurant_id
     or new.channel is distinct from old.channel
     or new.client_key is distinct from old.client_key
     or new.item_total is distinct from old.item_total
     or new.delivery_fee is distinct from old.delivery_fee
     or new.packaging_fee is distinct from old.packaging_fee
     or new.gst is distinct from old.gst
     or new.total is distinct from old.total
     or new.short_code is distinct from old.short_code then
    raise exception 'order financial and identity fields are immutable' using errcode = '42501';
  end if;
  if new.status is distinct from old.status then
    if not (
      (old.status = 'confirmed' and new.status in ('ready', 'cancelled'))
      or (old.status = 'ready' and new.status in ('in_wave', 'cancelled'))
      or (old.status = 'in_wave' and new.status = 'completed')
    ) and not public.is_admin() then
      raise exception 'invalid order status transition % -> %', old.status, new.status using errcode = '22023';
    end if;
  end if;
  return new;
end;
$$;

create trigger orders_guard_update
before update on public.orders
for each row execute function public.guard_order_update();

alter table public.orders enable row level security;

drop policy if exists "orders: read own, kitchen partner, admin" on public.orders;
create policy "orders: read own, kitchen partner, admin"
  on public.orders for select to authenticated
  using (user_id = auth.uid() or public.owns_restaurant(restaurant_id) or public.is_admin());

-- Orders are normally created by the server after payment verification, but a
-- signed-in student may insert their own order row (RLS cannot verify payment;
-- the server/checkout flow is the trusted path and payment_records is the
-- authoritative receipt).
drop policy if exists "orders: student inserts own order" on public.orders;
create policy "orders: student inserts own order"
  on public.orders for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "orders: partner advances kitchen orders" on public.orders;
create policy "orders: partner advances kitchen orders"
  on public.orders for update to authenticated
  using (public.owns_restaurant(restaurant_id)) with check (public.owns_restaurant(restaurant_id));

drop policy if exists "orders: student cancels own confirmed order" on public.orders;
create policy "orders: student cancels own confirmed order"
  on public.orders for update to authenticated
  using (user_id = auth.uid() and status in ('confirmed', 'ready'))
  with check (user_id = auth.uid() and status in ('confirmed', 'ready', 'cancelled'));

drop policy if exists "orders: admin manages all" on public.orders;
create policy "orders: admin manages all"
  on public.orders for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- 14. order_items
-- =====================================================================
create table if not exists public.order_items (
  id             uuid primary key default gen_random_uuid(),
  order_id       uuid not null references public.orders (id) on delete cascade,
  menu_item_id   uuid references public.menu_items (id) on delete set null,
  name_snapshot  text not null check (char_length(name_snapshot) between 1 and 120),
  unit_price     numeric(10, 2) not null check (unit_price >= 0),
  qty            smallint not null check (qty between 1 and 10),
  line_total     numeric(10, 2) generated always as (unit_price * qty) stored
);

create index if not exists order_items_order_idx on public.order_items (order_id);
create index if not exists order_items_menu_item_idx on public.order_items (menu_item_id);

alter table public.order_items enable row level security;

drop policy if exists "order_items: visible with parent order" on public.order_items;
create policy "order_items: visible with parent order"
  on public.order_items for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and (o.user_id = auth.uid() or public.owns_restaurant(o.restaurant_id) or public.is_admin())
    )
  );

drop policy if exists "order_items: student inserts lines of own order" on public.order_items;
create policy "order_items: student inserts lines of own order"
  on public.order_items for insert to authenticated
  with check (exists (select 1 from public.orders o where o.id = order_items.order_id and o.user_id = auth.uid()));

drop policy if exists "order_items: admin manages" on public.order_items;
create policy "order_items: admin manages"
  on public.order_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- 15. payment_records
-- =====================================================================
create table if not exists public.payment_records (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid unique references public.orders (id) on delete set null,
  user_id          uuid not null references public.users (id) on delete cascade,
  provider         text not null default 'mock' check (provider in ('mock', 'razorpay', 'swiggy', 'instamart')),
  method           text not null default 'UPI' check (method in ('UPI', 'Campus wallet', 'Card')),
  amount           numeric(10, 2) not null check (amount > 0),
  currency         char(3) not null default 'INR',
  status           text not null default 'pending'
                   check (status in ('pending', 'paid', 'failed', 'refunded')),
  provider_txn_id  text,
  idempotency_key  text not null check (char_length(idempotency_key) between 6 and 128),
  is_simulated     boolean not null default true,
  created_at       timestamptz not null default now(),
  paid_at          timestamptz,
  -- A paid / refunded record must carry a provider transaction id and timestamp.
  check (status in ('pending', 'failed') or (provider_txn_id is not null and paid_at is not null)),
  unique (user_id, idempotency_key),
  unique (provider, provider_txn_id)
);

create index if not exists payment_records_user_idx on public.payment_records (user_id, created_at desc);
create index if not exists payment_records_order_idx on public.payment_records (order_id);

alter table public.payment_records enable row level security;

-- Students see their own receipts; only the server (service role) or admins
-- create or confirm payments, so clients can never mark a payment as paid.
drop policy if exists "payment_records: student reads own receipts" on public.payment_records;
create policy "payment_records: student reads own receipts"
  on public.payment_records for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "payment_records: admin manages" on public.payment_records;
create policy "payment_records: admin manages"
  on public.payment_records for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- 16. delivery_waves  (CampusDrop dispatch batches)
-- =====================================================================
create table if not exists public.delivery_waves (
  id                 uuid primary key default gen_random_uuid(),
  campus_id          uuid not null references public.campuses (id) on delete cascade,
  pickup_location_id uuid not null references public.pickup_locations (id) on delete cascade,
  meal_window_id     uuid references public.meal_windows (id) on delete set null,
  wave_label         text not null check (char_length(wave_label) between 1 and 80),
  scheduled_at       timestamptz not null,
  dispatched_at      timestamptz,
  status             text not null default 'planned'
                     check (status in ('planned', 'dispatched', 'completed', 'cancelled')),
  capacity           integer not null default 40 check (capacity between 0 and 2000),
  created_at         timestamptz not null default now(),
  check (status <> 'dispatched' or dispatched_at is not null)
);

create index if not exists delivery_waves_campus_idx
  on public.delivery_waves (campus_id, scheduled_at desc);
create index if not exists delivery_waves_pickup_idx
  on public.delivery_waves (pickup_location_id, status);

alter table public.delivery_waves enable row level security;

drop policy if exists "delivery_waves: signed-in read" on public.delivery_waves;
create policy "delivery_waves: signed-in read"
  on public.delivery_waves for select to authenticated using (true);
drop policy if exists "delivery_waves: admin writes" on public.delivery_waves;
create policy "delivery_waves: admin writes"
  on public.delivery_waves for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- 17. pickup_tokens  (single-use CampusDrop QR + hashed OTP)
-- =====================================================================
-- No RLS policies on purpose: QR payloads and OTP hashes must never be
-- readable by browser clients. Access is service-role only, plus the
-- SECURITY DEFINER RPCs below.
create table if not exists public.pickup_tokens (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null unique references public.orders (id) on delete cascade,
  wave_id     uuid references public.delivery_waves (id) on delete set null,
  qr_payload  text not null unique check (char_length(qr_payload) between 16 and 256),
  otp_hash    text not null check (char_length(otp_hash) >= 32),
  expires_at  timestamptz not null default (now() + interval '6 hours'),
  used_at     timestamptz,
  attempts    smallint not null default 0 check (attempts between 0 and 5),
  created_at  timestamptz not null default now()
);

create index if not exists pickup_tokens_wave_idx on public.pickup_tokens (wave_id);

create or replace function public.pickup_token_digest(p_value text)
returns text
language sql
immutable
as $$
  select encode(digest(p_value, 'sha256'), 'hex');
$$;

alter table public.pickup_tokens enable row level security;
revoke all on table public.pickup_tokens from anon, authenticated;

-- Atomically verify a pass at the CampusDrop desk.
--   * order must exist, be 'in_wave', and not expired
--   * token must be unused, attempts must not be exhausted
--   * QR payload and/or OTP (hashed) must match; wrong values burn an attempt
--   * success is single-use: sets used_at + completed in the same statement
create or replace function public.verify_pickup_token(
  p_order_code text,
  p_qr text default null,
  p_otp text default null
)
returns table (ok boolean, error_code text, order_code text, order_status text, verified_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order  public.orders%rowtype;
  v_token  public.pickup_tokens%rowtype;
  v_now    timestamptz := now();
  v_qr_ok  boolean;
  v_otp_ok boolean;
begin
  select * into v_order from public.orders where short_code = p_order_code for update;
  if not found then
    return query select false, 'ORDER_NOT_FOUND', p_order_code, null::text, null::timestamptz;
    return;
  end if;

  select * into v_token from public.pickup_tokens where order_id = v_order.id for update;
  if not found then
    return query select false, 'TOKEN_NOT_FOUND', v_order.short_code, v_order.status, null::timestamptz;
    return;
  end if;

  if v_token.used_at is not null then
    return query select false, 'TOKEN_USED', v_order.short_code, v_order.status, v_token.used_at;
    return;
  end if;
  if v_order.status = 'cancelled' then
    return query select false, 'ORDER_CANCELLED', v_order.short_code, v_order.status, null::timestamptz;
    return;
  end if;
  if v_order.status <> 'in_wave' then
    return query select false, 'NOT_IN_WAVE', v_order.short_code, v_order.status, null::timestamptz;
    return;
  end if;
  if v_token.expires_at < v_now then
    return query select false, 'TOKEN_EXPIRED', v_order.short_code, v_order.status, null::timestamptz;
    return;
  end if;
  if v_token.attempts >= 5 then
    return query select false, 'TOO_MANY_ATTEMPTS', v_order.short_code, v_order.status, null::timestamptz;
    return;
  end if;
  if coalesce(p_qr, '') = '' and coalesce(p_otp, '') = '' then
    return query select false, 'TOKEN_REQUIRED', v_order.short_code, v_order.status, null::timestamptz;
    return;
  end if;

  -- If both QR and OTP are supplied, both must match. If only one is supplied, it must match.
  v_qr_ok  := coalesce(p_qr, '') <> '' and v_token.qr_payload = p_qr;
  v_otp_ok := coalesce(p_otp, '') <> '' and v_token.otp_hash = public.pickup_token_digest(p_otp);

  if not ((coalesce(p_qr, '') = '' or v_qr_ok) and (coalesce(p_otp, '') = '' or v_otp_ok) and (v_qr_ok or v_otp_ok)) then
    update public.pickup_tokens set attempts = attempts + 1 where id = v_token.id;
    return query select false, 'INVALID_TOKEN', v_order.short_code, v_order.status, null::timestamptz;
    return;
  end if;

  -- Single use: the used_at guard makes a concurrent second call fail TOKEN_USED.
  update public.pickup_tokens set used_at = v_now where id = v_token.id and used_at is null;
  if not found then
    return query select false, 'TOKEN_USED', v_order.short_code, v_order.status, null::timestamptz;
    return;
  end if;
  update public.orders set status = 'completed' where id = v_order.id;
  return query select true, null::text, v_order.short_code, 'completed'::text, v_now;
end;
$$;

revoke all on function public.verify_pickup_token(text, text, text) from public;
-- Only the server (service role) or a campus admin's server-side call should
-- verify passes; anon/authenticated get no execute grant by default.
grant execute on function public.verify_pickup_token(text, text, text) to service_role;

-- =====================================================================
-- 18. notifications
-- =====================================================================
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users (id) on delete cascade,
  campus_id  uuid references public.campuses (id) on delete cascade,
  kind       text not null default 'system' check (kind in ('order', 'pickup', 'vote', 'window', 'system')),
  title      text not null check (char_length(title) between 1 and 140),
  body       text not null default '' check (char_length(body) <= 600),
  link       text check (link is null or link ~ '^#/'),
  read_at    timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
create index if not exists notifications_unread_idx on public.notifications (user_id) where read_at is null;

alter table public.notifications enable row level security;

drop policy if exists "notifications: student reads own" on public.notifications;
create policy "notifications: student reads own"
  on public.notifications for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "notifications: student marks own read" on public.notifications;
create policy "notifications: student marks own read"
  on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "notifications: admin manages" on public.notifications;
create policy "notifications: admin manages"
  on public.notifications for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- 19. agent_activity_logs
-- =====================================================================
create table if not exists public.agent_activity_logs (
  id              bigint generated always as identity primary key,
  user_id         uuid references public.users (id) on delete set null,
  campus_id       uuid references public.campuses (id) on delete cascade,
  session_id      text not null default '',
  engine          text not null default 'local'
                  check (engine in ('local', 'openai-agents-sdk', 'local-fallback')),
  student_message text not null default '' check (char_length(student_message) <= 1000),
  tools_used      jsonb not null default '[]'::jsonb check (jsonb_typeof(tools_used) = 'array'),
  reply_summary   text not null default '' check (char_length(reply_summary) <= 1000),
  confirmation_id text,
  confirmed_at    timestamptz,
  is_simulated    boolean not null default true,
  created_at      timestamptz not null default now()
);

create index if not exists agent_logs_user_idx on public.agent_activity_logs (user_id, created_at desc);
create index if not exists agent_logs_campus_idx on public.agent_activity_logs (campus_id, created_at desc);

alter table public.agent_activity_logs enable row level security;

drop policy if exists "agent_logs: student reads own" on public.agent_activity_logs;
create policy "agent_logs: student reads own"
  on public.agent_activity_logs for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "agent_logs: student inserts own" on public.agent_activity_logs;
create policy "agent_logs: student inserts own"
  on public.agent_activity_logs for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "agent_logs: admin reads all" on public.agent_activity_logs;
create policy "agent_logs: admin reads all"
  on public.agent_activity_logs for select to authenticated
  using (public.is_admin());

-- =====================================================================
-- Demo seed — Garden City Institute of Technology (simulated data)
-- Fixed UUIDs keep the seed consistent with the web demo / server seed.
-- =====================================================================
insert into public.campuses (id, name, city, timezone) values
  ('00000000-0000-4000-8000-000000000001', 'Garden City Institute of Technology', 'Bengaluru', 'Asia/Kolkata')
on conflict (id) do nothing;

insert into public.hostels (id, campus_id, name, residents, gate_name, walk_min) values
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'Kaveri Hostel',  260, 'North Gate', 3),
  ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'Krishna Hostel', 220, 'North Gate', 4),
  ('10000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'Narmada Hostel', 190, 'North Gate', 5),
  ('10000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000001', 'Godavari Hostel', 240, 'South Gate', 3),
  ('10000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000001', 'Yamuna Hostel',  170, 'South Gate', 4),
  ('10000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000001', 'Tunga Hostel',   120, 'South Gate', 6)
on conflict (id) do nothing;

insert into public.pickup_locations (id, campus_id, name, gate_name, landmark, capacity, is_open, instructions) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'North Gate window', 'North Gate', 'Next to the library lawn', 60, true, 'Look for the orange Tiffy board beside the security desk.'),
  ('50000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'South Gate kiosk', 'South Gate', 'Beside the sports complex', 40, true, 'Kiosk is on the sports-complex side of the gate.'),
  ('50000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'Library porch lockers', 'North Gate', 'Under the library portico', 24, true, 'Instamart orders are kept in the locker bay; scan the pass at the locker screen.')
on conflict (id) do nothing;

insert into public.restaurants (id, campus_id, name, cuisine, kind, rating, prep_min, capacity, capacity_accepted) values
  ('40000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'Amma''s Kitchen', 'South Indian tiffins', 'food', 4.6, 8, 60, true),
  ('40000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'The Roll Room', 'Kathis and wraps', 'food', 4.3, 9, 50, true),
  ('40000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'Bowl & Byte', 'Rice bowls', 'food', 4.5, 11, 45, true),
  ('40000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000001', 'Campus Instamart (simulated)', 'Groceries in 10 min', 'instamart', 4.6, 10, 40, true)
on conflict (id) do nothing;

insert into public.menu_items (id, restaurant_id, name, price, category, is_veg, prep_min, tags, is_available) values
  ('a1010000-0000-4000-8000-000000000101', '40000000-0000-4000-8000-000000000001', 'Ghee Podi Dosa', 89, 'main', true, 10, array['Bestseller', 'Crisp'], true),
  ('a1020000-0000-4000-8000-000000000102', '40000000-0000-4000-8000-000000000001', 'Curd Rice Bowl', 79, 'main', true, 6, array['Light', 'Cooling'], true),
  ('a1030000-0000-4000-8000-000000000103', '40000000-0000-4000-8000-000000000001', 'Lemon Rice Combo', 99, 'main', true, 9, array['Combo', 'Zesty'], true),
  ('a1040000-0000-4000-8000-000000000104', '40000000-0000-4000-8000-000000000001', 'Filter Coffee', 25, 'drink', true, 2, array['Brewed fresh'], true),
  ('a1050000-0000-4000-8000-000000000105', '40000000-0000-4000-8000-000000000001', 'Mini Tiffin Combo', 129, 'combo', true, 12, array['Campus combo', 'Dosa + idli + coffee'], true),
  ('a1060000-0000-4000-8000-000000000106', '40000000-0000-4000-8000-000000000001', 'Dosa & Filter Coffee Combo', 105, 'combo', true, 11, array['Campus combo', 'Save ₹9'], true),
  ('a2010000-0000-4000-8000-000000000201', '40000000-0000-4000-8000-000000000002', 'Paneer Tikka Roll', 95, 'main', true, 8, array['Bestseller', 'Smoky'], true),
  ('a2020000-0000-4000-8000-000000000202', '40000000-0000-4000-8000-000000000002', 'Aloo Cheese Roll', 85, 'main', true, 7, array['Cheesy'], true),
  ('a2030000-0000-4000-8000-000000000203', '40000000-0000-4000-8000-000000000002', 'Chicken Malai Roll', 109, 'main', false, 9, array['Chef''s pick'], false),
  ('a2040000-0000-4000-8000-000000000204', '40000000-0000-4000-8000-000000000002', 'Masala Lemonade', 25, 'drink', true, 2, array['Chilled'], true),
  ('a2050000-0000-4000-8000-000000000205', '40000000-0000-4000-8000-000000000002', 'Two Roll Campus Combo', 169, 'combo', true, 13, array['Campus combo', 'Pick any two rolls'], true),
  ('a3010000-0000-4000-8000-000000000301', '40000000-0000-4000-8000-000000000003', 'Rajma Rice Bowl', 95, 'main', true, 10, array['Home-style', 'Bestseller'], true),
  ('a3020000-0000-4000-8000-000000000302', '40000000-0000-4000-8000-000000000003', 'Paneer Makhani Bowl', 105, 'main', true, 11, array['Rich'], true),
  ('a3030000-0000-4000-8000-000000000303', '40000000-0000-4000-8000-000000000003', 'Veg Pulao Bowl', 89, 'main', true, 9, array['Mild'], true),
  ('a3040000-0000-4000-8000-000000000304', '40000000-0000-4000-8000-000000000003', 'Gulab Jamun (2 pc)', 25, 'dessert', true, 2, array['Warm'], true),
  ('a3050000-0000-4000-8000-000000000305', '40000000-0000-4000-8000-000000000003', 'Bowl + Jamun Combo', 119, 'combo', true, 12, array['Campus combo', 'Save ₹11'], true)
on conflict (id) do nothing;

-- Meal windows for the demo date (Tue 15 Dec 2026).
insert into public.meal_windows (id, campus_id, meal_date, meal, label, opens_at, closes_at, service_at, capacity, price_ceiling) values
  ('60000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', '2026-12-15', 'breakfast', 'Breakfast window', '07:40', '08:20', '08:30', 60, 70),
  ('60000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', '2026-12-15', 'lunch',     'Lunch window',     '11:30', '12:15', '12:30', 120, 120),
  ('60000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', '2026-12-15', 'snacks',    'Snacks window',    '16:30', '17:10', '17:20', 80, 80),
  ('60000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000001', '2026-12-15', 'dinner',    'Dinner window',    '19:30', '20:10', '20:20', 140, 130)
on conflict (id) do nothing;

-- Campus-wide mess board for the demo date (hostel_id null = all hostels).
insert into public.mess_menus (id, campus_id, hostel_id, meal_date, meal, dishes, source) values
  ('70000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', null, '2026-12-15', 'breakfast', '["Poha","Boiled Egg","Banana","Tea"]'::jsonb, 'seed'),
  ('70000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', null, '2026-12-15', 'lunch',     '["Dal Rice","Steamed Rice","Aloo Sabzi","Roti","Curd"]'::jsonb, 'seed'),
  ('70000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', null, '2026-12-15', 'snacks',    '["Samosa","Chai"]'::jsonb, 'seed'),
  ('70000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000001', null, '2026-12-15', 'dinner',    '["Paneer Butter Masala","Roti","Jeera Rice","Salad"]'::jsonb, 'seed')
on conflict (id) do nothing;

-- Sample campus-wide demand predictions for lunch and dinner on the demo date.
insert into public.demand_predictions
  (campus_id, hostel_id, prediction_date, meal, skip_risk, risk_low, risk_high, expected_skips, alternative_orders, recommended_capacity, drivers, model_version)
values
  ('00000000-0000-4000-8000-000000000001', null, '2026-12-15', 'lunch',  0.385, 0.325, 0.445, 462, 157, 181, '[{"label":"Mess attendance trend for lunch","pts":27,"kind":"attendance"},{"label":"Dal Rice repeated from yesterday","pts":6,"kind":"menu"}]'::jsonb, 'forecast-v1'),
  ('00000000-0000-4000-8000-000000000001', null, '2026-12-15', 'dinner', 0.290, 0.230, 0.350, 348, 118, 136, '[{"label":"Mess attendance trend for dinner","pts":23,"kind":"attendance"}]'::jsonb, 'forecast-v1')
on conflict do nothing;

-- =====================================================================
-- Grants (Supabase default privileges already grant table access to
-- anon/authenticated; RLS is what restricts rows. Lock down pickup_tokens
-- explicitly, which has no policies.)
-- =====================================================================
grant select, insert, update, delete on
  public.users, public.campuses, public.hostels, public.student_profiles, public.pickup_locations,
  public.restaurants, public.menu_items, public.mess_menus, public.meal_votes, public.meal_feedback,
  public.demand_predictions, public.meal_windows, public.orders, public.order_items, public.payment_records,
  public.delivery_waves, public.notifications, public.agent_activity_logs
  to authenticated;

grant usage, select on all sequences in schema public to authenticated;
revoke all on table public.pickup_tokens from anon, authenticated;
revoke all on table public.pickup_tokens from public;
