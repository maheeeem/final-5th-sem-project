/**
 * Open Schedule - Explainable Academic Task Priority Ranking
 * Pure calculation logic matching Master Build Specification Section 13.
 */

/**
 * Calculates urgency score (0-100) based on hours remaining until deadline.
 * - Overdue or due within 1 day (<= 24h): 100
 * - Due in 2–3 days (>24h and <= 72h): 80
 * - Due in 4–7 days (>72h and <= 168h): 60
 * - Due later than 7 days (> 168h): 30
 */
export function calculateUrgencyScore(dueAt, referenceTime = new Date()) {
  if (!dueAt) return 30;
  const due = new Date(dueAt).getTime();
  const now = new Date(referenceTime).getTime();
  const hoursLeft = (due - now) / (1000 * 60 * 60);

  if (hoursLeft <= 24) {
    return 100;
  } else if (hoursLeft <= 72) {
    return 80;
  } else if (hoursLeft <= 168) {
    return 60;
  } else {
    return 30;
  }
}

/**
 * Maps importance level (1-5) to a score between 20 and 100.
 */
export function calculateImportanceScore(importance) {
  const imp = parseInt(importance, 10);
  switch (imp) {
    case 5: return 100;
    case 4: return 80;
    case 3: return 60;
    case 2: return 40;
    case 1:
    default:
      return 20;
  }
}

/**
 * Assigns a human-readable priority tier label and CSS color style.
 * - Critical: 80–100
 * - High: 60–79.99
 * - Medium: 40–59.99
 * - Low: below 40
 */
export function getPriorityLabel(score) {
  if (score >= 80) {
    return { label: 'Critical', class: 'priority-critical', color: '#B3261E' };
  } else if (score >= 60) {
    return { label: 'High', class: 'priority-high', color: '#D97706' };
  } else if (score >= 40) {
    return { label: 'Medium', class: 'priority-medium', color: '#386B61' };
  } else {
    return { label: 'Low', class: 'priority-low', color: '#687783' };
  }
}

/**
 * Builds a transparent human-readable explanation of why this task received its score.
 */
export function getPriorityExplanation({ urgencyScore, importanceScore, effortScore, hoursLeft, isOverdue }) {
  const parts = [];
  if (isOverdue) {
    parts.push('Task is overdue (urgency: 100)');
  } else if (urgencyScore === 100) {
    parts.push('Due within 24 hours (urgency: 100)');
  } else if (urgencyScore === 80) {
    parts.push('Due within 2–3 days (urgency: 80)');
  } else if (urgencyScore === 60) {
    parts.push('Due in 4–7 days (urgency: 60)');
  } else {
    parts.push('Due later than a week (urgency: 30)');
  }

  parts.push(`importance: ${importanceScore}/100`);
  parts.push(`relative effort: ${Math.round(effortScore)}/100`);

  return parts.join(' • ');
}

/**
 * Ranks all unfinished tasks using the formula:
 * priorityScore = (0.50 × urgencyScore) + (0.30 × importanceScore) + (0.20 × effortScore)
 *
 * @param {Array} tasks - All tasks from database.
 * @param {Date|string} referenceTime - Current point in time.
 * @returns {Array} Ranked list of unfinished tasks with score details and explanation.
 */
export function rankTasks(tasks = [], referenceTime = new Date()) {
  const now = new Date(referenceTime).getTime();

  // Exclude completed tasks
  const unfinishedTasks = tasks.filter(t => t.status !== 'completed');

  if (unfinishedTasks.length === 0) {
    return [];
  }

  // Find maximum remaining effort for normalization
  let maxEffort = 0;
  for (const t of unfinishedTasks) {
    const effort = Math.max(0, Number(t.estimated_remaining_hours) || 0);
    if (effort > maxEffort) {
      maxEffort = effort;
    }
  }

  const scoredTasks = unfinishedTasks.map(task => {
    const urgencyScore = calculateUrgencyScore(task.due_at, referenceTime);
    const importanceScore = calculateImportanceScore(task.importance);

    const taskEffort = Math.max(0, Number(task.estimated_remaining_hours) || 0);
    // Handle division by zero safely
    const effortScore = maxEffort > 0 ? (taskEffort / maxEffort) * 100 : 0;

    // Calculate composite weighted score
    const rawScore = (0.50 * urgencyScore) + (0.30 * importanceScore) + (0.20 * effortScore);
    const score = Math.round(rawScore * 100) / 100;

    const dueTime = task.due_at ? new Date(task.due_at).getTime() : Infinity;
    const hoursLeft = task.due_at ? (dueTime - now) / (1000 * 60 * 60) : Infinity;
    const isOverdue = dueTime < now;

    const { label, color, class: tierClass } = getPriorityLabel(score);
    const explanation = getPriorityExplanation({
      urgencyScore,
      importanceScore,
      effortScore,
      hoursLeft,
      isOverdue
    });

    return {
      ...task,
      priorityScore: score,
      urgencyScore,
      importanceScore,
      effortScore: Math.round(effortScore * 100) / 100,
      priorityLabel: label,
      priorityColor: color,
      priorityClass: tierClass,
      priorityExplanation: explanation,
      dueTime
    };
  });

  // Sort by priorityScore DESC, tie-breaker: earlier dueTime, tie-breaker: title
  scoredTasks.sort((a, b) => {
    if (b.priorityScore !== a.priorityScore) {
      return b.priorityScore - a.priorityScore;
    }
    if (a.dueTime !== b.dueTime) {
      return a.dueTime - b.dueTime;
    }
    return (a.title || '').localeCompare(b.title || '');
  });

  return scoredTasks;
}
