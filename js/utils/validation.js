/**
 * Open Schedule - Global Validation Rules & Helpers
 * Provides comprehensive client-side validation for all academic entities.
 */

// Common email typo domains to gently warn the user
const COMMON_DOMAIN_TYPOS = {
  'gmai.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gmial.com': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'hotmial.com': 'hotmail.com',
  'hotmaill.com': 'hotmail.com',
  'outlok.com': 'outlook.com'
};

/**
 * Validates email address format and checks for domain typos
 */
export function validateEmail(email) {
  const trimmed = (email || '').trim();
  if (!trimmed) {
    return { isValid: false, error: 'Email address is required.' };
  }
  // Standard RFC 5322 simplified pattern
  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;
  if (!emailRegex.test(trimmed)) {
    return { isValid: false, error: 'Please enter a valid email address.' };
  }

  // Check typo warning (does not block, but provides helpful warning)
  const domain = trimmed.split('@')[1]?.toLowerCase();
  let warning = null;
  if (domain && COMMON_DOMAIN_TYPOS[domain]) {
    warning = `Did you mean @${COMMON_DOMAIN_TYPOS[domain]}?`;
  }

  return { isValid: true, email: trimmed, warning };
}

/**
 * Evaluates password strength against university security requirements:
 * - At least 8 characters
 * - At least one uppercase letter
 * - At least one lowercase letter
 * - At least one number
 * - At least one special character
 */
export function checkPasswordStrength(password) {
  const pwd = password || '';
  const checks = {
    length: pwd.length >= 8,
    uppercase: /[A-Z]/.test(pwd),
    lowercase: /[a-z]/.test(pwd),
    number: /[0-9]/.test(pwd),
    special: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(pwd)
  };

  const isSatisfied = checks.length && checks.uppercase && checks.lowercase && checks.number && checks.special;
  return { ...checks, isSatisfied };
}

/**
 * Validates registration inputs
 */
export function validateRegistration({ displayName, email, password, confirmPassword }) {
  const errors = {};

  const name = (displayName || '').trim();
  if (!name) {
    errors.displayName = 'Display name is required.';
  } else if (name.length < 2) {
    errors.displayName = 'Display name must be at least 2 characters.';
  }

  const emailResult = validateEmail(email);
  if (!emailResult.isValid) {
    errors.email = emailResult.error;
  }

  const pwdStrength = checkPasswordStrength(password);
  if (!pwdStrength.isSatisfied) {
    errors.password = 'Password must meet all 5 security requirements.';
  }

  if (password !== confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    emailWarning: emailResult.warning
  };
}

/**
 * Validates Subject creation and updates
 */
export function validateSubject({ subjectName, courseCode, existingSubjects = [], currentSubjectId = null }) {
  const errors = {};
  const name = (subjectName || '').trim();
  if (!name) {
    errors.subject_name = 'Subject name is required.';
  }

  const code = (courseCode || '').trim();
  if (code) {
    // Check duplicate course codes ignoring case and surrounding spaces
    const duplicate = existingSubjects.find(sub =>
      sub.id !== currentSubjectId &&
      sub.course_code &&
      sub.course_code.trim().toLowerCase() === code.toLowerCase()
    );
    if (duplicate) {
      errors.course_code = `Course code "${code}" is already in use by subject "${duplicate.subject_name}".`;
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      subject_name: name,
      course_code: code || null
    }
  };
}

/**
 * Validates Academic Task inputs
 */
export function validateAcademicTask({ title, subjectId, taskType, dueAt, estimatedHours, importance, status }) {
  const errors = {};

  const cleanTitle = (title || '').trim();
  if (!cleanTitle) {
    errors.title = 'Task title is required.';
  }

  if (!subjectId) {
    errors.subject_id = 'Please select a subject.';
  }

  const validTypes = ['assignment', 'quiz', 'project', 'exam'];
  if (!validTypes.includes(taskType)) {
    errors.task_type = 'Task type must be assignment, quiz, project, or exam.';
  }

  if (!dueAt) {
    errors.due_at = 'Due date and time is required.';
  } else {
    const d = new Date(dueAt);
    if (isNaN(d.getTime())) {
      errors.due_at = 'Please provide a valid deadline date.';
    }
  }

  const hours = Number(estimatedHours);
  if (isNaN(hours) || !isFinite(hours) || hours < 0) {
    errors.estimated_remaining_hours = 'Estimated remaining effort must be a non-negative number.';
  }

  const imp = parseInt(importance, 10);
  if (isNaN(imp) || imp < 1 || imp > 5) {
    errors.importance = 'Importance must be an integer between 1 and 5.';
  }

  const validStatuses = ['pending', 'in_progress', 'completed'];
  if (!validStatuses.includes(status)) {
    errors.status = 'Status must be pending, in_progress, or completed.';
  }

  let warning = null;
  if (dueAt && new Date(dueAt).getTime() < Date.now()) {
    warning = 'Notice: This deadline is in the past. Overdue tasks are included in workload calculations until marked completed.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    warning,
    sanitized: {
      title: cleanTitle,
      subject_id: subjectId,
      task_type: taskType,
      due_at: dueAt,
      estimated_remaining_hours: hours,
      importance: imp,
      status
    }
  };
}

/**
 * Validates Class Session for Timetable
 */
export function validateClassSession({ subjectId, weekday, startTime, endTime }) {
  const errors = {};

  if (!subjectId) {
    errors.subject_id = 'Please select a subject.';
  }

  const day = parseInt(weekday, 10);
  if (isNaN(day) || day < 1 || day > 7) {
    errors.weekday = 'Weekday must be between 1 (Monday) and 7 (Sunday).';
  }

  if (!startTime) {
    errors.start_time = 'Start time is required.';
  }

  if (!endTime) {
    errors.end_time = 'End time is required.';
  }

  if (startTime && endTime && startTime >= endTime) {
    errors.end_time = 'Class end time must be later than start time.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      subject_id: subjectId,
      weekday: day,
      start_time: startTime,
      end_time: endTime
    }
  };
}

/**
 * Validates Study Session inputs
 */
export function validateStudySession({ taskId, title, startAt, endAt, status }) {
  const errors = {};

  const cleanTitle = (title || '').trim();
  if (!taskId && !cleanTitle) {
    errors.title = 'Independent study sessions require a descriptive title (e.g., General Revision).';
  }

  if (!startAt) {
    errors.start_at = 'Start date and time is required.';
  }
  if (!endAt) {
    errors.end_at = 'End date and time is required.';
  }

  if (startAt && endAt) {
    const start = new Date(startAt).getTime();
    const end = new Date(endAt).getTime();
    if (isNaN(start) || isNaN(end)) {
      errors.start_at = 'Invalid date/time format.';
    } else if (end <= start) {
      errors.end_at = 'Session end time must be after the start time.';
    }
  }

  const validStatuses = ['planned', 'completed', 'cancelled'];
  if (!validStatuses.includes(status)) {
    errors.status = 'Status must be planned, completed, or cancelled.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      task_id: taskId || null,
      title: cleanTitle || null,
      start_at: startAt,
      end_at: endAt,
      status
    }
  };
}

/**
 * Validates Student Profile updates
 */
export function validateProfile({ displayName, availableStudyHours, timezone }) {
  const errors = {};

  const name = (displayName || '').trim();
  if (!name) {
    errors.display_name = 'Display name is required.';
  }

  const hours = Number(availableStudyHours);
  if (isNaN(hours) || hours < 0 || hours > 168) {
    errors.available_study_hours = 'Available study hours must be a number between 0 and 168.';
  }

  const tz = (timezone || '').trim();
  if (!tz) {
    errors.timezone = 'Timezone is required.';
  } else {
    try {
      Intl.DateTimeFormat(undefined, { timeZone: tz });
    } catch {
      errors.timezone = 'Invalid IANA timezone identifier (e.g. Asia/Karachi, UTC, America/New_York).';
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      display_name: name,
      available_study_hours: hours,
      timezone: tz
    }
  };
}
