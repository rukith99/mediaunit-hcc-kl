-- Crusaders' Media Lab: donations database (Supabase)
--
-- HOW TO USE: in the Supabase dashboard open SQL Editor > New query, paste this whole
-- file and click Run. That's all.
--
-- It is safe to run on any project, as many times as you like:
--   - on a new, empty project it creates everything;
--   - on a project set up with an older version of this file it upgrades it and keeps
--     every gift already recorded;
--   - on a project that is already up to date it changes nothing.
--
-- What it sets up:
--   - an "items" table: every piece of equipment that can be sponsored, with its price.
--     A sponsorship must point at one of these items (pick it from the list in the
--     Table Editor); its amount and item name are then filled in automatically.
--   - a "donations" table. Every gift starts as 'pending' and is hidden from the site.
--     The team checks the slip against the bank statement and sets status to
--     'approved' (shown on the site) or 'rejected' (discarded).
--   - a private "slips" storage bucket for the deposit slips.
--
-- Donors don't sign in. Only the website's server can read or write here (with the
-- project's secret key); the public key has no access to the table or the slips.

begin;

-- 1. The choices for "type" and "status" ------------------------------------------

do $$ begin
  if not exists (select 1 from pg_type where typname = 'donation_type' and typnamespace = 'public'::regnamespace) then
    create type public.donation_type as enum ('general', 'sponsor');
  end if;
  if not exists (select 1 from pg_type where typname = 'donation_status' and typnamespace = 'public'::regnamespace) then
    create type public.donation_status as enum ('pending', 'approved', 'rejected');
  end if;
end $$;

-- 2. The items that can be sponsored -----------------------------------------------
-- Keep this list in step with the products in src/lib/lab/config.ts. Changed a price or
-- added an item there? Update it here and run this file again.

create table if not exists public.items (
  id     text primary key,
  name   text not null,
  price  integer not null check (price > 0)
);

insert into public.items (id, name, price) values
  ('a7iii-1', 'Sony Alpha a7 III camera body (1 of 2)', 471410),
  ('a7iii-2', 'Sony Alpha a7 III camera body (2 of 2)', 471410),
  ('fe24105-1', 'Sony FE 24–105mm f/4 G OSS lens (1 of 2)', 325090),
  ('fe24105-2', 'Sony FE 24–105mm f/4 G OSS lens (2 of 2)', 325090),
  ('tamron-1', 'Tamron 150–500mm f/5–6.7 Di III VC VXD lens', 353410),
  ('godox-1', 'Godox V850III flash (1 of 2)', 51330),
  ('godox-2', 'Godox V850III flash (2 of 2)', 51330),
  ('drycab-1', 'Eirmai R9 100L dry cabinet', 77290),
  ('kit-1', 'AXG cleaning kit (1 of 2)', 5664),
  ('kit-2', 'AXG cleaning kit (2 of 2)', 5664),
  ('battery-1', 'AXG NP-FZ100 battery (1 of 2)', 26550),
  ('battery-2', 'AXG NP-FZ100 battery (2 of 2)', 26550),
  ('charger-1', 'AXG NP-FZ100 dual battery charger', 11682)
on conflict (id) do update set name = excluded.name, price = excluded.price;

-- 3. The donations table -----------------------------------------------------------

create table if not exists public.donations (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  name          text not null,
  amount        integer not null check (amount > 0),
  type          public.donation_type not null,
  -- the sponsored item (from the items table); empty for general gifts
  unit_id       text,
  item          text,
  deposit_date  date not null,
  contact       text,
  -- where the slip is in the private "slips" storage bucket
  slip_path     text not null,
  status        public.donation_status not null default 'pending',
  -- for the team: anything worth remembering about this gift
  note          text
);

-- 4. Upgrade a table made by an older version of this file (does nothing otherwise) --

drop index if exists public.donations_one_sponsor_per_unit;
drop index if exists public.donations_created_at;
alter table public.donations
  drop constraint if exists donations_type_check,
  drop constraint if exists donations_status_check,
  drop constraint if exists sponsor_has_unit,
  drop constraint if exists donations_unit_id_fkey;

do $$
declare
  has_hidden boolean := exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'donations' and column_name = 'hidden');
begin
  -- type: text -> donation_type
  if (select data_type from information_schema.columns
      where table_schema = 'public' and table_name = 'donations' and column_name = 'type') = 'text' then
    alter table public.donations alter column type type public.donation_type using type::public.donation_type;
  end if;

  -- status: text (verified / review / approved, plus a "hidden" flag) -> donation_status
  if (select data_type from information_schema.columns
      where table_schema = 'public' and table_name = 'donations' and column_name = 'status') = 'text' then
    alter table public.donations alter column status drop default;
    execute format(
      'alter table public.donations alter column status type public.donation_status using (case %s when status in (''verified'', ''approved'') then ''approved'' when status = ''rejected'' then ''rejected'' else ''pending'' end)::public.donation_status',
      case when has_hidden then 'when hidden then ''rejected''' else '' end);
    alter table public.donations alter column status set default 'pending';
  end if;
end $$;

alter table public.donations
  add column if not exists note text,
  drop column if exists hidden,
  drop column if exists checked,
  drop column if exists slip_amount,
  drop column if exists slip_account,
  drop column if exists check_note;

update public.donations set unit_id = null where type = 'general' and unit_id is not null;

-- a sponsorship pointing at an item that doesn't exist can't be shown as a sponsorship:
-- keep the gift, count it as a general gift, and say so in its note
update public.donations
set note = concat_ws(' ', note, format('Recorded as sponsoring unknown item "%s", so changed to a general gift.', unit_id)),
    type = 'general',
    unit_id = null
where type = 'sponsor' and (unit_id is null or unit_id not in (select id from public.items));

-- 5. Rules -------------------------------------------------------------------------

-- a sponsorship always names its item; a general gift never does
alter table public.donations
  add constraint sponsor_has_unit check ((type = 'sponsor') = (unit_id is not null));

-- the item must be one from the items table (the Table Editor shows a list to pick from)
alter table public.donations
  add constraint donations_unit_id_fkey foreign key (unit_id) references public.items (id) on update cascade;

-- a sponsorship's amount and item name always come from the items table
create or replace function public.fill_sponsorship() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.type = 'sponsor' then
    select i.price, i.name into new.amount, new.item from public.items i where i.id = new.unit_id;
    if not found then
      raise exception 'Unknown item "%". Pick the sponsored item from the list (items table).', new.unit_id;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists fill_sponsorship on public.donations;
create trigger fill_sponsorship before insert or update on public.donations
  for each row execute function public.fill_sponsorship();

-- bring sponsorships already recorded in line with the items table
update public.donations d set amount = i.price, item = i.name
from public.items i
where d.type = 'sponsor' and i.id = d.unit_id and (d.amount <> i.price or d.item is distinct from i.name);

-- each item can be sponsored only once (a pending sponsorship holds it too;
-- rejecting a sponsorship frees the item again)
create unique index if not exists donations_one_sponsor_per_unit
  on public.donations (unit_id) where type = 'sponsor' and status <> 'rejected';

create index if not exists donations_status_created_at on public.donations (status, created_at);

-- 6. Access: only the website's server (secret key) ---------------------------------

alter table public.donations enable row level security;
alter table public.items enable row level security;
revoke all on public.donations, public.items from anon, authenticated;
grant select, insert, update, delete on public.donations, public.items to service_role;
grant usage on type public.donation_type, public.donation_status to service_role;

-- 7. Private bucket for deposit slips (images and PDFs, up to 4 MB) -----------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('slips', 'slips', false, 4194304, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

commit;
