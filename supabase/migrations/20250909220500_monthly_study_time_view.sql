-- Create a view to aggregate monthly study time per student
set check_function_bodies = off;
set search_path = public;

-- The view groups lesson_progress by student and month, summing watch_time_seconds
create or replace view public.monthly_study_time as
select
  lp.student_id,
  date_trunc('month', coalesce(lp.last_visited_at, lp.completed_at, now()))::timestamptz as month,
  sum(coalesce(lp.watch_time_seconds, 0))::bigint as total_seconds
from public.lesson_progress lp
group by 1, 2;

comment on view public.monthly_study_time is 'Aggregated monthly study time (in seconds) per student';
comment on column public.monthly_study_time.total_seconds is 'Sum of watch_time_seconds for the month';

-- Helpful index on lesson_progress to speed source queries (if not already present)
create index if not exists idx_lesson_progress_student_month on public.lesson_progress (student_id, last_visited_at, completed_at);
