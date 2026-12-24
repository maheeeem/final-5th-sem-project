// Keep the review's study totals inside the displayed time windows.
export function getWeeklyStudySummary(sessions, referenceTime = new Date()) {
  const now = new Date(referenceTime).getTime();
  const week = 7 * 24 * 60 * 60 * 1000;
  const plannedSessions = sessions.filter(session =>
    session.status === 'planned' &&
    new Date(session.end_at).getTime() > now &&
    new Date(session.start_at).getTime() < now + week
  );
  const completedSessions = sessions.filter(session =>
    session.status === 'completed' &&
    new Date(session.end_at).getTime() >= now - week &&
    new Date(session.end_at).getTime() <= now
  );
  function totalHours(items, start, end) {
    return items.reduce((total, session) => {
      const from = Math.max(start, new Date(session.start_at).getTime());
      const to = Math.min(end, new Date(session.end_at).getTime());
      return total + (Number.isFinite(from) && Number.isFinite(to) ? Math.max(0, to - from) / 3600000 : 0);
    }, 0);
  }
  return {
    plannedSessions,
    completedSessions,
    plannedStudyHours: totalHours(plannedSessions, now, now + week),
    completedStudyHours: totalHours(completedSessions, now - week, now)
  };
}
