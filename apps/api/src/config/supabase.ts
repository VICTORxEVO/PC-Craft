import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from './env.js';

let cachedSupabaseClient: SupabaseClient | null = null;

export function isSupabaseStorageConfigured(): boolean {
  return Boolean(
    env.SUPABASE_URL.trim() &&
      env.SUPABASE_SERVICE_ROLE_KEY.trim() &&
      env.SUPABASE_STORAGE_BUCKET.trim()
  );
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  if (!isSupabaseStorageConfigured()) {
    return null;
  }

  if (!cachedSupabaseClient) {
    cachedSupabaseClient = createClient(
      env.SUPABASE_URL,
      env.SUPABASE_SERVICE_ROLE_KEY,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );
  }

  return cachedSupabaseClient;
}
