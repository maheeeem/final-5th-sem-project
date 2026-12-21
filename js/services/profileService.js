/**
 * Open Schedule - Profile Service
 * Manages student profile and 7-day study availability in public.profiles.
 */

import { getSupabase, isDemoMode } from '../config/supabaseClient.js';
import { authService } from './authService.js';
import { mockStorage } from './mockStorage.js';

export const profileService = {
  /**
   * Fetches the profile for the currently authenticated student.
   */
  async getProfile() {
    const user = await authService.getCurrentUser();
    if (!user) return null;

    const supabase = getSupabase();
    if (!supabase || isDemoMode()) {
      return await mockStorage.getProfile(user.id);
    }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) throw error;
      return data;
    } catch (err) {
      console.error('Failed to load profile from Supabase:', err);
      // Fallback if network or table error
      return await mockStorage.getProfile(user.id);
    }
  },

  /**
   * Updates display_name, available_study_hours, and timezone.
   */
  async updateProfile(updates) {
    const user = await authService.getCurrentUser();
    if (!user) throw new Error('Not authenticated.');

    const supabase = getSupabase();
    if (!supabase || isDemoMode()) {
      return await mockStorage.updateProfile(user.id, updates);
    }

    try {
      const payload = {
        ...updates,
        updated_at: new Date().toISOString()
      };

      const { data, error } = await supabase
        .from('profiles')
        .update(payload)
        .eq('user_id', user.id)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (err) {
      console.error('Failed to update profile:', err);
      throw err;
    }
  }
};
