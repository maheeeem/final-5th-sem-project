import test from 'node:test';
import assert from 'node:assert/strict';
import {
  intervalsOverlap,
  checkClassConflict,
  checkStudySessionConflict
} from '../js/logic/conflictChecker.js';

test('intervalsOverlap behaves strictly: adjacent times do NOT overlap', () => {
  // Overlapping
  assert.equal(intervalsOverlap('10:00:00', '11:30:00', '11:00:00', '12:00:00'), true);
  // Adjacent (10:00-11:00 and 11:00-12:00)
  assert.equal(intervalsOverlap('10:00:00', '11:00:00', '11:00:00', '12:00:00'), false);
  // Completely separate
  assert.equal(intervalsOverlap('09:00:00', '10:00:00', '14:00:00', '15:00:00'), false);
});

test('checkClassConflict detects overlapping class sessions on same weekday', () => {
  const existingClasses = [
    {
      id: 'cls-1',
      weekday: 1, // Monday
      start_time: '09:00:00',
      end_time: '10:30:00',
      is_active: true,
      subject_name: 'Database Systems'
    }
  ];

  // Overlap on Monday
  const conflictRes = checkClassConflict({
    weekday: 1,
    start_time: '10:00:00',
    end_time: '11:00:00',
    is_active: true
  }, existingClasses);
  assert.equal(conflictRes.hasConflict, true);
  assert.match(conflictRes.message, /Database Systems/);

  // Different weekday (Tuesday)
  const diffDayRes = checkClassConflict({
    weekday: 2,
    start_time: '10:00:00',
    end_time: '11:00:00',
    is_active: true
  }, existingClasses);
  assert.equal(diffDayRes.hasConflict, false);

  // Adjacent class on same weekday (10:30 - 12:00)
  const adjacentRes = checkClassConflict({
    weekday: 1,
    start_time: '10:30:00',
    end_time: '12:00:00',
    is_active: true
  }, existingClasses);
  assert.equal(adjacentRes.hasConflict, false);
});

test('checkStudySessionConflict detects overlap with recurring classes and active sessions', () => {
  // Let 2026-11-02 be a Monday (ISO weekday 1)
  const existingClasses = [
    {
      id: 'cls-1',
      weekday: 1,
      start_time: '14:00:00',
      end_time: '15:30:00',
      is_active: true,
      subject_name: 'Software Architecture'
    }
  ];

  const existingStudySessions = [
    {
      id: 'sess-1',
      title: 'Group Study',
      start_at: '2026-11-02T16:00:00',
      end_at: '2026-11-02T18:00:00',
      status: 'planned'
    },
    {
      id: 'sess-cancelled',
      title: 'Old Session',
      start_at: '2026-11-02T10:00:00',
      end_at: '2026-11-02T12:00:00',
      status: 'cancelled'
    }
  ];

  // Candidate overlaps class at 14:30 - 15:30
  const classConflict = checkStudySessionConflict({
    start_at: '2026-11-02T14:30:00',
    end_at: '2026-11-02T15:30:00',
    status: 'planned'
  }, existingClasses, existingStudySessions);
  assert.equal(classConflict.hasConflict, true);
  assert.equal(classConflict.conflictType, 'class');

  // Candidate overlaps study session at 17:00 - 19:00
  const sessConflict = checkStudySessionConflict({
    start_at: '2026-11-02T17:00:00',
    end_at: '2026-11-02T19:00:00',
    status: 'planned'
  }, existingClasses, existingStudySessions);
  assert.equal(sessConflict.hasConflict, true);
  assert.equal(sessConflict.conflictType, 'study_session');

  // Candidate coincides with cancelled session - cancelled session is ignored!
  const cancelledConflict = checkStudySessionConflict({
    start_at: '2026-11-02T10:30:00',
    end_at: '2026-11-02T11:30:00',
    status: 'planned'
  }, existingClasses, existingStudySessions);
  assert.equal(cancelledConflict.hasConflict, false);
});
