-- Notifications feature
-- Table: notifications (created by admins)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

-- Table: notification_recipients (targets students)
create table if not exists public.notification_recipients (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  read_at timestamptz
);

create unique index if not exists notification_recipient_unique
  on public.notification_recipients(notification_id, profile_id);

-- Enable RLS
alter table public.notifications enable row level security;
alter table public.notification_recipients enable row level security;

-- Helper policy predicate: check if current user is admin
-- Using EXISTS on profiles with role = 'admin' and user_id = auth.uid()

-- Policies for notifications
create policy if not exists notifications_select_admin
on public.notifications
for select
using (
  exists (
    select 1 from public.profiles p
    where p.id = notifications.created_by
      and p.role = 'admin'
  )
);

create policy if not exists notifications_insert_admin
on public.notifications
for insert
with check (
  exists (
    select 1 from public.profiles p
    where p.id = notifications.created_by
      and p.user_id = auth.uid()
      and p.role = 'admin'
  )
);

-- Allow recipients to select notifications addressed to them via join
create policy if not exists notifications_select_for_recipient
on public.notifications
for select
using (
  exists (
    select 1
    from public.notification_recipients nr
    join public.profiles pr on pr.id = nr.profile_id
    where nr.notification_id = notifications.id
      and pr.user_id = auth.uid()
  )
);

-- Policies for notification_recipients
-- Admin can insert recipients
create policy if not exists notification_recipients_insert_admin
on public.notification_recipients
for insert
with check (
  exists (
    select 1 from public.profiles p
    where p.user_id = auth.uid()
      and p.role = 'admin'
  )
);

-- Recipient can select/update (mark as read) their own rows
create policy if not exists notification_recipients_select_own
on public.notification_recipients
for select
using (
  exists (
    select 1 from public.profiles p
    where p.id = notification_recipients.profile_id
      and p.user_id = auth.uid()
  )
);

create policy if not exists notification_recipients_update_own
on public.notification_recipients
for update
using (
  exists (
    select 1 from public.profiles p
    where p.id = notification_recipients.profile_id
      and p.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = notification_recipients.profile_id
      and p.user_id = auth.uid()
  )
);

-- Optional: function + trigger to set created_by automatically to current profile id
create or replace function public.set_notification_creator()
returns trigger as $$
begin
  select id into new.created_by from public.profiles where user_id = auth.uid();
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_set_notification_creator on public.notifications;
create trigger trg_set_notification_creator
before insert on public.notifications
for each row execute function public.set_notification_creator();
