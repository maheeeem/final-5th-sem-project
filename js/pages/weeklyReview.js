/**
 * Open Schedule - Weekly Academic Review Page
 * Master academic review synthesizing rolling 7-day workload, priority rankings,
 * planned vs completed study hours, timetable commitments, and conflict audits.
 */

import { profileService } from '../services/profileService.js';
import { taskService } from '../services/taskService.js';
import { timetableService } from '../services/timetableService.js';
import { studySessionService } from '../services/studySessionService.js';
import { calculateSevenDayWorkload } from '../logic/workloadCalculator.js';
import { rankTasks } from '../logic/priorityCalculator.js';
import { checkStudySessionConflict } from '../logic/conflictChecker.js';
import { formatDateTime, formatTimeString, getWeekdayName } from '../utils/dateTime.js';
import { escapeHtml, formatHours } from '../utils/helpers.js';

export async function renderWeeklyReview(container) {
  container.innerHTML = `
    <div style="padding: 2rem; text-align: center; color: var(--text-muted);">
      Generating comprehensive weekly academic review...
    </div>
  `;

  const [profile, tasks, classes, sessions] = await Promise.all([
    profileService.getProfile(),
    taskService.getTasks(),
    timetableService.getClassSessions(),
    studySessionService.getStudySessions()
  ]);

  const now = new Date();
  const availableHours = Number(profile?.available_study_hours ?? 25);

  // 1. Rolling 7-day workload calculation (strictly reusing workloadCalculator)
  const workloadData = calculateSevenDayWorkload(tasks, availableHours, now);

  // 2. Priority ranking (strictly reusing priorityCalculator)
  const rankedTasks = rankTasks(tasks, now);

  // 3. Completed tasks in the past 7 days
  const sevenDaysAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;
  const recentlyCompletedTasks = tasks.filter(t =>
    t.status === 'completed' &&
    t.completed_at &&
    new Date(t.completed_at).getTime() >= sevenDaysAgo
  );

  // 4. Study sessions breakdown
  const plannedSessions = sessions.filter(s => s.status === 'planned');
  const completedSessions = sessions.filter(s => s.status === 'completed');

  // Sum planned study session hours
  const plannedStudyHours = plannedSessions.reduce((acc, s) => {
    const diff = (new Date(s.end_at).getTime() - new Date(s.start_at).getTime()) / (1000 * 60 * 60);
    return acc + Math.max(0, diff);
  }, 0);

  // Sum completed study session hours
  const completedStudyHours = completedSessions.reduce((acc, s) => {
    const diff = (new Date(s.end_at).getTime() - new Date(s.start_at).getTime()) / (1000 * 60 * 60);
    return acc + Math.max(0, diff);
  }, 0);

  // 5. Timetable audit & conflict detection
  const detectedConflicts = [];
  for (const session of plannedSessions) {
    const check = checkStudySessionConflict(session, classes, sessions, profile?.timezone);
    if (check.hasConflict) {
      detectedConflicts.push({
        session,
        message: check.message
      });
    }
  }

  // Active recurring classes
  const activeClasses = classes.filter(c => c.is_active !== false);

  const windowEndDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  container.innerHTML = `
    <!-- Page Header -->
    <div style="margin-bottom: 1.5rem;">
      <h1 style="font-size: 1.6rem;">Weekly Academic Review</h1>
      <p style="font-size: 0.92rem; margin-top: 0.2rem;">
        Comprehensive decision-support audit for planning window:
        <strong>${now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</strong> to
        <strong>${windowEndDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</strong>.
      </p>
    </div>

    <!-- Review Header Card: Workload vs Capacity Comparison -->
    <div class="review-header-card">
      <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem;">
        <div>
          <h2 style="font-size: 1.25rem; font-weight: 600;">Workload Capacity Audit</h2>
          <p style="font-size: 0.85rem; color: var(--text-secondary);">
            Compares unfinished assignments, quizzes, projects and exams due within 7 days against your available study hours.
          </p>
        </div>
        <span class="badge ${workloadData.shortfall > 0 ? 'priority-critical' : 'priority-medium'}" style="font-size: 0.85rem; padding: 0.4rem 0.8rem;">
          ${workloadData.shortfall > 0 ? `Shortfall: ${workloadData.shortfall} Hours` : `Remaining Capacity: ${workloadData.remainingCapacity} Hours`}
        </span>
      </div>

      <div class="capacity-comparison-box">
        <div>
          <div style="font-size: 0.82rem; color: var(--text-secondary); text-transform: uppercase;">7-Day Workload</div>
          <div style="font-size: 2rem; font-weight: 700; color: var(--text-primary); margin: 0.2rem 0;">
            ${workloadData.totalWorkload}h
          </div>
          <div style="font-size: 0.8rem; color: var(--text-muted);">
            ${workloadData.includedTasks.length} task(s) included
          </div>
        </div>

        <div>
          <div style="font-size: 0.82rem; color: var(--text-secondary); text-transform: uppercase;">Available Study Hours</div>
          <div style="font-size: 2rem; font-weight: 700; color: var(--text-primary); margin: 0.2rem 0;">
            ${workloadData.availableStudyHours}h
          </div>
          <div style="font-size: 0.8rem; color: var(--text-muted);">
            Configured in Student Profile
          </div>
        </div>

        <div>
          <div style="font-size: 0.82rem; color: var(--text-secondary); text-transform: uppercase;">
            ${workloadData.shortfall > 0 ? 'Workload Shortfall' : 'Study Capacity Buffer'}
          </div>
          <div style="font-size: 2rem; font-weight: 700; color: ${workloadData.shortfall > 0 ? 'var(--danger-color)' : 'var(--accent-primary)'}; margin: 0.2rem 0;">
            ${workloadData.shortfall > 0 ? `-${workloadData.shortfall}h` : `+${workloadData.remainingCapacity}h`}
          </div>
          <div style="font-size: 0.8rem; color: var(--text-muted);">
            ${workloadData.shortfall > 0 ? 'Requires task prioritization' : 'Sufficient hours available'}
          </div>
        </div>
      </div>
    </div>

    <!-- Conflicts Audit Section -->
    ${detectedConflicts.length > 0 ? `
      <div class="card" style="border-left: 4px solid var(--danger-color); margin-bottom: 1.5rem;">
        <div class="card-header">
          <h3 class="card-title text-danger">⚠️ Scheduling Conflicts Detected (${detectedConflicts.length})</h3>
        </div>
        <div style="display: flex; flex-direction: column; gap: 0.65rem;">
          ${detectedConflicts.map(c => `
            <div class="alert alert-danger" style="margin-bottom: 0;">
              <div>
                <strong>${escapeHtml(c.session.title || 'Study Session')}:</strong>
                ${escapeHtml(c.message)}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    ` : `
      <div class="alert alert-success" style="margin-bottom: 1.5rem;">
        ✓ Timetable Audit: No overlaps detected between your planned study sessions and weekly classes.
      </div>
    `}

    <!-- 2-Column Grid: Left (Ranked Priorities), Right (Sessions & Timetable Commitments) -->
    <div style="display: grid; grid-template-columns: 3fr 2fr; gap: 1.5rem;">
      <!-- Left Column: Academic Priority Rankings -->
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Priority Task Ranking</h3>
            <p style="font-size: 0.82rem; margin-top: 0.2rem;">
              Ranking formula: 0.50×Urgency + 0.30×Importance + 0.20×Effort
            </p>
          </div>
          <span class="badge-tag">${rankedTasks.length} Unfinished Task(s)</span>
        </div>

        ${rankedTasks.length === 0 ? `
          <p style="font-size: 0.9rem; color: var(--text-muted); text-align: center; padding: 2rem 0;">
            No unfinished academic tasks.
          </p>
        ` : `
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Rank & Score</th>
                  <th>Task</th>
                  <th>Subject</th>
                  <th>Deadline</th>
                  <th>Effort</th>
                </tr>
              </thead>
              <tbody>
                ${rankedTasks.map((t, idx) => `
                  <tr>
                    <td>
                      <div style="display: flex; align-items: center; gap: 0.4rem;">
                        <span style="font-weight: 700; font-size: 0.95rem; color: var(--text-secondary);">#${idx + 1}</span>
                        <span class="badge ${t.priorityClass}">${t.priorityScore}</span>
                      </div>
                    </td>
                    <td>
                      <div style="font-weight: 600;">${escapeHtml(t.title)}</div>
                      <div style="font-size: 0.72rem; color: var(--text-muted);">${escapeHtml(t.priorityExplanation)}</div>
                    </td>
                    <td>
                      <span class="badge-tag">${escapeHtml(t.subject?.course_code || t.subject?.subject_name || '—')}</span>
                    </td>
                    <td style="font-size: 0.85rem;">${formatDateTime(t.due_at)}</td>
                    <td>${formatHours(t.estimated_remaining_hours)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>

      <!-- Right Column: Study Progress & Timetable Commitments -->
      <div style="display: flex; flex-direction: column; gap: 1.5rem;">
        
        <!-- Study Sessions Overview -->
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Study Sessions Summary</h3>
            <span class="badge-tag">${sessions.length} total</span>
          </div>

          <div style="display: flex; flex-direction: column; gap: 0.75rem;">
            <div style="display: flex; justify-content: space-between; padding: 0.65rem 0.8rem; background-color: #F8FAFA; border-radius: var(--radius-sm);">
              <span style="font-size: 0.88rem; color: var(--text-secondary);">Planned Study Blocks:</span>
              <strong style="color: var(--accent-primary);">${plannedSessions.length} session(s) (${Math.round(plannedStudyHours * 10) / 10}h)</strong>
            </div>

            <div style="display: flex; justify-content: space-between; padding: 0.65rem 0.8rem; background-color: var(--surface-green); border-radius: var(--radius-sm);">
              <span style="font-size: 0.88rem; color: var(--text-secondary);">Completed Study Blocks:</span>
              <strong style="color: var(--success-color);">${completedSessions.length} session(s) (${Math.round(completedStudyHours * 10) / 10}h)</strong>
            </div>

            <div style="display: flex; justify-content: space-between; padding: 0.65rem 0.8rem; background-color: #F8FAFA; border-radius: var(--radius-sm);">
              <span style="font-size: 0.88rem; color: var(--text-secondary);">Completed Academic Tasks (7d):</span>
              <strong style="color: var(--text-primary);">${recentlyCompletedTasks.length} task(s)</strong>
            </div>
          </div>
        </div>

        <!-- Weekly Recurring Classes -->
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Active Timetable Commitments</h3>
            <span class="badge-tag">${activeClasses.length} Recurring</span>
          </div>

          ${activeClasses.length === 0 ? `
            <p style="font-size: 0.85rem; color: var(--text-muted); font-style: italic;">No active classes in timetable.</p>
          ` : `
            <div style="display: flex; flex-direction: column; gap: 0.5rem; max-height: 280px; overflow-y: auto;">
              ${activeClasses.map(cls => `
                <div style="padding: 0.5rem 0.75rem; border: 1px solid var(--border-color); border-radius: var(--radius-sm); font-size: 0.82rem; display: flex; justify-content: space-between; align-items: center;">
                  <div>
                    <span style="font-weight: 600; color: var(--text-primary);">${getWeekdayName(cls.weekday)}</span>:
                    ${escapeHtml(cls.subject?.subject_name || 'Class')}
                  </div>
                  <span class="badge-tag">${formatTimeString(cls.start_time)} – ${formatTimeString(cls.end_time)}</span>
                </div>
              `).join('')}
            </div>
          `}
        </div>

      </div>
    </div>
  `;
}
