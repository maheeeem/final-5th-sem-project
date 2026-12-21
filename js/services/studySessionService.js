/**
 * Open Schedule - Study Session Service
 * Manages study sessions in public.study_sessions.
 */

import { getSupabase, isDemoMode } from '../config/supabaseClient.js';
import { authService } from './authService.js';
import { mockStorage } from './mockStorage.js';

export const studySessionService = {
  /**
   * Fetches all study sessions for the authenticated student.
   */
  async getStudySessions() {
    const user = await authService.getCurrentUser();
    if (!user) return [];

    const supabase = getSupabase();
    if (!supabase || isDemoMode()) {
      return await mockStorage.getStudySessions(user.id);
    }

    try {
      const { data, error } = await supabase
        .from('study_sessions')
        .select(`
          *,
          task:academic_tasks(
            id,
            title,
            task_type,
            subject:subjects(id, subject_name, course_code)
          )
        `)
        .eq('user_id', user.id)
        .order('start_at', { ascending: true });

      if (error) throw error;
      return data || [];
    } catch (err) {
      console.error('Failed to load study sessions from Supabase:', err);
      return await mockStorage.getStudySessions(user.id);
    }
  },

  /**
   * Creates a new study session (either linked to a task or independent).
   */
  async createStudySession(sessionData) {
    const user = await authService.getCurrentUser();
    if (!user) throw new Error('Not authenticated.');

    const supabase = getSupabase();
    if (!supabase || isDemoMode()) {
      return await mockStorage.createStudySession(user.id, sessionData);
    }

    try {
      const payload = {
        user_id: user.id,
        task_id: sessionData.task_id || null,
        title: sessionData.title ? sessionData.title.trim() : null,
        start_at: sessionData.start_at,
        end_at: sessionData.end_at,
        status: sessionData.status || 'planned'
      };

      const { data, error } = await supabase
        .from('study_sessions')
        .insert(payload)
        .select(`
          *,
          task:academic_tasks(
            id,
            title,
            task_type,
            subject:subjects(id, subject_name, course_code)
          )
        `)
        .single();

      if (error) throw error;
      return data;
    } catch (err) {
      console.error('Failed to create study session in Supabase:', err);
      throw err;
    }
  },

  /**
   * Updates an existing study session.
   */
  async updateStudySession(sessionId, updates) {
    const user = await authService.getCurrentUser();
    if (!user) throw new Error('Not authenticated.');

    const supabase = getSupabase();
    if (!supabase || isDemoMode()) {
      return await mockStorage.updateStudySession(user.id, sessionId, updates);
    }

    try {
      const payload = {
        ...updates,
        updated_at: new Date().toISOString()
      };

      const { data, error } = await supabase
        .from('study_sessions')
        .update(payload)
        .eq('id', sessionId)
        .eq('user_id', user.id)
        .select(`
          *,
          task:academic_tasks(
            id,
            title,
            task_type,
            subject:subjects(id, subject_name, course_code)
          )
        `)
        .single();

      if (error) throw error;
      return data;
    } catch (err) {
      console.error('Failed to update study session:', err);
      throw err;
    }
  },

  /**
   * Marks a study session as completed.
   */
  async completeStudySession(sessionId) {
    return this.updateStudySession(sessionId, { status: 'completed' });
  },

  /**
   * Cancels a study session while preserving the record.
   */
  async cancelStudySession(sessionId) {
    return this.updateStudySession(sessionId, { status: 'cancelled' });
  },

  /**
   * Permanently deletes a study session.
   */
  async deleteStudySession(sessionId) {
    const user = await authService.getCurrentUser();
    if (!user) throw new Error('Not authenticated.');

    const supabase = getSupabase();
    if (!supabase || isDemoMode()) {
      return await mockStorage.deleteStudySession(user.id, sessionId);
    }

    try {
      const { error } = await supabase
        .from('study_sessions')
        .delete()
        .eq('id', sessionId)
        .eq('user_id', user.id);

      if (error) throw error;
      return true;
    } catch (err) {
      console.error('Failed to delete study session:', err);
      throw err;
    }
  }
};
