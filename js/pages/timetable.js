/**
 * Open Schedule - Class Timetable Page
 * Recurring weekly classes (1=Mon ... 7=Sun) with overlap conflict detection
 * and 7-day weekly grid visualization.
 */

import { timetableService } from '../services/timetableService.js';
import { subjectService } from '../services/subjectService.js';
import { checkClassConflict } from '../logic/conflictChecker.js';
import { validateClassSession } from '../utils/validation.js';
import { WEEKDAYS, formatTimeString, getWeekdayName } from '../utils/dateTime.js';
import { escapeHtml } from '../utils/helpers.js';

export async function renderTimetable(container, onRefreshNeeded) {
  container.innerHTML = `
    <div style="padding: 2rem; text-align: center; color: var(--text-muted);">
      Loading recurring timetable...
    </div>
  `;

  const [classes, subjects] = await Promise.all([
    timetableService.getClassSessions(),
    subjectService.getSubjects()
  ]);

  let activeViewMode = 'grid'; // 'grid' | 'list'

  function renderView() {
    container.innerHTML = `
      <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 1.5rem;">
        <div>
          <h1 style="font-size: 1.6rem;">Class Timetable</h1>
          <p style="font-size: 0.92rem; margin-top: 0.2rem;">
            Maintain your recurring weekly lectures, labs, and tutorials with conflict detection.
          </p>
        </div>
        <div style="display: flex; gap: 0.6rem;">
          <div class="filter-group">
            <button id="btn-view-grid" class="btn btn-sm ${activeViewMode === 'grid' ? 'btn-primary' : 'btn-secondary'}">
              Weekly Grid
            </button>
            <button id="btn-view-list" class="btn btn-sm ${activeViewMode === 'list' ? 'btn-primary' : 'btn-secondary'}">
              Class List
            </button>
          </div>
          <button id="btn-add-class" class="btn btn-primary">
            <svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            Add Class Session
          </button>
        </div>
      </div>

      <div id="timetable-alert" style="display: none;"></div>

      ${classes.length === 0 ? `
        <div class="empty-state">
          <div class="empty-state-icon">
            <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
          </div>
          <h3>No Classes Scheduled</h3>
          <p>You haven't added any recurring weekly classes. Add your lectures, labs, or seminars to check for study conflicts.</p>
          <button id="empty-add-class-btn" class="btn btn-primary btn-sm">Add First Class</button>
        </div>
      ` : activeViewMode === 'grid' ? renderGridView() : renderListView()}
    `;

    attachEvents();
  }

  function renderGridView() {
    return `
      <div class="timetable-grid">
        ${WEEKDAYS.map(day => {
          const dayClasses = classes
            .filter(c => Number(c.weekday) === day.id)
            .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || ''));

          return `
            <div class="timetable-col">
              <div class="timetable-col-header">
                ${day.name}
                <div style="font-size: 0.72rem; color: var(--text-muted); font-weight: normal;">
                  ${dayClasses.length} session(s)
                </div>
              </div>
              <div class="timetable-col-body">
                ${dayClasses.length === 0 ? `
                  <div style="text-align: center; color: var(--text-muted); font-size: 0.8rem; margin: auto; font-style: italic;">
                    No classes
                  </div>
                ` : `
                  ${dayClasses.map(cls => `
                    <div class="timetable-card ${cls.is_active ? '' : 'inactive'}">
                      <div class="timetable-time">
                        ${formatTimeString(cls.start_time)} – ${formatTimeString(cls.end_time)}
                      </div>
                      <div class="timetable-subj">
                        ${escapeHtml(cls.subject?.subject_name || 'Class')}
                      </div>
                      ${cls.subject?.course_code ? `
                        <div class="timetable-code">${escapeHtml(cls.subject.course_code)}</div>
                      ` : ''}
                      ${!cls.is_active ? `
                        <span class="badge status-cancelled" style="margin-top: 0.3rem;">Inactive</span>
                      ` : ''}
                      <div style="display: flex; gap: 0.3rem; margin-top: 0.5rem; justify-content: flex-end;">
                        <button class="btn btn-secondary btn-sm btn-edit-class" data-id="${cls.id}" style="padding: 0.2rem 0.4rem; font-size: 0.72rem;">
                          Edit
                        </button>
                        <button class="btn btn-danger btn-sm btn-del-class" data-id="${cls.id}" style="padding: 0.2rem 0.4rem; font-size: 0.72rem;">
                          Delete
                        </button>
                      </div>
                    </div>
                  `).join('')}
                `}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderListView() {
    return `
      <div class="card" style="padding: 0; overflow: hidden;">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Day</th>
                <th>Time Window</th>
                <th>Subject</th>
                <th>Course Code</th>
                <th>Status</th>
                <th style="text-align: right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${classes.map(cls => `
                <tr>
                  <td style="font-weight: 600;">${getWeekdayName(cls.weekday)}</td>
                  <td>
                    <span class="badge-tag">
                      ${formatTimeString(cls.start_time)} – ${formatTimeString(cls.end_time)}
                    </span>
                  </td>
                  <td style="font-weight: 500;">${escapeHtml(cls.subject?.subject_name || '—')}</td>
                  <td>${escapeHtml(cls.subject?.course_code || '—')}</td>
                  <td>
                    <span class="badge ${cls.is_active ? 'priority-medium' : 'status-cancelled'}">
                      ${cls.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td style="text-align: right;">
                    <div style="display: inline-flex; gap: 0.35rem;">
                      <button class="btn btn-secondary btn-sm btn-edit-class" data-id="${cls.id}">
                        Edit
                      </button>
                      <button class="btn btn-danger btn-sm btn-del-class" data-id="${cls.id}">
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function showAlert(msg, type = 'danger') {
    const alertEl = container.querySelector('#timetable-alert');
    if (alertEl) {
      alertEl.className = `alert alert-${type}`;
      alertEl.textContent = msg;
      alertEl.style.display = 'block';
    }
  }

  function attachEvents() {
    container.querySelector('#btn-add-class')?.addEventListener('click', () => openClassModal(null));
    container.querySelector('#empty-add-class-btn')?.addEventListener('click', () => openClassModal(null));

    container.querySelector('#btn-view-grid')?.addEventListener('click', () => {
      activeViewMode = 'grid';
      renderView();
    });
    container.querySelector('#btn-view-list')?.addEventListener('click', () => {
      activeViewMode = 'list';
      renderView();
    });

    container.querySelectorAll('.btn-edit-class').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const cls = classes.find(c => c.id === id);
        if (cls) openClassModal(cls);
      });
    });

    container.querySelectorAll('.btn-del-class').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const confirmed = confirm('Are you sure you want to delete this recurring class session?');
        if (!confirmed) return;

        try {
          await timetableService.deleteClassSession(id);
          const updated = await timetableService.getClassSessions();
          classes.length = 0;
          classes.push(...updated);
          renderView();
          showAlert('Class session deleted.', 'success');
          if (onRefreshNeeded) onRefreshNeeded();
        } catch (err) {
          showAlert(err.message || 'Failed to delete class session.');
        }
      });
    });
  }

  // Modal for Add / Edit Class Session with Overlap Detection
  function openClassModal(classToEdit = null) {
    if (subjects.length === 0) {
      showAlert('Add a subject in Subjects before adding a class session.');
      return;
    }
    const isEdit = Boolean(classToEdit);
    const modalOverlay = document.createElement('div');
    modalOverlay.className = 'modal-overlay';

    modalOverlay.innerHTML = `
      <div class="modal-card">
        <div class="modal-header">
          <h3 style="font-size: 1.15rem;">${isEdit ? 'Edit Class Session' : 'Add Class Session'}</h3>
          <button type="button" class="btn-icon" id="modal-close-cls">✕</button>
        </div>
        <form id="cls-modal-form" novalidate>
          <div class="modal-body">
            <div id="modal-cls-conflict" class="alert alert-danger" style="display: none;"></div>

            <div class="form-group">
              <label class="form-label required" for="cls-subj">Academic Subject</label>
              <select id="cls-subj" class="form-control" required>
                <option value="">-- Select Subject --</option>
                ${subjects.map(s => `
                  <option value="${s.id}" ${classToEdit?.subject_id === s.id ? 'selected' : ''}>
                    ${escapeHtml(s.course_code ? `${s.course_code} - ${s.subject_name}` : s.subject_name)}
                  </option>
                `).join('')}
              </select>
              <span id="err-cls-subj" class="form-error" style="display: none;"></span>
            </div>

            <div class="form-group">
              <label class="form-label required" for="cls-day">Recurring Weekday</label>
              <select id="cls-day" class="form-control" required>
                ${WEEKDAYS.map(w => `
                  <option value="${w.id}" ${classToEdit ? (Number(classToEdit.weekday) === w.id ? 'selected' : '') : (w.id === 1 ? 'selected' : '')}>
                    ${w.name}
                  </option>
                `).join('')}
              </select>
              <span id="err-cls-day" class="form-error" style="display: none;"></span>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label required" for="cls-start">Start Time</label>
                <input type="time" id="cls-start" class="form-control" value="${classToEdit ? classToEdit.start_time.substring(0, 5) : '09:00'}" required />
                <span id="err-cls-start" class="form-error" style="display: none;"></span>
              </div>

              <div class="form-group">
                <label class="form-label required" for="cls-end">End Time</label>
                <input type="time" id="cls-end" class="form-control" value="${classToEdit ? classToEdit.end_time.substring(0, 5) : '10:30'}" required />
                <span id="err-cls-end" class="form-error" style="display: none;"></span>
              </div>
            </div>

            <div class="form-group">
              <label style="display: flex; align-items: center; gap: 0.5rem; cursor: pointer; font-size: 0.88rem;">
                <input type="checkbox" id="cls-active" ${!classToEdit || classToEdit.is_active ? 'checked' : ''} />
                <span>Class is currently active (enforces conflict checks)</span>
              </label>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" id="modal-cancel-cls">Cancel</button>
            <button type="submit" class="btn btn-primary" id="modal-submit-cls">
              ${isEdit ? 'Save Changes' : 'Add Class'}
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modalOverlay);

    const closeModal = () => modalOverlay.remove();
    modalOverlay.querySelector('#modal-close-cls').addEventListener('click', closeModal);
    modalOverlay.querySelector('#modal-cancel-cls').addEventListener('click', closeModal);

    const form = modalOverlay.querySelector('#cls-modal-form');
    const subjInput = modalOverlay.querySelector('#cls-subj');
    const dayInput = modalOverlay.querySelector('#cls-day');
    const startInput = modalOverlay.querySelector('#cls-start');
    const endInput = modalOverlay.querySelector('#cls-end');
    const activeInput = modalOverlay.querySelector('#cls-active');

    const errSubj = modalOverlay.querySelector('#err-cls-subj');
    const errStart = modalOverlay.querySelector('#err-cls-start');
    const errEnd = modalOverlay.querySelector('#err-cls-end');
    const conflictAlert = modalOverlay.querySelector('#modal-cls-conflict');
    const submitBtn = modalOverlay.querySelector('#modal-submit-cls');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      conflictAlert.style.display = 'none';
      errSubj.style.display = 'none';
      errStart.style.display = 'none';
      errEnd.style.display = 'none';

      const startTimeStr = startInput.value ? `${startInput.value}:00` : '';
      const endTimeStr = endInput.value ? `${endInput.value}:00` : '';

      const validation = validateClassSession({
        subjectId: subjInput.value,
        weekday: dayInput.value,
        startTime: startTimeStr,
        endTime: endTimeStr
      });

      if (!validation.isValid) {
        if (validation.errors.subject_id) {
          errSubj.textContent = validation.errors.subject_id;
          errSubj.style.display = 'block';
        }
        if (validation.errors.start_time) {
          errStart.textContent = validation.errors.start_time;
          errStart.style.display = 'block';
        }
        if (validation.errors.end_time) {
          errEnd.textContent = validation.errors.end_time;
          errEnd.style.display = 'block';
        }
        return;
      }

      // Check recurring class conflict
      const candidate = {
        id: classToEdit?.id,
        subject_id: subjInput.value,
        weekday: dayInput.value,
        start_time: startTimeStr,
        end_time: endTimeStr,
        is_active: activeInput.checked
      };

      const conflict = checkClassConflict(candidate, classes);
      if (conflict.hasConflict) {
        conflictAlert.textContent = conflict.message;
        conflictAlert.style.display = 'block';
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving...';

      try {
        const payload = {
          ...validation.sanitized,
          is_active: activeInput.checked
        };
        if (isEdit) {
          await timetableService.updateClassSession(classToEdit.id, payload);
        } else {
          await timetableService.createClassSession(payload);
        }
        closeModal();
        const updated = await timetableService.getClassSessions();
        classes.length = 0;
        classes.push(...updated);
        renderView();
        showAlert(`Class session ${isEdit ? 'updated' : 'created'} successfully!`, 'success');
        if (onRefreshNeeded) onRefreshNeeded();
      } catch (err) {
        conflictAlert.textContent = err.message || 'Failed to save class session.';
        conflictAlert.style.display = 'block';
        submitBtn.disabled = false;
        submitBtn.textContent = isEdit ? 'Save Changes' : 'Add Class';
      }
    });
  }

  renderView();
}
