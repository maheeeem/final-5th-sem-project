/**
 * Open Schedule - Login Page
 * Handles Supabase authentication, validation, and demo mode access.
 */

import { authService } from '../services/authService.js';
import { validateEmail } from '../utils/validation.js';
import { toggleTheme } from '../utils/theme.js';

export function renderLoginPage(container, onNavigate, onAuthSuccess) {
  container.innerHTML = `
    <div class="auth-screen auth-screen-login">
      <section class="auth-showcase" aria-label="Open Schedule introduction">
        <a href="#" class="auth-brand-lockup" aria-label="Open Schedule home">
          <img src="/assets/open-schedule-mark.svg" alt="" />
          <span>Open <b>Schedule</b><small>YOUR ACADEMIC STUDIO</small></span>
        </a>
        <div class="auth-showcase-copy">
          <span class="auth-eyebrow"><i></i> A LITTLE SPACE TO THINK</span>
          <h1>Your next chapter<br><em>starts with a plan.</em></h1>
          <p>Gather your classes, deadlines, and study time into a calmer week, one small step at a time.</p>
        </div>
        <div class="auth-illustration" aria-hidden="true">
          <div class="auth-illustration-halo"></div>
          <div class="auth-paper auth-paper-back"><i></i><i></i><i></i></div>
          <div class="auth-book-art"><span>MAKE<br>SPACE<br>TO GROW</span><i>✿</i></div>
          <img class="auth-owl" src="/assets/study-buddy.svg" alt="" />
          <span class="auth-art-spark auth-spark-a">✦</span><span class="auth-art-spark auth-spark-b">✧</span><span class="auth-art-spark auth-spark-c">✳</span>
          <span class="auth-floating-note">you’ve got this</span>
        </div>
        <div class="auth-showcase-bottom"><span>PLAN <b>·</b> FOCUS <b>·</b> REFLECT</span><span>Made for your next chapter <i>✧</i></span></div>
      </section>

      <section class="auth-form-side">
        <div class="auth-form-top"><span>Welcome back</span>
          <button id="auth-theme-toggle" class="btn-theme-toggle" type="button" title="Toggle Dark/Light Mode" aria-label="Toggle Dark/Light Mode">
            <svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
          </button>
        </div>
        <div class="auth-card">
          <div class="auth-header">
            <span class="auth-form-badge"><span>✦</span> YOUR STUDY SPACE</span>
            <h2>Good to see you.</h2>
            <p class="auth-subtitle">Sign in and pick up where you left off.</p>
          </div>

          <div id="auth-alert" style="display: none;"></div>

          <form id="login-form" novalidate>
            <div class="form-group">
              <label class="form-label required" for="login-email">Student Email</label>
              <input type="email" id="login-email" class="form-control" placeholder="student@university.edu" autocomplete="email" required />
              <span id="email-error" class="form-error" style="display: none;"></span>
            </div>

            <div class="form-group">
              <label class="form-label required" for="login-password">Password</label>
              <input type="password" id="login-password" class="form-control" placeholder="••••••••" autocomplete="current-password" required />
              <span id="password-error" class="form-error" style="display: none;"></span>
            </div>

            <button type="submit" id="btn-submit-login" class="btn btn-primary auth-submit">
              <span>Sign In</span><b aria-hidden="true">↗</b>
            </button>
          </form>

          <div class="auth-footer">Don't have an account? <a href="#" id="link-go-register">Create an account <b>↗</b></a></div>
        </div>
        <p class="auth-side-note"><span>✿</span> Small steps make strong weeks.</p>
      </section>
    </div>
  `;

  const form = container.querySelector('#login-form');
  const emailInput = container.querySelector('#login-email');
  const passwordInput = container.querySelector('#login-password');
  const submitBtn = container.querySelector('#btn-submit-login');
  const alertEl = container.querySelector('#auth-alert');
  const emailError = container.querySelector('#email-error');
  const passwordError = container.querySelector('#password-error');

  function showAlert(message, type = 'danger') {
    alertEl.className = `alert alert-${type}`;
    alertEl.textContent = message;
    alertEl.style.display = 'block';
  }
  function hideAlert() {
    alertEl.style.display = 'none';
  }

  // Go to Register
  container.querySelector('#link-go-register').addEventListener('click', (e) => {
    e.preventDefault();
    onNavigate('register');
  });

  // Theme toggle on login screen
  const themeToggle = container.querySelector('#auth-theme-toggle');
  themeToggle?.addEventListener('click', () => {
    const next = toggleTheme();
    themeToggle.innerHTML = next === 'dark'
      ? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>';
  });

  // Form Submission
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert();
    emailError.style.display = 'none';
    passwordError.style.display = 'none';
    emailInput.classList.remove('is-invalid');
    passwordInput.classList.remove('is-invalid');

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    let hasErrors = false;

    const emailCheck = validateEmail(email);
    if (!emailCheck.isValid) {
      emailError.textContent = emailCheck.error;
      emailError.style.display = 'block';
      emailInput.classList.add('is-invalid');
      hasErrors = true;
    }

    if (!password) {
      passwordError.textContent = 'Password is required.';
      passwordError.style.display = 'block';
      passwordInput.classList.add('is-invalid');
      hasErrors = true;
    }

    if (hasErrors) return;

    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in...';

    const { user, error } = await authService.login({ email, password });

    if (error) {
      showAlert(error, 'danger');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign In';
      return;
    }

    onAuthSuccess(user);
  });
}
