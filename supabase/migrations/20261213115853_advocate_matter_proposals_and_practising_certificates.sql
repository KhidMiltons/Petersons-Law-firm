create table if not exists public.advocate_matter_proposals (
  id uuid primary key default gen_random_uuid(),
  advocate_id uuid not null references public.profiles(id) on delete cascade,
  client_name text not null,
  client_email text not null,
  client_phone text not null default '',
  title text not null,
  description text not null default '',
  forum text not null default '',
  proposed_reference text not null default '',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  admin_note text not null default '',
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists advocate_matter_proposals_advocate_status_idx on public.advocate_matter_proposals(advocate_id,status,created_at desc);
alter table public.advocate_matter_proposals enable row level security;
create policy "Advocate proposals owner or admin read" on public.advocate_matter_proposals for select to authenticated using (advocate_id = (select auth.uid()) or (select private.is_admin()));
create policy "Advocate proposals owner submit pending" on public.advocate_matter_proposals for insert to authenticated with check (advocate_id = (select auth.uid()) and status = 'pending' and (select private.current_user_role()) = 'advocate' and (select private.is_active_user()));
create policy "Advocate proposals owner edit pending" on public.advocate_matter_proposals for update to authenticated using (advocate_id = (select auth.uid()) and status = 'pending') with check (advocate_id = (select auth.uid()) and status = 'pending');
create policy "Admin reviews advocate proposals" on public.advocate_matter_proposals for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

create table if not exists public.advocate_practising_certificates (
  id uuid primary key default gen_random_uuid(),
  advocate_id uuid not null references public.profiles(id) on delete cascade,
  certificate_number text not null,
  certificate_year integer not null,
  issue_date date,
  expiry_date date not null,
  storage_path text not null,
  file_name text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected','expired')),
  admin_note text not null default '',
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint advocate_certificate_year_valid check (certificate_year between 2000 and 2100),
  constraint advocate_certificate_expiry_after_issue check (issue_date is null or expiry_date >= issue_date)
);
create index if not exists advocate_certificates_advocate_expiry_idx on public.advocate_practising_certificates(advocate_id,expiry_date desc);
create index if not exists advocate_certificates_status_expiry_idx on public.advocate_practising_certificates(status,expiry_date);
alter table public.advocate_practising_certificates enable row level security;
create policy "Advocate certificates owner or admin read" on public.advocate_practising_certificates for select to authenticated using (advocate_id = (select auth.uid()) or (select private.is_admin()));
create policy "Advocate uploads pending certificate" on public.advocate_practising_certificates for insert to authenticated with check (advocate_id = (select auth.uid()) and status = 'pending' and (select private.current_user_role()) = 'advocate' and (select private.is_active_user()));
create policy "Advocate replaces pending certificate" on public.advocate_practising_certificates for update to authenticated using (advocate_id = (select auth.uid()) and status in ('pending','rejected')) with check (advocate_id = (select auth.uid()) and status = 'pending');
create policy "Admin reviews practising certificates" on public.advocate_practising_certificates for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('advocate-certificates','advocate-certificates',false,10485760,array['application/pdf','image/jpeg','image/png'])
on conflict (id) do update set public=false, file_size_limit=10485760, allowed_mime_types=excluded.allowed_mime_types;
create policy "Advocates upload own certificate files" on storage.objects for insert to authenticated with check (
  bucket_id = 'advocate-certificates' and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select private.current_user_role()) = 'advocate' and (select private.is_active_user())
);
create policy "Advocates and admins read certificate files" on storage.objects for select to authenticated using (
  bucket_id = 'advocate-certificates' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_admin()))
);
create policy "Advocates replace own pending certificate files" on storage.objects for update to authenticated using (
  bucket_id = 'advocate-certificates' and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select private.current_user_role()) = 'advocate'
) with check (
  bucket_id = 'advocate-certificates' and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select private.current_user_role()) = 'advocate'
);
