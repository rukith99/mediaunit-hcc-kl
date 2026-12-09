-- Crusaders' Media Lab: donations store (Supabase)
-- Run once in the Supabase dashboard: SQL Editor > New query > paste > Run.
--
-- Donors don't sign in. The website's server writes here with the project's secret key,
-- after checking the slip, so nobody can skip the check by writing to Supabase directly:
-- row level security is on and there are no public policies, so the public (anon) key
-- can neither read nor write this table or the slips bucket.

create table if not exists public.donations (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  name          text not null,
  amount        integer not null check (amount > 0),
  type          text not null check (type in ('general', 'sponsor')),
  unit_id       text,
  item          text,
  deposit_date  date not null,
  contact       text,
  -- path of the slip in the private "slips" storage bucket
  slip_path     text not null,
  -- verified: slip matched, shown at once. review: hidden until the team sets it to approved.
  status        text not null default 'review' check (status in ('verified', 'review', 'approved')),
  slip_amount   numeric,
  slip_account  text,
  check_note    text,
  -- tick once reconciled with the bank statement
  checked       boolean not null default false,
  -- set to true to remove an entry from the site (a test, or a wrong slip)
  hidden        boolean not null default false
);

-- each item unit can be sponsored only once (a sponsorship under review still holds it;
-- hiding a sponsorship frees the item again)
create unique index if not exists donations_one_sponsor_per_unit
  on public.donations (unit_id) where type = 'sponsor' and not hidden;

create index if not exists donations_created_at on public.donations (created_at);

alter table public.donations enable row level security;

-- Newer Supabase projects don't grant table access automatically. Only the server's
-- secret key (service_role) gets access; anon and authenticated get none.
revoke all on public.donations from anon, authenticated;
grant select, insert, update, delete on public.donations to service_role;

-- private bucket for deposit slips (images and PDFs, up to 4 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('slips', 'slips', false, 4194304, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;
