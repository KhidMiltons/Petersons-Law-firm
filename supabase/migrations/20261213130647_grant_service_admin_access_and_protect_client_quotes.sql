grant select,insert,update,delete on public.service_catalog to authenticated;
create or replace function private.protect_service_request_updates()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
 if private.current_user_role()='client' and not private.is_admin() then
  if old.status<>'quoted' or new.status<>'accepted' then raise exception 'Clients may only accept a quotation that has been issued by the firm.'; end if;
  new.service_id:=old.service_id; new.client_id:=old.client_id; new.assigned_advocate_id:=old.assigned_advocate_id;
  new.client_instructions:=old.client_instructions; new.quoted_price_kes:=old.quoted_price_kes; new.quote_note:=old.quote_note;
  new.quote_approved_by:=old.quote_approved_by; new.quote_approved_at:=old.quote_approved_at; new.deadline_at:=old.deadline_at;
  new.completed_document_path:=old.completed_document_path; new.completed_document_name:=old.completed_document_name;
 elsif private.current_user_role()='advocate' and not private.is_admin() then
  new.service_id:=old.service_id; new.client_id:=old.client_id; new.assigned_advocate_id:=old.assigned_advocate_id;
  new.client_instructions:=old.client_instructions; new.quoted_price_kes:=old.quoted_price_kes; new.quote_note:=old.quote_note;
  new.quote_approved_by:=old.quote_approved_by; new.quote_approved_at:=old.quote_approved_at; new.deadline_at:=old.deadline_at;
  new.completed_document_path:=old.completed_document_path; new.completed_document_name:=old.completed_document_name;
 end if;
 return new;
end; $$;
drop trigger if exists protect_service_request_updates on public.service_requests;
create trigger protect_service_request_updates before update on public.service_requests for each row execute function private.protect_service_request_updates();
