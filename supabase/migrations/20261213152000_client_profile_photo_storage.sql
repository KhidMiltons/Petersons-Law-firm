-- Private client profile photo storage.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'client-profile-photos',
  'client-profile-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "Clients upload own profile photos" on storage.objects;
create policy "Clients upload own profile photos"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'client-profile-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and private.current_user_role() = 'client'
  and private.is_active_user()
);

drop policy if exists "Clients update own profile photos" on storage.objects;
create policy "Clients update own profile photos"
on storage.objects for update to authenticated
using (
  bucket_id = 'client-profile-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and private.current_user_role() = 'client'
  and private.is_active_user()
)
with check (
  bucket_id = 'client-profile-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and private.current_user_role() = 'client'
  and private.is_active_user()
);

drop policy if exists "Public can view client profile photos" on storage.objects;
drop policy if exists "Clients view own profile photos" on storage.objects;
create policy "Clients view own profile photos"
on storage.objects for select to authenticated
using (
  bucket_id = 'client-profile-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and private.current_user_role() = 'client'
  and private.is_active_user()
);

drop policy if exists "Admins view client profile photos" on storage.objects;
create policy "Admins view client profile photos"
on storage.objects for select to authenticated
using (
  bucket_id = 'client-profile-photos'
  and private.is_admin()
);
