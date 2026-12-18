import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { requireSupabase } from './supabase';

export type PortalRole = 'client' | 'advocate' | 'admin';
export type AccountStatus = 'active' | 'pending' | 'suspended';

export interface PortalProfile {
  id: string;
  email: string | null;
  full_name: string;
  phone: string | null;
  role: PortalRole;
  account_status: AccountStatus;
  avatar_path: string | null;
  created_at: string;
  updated_at: string;
}

export async function signInWithEmail(email: string, password: string) {
  return requireSupabase().auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
}

export async function registerClient(input: {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  organizationName?: string;
  contactRole?: string;
}) {
  return requireSupabase().auth.signUp({
    email: input.email.trim().toLowerCase(),
    password: input.password,
    options: {
      data: {
        requested_role: 'client',
        full_name: input.fullName.trim(),
        phone: input.phone?.trim() ?? '',
        organization_name: input.organizationName?.trim() ?? '',
        contact_role: input.contactRole?.trim() ?? '',
      },
    },
  });
}


export async function registerAdvocate(input: {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  professionalRegistrationNumber: string;
}) {
  return requireSupabase().auth.signUp({
    email: input.email.trim().toLowerCase(),
    password: input.password,
    options: {
      data: {
        requested_role: 'advocate',
        full_name: input.fullName.trim(),
        phone: input.phone.trim(),
        professional_registration_number: input.professionalRegistrationNumber.trim(),
      },
    },
  });
}

export async function signOutPortal() {
  return requireSupabase().auth.signOut();
}

export async function getPortalProfile(userId: string): Promise<PortalProfile> {
  const { data, error } = await requireSupabase()
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) throw error;
  return data as PortalProfile;
}

export function onPortalAuthStateChange(
  callback: (event: AuthChangeEvent, session: Session | null) => void
) {
  return requireSupabase().auth.onAuthStateChange(callback);
}

export async function getPortalSession() {
  return requireSupabase().auth.getSession();
}

export type { Session, User };
