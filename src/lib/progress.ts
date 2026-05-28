import { MASTER_SYLLABUS } from '../constants';
import { User } from '../types';

/** Scoped key: subject + topic (avoids collisions across subjects). */
export function progressKey(subjectName: string, topic: string): string {
  return `${subjectName}::${topic}`;
}

export function isTopicComplete(
  progress: Record<string, boolean>,
  subjectName: string,
  topic: string,
): boolean {
  if (progress[progressKey(subjectName, topic)]) return true;
  // Legacy: topic-only keys on profile.progress
  return Boolean(progress[topic]);
}

export function computeMasteryPercent(user: User, subject?: string, form?: string): number {
  const sub = subject ?? user.subject ?? 'Mathematics';
  const frm = form ?? user.form ?? 'Form 1';
  const topics = MASTER_SYLLABUS[sub]?.[frm] ?? [];
  if (topics.length === 0) return 0;
  const done = topics.filter((t) => isTopicComplete(user.progress, sub, t)).length;
  return Math.round((done / topics.length) * 100);
}

export function progressMapFromRows(
  rows: { subject_name: string; topic: string; completed: boolean }[],
): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  for (const row of rows) {
    if (row.completed) {
      map[progressKey(row.subject_name, row.topic)] = true;
    }
  }
  return map;
}

export function mergeLegacyProgress(
  user: User,
  scoped: Record<string, boolean>,
): Record<string, boolean> {
  const merged = { ...scoped };
  const primary = user.subject ?? 'Mathematics';
  for (const [key, value] of Object.entries(user.progress ?? {})) {
    if (value && !key.includes('::')) {
      merged[progressKey(primary, key)] = true;
    }
  }
  return merged;
}

export function getSyllabusTopics(subjectName: string, form: string): string[] {
  return MASTER_SYLLABUS[subjectName]?.[form] ?? [];
}
