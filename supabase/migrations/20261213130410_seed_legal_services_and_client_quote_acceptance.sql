create unique index if not exists service_catalog_name_unique on public.service_catalog(lower(name));
insert into public.service_catalog(name,description,pricing_type,price_kes,is_active,price_verified)
values('Affidavit drafting','Preparation of an affidavit based on the client’s instructions and supporting information.','fixed',2500,false,false),
('Agreement drafting','Drafting of agreements; final quotation depends on the type and complexity of the agreement.','starting_at',10000,false,false)
on conflict do nothing;
drop policy if exists "Clients accept service quotations" on public.service_requests;
create policy "Clients accept service quotations" on public.service_requests for update to authenticated
using(client_id=(select auth.uid()) and status='quoted') with check(client_id=(select auth.uid()) and status='accepted');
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
