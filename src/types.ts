export type Role = 'teacher' | 'student';
export type SubjectStream = 'sciences' | 'commercials' | 'arts';
export type Curriculum = 'cambridge' | 'zimsec';

export interface StudentSubject {
  id: string;
  studentId: number | string;
  subjectName: string;
  syllabusCode: string;
}

export interface User {
  id: number; 
  name: string;
  email: string;
  pass: string; // <-- Added missing password field!
  role: Role;
  progress: Record<string, boolean>;
  subject?: string;
  code?: string;
  students?: string[];
  form?: string;
  teacherId?: number;
  subjects?: StudentSubject[];
}

export interface Feature {
  id: number;
  name: string;
  desc: string;
}

export interface Assignment {
  id: string;
  teacherId: number;
  teacherName: string;
  title: string;
  content: string;
  date: string;
  dueDate?: string;
  scheduledDate?: string;
  time?: string;
  duration?: string;
  weight?: string;
  status?: string;
  grade?: string | null;
  isExam?: boolean;
  avgScore?: number;
  mastery?: number;
  trend?: 'up' | 'down' | 'stable';
  teacherComment?: string;
  misconception?: {
    topic: string;
    mistake: string;
    reason: string;
    rule: string;
    tip: string;
  };
  gaps?: { problem: string; detail: string; solution: string }[];
  focusTopics?: string[];
  classStats?: { name: string; score: number; mastery: number; trend: 'up' | 'down' | 'stable' }[];
  questions?: string[];
  answers?: Record<number, {
    score: number;
    misconceptions: string[];
    advice: string;
  }>;
}

export type DashboardAssignment = Assignment;

export interface Classroom {
  id: string;
  teacherId: number;
  name: string;
  formLevel: string;
  code: string;
  createdAt?: string;
}