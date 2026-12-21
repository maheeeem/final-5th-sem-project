/**
 * Open Schedule - Subject Service
 * Manages academic subjects in public.subjects.
 */

import { getSupabase, isDemoMode } from '../config/supabaseClient.js';
import { authService } from './authService.js';
import { mockStorage } from './mockStorage.js';

export const subjectService = {
  /**
   * Fetches all subjects for the authenticated student.
   */
  async getSubjects() {
    const user = await authService.getCurrentUser();
    if (!user) return [];

    const supabase = getSupabase();
    if (!supabase || isDemoMode()) {
      return await mockStorage.getSubjects(user.id);
    }

    try {
      const { data, error } = await supabase
        .from('subjects')
        .select('*')
        .eq('user_id', user.id)
        .order('subject_name', { ascending: true });

      if (error) throw error;
      return data || [];
    } catch (err) {
      console.error('Failed to load subjects from Supabase:', err);
      return await mockStorage.getSubjects(user.id);
    }
  },

  /**
   * Creates a new academic subject.
   */
  async createSubject(input) {
    // Accepts both snake_case (from the form validator) and camelCase keys.
    const subjectName = input.subject_name ?? input.subjectName;
    const courseCode = input.course_code ?? input.courseCode;
    const user = await authService.getCurrentUser();
    if (!user) throw new Error('Not authenticated.');

    const supabase = getSupabase();
    if (!supabase || isDemoMode()) {
      return await mockStorage.createSubject(user.id, {
        subject_name: subjectName.trim(),
        course_code: courseCode ? courseCode.trim() : null,
        is_active: true
      });
    }

    try {
      const { data, error } = await supabase
        .from('subjects')
        .insert({
          user_id: user.id,
          subject_name: subjectName.trim(),
          course_code: courseCode ? courseCode.trim() : null,
          is_active: true
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (err) {
      console.error('Failed to create subject in Supabase:', err);
      throw err;
    }
  },

  /**
   * Updates an existing subject's name and/or course code.
   */
  async updateSubject(subjectId, input) {
    const subjectName = input.subject_name ?? input.subjectName;
    const courseCode = input.course_code ?? input.courseCode;
    const user = await authService.getCurrentUser();
    if (!user) throw new Error('Not authenticated.');

    const supabase = getSupabase();
    if (!supabase || isDemoMode()) {
      return await mockStorage.updateSubject(user.id, subjectId, {
        subject_name: subjectName.trim(),
        course_code: courseCode ? courseCode.trim() : null
      });
    }

    try {
      const { data, error } = await supabase
        .from('subjects')
        .update({
          subject_name: subjectName.trim(),
          course_code: courseCode ? courseCode.trim() : null,
          updated_at: new Date().toISOString()
        })
        .eq('id', subjectId)
        .eq('user_id', user.id)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (err) {
      console.error('Failed to update subject:', err);
      throw err;
    }
  },

  /**
   * Toggles subject active status (archive / restore).
   */
  async setSubjectActiveStatus(subjectId, isActive) {
    const user = await authService.getCurrentUser();
    if (!user) throw new Error('Not authenticated.');

    const supabase = getSupabase();
    if (!supabase || isDemoMode()) {
      return await mockStorage.updateSubject(user.id, subjectId, { is_active: isActive });
    }

    try {
      const { data, error } = await supabase
        .from('subjects')
        .update({
          is_active: isActive,
          updated_at: new Date().toISOString()
        })
        .eq('id', subjectId)
        .eq('user_id', user.id)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (err) {
      console.error('Failed to change subject active status:', err);
      throw err;
    }
  },

  /**
   * Permanently deletes a subject. Enforces ON DELETE RESTRICT:
   * Only permitted if subject has NO academic tasks and NO class sessions.
   */
  async deleteSubject(subjectId) {
    const user = await authService.getCurrentUser();
    if (!user) throw new Error('Not authenticated.');

    const supabase = getSupabase();
    if (!supabase || isDemoMode()) {
      return await mockStorage.deleteSubject(user.id, subjectId);
    }

    try {
      // 1. Pre-check associated tasks
      const { count: taskCount, error: taskErr } = await supabase
        .from('academic_tasks')
        .select('id', { count: 'exact', head: true })
        .eq('subject_id', subjectId)
        .eq('user_id', user.id);

      if (taskErr) throw taskErr;
      if (taskCount && taskCount > 0) {
        throw new Error(`Cannot permanently delete this subject because it has ${taskCount} associated academic task(s). Archive the subject instead.`);
      }

      // 2. Pre-check associated class sessions
      const { count: classCount, error: classErr } = await supabase
        .from('class_sessions')
        .select('id', { count: 'exact', head: true })
        .eq('subject_id', subjectId)
        .eq('user_id', user.id);

      if (classErr) throw classErr;
      if (classCount && classCount > 0) {
        throw new Error(`Cannot permanently delete this subject because it has ${classCount} associated class timetable session(s). Archive the subject instead.`);
      }

      // 3. Perform delete
      const { error: delErr } = await supabase
        .from('subjects')
        .delete()
        .eq('id', subjectId)
        .eq('user_id', user.id);

      if (delErr) throw delErr;
      return true;
    } catch (err) {
      console.error('Failed to delete subject:', err);
      throw err;
    }
  }
};
