import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateUrgencyScore,
  calculateImportanceScore,
  getPriorityLabel,
  rankTasks
} from '../js/logic/priorityCalculator.js';

test('urgency scoring follows required rules', () => {
  const now = new Date('2026-11-01T12:00:00Z');
  // Overdue
  assert.equal(calculateUrgencyScore('2026-10-31T12:00:00Z', now), 100);
  // Within 24h
  assert.equal(calculateUrgencyScore('2026-11-02T10:00:00Z', now), 100);
  // 2-3 days (48h)
  assert.equal(calculateUrgencyScore('2026-11-03T12:00:00Z', now), 80);
  // 4-7 days (120h)
  assert.equal(calculateUrgencyScore('2026-11-06T12:00:00Z', now), 60);
  // Later than 7 days (10 days)
  assert.equal(calculateUrgencyScore('2026-11-11T12:00:00Z', now), 30);
});

test('importance score maps 1-5 correctly to 20-100', () => {
  assert.equal(calculateImportanceScore(1), 20);
  assert.equal(calculateImportanceScore(2), 40);
  assert.equal(calculateImportanceScore(3), 60);
  assert.equal(calculateImportanceScore(4), 80);
  assert.equal(calculateImportanceScore(5), 100);
});

test('priority ranking formula and sorting', () => {
  const now = new Date('2026-11-01T12:00:00Z');
  const tasks = [
    {
      id: 'task-low',
      title: 'Optional Reading',
      due_at: '2026-11-20T12:00:00Z', // > 7 days -> urgency 30
      importance: 1, // -> 20
      estimated_remaining_hours: 2,
      status: 'pending'
    },
    {
      id: 'task-crit',
      title: 'Urgent Final Project',
      due_at: '2026-11-02T10:00:00Z', // <= 24h -> urgency 100
      importance: 5, // -> 100
      estimated_remaining_hours: 20, // max effort -> 100
      status: 'in_progress'
    },
    {
      id: 'task-completed',
      title: 'Done Lab',
      due_at: '2026-11-02T10:00:00Z',
      importance: 5,
      estimated_remaining_hours: 10,
      status: 'completed'
    }
  ];

  const ranked = rankTasks(tasks, now);
  // Completed tasks excluded
  assert.equal(ranked.length, 2);

  // Highest score should be task-crit:
  // 0.50*100 + 0.30*100 + 0.20*100 = 100
  assert.equal(ranked[0].id, 'task-crit');
  assert.equal(ranked[0].priorityScore, 100);
  assert.equal(ranked[0].priorityLabel, 'Critical');

  // task-low: urgency 30, importance 20, effort 2/20 = 10%
  // 0.50*30 (15) + 0.30*20 (6) + 0.20*10 (2) = 23
  assert.equal(ranked[1].id, 'task-low');
  assert.equal(ranked[1].priorityScore, 23);
  assert.equal(ranked[1].priorityLabel, 'Low');
});

test('handles zero remaining effort safely', () => {
  const now = new Date('2026-11-01T12:00:00Z');
  const tasks = [
    {
      id: 'task-zero',
      title: 'Zero Effort Task',
      due_at: '2026-11-02T10:00:00Z',
      importance: 3,
      estimated_remaining_hours: 0,
      status: 'pending'
    }
  ];

  const ranked = rankTasks(tasks, now);
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].effortScore, 0);
});
