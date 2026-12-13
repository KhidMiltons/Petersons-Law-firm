drop policy if exists "Admin reviews advocate proposals" on public.advocate_matter_proposals;
drop policy if exists "Advocate proposals owner edit pending" on public.advocate_matter_proposals;
create policy "Advocate proposals owner or admin update" on public.advocate_matter_proposals
for update to authenticated
using ((advocate_id = (select auth.uid()) and status = 'pending') or (select private.is_admin()))
with check ((advocate_id = (select auth.uid()) and status = 'pending') or (select private.is_admin()));

drop policy if exists "Admin reviews practising certificates" on public.advocate_practising_certificates;
drop policy if exists "Advocate replaces pending certificate" on public.advocate_practising_certificates;
create policy "Advocate or admin updates practising certificates" on public.advocate_practising_certificates
for update to authenticated
using ((advocate_id = (select auth.uid()) and status in ('pending','rejected')) or (select private.is_admin()))
with check ((advocate_id = (select auth.uid()) and status = 'pending') or (select private.is_admin()));
