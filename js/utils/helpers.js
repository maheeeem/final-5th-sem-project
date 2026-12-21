/**
 * Open Schedule - General Helper Utilities
 */

/**
 * Escapes unsafe HTML characters to prevent XSS vulnerabilities.
 */
export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  const s = String(str);
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Formats decimal numbers to 1 or 2 decimal places if needed (e.g. 14 -> "14", 14.5 -> "14.5")
 */
export function formatHours(hours) {
  const n = Number(hours);
  if (isNaN(n)) return '0';
  return Number.isInteger(n) ? `${n}h` : `${n.toFixed(1)}h`;
}

/**
 * Generates RFC4122 v4 UUID
 */
export function generateUuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Debounce helper for search inputs
 */
export function debounce(fn, waitMs = 250) {
  let timeout;
  return function (...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn.apply(this, args), waitMs);
  };
}
