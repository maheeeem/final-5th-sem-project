/**
 * Open Schedule - Subject Management Page
 * Handles CRUD operations, archiving/restoration, duplicate code checks,
 * and restriction-aware deletion.
 */

import { subjectService } from '../services/subjectService.js';
import { validateSubject } from '../utils/validation.js';
import { escapeHtml } from '../utils/helpers.js';

export async function renderSubjects(container, onRefreshNeeded, onOpenAddSubjectModal) {
  container.innerHTML = `
    <div style="padding: 2rem; text-align: center; color: var(--text-muted);">
      Loading academic subjects...
    </div>
  `;

  let subjects = await subjectService.getSubjects();
  let filterStatus = 'active'; // 'all' | 'active' | 'archived'
  let searchQuery = '';

  function renderView() {
    // Filter and search
    let filtered = subjects.filter(sub => {
      if (filterStatus === 'active' && !sub.is_active) return false;
      if (filterStatus === 'archived' && sub.is_active) return false;

      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const nameMatch = (sub.subject_name || '').toLowerCase().includes(q);
        const codeMatch = (sub.course_code || '').toLowerCase().includes(q);
        return nameMatch || codeMatch;
      }
      return true;
    });

    container.innerHTML = `
      <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 1.5rem;">
        <div>
          <h1 style="font-size: 1.6rem;">Subject Management</h1>
          <p style="font-size: 0.92rem; margin-top: 0.2rem;">
            Organize university courses, syllabi, course codes, and active enrollment.
          </p>
        </div>
        <button id="btn-create-subject" class="btn btn-primary">
          <svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          Add Subject
        </button>
      </div>

      <div id="subject-alert" style="display: none;"></div>

      <!-- Filter & Search Toolbar -->
      <div class="filter-bar">
        <div class="filter-group">
          <button type="button" class="btn btn-sm ${filterStatus === 'active' ? 'btn-primary' : 'btn-secondary'}" data-filter="active">
            Active Subjects (${subjects.filter(s => s.is_active).length})
          </button>
          <button type="button" class="btn btn-sm ${filterStatus === 'archived' ? 'btn-primary' : 'btn-secondary'}" data-filter="archived">
            Archived (${subjects.filter(s => !s.is_active).length})
          </button>
          <button type="button" class="btn btn-sm ${filterStatus === 'all' ? 'btn-primary' : 'btn-secondary'}" data-filter="all">
            All (${subjects.length})
          </button>
        </div>

        <div class="filter-group">
          <input type="text" id="subject-search" class="form-control search-input" placeholder="Search by name or code..." value="${escapeHtml(searchQuery)}" />
        </div>
      </div>

      <!-- Subjects Table / Empty State -->
      <div class="card" style="padding: 0; overflow: hidden;">
        ${filtered.length === 0 ? `
          <div class="empty-state">
            <div class="empty-state-icon">
              <svg viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>
            </div>
            <h3>No Subjects Found</h3>
            <p>${searchQuery ? 'No subjects matched your search criteria.' : 'You have not added any subjects yet. Create your first subject to start organizing tasks.'}</p>
            ${!searchQuery ? `<button id="empty-add-subject" class="btn btn-primary btn-sm">Add First Subject</button>` : ''}
          </div>
        ` : `
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Course Code</th>
                  <th>Subject Name</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th style="text-align: right;">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.map(sub => `
                  <tr>
                    <td>
                      <span class="badge-tag" style="font-weight: 600;">
                        ${sub.course_code ? escapeHtml(sub.course_code) : '—'}
                      </span>
                    </td>
                    <td style="font-weight: 500;">${escapeHtml(sub.subject_name)}</td>
                    <td>
                      <span class="badge ${sub.is_active ? 'priority-medium' : 'status-cancelled'}">
                        ${sub.is_active ? 'Active' : 'Archived'}
                      </span>
                    </td>
                    <td style="font-size: 0.82rem; color: var(--text-muted);">
                      ${new Date(sub.created_at).toLocaleDateString()}
                    </td>
                    <td style="text-align: right;">
                      <div style="display: inline-flex; gap: 0.4rem;">
                        <button class="btn btn-secondary btn-sm btn-edit-subj" data-id="${sub.id}">
                          Edit
                        </button>
                        <button class="btn btn-secondary btn-sm btn-toggle-subj" data-id="${sub.id}" data-active="${sub.is_active}">
                          ${sub.is_active ? 'Archive' : 'Restore'}
                        </button>
                        <button class="btn btn-danger btn-sm btn-delete-subj" data-id="${sub.id}" data-name="${escapeHtml(sub.subject_name)}">
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>
    `;

    attachEvents();
  }

  function showAlert(msg, type = 'danger') {
    const alertEl = container.querySelector('#subject-alert');
    if (alertEl) {
      alertEl.className = `alert alert-${type}`;
      alertEl.textContent = msg;
      alertEl.style.display = 'block';
    }
  }

  function attachEvents() {
    // Top create button
    container.querySelector('#btn-create-subject')?.addEventListener('click', () => {
      openSubjectModal(null);
    });
    container.querySelector('#empty-add-subject')?.addEventListener('click', () => {
      openSubjectModal(null);
    });

    // Filters
    container.querySelectorAll('[data-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        filterStatus = btn.getAttribute('data-filter');
        renderView();
      });
    });

    // Search
    const searchInput = container.querySelector('#subject-search');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.trim();
        renderView();
      });
    }

    // Edit buttons
    container.querySelectorAll('.btn-edit-subj').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const subj = subjects.find(s => s.id === id);
        if (subj) openSubjectModal(subj);
      });
    });

    // Toggle active / archive
    container.querySelectorAll('.btn-toggle-subj').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const currentActive = btn.getAttribute('data-active') === 'true';
        try {
          await subjectService.setSubjectActiveStatus(id, !currentActive);
          subjects = await subjectService.getSubjects();
          renderView();
          showAlert(`Subject ${!currentActive ? 'restored' : 'archived'} successfully.`, 'success');
          if (onRefreshNeeded) onRefreshNeeded();
        } catch (err) {
          showAlert(err.message || 'Failed to update subject status.');
        }
      });
    });

    // Delete buttons
    container.querySelectorAll('.btn-delete-subj').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const name = btn.getAttribute('data-name');
        const confirmed = confirm(`Are you sure you want to permanently delete subject "${name}"?\n\nNote: Permanent deletion is blocked if any academic tasks or class sessions exist for this subject. In that case, archive the subject instead.`);
        if (!confirmed) return;

        try {
          await subjectService.deleteSubject(id);
          subjects = await subjectService.getSubjects();
          renderView();
          showAlert(`Subject "${name}" permanently deleted.`, 'success');
          if (onRefreshNeeded) onRefreshNeeded();
        } catch (err) {
          showAlert(err.message || 'Cannot delete subject.');
        }
      });
    });
  }

  // Modal for Add / Edit Subject
  function openSubjectModal(subjectToEdit = null) {
    const isEdit = Boolean(subjectToEdit);
    const modalOverlay = document.createElement('div');
    modalOverlay.className = 'modal-overlay';
    modalOverlay.innerHTML = `
      <div class="modal-card">
        <div class="modal-header">
          <h3 style="font-size: 1.15rem;">${isEdit ? 'Edit Subject' : 'Add Academic Subject'}</h3>
          <button type="button" class="btn-icon" id="modal-close-btn" aria-label="Close modal">
            <svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
        <form id="subject-modal-form" novalidate>
          <div class="modal-body">
            <div id="modal-error-alert" class="alert alert-danger" style="display: none;"></div>

            <div class="form-group">
              <label class="form-label required" for="modal-subj-name">Subject Name</label>
              <input type="text" id="modal-subj-name" class="form-control" placeholder="e.g. Data Structures & Algorithms" value="${isEdit ? escapeHtml(subjectToEdit.subject_name) : ''}" required />
              <span id="modal-name-error" class="form-error" style="display: none;"></span>
            </div>

            <div class="form-group">
              <label class="form-label" for="modal-subj-code">Course Code (Optional)</label>
              <input type="text" id="modal-subj-code" class="form-control" placeholder="e.g. CS301" value="${isEdit && subjectToEdit.course_code ? escapeHtml(subjectToEdit.course_code) : ''}" />
              <span id="modal-code-error" class="form-error" style="display: none;"></span>
              <span class="form-hint">Must be unique per student (case-insensitive).</span>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" id="modal-cancel-btn">Cancel</button>
            <button type="submit" class="btn btn-primary" id="modal-submit-btn">
              ${isEdit ? 'Save Changes' : 'Create Subject'}
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modalOverlay);

    const closeModal = () => modalOverlay.remove();
    modalOverlay.querySelector('#modal-close-btn').addEventListener('click', closeModal);
    modalOverlay.querySelector('#modal-cancel-btn').addEventListener('click', closeModal);

    const form = modalOverlay.querySelector('#subject-modal-form');
    const nameInput = modalOverlay.querySelector('#modal-subj-name');
    const codeInput = modalOverlay.querySelector('#modal-subj-code');
    const nameError = modalOverlay.querySelector('#modal-name-error');
    const codeError = modalOverlay.querySelector('#modal-code-error');
    const alertBox = modalOverlay.querySelector('#modal-error-alert');
    const submitBtn = modalOverlay.querySelector('#modal-submit-btn');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      alertBox.style.display = 'none';
      nameError.style.display = 'none';
      codeError.style.display = 'none';
      nameInput.classList.remove('is-invalid');
      codeInput.classList.remove('is-invalid');

      const val = validateSubject({
        subjectName: nameInput.value,
        courseCode: codeInput.value,
        existingSubjects: subjects,
        currentSubjectId: isEdit ? subjectToEdit.id : null
      });

      if (!val.isValid) {
        if (val.errors.subject_name) {
          nameError.textContent = val.errors.subject_name;
          nameError.style.display = 'block';
          nameInput.classList.add('is-invalid');
        }
        if (val.errors.course_code) {
          codeError.textContent = val.errors.course_code;
          codeError.style.display = 'block';
          codeInput.classList.add('is-invalid');
        }
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving...';

      try {
        if (isEdit) {
          await subjectService.updateSubject(subjectToEdit.id, val.sanitized);
        } else {
          await subjectService.createSubject(val.sanitized);
        }
        closeModal();
        subjects = await subjectService.getSubjects();
        renderView();
        showAlert(`Subject ${isEdit ? 'updated' : 'created'} successfully!`, 'success');
        if (onRefreshNeeded) onRefreshNeeded();
      } catch (err) {
        alertBox.textContent = err.message || 'Failed to save subject.';
        alertBox.style.display = 'block';
        submitBtn.disabled = false;
        submitBtn.textContent = isEdit ? 'Save Changes' : 'Create Subject';
      }
    });
  }

  renderView();
}
