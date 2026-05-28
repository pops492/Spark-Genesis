-- Mindspark Academy — Supabase schema (run in SQL editor if tables are missing)

create table if not exists public.profiles (
  id bigint primary key,
  name text not null,
  email text unique not null,
  pass text not null,
  role text not null check (role in ('teacher', 'student')),
  subject text,
  code text,
  form text,
  teacher_id bigint references public.profiles (id),
  progress jsonb not null default '{}'::jsonb,
  students bigint[] default '{}'
);

create table if not exists public.student_progress (
  id uuid primary key default gen_random_uuid(),
  student_id bigint not null references public.profiles (id) on delete cascade,
  subject_name text not null,
  topic text not null,
  completed boolean not null default true,
  completed_at timestamptz default now(),
  unique (student_id, subject_name, topic)
);

create table if not exists public.student_subjects (
  id uuid primary key default gen_random_uuid(),
  student_id bigint not null references public.profiles (id) on delete cascade,
  subject_name text not null,
  syllabus_code text not null default '',
  created_at timestamptz default now(),
  unique (student_id, subject_name)
);

create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id bigint not null references public.profiles (id) on delete cascade,
  name text not null,
  form_level text not null,
  code text unique not null,
  created_at timestamptz default now()
);

create table if not exists public.assignments (
  id text primary key,
  teacher_id bigint references public.profiles (id),
  teacher_name text,
  title text not null,
  content text,
  due_date date,
  scheduled_date date,
  scheduled_time text,
  duration text,
  weight text,
  status text,
  grade text,
  is_exam boolean default false,
  avg_score numeric,
  mastery integer,
  trend text,
  teacher_comment text,
  misconception jsonb,
  gaps jsonb,
  focus_topics text[],
  class_stats jsonb,
  created_at timestamptz default now()
);

create table if not exists public.teacher_notes (
  id uuid primary key default gen_random_uuid(),
  teacher_id bigint references public.profiles (id),
  title text not null,
  content text not null,
  created_at timestamptz default now()
);

create table if not exists public.study_notes (
  id uuid primary key default gen_random_uuid(),
  topic text not null,
  content text not null,
  sort_order integer default 0
);

alter table public.profiles enable row level security;
alter table public.student_progress enable row level security;
alter table public.student_subjects enable row level security;
alter table public.classes enable row level security;
alter table public.assignments enable row level security;
alter table public.teacher_notes enable row level security;
alter table public.study_notes enable row level security;

-- Demo / dev policies (tighten for production)
create policy "profiles read" on public.profiles for select using (true);
create policy "profiles write" on public.profiles for insert with check (true);
create policy "profiles update" on public.profiles for update using (true);

create policy "student_progress read" on public.student_progress for select using (true);
create policy "student_progress write" on public.student_progress for insert with check (true);
create policy "student_progress update" on public.student_progress for update using (true);
create policy "student_progress delete" on public.student_progress for delete using (true);

create policy "student_subjects read" on public.student_subjects for select using (true);
create policy "student_subjects write" on public.student_subjects for insert with check (true);
create policy "student_subjects update" on public.student_subjects for update using (true);
create policy "student_subjects delete" on public.student_subjects for delete using (true);

create policy "classes read" on public.classes for select using (true);
create policy "classes write" on public.classes for insert with check (true);
create policy "classes update" on public.classes for update using (true);

create policy "assignments read" on public.assignments for select using (true);
create policy "assignments write" on public.assignments for all using (true);

create policy "teacher_notes read" on public.teacher_notes for select using (true);
create policy "study_notes read" on public.study_notes for select using (true);
