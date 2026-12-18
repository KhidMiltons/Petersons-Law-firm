import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/database.types';

/**
 * Browser-safe Supabase client.
 *
 * Only the publishable key belongs in a Vite/browser build. Never place a
 * Supabase secret/service-role key in this file or any VITE_* variable.
 *
 * Supabase Auth expects the project root URL. Remove an accidentally supplied
 * REST API suffix so auth requests resolve to /auth/v1/... rather than
 * /rest/v1/auth/v1/....
 */
const configuredSupabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseUrl = configuredSupabaseUrl
  ?.replace(/\/rest\/v1\/?$/i, '')
  .replace(/\/+$/, '');
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && publishableKey);

export const supabase: SupabaseClient<Database> | null = isSupabaseConfigured
  ? createClient<Database>(supabaseUrl!, publishableKey!, {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: true,
        persistSession: true,
        flowType: 'pkce',
        storageKey: 'petersons-advocates-auth',
      },
    })
  : null;

export function requireSupabase(): SupabaseClient<Database> {
  if (!supabase) {
    throw new Error(
      'The client portal is not connected yet. Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in the deployment environment.'
    );
  }
  return supabase;
}
