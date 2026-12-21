/**
 * Open Schedule - Main Application Controller
 * Manages routing, global layout shell, authentication state restoration,
 * quick action modals, and diagnostics execution.
 */

import { authService } from './services/authService.js';
import { profileService } from './services/profileService.js';
import { isDemoMode, getStoredKey } from './config/supabaseClient.js';
import { renderLoginPage } from './pages/login.js';
import { renderRegisterPage } from './pages/register.js';
import { renderDashboard } from './pages/dashboard.js';
import { renderSubjects } from './pages/subjects.js';
import { renderTasks } from './pages/tasks.js';
import { renderTimetable } from './pages/timetable.js';
import { renderStudySessions } from './pages/studySessions.js';
import { renderWeeklyReview } from './pages/weeklyReview.js';
import { renderProfile } from './pages/profile.js';
import { runDiagnosticsSuite } from './utils/diagnostics.js';
import { escapeHtml } from './utils/helpers.js';
import { toggleTheme, getPreferredTheme } from './utils/theme.js';

const focusTimerKey = 'open-schedule-focus-timer';
const focusLengths = { focus: 25 * 60, break: 5 * 60 };
function readFocusTimer() {
  try {
    const saved = JSON.parse(localStorage.getItem(focusTimerKey) || 'null');
    if (saved && ['focus', 'break'].includes(saved.mode)) return saved;
  } catch { /* Start clean when saved browser state is invalid. */ }
  return { mode: 'focus', remaining: focusLengths.focus, running: false, endsAt: null, completed: 0 };
}
let focusState = readFocusTimer();
function saveFocusTimer() { try { localStorage.setItem(focusTimerKey, JSON.stringify(focusState)); } catch { /* Timer continues for this tab if storage is unavailable. */ } }
function focusSecondsLeft() { return focusState.running && focusState.endsAt ? Math.max(0, Math.ceil((focusState.endsAt - Date.now()) / 1000)) : focusState.remaining; }
function paintFocusTimer(root = document) {
  const clock = root.querySelector('#focus-clock-time');
  if (!clock) return;
  const left = focusSecondsLeft();
  clock.textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
  const pill = root.querySelector('#focus-clock-pill');
  if (pill) pill.textContent = clock.textContent;
  root.querySelector('#focus-clock-mode').textContent = focusState.mode === 'focus' ? 'FOCUS SESSION' : 'SHORT RESET';
  root.querySelector('#focus-session-count').textContent = `${focusState.completed} ${focusState.completed === 1 ? 'session' : 'sessions'} finished`;
  root.querySelector('.focus-clock-card')?.classList.toggle('is-complete', focusState.remaining === 0 && !focusState.running);
  const circumference = 2 * Math.PI * 54;
  const progress = 1 - left / focusLengths[focusState.mode];
  root.querySelector('#focus-clock-progress').style.strokeDasharray = `${circumference}`;
  root.querySelector('#focus-clock-progress').style.strokeDashoffset = `${circumference * progress}`;
  const startButton = root.querySelector('#focus-clock-start');
  startButton.textContent = focusState.running ? 'Pause' : left === 0 ? 'Start again' : 'Start focus';
  startButton.classList.toggle('is-running', focusState.running);
  root.querySelectorAll('[data-clock-mode]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.clockMode === focusState.mode)));
}
function runFocusTimer() {
  if (window.__openScheduleFocusTimer) return;
  window.__openScheduleFocusTimer = window.setInterval(() => {
    if (focusState.running && focusSecondsLeft() === 0) {
      focusState.running = false; focusState.remaining = 0; focusState.endsAt = null;
      if (focusState.mode === 'focus') focusState.completed += 1;
      saveFocusTimer();
    }
    paintFocusTimer();
  }, 1000);
}

class App {
  constructor() {
    this.root = document.getElementById('app');
    this.currentPage = 'dashboard';
    this.currentUser = null;
    this.currentProfile = null;
  }

  async init() {
    runFocusTimer();
    this.showLoading('Restoring session...');

    // Observer pattern: App subscribes to auth events and reacts when Auth notifies its observers.
    authService.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        this.currentUser = session.user;
        this.currentProfile = await profileService.getProfile();
        this.navigate(this.currentPage === 'login' || this.currentPage === 'register' ? 'dashboard' : this.currentPage);
      } else if (event === 'SIGNED_OUT') {
        this.currentUser = null;
        this.currentProfile = null;
        this.navigate('login');
      }
    });

    // Check existing session
    const user = await authService.getCurrentUser();
    if (user) {
      this.currentUser = user;
      this.currentProfile = await profileService.getProfile();
      this.navigate('dashboard');
    } else {
      this.navigate('login');
    }
  }

  showLoading(text = 'Loading...') {
    this.root.innerHTML = `
      <div style="min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; background-color: var(--bg-main);">
        <div style="font-weight: 600; color: var(--accent-primary); font-size: 1.1rem; margin-bottom: 0.5rem;">
          Open Schedule
        </div>
        <div style="color: var(--text-secondary); font-size: 0.9rem;">
          ${escapeHtml(text)}
        </div>
      </div>
    `;
  }

  navigate(page) {
    // Midterm scope: keep final-term modules visible in the sidebar, but do not route into them yet.
    if (['timetable', 'weeklyReview'].includes(page)) {
      this.currentPage = 'dashboard';
      this.renderAuthenticatedShell();
      return;
    }
    this.currentPage = page;

    if (page === 'login') {
      renderLoginPage(this.root, (p) => this.navigate(p), async (user) => {
        this.currentUser = user || await authService.getCurrentUser();
        this.currentProfile = await profileService.getProfile();
        this.navigate('dashboard');
      });
      return;
    }

    if (page === 'register') {
      renderRegisterPage(this.root, (p) => this.navigate(p), async (user) => {
        this.currentUser = user || await authService.getCurrentUser();
        this.currentProfile = await profileService.getProfile();
        this.navigate('dashboard');
      });
      return;
    }

    // Authenticated layout shell
    this.renderAuthenticatedShell();
  }

  renderAuthenticatedShell() {
    const todayFormatted = new Date().toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });

    const studentName = this.currentProfile?.display_name || this.currentUser?.user_metadata?.display_name || 'Student';
    const initials = studentName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'ST';
    const inDemo = isDemoMode();

    this.root.innerHTML = `
      <div class="app-wrapper">
        <!-- Sidebar Backdrop (Mobile) -->
        <div class="sidebar-backdrop" id="sidebar-backdrop"></div>

        <!-- Persistent Sidebar -->
        <aside class="app-sidebar" id="app-sidebar">
          <div class="sidebar-header">
            <a href="#" class="sidebar-brand" id="brand-home">
              <img class="brand-logo" src="/assets/open-schedule-mark.svg" alt="" />
              <span class="brand-wordmark">Open <b>Schedule</b><small>YOUR ACADEMIC STUDIO</small></span>
            </a>
          </div>

          <nav class="sidebar-nav">
            <div class="nav-section-label">YOUR STUDY SPACE</div>
            <a class="nav-item ${this.currentPage === 'dashboard' ? 'active' : ''}" data-nav="dashboard">
              <svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="9"></rect><rect x="14" y="3" width="7" height="5"></rect><rect x="14" y="12" width="7" height="9"></rect><rect x="3" y="16" width="7" height="5"></rect></svg>
              <span>Dashboard</span>
            </a>

            <a class="nav-item ${this.currentPage === 'subjects' ? 'active' : ''}" data-nav="subjects">
              <svg viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>
              <span>Subjects</span>
            </a>

            <a class="nav-item ${this.currentPage === 'tasks' ? 'active' : ''}" data-nav="tasks">
              <svg viewBox="0 0 24 24"><polyline points="9 11 12 14 22 4"></polyline><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>
              <span>Academic Tasks</span>
            </a>

            <a class="nav-item ${this.currentPage === 'studySessions' ? 'active' : ''}" data-nav="studySessions">
              <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
              <span>Study Sessions</span>
            </a>

            <a class="nav-item ${this.currentPage === 'profile' ? 'active' : ''}" data-nav="profile">
              <svg viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
              <span>Profile & Settings</span>
            </a>

            <div class="nav-item nav-item-locked" aria-disabled="true" title="Coming soon">
              <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
              <span>Class Timetable</span><small>SOON</small>
            </div>

            <div class="nav-item nav-item-locked" aria-disabled="true" title="Coming soon">
              <svg viewBox="0 0 24 24"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>
              <span>Weekly Review</span><small>SOON</small>
            </div>

          </nav>

          <div class="sidebar-footer">
            <div class="student-badge">
              <div class="student-avatar">${escapeHtml(initials)}</div>
              <div class="student-meta">
                <div class="student-name" title="${escapeHtml(studentName)}">${escapeHtml(studentName)}</div>
                <div class="student-role">University Student</div>
              </div>
              <button id="btn-logout" class="btn-icon" title="Sign Out" aria-label="Sign Out">
                <svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
              </button>
            </div>
          </div>
        </aside>

        <!-- Main Content Column -->
        <div class="app-main">
          <!-- Top Navigation Bar -->
          <header class="top-bar">
            <div class="top-bar-left">
              <button class="mobile-toggle" id="btn-mobile-toggle" aria-label="Toggle navigation menu">
                <svg viewBox="0 0 24 24" style="width: 20px; height: 20px; stroke: currentColor; fill: none;"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
              </button>
              <div class="page-heading-group"><span class="page-kicker">YOUR ACADEMIC STUDIO</span><h1 class="page-heading">${this.getPageTitle()}</h1></div>
            </div>

            <div class="top-bar-right">
              <span class="current-date">${todayFormatted}</span>
              <button id="btn-theme-toggle" class="btn-theme-toggle" title="Toggle Dark/Light Mode" aria-label="Toggle Dark/Light Mode">
                ${document.documentElement.getAttribute('data-theme') === 'dark' ? `
                  <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>
                ` : `
                  <svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
                `}
              </button>
              <button id="top-btn-add-task" class="btn btn-primary btn-sm">
                <svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                <span>Add Task</span>
              </button>
            </div>
          </header>

          <div class="study-ribbon" aria-label="Study flow: plan, focus, review">
            <span class="ribbon-caption">YOUR STUDY FLOW</span>
            <span class="ribbon-step"><b>01</b> Plan</span><i></i>
            <span class="ribbon-step"><b>02</b> Focus</span><i></i>
            <span class="ribbon-step"><b>03</b> Review</span>
            <span class="ribbon-note">Small steps make strong weeks <span>✦</span></span>
          </div>

          <!-- Page Body -->
          <main class="page-container" id="page-content"></main>
          <footer class="app-footer">
            <div class="footer-brand">
              <img src="/assets/open-schedule-mark.svg" alt="" />
              <div><strong>Open Schedule</strong><span>Make space for meaningful progress.</span></div>
            </div>
            <div class="footer-links" aria-label="Explore Open Schedule">
              <span>YOUR SPACE</span>
              <a data-nav="dashboard">Overview</a><a data-nav="subjects">Subjects</a><a data-nav="tasks">Assignments</a>
              <a data-nav="studySessions">Study sessions</a><a data-nav="profile">Profile & settings</a>
            </div>
            <div class="footer-note"><span class="footer-sparkle">✦</span><strong>Plan gently.<br>Show up consistently.</strong><small>Made for the curious, one week at a time.</small></div>
            <div class="footer-bottom"><span>© ${new Date().getFullYear()} Open Schedule</span><span>Built for your next chapter <b>✧</b></span></div>
          </footer>
        </div>
        <aside class="companion-widget" aria-label="Study buddy">
          <div class="companion-note" id="companion-note">
            <button id="companion-close" aria-label="Close study buddy note">×</button><span class="buddy-eyebrow">YOUR STUDY BUDDY</span>
            <div class="focus-clock-card">
              <div class="focus-clock-header"><div><strong>Little focus club</strong><p>One gentle session at a time.</p></div><span class="clock-sparkle">✦</span></div>
              <div class="focus-clock-face">
                <svg viewBox="0 0 120 120" aria-hidden="true"><circle class="clock-track" cx="60" cy="60" r="54"/><circle id="focus-clock-progress" class="clock-progress" cx="60" cy="60" r="54"/></svg>
                <div class="clock-center"><span id="focus-clock-mode">FOCUS SESSION</span><strong id="focus-clock-time">25:00</strong><small>you’ve got this ✿</small></div>
                <i class="clock-star star-a">✧</i><i class="clock-star star-b">✦</i>
              </div>
              <div class="clock-mode-switch"><button type="button" data-clock-mode="focus" aria-pressed="true">Focus · 25</button><button type="button" data-clock-mode="break" aria-pressed="false">Tiny break · 5</button></div>
              <div class="clock-actions"><button id="focus-clock-start" class="clock-start">Start focus</button><button id="focus-clock-reset" class="clock-reset" aria-label="Reset timer">↺</button></div>
              <div class="clock-session-count"><span>✿</span><span id="focus-session-count">0 sessions finished</span></div>
            </div>
            <a class="buddy-plan-link" data-nav="studySessions">Plan a study session <b>↗</b></a>
          </div>
          <button class="companion-toggle" id="companion-toggle" aria-label="Open your study buddy and focus clock" aria-expanded="false"><img src="/assets/study-buddy.svg" alt=""/><span>Focus clock <b class="focus-clock-pill" id="focus-clock-pill">25:00</b></span></button>
        </aside>
      </div>
    `;

    this.attachShellEvents();
    this.renderCurrentPageContent();
  }

  getPageTitle() {
    switch (this.currentPage) {
      case 'dashboard': return 'Student Dashboard';
      case 'subjects': return 'Academic Subjects';
      case 'tasks': return 'Academic Tasks';
      case 'timetable': return 'Weekly Class Timetable';
      case 'studySessions': return 'Study Sessions';
      case 'weeklyReview': return 'Weekly Academic Review';
      case 'profile': return 'Student Profile & Availability';
      default: return 'Open Schedule';
    }
  }

  attachShellEvents() {
    // Navigation items
    this.root.querySelectorAll('[data-nav]').forEach(item => {
      item.addEventListener('click', () => {
        const target = item.getAttribute('data-nav');
        this.closeMobileSidebar();
        this.navigate(target);
      });
    });

    // Brand link
    this.root.querySelector('#brand-home')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.navigate('dashboard');
    });

    const companion = this.root.querySelector('.companion-widget');
    this.root.querySelector('#companion-toggle')?.addEventListener('click', () => {
      const open = companion.classList.toggle('open');
      this.root.querySelector('#companion-toggle')?.setAttribute('aria-expanded', String(open));
    });
    this.root.querySelector('#companion-close')?.addEventListener('click', () => {
      companion.classList.remove('open');
      this.root.querySelector('#companion-toggle')?.setAttribute('aria-expanded', 'false');
    });

    this.root.querySelectorAll('[data-clock-mode]').forEach(button => button.addEventListener('click', () => {
      focusState.mode = button.dataset.clockMode;
      focusState.remaining = focusLengths[focusState.mode];
      focusState.running = false; focusState.endsAt = null;
      saveFocusTimer(); paintFocusTimer(this.root);
    }));
    this.root.querySelector('#focus-clock-start')?.addEventListener('click', () => {
      if (focusState.running) {
        focusState.remaining = focusSecondsLeft(); focusState.running = false; focusState.endsAt = null;
      } else {
        if (focusState.remaining <= 0) focusState.remaining = focusLengths[focusState.mode];
        focusState.running = true; focusState.endsAt = Date.now() + focusState.remaining * 1000;
      }
      saveFocusTimer(); paintFocusTimer(this.root);
    });
    this.root.querySelector('#focus-clock-reset')?.addEventListener('click', () => {
      focusState.running = false; focusState.endsAt = null; focusState.remaining = focusLengths[focusState.mode];
      saveFocusTimer(); paintFocusTimer(this.root);
    });
    paintFocusTimer(this.root);

    // Logout
    this.root.querySelector('#btn-logout')?.addEventListener('click', async () => {
      const confirmed = confirm('Are you sure you want to sign out?');
      if (confirmed) {
        await authService.logout();
        this.navigate('login');
      }
    });

    // Mobile sidebar toggle
    const sidebar = this.root.querySelector('#app-sidebar');
    const backdrop = this.root.querySelector('#sidebar-backdrop');
    const toggleBtn = this.root.querySelector('#btn-mobile-toggle');

    toggleBtn?.addEventListener('click', () => {
      sidebar?.classList.toggle('open');
      backdrop?.classList.toggle('open');
    });

    backdrop?.addEventListener('click', () => {
      this.closeMobileSidebar();
    });

    // Top Add Task
    this.root.querySelector('#top-btn-add-task')?.addEventListener('click', () => {
      this.navigate('tasks');
      setTimeout(() => {
        this.root.querySelector('#btn-create-task')?.click();
      }, 100);
    });

    // Theme toggle
    const themeBtn = this.root.querySelector('#btn-theme-toggle');
    themeBtn?.addEventListener('click', () => {
      const next = toggleTheme();
      themeBtn.innerHTML = next === 'dark'
        ? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>'
        : '<svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>';
      themeBtn.setAttribute('title', next === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode');
    });

  }

  closeMobileSidebar() {
    this.root.querySelector('#app-sidebar')?.classList.remove('open');
    this.root.querySelector('#sidebar-backdrop')?.classList.remove('open');
  }

  async renderCurrentPageContent() {
    const content = this.root.querySelector('#page-content');
    if (!content) return;

    const onRefresh = async () => {
      this.currentProfile = await profileService.getProfile();
    };

    switch (this.currentPage) {
      case 'dashboard':
        await renderDashboard(
          content,
          (page) => this.navigate(page),
          () => { this.navigate('tasks'); setTimeout(() => this.root.querySelector('#btn-create-task')?.click(), 100); },
          () => { this.navigate('subjects'); setTimeout(() => this.root.querySelector('#btn-create-subject')?.click(), 100); },
          () => { this.navigate('studySessions'); setTimeout(() => this.root.querySelector('#btn-create-session')?.click(), 100); }
        );
        break;

      case 'subjects':
        await renderSubjects(content, onRefresh);
        break;

      case 'tasks':
        await renderTasks(content, onRefresh);
        break;

      case 'timetable':
        await renderTimetable(content, onRefresh);
        break;

      case 'studySessions':
        await renderStudySessions(content, onRefresh);
        break;

      case 'weeklyReview':
        await renderWeeklyReview(content);
        break;

      case 'profile':
        await renderProfile(content, onRefresh, () => this.openDiagnosticsModal());
        break;

      default:
        this.navigate('dashboard');
    }
  }

  /**
   * Diagnostic Test Suite Modal for University Semester Project Evaluation
   */
  async openDiagnosticsModal() {
    const modalOverlay = document.createElement('div');
    modalOverlay.className = 'modal-overlay';
    modalOverlay.innerHTML = `
      <div class="modal-card" style="max-width: 760px;">
        <div class="modal-header">
          <div>
            <h3 style="font-size: 1.15rem;">Project Evaluation Test Suite</h3>
            <p style="font-size: 0.8rem; color: var(--text-muted);">
              Automated testing of RLS security, pure logic calculators, timetable conflicts, and CRUD validation.
            </p>
          </div>
          <button type="button" class="btn-icon" id="diag-close-btn">✕</button>
        </div>
        <div class="modal-body" id="diag-body">
          <div style="text-align: center; padding: 2rem; color: var(--text-muted);">
            Running diagnostics suite...
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" id="diag-cancel-btn">Close</button>
          <button type="button" class="btn btn-primary" id="diag-rerun-btn">Re-run Tests</button>
        </div>
      </div>
    `;

    document.body.appendChild(modalOverlay);

    const closeModal = () => modalOverlay.remove();
    modalOverlay.querySelector('#diag-close-btn').addEventListener('click', closeModal);
    modalOverlay.querySelector('#diag-cancel-btn').addEventListener('click', closeModal);

    const runTests = async () => {
      const diagBody = modalOverlay.querySelector('#diag-body');
      diagBody.innerHTML = `
        <div style="text-align: center; padding: 2rem; color: var(--text-muted);">
          Executing 25+ automated verification checks...
        </div>
      `;

      const results = await runDiagnosticsSuite();
      const passedCount = results.filter(r => r.status === 'PASSED').length;
      const failedCount = results.filter(r => r.status === 'FAILED').length;

      // Group by module
      const groups = {};
      results.forEach(r => {
        if (!groups[r.module]) groups[r.module] = [];
        groups[r.module].push(r);
      });

      diagBody.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.75rem 1rem; background-color: #F8FAFA; border: 1px solid var(--border-color); border-radius: var(--radius-md); margin-bottom: 1.25rem;">
          <div>
            <strong>Test Suite Summary:</strong>
            <span style="color: var(--success-color); font-weight: 600; margin-left: 0.5rem;">${passedCount} Passed</span>
            ${failedCount > 0 ? `<span style="color: var(--danger-color); font-weight: 600; margin-left: 0.5rem;">${failedCount} Failed</span>` : ''}
          </div>
          <span class="badge ${failedCount === 0 ? 'status-completed' : 'priority-critical'}">
            ${failedCount === 0 ? 'All Checks Passing' : 'Defects Found'}
          </span>
        </div>

        <div style="display: flex; flex-direction: column; gap: 1rem; max-height: 480px; overflow-y: auto;">
          ${Object.entries(groups).map(([mod, tests]) => `
            <div style="border: 1px solid var(--border-color); border-radius: var(--radius-md); overflow: hidden;">
              <div style="background-color: #F8FAFA; padding: 0.5rem 0.85rem; font-weight: 600; font-size: 0.85rem; border-bottom: 1px solid var(--border-color);">
                ${escapeHtml(mod)} (${tests.filter(t => t.status === 'PASSED').length}/${tests.length})
              </div>
              <div style="padding: 0.5rem 0.85rem; display: flex; flex-direction: column; gap: 0.35rem; font-size: 0.82rem;">
                ${tests.map(t => `
                  <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.25rem 0;">
                    <span style="color: var(--text-primary);">${escapeHtml(t.testName)}</span>
                    <span class="badge ${t.status === 'PASSED' ? 'priority-medium' : 'priority-critical'}" style="font-size: 0.72rem;">
                      ${t.status}
                    </span>
                  </div>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      `;
    };

    modalOverlay.querySelector('#diag-rerun-btn').addEventListener('click', runTests);
    runTests();
  }
}

// Bootstrap application on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  const app = new App();
  app.init();
});
