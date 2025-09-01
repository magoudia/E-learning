-- Create bucket and policies for course-thumbnails
-- Choose whether you want the bucket public or private by toggling the `public` flag below

-- 1) Create bucket (idempotent-ish: will error if exists; safe to run once)
-- Set public => false to keep it private (recommended), or true for fully public reads
do $$
begin
  if not exists (select 1 from storage.buckets where id = 'course-thumbnails') then
    perform storage.create_bucket('course-thumbnails', false);
  end if;
end $$;

-- 2) Policies for PRIVATE bucket (recommended)
-- Allow public read (so images are accessible via URL)
drop policy if exists "allow read course-thumbnails (private bucket)" on storage.objects;
create policy "allow read course-thumbnails (private bucket)"
on storage.objects for select
to public
using (bucket_id = 'course-thumbnails');

-- Allow authenticated users to upload only into expected folders
drop policy if exists "insert course-thumbnails (private bucket, restricted folders)" on storage.objects;
create policy "insert course-thumbnails (private bucket, restricted folders)"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'course-thumbnails'
  and (
    position('thumbnails/' in name) = 1
    or position('avatars/' in name) = 1
    or position((auth.uid())::text || '/' in name) = 1
  )
);

-- Allow update/delete only on own files (those prefixed by auth.uid()/)
drop policy if exists "update own files (private bucket)" on storage.objects;
create policy "update own files (private bucket)"
on storage.objects for update
to authenticated
using (
  bucket_id = 'course-thumbnails'
  and position((auth.uid())::text || '/' in name) = 1
);

drop policy if exists "delete own files (private bucket)" on storage.objects;
create policy "delete own files (private bucket)"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'course-thumbnails'
  and position((auth.uid())::text || '/' in name) = 1
);

-- If you decide to make the bucket PUBLIC instead, comment the block above and use the following minimal set:
-- select storage.create_bucket('course-thumbnails', public => true);
-- drop policy if exists "insert course-thumbnails (public bucket, restricted folders)" on storage.objects;
-- create policy "insert course-thumbnails (public bucket, restricted folders)"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'course-thumbnails'
  and (
    position('thumbnails/' in name) = 1
    or position('avatars/' in name) = 1
    or position((auth.uid())::text || '/' in name) = 1
  )
);
-- with check (
--   bucket_id = 'course-thumbnails'
--   and (
--     position('thumbnails/' in name) = 1
--     or position('avatars/' in name) = 1
--     or position((auth.uid())::text || '/' in name) = 1
--   )
-- );
