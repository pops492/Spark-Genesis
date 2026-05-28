import { MASTER_SYLLABUS } from '../constants';
import { Assignment, Classroom, DashboardAssignment, StudentSubject, User } from '../types';
import {
  computeMasteryPercent,
  isTopicComplete,
  mergeLegacyProgress,
  progressMapFromRows,
} from './progress';
import { isSupabaseConfigured, supabase } from './supabase';

const LOCAL_DB_KEY = 'mindspark_ultra_db';
const LOCAL_ASSIGNMENTS_KEY = 'mindspark_assignments';
const LOCAL_CLASSES_KEY = 'mindspark_classes';
const LOCAL_STUDENT_SUBJECTS_KEY = 'mindspark_student_subjects';
const LOCAL_STUDENT_PROGRESS_KEY = 'mindspark_student_progress';

type StudentProgressRow = {
  id: string;
  student_id: number;
  subject_name: string;
  topic: string;
  completed: boolean;
  completed_at: string | null;
};

type LocalProgressEntry = {
  studentId: number;
  subjectName: string;
  topic: string;
  completed: boolean;
};

type StudentSubjectRow = {
  id: string;
  student_id: number;
  subject_name: string;
  syllabus_code: string;
};

type ClassRow = {
  id: string;
  teacher_id: number;
  name: string;
  form_level: string;
  code: string;
  created_at: string | null;
};

type ProfileRow = {
  id: number;
  name: string;
  email: string;
  pass: string;
  role: 'teacher' | 'student';
  subject: string | null;
  code: string | null;
  form: string | null;
  teacher_id: number | null;
  progress: Record<string, boolean> | null;
  students: number[] | null;
};

type AssignmentRow = {
  id: string;
  teacher_id: number | null;
  teacher_name: string | null;
  title: string;
  content: string | null;
  due_date: string | null;
  scheduled_date: string | null;
  scheduled_time: string | null;
  duration: string | null;
  weight: string | null;
  status: string | null;
  grade: string | null;
  is_exam: boolean | null;
  avg_score: number | null;
  mastery: number | null;
  trend: string | null;
  teacher_comment: string | null;
  misconception: Assignment['misconception'] | null;
  gaps: Assignment['gaps'] | null;
  focus_topics: string[] | null;
  class_stats: Assignment['classStats'] | null;
};

function rowToUser(row: ProfileRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    pass: row.pass,
    role: row.role,
    subject: row.subject ?? undefined,
    code: row.code ?? undefined,
    form: row.form ?? undefined,
    teacherId: row.teacher_id ?? undefined,
    progress: row.progress ?? {},
    students: row.students ?? undefined,
  };
}

function userToRow(user: User): ProfileRow {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    pass: user.pass,
    role: user.role,
    subject: user.subject ?? null,
    code: user.code ?? null,
    form: user.form ?? null,
    teacher_id: user.teacherId ?? null,
    progress: user.progress ?? {},
    students: user.students ?? null,
  };
}

function rowToAssignment(row: AssignmentRow): DashboardAssignment {
  return {
    id: row.id,
    teacherId: row.teacher_id ?? 0,
    teacherName: row.teacher_name ?? '',
    title: row.title,
    content: row.content ?? '',
    date: row.due_date ?? row.scheduled_date ?? '',
    dueDate: row.due_date ?? undefined,
    scheduledDate: row.scheduled_date ?? undefined,
    time: row.scheduled_time ?? undefined,
    duration: row.duration ?? undefined,
    weight: row.weight ?? undefined,
    status: row.status ?? undefined,
    grade: row.grade ?? undefined,
    isExam: row.is_exam ?? false,
    avgScore: row.avg_score ?? undefined,
    mastery: row.mastery ?? undefined,
    trend: (row.trend as DashboardAssignment['trend']) ?? undefined,
    teacherComment: row.teacher_comment ?? undefined,
    misconception: row.misconception ?? undefined,
    gaps: row.gaps ?? undefined,
    focusTopics: row.focus_topics ?? undefined,
    classStats: row.class_stats ?? undefined,
  };
}

function assignmentToRow(a: DashboardAssignment): AssignmentRow {
  return {
    id: a.id,
    teacher_id: a.teacherId,
    teacher_name: a.teacherName,
    title: a.title,
    content: a.content,
    due_date: a.dueDate ?? a.date ?? null,
    scheduled_date: a.scheduledDate ?? null,
    scheduled_time: a.time ?? null,
    duration: a.duration ?? null,
    weight: a.weight ?? null,
    status: a.status ?? null,
    grade: a.grade ?? null,
    is_exam: a.isExam ?? false,
    avg_score: a.avgScore ?? null,
    mastery: a.mastery ?? null,
    trend: a.trend ?? null,
    teacher_comment: a.teacherComment ?? null,
    misconception: a.misconception ?? null,
    gaps: a.gaps ?? null,
    focus_topics: a.focusTopics ?? null,
    class_stats: a.classStats ?? null,
  };
}

function readLocalUsers(): User[] {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    return raw ? (JSON.parse(raw) as User[]) : [];
  } catch {
    return [];
  }
}

function writeLocalUsers(users: User[]) {
  localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(users));
}

function readLocalAssignments(): DashboardAssignment[] {
  try {
    const raw = localStorage.getItem(LOCAL_ASSIGNMENTS_KEY);
    return raw ? (JSON.parse(raw) as DashboardAssignment[]) : [];
  } catch {
    return [];
  }
}

function writeLocalAssignments(assignments: DashboardAssignment[]) {
  localStorage.setItem(LOCAL_ASSIGNMENTS_KEY, JSON.stringify(assignments));
}

function rowToClass(row: ClassRow): Classroom {
  return {
    id: row.id,
    teacherId: row.teacher_id,
    name: row.name,
    formLevel: row.form_level,
    code: row.code,
    createdAt: row.created_at ?? undefined,
  };
}

function readLocalClasses(): Classroom[] {
  try {
    const raw = localStorage.getItem(LOCAL_CLASSES_KEY);
    return raw ? (JSON.parse(raw) as Classroom[]) : [];
  } catch {
    return [];
  }
}

function writeLocalClasses(classes: Classroom[]) {
  localStorage.setItem(LOCAL_CLASSES_KEY, JSON.stringify(classes));
}

export function generateClassCode(): string {
  return `ZIM-${Math.floor(1000 + Math.random() * 9000)}`;
}

async function isCodeTaken(code: string, existing: Classroom[]): Promise<boolean> {
  if (existing.some((c) => c.code === code)) return true;
  if (!supabase) return false;
  const { data } = await supabase.from('classes').select('id').eq('code', code).maybeSingle();
  return Boolean(data);
}

export async function fetchClasses(teacherId: number): Promise<Classroom[]> {
  if (!supabase) {
    return readLocalClasses().filter((c) => c.teacherId === teacherId);
  }

  const { data, error } = await supabase
    .from('classes')
    .select('*')
    .eq('teacher_id', teacherId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('fetchClasses:', error.message);
    return readLocalClasses().filter((c) => c.teacherId === teacherId);
  }
  return (data as ClassRow[]).map(rowToClass);
}

export async function createClass(
  teacherId: number,
  name: string,
  formLevel: string,
): Promise<Classroom | null> {
  const trimmedName = name.trim();
  const trimmedForm = formLevel.trim();
  if (!trimmedName || !trimmedForm) return null;

  let existing = await fetchClasses(teacherId);
  let code = generateClassCode();
  let attempts = 0;
  while (await isCodeTaken(code, existing) && attempts < 12) {
    code = generateClassCode();
    attempts += 1;
  }

  const classroom: Classroom = {
    id: crypto.randomUUID(),
    teacherId,
    name: trimmedName,
    formLevel: trimmedForm,
    code,
  };

  if (!supabase) {
    const all = readLocalClasses();
    all.push(classroom);
    writeLocalClasses(all);
    return classroom;
  }

  const { data, error } = await supabase
    .from('classes')
    .insert({
      id: classroom.id,
      teacher_id: teacherId,
      name: trimmedName,
      form_level: trimmedForm,
      code,
    })
    .select()
    .single();

  if (error) {
    console.error('createClass:', error.message);
    return null;
  }
  return rowToClass(data as ClassRow);
}

export async function fetchClassByCode(code: string): Promise<Classroom | null> {
  const normalized = code.trim().toUpperCase();
  if (!supabase) {
    return readLocalClasses().find((c) => c.code === normalized) ?? null;
  }

  const { data, error } = await supabase
    .from('classes')
    .select('*')
    .eq('code', normalized)
    .maybeSingle();

  if (error || !data) return null;
  return rowToClass(data as ClassRow);
}

function rowToStudentSubject(row: StudentSubjectRow): StudentSubject {
  return {
    id: row.id,
    studentId: row.student_id,
    subjectName: row.subject_name,
    syllabusCode: row.syllabus_code,
  };
}

function readLocalStudentSubjects(): StudentSubject[] {
  try {
    const raw = localStorage.getItem(LOCAL_STUDENT_SUBJECTS_KEY);
    return raw ? (JSON.parse(raw) as StudentSubject[]) : [];
  } catch {
    return [];
  }
}

function writeLocalStudentSubjects(subjects: StudentSubject[]) {
  localStorage.setItem(LOCAL_STUDENT_SUBJECTS_KEY, JSON.stringify(subjects));
}

export async function fetchStudentSubjects(studentId: number): Promise<StudentSubject[]> {
  if (!supabase) {
    return readLocalStudentSubjects().filter((s) => s.studentId === studentId);
  }

  const { data, error } = await supabase
    .from('student_subjects')
    .select('*')
    .eq('student_id', studentId)
    .order('created_at', { ascending: true });

  if (error) {
    console.error('fetchStudentSubjects:', error.message);
    return readLocalStudentSubjects().filter((s) => s.studentId === studentId);
  }
  return (data as StudentSubjectRow[]).map(rowToStudentSubject);
}

export async function replaceStudentSubjects(
  studentId: number,
  items: { subjectName: string; syllabusCode: string }[],
): Promise<StudentSubject[]> {
  const normalized = items.map((item) => ({
    subjectName: item.subjectName.trim(),
    syllabusCode: item.syllabusCode.trim(),
  }));

  if (!supabase) {
    const rest = readLocalStudentSubjects().filter((s) => s.studentId !== studentId);
    const created = normalized.map((item) => ({
      id: crypto.randomUUID(),
      studentId,
      subjectName: item.subjectName,
      syllabusCode: item.syllabusCode,
    }));
    writeLocalStudentSubjects([...rest, ...created]);
    return created;
  }

  await supabase.from('student_subjects').delete().eq('student_id', studentId);

  if (normalized.length === 0) return [];

  const rows = normalized.map((item) => ({
    student_id: studentId,
    subject_name: item.subjectName,
    syllabus_code: item.syllabusCode,
  }));

  const { data, error } = await supabase.from('student_subjects').insert(rows).select();
  if (error) {
    console.error('replaceStudentSubjects:', error.message);
    return [];
  }
  return (data as StudentSubjectRow[]).map(rowToStudentSubject);
}

export async function addStudentSubject(
  studentId: number,
  subjectName: string,
  syllabusCode: string,
): Promise<StudentSubject | null> {
  const name = subjectName.trim();
  const code = syllabusCode.trim();
  if (!name) return null;

  const existing = await fetchStudentSubjects(studentId);
  if (existing.some((s) => s.subjectName === name)) {
    return null;
  }

  const entry: StudentSubject = {
    id: crypto.randomUUID(),
    studentId,
    subjectName: name,
    syllabusCode: code,
  };

  if (!supabase) {
    writeLocalStudentSubjects([...readLocalStudentSubjects(), entry]);
    return entry;
  }

  const { data, error } = await supabase
    .from('student_subjects')
    .insert({
      id: entry.id,
      student_id: studentId,
      subject_name: name,
      syllabus_code: code,
    })
    .select()
    .single();

  if (error) {
    console.error('addStudentSubject:', error.message);
    return null;
  }
  return rowToStudentSubject(data as StudentSubjectRow);
}

function readLocalProgress(): LocalProgressEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_STUDENT_PROGRESS_KEY);
    return raw ? (JSON.parse(raw) as LocalProgressEntry[]) : [];
  } catch {
    return [];
  }
}

function writeLocalProgress(entries: LocalProgressEntry[]) {
  localStorage.setItem(LOCAL_STUDENT_PROGRESS_KEY, JSON.stringify(entries));
}

export async function fetchStudentProgressMap(
  studentId: number,
): Promise<Record<string, boolean>> {
  if (!supabase) {
    const rows = readLocalProgress()
      .filter((e) => e.studentId === studentId && e.completed)
      .map((e) => ({
        subject_name: e.subjectName,
        topic: e.topic,
        completed: true,
      }));
    return progressMapFromRows(rows);
  }

  const { data, error } = await supabase
    .from('student_progress')
    .select('subject_name, topic, completed')
    .eq('student_id', studentId);

  if (error) {
    console.error('fetchStudentProgressMap:', error.message);
    const rows = readLocalProgress()
      .filter((e) => e.studentId === studentId && e.completed)
      .map((e) => ({
        subject_name: e.subjectName,
        topic: e.topic,
        completed: true,
      }));
    return progressMapFromRows(rows);
  }

  return progressMapFromRows((data ?? []) as StudentProgressRow[]);
}

export async function setTopicProgress(
  studentId: number,
  subjectName: string,
  topic: string,
  completed: boolean,
): Promise<boolean> {
  const subject = subjectName.trim();
  const topicName = topic.trim();
  if (!subject || !topicName) return false;

  if (!supabase) {
    const rest = readLocalProgress().filter(
      (e) =>
        !(
          e.studentId === studentId &&
          e.subjectName === subject &&
          e.topic === topicName
        ),
    );
    if (completed) {
      rest.push({ studentId, subjectName: subject, topic: topicName, completed: true });
    }
    writeLocalProgress(rest);
    return true;
  }

  if (!completed) {
    const { error } = await supabase
      .from('student_progress')
      .delete()
      .eq('student_id', studentId)
      .eq('subject_name', subject)
      .eq('topic', topicName);
    if (error) {
      console.error('setTopicProgress delete:', error.message);
      return false;
    }
    return true;
  }

  const { error } = await supabase.from('student_progress').upsert(
    {
      student_id: studentId,
      subject_name: subject,
      topic: topicName,
      completed: true,
      completed_at: new Date().toISOString(),
    },
    { onConflict: 'student_id,subject_name,topic' },
  );

  if (error) {
    console.error('setTopicProgress upsert:', error.message);
    return false;
  }
  return true;
}

async function attachProgressToUsers(users: User[]): Promise<User[]> {
  return Promise.all(
    users.map(async (u) => {
      if (u.role !== 'student') return u;
      const scoped = await fetchStudentProgressMap(u.id);
      return { ...u, progress: mergeLegacyProgress(u, scoped) };
    }),
  );
}

async function attachSubjectsToUsers(users: User[]): Promise<User[]> {
  const studentIds = users.filter((u) => u.role === 'student').map((u) => u.id);
  if (studentIds.length === 0) return users;

  if (!supabase) {
    const all = readLocalStudentSubjects();
    return users.map((u) =>
      u.role === 'student' ? { ...u, subjects: all.filter((s) => s.studentId === u.id) } : u,
    );
  }

  const { data, error } = await supabase
    .from('student_subjects')
    .select('*')
    .in('student_id', studentIds);

  if (error) {
    console.error('attachSubjectsToUsers:', error.message);
    return users;
  }

  const grouped = new Map<number, StudentSubject[]>();
  for (const row of data as StudentSubjectRow[]) {
    const sub = rowToStudentSubject(row);
    const list = grouped.get(sub.studentId) ?? [];
    list.push(sub);
    grouped.set(sub.studentId, list);
  }

  return users.map((u) =>
    u.role === 'student' ? { ...u, subjects: grouped.get(u.id) ?? [] } : u,
  );
}

export async function fetchProfiles(): Promise<User[]> {
  let users: User[];
  if (!supabase) {
    users = readLocalUsers();
  } else {
    const { data, error } = await supabase.from('profiles').select('*').order('id');
    if (error) {
      console.error('fetchProfiles:', error.message);
      users = readLocalUsers();
    } else {
      users = (data as ProfileRow[]).map(rowToUser);
    }
  }
  const withSubjects = await attachSubjectsToUsers(users);
  return attachProgressToUsers(withSubjects);
}

export async function upsertProfile(user: User): Promise<User | null> {
  if (!supabase) {
    const users = readLocalUsers();
    const idx = users.findIndex((u) => u.id === user.id);
    const stored = { ...user, subjects: user.subjects };
    if (idx >= 0) users[idx] = stored;
    else users.push(stored);
    writeLocalUsers(users);
    return user;
  }

  const { data, error } = await supabase
    .from('profiles')
    .upsert(userToRow(user), { onConflict: 'id' })
    .select()
    .single();

  if (error) {
    console.error('upsertProfile:', error.message);
    return null;
  }
  return rowToUser(data as ProfileRow);
}

export async function linkStudentToTeacher(teacherId: number, studentId: number): Promise<void> {
  const users = await fetchProfiles();
  const teacher = users.find((u) => u.id === teacherId);
  if (!teacher) return;

  const students = Array.from(new Set([...(teacher.students ?? []), studentId]));
  await upsertProfile({ ...teacher, students });
}

export async function fetchAssignments(teacherId?: number): Promise<DashboardAssignment[]> {
  if (!supabase) {
    const all = readLocalAssignments();
    return teacherId ? all.filter((a) => a.teacherId === teacherId) : all;
  }

  let query = supabase.from('assignments').select('*').order('due_date', { ascending: true });
  if (teacherId) query = query.eq('teacher_id', teacherId);

  const { data, error } = await query;
  if (error) {
    console.error('fetchAssignments:', error.message);
    return readLocalAssignments();
  }
  return (data as AssignmentRow[]).map(rowToAssignment);
}

export async function fetchTeacherNotes(teacherId: number) {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('teacher_notes')
    .select('*')
    .eq('teacher_id', teacherId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('fetchTeacherNotes:', error.message);
    return [];
  }

  return (data ?? []).map((row: { id: string; title: string; content: string; created_at: string }) => ({
    id: row.id,
    title: row.title,
    date: row.created_at.slice(0, 10),
    content: row.content,
  }));
}

export async function fetchStudyNotes(topic: string): Promise<string[]> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('study_notes')
    .select('content')
    .eq('topic', topic)
    .order('sort_order', { ascending: true });

  if (error) {
    console.error('fetchStudyNotes:', error.message);
    return [];
  }

  return (data ?? []).map((row: { content: string }) => row.content);
}

/** Rebuild class_stats on an assignment from live student progress in profiles. */
export function enrichAssignmentClassStats(
  assignment: DashboardAssignment,
  students: User[],
): DashboardAssignment {
  if (!assignment.classStats && students.length === 0) return assignment;

  const classStats = students.map((s) => {
    const mastery = computeMasteryForStudent(s);
    const score = mastery;
    return {
      name: s.name.split(' ')[0],
      score,
      mastery,
      trend: 'stable' as const,
    };
  });

  const avgScore =
    classStats.length > 0
      ? Math.round((classStats.reduce((sum, s) => sum + s.score, 0) / classStats.length) * 10) / 10
      : assignment.avgScore;

  const sub = students[0]?.subject ?? 'Mathematics';
  const form = students[0]?.form ?? 'Form 1';
  const focusTopics = (MASTER_SYLLABUS[sub]?.[form] ?? [])
    .filter((topic) =>
      students.some((st) => !isTopicComplete(st.progress, sub, topic)),
    )
    .slice(0, 4);

  return {
    ...assignment,
    classStats: classStats.length ? classStats : assignment.classStats,
    avgScore: classStats.length ? avgScore : assignment.avgScore,
    focusTopics: focusTopics.length ? focusTopics : assignment.focusTopics,
  };
}

function computeMasteryForStudent(s: User): number {
  return computeMasteryPercent(s, s.subject, s.form);
}

export { isSupabaseConfigured };
