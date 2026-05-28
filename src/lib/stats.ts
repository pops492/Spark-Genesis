import { MASTER_SYLLABUS } from '../constants';
import { computeMasteryPercent } from './progress';
import { getSubjectMeta } from './subjects';
import { Classroom, User } from '../types';

export { computeMasteryPercent } from './progress';

export type StudentWithMarks = User & { avgMark: number; potentialMark: number; masteryPerc: number };

const FORM_COLORS: Record<string, string> = {
  'Form 3': 'text-accent-cyan',
  'Form 4': 'text-accent-yellow',
  'Form 6': 'text-accent-green',
};

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export function getTeacherStudents(db: User[], teacher: User): User[] {
  return db.filter(
    (u) => u.role === 'student' && (u.teacherId === teacher.id || u.teacherId === 1),
  );
}

export function getStudentsByForm(db: User[], teacher: User, formSlug: string): User[] {
  const normalized = formSlug.toLowerCase().replace(/\s/g, '');
  return getTeacherStudents(db, teacher).filter(
    (u) => u.form?.toLowerCase().replace(/\s/g, '') === normalized,
  );
}

function normalizeForm(value: string): string {
  return value.toLowerCase().replace(/\s/g, '');
}

export function getStudentsInClass(db: User[], teacher: User, classroom: Classroom): User[] {
  const formNorm = normalizeForm(classroom.formLevel);
  return getTeacherStudents(db, teacher).filter((u) => {
    const matchesForm = u.form && normalizeForm(u.form) === formNorm;
    const matchesSubject =
      !classroom.name || !u.subject || u.subject === classroom.name;
    return matchesForm && matchesSubject;
  });
}

export function computeClassOverview(
  db: User[],
  teacher: User,
  classroom: Classroom,
): {
  id: string;
  label: string;
  subtitle: string;
  code: string;
  students: number;
  performance: string;
  color: string;
} {
  const students = getStudentsInClass(db, teacher, classroom);
  const avg =
    students.length > 0
      ? Math.round(
          students.reduce((sum, s) => sum + computeMasteryPercent(s, classroom.name, classroom.formLevel), 0) /
            students.length,
        )
      : 0;
  return {
    id: classroom.id,
    label: classroom.name,
    subtitle: classroom.formLevel,
    code: classroom.code,
    students: students.length,
    performance: `${avg}%`,
    color: FORM_COLORS[classroom.formLevel] ?? 'text-accent-cyan',
  };
}

export function computeStudentMarks(student: User): StudentWithMarks {
  const masteryPerc = computeMasteryPercent(student);
  const avgMark = masteryPerc;
  const potentialMark = Math.min(
    100,
    avgMark + Math.max(5, Math.round((100 - avgMark) * 0.3)),
  );
  return { ...student, avgMark, potentialMark, masteryPerc };
}

export function computeFormOverview(
  db: User[],
  teacher: User,
  formLabel: string,
): { id: string; label: string; students: number; performance: string; color: string } {
  const id = formLabel.toLowerCase().replace(/\s/g, '');
  const students = getStudentsByForm(db, teacher, id);
  const avg =
    students.length > 0
      ? Math.round(
          students.reduce((sum, s) => sum + computeMasteryPercent(s), 0) / students.length,
        )
      : 0;
  return {
    id,
    label: formLabel,
    students: students.length,
    performance: `${avg}%`,
    color: FORM_COLORS[formLabel] ?? 'text-accent-cyan',
  };
}

/** Distributes real completed-topic counts across weekdays (no random placeholders). */
export function buildLearningVelocity(students: User[]): { name: string; val: number }[] {
  const total = students.reduce(
    (n, s) => n + Object.values(s.progress).filter(Boolean).length,
    0,
  );
  if (total === 0) return DAY_LABELS.map((name) => ({ name, val: 0 }));

  const base = Math.floor(total / DAY_LABELS.length);
  let remainder = total % DAY_LABELS.length;
  return DAY_LABELS.map((name) => {
    const val = base + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder -= 1;
    return { name, val };
  });
}

export function buildPerformanceTrend(student: StudentWithMarks): { name: string; score: number }[] {
  const target = student.avgMark;
  const steps = [0.7, 0.82, 0.92, 1];
  return ['Week 1', 'Week 2', 'Week 3', 'Week 4'].map((name, i) => ({
    name: i === 3 ? 'Week 4 (Mock)' : name,
    score: Math.round(target * steps[i]),
  }));
}

export function subjectCombinationCards(user: User) {
  const form = user.form ?? 'Form 1';
  const entries = user.subjects ?? [];
  if (entries.length === 0) return [];

  return entries.map((entry) => {
    const name = entry.subjectName;
    const meta = getSubjectMeta(name);
    const progressPerc = computeMasteryPercent(user, name, form);
    return {
      name,
      syllabusCode: entry.syllabusCode,
      desc: meta.desc,
      color: meta.color,
      progressPerc,
    };
  });
}

export function topicUnitId(topic: string, userId: number): number {
  let hash = userId;
  for (let i = 0; i < topic.length; i++) hash = (hash * 31 + topic.charCodeAt(i)) % 1000;
  return hash;
}
