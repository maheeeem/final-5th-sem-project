/**
 * Dashboard analytics worker.
 * A Web Worker runs on a separate browser thread, so dashboard calculations
 * do not block clicks, animation, or scrolling on the main UI thread.
 */
import { calculateSevenDayWorkload } from '../logic/workloadCalculator.js';
import { rankTasks } from '../logic/priorityCalculator.js';

self.addEventListener('message', ({ data }) => {
  const { job, tasks, availableHours, referenceTime } = data;

  try {
    const result = job === 'workload'
      ? calculateSevenDayWorkload(tasks, availableHours, referenceTime)
      : rankTasks(tasks, referenceTime);
    self.postMessage({ job, result });
  } catch (error) {
    self.postMessage({ job, error: error.message || 'Analytics calculation failed.' });
  }
});
