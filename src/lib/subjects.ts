import { MASTER_SYLLABUS } from '../constants';

export const AVAILABLE_SUBJECTS = Object.keys(MASTER_SYLLABUS);

const DESCRIPTIONS: Record<string, string> = {
  Mathematics: 'Advanced calculus and algebraic structures.',
  Chemistry: 'Organic, inorganic and physical chemistry nodes.',
  Physics: 'Quantum mechanics and classical dynamics.',
  Biology: 'Molecular biology and ecosystem analytics.',
};

const COLORS: Record<string, string> = {
  Mathematics: 'text-accent-cyan',
  Chemistry: 'text-accent-purple',
  Physics: 'text-accent-yellow',
  Biology: 'text-accent-green',
};

export function getSubjectMeta(name: string) {
  return {
    desc: DESCRIPTIONS[name] ?? `${name} curriculum nodes for your form level.`,
    color: COLORS[name] ?? 'text-accent-cyan',
  };
}
