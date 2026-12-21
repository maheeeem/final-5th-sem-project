-- =====================================================================
-- Open Schedule - Supabase database schema
-- Run this ONCE in Supabase: SQL Editor -> New query -> paste -> Run
-- =====================================================================

-- ---------- 1. TABLES ------------------------------------------------

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  available_study_hours numeric(5,2) not null default 0
    check (available_study_hours >= 0 and available_study_hours <= 168),
  timezone text not null default 'Asia/Karachi',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_name text not null check (length(btrim(subject_name)) > 0),
  course_code text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Course code must be unique per student, ignoring case and extra spaces
create unique index subjects_user_course_code_uniq
  on public.subjects (user_id, lower(btrim(course_code)))
  where course_code is not null and btrim(course_code) <> '';

create table public.class_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete restrict,
  weekday smallint not null check (weekday between 1 and 7), -- 1=Mon ... 7=Sun
  start_time time not null,
  end_time time not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);

create table public.academic_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete restrict,
  title text not null check (length(btrim(title)) > 0),
  task_type text not null check (task_type in ('assignment','quiz','project','exam')),
  due_at timestamptz not null,
  estimated_remaining_hours numeric(6,2) not null default 0
    check (estimated_remaining_hours >= 0),
  importance smallint not null default 3 check (importance between 1 and 5),
  status text not null default 'pending'
    check (status in ('pending','in_progress','completed')),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  task_id uuid references public.academic_tasks (id) on delete cascade,
  title text,
  start_at timestamptz not null,
  end_at timestamptz not null,
  status text not null default 'planned'
    check (status in ('planned','completed','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_at > start_at)
);

-- Speed up the most common lookups
create index on public.subjects (user_id);
create index on public.class_sessions (user_id, weekday);
create index on public.academic_tasks (user_id, status, due_at);
create index on public.study_sessions (user_id, start_at);
create index on public.study_sessions (task_id);

-- ---------- 2. TRIGGERS ----------------------------------------------

-- Keep updated_at fresh on every update
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger trg_subjects_updated before update on public.subjects
  for each row execute function public.set_updated_at();
create trigger trg_class_sessions_updated before update on public.class_sessions
  for each row execute function public.set_updated_at();
create trigger trg_academic_tasks_updated before update on public.academic_tasks
  for each row execute function public.set_updated_at();
create trigger trg_study_sessions_updated before update on public.study_sessions
  for each row execute function public.set_updated_at();

-- Automatically maintain completed_at when a task's status changes
create or replace function public.maintain_task_completed_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'completed' and (tg_op = 'INSERT' or old.status is distinct from 'completed') then
    new.completed_at = coalesce(new.completed_at, now());
  elsif new.status <> 'completed' then
    new.completed_at = null;
  end if;
  return new;
end;
$$;

create trigger trg_task_completed_at before insert or update on public.academic_tasks
  for each row execute function public.maintain_task_completed_at();

-- Create a profile automatically when a student registers
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, display_name)
  values (new.id, new.raw_user_meta_data ->> 'display_name')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- 3. ROW LEVEL SECURITY ------------------------------------
-- Each student can only see and change their own rows.

alter table public.profiles       enable row level security;
alter table public.subjects       enable row level security;
alter table public.class_sessions enable row level security;
alter table public.academic_tasks enable row level security;
alter table public.study_sessions enable row level security;

-- profiles
create policy "profiles_select_own" on public.profiles
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- subjects
create policy "subjects_select_own" on public.subjects
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "subjects_insert_own" on public.subjects
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "subjects_update_own" on public.subjects
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "subjects_delete_own" on public.subjects
  for delete to authenticated using ((select auth.uid()) = user_id);

-- class_sessions (subject must also belong to the student)
create policy "class_sessions_select_own" on public.class_sessions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "class_sessions_insert_own" on public.class_sessions
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.subjects s
                where s.id = subject_id and s.user_id = (select auth.uid()))
  );
create policy "class_sessions_update_own" on public.class_sessions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.subjects s
                where s.id = subject_id and s.user_id = (select auth.uid()))
  );
create policy "class_sessions_delete_own" on public.class_sessions
  for delete to authenticated using ((select auth.uid()) = user_id);

-- academic_tasks (subject must also belong to the student)
create policy "academic_tasks_select_own" on public.academic_tasks
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "academic_tasks_insert_own" on public.academic_tasks
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.subjects s
                where s.id = subject_id and s.user_id = (select auth.uid()))
  );
create policy "academic_tasks_update_own" on public.academic_tasks
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.subjects s
                where s.id = subject_id and s.user_id = (select auth.uid()))
  );
create policy "academic_tasks_delete_own" on public.academic_tasks
  for delete to authenticated using ((select auth.uid()) = user_id);

-- study_sessions (linked task, if any, must also belong to the student)
create policy "study_sessions_select_own" on public.study_sessions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "study_sessions_insert_own" on public.study_sessions
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (task_id is null or exists (select 1 from public.academic_tasks t
                                    where t.id = task_id and t.user_id = (select auth.uid())))
  );
create policy "study_sessions_update_own" on public.study_sessions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (task_id is null or exists (select 1 from public.academic_tasks t
                                    where t.id = task_id and t.user_id = (select auth.uid())))
  );
create policy "study_sessions_delete_own" on public.study_sessions
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------- 4. PERMISSIONS -------------------------------------------
-- Only signed-in students may use the tables; anonymous visitors get nothing.
revoke all on public.profiles, public.subjects, public.class_sessions,
              public.academic_tasks, public.study_sessions from anon;
grant select, insert, update, delete on public.profiles, public.subjects,
      public.class_sessions, public.academic_tasks, public.study_sessions
  to authenticated;
