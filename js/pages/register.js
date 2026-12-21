/**
 * Open Schedule - Registration Page
 * Enforces live password checklist, client-side validation, and user metadata trigger integration.
 */

import { authService } from '../services/authService.js';
import { validateRegistration, checkPasswordStrength } from '../utils/validation.js';
import { toggleTheme } from '../utils/theme.js';

export function renderRegisterPage(container, onNavigate, onAuthSuccess) {
  container.innerHTML = `
    <div class="auth-screen auth-screen-register">
      <section class="auth-showcase" aria-label="Open Schedule introduction">
        <a href="#" class="auth-brand-lockup" aria-label="Open Schedule home">
          <img src="/assets/open-schedule-mark.svg" alt="" />
          <span>Open <b>Schedule</b><small>YOUR ACADEMIC STUDIO</small></span>
        </a>
        <div class="auth-showcase-copy">
          <span class="auth-eyebrow"><i></i> YOUR SPACE TO BEGIN</span>
          <h1>Make a little room<br><em>for what’s next.</em></h1>
          <p>Build a study rhythm that feels like yours. Your subjects, goals, and fresh starts all belong here.</p>
        </div>
        <div class="auth-illustration" aria-hidden="true">
          <div class="auth-illustration-halo"></div>
          <div class="auth-paper auth-paper-back"><i></i><i></i><i></i></div>
          <div class="auth-book-art"><span>ONE DAY<br>AT A TIME</span><i>✿</i></div>
          <img class="auth-owl" src="/assets/study-buddy.svg" alt="" />
          <span class="auth-art-spark auth-spark-a">✦</span><span class="auth-art-spark auth-spark-b">✧</span><span class="auth-art-spark auth-spark-c">✳</span>
          <span class="auth-floating-note">a fresh little start</span>
        </div>
        <div class="auth-showcase-bottom"><span>PLAN <b>·</b> FOCUS <b>·</b> REFLECT</span><span>Made for your next chapter <i>✧</i></span></div>
      </section>

      <section class="auth-form-side auth-form-side-register">
        <div class="auth-form-top"><span>Let’s make a plan</span>
          <button id="reg-theme-toggle" class="btn-theme-toggle" type="button" title="Toggle Dark/Light Mode" aria-label="Toggle Dark/Light Mode">
            <svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
          </button>
        </div>

        <div class="auth-card auth-card-register">
          <div class="auth-header">
            <span class="auth-form-badge"><span>✿</span> A FRESH START</span>
            <h2>Let’s get you settled.</h2>
            <p class="auth-subtitle">Create your account and make this space yours.</p>
          </div>

        <div id="reg-alert" style="display: none;"></div>

        <form id="register-form" novalidate>
          <div class="form-group">
            <label class="form-label required" for="reg-name">Full Name / Display Name</label>
            <input type="text" id="reg-name" class="form-control" placeholder="e.g. Zainab Ali" required />
            <span id="name-error" class="form-error" style="display: none;"></span>
          </div>

          <div class="form-group">
            <label class="form-label required" for="reg-email">University Email</label>
            <input type="email" id="reg-email" class="form-control" placeholder="student@university.edu" autocomplete="email" required />
            <span id="email-error" class="form-error" style="display: none;"></span>
            <span id="email-warning" class="form-hint" style="display: none; color: var(--warning-color);"></span>
          </div>

          <div class="form-group">
            <label class="form-label required" for="reg-password">Password</label>
            <input type="password" id="reg-password" class="form-control" placeholder="••••••••" autocomplete="new-password" required />
            <span id="password-error" class="form-error" style="display: none;"></span>

            <!-- Live Password Strength Checklist -->
            <div class="password-checklist">
              <div class="checklist-title">Password Security Requirements</div>
              <div id="check-length" class="checklist-item">
                <span class="checklist-icon">✓</span>
                <span>At least 8 characters</span>
              </div>
              <div id="check-upper" class="checklist-item">
                <span class="checklist-icon">✓</span>
                <span>At least one uppercase letter (A–Z)</span>
              </div>
              <div id="check-lower" class="checklist-item">
                <span class="checklist-icon">✓</span>
                <span>At least one lowercase letter (a–z)</span>
              </div>
              <div id="check-num" class="checklist-item">
                <span class="checklist-icon">✓</span>
                <span>At least one number (0–9)</span>
              </div>
              <div id="check-special" class="checklist-item">
                <span class="checklist-icon">✓</span>
                <span>At least one special character (!@#$%^&*)</span>
              </div>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label required" for="reg-confirm">Confirm Password</label>
            <input type="password" id="reg-confirm" class="form-control" placeholder="••••••••" autocomplete="new-password" required />
            <span id="confirm-error" class="form-error" style="display: none;"></span>
          </div>

          <button type="submit" id="btn-submit-reg" class="btn btn-primary auth-submit"><span>Create my account</span><b aria-hidden="true">↗</b></button>
        </form>

        <div class="auth-footer">Already have an account? <a href="#" id="link-go-login">Sign in <b>↗</b></a></div>
      </div>
      <p class="auth-side-note"><span>✿</span> Small steps make strong weeks.</p>
      </section>
    </div>
  `;

  const form = container.querySelector('#register-form');
  const nameInput = container.querySelector('#reg-name');
  const emailInput = container.querySelector('#reg-email');
  const pwdInput = container.querySelector('#reg-password');
  const confirmInput = container.querySelector('#reg-confirm');
  const submitBtn = container.querySelector('#btn-submit-reg');
  const alertEl = container.querySelector('#reg-alert');

  const nameError = container.querySelector('#name-error');
  const emailError = container.querySelector('#email-error');
  const emailWarning = container.querySelector('#email-warning');
  const pwdError = container.querySelector('#password-error');
  const confirmError = container.querySelector('#confirm-error');

  const checkLength = container.querySelector('#check-length');
  const checkUpper = container.querySelector('#check-upper');
  const checkLower = container.querySelector('#check-lower');
  const checkNum = container.querySelector('#check-num');
  const checkSpecial = container.querySelector('#check-special');

  function showAlert(msg, type = 'danger') {
    alertEl.className = `alert alert-${type}`;
    alertEl.textContent = msg;
    alertEl.style.display = 'block';
  }

  // Theme toggle on register screen
  const themeToggle = container.querySelector('#reg-theme-toggle');
  themeToggle?.addEventListener('click', () => {
    const next = toggleTheme();
    themeToggle.innerHTML = next === 'dark'
      ? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>';
  });

  // Live Password Strength Checklist update
  pwdInput.addEventListener('input', () => {
    const checks = checkPasswordStrength(pwdInput.value);
    checkLength.classList.toggle('valid', checks.length);
    checkUpper.classList.toggle('valid', checks.uppercase);
    checkLower.classList.toggle('valid', checks.lowercase);
    checkNum.classList.toggle('valid', checks.number);
    checkSpecial.classList.toggle('valid', checks.special);

    if (checks.isSatisfied) {
      pwdError.style.display = 'none';
      pwdInput.classList.remove('is-invalid');
    }
  });

  // Switch to login
  container.querySelector('#link-go-login').addEventListener('click', (e) => {
    e.preventDefault();
    onNavigate('login');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertEl.style.display = 'none';
    nameError.style.display = 'none';
    emailError.style.display = 'none';
    emailWarning.style.display = 'none';
    pwdError.style.display = 'none';
    confirmError.style.display = 'none';

    nameInput.classList.remove('is-invalid');
    emailInput.classList.remove('is-invalid');
    pwdInput.classList.remove('is-invalid');
    confirmInput.classList.remove('is-invalid');

    const validation = validateRegistration({
      displayName: nameInput.value,
      email: emailInput.value,
      password: pwdInput.value,
      confirmPassword: confirmInput.value
    });

    if (validation.emailWarning) {
      emailWarning.textContent = validation.emailWarning;
      emailWarning.style.display = 'block';
    }

    if (!validation.isValid) {
      if (validation.errors.displayName) {
        nameError.textContent = validation.errors.displayName;
        nameError.style.display = 'block';
        nameInput.classList.add('is-invalid');
      }
      if (validation.errors.email) {
        emailError.textContent = validation.errors.email;
        emailError.style.display = 'block';
        emailInput.classList.add('is-invalid');
      }
      if (validation.errors.password) {
        pwdError.textContent = validation.errors.password;
        pwdError.style.display = 'block';
        pwdInput.classList.add('is-invalid');
      }
      if (validation.errors.confirmPassword) {
        confirmError.textContent = validation.errors.confirmPassword;
        confirmError.style.display = 'block';
        confirmInput.classList.add('is-invalid');
      }
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Registering student account...';

    const { user, error } = await authService.register({
      displayName: nameInput.value,
      email: emailInput.value,
      password: pwdInput.value
    });

    if (error) {
      showAlert(error, 'danger');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Create Student Account';
      return;
    }

    onAuthSuccess(user);
  });
}
