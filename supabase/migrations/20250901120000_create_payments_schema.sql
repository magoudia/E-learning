-- Payments schema for Senegal (XOF) with Wave, Orange Money, and Card
-- Tables: orders, payments, enrollments
-- RLS ensures users can see only their own orders/enrollments. Payments are server-only.

-- ORDERS
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  amount integer not null check (amount > 0),
  currency text not null default 'XOF',
  status text not null default 'pending' check (status in ('pending','paid','failed')),
  provider text,                 -- e.g., 'cinetpay'
  provider_ref text unique,      -- provider reference/transaction id for idempotency
  created_at timestamptz not null default now()
);

alter table public.orders enable row level security;

-- Users can view only their own orders
create policy if not exists orders_select_own on public.orders
  for select using (auth.uid() = user_id);

-- Users can create an order only for themselves
create policy if not exists orders_insert_own on public.orders
  for insert with check (auth.uid() = user_id);

-- No update/delete policy for clients; service role (webhook) bypasses RLS

-- PAYMENTS (server-side records from provider)
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  method text not null check (method in ('wave','om','card')),
  provider_status text,
  provider_txid text unique,     -- provider transaction id for idempotency
  raw_payload jsonb,
  created_at timestamptz not null default now()
);

alter table public.payments enable row level security;
-- No client access
create policy if not exists payments_no_select on public.payments
  for select using (false);
create policy if not exists payments_no_insert on public.payments
  for insert with check (false);
create policy if not exists payments_no_update on public.payments
  for update using (false);
create policy if not exists payments_no_delete on public.payments
  for delete using (false);

-- ENROLLMENTS (created by webhook on successful payment)
create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, course_id)
);

alter table public.enrollments enable row level security;

-- Users can view only their enrollments
create policy if not exists enrollments_select_own on public.enrollments
  for select using (auth.uid() = user_id);

-- No client inserts/updates/deletes; created via webhook/service role
create policy if not exists enrollments_no_insert on public.enrollments for insert with check (false);
create policy if not exists enrollments_no_update on public.enrollments for update using (false);
create policy if not exists enrollments_no_delete on public.enrollments for delete using (false);
