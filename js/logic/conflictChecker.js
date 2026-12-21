/**
 * Open Schedule - Timetable & Study Session Conflict Detection
 * Pure calculation logic matching Master Build Specification Section 14 and 16.
 */

import { getIsoWeekday, formatTimeString, formatDateTime } from '../utils/dateTime.js';

/**
 * Checks if two time intervals overlap.
 * Condition: candidateStart < existingEnd && candidateEnd > existingStart
 * Note: Adjacent times (e.g. 10:00-11:00 and 11:00-12:00) do NOT overlap.
 */
export function intervalsOverlap(startA, endA, startB, endB) {
  return startA < endB && endA > startB;
}

/**
 * Checks for conflicts when adding or editing a recurring class session.
 * Compares candidate class session against existing class sessions.
 *
 * @param {Object} candidate - { id, subject_id, weekday, start_time, end_time, is_active }
 * @param {Array} existingClasses - Array of existing class_sessions
 * @returns {Object} { hasConflict, conflictingClass, message }
 */
export function checkClassConflict(candidate, existingClasses = []) {
  if (!candidate || candidate.is_active === false) {
    return { hasConflict: false, conflictingClass: null, message: '' };
  }

  const candidateWeekday = Number(candidate.weekday);
  const candidateStart = candidate.start_time;
  const candidateEnd = candidate.end_time;

  for (const existing of existingClasses) {
    // Ignore self when editing
    if (candidate.id && existing.id === candidate.id) {
      continue;
    }

    // Inactive classes are ignored
    if (existing.is_active === false) {
      continue;
    }

    // Must be on same weekday
    if (Number(existing.weekday) !== candidateWeekday) {
      continue;
    }

    // Interval overlap on time strings "HH:MM:SS" or "HH:MM"
    if (intervalsOverlap(candidateStart, candidateEnd, existing.start_time, existing.end_time)) {
      const subjectName = existing.subject?.subject_name || existing.subject_name || 'Class';
      const msg = `Conflict with active recurring class: "${subjectName}" (${formatTimeString(existing.start_time)} – ${formatTimeString(existing.end_time)}).`;
      return {
        hasConflict: true,
        conflictingClass: existing,
        message: msg
      };
    }
  }

  return { hasConflict: false, conflictingClass: null, message: '' };
}

/**
 * Checks for conflicts when adding or editing a planned study session.
 * Compares proposed study session against:
 * 1. Active recurring classes on the same weekday.
 * 2. Other active planned study sessions on the same date/time.
 *
 * @param {Object} candidate - { id, title, start_at, end_at, status }
 * @param {Array} existingClasses - Active recurring class_sessions
 * @param {Array} existingStudySessions - Existing study_sessions
 * @param {string} studentTimezone - Student IANA timezone (optional)
 * @returns {Object} { hasConflict, conflictType, conflictingSession, message }
 */
export function checkStudySessionConflict(
  candidate,
  existingClasses = [],
  existingStudySessions = [],
  studentTimezone = undefined
) {
  // Cancelled sessions do not block
  if (!candidate || candidate.status === 'cancelled') {
    return { hasConflict: false, conflictType: null, conflictingSession: null, message: '' };
  }

  const candStart = new Date(candidate.start_at).getTime();
  const candEnd = new Date(candidate.end_at).getTime();

  if (isNaN(candStart) || isNaN(candEnd) || candEnd <= candStart) {
    return { hasConflict: false, conflictType: null, conflictingSession: null, message: '' };
  }

  const candidateStartDate = new Date(candidate.start_at);
  const candIsoWeekday = getIsoWeekday(candidateStartDate);

  // Extract start and end times in HH:MM:SS format for class comparison
  const candStartHours = String(candidateStartDate.getHours()).padStart(2, '0');
  const candStartMins = String(candidateStartDate.getMinutes()).padStart(2, '0');
  const candStartTimeStr = `${candStartHours}:${candStartMins}:00`;

  const candidateEndDate = new Date(candidate.end_at);
  const candEndHours = String(candidateEndDate.getHours()).padStart(2, '0');
  const candEndMins = String(candidateEndDate.getMinutes()).padStart(2, '0');
  const candEndTimeStr = `${candEndHours}:${candEndMins}:00`;

  // 1. Check against active recurring classes on this weekday
  // Note: Only check class time if study session is on the same day
  const isSameDay = candidateStartDate.toDateString() === candidateEndDate.toDateString();

  if (isSameDay) {
    for (const cls of existingClasses) {
      if (cls.is_active === false) continue;
      if (Number(cls.weekday) !== candIsoWeekday) continue;

      // Check time overlap on that weekday
      if (intervalsOverlap(candStartTimeStr, candEndTimeStr, cls.start_time, cls.end_time)) {
        const subjectName = cls.subject?.subject_name || cls.subject_name || 'Class';
        const msg = `Scheduling conflict: Proposed study session overlaps with recurring class "${subjectName}" on ${candidateStartDate.toLocaleDateString('en-US', { weekday: 'long' })} (${formatTimeString(cls.start_time)} – ${formatTimeString(cls.end_time)}).`;
        return {
          hasConflict: true,
          conflictType: 'class',
          conflictingSession: cls,
          message: msg
        };
      }
    }
  }

  // 2. Check against other active planned study sessions
  for (const session of existingStudySessions) {
    // Ignore self when editing
    if (candidate.id && session.id === candidate.id) {
      continue;
    }

    // Cancelled sessions are ignored
    if (session.status === 'cancelled') {
      continue;
    }

    const sessStart = new Date(session.start_at).getTime();
    const sessEnd = new Date(session.end_at).getTime();
    if (isNaN(sessStart) || isNaN(sessEnd)) continue;

    // Check interval overlap
    if (intervalsOverlap(candStart, candEnd, sessStart, sessEnd)) {
      const sessTitle = session.title || session.task?.title || 'Study Session';
      const msg = `Scheduling conflict: Proposed session overlaps with another active study session: "${sessTitle}" (${formatDateTime(session.start_at)} – ${formatDateTime(session.end_at)}).`;
      return {
        hasConflict: true,
        conflictType: 'study_session',
        conflictingSession: session,
        message: msg
      };
    }
  }

  return { hasConflict: false, conflictType: null, conflictingSession: null, message: '' };
}
