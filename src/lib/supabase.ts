import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
const rawPublishableKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim();

// Prefer the standard anon key if set, otherwise fall back to the newer publishable key.
const rawClientKey = rawAnonKey || rawPublishableKey;

function isValidSupabaseUrl(value: string): boolean {
  if (
    !value ||
    value.includes('YOUR_SUPABASE_URL') ||
    value.includes('YOUR_PROJECT_REF')
  ) {
    return false;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isPlaceholderKey(value: string): boolean {
  return (
    !value ||
    value.includes('YOUR_SUPABASE_ANON_KEY') ||
    value.includes('YOUR_SUPABASE_PUBLISHABLE_KEY')
  );
}

/**
 * Basic client-side safety check to prevent accidentally bundling a privileged
 * Supabase secret / service_role key into public browser code.
 */
function looksLikePrivateServerKey(value: string): boolean {
  if (!value) return false;
  if (value.startsWith('sb_secret_')) return true;
  // Detect JWTs whose decoded payload declares role === "service_role"
  const parts = value.split('.');
  if (parts.length === 3 && typeof atob === 'function') {
    try {
      const normalized = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
      const payload = JSON.parse(atob(padded)) as { role?: string };
      if (payload?.role === 'service_role') return true;
    } catch {
      // Non-JWT or malformed token; ignore safely
    }
  }
  return false;
}

const hasUnsafeKey = looksLikePrivateServerKey(rawClientKey);
const hasValidUrl = isValidSupabaseUrl(rawUrl);

if (hasUnsafeKey && typeof console !== 'undefined') {
  console.warn(
    '[NAVARAS Security] Supabase browser client disabled because a private secret/service_role key (sb_secret_* or service_role JWT) was detected in a frontend VITE_ variable. ' +
      'Remove it from VITE_SUPABASE_ANON_KEY / VITE_SUPABASE_PUBLISHABLE_KEY, rotate the secret key in Supabase, and use only your public sb_publishable_* or anon key.'
  );
} else if (rawUrl && !hasValidUrl && typeof console !== 'undefined') {
  console.warn(
    '[NAVARAS] VITE_SUPABASE_URL must be your Supabase Project URL (e.g. https://<project-ref>.supabase.co), not an API key. ' +
      'Continuing on the primary Firebase Auth + Express/PostgreSQL backend.'
  );
}

export const isSupabaseConfigured =
  hasValidUrl && !isPlaceholderKey(rawClientKey) && !hasUnsafeKey;

export const supabaseConfigStatus: 'configured' | 'missing' | 'unsafe_key' = hasUnsafeKey
  ? 'unsafe_key'
  : isSupabaseConfigured
    ? 'configured'
    : 'missing';

if (!isSupabaseConfigured && !hasUnsafeKey && !rawUrl && typeof console !== 'undefined') {
  console.warn(
    '[NAVARAS] Supabase credentials (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY or VITE_SUPABASE_PUBLISHABLE_KEY) are not configured. ' +
      'Using the primary Firebase Auth + Express/PostgreSQL backend without crashing.'
  );
}

/**
 * Shared Supabase browser client instance (public client key only).
 * Returns `null` when credentials are missing, placeholders, or unsafe.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(rawUrl, rawClientKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
