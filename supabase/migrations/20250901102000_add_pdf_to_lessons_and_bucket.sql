-- Add pdf_url to lessons and create lesson-files bucket with policies
set check_function_bodies = off;
set search_path = public;

-- 1) Add pdf_url column to lessons (idempotent)
alter table if exists public.lessons
  add column if not exists pdf_url text;

-- 2) Create lesson-files bucket (private with public read policy)
--    We keep bucket private in Supabase but grant SELECT to public via policies
--    to allow direct file access by URL.
do $$
declare
  fn_exists boolean;
begin
  -- Check that storage.create_bucket exists on this instance
  select exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where p.proname = 'create_bucket' and n.nspname = 'storage'
  ) into fn_exists;

  if fn_exists then
    if not exists (select 1 from storage.buckets where id = 'lesson-files') then
      -- Use named params for compatibility across versions
      perform storage.create_bucket(
        bucket_id => 'lesson-files',
        public => false
      );
    end if;
  else
    raise notice 'storage.create_bucket not found; please create the bucket via Supabase Dashboard (Storage) and re-run policies below.';
  end if;
end $$;

-- 3) Policies for PRIVATE bucket with public read and restricted writes
-- Public read for objects inside the lesson-files bucket
drop policy if exists "allow read lesson-files (private bucket)" on storage.objects;
create policy "allow read lesson-files (private bucket)"
on storage.objects for select
  to public
  using (bucket_id = 'lesson-files');

-- Allow authenticated users to upload only into expected folders
-- We allow two patterns: pdfs/ and <auth.uid()>/
drop policy if exists "insert lesson-files (private bucket, restricted folders)" on storage.objects;
create policy "insert lesson-files (private bucket, restricted folders)"
on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'lesson-files'
    and (
      position('pdfs/' in name) = 1
      or position((auth.uid())::text || '/' in name) = 1
    )
  );

-- Allow update/delete only on own files (those prefixed by auth.uid()/)
drop policy if exists "update own lesson-files (private bucket)" on storage.objects;
create policy "update own lesson-files (private bucket)"
on storage.objects for update
  to authenticated
  using (
    bucket_id = 'lesson-files'
    and position((auth.uid())::text || '/' in name) = 1
  );

drop policy if exists "delete own lesson-files (private bucket)" on storage.objects;
create policy "delete own lesson-files (private bucket)"
on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'lesson-files'
    and position((auth.uid())::text || '/' in name) = 1
  );
