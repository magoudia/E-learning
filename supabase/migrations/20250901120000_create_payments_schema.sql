-- Payments schema for Senegal (XOF) with Wave, Orange Money, and Card
-- Tables: orders, payments, enrollments
-- RLS ensures users can see only their own orders/enrollments. Payments are server‑only.

-- -------------------------------------------------
-- ORDERS
-- -------------------------------------------------
CREATE TABLE IF NOT EXISTS public.orders (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id  uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  amount     integer NOT NULL CHECK (amount > 0),
  currency   text NOT NULL DEFAULT 'XOF',
  status     text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','failed')),
  provider   text,                     -- e.g., 'cinetpay'
  provider_ref text UNIQUE,            -- provider reference/transaction id for idempotency
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- Users can view only their own orders
DROP POLICY IF EXISTS orders_select_own ON public.orders;
CREATE POLICY orders_select_own ON public.orders
  FOR SELECT TO PUBLIC
  USING ((SELECT auth.uid()) = user_id);

-- Users can create an order only for themselves
DROP POLICY IF EXISTS orders_insert_own ON public.orders;
CREATE POLICY orders_insert_own ON public.orders
  FOR INSERT TO PUBLIC
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- -------------------------------------------------
-- PAYMENTS (server‑side records from provider)
-- -------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id         uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  method           text NOT NULL CHECK (method IN ('wave','om','card')),
  provider_status  text,
  provider_txid    text UNIQUE,          -- provider transaction id for idempotency
  raw_payload      jsonb,
  created_at       timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- No client access – deny everything
DROP POLICY IF EXISTS payments_no_select ON public.payments;
CREATE POLICY payments_no_select ON public.payments
  FOR SELECT TO PUBLIC USING (false);

DROP POLICY IF EXISTS payments_no_insert ON public.payments;
CREATE POLICY payments_no_insert ON public.payments
  FOR INSERT TO PUBLIC WITH CHECK (false);

DROP POLICY IF EXISTS payments_no_update ON public.payments;
CREATE POLICY payments_no_update ON public.payments
  FOR UPDATE TO PUBLIC USING (false);

DROP POLICY IF EXISTS payments_no_delete ON public.payments;
CREATE POLICY payments_no_delete ON public.payments
  FOR DELETE TO PUBLIC USING (false);

-- -------------------------------------------------
-- ENROLLMENTS (created by webhook on successful payment)
-- -------------------------------------------------
CREATE TABLE IF NOT EXISTS public.enrollments (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id  uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, course_id)
);

ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;

-- Users can view only their enrollments
DROP POLICY IF EXISTS enrollments_select_own ON public.enrollments;
CREATE POLICY enrollments_select_own ON public.enrollments
  FOR SELECT TO PUBLIC
  USING ((SELECT auth.uid()) = user_id);

-- No client inserts/updates/deletes – deny everything
DROP POLICY IF EXISTS enrollments_no_insert ON public.enrollments;
CREATE POLICY enrollments_no_insert ON public.enrollments
  FOR INSERT TO PUBLIC WITH CHECK (false);

DROP POLICY IF EXISTS enrollments_no_update ON public.enrollments;
CREATE POLICY enrollments_no_update ON public.enrollments
  FOR UPDATE TO PUBLIC USING (false);

DROP POLICY IF EXISTS enrollments_no_delete ON public.enrollments;
CREATE POLICY enrollments_no_delete ON public.enrollments
  FOR DELETE TO PUBLIC USING (false);