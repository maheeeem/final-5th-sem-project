/**
 * Open Schedule - Class Timetable Service
 * Manages recurring weekly classes in public.class_sessions.
 */

import { getSupabase, isDemoMode } from '../config/supabaseClient.js';
import { authService } from './authService.js';
import { mockStorage } from './mockStorage.js';

export const timetableService = {
  /**
   * Fetches all recurring weekly classes for the student with joined subject.
   */
  async getClassSessions() {
    const user = await authService.getCurrentUser();
    if (!user) return [];

    const supabase = getSupabase();
    if (!supabase || isDemoMode()) {
      return await mockStorage.getClassSessions(user.id);
    }

    try {
      const { data, error } = await supabase
        .from('class_sessions')
        .select(`
          *,
          subject:subjects(id, subject_name, course_code, is_active)
        `)
        .eq('user_id', user.id)
        .order('weekday', { ascending: true })
        .order('start_time', { ascending: true });

      if (error) throw error;
      return data || [];
    } catch (err) {
      console.error('Failed to load class sessions from Supabase:', err);
      return await mockStorage.getClassSessions(user.id);
    }
  },

  /**
   * Creates a new recurring class session.
   */
  async createClassSession(sessionData) {
    const user = await authService.getCurrentUser();
    if (!user) throw new Error('Not authenticated.');

    const supabase = getSupabase();
    if (!supabase || isDemoMode()) {
      return await mockStorage.createClassSession(user.id, sessionData);
    }

    try {
      const payload = {
        user_id: user.id,
        subject_id: sessionData.subject_id,
        weekday: Number(sessionData.weekday),
        start_time: sessionData.start_time,
        end_time: sessionData.end_time,
        is_active: sessionData.is_active !== false
      };

      const { data, error } = await supabase
        .from('class_sessions')
        .insert(payload)
        .select(`
          *,
          subject:subjects(id, subject_name, course_code)
        `)
        .single();

      if (error) throw error;
      return data;
    } catch (err) {
      console.error('Failed to create class session:', err);
      throw err;
    }
  },

  /**
   * Updates an existing class session.
   */
  async updateClassSession(sessionId, updates) {
    const user = await authService.getCurrentUser();
    if (!user) throw new Error('Not authenticated.');

    const supabase = getSupabase();
    if (!supabase || isDemoMode()) {
      return await mockStorage.updateClassSession(user.id, sessionId, updates);
    }

    try {
      const payload = {
        ...updates,
        updated_at: new Date().toISOString()
      };

      const { data, error } = await supabase
        .from('class_sessions')
        .update(payload)
        .eq('id', sessionId)
        .eq('user_id', user.id)
        .select(`
          *,
          subject:subjects(id, subject_name, course_code)
        `)
        .single();

      if (error) throw error;
      return data;
    } catch (err) {
      console.error('Failed to update class session:', err);
      throw err;
    }
  },

  /**
   * Deletes a class session.
   */
  async deleteClassSession(sessionId) {
    const user = await authService.getCurrentUser();
    if (!user) throw new Error('Not authenticated.');

    const supabase = getSupabase();
    if (!supabase || isDemoMode()) {
      return await mockStorage.deleteClassSession(user.id, sessionId);
    }

    try {
      const { error } = await supabase
        .from('class_sessions')
        .delete()
        .eq('id', sessionId)
        .eq('user_id', user.id);

      if (error) throw error;
      return true;
    } catch (err) {
      console.error('Failed to delete class session:', err);
      throw err;
    }
  }
};
