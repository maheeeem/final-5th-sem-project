/**
 * Open Schedule - Demonstration & Local Storage Store
 * Used ONLY when running in Demonstration Mode (e.g. before student inputs sb_publishable_ key).
 * Clearly labelled in the UI as required by Master Specification Section 8 & 20.
 */

import { generateUuid } from '../utils/helpers.js';

const STORAGE_KEYS = {
  PROFILES: 'open_schedule_demo_profiles',
  SUBJECTS: 'open_schedule_demo_subjects',
  CLASSES: 'open_schedule_demo_classes',
  TASKS: 'open_schedule_demo_tasks',
  STUDY_SESSIONS: 'open_schedule_demo_study_sessions'
};

function getItems(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function setItems(key, items) {
  localStorage.setItem(key, JSON.stringify(items));
}

export function seedDemoDataIfEmpty(userId = '00000000-0000-4000-a000-000000000001') {
  if (getItems(STORAGE_KEYS.SUBJECTS)) {
    return; // Already initialized
  }

  // Profile
  const profile = {
    user_id: userId,
    display_name: 'Zainab Ali',
    available_study_hours: 28.0,
    timezone: 'Asia/Karachi',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  setItems(STORAGE_KEYS.PROFILES, [profile]);

  // Subjects
  const sub1 = { id: 's1111111-1111-4111-a111-111111111111', user_id: userId, subject_name: 'Data Structures & Algorithms', course_code: 'CS301', is_active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  const sub2 = { id: 's2222222-2222-4222-a222-222222222222', user_id: userId, subject_name: 'Database Systems', course_code: 'CS304', is_active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  const sub3 = { id: 's3333333-3333-4333-a333-333333333333', user_id: userId, subject_name: 'Software Architecture & Design', course_code: 'SE402', is_active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  const sub4 = { id: 's4444444-4444-4444-a444-444444444444', user_id: userId, subject_name: 'Applied Linear Algebra', course_code: 'MATH201', is_active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  const subArchived = { id: 's5555555-5555-4555-a555-555555555555', user_id: userId, subject_name: 'Technical Writing (Spring)', course_code: 'HUM102', is_active: false, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  setItems(STORAGE_KEYS.SUBJECTS, [sub1, sub2, sub3, sub4, subArchived]);

  // Recurring Classes (1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri)
  const classes = [
    { id: generateUuid(), user_id: userId, subject_id: sub1.id, weekday: 1, start_time: '09:00:00', end_time: '10:30:00', is_active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
    { id: generateUuid(), user_id: userId, subject_id: sub2.id, weekday: 1, start_time: '11:00:00', end_time: '12:30:00', is_active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
    { id: generateUuid(), user_id: userId, subject_id: sub3.id, weekday: 2, start_time: '10:00:00', end_time: '11:30:00', is_active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
    { id: generateUuid(), user_id: userId, subject_id: sub4.id, weekday: 3, start_time: '09:00:00', end_time: '10:30:00', is_active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
    { id: generateUuid(), user_id: userId, subject_id: sub1.id, weekday: 3, start_time: '13:00:00', end_time: '14:30:00', is_active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
    { id: generateUuid(), user_id: userId, subject_id: sub2.id, weekday: 4, start_time: '11:00:00', end_time: '12:30:00', is_active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString() }
  ];
  setItems(STORAGE_KEYS.CLASSES, classes);

  // Reference times relative to today
  const now = new Date();
  const dPlus1 = new Date(now.getTime() + 1 * 24 * 60 * 60 * 1000).toISOString();
  const dPlus2 = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000).toISOString();
  const dPlus4 = new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000).toISOString();
  const dPlus6 = new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000).toISOString();
  const dOverdue = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000).toISOString();

  // Tasks
  const task1 = {
    id: 't1111111-1111-4111-a111-111111111111',
    user_id: userId,
    subject_id: sub1.id,
    title: 'B-Tree & Red-Black Tree Implementation',
    task_type: 'project',
    due_at: dPlus2,
    estimated_remaining_hours: 14.0,
    importance: 5,
    status: 'in_progress',
    completed_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  const task2 = {
    id: 't2222222-2222-4222-a222-222222222222',
    user_id: userId,
    subject_id: sub2.id,
    title: 'SQL Normalization & Indexing Quiz',
    task_type: 'quiz',
    due_at: dPlus1,
    estimated_remaining_hours: 4.5,
    importance: 4,
    status: 'pending',
    completed_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  const task3 = {
    id: 't3333333-3333-4333-a333-333333333333',
    user_id: userId,
    subject_id: sub3.id,
    title: 'Microservices Architecture Case Study',
    task_type: 'assignment',
    due_at: dPlus4,
    estimated_remaining_hours: 8.0,
    importance: 4,
    status: 'pending',
    completed_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  const task4 = {
    id: 't4444444-4444-4444-a444-444444444444',
    user_id: userId,
    subject_id: sub4.id,
    title: 'Eigenvalues & Vector Spaces Practice',
    task_type: 'assignment',
    due_at: dOverdue,
    estimated_remaining_hours: 3.5,
    importance: 3,
    status: 'pending',
    completed_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  const task5 = {
    id: 't5555555-5555-4555-a555-555555555555',
    user_id: userId,
    subject_id: sub1.id,
    title: 'Binary Search Trees Warmup',
    task_type: 'assignment',
    due_at: dOverdue,
    estimated_remaining_hours: 3.0,
    importance: 2,
    status: 'completed',
    completed_at: dOverdue,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  setItems(STORAGE_KEYS.TASKS, [task1, task2, task3, task4, task5]);

  // Planned & completed study sessions
  const sess1 = {
    id: generateUuid(),
    user_id: userId,
    task_id: task1.id,
    title: 'Implement Red-Black Tree Balancing',
    start_at: new Date(now.getTime() + 3 * 60 * 60 * 1000).toISOString(),
    end_at: new Date(now.getTime() + 5 * 60 * 60 * 1000).toISOString(),
    status: 'planned',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  const sess2 = {
    id: generateUuid(),
    user_id: userId,
    task_id: null,
    title: 'General Math Review & Linear Algebra',
    start_at: new Date(now.getTime() + 26 * 60 * 60 * 1000).toISOString(),
    end_at: new Date(now.getTime() + 28 * 60 * 60 * 1000).toISOString(),
    status: 'planned',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  setItems(STORAGE_KEYS.STUDY_SESSIONS, [sess1, sess2]);
}

export const mockStorage = {
  // Profiles
  async getProfile(userId) {
    seedDemoDataIfEmpty(userId);
    const profiles = getItems(STORAGE_KEYS.PROFILES) || [];
    let found = profiles.find(p => p.user_id === userId);
    if (!found) {
      found = {
        user_id: userId,
        display_name: 'Student',
        available_study_hours: 25.0,
        timezone: 'Asia/Karachi',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      profiles.push(found);
      setItems(STORAGE_KEYS.PROFILES, profiles);
    }
    return found;
  },

  async updateProfile(userId, updates) {
    seedDemoDataIfEmpty(userId);
    const profiles = getItems(STORAGE_KEYS.PROFILES) || [];
    const index = profiles.findIndex(p => p.user_id === userId);
    if (index >= 0) {
      profiles[index] = { ...profiles[index], ...updates, updated_at: new Date().toISOString() };
      setItems(STORAGE_KEYS.PROFILES, profiles);
      return profiles[index];
    }
    const created = { user_id: userId, ...updates, updated_at: new Date().toISOString() };
    profiles.push(created);
    setItems(STORAGE_KEYS.PROFILES, profiles);
    return created;
  },

  // Subjects
  async getSubjects(userId) {
    seedDemoDataIfEmpty(userId);
    const subs = getItems(STORAGE_KEYS.SUBJECTS) || [];
    return subs.filter(s => s.user_id === userId);
  },

  async createSubject(userId, subject) {
    seedDemoDataIfEmpty(userId);
    const subs = getItems(STORAGE_KEYS.SUBJECTS) || [];
    const newSubject = {
      id: generateUuid(),
      user_id: userId,
      subject_name: subject.subject_name,
      course_code: subject.course_code || null,
      is_active: subject.is_active !== false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    subs.push(newSubject);
    setItems(STORAGE_KEYS.SUBJECTS, subs);
    return newSubject;
  },

  async updateSubject(userId, subjectId, updates) {
    const subs = getItems(STORAGE_KEYS.SUBJECTS) || [];
    const idx = subs.findIndex(s => s.id === subjectId && s.user_id === userId);
    if (idx < 0) throw new Error('Subject not found');
    subs[idx] = { ...subs[idx], ...updates, updated_at: new Date().toISOString() };
    setItems(STORAGE_KEYS.SUBJECTS, subs);
    return subs[idx];
  },

  async deleteSubject(userId, subjectId) {
    // Check ON DELETE RESTRICT: Associated tasks or classes
    const tasks = getItems(STORAGE_KEYS.TASKS) || [];
    const classes = getItems(STORAGE_KEYS.CLASSES) || [];

    const hasTasks = tasks.some(t => t.subject_id === subjectId && t.user_id === userId);
    const hasClasses = classes.some(c => c.subject_id === subjectId && c.user_id === userId);

    if (hasTasks || hasClasses) {
      throw new Error('Cannot permanently delete this subject because it has associated academic tasks or class timetable sessions. Archive the subject instead.');
    }

    const subs = getItems(STORAGE_KEYS.SUBJECTS) || [];
    const filtered = subs.filter(s => !(s.id === subjectId && s.user_id === userId));
    setItems(STORAGE_KEYS.SUBJECTS, filtered);
    return true;
  },

  // Tasks
  async getTasks(userId) {
    seedDemoDataIfEmpty(userId);
    const tasks = getItems(STORAGE_KEYS.TASKS) || [];
    const subs = getItems(STORAGE_KEYS.SUBJECTS) || [];
    return tasks
      .filter(t => t.user_id === userId)
      .map(t => ({
        ...t,
        subject: subs.find(s => s.id === t.subject_id) || null
      }));
  },

  async createTask(userId, task) {
    seedDemoDataIfEmpty(userId);
    const tasks = getItems(STORAGE_KEYS.TASKS) || [];
    const newTask = {
      id: generateUuid(),
      user_id: userId,
      subject_id: task.subject_id,
      title: task.title,
      task_type: task.task_type,
      due_at: task.due_at,
      estimated_remaining_hours: Number(task.estimated_remaining_hours),
      importance: Number(task.importance),
      status: task.status || 'pending',
      completed_at: task.status === 'completed' ? new Date().toISOString() : null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    tasks.push(newTask);
    setItems(STORAGE_KEYS.TASKS, tasks);
    return newTask;
  },

  async updateTask(userId, taskId, updates) {
    const tasks = getItems(STORAGE_KEYS.TASKS) || [];
    const idx = tasks.findIndex(t => t.id === taskId && t.user_id === userId);
    if (idx < 0) throw new Error('Task not found');

    const previousStatus = tasks[idx].status;
    let completed_at = tasks[idx].completed_at;

    // Database automatic trigger behavior simulation
    if (updates.status === 'completed' && previousStatus !== 'completed') {
      completed_at = new Date().toISOString();
    } else if (updates.status && updates.status !== 'completed') {
      completed_at = null;
    }

    tasks[idx] = {
      ...tasks[idx],
      ...updates,
      completed_at,
      updated_at: new Date().toISOString()
    };
    setItems(STORAGE_KEYS.TASKS, tasks);
    return tasks[idx];
  },

  async deleteTask(userId, taskId) {
    // ON DELETE CASCADE: Deletes linked study sessions
    const sessions = getItems(STORAGE_KEYS.STUDY_SESSIONS) || [];
    const remainingSessions = sessions.filter(s => !(s.task_id === taskId && s.user_id === userId));
    setItems(STORAGE_KEYS.STUDY_SESSIONS, remainingSessions);

    const tasks = getItems(STORAGE_KEYS.TASKS) || [];
    const filteredTasks = tasks.filter(t => !(t.id === taskId && t.user_id === userId));
    setItems(STORAGE_KEYS.TASKS, filteredTasks);
    return true;
  },

  // Class Sessions (Timetable)
  async getClassSessions(userId) {
    seedDemoDataIfEmpty(userId);
    const classes = getItems(STORAGE_KEYS.CLASSES) || [];
    const subs = getItems(STORAGE_KEYS.SUBJECTS) || [];
    return classes
      .filter(c => c.user_id === userId)
      .map(c => ({
        ...c,
        subject: subs.find(s => s.id === c.subject_id) || null
      }));
  },

  async createClassSession(userId, cls) {
    seedDemoDataIfEmpty(userId);
    const classes = getItems(STORAGE_KEYS.CLASSES) || [];
    const newClass = {
      id: generateUuid(),
      user_id: userId,
      subject_id: cls.subject_id,
      weekday: Number(cls.weekday),
      start_time: cls.start_time,
      end_time: cls.end_time,
      is_active: cls.is_active !== false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    classes.push(newClass);
    setItems(STORAGE_KEYS.CLASSES, classes);
    return newClass;
  },

  async updateClassSession(userId, classId, updates) {
    const classes = getItems(STORAGE_KEYS.CLASSES) || [];
    const idx = classes.findIndex(c => c.id === classId && c.user_id === userId);
    if (idx < 0) throw new Error('Class session not found');
    classes[idx] = { ...classes[idx], ...updates, updated_at: new Date().toISOString() };
    setItems(STORAGE_KEYS.CLASSES, classes);
    return classes[idx];
  },

  async deleteClassSession(userId, classId) {
    const classes = getItems(STORAGE_KEYS.CLASSES) || [];
    const filtered = classes.filter(c => !(c.id === classId && c.user_id === userId));
    setItems(STORAGE_KEYS.CLASSES, filtered);
    return true;
  },

  // Study Sessions
  async getStudySessions(userId) {
    seedDemoDataIfEmpty(userId);
    const sessions = getItems(STORAGE_KEYS.STUDY_SESSIONS) || [];
    const tasks = getItems(STORAGE_KEYS.TASKS) || [];
    return sessions
      .filter(s => s.user_id === userId)
      .map(s => ({
        ...s,
        task: s.task_id ? tasks.find(t => t.id === s.task_id) || null : null
      }));
  },

  async createStudySession(userId, sess) {
    seedDemoDataIfEmpty(userId);
    const sessions = getItems(STORAGE_KEYS.STUDY_SESSIONS) || [];
    const newSession = {
      id: generateUuid(),
      user_id: userId,
      task_id: sess.task_id || null,
      title: sess.title || null,
      start_at: sess.start_at,
      end_at: sess.end_at,
      status: sess.status || 'planned',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    sessions.push(newSession);
    setItems(STORAGE_KEYS.STUDY_SESSIONS, sessions);
    return newSession;
  },

  async updateStudySession(userId, sessionId, updates) {
    const sessions = getItems(STORAGE_KEYS.STUDY_SESSIONS) || [];
    const idx = sessions.findIndex(s => s.id === sessionId && s.user_id === userId);
    if (idx < 0) throw new Error('Study session not found');
    sessions[idx] = { ...sessions[idx], ...updates, updated_at: new Date().toISOString() };
    setItems(STORAGE_KEYS.STUDY_SESSIONS, sessions);
    return sessions[idx];
  },

  async deleteStudySession(userId, sessionId) {
    const sessions = getItems(STORAGE_KEYS.STUDY_SESSIONS) || [];
    const filtered = sessions.filter(s => !(s.id === sessionId && s.user_id === userId));
    setItems(STORAGE_KEYS.STUDY_SESSIONS, filtered);
    return true;
  }
};
