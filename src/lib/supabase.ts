import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const rawSupabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

let cachedClient: SupabaseClient | null = null;

function isValidHttpUrl(value: string): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function createPublishableKeySafeFetch(apiKey: string): typeof fetch {
  const isNewPublishableKey = apiKey.startsWith('sb_publishable_');
  return async (input, init) => {
    if (!isNewPublishableKey) {
      return fetch(input, init);
    }
    const headers = new Headers(init?.headers);
    if (!headers.has('apikey')) {
      headers.set('apikey', apiKey);
    }
    const auth = headers.get('Authorization') || headers.get('authorization');
    if (auth && auth.trim() === `Bearer ${apiKey}`) {
      headers.delete('Authorization');
      headers.delete('authorization');
    }
    return fetch(input, { ...init, headers });
  };
}

export function isSupabaseConfigured(): boolean {
  return isValidHttpUrl(rawSupabaseUrl) && Boolean(supabaseAnonKey);
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (!cachedClient) {
    try {
      const normalizedUrl = new URL(rawSupabaseUrl).origin;
      cachedClient = createClient(normalizedUrl, supabaseAnonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
        global: {
          fetch: createPublishableKeySafeFetch(supabaseAnonKey),
        },
      });
    } catch {
      return null;
    }
  }
  return cachedClient;
}

export const SUPABASE_MEDIA_BUCKET = 'astrogeo-media';
