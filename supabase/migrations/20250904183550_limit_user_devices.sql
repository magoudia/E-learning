-- Create user_devices table to track devices per profile
create table if not exists public.user_devices (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  device_id text not null,
  user_agent text,
  last_seen timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique(profile_id, device_id)
);

-- Helpful indexes
create index if not exists user_devices_profile_id_idx on public.user_devices(profile_id);
create index if not exists user_devices_last_seen_idx on public.user_devices(profile_id, last_seen desc);

-- Enable RLS
alter table public.user_devices enable row level security;

-- RLS policies: owner-only access based on auth.uid() -> profiles.user_id
create policy if not exists user_devices_select_own
on public.user_devices
for select
using (
  exists (
    select 1 from public.profiles p
    where p.id = user_devices.profile_id
      and p.user_id = auth.uid()
  )
);

create policy if not exists user_devices_insert_own
on public.user_devices
for insert
with check (
  exists (
    select 1 from public.profiles p
    where p.id = user_devices.profile_id
      and p.user_id = auth.uid()
  )
);

create policy if not exists user_devices_update_own
on public.user_devices
for update
using (
  exists (
    select 1 from public.profiles p
    where p.id = user_devices.profile_id
      and p.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = user_devices.profile_id
      and p.user_id = auth.uid()
  )
);

create policy if not exists user_devices_delete_own
on public.user_devices
for delete
using (
  exists (
    select 1 from public.profiles p
    where p.id = user_devices.profile_id
      and p.user_id = auth.uid()
  )
);
