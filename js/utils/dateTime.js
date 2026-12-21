/**
 * Open Schedule - Date & Time Utilities
 * Handles rolling 7-day windows, ISO weekday conversions (1=Monday ... 7=Sunday),
 * formatted timestamps, and time string comparisons.
 */

export const WEEKDAYS = [
  { id: 1, name: 'Monday', short: 'Mon' },
  { id: 2, name: 'Tuesday', short: 'Tue' },
  { id: 3, name: 'Wednesday', short: 'Wed' },
  { id: 4, name: 'Thursday', short: 'Thu' },
  { id: 5, name: 'Friday', short: 'Fri' },
  { id: 6, name: 'Saturday', short: 'Sat' },
  { id: 7, name: 'Sunday', short: 'Sun' }
];

/**
 * Returns ISO weekday number for a given Date: 1 (Mon) - 7 (Sun)
 * Note: JS getDay() returns 0 for Sunday, 1 for Monday ... 6 for Saturday.
 */
export function getIsoWeekday(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const day = d.getDay();
  return day === 0 ? 7 : day;
}

export function getWeekdayName(isoWeekday) {
  const found = WEEKDAYS.find(w => w.id === Number(isoWeekday));
  return found ? found.name : 'Unknown';
}

export function getWeekdayShort(isoWeekday) {
  const found = WEEKDAYS.find(w => w.id === Number(isoWeekday));
  return found ? found.short : '???';
}

/**
 * Formats a Date or ISO string into readable format (e.g., "Nov 4, 2026, 2:30 PM")
 */
export function formatDateTime(isoString, timezone = undefined) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return '—';

  const options = {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  };
  if (timezone) {
    try {
      options.timeZone = timezone;
    } catch {
      // Fallback to browser timezone if invalid
    }
  }
  return new Intl.DateTimeFormat('en-US', options).format(d);
}

/**
 * Formats time string (e.g., "09:30:00" or "14:00") into "9:30 AM" or "2:00 PM"
 */
export function formatTimeString(timeStr) {
  if (!timeStr) return '—';
  const parts = timeStr.split(':');
  if (parts.length < 2) return timeStr;
  const hours = parseInt(parts[0], 10);
  const minutes = parseInt(parts[1], 10);
  if (isNaN(hours) || isNaN(minutes)) return timeStr;

  const ampm = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 || 12;
  const displayMinutes = minutes < 10 ? `0${minutes}` : minutes;
  return `${displayHours}:${displayMinutes} ${ampm}`;
}

/**
 * Formats a Date or ISO string into YYYY-MM-DD
 */
export function formatDateYmd(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns datetime-local input string (YYYY-MM-DDTHH:mm)
 */
export function toDateTimeLocalString(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

/**
 * Calculates remaining hours from `now` until `targetDate`
 */
export function getHoursUntil(targetDate, now = new Date()) {
  const target = new Date(targetDate).getTime();
  const current = new Date(now).getTime();
  const diffMs = target - current;
  return diffMs / (1000 * 60 * 60);
}

/**
 * Checks whether a given timestamp is overdue relative to `now`
 */
export function isOverdue(targetDate, now = new Date()) {
  return new Date(targetDate).getTime() < new Date(now).getTime();
}

/**
 * Returns an array of 7 consecutive dates starting from `startDate`
 */
export function getSevenDayWindow(startDate = new Date()) {
  const days = [];
  const start = new Date(startDate);
  start.setHours(0, 0, 0, 0);

  for (let i = 0; i < 7; i++) {
    const current = new Date(start);
    current.setDate(start.getDate() + i);
    days.push({
      date: current,
      ymd: formatDateYmd(current),
      isoWeekday: getIsoWeekday(current),
      weekdayName: getWeekdayName(getIsoWeekday(current)),
      weekdayShort: getWeekdayShort(getIsoWeekday(current)),
      label: i === 0 ? 'Today' : (i === 1 ? 'Tomorrow' : getWeekdayShort(getIsoWeekday(current)))
    });
  }
  return days;
}
