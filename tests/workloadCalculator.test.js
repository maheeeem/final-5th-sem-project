import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateSevenDayWorkload } from '../js/logic/workloadCalculator.js';

test('workload calculation: Example 1 - workload 43, availability 29 -> shortfall 14, capacity 0', () => {
  const now = new Date('2026-11-01T12:00:00Z');
  const tasks = [
    {
      id: '1',
      title: 'CS301 Project',
      due_at: '2026-11-03T12:00:00Z',
      estimated_remaining_hours: 25,
      status: 'pending'
    },
    {
      id: '2',
      title: 'Math Quiz',
      due_at: '2026-11-05T12:00:00Z',
      estimated_remaining_hours: 18,
      status: 'in_progress'
    }
  ];

  const result = calculateSevenDayWorkload(tasks, 29, now);
  assert.equal(result.totalWorkload, 43);
  assert.equal(result.availableStudyHours, 29);
  assert.equal(result.shortfall, 14);
  assert.equal(result.remainingCapacity, 0);
  assert.equal(result.overdueTaskCount, 0);
  assert.equal(result.upcomingTaskCount, 2);
  assert.equal(result.includedTasks.length, 2);
});

test('workload calculation: Example 2 - workload 16, availability 20 -> shortfall 0, capacity 4', () => {
  const now = new Date('2026-11-01T12:00:00Z');
  const tasks = [
    {
      id: '1',
      title: 'Physics Lab',
      due_at: '2026-11-04T12:00:00Z',
      estimated_remaining_hours: 16,
      status: 'pending'
    }
  ];

  const result = calculateSevenDayWorkload(tasks, 20, now);
  assert.equal(result.totalWorkload, 16);
  assert.equal(result.availableStudyHours, 20);
  assert.equal(result.shortfall, 0);
  assert.equal(result.remainingCapacity, 4);
});

test('workload calculation excludes completed tasks and tasks due beyond 7 days', () => {
  const now = new Date('2026-11-01T12:00:00Z');
  const tasks = [
    {
      id: '1',
      title: 'Completed Assignment',
      due_at: '2026-11-02T12:00:00Z',
      estimated_remaining_hours: 10,
      status: 'completed'
    },
    {
      id: '2',
      title: 'Far Future Exam (14 days away)',
      due_at: '2026-11-15T12:00:00Z',
      estimated_remaining_hours: 20,
      status: 'pending'
    },
    {
      id: '3',
      title: 'Overdue Project',
      due_at: '2026-10-30T12:00:00Z',
      estimated_remaining_hours: 8,
      status: 'in_progress'
    }
  ];

  const result = calculateSevenDayWorkload(tasks, 15, now);
  // Only task 3 should be included because task 1 is completed and task 2 is beyond 7 days
  assert.equal(result.totalWorkload, 8);
  assert.equal(result.overdueTaskCount, 1);
  assert.equal(result.upcomingTaskCount, 0);
  assert.equal(result.includedTasks.length, 1);
  assert.equal(result.shortfall, 0);
  assert.equal(result.remainingCapacity, 7);
});
