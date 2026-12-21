/**
 * Open Schedule - Student Profile & Availability Settings Page
 * Manages display name, 7-day study hours, IANA timezone, and dark mode preference.
 */

import { profileService } from '../services/profileService.js';
import { authService } from '../services/authService.js';
import { validateProfile } from '../utils/validation.js';
import { getPreferredTheme, applyTheme } from '../utils/theme.js';
import { escapeHtml } from '../utils/helpers.js';

export async function renderProfile(container, onRefreshNeeded, onRunDiagnostics) {
  container.innerHTML = `
    <div style="padding: 2rem; text-align: center; color: var(--text-muted);">
      Loading profile and settings...
    </div>
  `;

  const [user, profile] = await Promise.all([
    authService.getCurrentUser(),
    profileService.getProfile()
  ]);

  const currentTheme = getPreferredTheme();

  container.innerHTML = `
    <div style="margin-bottom: 1.5rem;">
      <h1 style="font-size: 1.6rem;">Student Profile & Settings</h1>
      <p style="font-size: 0.92rem; margin-top: 0.2rem;">
        Configure your 7-day study capacity and visual theme.
      </p>
    </div>

    <div id="profile-alert" style="display: none;"></div>

    <div style="display: grid; grid-template-columns: minmax(0, 720px); gap: 1.5rem;">
      <!-- Profile Form & Theme Settings -->
      <div style="display: flex; flex-direction: column; gap: 1.5rem;">
        
        <!-- Profile Form -->
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Academic Availability Settings</h2>
          </div>

          <form id="profile-form" novalidate>
            <div class="form-group">
              <label class="form-label" for="prof-email">University Email</label>
              <input type="email" id="prof-email" class="form-control" value="${escapeHtml(user?.email || 'student@university.edu')}" disabled style="background-color: var(--bg-subtle);" />
              <span class="form-hint">Authenticated account identifier (managed by Supabase Auth).</span>
            </div>

            <div class="form-group">
              <label class="form-label required" for="prof-name">Display Name</label>
              <input type="text" id="prof-name" class="form-control" value="${escapeHtml(profile?.display_name || user?.user_metadata?.display_name || '')}" required />
              <span id="err-prof-name" class="form-error" style="display: none;"></span>
            </div>

            <div class="form-group">
              <label class="form-label required" for="prof-hours">Available Study Hours (Next 7 Days)</label>
              <input type="number" id="prof-hours" class="form-control" step="0.5" min="0" max="168" value="${profile?.available_study_hours ?? 25.0}" required />
              <span id="err-prof-hours" class="form-error" style="display: none;"></span>
              <span class="form-hint">
                Total hours you can allocate to academic study and homework over the next 7 days (0 to 168 hours). Used by workload calculations.
              </span>
            </div>

            <div class="form-group">
              <label class="form-label required" for="prof-tz">Timezone (IANA)</label>
              <input type="text" id="prof-tz" class="form-control" value="${escapeHtml(profile?.timezone || 'Asia/Karachi')}" required />
              <span id="err-prof-tz" class="form-error" style="display: none;"></span>
              <span class="form-hint">Examples: Asia/Karachi, UTC, America/New_York, Europe/London.</span>
            </div>

            <button type="submit" id="btn-save-profile" class="btn btn-primary" style="margin-top: 0.5rem;">
              Save Availability Settings
            </button>
          </form>
        </div>

        <!-- Appearance & Dark Mode -->
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Appearance & Theme</h2>
          </div>

          <div style="display: flex; flex-direction: column; gap: 0.85rem;">
            <p style="font-size: 0.88rem; color: var(--text-secondary);">
              Select your preferred visual mode for study sessions and dashboard reviews:
            </p>

            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 0.75rem;">
              <label style="display: flex; align-items: center; gap: 0.5rem; padding: 0.75rem 1rem; border: 1px solid var(--border-color); border-radius: var(--radius-md); cursor: pointer; background-color: var(--bg-card);">
                <input type="radio" name="theme-pref" value="light" ${currentTheme === 'light' ? 'checked' : ''} />
                <span style="font-size: 0.88rem; font-weight: 500;">Light Mode</span>
              </label>

              <label style="display: flex; align-items: center; gap: 0.5rem; padding: 0.75rem 1rem; border: 1px solid var(--border-color); border-radius: var(--radius-md); cursor: pointer; background-color: var(--bg-card);">
                <input type="radio" name="theme-pref" value="dark" ${currentTheme === 'dark' ? 'checked' : ''} />
                <span style="font-size: 0.88rem; font-weight: 500;">Dark Mode</span>
              </label>
            </div>
          </div>
        </div>

      </div>
    </div>
  `;

  const form = container.querySelector('#profile-form');
  const nameInput = container.querySelector('#prof-name');
  const hoursInput = container.querySelector('#prof-hours');
  const tzInput = container.querySelector('#prof-tz');

  const errName = container.querySelector('#err-prof-name');
  const errHours = container.querySelector('#err-prof-hours');
  const errTz = container.querySelector('#err-prof-tz');
  const alertBox = container.querySelector('#profile-alert');
  const saveBtn = container.querySelector('#btn-save-profile');

  function showAlert(msg, type = 'danger') {
    alertBox.className = `alert alert-${type}`;
    alertBox.textContent = msg;
    alertBox.style.display = 'block';
  }

  // Theme radios
  container.querySelectorAll('input[name="theme-pref"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      applyTheme(e.target.value);
      showAlert(`Theme updated to ${e.target.value}.`, 'success');
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertBox.style.display = 'none';
    errName.style.display = 'none';
    errHours.style.display = 'none';
    errTz.style.display = 'none';

    nameInput.classList.remove('is-invalid');
    hoursInput.classList.remove('is-invalid');
    tzInput.classList.remove('is-invalid');

    const validation = validateProfile({
      displayName: nameInput.value,
      availableStudyHours: hoursInput.value,
      timezone: tzInput.value
    });

    if (!validation.isValid) {
      if (validation.errors.display_name) {
        errName.textContent = validation.errors.display_name;
        errName.style.display = 'block';
        nameInput.classList.add('is-invalid');
      }
      if (validation.errors.available_study_hours) {
        errHours.textContent = validation.errors.available_study_hours;
        errHours.style.display = 'block';
        hoursInput.classList.add('is-invalid');
      }
      if (validation.errors.timezone) {
        errTz.textContent = validation.errors.timezone;
        errTz.style.display = 'block';
        tzInput.classList.add('is-invalid');
      }
      return;
    }

    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';

    try {
      await profileService.updateProfile(validation.sanitized);
      showAlert('Profile and availability settings saved successfully!', 'success');
      if (onRefreshNeeded) onRefreshNeeded();
    } catch (err) {
      showAlert(err.message || 'Failed to update profile.');
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Availability Settings';
    }
  });

}
