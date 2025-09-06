-- Add last_visited_at to lesson_progress to track the last opened lesson per student
set check_function_bodies = off;
set search_path = public;

alter table if exists public.lesson_progress
  add column if not exists last_visited_at timestamptz;

-- Optional helper index to speed up queries by student and recency
create index if not exists idx_lesson_progress_student_last_visited
  on public.lesson_progress (student_id, last_visited_at desc);
