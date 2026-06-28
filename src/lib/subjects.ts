import type { SubjectStream, Curriculum } from '../types';

export interface SubjectEntry {
  name: string;
  cambridgeCode: string;
  zimsecCode: string;
  color?: string; // <-- Added for UI styling
  desc?: string;  // <-- Added for UI styling
}

export const SUBJECT_CATALOG: Record<SubjectStream, SubjectEntry[]> = {
  sciences: [
    { name: 'Physics',          cambridgeCode: '9702', zimsecCode: '6150', color: 'text-accent-cyan', desc: 'Matter, Energy, and Forces' },
    { name: 'Chemistry',        cambridgeCode: '9701', zimsecCode: '6160', color: 'text-accent-purple', desc: 'Atoms, Reactions, and Bonds' },
    { name: 'Mathematics',      cambridgeCode: '9709', zimsecCode: '6101', color: 'text-accent-yellow', desc: 'Pure Maths and Mechanics' },
    { name: 'Biology',          cambridgeCode: '9700', zimsecCode: '6161', color: 'text-accent-green', desc: 'Living Organisms and Cells' },
    { name: 'Computer Science', cambridgeCode: '9618', zimsecCode: '6023', color: 'text-accent-cyan', desc: 'Programming and Systems' },
    { name: 'Further Maths',    cambridgeCode: '9231', zimsecCode: '6103', color: 'text-accent-yellow', desc: 'Advanced Mathematical Concepts' },
  ],
  commercials: [
    { name: 'Economics',        cambridgeCode: '9708', zimsecCode: '6090', color: 'text-accent-purple', desc: 'Markets and Economies' },
    { name: 'Accounting',       cambridgeCode: '9706', zimsecCode: '6001', color: 'text-accent-cyan', desc: 'Financial Records' },
    { name: 'Business Studies', cambridgeCode: '9609', zimsecCode: '6084', color: 'text-accent-yellow', desc: 'Enterprise and Management' },
    { name: 'Law',              cambridgeCode: '9084', zimsecCode: '6033', color: 'text-accent-purple', desc: 'Legal Systems' },
  ],
  arts: [
    { name: 'History',          cambridgeCode: '9489', zimsecCode: '6152', color: 'text-accent-yellow', desc: 'Past Events and Societies' },
    { name: 'Geography',        cambridgeCode: '9696', zimsecCode: '6130', color: 'text-accent-green', desc: 'Physical and Human Environments' },
    { name: 'English Language', cambridgeCode: '9093', zimsecCode: '6105', color: 'text-accent-cyan', desc: 'Linguistics and Communication' },
    { name: 'Literature',       cambridgeCode: '9695', zimsecCode: '6106', color: 'text-accent-purple', desc: 'Literary Analysis' },
    { name: 'Divinity',         cambridgeCode: '9011', zimsecCode: '6060', color: 'text-white', desc: 'Theological Studies' },
  ],
};

// <-- Added this missing array that App.tsx relies on!
export const AVAILABLE_SUBJECTS = Object.values(SUBJECT_CATALOG)
  .flat()
  .map(s => s.name);

// Helper: get the syllabus code based on curriculum choice
export function getSubjectCode(subject: SubjectEntry, curriculum: Curriculum): string {
  return curriculum === 'cambridge' ? subject.cambridgeCode : subject.zimsecCode;
}

// Helper: get a subject by name (Added a safety fallback so it never crashes)
export function getSubjectMeta(name: string) {
  const found = Object.values(SUBJECT_CATALOG)
    .flat()
    .find(s => s.name === name);
    
  return found || { 
    name, 
    cambridgeCode: '0000', 
    zimsecCode: '0000', 
    color: 'text-accent-cyan', 
    desc: `${name} Syllabus` 
  };
}