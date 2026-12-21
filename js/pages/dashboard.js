/**
 * Open Schedule - Student Dashboard Page
 * Daily command center with workload calculations, explainable priorities,
 * today's schedule, and 7-day academic distribution.
 */

import { profileService } from '../services/profileService.js';
import { taskService } from '../services/taskService.js';
import { studySessionService } from '../services/studySessionService.js';
import { calculateSevenDayWorkload } from '../logic/workloadCalculator.js';
import { rankTasks } from '../logic/priorityCalculator.js';
import { formatDateTime, getSevenDayWindow, formatDateYmd } from '../utils/dateTime.js';
import { escapeHtml, formatHours } from '../utils/helpers.js';

let heroSlideTimer;
const heroSlides = [
  { eyebrow: 'YOUR STUDY SPACE', title: 'Make room for', accent: 'your next big idea.', copy: 'A clear plan turns a busy week into steady progress.' },
  { eyebrow: 'ONE STEP AT A TIME', title: 'Bring your focus', accent: 'back to what matters.', copy: 'Choose a task, protect a little time, and build momentum.' },
  { eyebrow: 'A WEEK THAT WORKS', title: 'Find your rhythm', accent: 'and make it yours.', copy: 'See deadlines, study time, and breathing room in one place.' }
];
function connectHeroSlideshow(container) {
  clearInterval(heroSlideTimer);
  const hero = container.querySelector('.dashboard-hero');
  if (!hero) return;
  let active = 0;
  const show = (index) => {
    active = (index + heroSlides.length) % heroSlides.length;
    const slide = heroSlides[active]; hero.dataset.slide = String(active + 1);
    hero.querySelector('.hero-eyebrow-label').textContent = slide.eyebrow;
    hero.querySelector('.hero-slide-title').innerHTML = `${slide.title}<br><span>${slide.accent}</span>`;
    hero.querySelector('.hero-slide-copy').textContent = slide.copy;
    hero.querySelector('.hero-slide-count b').textContent = String(active + 1).padStart(2, '0');
    hero.querySelectorAll('[data-hero-dot]').forEach((dot, i) => { dot.classList.toggle('active', i === active); dot.setAttribute('aria-pressed', String(i === active)); });
  };
  hero.querySelectorAll('[data-hero-step]').forEach(button => button.addEventListener('click', () => show(active + Number(button.dataset.heroStep))));
  hero.querySelectorAll('[data-hero-dot]').forEach(dot => dot.addEventListener('click', () => show(Number(dot.dataset.heroDot))));
  hero.addEventListener('focusin', () => clearInterval(heroSlideTimer));
  hero.addEventListener('focusout', startTimer);
  function startTimer() { clearInterval(heroSlideTimer); heroSlideTimer = setInterval(() => { if (!hero.isConnected) clearInterval(heroSlideTimer); else show(active + 1); }, 6500); }
  show(0); startTimer();
}

function runAnalyticsWorker(job, tasks, availableHours, referenceTime) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('../workers/analyticsWorker.js', import.meta.url), { type: 'module' });
    worker.addEventListener('message', ({ data }) => {
      worker.terminate();
      if (data.error) reject(new Error(data.error));
      else resolve(data.result);
    }, { once: true });
    worker.addEventListener('error', (error) => { worker.terminate(); reject(error); }, { once: true });
    worker.postMessage({ job, tasks, availableHours, referenceTime });
  });
}

async function calculateDashboardAnalytics(tasks, availableHours, now) {
  try {
    // Worker threads run independent workload and ranking strategies concurrently.
    const [workload, rankedTasks] = await Promise.all([
      runAnalyticsWorker('workload', tasks, availableHours, now.toISOString()),
      runAnalyticsWorker('priorities', tasks, availableHours, now.toISOString())
    ]);
    return { workload, rankedTasks, threaded: true };
  } catch (error) {
    return { workload: calculateSevenDayWorkload(tasks, availableHours, now), rankedTasks: rankTasks(tasks, now), threaded: false };
  }
}

export async function renderDashboard(container, onNavigate, onOpenTaskModal, onOpenSubjectModal, onOpenSessionModal) {
  container.innerHTML = `
    <div style="padding: 2rem; text-align: center; color: var(--text-muted);">
      Loading academic dashboard...
    </div>
  `;

  // Fetch student data concurrently
  const [profile, tasks, sessions] = await Promise.all([
    profileService.getProfile(),
    taskService.getTasks(),
    studySessionService.getStudySessions()
  ]);

  const availableHours = Number(profile?.available_study_hours ?? 25);
  const now = new Date();

  // Workload and priority calculations run concurrently in separate Web Workers.
  const analytics = await calculateDashboardAnalytics(tasks, availableHours, now);
  const workloadData = analytics.workload;
  const unfinishedTasks = tasks.filter(t => t.status !== 'completed');

  // 2. Priority calculation
  const rankedTasks = analytics.rankedTasks;
  const topPriorityTasks = rankedTasks.slice(0, 4);

  // 3. Upcoming tasks (next 5)
  const upcomingTasks = [...unfinishedTasks]
    .sort((a, b) => new Date(a.due_at).getTime() - new Date(b.due_at).getTime())
    .slice(0, 5);

  // Today's planned study sessions
  const todayYmd = formatDateYmd(now);
  const todaySessions = sessions
    .filter(s => s.status !== 'cancelled' && s.start_at && formatDateYmd(s.start_at) === todayYmd)
    .sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime());

  // 6. 7-Day workload distribution data for chart
  const sevenDays = getSevenDayWindow(now);
  const dailyWorkload = sevenDays.map(day => {
    const dayTasks = unfinishedTasks.filter(t => t.due_at && formatDateYmd(t.due_at) === day.ymd);
    const dayHours = dayTasks.reduce((acc, t) => acc + (Number(t.estimated_remaining_hours) || 0), 0);
    return {
      ...day,
      hours: Math.round(dayHours * 10) / 10,
      taskCount: dayTasks.length
    };
  });
  const maxDayHours = Math.max(1, ...dailyWorkload.map(d => d.hours));

  // Render complete dashboard
  container.innerHTML = `
    <!-- Animated study-space hero and quick actions -->
    <section class="dashboard-hero">
      <div class="hero-copy">
        <span class="hero-eyebrow"><span class="hero-live-dot"></span> <span class="hero-eyebrow-label">YOUR STUDY SPACE</span></span>
        <h1 class="hero-slide-title">Make room for<br><span>your next big idea.</span></h1>
        <p class="hero-slide-copy">A clear plan turns a busy week into steady progress.</p>
        <div class="hero-thread-status" aria-live="polite"><span class="thread-pulse"></span>${analytics.threaded ? 'Two analytics threads are working in parallel' : 'Dashboard analytics are ready'}</div>
      </div>
      <div class="hero-art" aria-hidden="true">
        <div class="hero-orbit orbit-one"></div><div class="hero-orbit orbit-two"></div><div class="hero-sun"></div>
        <div class="hero-book book-back"></div><div class="hero-book book-front"><span>FOCUS<br>ON WHAT<br>MATTERS</span></div>
        <div class="study-owl-sticker">
          <svg viewBox="0 0 150 170" role="img" aria-label="A little owl studying beside a book">
            <ellipse cx="78" cy="153" rx="49" ry="8" fill="#163d34" opacity=".22"/>
            <path d="M37 56 29 20l31 21M103 41l31-21-8 43" fill="#b77e4f" stroke="#f1d6a3" stroke-width="4" stroke-linejoin="round"/>
            <path d="M35 74c0-31 18-51 43-51s43 20 43 51v39c0 24-19 38-43 38s-43-14-43-38z" fill="#c88d5d" stroke="#f2d9a8" stroke-width="4"/>
            <path d="M46 88c0-18 13-31 29-31s29 13 29 31v25c0 16-13 28-29 28s-29-12-29-28z" fill="#f4e9cf"/>
            <circle cx="60" cy="76" r="12" fill="#fffaf0"/><circle cx="91" cy="76" r="12" fill="#fffaf0"/>
            <circle cx="63" cy="77" r="4" fill="#263e39"/><circle cx="88" cy="77" r="4" fill="#263e39"/>
            <path d="m75 87-7 8h14z" fill="#dfad55"/>
            <path d="M39 113c-17 4-20 19-8 25l17-12M111 113c17 4 20 19 8 25l-17-12" fill="#b77e4f" stroke="#f1d6a3" stroke-width="3"/>
            <path d="M51 146v7m44-7v7" stroke="#e3b45f" stroke-width="5" stroke-linecap="round"/>
            <path d="m58 27 17-14 18 14-18 9z" fill="#e1bd72"/><path d="M75 35v11" stroke="#e1bd72" stroke-width="3"/>
            <path d="M8 126c18-8 31-5 44 4v23c-13-9-27-11-44-4z" fill="#e6efc3" stroke="#fff2d3" stroke-width="3"/>
            <path d="M44 130c12-8 25-8 38 0v23c-13-8-26-8-38 0z" fill="#fff8e8" stroke="#fff2d3" stroke-width="3"/>
            <path d="M12 134c10-3 19-2 28 2m-25 6c8-2 16-1 23 2m13-12c9-4 18-4 27 0" fill="none" stroke="#9ab293" stroke-width="2" stroke-linecap="round"/>
          </svg>
          <span>your study buddy</span>
        </div>
        <div class="hero-spark spark-one">✦</div><div class="hero-spark spark-two">✳</div>
        <div class="hero-plant"><i></i><i></i><i></i><b></b></div>
      </div>
      <div class="hero-carousel-controls" aria-label="Welcome banner slides">
        <button type="button" data-hero-step="-1" aria-label="Previous slide">‹</button>
        <div class="hero-dots">${heroSlides.map((_, i) => `<button type="button" data-hero-dot="${i}" aria-label="Show slide ${i + 1}" aria-pressed="${i === 0}"></button>`).join('')}</div>
        <button type="button" data-hero-step="1" aria-label="Next slide">›</button><span class="hero-slide-count"><b>01</b> / 03</span>
      </div>
      <div class="hero-actions">
        <button id="dash-btn-add-task" class="btn btn-primary">
          <svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          Add Task
        </button>
        <button id="dash-btn-add-session" class="btn btn-secondary">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
          Plan Study Session
        </button>
        <button id="dash-btn-add-subject" class="btn btn-subtle">
          <svg viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>
          Add Subject
        </button>
      </div>
    </section>

    <!-- Summary Metrics Grid -->
    <div class="metrics-grid">
      <div class="metric-card">
        <span class="metric-label">7-Day Workload</span>
        <span class="metric-value">${workloadData.totalWorkload}h</span>
        <span class="metric-desc">Upcoming & overdue effort</span>
      </div>

      <div class="metric-card">
        <span class="metric-label">Available Study Hours</span>
        <span class="metric-value">${workloadData.availableStudyHours}h</span>
        <span class="metric-desc">Student 7-day availability</span>
      </div>

      <div class="metric-card ${workloadData.shortfall > 0 ? 'shortfall' : ''}">
        <span class="metric-label">Workload Shortfall</span>
        <span class="metric-value" style="color: ${workloadData.shortfall > 0 ? 'var(--danger-color)' : 'inherit'};">
          ${workloadData.shortfall}h
        </span>
        <span class="metric-desc">${workloadData.shortfall > 0 ? 'Exceeds study availability' : 'No shortfall detected'}</span>
      </div>

      <div class="metric-card ${workloadData.remainingCapacity > 0 ? 'capacity' : ''}">
        <span class="metric-label">Remaining Capacity</span>
        <span class="metric-value" style="color: ${workloadData.remainingCapacity > 0 ? 'var(--accent-primary)' : 'inherit'};">
          ${workloadData.remainingCapacity}h
        </span>
        <span class="metric-desc">${workloadData.remainingCapacity > 0 ? 'Buffer for study & revision' : 'Zero buffer remaining'}</span>
      </div>

      <div class="metric-card">
        <span class="metric-label">Unfinished Tasks</span>
        <span class="metric-value">${unfinishedTasks.length}</span>
        <span class="metric-desc">${workloadData.overdueTaskCount > 0 ? `${workloadData.overdueTaskCount} overdue task(s)` : 'All deadlines ahead'}</span>
      </div>
    </div>

    <!-- Main Grid: Left (Priorities & Workload Chart), Right (Today's Schedule & Deadlines) -->
    <div class="dashboard-grid">
      <!-- Left Column -->
      <div style="display: flex; flex-direction: column; gap: 1.5rem;">
        
        <!-- 7-Day Workload Distribution Chart -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">7-Day Workload Distribution</h2>
              <p style="font-size: 0.82rem; margin-top: 0.2rem;">Daily due dates and estimated hours across the rolling week</p>
            </div>
            <span class="badge-tag">Total: ${workloadData.totalWorkload}h</span>
          </div>

          <div class="workload-chart-container">
            ${dailyWorkload.map(day => {
              const heightPct = Math.round((day.hours / maxDayHours) * 100);
              const barHeight = day.hours > 0 ? Math.max(14, heightPct) : 4;
              return `
                <div class="chart-bar-group">
                  <div class="chart-bar-track">
                    <div class="chart-bar-fill" style="height: ${barHeight}%;"></div>
                    ${day.hours > 0 ? `<div class="chart-bar-value">${day.hours}h</div>` : ''}
                  </div>
                  <div class="chart-bar-label">${day.label}</div>
                </div>
              `;
            }).join('')}
          </div>
          <div style="margin-top: 0.85rem; display: flex; justify-content: space-between; font-size: 0.82rem; color: var(--text-muted);">
            <span>Rolling 7-day academic window</span>
            <span>${dailyWorkload.reduce((sum, d) => sum + d.taskCount, 0)} due task(s)</span>
          </div>
        </div>

        <!-- Academic Priorities (Explainable Priority Formula) -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Top Academic Priorities</h2>
              <p style="font-size: 0.82rem; margin-top: 0.2rem;">
                Weighted ranking: 50% Urgency + 30% Assessment Importance + 20% Effort
              </p>
            </div>
            <button id="dash-link-all-tasks" class="btn btn-secondary btn-sm">View All Tasks</button>
          </div>

          ${topPriorityTasks.length === 0 ? `
            <div class="empty-state">
              <div class="empty-state-icon">
                <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 14 10"></polyline></svg>
              </div>
              <h3>No Unfinished Tasks</h3>
              <p>You have no pending academic tasks. Add assignments, quizzes, or exams to prioritize your workload.</p>
              <button id="dash-empty-add-task" class="btn btn-primary btn-sm">Add First Task</button>
            </div>
          ` : `
            <div class="priority-list">
              ${topPriorityTasks.map(task => `
                <div class="priority-item">
                  <div class="priority-main">
                    <div style="display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.25rem;">
                      <span class="badge ${task.priorityClass}">${task.priorityLabel}</span>
                      <span class="badge-tag" style="text-transform: capitalize;">${task.task_type}</span>
                      <span style="font-size: 0.8rem; font-weight: 600; color: var(--accent-primary);">
                        ${escapeHtml(task.subject?.course_code || task.subject?.subject_name || 'Subject')}
                      </span>
                    </div>
                    <h3 class="priority-title">${escapeHtml(task.title)}</h3>
                    <div class="priority-meta">
                      <span>Due: ${formatDateTime(task.due_at)}</span>
                      <span>•</span>
                      <span>Effort: ${formatHours(task.estimated_remaining_hours)}</span>
                      <span>•</span>
                      <span>Importance: ${task.importance}/5</span>
                    </div>
                    <div class="priority-explanation">
                      Formula breakdown: ${escapeHtml(task.priorityExplanation)}
                    </div>
                  </div>
                  <div class="priority-score-badge">
                    <div class="score-num" style="color: ${task.priorityColor};">${task.priorityScore}</div>
                    <div class="score-sub">Score / 100</div>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>

      </div>

      <!-- Right Column: Today's Schedule & Upcoming Deadlines -->
      <div style="display: flex; flex-direction: column; gap: 1.5rem;">
        
        <!-- Today's Schedule -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Today's Schedule</h2>
              <p style="font-size: 0.82rem; margin-top: 0.2rem;">
                ${now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
              </p>
            </div>
            <button id="dash-link-sessions" class="btn btn-secondary btn-sm">All Sessions</button>
          </div>

          <div style="display: flex; flex-direction: column; gap: 1rem;">
            <!-- Planned Study Sessions -->
            <div>
              <h4 style="font-size: 0.85rem; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.03em; margin-bottom: 0.5rem;">
                Planned Study Sessions
              </h4>
              ${todaySessions.length === 0 ? `
                <p style="font-size: 0.88rem; color: var(--text-muted); font-style: italic;">No study sessions planned for today.</p>
              ` : `
                <div style="display: flex; flex-direction: column; gap: 0.5rem;">
                  ${todaySessions.map(sess => `
                    <div style="padding: 0.6rem 0.8rem; background-color: #FFFFFF; border: 1px solid var(--border-color); border-radius: var(--radius-sm); font-size: 0.85rem;">
                      <div style="display: flex; justify-content: space-between; font-weight: 600; color: var(--text-primary);">
                        <span>${escapeHtml(sess.title || sess.task?.title || 'Study Session')}</span>
                        <span class="badge ${sess.status === 'completed' ? 'status-completed' : 'status-in-progress'}">
                          ${sess.status}
                        </span>
                      </div>
                      <div style="font-size: 0.78rem; color: var(--text-secondary); margin-top: 0.2rem;">
                        ${formatDateTime(sess.start_at)} – ${formatDateTime(sess.end_at)}
                      </div>
                    </div>
                  `).join('')}
                </div>
              `}
            </div>
          </div>
        </div>

        <!-- Upcoming Deadlines -->
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Closest Deadlines</h2>
            <button id="dash-link-tasks" class="btn btn-secondary btn-sm">All Tasks</button>
          </div>

          ${upcomingTasks.length === 0 ? `
            <p style="font-size: 0.88rem; color: var(--text-muted); text-align: center; padding: 1.5rem 0;">
              No upcoming deadlines.
            </p>
          ` : `
            <div style="display: flex; flex-direction: column; gap: 0.65rem;">
              ${upcomingTasks.map(t => {
                const isTaskOverdue = new Date(t.due_at).getTime() < now.getTime();
                return `
                  <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.65rem 0.75rem; border: 1px solid var(--border-color); border-radius: var(--radius-md); background-color: #FFFFFF;">
                    <div style="flex: 1; overflow: hidden; margin-right: 0.75rem;">
                      <div style="font-size: 0.88rem; font-weight: 600; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                        ${escapeHtml(t.title)}
                      </div>
                      <div style="font-size: 0.78rem; color: ${isTaskOverdue ? 'var(--danger-color)' : 'var(--text-secondary)'}; font-weight: ${isTaskOverdue ? '600' : 'normal'};">
                        ${isTaskOverdue ? 'OVERDUE • ' : ''}${formatDateTime(t.due_at)}
                      </div>
                    </div>
                    <span class="badge-tag">${formatHours(t.estimated_remaining_hours)}</span>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>

      </div>
    </div>
  `;

  // Attach button event handlers
  connectHeroSlideshow(container);
  container.querySelector('#dash-btn-add-task')?.addEventListener('click', () => onOpenTaskModal());
  container.querySelector('#dash-btn-add-session')?.addEventListener('click', () => onOpenSessionModal());
  container.querySelector('#dash-btn-add-subject')?.addEventListener('click', () => onOpenSubjectModal());
  container.querySelector('#dash-empty-add-task')?.addEventListener('click', () => onOpenTaskModal());

  container.querySelector('#dash-link-all-tasks')?.addEventListener('click', () => onNavigate('tasks'));
  container.querySelector('#dash-link-tasks')?.addEventListener('click', () => onNavigate('tasks'));
  container.querySelector('#dash-link-sessions')?.addEventListener('click', () => onNavigate('studySessions'));
}
