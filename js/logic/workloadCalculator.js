/**
 * Open Schedule - Seven-Day Academic Workload Calculator
 * Pure calculation logic matching Master Build Specification Section 12.
 */

/**
 * Calculates academic workload for a rolling 7-day window and compares
 * against available study hours.
 *
 * @param {Array} tasks - Array of academic tasks from database.
 * @param {number} availableStudyHours - Total available hours for next 7 days (0-168).
 * @param {Date|string} referenceTime - The current point in time (defaults to now).
 * @returns {Object} Workload calculation results.
 */
export function calculateSevenDayWorkload(tasks = [], availableStudyHours = 0, referenceTime = new Date()) {
  const now = new Date(referenceTime).getTime();
  const sevenDaysFromNow = now + 7 * 24 * 60 * 60 * 1000;
  const availHours = Math.max(0, Number(availableStudyHours) || 0);

  let totalWorkload = 0;
  let overdueTaskCount = 0;
  let upcomingTaskCount = 0;
  const includedTasks = [];

  for (const task of tasks) {
    // Exclude completed tasks
    if (task.status === 'completed') {
      continue;
    }

    if (!task.due_at) {
      continue;
    }

    const dueTime = new Date(task.due_at).getTime();
    if (isNaN(dueTime)) {
      continue;
    }

    // Include if overdue OR due within the next 7 days
    if (dueTime <= sevenDaysFromNow) {
      const remainingHours = Math.max(0, Number(task.estimated_remaining_hours) || 0);
      totalWorkload += remainingHours;

      if (dueTime < now) {
        overdueTaskCount++;
      } else {
        upcomingTaskCount++;
      }

      includedTasks.push({
        ...task,
        isOverdue: dueTime < now,
        dueTime
      });
    }
    // Tasks due beyond the 7-day window are excluded
  }

  // Round workload to 2 decimal places to avoid floating point precision artifacts
  totalWorkload = Math.round(totalWorkload * 100) / 100;

  const shortfall = Math.round(Math.max(0, totalWorkload - availHours) * 100) / 100;
  const remainingCapacity = Math.round(Math.max(0, availHours - totalWorkload) * 100) / 100;

  return {
    totalWorkload,
    availableStudyHours: availHours,
    shortfall,
    remainingCapacity,
    overdueTaskCount,
    upcomingTaskCount,
    includedTasks
  };
}
