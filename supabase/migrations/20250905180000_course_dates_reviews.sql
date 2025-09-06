-- Add start/end dates to modules and create course_reviews for ratings
set check_function_bodies = off;
set search_path = public;

-- 1) Add optional date range to modules
alter table if exists public.modules
  add column if not exists start_date date,
  add column if not exists end_date date;

-- 2) Course reviews (ratings)
create table if not exists public.course_reviews (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  unique (course_id, profile_id)
);

-- Enable RLS
alter table public.course_reviews enable row level security;

-- Policies
-- Anyone (even anon) can read reviews to display rating info publicly
create policy if not exists course_reviews_select_public
on public.course_reviews
for select
using (true);

-- Only the owner (matching profiles.user_id) can insert or update/delete their own review
create policy if not exists course_reviews_insert_owner
on public.course_reviews
for insert
with check (
  exists (
    select 1 from public.profiles p
    where p.id = course_reviews.profile_id and p.user_id = auth.uid()
  )
);

create policy if not exists course_reviews_update_owner
on public.course_reviews
for update
using (
  exists (
    select 1 from public.profiles p
    where p.id = course_reviews.profile_id and p.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = course_reviews.profile_id and p.user_id = auth.uid()
  )
);

create policy if not exists course_reviews_delete_owner
on public.course_reviews
for delete
using (
  exists (
    select 1 from public.profiles p
    where p.id = course_reviews.profile_id and p.user_id = auth.uid()
  )
);
