// Questions about Open Schedule. Add new entries here to expand the FAQ.
export const faqAnswers = [
  {
    keywords: ['what is open schedule', 'purpose', 'about', 'what does'],
    answer: 'Open Schedule helps students organize subjects, academic tasks and study time. The dashboard summarizes workload and priorities.'
  },
  {
    keywords: ['register', 'registration', 'sign up', 'create account'],
    answer: 'Open the registration page and enter your display name, email and a strong password. Confirm the password to create your account.'
  },
  {
    keywords: ['login', 'log in', 'sign in', 'password'],
    answer: 'Use your registered email and password on the Sign In page. Registration requires a password with uppercase, lowercase, a number and a special character.'
  },
  {
    keywords: ['subject', 'course'],
    answer: 'Open Subjects to add a course with its name and optional course code. You can edit or archive subjects from that page.'
  },
  {
    keywords: ['task', 'assignment', 'exam', 'quiz', 'project'],
    answer: 'Choose Add Task, select a subject and enter the title, type, deadline, effort and importance. You can manage the task later in Academic Tasks.'
  },
  {
    keywords: ['deadline', 'due date', 'overdue'],
    answer: 'Closest Deadlines on the dashboard lists unfinished tasks by due date. An overdue label appears when a deadline has passed.'
  },
  {
    keywords: ['priority', 'score', 'ranking'],
    answer: 'Priority scores combine urgency (50%), importance (30%) and relative effort (20%). Higher scores appear first in the priority list.'
  },
  {
    keywords: ['workload', 'capacity', 'shortfall', 'available hours'],
    answer: 'The dashboard compares unfinished work due within seven days, including overdue work, against your available study hours. Update availability in Profile.'
  },
  {
    keywords: ['timer', 'focus', 'break', 'pomodoro'],
    answer: 'The focus clock offers a 25-minute focus session and a 5-minute break. Use its start, pause and reset controls.'
  },
  {
    keywords: ['dark', 'light', 'theme'],
    answer: 'Use the theme toggle in the top bar to switch between light and dark mode.'
  },
  {
    keywords: ['profile', 'timezone', 'settings'],
    answer: 'Open Profile & Settings to update your display name, study availability and timezone.'
  },
  {
    keywords: ['timetable', 'class schedule'],
    answer: 'The Timetable module is available in the project source. Its availability in the current evaluation view depends on the app navigation settings.'
  }
];

export function answerQuestion(question) {
  const text = String(question).toLowerCase().trim();
  let best = null;
  let bestLength = 0;
  for (const item of faqAnswers) {
    for (const keyword of item.keywords) {
      if (text.includes(keyword) && keyword.length > bestLength) {
        best = item;
        bestLength = keyword.length;
      }
    }
  }
  return best?.answer || 'I could not match that question. Try asking about subjects, tasks, deadlines, priority, study hours, your profile or the focus timer.';
}
