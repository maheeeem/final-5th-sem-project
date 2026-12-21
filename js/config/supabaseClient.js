/**
 * Open Schedule - Supabase Client Configuration
 * Single reusable Supabase client instance using @supabase/supabase-js v2.
 * Singleton pattern: initSupabase reuses one client while its URL/key are unchanged.
 * Supports configurable Project URL & Publishable API key.
 */

import { createClient } from '@supabase/supabase-js';

// Built-in connection to the Open Schedule Supabase project.
// The publishable key is designed to be public (Row Level Security protects the data).
// A .env file (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY) can still override these.
const DEFAULT_SUPABASE_URL = 'https://qsswihxagmkoiidmkdzb.supabase.co';
const DEFAULT_SUPABASE_KEY = 'sb_publishable_ofZgHyxEjjPxVcC36TduMQ_nioq5CT3';
const STORAGE_KEY = 'open_schedule_supabase_key';
const STORAGE_URL_KEY = 'open_schedule_supabase_url';
const DEMO_MODE_KEY = 'open_schedule_demo_mode';

let supabaseInstance = null;
let currentKey = null;
let currentUrl = null;

export function getSupabaseUrl() {
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_SUPABASE_URL) {
    return import.meta.env.VITE_SUPABASE_URL.trim();
  }
  return DEFAULT_SUPABASE_URL;
}

export function getStoredKey() {
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_SUPABASE_ANON_KEY) {
    return import.meta.env.VITE_SUPABASE_ANON_KEY.trim();
  }
  return DEFAULT_SUPABASE_KEY;
}

export function saveSupabaseConfig({ url, key }) {
  const cleanKey = (key || '').trim();
  const cleanUrl = (url || '').trim();

  if (typeof window !== 'undefined' && window.localStorage) {
    if (cleanKey) {
      localStorage.setItem(STORAGE_KEY, cleanKey);
      localStorage.removeItem(DEMO_MODE_KEY);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }

    if (cleanUrl) {
      localStorage.setItem(STORAGE_URL_KEY, cleanUrl);
    } else {
      localStorage.removeItem(STORAGE_URL_KEY);
    }
  }

  // Reset client to re-initialize
  supabaseInstance = null;
  currentKey = cleanKey;
  currentUrl = cleanUrl || DEFAULT_SUPABASE_URL;
  return initSupabase();
}

export function savePublishableKey(key) {
  return saveSupabaseConfig({ url: getSupabaseUrl(), key });
}


export function isDemoMode() {
  // The app always talks to the live Supabase project when a key is configured.
  return !getStoredKey();
}

export function setDemoMode(enabled) {
  if (typeof window !== 'undefined' && window.localStorage) {
    if (enabled) {
      localStorage.setItem(DEMO_MODE_KEY, 'true');
    } else {
      localStorage.removeItem(DEMO_MODE_KEY);
    }
  }
}

/**
 * Creates and returns the single Supabase client instance.
 */
export function initSupabase() {
  const key = getStoredKey();
  const url = getSupabaseUrl();

  if (!key) {
    supabaseInstance = null;
    return null;
  }

  if (supabaseInstance && currentKey === key && currentUrl === url) {
    return supabaseInstance;
  }

  try {
    supabaseInstance = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: typeof window !== 'undefined' ? window.localStorage : undefined
      },
      db: {
        schema: 'public'
      }
    });
    currentKey = key;
    currentUrl = url;
    return supabaseInstance;
  } catch (err) {
    console.error('Failed to initialize Supabase client:', err);
    supabaseInstance = null;
    return null;
  }
}

export function getSupabase() {
  if (!supabaseInstance) {
    return initSupabase();
  }
  return supabaseInstance;
}
