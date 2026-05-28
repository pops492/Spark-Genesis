import { Feature } from './types';

export const MASTER_SYLLABUS: Record<string, Record<string, string[]>> = {
  Mathematics: {
    'Form 1': ['Number Systems', 'Basic Algebra', 'Geometry Foundations'],
    'Form 2': ['Linear Equations', 'Angles & Triangles', 'Statistics Intro'],
    'Form 3': ['Quadratic Equations', 'Trigonometry', 'Circle Geometry', 'Variation'],
    'Form 4': ['Matrices', 'Vectors', 'Calculus Basics'],
    'Form 5': ['Further Calculus', 'Probability', 'Complex Numbers'],
    'Form 6': [
      'Differential Equations',
      'Probability Distributions',
      'Numerical Methods',
      'Mechanics 2',
      'Vectors in 3D',
      'Hypothesis Testing',
    ],
  },
  Chemistry: {
    'Form 1': ['States of Matter', 'Atomic Structure Intro', 'Acids & Bases Intro'],
    'Form 2': ['Bonding Basics', 'The Mole', 'Energetics Intro'],
    'Form 3': ['Periodic Table', 'Chemical Bonding', 'Stoichiometry'],
    'Form 4': ['Organic Chemistry', 'Equilibria', 'Electrochemistry'],
    'Form 5': ['Reaction Kinetics', 'Transition Metals', 'Analytical Techniques'],
    'Form 6': ['Thermodynamics', 'Spectroscopy', 'Advanced Organic'],
  },
  Physics: {
    'Form 1': ['Measurement', 'Forces', 'Energy'],
    'Form 2': ['Motion', 'Waves Intro', 'Electricity Intro'],
    'Form 3': ['Moments', 'Pressure', 'Thermal Physics'],
    'Form 4': ['Circular Motion', 'Fields', 'Radioactivity'],
    'Form 5': ['Oscillations', 'Gravitational Fields', 'Capacitors'],
    'Form 6': ['Quantum Physics', 'Medical Physics', 'Astrophysics'],
  },
  Biology: {
    'Form 1': ['Cells', 'Classification', 'Ecology Intro'],
    'Form 2': ['Nutrition', 'Transport', 'Reproduction'],
    'Form 3': ['Enzymes', 'Genetics', 'Ecology'],
    'Form 4': ['Homeostasis', 'Evolution', 'Biotechnology'],
    'Form 5': ['Photosynthesis', 'Respiration', 'Immunity'],
    'Form 6': ['Gene Technology', 'Biodiversity', 'Human Physiology'],
  },
};

export const FEATURE_MATRIX: Feature[] = [
  { id: 1, name: 'Neural Syllabus Tracking', desc: 'Real-time mastery mapping across ZIMSEC forms.' },
  { id: 2, name: 'Class Node Analytics', desc: 'Per-form velocity and diagnostic dashboards.' },
  { id: 3, name: 'Spark AI Tutor', desc: 'Gemini-powered reasoning for any subject node.' },
  { id: 4, name: 'Textbook AI Parser', desc: 'PDF ingestion and revision summary generation.' },
  { id: 5, name: 'Handwriting OCR', desc: 'Digitize and correct handwritten ZIMSEC notes.' },
  { id: 6, name: 'Assignment Terminal', desc: 'Class-wide performance and gap analysis.' },
  { id: 7, name: 'Adaptive Quizzes', desc: 'Difficulty-scaled neural assessments.' },
  { id: 8, name: 'Study Library', desc: '9701 spec nodes with practice drills.' },
  { id: 9, name: 'Misconception Buster', desc: 'AI feedback on common exam traps.' },
  { id: 10, name: 'Expert Strategy Panel', desc: 'Pedagogical interventions from examiner logic.' },
  { id: 11, name: 'Learning Velocity', desc: 'Weekly progress charts from live sync data.' },
  { id: 12, name: 'Mastery Matrix', desc: 'Weak vs mastered topic visualization.' },
];
