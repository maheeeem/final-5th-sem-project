/**
 * Open Schedule - Academic Task Management Page
 * Handles task creation, updates, completion flows with study session resolution,
 * cascading delete confirmations, multi-criteria filtering, and priority scoring.
 */

import { taskService } from '../services/taskService.js';
import { subjectService } from '../services/subjectService.js';
import { rankTasks } from '../logic/priorityCalculator.js';
import { validateAcademicTask } from '../utils/validation.js';
import { formatDateTime, toDateTimeLocalString } from '../utils/dateTime.js';
import { escapeHtml, formatHours } from '../utils/helpers.js';

export async function renderTasks(container, onRefreshNeeded, onOpenAddTaskModal) {
  container.innerHTML = `
    <div style="padding: 2rem; text-align: center; color: var(--text-muted);">
      Loading academic tasks...
    </div>
  `;

  const [rawTasks, subjects] = await Promise.all([
    taskService.getTasks(),
    subjectService.getSubjects()
  ]);

  const now = new Date();
  // Rank all tasks using transparent priority formula
  let rankedTasks = rankTasks(rawTasks, now);

  // Completed tasks are excluded from rankTasks, so append completed tasks with priorityScore 0
  const completedTasks = rawTasks
    .filter(t => t.status === 'completed')
    .map(t => ({
      ...t,
      priorityScore: 0,
      priorityLabel: 'Completed',
      priorityClass: 'status-completed',
      priorityExplanation: 'Completed tasks are excluded from active priority ranking.',
      dueTime: t.due_at ? new Date(t.due_at).getTime() : 0
    }));

  let allTasks = [...rankedTasks, ...completedTasks];

  // Filtering states
  let filterStatus = 'all'; // 'all' | 'pending' | 'in_progress' | 'completed' | 'overdue' | 'upcoming'
  let filterType = 'all'; // 'all' | 'assignment' | 'quiz' | 'project' | 'exam'
  let filterSubject = 'all';
  let sortBy = 'priority'; // 'priority' | 'deadline' | 'importance' | 'title'
  let searchQuery = '';

  function renderView() {
    let filtered = allTasks.filter(task => {
      // Status filter
      if (filterStatus === 'pending' && task.status !== 'pending') return false;
      if (filterStatus === 'in_progress' && task.status !== 'in_progress') return false;
      if (filterStatus === 'completed' && task.status !== 'completed') return false;
      if (filterStatus === 'overdue') {
        const isPast = task.due_at && new Date(task.due_at).getTime() < now.getTime();
        if (!isPast || task.status === 'completed') return false;
      }
      if (filterStatus === 'upcoming') {
        const isFuture = task.due_at && new Date(task.due_at).getTime() >= now.getTime();
        if (!isFuture || task.status === 'completed') return false;
      }

      // Type filter
      if (filterType !== 'all' && task.task_type !== filterType) return false;

      // Subject filter
      if (filterSubject !== 'all' && task.subject_id !== filterSubject) return false;

      // Search query
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const titleMatch = (task.title || '').toLowerCase().includes(q);
        const subjMatch = (task.subject?.subject_name || '').toLowerCase().includes(q);
        const codeMatch = (task.subject?.course_code || '').toLowerCase().includes(q);
        return titleMatch || subjMatch || codeMatch;
      }

      return true;
    });

    // Sorting
    filtered.sort((a, b) => {
      if (sortBy === 'priority') {
        return (b.priorityScore || 0) - (a.priorityScore || 0);
      }
      if (sortBy === 'deadline') {
        const timeA = a.due_at ? new Date(a.due_at).getTime() : Infinity;
        const timeB = b.due_at ? new Date(b.due_at).getTime() : Infinity;
        return timeA - timeB;
      }
      if (sortBy === 'importance') {
        return (b.importance || 0) - (a.importance || 0);
      }
      if (sortBy === 'title') {
        return (a.title || '').localeCompare(b.title || '');
      }
      return 0;
    });

    container.innerHTML = `
      <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 1.5rem;">
        <div>
          <h1 style="font-size: 1.6rem;">Academic Tasks</h1>
          <p style="font-size: 0.92rem; margin-top: 0.2rem;">
            Manage assignments, quizzes, projects, and examinations with transparent priority ranking.
          </p>
        </div>
        <button id="btn-create-task" class="btn btn-primary">
          <svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          Add Task
        </button>
      </div>

      <div id="task-alert" style="display: none;"></div>

      <!-- Filters & Controls Bar -->
      <div class="filter-bar">
        <!-- Status Tabs -->
        <div class="filter-group">
          <button type="button" class="btn btn-sm ${filterStatus === 'all' ? 'btn-primary' : 'btn-secondary'}" data-status="all">
            All (${allTasks.length})
          </button>
          <button type="button" class="btn btn-sm ${filterStatus === 'pending' ? 'btn-primary' : 'btn-secondary'}" data-status="pending">
            Pending (${allTasks.filter(t => t.status === 'pending').length})
          </button>
          <button type="button" class="btn btn-sm ${filterStatus === 'in_progress' ? 'btn-primary' : 'btn-secondary'}" data-status="in_progress">
            In Progress (${allTasks.filter(t => t.status === 'in_progress').length})
          </button>
          <button type="button" class="btn btn-sm ${filterStatus === 'completed' ? 'btn-primary' : 'btn-secondary'}" data-status="completed">
            Completed (${allTasks.filter(t => t.status === 'completed').length})
          </button>
          <button type="button" class="btn btn-sm ${filterStatus === 'overdue' ? 'btn-primary' : 'btn-secondary'}" data-status="overdue">
            Overdue (${allTasks.filter(t => t.status !== 'completed' && t.due_at && new Date(t.due_at).getTime() < now.getTime()).length})
          </button>
        </div>

        <!-- Dropdown filters & search -->
        <div class="filter-group" style="gap: 0.5rem;">
          <!-- Type Filter -->
          <select id="filter-type-select" class="form-control" style="width: auto; padding: 0.35rem 0.65rem; font-size: 0.85rem;">
            <option value="all" ${filterType === 'all' ? 'selected' : ''}>All Types</option>
            <option value="assignment" ${filterType === 'assignment' ? 'selected' : ''}>Assignments</option>
            <option value="quiz" ${filterType === 'quiz' ? 'selected' : ''}>Quizzes</option>
            <option value="project" ${filterType === 'project' ? 'selected' : ''}>Projects</option>
            <option value="exam" ${filterType === 'exam' ? 'selected' : ''}>Exams</option>
          </select>

          <!-- Subject Filter -->
          <select id="filter-subject-select" class="form-control" style="width: auto; padding: 0.35rem 0.65rem; font-size: 0.85rem;">
            <option value="all">All Subjects</option>
            ${subjects.map(s => `
              <option value="${s.id}" ${filterSubject === s.id ? 'selected' : ''}>
                ${escapeHtml(s.course_code ? `${s.course_code} - ${s.subject_name}` : s.subject_name)}
              </option>
            `).join('')}
          </select>

          <!-- Sort -->
          <select id="sort-select" class="form-control" style="width: auto; padding: 0.35rem 0.65rem; font-size: 0.85rem;">
            <option value="priority" ${sortBy === 'priority' ? 'selected' : ''}>Sort by Priority Score</option>
            <option value="deadline" ${sortBy === 'deadline' ? 'selected' : ''}>Sort by Deadline</option>
            <option value="importance" ${sortBy === 'importance' ? 'selected' : ''}>Sort by Importance</option>
            <option value="title" ${sortBy === 'title' ? 'selected' : ''}>Sort by Title</option>
          </select>

          <!-- Search Input -->
          <input type="text" id="task-search-input" class="form-control search-input" placeholder="Search tasks..." value="${escapeHtml(searchQuery)}" />
        </div>
      </div>

      <!-- Tasks List / Table -->
      <div class="card" style="padding: 0; overflow: hidden;">
        ${filtered.length === 0 ? `
          <div class="empty-state">
            <div class="empty-state-icon">
              <svg viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
            </div>
            <h3>No Tasks Found</h3>
            <p>${searchQuery || filterStatus !== 'all' ? 'No tasks matched your active filters.' : 'You have not created any academic tasks yet. Add an assignment, quiz, project, or exam.'}</p>
            <button id="empty-add-task-btn" class="btn btn-primary btn-sm">Add First Task</button>
          </div>
        ` : `
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Priority</th>
                  <th>Task Title</th>
                  <th>Subject</th>
                  <th>Type</th>
                  <th>Deadline</th>
                  <th>Effort</th>
                  <th>Importance</th>
                  <th>Status</th>
                  <th style="text-align: right;">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.map(t => {
                  const isTaskOverdue = t.status !== 'completed' && t.due_at && new Date(t.due_at).getTime() < now.getTime();
                  return `
                    <tr>
                      <td>
                        ${t.status === 'completed' ? `
                          <span class="badge status-completed">Done</span>
                        ` : `
                          <div style="display: flex; align-items: center; gap: 0.4rem;">
                            <span class="badge ${t.priorityClass}">${t.priorityScore}</span>
                            <span style="font-size: 0.75rem; color: var(--text-muted);">${t.priorityLabel}</span>
                          </div>
                        `}
                      </td>
                      <td style="font-weight: 600; max-width: 260px;">
                        <div>${escapeHtml(t.title)}</div>
                        ${t.priorityExplanation && t.status !== 'completed' ? `
                          <div style="font-size: 0.72rem; color: var(--text-muted); font-weight: normal; margin-top: 0.15rem;">
                            ${escapeHtml(t.priorityExplanation)}
                          </div>
                        ` : ''}
                      </td>
                      <td>
                        <span class="badge-tag">
                          ${escapeHtml(t.subject?.course_code || t.subject?.subject_name || '—')}
                        </span>
                      </td>
                      <td>
                        <span style="text-transform: capitalize; font-size: 0.85rem;">${t.task_type}</span>
                      </td>
                      <td>
                        <span style="color: ${isTaskOverdue ? 'var(--danger-color)' : 'inherit'}; font-weight: ${isTaskOverdue ? '600' : 'normal'};">
                          ${isTaskOverdue ? '⚠️ ' : ''}${formatDateTime(t.due_at)}
                        </span>
                      </td>
                      <td>${formatHours(t.estimated_remaining_hours)}</td>
                      <td>
                        <span title="Importance rating ${t.importance} out of 5">
                          ${'★'.repeat(t.importance)}${'☆'.repeat(5 - t.importance)}
                        </span>
                      </td>
                      <td>
                        <span class="badge status-${t.status.replace('_', '-')}">
                          ${t.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td style="text-align: right;">
                        <div style="display: inline-flex; gap: 0.35rem;">
                          ${t.status !== 'completed' ? `
                            <button class="btn btn-subtle btn-sm btn-complete-task" data-id="${t.id}" data-title="${escapeHtml(t.title)}" title="Mark as Completed">
                              Complete
                            </button>
                          ` : ''}
                          <button class="btn btn-secondary btn-sm btn-edit-task" data-id="${t.id}">
                            Edit
                          </button>
                          <button class="btn btn-danger btn-sm btn-delete-task" data-id="${t.id}" data-title="${escapeHtml(t.title)}">
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>
    `;

    attachEvents();
  }

  function showAlert(msg, type = 'danger') {
    const alertEl = container.querySelector('#task-alert');
    if (alertEl) {
      alertEl.className = `alert alert-${type}`;
      alertEl.textContent = msg;
      alertEl.style.display = 'block';
    }
  }

  function attachEvents() {
    container.querySelector('#btn-create-task')?.addEventListener('click', () => openTaskModal(null));
    container.querySelector('#empty-add-task-btn')?.addEventListener('click', () => openTaskModal(null));

    // Status filter buttons
    container.querySelectorAll('[data-status]').forEach(btn => {
      btn.addEventListener('click', () => {
        filterStatus = btn.getAttribute('data-status');
        renderView();
      });
    });

    // Dropdown filters
    container.querySelector('#filter-type-select')?.addEventListener('change', (e) => {
      filterType = e.target.value;
      renderView();
    });
    container.querySelector('#filter-subject-select')?.addEventListener('change', (e) => {
      filterSubject = e.target.value;
      renderView();
    });
    container.querySelector('#sort-select')?.addEventListener('change', (e) => {
      sortBy = e.target.value;
      renderView();
    });
    container.querySelector('#task-search-input')?.addEventListener('input', (e) => {
      searchQuery = e.target.value.trim();
      renderView();
    });

    // Edit task
    container.querySelectorAll('.btn-edit-task').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const task = allTasks.find(t => t.id === id);
        if (task) openTaskModal(task);
      });
    });

    // Complete task flow (Section 15: Prompt for future linked study sessions)
    container.querySelectorAll('.btn-complete-task').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const title = btn.getAttribute('data-title');
        await handleTaskCompletion(id, title);
      });
    });

    // Delete task (Warn about ON DELETE CASCADE)
    container.querySelectorAll('.btn-delete-task').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const title = btn.getAttribute('data-title');
        const confirmed = confirm(`Are you sure you want to delete task "${title}"?\n\nWarning: According to database cascade rules, all planned and completed study sessions linked to this task will also be permanently deleted.`);
        if (!confirmed) return;

        try {
          await taskService.deleteTask(id);
          showAlert(`Task "${title}" and all linked study sessions deleted.`, 'success');
          await refreshData();
        } catch (err) {
          showAlert(err.message || 'Failed to delete task.');
        }
      });
    });
  }

  async function refreshData() {
    const updatedTasks = await taskService.getTasks();
    const ranked = rankTasks(updatedTasks, new Date());
    const comp = updatedTasks
      .filter(t => t.status === 'completed')
      .map(t => ({
        ...t,
        priorityScore: 0,
        priorityLabel: 'Completed',
        priorityClass: 'status-completed',
        priorityExplanation: 'Completed tasks are excluded from active priority ranking.',
        dueTime: t.due_at ? new Date(t.due_at).getTime() : 0
      }));
    allTasks = [...ranked, ...comp];
    renderView();
    if (onRefreshNeeded) onRefreshNeeded();
  }

  /**
   * Handles Task Completion with Option A / Option B for future study sessions
   */
  async function handleTaskCompletion(taskId, taskTitle) {
    const futureSessions = await taskService.getFutureLinkedStudySessions(taskId);

    if (futureSessions.length === 0) {
      // No future sessions linked, directly complete
      try {
        await taskService.completeTask(taskId);
        showAlert(`Task "${taskTitle}" marked as completed!`, 'success');
        await refreshData();
      } catch (err) {
        showAlert(err.message || 'Failed to complete task.');
      }
      return;
    }

    // Modal for Option A vs Option B
    const modalOverlay = document.createElement('div');
    modalOverlay.className = 'modal-overlay';
    modalOverlay.innerHTML = `
      <div class="modal-card">
        <div class="modal-header">
          <h3 style="font-size: 1.15rem;">Task Completion: Future Study Sessions</h3>
          <button type="button" class="btn-icon" id="modal-close-res">✕</button>
        </div>
        <div class="modal-body">
          <p style="margin-bottom: 1rem; color: var(--text-primary);">
            You have <strong>${futureSessions.length}</strong> upcoming planned study session(s) linked to "<strong>${escapeHtml(taskTitle)}</strong>".
          </p>
          <p style="font-size: 0.9rem; margin-bottom: 1.25rem;">
            Please choose how you would like to handle these upcoming sessions:
          </p>

          <div style="display: flex; flex-direction: column; gap: 0.85rem;">
            <label style="display: flex; gap: 0.75rem; padding: 0.85rem; border: 1px solid var(--border-color); border-radius: var(--radius-md); cursor: pointer;">
              <input type="radio" name="res-choice" value="convert" checked style="margin-top: 0.2rem;" />
              <div>
                <strong style="color: var(--text-primary); display: block; font-size: 0.92rem;">OPTION B (Recommended): Convert to Revision Sessions</strong>
                <span style="font-size: 0.82rem; color: var(--text-secondary); display: block; margin-top: 0.2rem;">
                  Keep the scheduled time blocks for general revision titled "Revision: ${escapeHtml(taskTitle)}".
                </span>
              </div>
            </label>

            <label style="display: flex; gap: 0.75rem; padding: 0.85rem; border: 1px solid var(--border-color); border-radius: var(--radius-md); cursor: pointer;">
              <input type="radio" name="res-choice" value="cancel" style="margin-top: 0.2rem;" />
              <div>
                <strong style="color: var(--text-primary); display: block; font-size: 0.92rem;">OPTION A: Cancel Future Sessions</strong>
                <span style="font-size: 0.82rem; color: var(--text-secondary); display: block; margin-top: 0.2rem;">
                  Mark all upcoming planned sessions as cancelled while preserving past session history.
                </span>
              </div>
            </label>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" id="modal-cancel-res">Cancel</button>
          <button type="button" class="btn btn-primary" id="modal-confirm-res">Confirm & Complete Task</button>
        </div>
      </div>
    `;

    document.body.appendChild(modalOverlay);

    const closeModal = () => modalOverlay.remove();
    modalOverlay.querySelector('#modal-close-res').addEventListener('click', closeModal);
    modalOverlay.querySelector('#modal-cancel-res').addEventListener('click', closeModal);

    modalOverlay.querySelector('#modal-confirm-res').addEventListener('click', async () => {
      const selectedOption = modalOverlay.querySelector('input[name="res-choice"]:checked')?.value || 'convert';
      closeModal();
      try {
        await taskService.completeTask(taskId, selectedOption);
        showAlert(`Task "${taskTitle}" completed and future sessions updated.`, 'success');
        await refreshData();
      } catch (err) {
        showAlert(err.message || 'Failed to complete task.');
      }
    });
  }

  // Task Add / Edit Modal
  function openTaskModal(taskToEdit = null) {
    const isEdit = Boolean(taskToEdit);
    const modalOverlay = document.createElement('div');
    modalOverlay.className = 'modal-overlay';

    const defaultDueAt = taskToEdit?.due_at
      ? toDateTimeLocalString(new Date(taskToEdit.due_at))
      : toDateTimeLocalString(new Date(Date.now() + 2 * 24 * 60 * 60 * 1000));

    modalOverlay.innerHTML = `
      <div class="modal-card" style="max-width: 600px;">
        <div class="modal-header">
          <h3 style="font-size: 1.15rem;">${isEdit ? 'Edit Academic Task' : 'Add Academic Task'}</h3>
          <button type="button" class="btn-icon" id="modal-close-task" aria-label="Close modal">✕</button>
        </div>
        <form id="task-modal-form" novalidate>
          <div class="modal-body">
            <div id="modal-task-alert" class="alert alert-danger" style="display: none;"></div>
            <div id="modal-task-warning" class="alert alert-warning" style="display: none;"></div>

            <div class="form-group">
              <label class="form-label required" for="t-title">Task Title</label>
              <input type="text" id="t-title" class="form-control" placeholder="e.g. B-Tree Implementation Project" value="${isEdit ? escapeHtml(taskToEdit.title) : ''}" required />
              <span id="err-t-title" class="form-error" style="display: none;"></span>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label required" for="t-subject">Subject</label>
                <select id="t-subject" class="form-control" required>
                  <option value="">-- Select Subject --</option>
                  ${subjects.map(s => `
                    <option value="${s.id}" ${taskToEdit?.subject_id === s.id ? 'selected' : ''}>
                      ${escapeHtml(s.course_code ? `${s.course_code} - ${s.subject_name}` : s.subject_name)}
                    </option>
                  `).join('')}
                </select>
                <span id="err-t-subject" class="form-error" style="display: none;"></span>
              </div>

              <div class="form-group">
                <label class="form-label required" for="t-type">Task Type</label>
                <select id="t-type" class="form-control" required>
                  <option value="assignment" ${taskToEdit?.task_type === 'assignment' ? 'selected' : ''}>Assignment</option>
                  <option value="quiz" ${taskToEdit?.task_type === 'quiz' ? 'selected' : ''}>Quiz</option>
                  <option value="project" ${taskToEdit?.task_type === 'project' ? 'selected' : ''}>Project</option>
                  <option value="exam" ${taskToEdit?.task_type === 'exam' ? 'selected' : ''}>Exam</option>
                </select>
                <span id="err-t-type" class="form-error" style="display: none;"></span>
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label required" for="t-due">Deadline Date & Time</label>
                <input type="datetime-local" id="t-due" class="form-control" value="${defaultDueAt}" required />
                <span id="err-t-due" class="form-error" style="display: none;"></span>
              </div>

              <div class="form-group">
                <label class="form-label required" for="t-effort">Estimated Effort (Hours)</label>
                <input type="number" id="t-effort" class="form-control" step="0.5" min="0" placeholder="e.g. 6.5" value="${isEdit ? taskToEdit.estimated_remaining_hours : '4.0'}" required />
                <span id="err-t-effort" class="form-error" style="display: none;"></span>
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label required" for="t-importance">Assessment Importance (1 to 5)</label>
                <select id="t-importance" class="form-control" required>
                  <option value="5" ${taskToEdit?.importance === 5 ? 'selected' : ''}>5 - Critical (e.g. Major Project / Final Exam)</option>
                  <option value="4" ${taskToEdit?.importance === 4 ? 'selected' : ''}>4 - High (e.g. Midterm / Key Assignment)</option>
                  <option value="3" ${!taskToEdit || taskToEdit.importance === 3 ? 'selected' : ''}>3 - Moderate (e.g. Standard Lab / Quiz)</option>
                  <option value="2" ${taskToEdit?.importance === 2 ? 'selected' : ''}>2 - Low (e.g. Homework / Warmup)</option>
                  <option value="1" ${taskToEdit?.importance === 1 ? 'selected' : ''}>1 - Minimal (e.g. Optional Practice)</option>
                </select>
                <span id="err-t-importance" class="form-error" style="display: none;"></span>
              </div>

              <div class="form-group">
                <label class="form-label required" for="t-status">Status</label>
                <select id="t-status" class="form-control" required>
                  <option value="pending" ${!taskToEdit || taskToEdit.status === 'pending' ? 'selected' : ''}>Pending</option>
                  <option value="in_progress" ${taskToEdit?.status === 'in_progress' ? 'selected' : ''}>In Progress</option>
                  <option value="completed" ${taskToEdit?.status === 'completed' ? 'selected' : ''}>Completed</option>
                </select>
                <span id="err-t-status" class="form-error" style="display: none;"></span>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" id="modal-cancel-task">Cancel</button>
            <button type="submit" class="btn btn-primary" id="modal-submit-task">
              ${isEdit ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modalOverlay);

    const closeModal = () => modalOverlay.remove();
    modalOverlay.querySelector('#modal-close-task').addEventListener('click', closeModal);
    modalOverlay.querySelector('#modal-cancel-task').addEventListener('click', closeModal);

    const form = modalOverlay.querySelector('#task-modal-form');
    const titleInput = modalOverlay.querySelector('#t-title');
    const subjInput = modalOverlay.querySelector('#t-subject');
    const typeInput = modalOverlay.querySelector('#t-type');
    const dueInput = modalOverlay.querySelector('#t-due');
    const effortInput = modalOverlay.querySelector('#t-effort');
    const impInput = modalOverlay.querySelector('#t-importance');
    const statusInput = modalOverlay.querySelector('#t-status');

    const errTitle = modalOverlay.querySelector('#err-t-title');
    const errSubj = modalOverlay.querySelector('#err-t-subject');
    const errDue = modalOverlay.querySelector('#err-t-due');
    const errEffort = modalOverlay.querySelector('#err-t-effort');
    const alertBox = modalOverlay.querySelector('#modal-task-alert');
    const warnBox = modalOverlay.querySelector('#modal-task-warning');
    const submitBtn = modalOverlay.querySelector('#modal-submit-task');

    // Past deadline warning on change
    dueInput.addEventListener('change', () => {
      if (dueInput.value && new Date(dueInput.value).getTime() < Date.now()) {
        warnBox.textContent = 'Notice: This deadline is in the past. Overdue tasks are included in workload calculations until marked completed.';
        warnBox.style.display = 'block';
      } else {
        warnBox.style.display = 'none';
      }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      alertBox.style.display = 'none';
      errTitle.style.display = 'none';
      errSubj.style.display = 'none';
      errDue.style.display = 'none';
      errEffort.style.display = 'none';

      titleInput.classList.remove('is-invalid');
      subjInput.classList.remove('is-invalid');
      dueInput.classList.remove('is-invalid');
      effortInput.classList.remove('is-invalid');

      const validation = validateAcademicTask({
        title: titleInput.value,
        subjectId: subjInput.value,
        taskType: typeInput.value,
        dueAt: dueInput.value ? new Date(dueInput.value).toISOString() : null,
        estimatedHours: effortInput.value,
        importance: impInput.value,
        status: statusInput.value
      });

      if (!validation.isValid) {
        if (validation.errors.title) {
          errTitle.textContent = validation.errors.title;
          errTitle.style.display = 'block';
          titleInput.classList.add('is-invalid');
        }
        if (validation.errors.subject_id) {
          errSubj.textContent = validation.errors.subject_id;
          errSubj.style.display = 'block';
          subjInput.classList.add('is-invalid');
        }
        if (validation.errors.due_at) {
          errDue.textContent = validation.errors.due_at;
          errDue.style.display = 'block';
          dueInput.classList.add('is-invalid');
        }
        if (validation.errors.estimated_remaining_hours) {
          errEffort.textContent = validation.errors.estimated_remaining_hours;
          errEffort.style.display = 'block';
          effortInput.classList.add('is-invalid');
        }
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving...';

      try {
        if (isEdit) {
          await taskService.updateTask(taskToEdit.id, validation.sanitized);
        } else {
          await taskService.createTask(validation.sanitized);
        }
        closeModal();
        await refreshData();
        showAlert(`Task ${isEdit ? 'updated' : 'created'} successfully!`, 'success');
      } catch (err) {
        alertBox.textContent = err.message || 'Failed to save task.';
        alertBox.style.display = 'block';
        submitBtn.disabled = false;
        submitBtn.textContent = isEdit ? 'Save Changes' : 'Create Task';
      }
    });
  }

  renderView();
}
