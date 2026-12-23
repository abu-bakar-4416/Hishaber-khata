import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseEnv } from './env';

export function getSupabaseServerClient(): SupabaseClient | null {
  const { supabaseUrl, supabaseAnonKey, configured } = getSupabaseEnv();
  if (!configured) return null;

  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
