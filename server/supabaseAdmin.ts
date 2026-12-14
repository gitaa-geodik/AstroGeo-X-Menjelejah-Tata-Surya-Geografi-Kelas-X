import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedAdminClient: SupabaseClient | null = null;
let cachedKeyFingerprint = '';

function readRawSupabaseUrl(): string {
  const viteUrl = (process.env.VITE_SUPABASE_URL || '').trim();
  const serverUrl = (process.env.SUPABASE_URL || '').trim();
  if (isValidHttpUrl(viteUrl)) return viteUrl;
  if (isValidHttpUrl(serverUrl)) return serverUrl;
  return viteUrl || serverUrl;
}

function readServiceRoleKey(): string {
  return (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
}

export function isValidHttpUrl(value: string): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSupabaseServerConfigured(): boolean {
  const url = readRawSupabaseUrl();
  const key = readServiceRoleKey();
  return isValidHttpUrl(url) && Boolean(key);
}

export function getSupabaseEnvDiagnostics() {
  const rawUrl = readRawSupabaseUrl();
  const viteUrl = (process.env.VITE_SUPABASE_URL || '').trim();
  const serverUrl = (process.env.SUPABASE_URL || '').trim();
  const anonKey = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  const serviceKey = readServiceRoleKey();
  let urlPathnameIsRoot = false;
  let urlPathSegmentCount = 0;
  if (isValidHttpUrl(rawUrl)) {
    try {
      const parsed = new URL(rawUrl);
      urlPathnameIsRoot = parsed.pathname === '/' || parsed.pathname === '';
      urlPathSegmentCount = parsed.pathname.split('/').filter(Boolean).length;
    } catch {
      urlPathnameIsRoot = false;
    }
  }
  return {
    VITE_SUPABASE_URL: Boolean(viteUrl),
    SUPABASE_URL_SET: Boolean(serverUrl),
    VITE_SUPABASE_URL_VALID_FORMAT: isValidHttpUrl(rawUrl),
    VITE_SUPABASE_URL_ROOT_PATH: urlPathnameIsRoot,
    VITE_SUPABASE_URL_HAS_EXTRA_PATH: urlPathSegmentCount > 0,
    VITE_SUPABASE_URL_IS_SHORT_TOKEN: rawUrl.length > 0 && rawUrl.length < 25,
    VITE_SUPABASE_ANON_KEY: Boolean(anonKey),
    VITE_SUPABASE_ANON_KEY_IS_PUBLISHABLE: anonKey.startsWith('sb_publishable_'),
    VITE_SUPABASE_ANON_KEY_IS_JWT: anonKey.startsWith('eyJ'),
    VITE_SUPABASE_ANON_KEY_IS_SHORT_TOKEN: anonKey.length > 0 && anonKey.length < 30,
    SUPABASE_SERVICE_ROLE_KEY: Boolean(serviceKey),
    SUPABASE_SERVICE_KEY_IS_SECRET: serviceKey.startsWith('sb_secret_'),
    SUPABASE_SERVICE_KEY_IS_JWT: serviceKey.startsWith('eyJ'),
    SUPABASE_SERVICE_KEY_IS_SHORT_TOKEN: serviceKey.length > 0 && serviceKey.length < 30,
  };
}

function createApiKeySafeFetch(apiKey: string): typeof fetch {
  const isNewFormatKey =
    apiKey.startsWith('sb_secret_') || apiKey.startsWith('sb_publishable_');
  return async (input, init) => {
    if (!isNewFormatKey) {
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

export function getSupabaseAdminClient(): SupabaseClient | null {
  const rawUrl = readRawSupabaseUrl();
  const serviceRoleKey = readServiceRoleKey();
  if (!isValidHttpUrl(rawUrl) || !serviceRoleKey) {
    return null;
  }
  const supabaseUrl = new URL(rawUrl).origin;
  const fingerprint = `${supabaseUrl}::${serviceRoleKey.length}::${serviceRoleKey.slice(0, 6)}`;
  if (!cachedAdminClient || cachedKeyFingerprint !== fingerprint) {
    try {
      cachedAdminClient = createClient(supabaseUrl, serviceRoleKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
        global: {
          fetch: createApiKeySafeFetch(serviceRoleKey),
        },
      });
      cachedKeyFingerprint = fingerprint;
    } catch {
      return null;
    }
  }
  return cachedAdminClient;
}

export function createSupabaseAnonClient(): SupabaseClient | null {
  const rawUrl = readRawSupabaseUrl();
  const anonKey = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!isValidHttpUrl(rawUrl) || !anonKey) {
    return null;
  }
  try {
    const supabaseUrl = new URL(rawUrl).origin;
    return createClient(supabaseUrl, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      global: {
        fetch: createApiKeySafeFetch(anonKey),
      },
    });
  } catch {
    return null;
  }
}
