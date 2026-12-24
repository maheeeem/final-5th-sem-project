import test from 'node:test';
import assert from 'node:assert/strict';
import { getWeeklyStudySummary } from '../js/logic/weeklySummary.js';

test('weekly summary counts only hours inside each window', () => {
  const now = new Date('2026-11-03T12:00:00Z');
  const result = getWeeklyStudySummary([
    { status: 'planned', start_at: '2026-11-03T11:00:00Z', end_at: '2026-11-03T14:00:00Z' },
    { status: 'planned', start_at: '2026-11-12T12:00:00Z', end_at: '2026-11-12T13:00:00Z' },
    { status: 'completed', start_at: '2026-10-20T12:00:00Z', end_at: '2026-10-20T13:00:00Z' },
    { status: 'completed', start_at: '2026-11-03T10:00:00Z', end_at: '2026-11-03T11:00:00Z' },
    { status: 'cancelled', start_at: '2026-11-03T13:00:00Z', end_at: '2026-11-03T15:00:00Z' }
  ], now);
  assert.equal(result.plannedSessions.length, 1);
  assert.equal(result.plannedStudyHours, 2);
  assert.equal(result.completedSessions.length, 1);
  assert.equal(result.completedStudyHours, 1);
});

test('weekly summary handles empty and invalid dates', () => {
  const result = getWeeklyStudySummary([{ status: 'planned', start_at: 'bad', end_at: 'bad' }]);
  assert.equal(result.plannedStudyHours, 0);
  assert.equal(result.completedStudyHours, 0);
});
