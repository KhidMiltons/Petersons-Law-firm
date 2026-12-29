-- Allow advocates to load their own public profile in the Advocate Portal.
-- This does not expose unapproved profiles to the public directory.
create policy "Advocates can read own public profile"
on public.advocate_public_profiles
for select
to authenticated
using (
  owner_uid = (select auth.uid())
  and (select private.current_user_role()) = 'advocate'
);

comment on policy "Advocates can read own public profile"
on public.advocate_public_profiles
is 'Allows an authenticated advocate to load their own profile in the Advocate Portal, including while awaiting public-directory approval.';
