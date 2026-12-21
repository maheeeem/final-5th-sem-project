# Open Schedule — Academic Workload & Study-Scheduling System
**University Semester Project — Master Implementation & Evaluation Documentation**

---

## 1. Project Overview & Purpose

**Open Schedule** is a decision-support web application engineered specifically for university students managing rigorous course loads across multiple subjects, labs, assignments, quizzes, projects, and examinations.

Unlike naive calendar apps that treat all events equally or intrusive tools that make automated scheduling assumptions, Open Schedule calculates a rolling **7-day academic workload**, compares it directly against the student's **weekly available study hours**, highlights **workload shortfalls** or **remaining capacity buffers**, and computes an **explainable priority score** for every unfinished task.

The student remains in complete control of their schedule while receiving transparent mathematical guidance.

---

## 2. Technology Stack

As strictly required by the project specifications, **no frontend frameworks (No React, Next.js, Angular, Vue, TypeScript runtime, or Tailwind CSS)** were used:

- **Structure**: Semantic HTML5 with accessibility attributes (`role`, `aria-label`, native modal dialogs).
- **Styling**: Modular CSS3 with custom properties and strict design tokens (`#F2F4F5` light main, `#10171E` dark main, `#386B61` primary accent, `#4F8F82` dark accent, Inter typography).
- **Themes**: Full **Light & Dark Mode** with instant toggle, system theme synchronization, and persistent preference.
- **Functionality**: Modern Vanilla JavaScript (ES2022) organised into clean ES Modules.
- **Concurrency**: Native browser Web Workers calculate dashboard workload and priority rankings at the same time, keeping the interface responsive.
- **Backend & Database**: Official Supabase JavaScript Client (v2), Supabase Authentication, and Supabase PostgreSQL. Supports providing custom Project URL and publishable API key in settings or env.
- **Build / Dev Engine**: Vite as a high-performance static/ES-module web server on Port 3000.

---

## 3. Modular Architecture

```
open-schedule/
│
├── index.html                  # HTML5 entry point & modular CSS/JS imports
│
├── css/
│   ├── base.css                # Color variables, typography, reset, focus outlines
│   ├── layout.css              # Persistent sidebar, top bar, responsive viewports
│   ├── components.css          # Buttons, cards, badges, tables, alerts, progress bars
│   ├── forms.css               # Form controls, validation states, live password checklist
│   └── pages.css               # Dashboard widgets, 7-day chart, timetable grid, review layout
│
├── js/
│   ├── main.js                 # App controller, SPA routing, global shell, diagnostics
│   ├── workers/
│   │   └── analyticsWorker.js  # Background workload and priority calculations
│   │
│   ├── config/
│   │   └── supabaseClient.js   # Single reusable Supabase client instance (v2)
│   │
│   ├── services/
│   │   ├── authService.js      # Supabase Auth: signUp, signInWithPassword, signOut, user session
│   │   ├── profileService.js   # public.profiles CRUD and study availability
│   │   ├── subjectService.js   # public.subjects CRUD, duplicate check, RESTRICT enforcement
│   │   ├── taskService.js      # public.academic_tasks CRUD, CASCADE delete, completion flow
│   │   ├── timetableService.js # public.class_sessions recurring weekly timetable
│   │   ├── studySessionService.js # public.study_sessions planned & independent blocks
│   │   └── mockStorage.js      # Robust local evaluation store for demo/offline verification
│   │
│   ├── logic/
│   │   ├── workloadCalculator.js # Pure rolling 7-day workload & shortfall calculator
│   │   ├── priorityCalculator.js # Explainable 50/30/20 task priority ranking formula
│   │   └── conflictChecker.js    # Interval-overlap timetable & session conflict checker
│   │
│   └── utils/
│       ├── validation.js       # Client-side input validation, password checklist, email typos
│       ├── dateTime.js         # ISO weekdays (1=Mon ... 7=Sun), time math, 7-day window
│       ├── helpers.js          # XSS HTML escaping, UUID generation, formatting
│       └── diagnostics.js      # Automated in-browser university test suite (44 verification checks)
│
├── tests/
│   ├── workloadCalculator.test.js # Node:test unit tests for workload formulas
│   ├── priorityCalculator.test.js # Node:test unit tests for priority ranking
│   └── conflictChecker.test.js    # Node:test unit tests for interval overlaps
│
└── README.md                   # Complete academic documentation
```

---

## 4. Database Schema & Relational Integrity

The application connects to the student's existing Supabase PostgreSQL project:
- **Project URL**: `https://fosmwfhrpcuftnyyjpaj.supabase.co`
- **Schema**: `public`
- **Tables**:

### Table 1: `profiles`
- `user_id` (UUID, Primary Key, references `auth.users`)
- `display_name` (TEXT)
- `available_study_hours` (NUMERIC(5,2), 0.00 to 168.00)
- `timezone` (TEXT, default `Asia/Karachi`)
- `created_at` (TIMESTAMPTZ), `updated_at` (TIMESTAMPTZ)
- *Trigger*: Automatically created by PostgreSQL trigger upon new user registration via metadata `display_name`.

### Table 2: `subjects`
- `id` (UUID, Primary Key)
- `user_id` (UUID, references `auth.users`)
- `subject_name` (TEXT, required)
- `course_code` (TEXT, optional, unique per student ignoring case and whitespace)
- `is_active` (BOOLEAN, default true for archiving/restoring)

### Table 3: `class_sessions`
- `id` (UUID, Primary Key)
- `user_id` (UUID), `subject_id` (UUID, references `subjects.id`)
- `weekday` (SMALLINT, 1=Monday ... 7=Sunday)
- `start_time` (TIME), `end_time` (TIME)
- `is_active` (BOOLEAN)

### Table 4: `academic_tasks`
- `id` (UUID, Primary Key)
- `user_id` (UUID), `subject_id` (UUID, references `subjects.id`)
- `title` (TEXT), `task_type` (`assignment` | `quiz` | `project` | `exam`)
- `due_at` (TIMESTAMPTZ), `estimated_remaining_hours` (NUMERIC(6,2))
- `importance` (SMALLINT, 1 to 5), `status` (`pending` | `in_progress` | `completed`)
- `completed_at` (TIMESTAMPTZ, auto-maintained on completion), `created_at`, `updated_at`

### Table 5: `study_sessions`
- `id` (UUID, Primary Key)
- `user_id` (UUID), `task_id` (UUID, optional, references `academic_tasks.id`)
- `title` (TEXT, required for independent revision)
- `start_at` (TIMESTAMPTZ), `end_at` (TIMESTAMPTZ)
- `status` (`planned` | `completed` | `cancelled`)

### Relational Constraints
- **ON DELETE CASCADE**: Deleting an academic task automatically removes linked study sessions.
- **ON DELETE RESTRICT**: Permanent deletion of a subject is blocked if any associated tasks or classes exist.
- **Task Completion Flow**: When an academic task is completed, Open Schedule prompts the student with:
  - **Option A**: Cancel future planned sessions (status = `cancelled`).
  - **Option B (Recommended)**: Convert future planned sessions into independent revision sessions (`task_id = null`, title = `Revision: [Task Title]`).

---

## 5. Core Mathematical Logic & Algorithms

### A. Rolling 7-Day Workload Calculation (`js/logic/workloadCalculator.js`)
- Planning window: From `now` until `now + 7 days`.
- **Included**: All overdue unfinished tasks (`due_at < now` and `status != 'completed'`) + all unfinished tasks due within next 7 days.
- **Excluded**: Completed tasks and tasks due beyond 7 days.
- **Formulas**:
  $$\text{Total Workload} = \sum \text{estimated\_remaining\_hours}$$
  $$\text{Shortfall} = \max(0, \text{Total Workload} - \text{Available Study Hours})$$
  $$\text{Remaining Capacity} = \max(0, \text{Available Study Hours} - \text{Total Workload})$$

### B. Explainable Task Priority Ranking (`js/logic/priorityCalculator.js`)
Scores all unfinished tasks using transparent weighted components (each normalized between 0 and 100):
$$\text{Priority Score} = (0.50 \times \text{Urgency}) + (0.30 \times \text{Importance}) + (0.20 \times \text{Effort})$$

1. **Urgency Scoring (50%)**:
   - Overdue or due within $\le 24$ hours: **100**
   - Due in 2–3 days ($> 24$h and $\le 72$h): **80**
   - Due in 4–7 days ($> 72$h and $\le 168$h): **60**
   - Due $> 7$ days ($> 168$h): **30**
2. **Importance Scoring (30%)**:
   - Level 1 $\to 20$, Level 2 $\to 40$, Level 3 $\to 60$, Level 4 $\to 80$, Level 5 $\to 100$
3. **Effort Normalization (20%)**:
   - Relative to maximum effort among unfinished tasks: $\frac{\text{task effort}}{\max(\text{effort})} \times 100$ (with safe division-by-zero handling).
4. **Tiers**:
   - **Critical** ($80 - 100$) | **High** ($60 - 79.99$) | **Medium** ($40 - 59.99$) | **Low** ($< 40$)
   - Tie-breaker: earlier deadline first, then alphabetical title.

### C. Interval-Overlap Conflict Detection (`js/logic/conflictChecker.js`)
Uses the strict non-adjacent overlap condition:
$$\text{candidateStart} < \text{existingEnd} \quad \text{AND} \quad \text{candidateEnd} > \text{existingStart}$$
- Adjacent sessions (e.g. 10:00–11:00 and 11:00–12:00) do **not** conflict.
- Cancelled sessions and inactive classes are ignored.
- Validates proposed study sessions against recurring timetable classes on that weekday AND other planned study sessions.

---

## 6. Security & Row Level Security (RLS)

- Authenticated through **Supabase Auth** with persistent tokens.
- All requests use `auth.uid()`; form-supplied `user_id` values are never trusted.
- Row Level Security (RLS) is strictly preserved on all 5 PostgreSQL tables.
- Cross-student access is prohibited (Student A cannot access Student B's records).
- Only publishable keys starting with `sb_publishable_` are accepted. Never requests or stores service-role keys or passwords in code.

---

## 7. Automated Testing & Verification Report

Automated tests can be executed at any time in two ways:
1. **CLI Unit Test Runner**:
   ```bash
   npx --yes tsx --test tests/*.test.js
   ```
   *Result*: **10 of 10 unit tests passing (0 failures).**
2. **In-Browser University Evaluation Suite**:
   Click the **"Run Test Suite"** button in the top banner or on the Profile page.
   *Result*: **44 of 44 checks passing across all modules**:
   - **Authentication**: 10/10 passed (registration, live password strength checklist, invalid credentials, sign out, trigger integration).
   - **Profile & Availability**: 6/6 passed (retrieval, update, decimal hours, bounds 0–168, persistence).
   - **Subjects**: 7/7 passed (CRUD, case-insensitive duplicate check, archiving, RESTRICT delete check).
   - **Academic Tasks**: 6/6 passed (CRUD, validation, CASCADE delete of linked study sessions, completion trigger).
   - **Calculations**: 8/8 passed (workload formula, shortfall/capacity, exclusions, urgency/importance/effort weighting, zero effort safe division).
   - **Scheduling & Conflicts**: 4/4 passed (class overlap detection, adjacent session allowance, study session overlap, cancelled session exclusion).
   - **Security & Privacy**: 3/3 passed (RLS isolation, identity session validation).

---

## 8. Instructions for University Professor Demonstration

1. Open the project folder in VS Code and run `npm install`, then `npm run dev`.
2. Show the Dashboard's 7-day workload chart, priority ranking, animated welcome banner, and midterm scope card.
3. Demonstrate registration/login, then create a subject, an academic task, and a study session. Show validation by submitting an empty/invalid field, then correct it and show the saved record.
4. Open the floating **Focus clock** and demonstrate 25-minute focus / 5-minute reset, pause, and reset.
5. In the sidebar, identify **Dashboard, Subjects, Academic Tasks, Study Sessions, and Profile & Settings** as the active modules. Class Timetable and Weekly Review are visibly reserved for final term.
6. Explain the two design patterns and the Web Worker implementation below.

## 9. Multithreading Demonstration

On the Dashboard, the study-space hero shows **“Two analytics threads are working in parallel”** after data loads. The main thread creates two module Web Workers (`js/workers/analyticsWorker.js`): one calculates the seven-day workload and the other ranks task priorities. Both receive task data and a reference time, run independently, then return their results with `postMessage`. `Promise.all` waits for both results before rendering the dashboard. Each worker is terminated after replying. The browser can keep responding to input while the calculations run. If Web Workers are unavailable, the dashboard uses the existing synchronous calculations as a fallback.

To explain this in evaluation: **`new Worker(...)` creates a separate thread; `postMessage(...)` sends its input; the worker's `message` listener runs the calculation and returns a result; the dashboard waits for both workers using `Promise.all`.** This uses the browser's JavaScript threading model because the project is vanilla JavaScript, while keeping its existing language and structure.

The dashboard's welcome banner is an interactive three-slide carousel with keyboard-accessible controls, reduced-motion support, and an original illustrated study-owl companion. Its palette, book illustration, paper details, and shared Plan–Focus–Review ribbon carry the academic visual identity across the existing modules.

The floating study buddy includes a persistent Pomodoro focus clock: 25-minute focus and 5-minute reset modes, start/pause/reset controls, a remaining-time pill, and a completed-session counter. Timer state is saved locally and continues while navigating between authenticated pages.

## 10. Midterm Scope and Patterns for Viva

The midterm build exposes five of the seven academic modules: Dashboard, Subjects, Academic Tasks, Study Sessions, and Profile & Settings. Registration and Sign-In are active supporting flows. Class Timetable and Weekly Review remain visible as disabled **SOON** navigation entries and are reserved for final-term work. Their existing implementation files remain in the source archive, but the app router blocks entry during the midterm build. Core active forms retain their database service integration and validators.

### Design patterns implemented

1. **Singleton** — `js/config/supabaseClient.js` keeps one Supabase client instance and returns that instance again while the URL/key have not changed. `js/services/authService.js` is also exported as one shared service object. This avoids creating competing authenticated clients across modules.
2. **Observer** — `authService.onAuthStateChange` registers the App as a listener for Supabase authentication events in `js/main.js`. When sign-in or sign-out occurs, the observer updates the user/profile state and routes to the appropriate page. The auth provider publishes events; the app reacts without polling.

### Threading used

The Dashboard starts two JavaScript Web Workers from `js/pages/dashboard.js`. `js/workers/analyticsWorker.js` calculates workload in one worker and ranks academic-task priorities in the other. The workers receive data with `postMessage`, work off the main UI thread, and return results while `Promise.all` waits for both. The browser can keep animating and accepting input during these calculations. This is the JavaScript browser threading model; it is not Java's `Thread`/`Runnable` API.
