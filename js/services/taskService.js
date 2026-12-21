/**
 * Open Schedule - Academic Task Service
 * Manages academic tasks in public.academic_tasks.
 */

import { getSupabase, isDemoMode } from '../config/supabaseClient.js';
import { authService } from './authService.js';
import { mockStorage } from './mockStorage.js';

export const taskService = {
  /**
   * Fetches all tasks for the student, including joined subject details.
   */
  async getTasks() {
    const user = await authService.getCurrentUser();
    if (!user) return [];

    const supabase = getSupabase();
    if (!supabase || isDemoMode()) {
      return await mockStorage.getTasks(user.id);
    }

    try {
      const { data, error } = await supabase
        .from('academic_tasks')
        .select(`
          *,
          subject:subjects(id, subject_name, course_code, is_active)
        `)
        .eq('user_id', user.id)
        .order('due_at', { ascending: true });

      if (error) throw error;
      return data || [];
    } catch (err) {
      console.error('Failed to load tasks from Supabase:', err);
      return await mockStorage.getTasks(user.id);
    }
  },

  /**
   * Creates a new academic task.
   */
  async createTask(taskData) {
    const user = await authService.getCurrentUser();
    if (!user) throw new Error('Not authenticated.');

    const supabase = getSupabase();
    if (!supabase || isDemoMode()) {
      return await mockStorage.createTask(user.id, taskData);
    }

    try {
      const payload = {
        user_id: user.id,
        subject_id: taskData.subject_id,
        title: taskData.title.trim(),
        task_type: taskData.task_type,
        due_at: taskData.due_at,
        estimated_remaining_hours: Number(taskData.estimated_remaining_hours),
        importance: parseInt(taskData.importance, 10),
        status: taskData.status || 'pending'
      };

      const { data, error } = await supabase
        .from('academic_tasks')
        .insert(payload)
        .select(`
          *,
          subject:subjects(id, subject_name, course_code)
        `)
        .single();

      if (error) throw error;
      return data;
    } catch (err) {
      console.error('Failed to create task in Supabase:', err);
      throw err;
    }
  },

  /**
   * Updates an existing academic task.
   */
  async updateTask(taskId, updates) {
    const user = await authService.getCurrentUser();
    if (!user) throw new Error('Not authenticated.');

    const supabase = getSupabase();
    if (!supabase || isDemoMode()) {
      return await mockStorage.updateTask(user.id, taskId, updates);
    }

    try {
      const payload = {
        ...updates,
        updated_at: new Date().toISOString()
      };

      const { data, error } = await supabase
        .from('academic_tasks')
        .update(payload)
        .eq('id', taskId)
        .eq('user_id', user.id)
        .select(`
          *,
          subject:subjects(id, subject_name, course_code)
        `)
        .single();

      if (error) throw error;
      return data;
    } catch (err) {
      console.error('Failed to update task:', err);
      throw err;
    }
  },

  /**
   * Marks a task completed.
   * If there are future planned study sessions linked to this task:
   * Handles Option A (cancel future sessions) or Option B (convert to independent revision sessions).
   */
  async completeTask(taskId, futureSessionResolution = null) {
    const user = await authService.getCurrentUser();
    if (!user) throw new Error('Not authenticated.');

    const supabase = getSupabase();

    // 1. Mark task completed
    let updatedTask;
    if (!supabase || isDemoMode()) {
      updatedTask = await mockStorage.updateTask(user.id, taskId, { status: 'completed' });
    } else {
      const { data, error } = await supabase
        .from('academic_tasks')
        .update({
          status: 'completed',
          updated_at: new Date().toISOString()
        })
        .eq('id', taskId)
        .eq('user_id', user.id)
        .select()
        .single();
      if (error) throw error;
      updatedTask = data;
    }

    // 2. Resolve future planned study sessions if requested
    if (futureSessionResolution) {
      await this.resolveFutureLinkedStudySessions(taskId, futureSessionResolution, updatedTask?.title);
    }

    return updatedTask;
  },

  /**
   * Checks for future planned study sessions linked to this task.
   */
  async getFutureLinkedStudySessions(taskId) {
    const user = await authService.getCurrentUser();
    if (!user) return [];

    const nowIso = new Date().toISOString();
    const supabase = getSupabase();

    if (!supabase || isDemoMode()) {
      const all = await mockStorage.getStudySessions(user.id);
      return all.filter(s => s.task_id === taskId && s.status === 'planned' && s.start_at > nowIso);
    }

    try {
      const { data, error } = await supabase
        .from('study_sessions')
        .select('*')
        .eq('user_id', user.id)
        .eq('task_id', taskId)
        .eq('status', 'planned')
        .gt('start_at', nowIso);

      if (error) throw error;
      return data || [];
    } catch (err) {
      console.warn('Failed to query future linked study sessions:', err);
      return [];
    }
  },

  /**
   * Executes Option A or Option B on future linked study sessions.
   * Option A: Set status to 'cancelled'
   * Option B: Remove task_id, set title to "Revision: [Task Title]"
   */
  async resolveFutureLinkedStudySessions(taskId, option, taskTitle = 'Task') {
    const futureSessions = await this.getFutureLinkedStudySessions(taskId);
    if (!futureSessions || futureSessions.length === 0) return;

    const user = await authService.getCurrentUser();
    if (!user) return;

    const supabase = getSupabase();

    for (const sess of futureSessions) {
      if (option === 'cancel') {
        if (!supabase || isDemoMode()) {
          await mockStorage.updateStudySession(user.id, sess.id, { status: 'cancelled' });
        } else {
          await supabase
            .from('study_sessions')
            .update({ status: 'cancelled', updated_at: new Date().toISOString() })
            .eq('id', sess.id)
            .eq('user_id', user.id);
        }
      } else if (option === 'convert') {
        const revisionTitle = sess.title || `Revision: ${taskTitle}`;
        if (!supabase || isDemoMode()) {
          await mockStorage.updateStudySession(user.id, sess.id, {
            task_id: null,
            title: revisionTitle
          });
        } else {
          await supabase
            .from('study_sessions')
            .update({
              task_id: null,
              title: revisionTitle,
              updated_at: new Date().toISOString()
            })
            .eq('id', sess.id)
            .eq('user_id', user.id);
        }
      }
    }
  },

  /**
   * Deletes an academic task.
   * Note: PostgreSQL ON DELETE CASCADE will automatically delete all linked study sessions.
   */
  async deleteTask(taskId) {
    const user = await authService.getCurrentUser();
    if (!user) throw new Error('Not authenticated.');

    const supabase = getSupabase();
    if (!supabase || isDemoMode()) {
      return await mockStorage.deleteTask(user.id, taskId);
    }

    try {
      const { error } = await supabase
        .from('academic_tasks')
        .delete()
        .eq('id', taskId)
        .eq('user_id', user.id);

      if (error) throw error;
      return true;
    } catch (err) {
      console.error('Failed to delete task in Supabase:', err);
      throw err;
    }
  }
};
