insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('advocate-profile-photos','advocate-profile-photos',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=true,file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp'];
drop policy if exists "Approved advocates upload own profile photos" on storage.objects;
create policy "Approved advocates upload own profile photos" on storage.objects for insert to authenticated
with check(bucket_id='advocate-profile-photos' and (storage.foldername(name))[1]=(select auth.uid())::text and private.current_user_role()='advocate' and private.is_active_user());
drop policy if exists "Approved advocates update own profile photos" on storage.objects;
create policy "Approved advocates update own profile photos" on storage.objects for update to authenticated
using(bucket_id='advocate-profile-photos' and (storage.foldername(name))[1]=(select auth.uid())::text)
with check(bucket_id='advocate-profile-photos' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Public can view advocate profile photos" on storage.objects;
create policy "Public can view advocate profile photos" on storage.objects for select to anon,authenticated using(bucket_id='advocate-profile-photos');
