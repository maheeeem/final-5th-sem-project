/**
 * Open Schedule - Authentication Service
 * Manages registration, login, logout, and session restoration via Supabase Auth.
 * This exported service object is a Singleton: every page imports the same instance.
 */

import { getSupabase, isDemoMode, setDemoMode, getStoredKey } from '../config/supabaseClient.js';
import { generateUuid } from '../utils/helpers.js';

const DEMO_USER_STORAGE_KEY = 'open_schedule_demo_user';

export const authService = {
  /**
   * Registers a new student. Passes `display_name` in user metadata
   * so the existing PostgreSQL trigger automatically creates the profile row.
   */
  async register({ email, password, displayName }) {
    const supabase = getSupabase();
    if (!supabase || isDemoMode()) {
      // Local demo student registration
      const demoUser = {
        id: generateUuid(),
        email: email.trim(),
        user_metadata: { display_name: displayName.trim() },
        created_at: new Date().toISOString()
      };
      localStorage.setItem(DEMO_USER_STORAGE_KEY, JSON.stringify(demoUser));
      setDemoMode(true);
      return { user: demoUser, error: null };
    }

    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            display_name: displayName.trim()
          }
        }
      });
      if (error) throw error;
      return { user: data.user, session: data.session, error: null };
    } catch (err) {
      return { user: null, session: null, error: err.message || 'Registration failed.' };
    }
  },

  /**
   * Logs in an existing student with Supabase Auth.
   */
  async login({ email, password }) {
    const supabase = getSupabase();
    if (!supabase || isDemoMode()) {
      let stored = null;
      try {
        stored = JSON.parse(localStorage.getItem(DEMO_USER_STORAGE_KEY) || 'null');
      } catch {}

      const user = stored || {
        id: '00000000-0000-4000-a000-000000000001',
        email: email.trim(),
        user_metadata: { display_name: 'Zainab Ali' },
        created_at: new Date().toISOString()
      };
      localStorage.setItem(DEMO_USER_STORAGE_KEY, JSON.stringify(user));
      setDemoMode(true);
      return { user, session: { access_token: 'demo-token' }, error: null };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password
      });
      if (error) throw error;
      return { user: data.user, session: data.session, error: null };
    } catch (err) {
      return { user: null, session: null, error: err.message || 'Invalid login credentials.' };
    }
  },

  /**
   * Signs the student out and clears local session state.
   */
  async logout() {
    const supabase = getSupabase();
    if (supabase && !isDemoMode()) {
      try {
        await supabase.auth.signOut();
      } catch (err) {
        console.warn('SignOut warning:', err);
      }
    }
    localStorage.removeItem(DEMO_USER_STORAGE_KEY);
    return { error: null };
  },

  /**
   * Retrieves current authenticated user or demo user.
   */
  async getCurrentUser() {
    const supabase = getSupabase();
    if (supabase && !isDemoMode()) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        return user;
      } catch {
        return null;
      }
    }

    // Demo mode user
    try {
      const stored = localStorage.getItem(DEMO_USER_STORAGE_KEY);
      if (stored) return JSON.parse(stored);
    } catch {}

    // Default demo student if in demo mode
    if (isDemoMode() || !getStoredKey()) {
      const defaultUser = {
        id: '00000000-0000-4000-a000-000000000001',
        email: 'zainab.student@university.edu',
        user_metadata: { display_name: 'Zainab Ali' },
        created_at: new Date().toISOString()
      };
      localStorage.setItem(DEMO_USER_STORAGE_KEY, JSON.stringify(defaultUser));
      return defaultUser;
    }

    return null;
  },

  /**
   * Subscribes to auth state changes.
   */
  onAuthStateChange(callback) {
    const supabase = getSupabase();
    if (supabase && !isDemoMode()) {
      const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
        callback(event, session);
      });
      return () => subscription.unsubscribe();
    }
    return () => {};
  }
};
