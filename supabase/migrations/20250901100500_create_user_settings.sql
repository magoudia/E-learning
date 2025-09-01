-- Create user_settings table for per-user preferences
set check_function_bodies = off;
set search_path = public;

-- Table
create table if not exists public.user_settings (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  theme text check (theme in ('light','dark','system')) default 'system',
  locale text check (locale in ('fr','en')) default 'fr',
  email_notifications boolean not null default true,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

-- Updated at trigger (function update_updated_at_column exists in earlier migrations)
create trigger set_timestamp_user_settings
before update on public.user_settings
for each row execute procedure public.update_updated_at_column();

-- Enable RLS
alter table public.user_settings enable row level security;

-- Policies: owner-only access based on profiles.user_id = auth.uid()
create policy "Users can view their own settings" on public.user_settings
for select
using (
  exists (
    select 1 from public.profiles p
    where p.id = user_settings.profile_id and p.user_id = auth.uid()
  )
);

create policy "Users can insert their own settings" on public.user_settings
for insert
with check (
  exists (
    select 1 from public.profiles p
    where p.id = user_settings.profile_id and p.user_id = auth.uid()
  )
);

create policy "Users can update their own settings" on public.user_settings
for update
using (
  exists (
    select 1 from public.profiles p
    where p.id = user_settings.profile_id and p.user_id = auth.uid()
  )
);

-- Optional: allow admins to view/update all settings (requires has_role function)
create policy "Admins can view all settings" on public.user_settings
for select
using (public.has_role('admin'));

create policy "Admins can update all settings" on public.user_settings
for update
using (public.has_role('admin'));
