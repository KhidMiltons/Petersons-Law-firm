create or replace function private.protect_advocate_public_profile_controls()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
 if private.current_user_role()='advocate' and not private.is_admin() then
  new.owner_uid:=old.owner_uid; new.is_public_directory:=old.is_public_directory; new.profile_review_status:=old.profile_review_status;
 end if;
 return new;
end; $$;
drop trigger if exists protect_advocate_public_profile_controls on public.advocate_public_profiles;
create trigger protect_advocate_public_profile_controls before update on public.advocate_public_profiles for each row execute function private.protect_advocate_public_profile_controls();
