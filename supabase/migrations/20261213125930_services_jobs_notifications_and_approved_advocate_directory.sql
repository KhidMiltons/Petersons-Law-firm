alter table public.advocate_public_profiles
  add column if not exists photo_url text,
  add column if not exists profile_review_status text not null default 'approved'
    check (profile_review_status in ('pending','approved','rejected'));

create or replace function private.is_approved_public_advocate(p_user_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles p where p.id=p_user_id and p.role='advocate' and p.account_status='active');
$$;
revoke all on function private.is_approved_public_advocate(uuid) from public;
grant execute on function private.is_approved_public_advocate(uuid) to anon, authenticated;
drop policy if exists "Advocate directory: public profiles" on public.advocate_public_profiles;
create policy "Approved advocate directory profiles are public" on public.advocate_public_profiles for select to anon,authenticated
using (is_public_directory=true and owner_uid is not null and profile_review_status='approved' and private.is_approved_public_advocate(owner_uid));

create table if not exists public.service_catalog (
 id uuid primary key default gen_random_uuid(), name text not null, description text not null default '',
 pricing_type text not null default 'fixed' check(pricing_type in ('fixed','starting_at','custom')),
 price_kes numeric(12,2), is_active boolean not null default false, price_verified boolean not null default false,
 created_by uuid references public.profiles(id), updated_by uuid references public.profiles(id),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint service_price_nonnegative check(price_kes is null or price_kes>=0)
);
alter table public.service_catalog enable row level security;
create policy "Public can view verified active services" on public.service_catalog for select to anon,authenticated using(is_active=true and price_verified=true);
create policy "Admins manage service catalogue" on public.service_catalog for all to authenticated using(private.is_admin()) with check(private.is_admin());

create table if not exists public.service_requests (
 id uuid primary key default gen_random_uuid(), service_id uuid references public.service_catalog(id),
 client_id uuid not null references public.profiles(id), assigned_advocate_id uuid references public.profiles(id),
 client_instructions text not null default '',
 status text not null default 'submitted' check(status in ('submitted','quoted','accepted','assigned','in_progress','submitted_for_review','approved','delivered','declined','cancelled')),
 quoted_price_kes numeric(12,2), quote_note text not null default '', quote_approved_by uuid references public.profiles(id),
 quote_approved_at timestamptz, deadline_at timestamptz, completed_document_path text, completed_document_name text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint request_quote_nonnegative check(quoted_price_kes is null or quoted_price_kes>=0)
);
create index if not exists service_requests_client_idx on public.service_requests(client_id,created_at desc);
create index if not exists service_requests_advocate_idx on public.service_requests(assigned_advocate_id,status);
alter table public.service_requests enable row level security;
create policy "Clients submit service requests" on public.service_requests for insert to authenticated with check(client_id=(select auth.uid()) and private.current_user_role()='client' and private.is_active_user());
create policy "Clients and assigned advocates read requests" on public.service_requests for select to authenticated using(client_id=(select auth.uid()) or assigned_advocate_id=(select auth.uid()) or private.is_admin());
create policy "Admins manage service requests" on public.service_requests for update to authenticated using(private.is_admin()) with check(private.is_admin());
create policy "Assigned advocates update work progress" on public.service_requests for update to authenticated using(assigned_advocate_id=(select auth.uid()) and private.current_user_role()='advocate' and private.is_active_user()) with check(assigned_advocate_id=(select auth.uid()) and private.current_user_role()='advocate' and private.is_active_user() and status in ('in_progress','submitted_for_review'));

create table if not exists public.advocate_job_updates (
 id uuid primary key default gen_random_uuid(), service_request_id uuid not null references public.service_requests(id) on delete cascade,
 advocate_id uuid not null references public.profiles(id), title text not null, body text not null default '',
 progress_percent integer not null default 0 check(progress_percent between 0 and 100),
 status text not null default 'update' check(status in ('update','started','submitted_for_review')),
 document_path text, document_name text, created_at timestamptz not null default now()
);
create index if not exists advocate_job_updates_request_idx on public.advocate_job_updates(service_request_id,created_at desc);
alter table public.advocate_job_updates enable row level security;
create policy "Job participants read updates" on public.advocate_job_updates for select to authenticated using(advocate_id=(select auth.uid()) or exists(select 1 from public.service_requests r where r.id=service_request_id and (r.client_id=(select auth.uid()) or private.is_admin())));
create policy "Assigned advocate submits job updates" on public.advocate_job_updates for insert to authenticated with check(advocate_id=(select auth.uid()) and private.current_user_role()='advocate' and private.is_active_user() and exists(select 1 from public.service_requests r where r.id=service_request_id and r.assigned_advocate_id=(select auth.uid())));

create table if not exists public.firm_notifications (
 id uuid primary key default gen_random_uuid(), recipient_role text not null default 'admin', event_type text not null,
 title text not null, body text not null default '', related_table text, related_id uuid, read_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists firm_notifications_unread_idx on public.firm_notifications(read_at,created_at desc);
alter table public.firm_notifications enable row level security;
create policy "Admins read and manage firm notifications" on public.firm_notifications for all to authenticated using(private.is_admin()) with check(private.is_admin());

create table if not exists public.firm_activity_audit (
 id uuid primary key default gen_random_uuid(), actor_id uuid references public.profiles(id), event_type text not null,
 entity_table text not null, entity_id uuid, summary text not null, created_at timestamptz not null default now()
);
create index if not exists firm_activity_audit_created_idx on public.firm_activity_audit(created_at desc);
alter table public.firm_activity_audit enable row level security;
create policy "Admins read firm audit trail" on public.firm_activity_audit for select to authenticated using(private.is_admin());

create or replace function private.notify_admins_of_firm_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_actor uuid; v_title text; v_body text; v_event text; v_entity uuid;
begin
 if TG_TABLE_NAME='service_requests' then
  if TG_OP='UPDATE' and private.current_user_role()='admin' then return new; end if;
  v_actor:=coalesce(new.client_id,new.assigned_advocate_id);
  v_title:=case when TG_OP='INSERT' then 'New client service request' else 'Service request updated' end;
  v_body:='Service request '||new.id::text||' status: '||new.status;
  v_event:=case when TG_OP='INSERT' then 'service_request_submitted' else 'service_request_updated' end; v_entity:=new.id;
 else
  v_actor:=new.advocate_id; v_title:='Advocate work update'; v_body:=new.title||' — '||new.progress_percent::text||'% complete';
  v_event:='advocate_job_update'; v_entity:=new.service_request_id;
 end if;
 insert into public.firm_notifications(recipient_role,event_type,title,body,related_table,related_id) values('admin',v_event,v_title,v_body,TG_TABLE_NAME,v_entity);
 insert into public.firm_activity_audit(actor_id,event_type,entity_table,entity_id,summary) values(v_actor,v_event,TG_TABLE_NAME,v_entity,v_body);
 return new;
end; $$;
drop trigger if exists notify_admin_service_requests on public.service_requests;
create trigger notify_admin_service_requests after insert or update on public.service_requests for each row execute function private.notify_admins_of_firm_activity();
drop trigger if exists notify_admin_advocate_job_updates on public.advocate_job_updates;
create trigger notify_admin_advocate_job_updates after insert on public.advocate_job_updates for each row execute function private.notify_admins_of_firm_activity();

create or replace function private.create_advocate_directory_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
 if new.role='advocate' and new.account_status='active' and (tg_op='INSERT' or old.role is distinct from new.role or old.account_status is distinct from new.account_status) then
  insert into public.advocate_public_profiles(id,owner_uid,name,title,role_title,credentials,bio,specialties,roll_number,availability_status,is_public_directory,profile_review_status)
  values(new.id::text,new.id,new.full_name,'Advocate','Advocate','','','{}','','In Chambers',true,'approved')
  on conflict(owner_uid) do nothing;
 end if;
 return new;
end; $$;
drop trigger if exists create_directory_profile_for_approved_advocate on public.profiles;
create trigger create_directory_profile_for_approved_advocate after insert or update of role,account_status on public.profiles for each row execute function private.create_advocate_directory_profile();

grant select on public.service_catalog to anon,authenticated;
grant select,insert,update on public.service_requests to authenticated;
grant select,insert on public.advocate_job_updates to authenticated;
grant select,update on public.firm_notifications to authenticated;
grant select on public.firm_activity_audit to authenticated;
