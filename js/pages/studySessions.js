/**
 * Open Schedule - Study Session Management Page
 * Handles planning, task-linking, independent revision, status transitions,
 * and comprehensive conflict checking against classes and other sessions.
 */

import { studySessionService } from '../services/studySessionService.js';
import { taskService } from '../services/taskService.js';
import { timetableService } from '../services/timetableService.js';
import { profileService } from '../services/profileService.js';
import { checkStudySessionConflict } from '../logic/conflictChecker.js';
import { validateStudySession } from '../utils/validation.js';
import { formatDateTime, toDateTimeLocalString } from '../utils/dateTime.js';
import { escapeHtml } from '../utils/helpers.js';

export async function renderStudySessions(container, onRefreshNeeded, onOpenAddSessionModal) {
  container.innerHTML = `
    <div style="padding: 2rem; text-align: center; color: var(--text-muted);">
      Loading study sessions...
    </div>
  `;

  const [sessions, tasks, classes, profile] = await Promise.all([
    studySessionService.getStudySessions(),
    taskService.getTasks(),
    timetableService.getClassSessions(),
    profileService.getProfile()
  ]);

  let filterStatus = 'all'; // 'all' | 'planned' | 'completed' | 'cancelled'
  let filterType = 'all'; // 'all' | 'task_linked' | 'independent'

  function renderView() {
    let filtered = sessions.filter(s => {
      if (filterStatus !== 'all' && s.status !== filterStatus) return false;
      if (filterType === 'task_linked' && !s.task_id) return false;
      if (filterType === 'independent' && s.task_id) return false;
      return true;
    });

    container.innerHTML = `
      <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 1.5rem;">
        <div>
          <h1 style="font-size: 1.6rem;">Study Sessions</h1>
          <p style="font-size: 0.92rem; margin-top: 0.2rem;">
            Plan dedicated study blocks for academic tasks or independent revision with conflict checking.
          </p>
        </div>
        <button id="btn-create-session" class="btn btn-primary">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
          Plan Study Session
        </button>
      </div>

      <div id="session-alert" style="display: none;"></div>

      <!-- Filter Bar -->
      <div class="filter-bar">
        <div class="filter-group">
          <button type="button" class="btn btn-sm ${filterStatus === 'all' ? 'btn-primary' : 'btn-secondary'}" data-status="all">
            All Sessions (${sessions.length})
          </button>
          <button type="button" class="btn btn-sm ${filterStatus === 'planned' ? 'btn-primary' : 'btn-secondary'}" data-status="planned">
            Planned (${sessions.filter(s => s.status === 'planned').length})
          </button>
          <button type="button" class="btn btn-sm ${filterStatus === 'completed' ? 'btn-primary' : 'btn-secondary'}" data-status="completed">
            Completed (${sessions.filter(s => s.status === 'completed').length})
          </button>
          <button type="button" class="btn btn-sm ${filterStatus === 'cancelled' ? 'btn-primary' : 'btn-secondary'}" data-status="cancelled">
            Cancelled (${sessions.filter(s => s.status === 'cancelled').length})
          </button>
        </div>

        <div class="filter-group">
          <select id="filter-session-type" class="form-control" style="width: auto; padding: 0.35rem 0.65rem; font-size: 0.85rem;">
            <option value="all" ${filterType === 'all' ? 'selected' : ''}>All Types</option>
            <option value="task_linked" ${filterType === 'task_linked' ? 'selected' : ''}>Task-Linked Sessions</option>
            <option value="independent" ${filterType === 'independent' ? 'selected' : ''}>Independent Revision</option>
          </select>
        </div>
      </div>

      <!-- Sessions List / Table -->
      <div class="card" style="padding: 0; overflow: hidden;">
        ${filtered.length === 0 ? `
          <div class="empty-state">
            <div class="empty-state-icon">
              <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
            </div>
            <h3>No Study Sessions Found</h3>
            <p>Schedule focused study time for your academic assignments or general revision.</p>
            <button id="empty-add-session-btn" class="btn btn-primary btn-sm">Plan First Study Session</button>
          </div>
        ` : `
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Session Title / Objective</th>
                  <th>Linked Academic Task</th>
                  <th>Start Time</th>
                  <th>End Time</th>
                  <th>Status</th>
                  <th style="text-align: right;">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.map(s => {
                  const displayTitle = s.title || (s.task ? s.task.title : 'Study Session');
                  return `
                    <tr>
                      <td style="font-weight: 600;">
                        <div>${escapeHtml(displayTitle)}</div>
                        <div style="font-size: 0.75rem; color: var(--text-muted); font-weight: normal;">
                          ${s.task_id ? 'Task-Linked' : 'Independent Revision'}
                        </div>
                      </td>
                      <td>
                        ${s.task ? `
                          <div>
                            <span class="badge-tag">${escapeHtml(s.task.title)}</span>
                          </div>
                        ` : `
                          <span style="color: var(--text-muted); font-size: 0.85rem;">None (Independent)</span>
                        `}
                      </td>
                      <td>${formatDateTime(s.start_at)}</td>
                      <td>${formatDateTime(s.end_at)}</td>
                      <td>
                        <span class="badge status-${s.status}">
                          ${s.status}
                        </span>
                      </td>
                      <td style="text-align: right;">
                        <div style="display: inline-flex; gap: 0.35rem;">
                          ${s.status === 'planned' ? `
                            <button class="btn btn-subtle btn-sm btn-done-sess" data-id="${s.id}">
                              Mark Done
                            </button>
                            <button class="btn btn-secondary btn-sm btn-cancel-sess" data-id="${s.id}">
                              Cancel
                            </button>
                          ` : ''}
                          <button class="btn btn-secondary btn-sm btn-edit-sess" data-id="${s.id}">
                            Edit
                          </button>
                          <button class="btn btn-danger btn-sm btn-del-sess" data-id="${s.id}">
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
    const alertEl = container.querySelector('#session-alert');
    if (alertEl) {
      alertEl.className = `alert alert-${type}`;
      alertEl.textContent = msg;
      alertEl.style.display = 'block';
    }
  }

  function attachEvents() {
    container.querySelector('#btn-create-session')?.addEventListener('click', () => openSessionModal(null));
    container.querySelector('#empty-add-session-btn')?.addEventListener('click', () => openSessionModal(null));

    container.querySelectorAll('[data-status]').forEach(btn => {
      btn.addEventListener('click', () => {
        filterStatus = btn.getAttribute('data-status');
        renderView();
      });
    });

    container.querySelector('#filter-session-type')?.addEventListener('change', (e) => {
      filterType = e.target.value;
      renderView();
    });

    // Mark done
    container.querySelectorAll('.btn-done-sess').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        try {
          await studySessionService.completeStudySession(id);
          showAlert('Study session marked completed.', 'success');
          await reloadSessions();
        } catch (err) {
          showAlert(err.message || 'Failed to complete study session.');
        }
      });
    });

    // Cancel
    container.querySelectorAll('.btn-cancel-sess').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        try {
          await studySessionService.cancelStudySession(id);
          showAlert('Study session cancelled (history preserved).', 'success');
          await reloadSessions();
        } catch (err) {
          showAlert(err.message || 'Failed to cancel study session.');
        }
      });
    });

    // Edit
    container.querySelectorAll('.btn-edit-sess').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const sess = sessions.find(s => s.id === id);
        if (sess) openSessionModal(sess);
      });
    });

    // Delete
    container.querySelectorAll('.btn-del-sess').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const confirmed = confirm('Are you sure you want to permanently delete this study session?');
        if (!confirmed) return;
        try {
          await studySessionService.deleteStudySession(id);
          showAlert('Study session deleted.', 'success');
          await reloadSessions();
        } catch (err) {
          showAlert(err.message || 'Failed to delete study session.');
        }
      });
    });
  }

  async function reloadSessions() {
    const updated = await studySessionService.getStudySessions();
    sessions.length = 0;
    sessions.push(...updated);
    renderView();
    if (onRefreshNeeded) onRefreshNeeded();
  }

  // Modal for Add / Edit Study Session with Conflict Detection
  function openSessionModal(sessionToEdit = null) {
    const isEdit = Boolean(sessionToEdit);
    const modalOverlay = document.createElement('div');
    modalOverlay.className = 'modal-overlay';

    const defaultStart = sessionToEdit?.start_at
      ? toDateTimeLocalString(new Date(sessionToEdit.start_at))
      : toDateTimeLocalString(new Date(Date.now() + 2 * 60 * 60 * 1000));

    const defaultEnd = sessionToEdit?.end_at
      ? toDateTimeLocalString(new Date(sessionToEdit.end_at))
      : toDateTimeLocalString(new Date(Date.now() + 4 * 60 * 60 * 1000));

    modalOverlay.innerHTML = `
      <div class="modal-card" style="max-width: 580px;">
        <div class="modal-header">
          <h3 style="font-size: 1.15rem;">${isEdit ? 'Edit Study Session' : 'Plan Study Session'}</h3>
          <button type="button" class="btn-icon" id="modal-close-sess">✕</button>
        </div>
        <form id="sess-modal-form" novalidate>
          <div class="modal-body">
            <div id="modal-sess-conflict" class="alert alert-danger" style="display: none;"></div>

            <div class="form-group">
              <label class="form-label" for="sess-task">Linked Academic Task (Optional)</label>
              <select id="sess-task" class="form-control">
                <option value="">-- None (Independent Revision Session) --</option>
                ${tasks.filter(t => t.status !== 'completed').map(t => `
                  <option value="${t.id}" ${sessionToEdit?.task_id === t.id ? 'selected' : ''}>
                    ${escapeHtml(t.title)} (${escapeHtml(t.subject?.course_code || t.subject?.subject_name || 'Subject')})
                  </option>
                `).join('')}
              </select>
              <span class="form-hint">Choose an academic task or leave unlinked for independent study.</span>
            </div>

            <div class="form-group">
              <label class="form-label" id="label-sess-title" for="sess-title">Session Title / Topic</label>
              <input type="text" id="sess-title" class="form-control" placeholder="e.g. Chapter 4 Practice, General Revision" value="${isEdit && sessionToEdit.title ? escapeHtml(sessionToEdit.title) : ''}" />
              <span id="err-sess-title" class="form-error" style="display: none;"></span>
              <span class="form-hint" id="hint-sess-title">Required if no academic task is selected.</span>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label required" for="sess-start">Start Date & Time</label>
                <input type="datetime-local" id="sess-start" class="form-control" value="${defaultStart}" required />
                <span id="err-sess-start" class="form-error" style="display: none;"></span>
              </div>

              <div class="form-group">
                <label class="form-label required" for="sess-end">End Date & Time</label>
                <input type="datetime-local" id="sess-end" class="form-control" value="${defaultEnd}" required />
                <span id="err-sess-end" class="form-error" style="display: none;"></span>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label required" for="sess-status">Status</label>
              <select id="sess-status" class="form-control" required>
                <option value="planned" ${!sessionToEdit || sessionToEdit.status === 'planned' ? 'selected' : ''}>Planned</option>
                <option value="completed" ${sessionToEdit?.status === 'completed' ? 'selected' : ''}>Completed</option>
                <option value="cancelled" ${sessionToEdit?.status === 'cancelled' ? 'selected' : ''}>Cancelled</option>
              </select>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" id="modal-cancel-sess">Cancel</button>
            <button type="submit" class="btn btn-primary" id="modal-submit-sess">
              ${isEdit ? 'Save Changes' : 'Schedule Session'}
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modalOverlay);

    const closeModal = () => modalOverlay.remove();
    modalOverlay.querySelector('#modal-close-sess').addEventListener('click', closeModal);
    modalOverlay.querySelector('#modal-cancel-sess').addEventListener('click', closeModal);

    const form = modalOverlay.querySelector('#sess-modal-form');
    const taskSelect = modalOverlay.querySelector('#sess-task');
    const titleInput = modalOverlay.querySelector('#sess-title');
    const startInput = modalOverlay.querySelector('#sess-start');
    const endInput = modalOverlay.querySelector('#sess-end');
    const statusSelect = modalOverlay.querySelector('#sess-status');

    const conflictAlert = modalOverlay.querySelector('#modal-sess-conflict');
    const errTitle = modalOverlay.querySelector('#err-sess-title');
    const errStart = modalOverlay.querySelector('#err-sess-start');
    const errEnd = modalOverlay.querySelector('#err-sess-end');
    const submitBtn = modalOverlay.querySelector('#modal-submit-sess');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      conflictAlert.style.display = 'none';
      errTitle.style.display = 'none';
      errStart.style.display = 'none';
      errEnd.style.display = 'none';

      const startIso = startInput.value ? new Date(startInput.value).toISOString() : null;
      const endIso = endInput.value ? new Date(endInput.value).toISOString() : null;

      const validation = validateStudySession({
        taskId: taskSelect.value || null,
        title: titleInput.value,
        startAt: startIso,
        endAt: endIso,
        status: statusSelect.value
      });

      if (!validation.isValid) {
        if (validation.errors.title) {
          errTitle.textContent = validation.errors.title;
          errTitle.style.display = 'block';
        }
        if (validation.errors.start_at) {
          errStart.textContent = validation.errors.start_at;
          errStart.style.display = 'block';
        }
        if (validation.errors.end_at) {
          errEnd.textContent = validation.errors.end_at;
          errEnd.style.display = 'block';
        }
        return;
      }

      // Check conflict detection against recurring classes AND other active study sessions!
      const candidate = {
        id: sessionToEdit?.id,
        title: titleInput.value || (taskSelect.value ? tasks.find(t => t.id === taskSelect.value)?.title : 'Study Session'),
        start_at: startIso,
        end_at: endIso,
        status: statusSelect.value
      };

      const conflict = checkStudySessionConflict(
        candidate,
        classes,
        sessions,
        profile?.timezone
      );

      if (conflict.hasConflict) {
        conflictAlert.textContent = conflict.message;
        conflictAlert.style.display = 'block';
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving...';

      try {
        if (isEdit) {
          await studySessionService.updateStudySession(sessionToEdit.id, validation.sanitized);
        } else {
          await studySessionService.createStudySession(validation.sanitized);
        }
        closeModal();
        await reloadSessions();
        showAlert(`Study session ${isEdit ? 'updated' : 'scheduled'} successfully!`, 'success');
      } catch (err) {
        conflictAlert.textContent = err.message || 'Failed to save study session.';
        conflictAlert.style.display = 'block';
        submitBtn.disabled = false;
        submitBtn.textContent = isEdit ? 'Save Changes' : 'Schedule Session';
      }
    });
  }

  renderView();
}
