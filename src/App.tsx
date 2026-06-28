import React, { useState, useEffect, useMemo } from 'react';
import { 
  Brain, 
  Users, 
  Layers, 
  FileText, 
  PenTool, 
  Sparkles, 
  BookOpen, 
  FlaskConical, 
  LayoutGrid, 
  Power, 
  ChevronRight, 
  ChevronLeft, 
  CloudUpload,
  Search,
  CheckCircle2,
  AlertTriangle,
  BarChart3,
  UserCheck,
  Activity,
  Target,
  ClipboardList,
  Calendar,
  Clock,
  Plus,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend
} from 'recharts';
import { cn } from './lib/utils';
import { Role, User, DashboardAssignment, Classroom } from './types';
import { MASTER_SYLLABUS, FEATURE_MATRIX } from './constants';
import { AVAILABLE_SUBJECTS, getSubjectMeta } from './lib/subjects';
import { SubjectProgressCard } from './components/SubjectProgressCard';
import { SparkAIChat } from './components/SparkAIChat';
import { useTopicProgress } from './hooks/useTopicProgress';
import { isTopicComplete } from './lib/progress';
import {
  fetchProfiles,
  fetchAssignments,
  fetchClasses,
  createClass,
  fetchClassByCode,
  replaceStudentSubjects,
  addStudentSubject,
  fetchStudyNotes,
  fetchTeacherNotes,
  upsertProfile,
  linkStudentToTeacher,
  enrichAssignmentClassStats,
} from './lib/api';
import {
  buildLearningVelocity,
  buildPerformanceTrend,
  computeClassOverview,
  computeMasteryPercent,
  computeStudentMarks,
  getTeacherStudents,
  getStudentsByForm,
  getStudentsInClass,
  topicUnitId,
  type StudentWithMarks,
} from './lib/stats';

// --- Initialization ---
const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY || "" });

const SUBJECT_ICONS: Record<string, typeof Brain> = {
  Mathematics: Brain,
  Chemistry: FlaskConical,
  Physics: Activity,
  Biology: Target,
};

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [view, setView] = useState<'home' | 'login' | 'register' | 'dashboard'>('home');
  const [role, setRole] = useState<Role>('teacher');
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [db, setDb] = useState<User[]>([]);
  const [assignments, setAssignments] = useState<DashboardAssignment[]>([]);
  const [classes, setClasses] = useState<Classroom[]>([]);
  const [dbLoading, setDbLoading] = useState(true);

  const refreshData = async () => {
    const [users, asgn] = await Promise.all([fetchProfiles(), fetchAssignments()]);
    setDb(users);
    setAssignments(asgn);
    const teacherId =
      currentUser?.role === 'teacher' ? currentUser.id : currentUser?.teacherId;
    if (teacherId) {
      setClasses(await fetchClasses(teacherId));
    }
  };

  useEffect(() => {
    Promise.all([fetchProfiles(), fetchAssignments()])
      .then(([users, asgn]) => {
        setDb(users);
        setAssignments(asgn);
      })
      .finally(() => setDbLoading(false));
  }, []);

  useEffect(() => {
    if (!currentUser) {
      setClasses([]);
      return;
    }
    const teacherId =
      currentUser.role === 'teacher' ? currentUser.id : currentUser.teacherId;
    if (teacherId) fetchClasses(teacherId).then(setClasses);
  }, [currentUser]);

  const syncUser = (updated: User) => {
    setCurrentUser(updated);
    setDb((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
  };

  const registerUser = async (
    newUser: User,
    studentSubjects?: { subjectName: string; syllabusCode: string }[],
  ) => {
    if (studentSubjects?.length) {
      newUser.subject = studentSubjects[0].subjectName;
    }
    await upsertProfile(newUser);
    if (newUser.role === 'student' && studentSubjects?.length) {
      const saved = await replaceStudentSubjects(newUser.id, studentSubjects);
      newUser.subjects = saved;
    }
    if (newUser.teacherId) {
      await linkStudentToTeacher(newUser.teacherId, newUser.id);
    }
    await refreshData();
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setView('home');
    setActiveTab('overview');
  };

  return (
    <div className="min-h-screen bg-bg-deep text-text-main font-sans selection:bg-accent-cyan/30">
      <Header currentUser={currentUser} setView={setView} onLogout={handleLogout} />
      
      <main className="pt-20">
        <AnimatePresence mode="wait">
          {view === 'home' && <HomeView key="home" setView={setView} />}
          {view === 'register' && (
            <RegisterView 
              key="register" 
              role={role} 
              setRole={setRole} 
              db={db} 
              onRegister={registerUser}
              setView={setView} 
            />
          )}
          {view === 'login' && (
            <LoginView 
              key="login" 
              db={db} 
              setCurrentUser={setCurrentUser} 
              setView={setView} 
              setActiveTab={setActiveTab}
            />
          )}
          {view === 'dashboard' && currentUser && (
            <DashboardView 
              key="dashboard" 
              user={currentUser} 
              db={db}
              assignments={assignments}
              classes={classes}
              dbLoading={dbLoading}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              onRefresh={refreshData}
              onUpdateUser={syncUser}
              onLogout={handleLogout}
            />
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

// --- Components ---

function Header({ currentUser, setView, onLogout }: { currentUser: User | null, setView: (v: any) => void, onLogout: () => void }) {
  return (
    <header className="fixed top-0 left-0 right-0 h-20 bg-bg-card/80 backdrop-blur-md border-b border-accent-cyan/10 z-50 flex items-center justify-between px-8">
      <div className="flex items-center gap-3 cursor-pointer group" onClick={() => setView('home')}>
        <div className="p-2 bg-accent-cyan/10 rounded-lg group-hover:bg-accent-cyan/20 transition-colors">
          <Brain className="w-8 h-8 text-accent-cyan" />
        </div>
        <h1 className="text-xl font-bold tracking-tighter">
          MINDSPARK<span className="text-accent-cyan">.ULTIMATE</span>
        </h1>
      </div>

      <nav className="flex items-center gap-4">
        {currentUser ? (
          <>
            <span className="text-sm font-medium text-accent-cyan hidden sm:inline">
              {currentUser.name}
            </span>
            <button 
              onClick={() => setView('dashboard')}
              className="px-4 py-2 bg-accent-cyan text-bg-deep text-xs font-bold uppercase tracking-widest rounded hover:bg-accent-cyan/80 transition-all"
            >
              Portal
            </button>
          </>
        ) : (
          <>
            <button 
              onClick={() => setView('login')}
              className="px-4 py-2 text-xs font-bold uppercase tracking-widest hover:text-accent-cyan transition-colors"
            >
              Login
            </button>
            <button 
              onClick={() => setView('register')}
              className="px-4 py-2 bg-accent-cyan text-bg-deep text-xs font-bold uppercase tracking-widest rounded hover:bg-accent-cyan/80 transition-all"
            >
              Join
            </button>
          </>
        )}
      </nav>
    </header>
  );
}

function HomeView({ setView }: { setView: (v: any) => void }) {
  return (
    <motion.section 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="max-w-6xl mx-auto px-8 py-20 text-center"
    >
      <div className="inline-block px-4 py-1.5 mb-8 rounded-full border border-accent-cyan/20 bg-accent-cyan/5">
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-accent-cyan">
          The Infinite Learning Monolith
        </span>
      </div>
      
      <h2 className="text-5xl md:text-7xl font-extrabold mb-8 leading-[1.1]">
        One Core. <span className="text-accent-cyan">Six Forms.</span><br />
        Infinite Potential.
      </h2>
      
      <p className="text-text-slate text-lg max-w-2xl mx-auto mb-12">
        The ultimate AI Learning tool comprehensively built to suit all your educational needs each day.
        Engineered for the ZIMSEC curriculum from Form 1 to Form 6.
      </p>
      
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
        <button 
          onClick={() => setView('register')}
          className="w-full sm:w-auto px-8 py-4 bg-accent-cyan text-bg-deep font-bold uppercase tracking-widest rounded-lg hover:scale-105 transition-all shadow-[0_0_20px_rgba(0,240,255,0.3)]"
        >
          Initialize Protocol
        </button>
        <button 
          onClick={() => setView('login')}
          className="w-full sm:w-auto px-8 py-4 border border-accent-cyan text-accent-cyan font-bold uppercase tracking-widest rounded-lg hover:bg-accent-cyan/5 transition-all"
        >
          Access Portal
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-24">
        {[
          { label: 'Syllabus Nodes', val: 'F1 - F6' },
          { label: 'AI Modules', val: '100+' },
          { label: 'Neural Sync', val: 'Real-time' },
          { label: 'Uptime', val: '100%' },
        ].map((stat, i) => (
          <div key={i} className="p-6 bg-bg-card border border-accent-cyan/10 rounded-xl">
            <div className="text-[10px] font-bold uppercase tracking-widest text-text-slate mb-2">{stat.label}</div>
            <div className="text-3xl font-bold text-white">{stat.val}</div>
          </div>
        ))}
      </div>
    </motion.section>
  );
}

function RegisterView({ role, setRole, db, onRegister, setView }: { 
  role: Role, 
  setRole: (r: Role) => void, 
  db: User[], 
  onRegister: (user: User, subjects?: { subjectName: string; syllabusCode: string }[]) => Promise<void>, 
  setView: (v: any) => void 
}) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    pass: '',
    subject: 'Mathematics',
    code: '',
    form: 'Form 1'
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const [subjectSelections, setSubjectSelections] = useState<
    Record<string, { enabled: boolean; syllabusCode: string }>
  >(() =>
    Object.fromEntries(
      AVAILABLE_SUBJECTS.map((s) => [s, { enabled: false, syllabusCode: '' }]),
    ),
  );

  const toggleSubject = (name: string, enabled: boolean) => {
    setSubjectSelections((prev) => ({
      ...prev,
      [name]: { ...prev[name], enabled },
    }));
  };

  const setSubjectCode = (name: string, syllabusCode: string) => {
    setSubjectSelections((prev) => ({
      ...prev,
      [name]: { ...prev[name], syllabusCode },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;  // ← Safety guard: if already submitting, stop right here!

    setSubmitting(true);
    setSubmitError('');

    try {
      // Check for duplicate email locally
      if (db.find(u => u.email === formData.email)) {
        setSubmitError('An account with this email already exists.');
        setSubmitting(false);
        return;
      }

      const newUser: User = {
        id: Date.now(),
        name: formData.name,
        email: formData.email,
        pass: formData.pass,
        role: role,
        progress: {},
      };

      let studentSubjects: { subjectName: string; syllabusCode: string }[] | undefined;

      if (role === 'teacher') {
        newUser.subject = formData.subject;
        newUser.code = 'ZIM-' + Math.floor(1000 + Math.random() * 8999);
        newUser.students = [];
        alert(`Educator Node Initialized. Classroom Code: ${newUser.code}`);
      } else {
        const accessCode = formData.code.trim().toUpperCase();
        const classroom = await fetchClassByCode(accessCode);

        studentSubjects = Object.entries(subjectSelections)
          .filter(([, v]) => v.enabled)
          .map(([subjectName, v]) => ({
            subjectName,
            syllabusCode: v.syllabusCode.trim(),
          }));

        if (classroom) {
          newUser.teacherId = classroom.teacherId;
          newUser.form = classroom.formLevel;
          if (!studentSubjects.some((s) => s.subjectName === classroom.name)) {
            studentSubjects.push({
              subjectName: classroom.name,
              syllabusCode: accessCode || classroom.code,
            });
          }
        } else {
          newUser.form = formData.form;
          const teacher = db.find(u => u.role === 'teacher' && u.code === accessCode);
          if (teacher) {
            newUser.teacherId = teacher.id;
          } else if (accessCode) {
            alert("Class or teacher code not found. You can still register with your selected subjects.");
          }
        }

        if (studentSubjects.length === 0) {
          alert("Please select at least one subject for your combination.");
          setSubmitting(false);
          return;
        }

        newUser.subject = studentSubjects[0].subjectName;
      }

      // Call your registration function with the complete User object
      await onRegister(newUser, studentSubjects);

      // If successful, take them back to the login view
      setView('login');
    } catch (err: any) {
      setSubmitError(err.message ?? 'Registration failed. Please try again.');
    } finally {
      setSubmitting(false);  // ← Turn off the lock when completely finished
    }
  };



  return (
    <motion.section 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className={cn(
        "mx-auto px-8 py-12",
        role === 'student' ? "max-w-lg" : "max-w-md",
      )}
    >
      <div className="bg-bg-card border border-accent-cyan/20 p-8 rounded-2xl shadow-2xl">
        <h2 className="text-2xl font-bold text-center mb-2">Create Neural Identity</h2>
        <p className="text-text-slate text-center text-sm mb-8">Select your role to begin synchronization.</p>
        
        <div className="flex bg-bg-deep p-1 rounded-lg mb-8 border border-accent-cyan/10">
          <button 
            onClick={() => setRole('teacher')}
            className={cn(
              "flex-1 py-2 text-xs font-bold uppercase tracking-widest rounded-md transition-all",
              role === 'teacher' ? "bg-accent-cyan text-bg-deep" : "text-text-slate hover:text-white"
            )}
          >
            Educator
          </button>
          <button 
            onClick={() => setRole('student')}
            className={cn(
              "flex-1 py-2 text-xs font-bold uppercase tracking-widest rounded-md transition-all",
              role === 'student' ? "bg-accent-cyan text-bg-deep" : "text-text-slate hover:text-white"
            )}
          >
            Learner
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-accent-cyan mb-1.5">Full Name</label>
            <input 
              type="text" 
              required
              className="w-full bg-bg-light border border-accent-cyan/10 rounded-lg p-3 text-white focus:border-accent-cyan outline-none transition-all"
              placeholder="Enter full name"
              value={formData.name}
              onChange={e => setFormData({...formData, name: e.target.value})}
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-accent-cyan mb-1.5">Email Address</label>
            <input 
              type="email" 
              required
              className="w-full bg-bg-light border border-accent-cyan/10 rounded-lg p-3 text-white focus:border-accent-cyan outline-none transition-all"
              placeholder="email@address.com"
              value={formData.email}
              onChange={e => setFormData({...formData, email: e.target.value})}
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-accent-cyan mb-1.5">Security Token</label>
            <input 
              type="password" 
              required
              className="w-full bg-bg-light border border-accent-cyan/10 rounded-lg p-3 text-white focus:border-accent-cyan outline-none transition-all"
              placeholder="••••••••"
              value={formData.pass}
              onChange={e => setFormData({...formData, pass: e.target.value})}
            />
          </div>

          {role === 'teacher' ? (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-accent-cyan mb-1.5">Primary Discipline</label>
              <select 
                className="w-full bg-bg-light border border-accent-cyan/10 rounded-lg p-3 text-white focus:border-accent-cyan outline-none transition-all appearance-none"
                value={formData.subject}
                onChange={e => setFormData({...formData, subject: e.target.value})}
              >
                {Object.keys(MASTER_SYLLABUS).map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-accent-cyan mb-1.5">Class Access Code (ZIM-XXXX)</label>
                <input 
                  type="text" 
                  className="w-full bg-bg-light border border-accent-cyan/10 rounded-lg p-3 text-white focus:border-accent-cyan outline-none transition-all"
                  placeholder="ZIM-XXXX"
                  value={formData.code}
                  onChange={e => setFormData({...formData, code: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-accent-cyan mb-1.5">Current Form</label>
                <select 
                  className="w-full bg-bg-light border border-accent-cyan/10 rounded-lg p-3 text-white focus:border-accent-cyan outline-none transition-all appearance-none"
                  value={formData.form}
                  onChange={e => setFormData({...formData, form: e.target.value})}
                >
                  {FORM_LEVEL_OPTIONS.map(f => <option key={f} value={f}>{f}</option>)}
                </select>
              </div>

              <div className="pt-2">
                <label className="block text-[10px] font-bold uppercase tracking-widest text-accent-cyan mb-3">
                  Subject Combination
                </label>
                <p className="text-[11px] text-text-slate mb-4 leading-relaxed">
                  Select every subject you take and enter its syllabus / exam code (e.g. 9709, 9701).
                </p>
                <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                  {AVAILABLE_SUBJECTS.map((subjectName) => {
                    const sel = subjectSelections[subjectName];
                    return (
                      <div
                        key={subjectName}
                        className={cn(
                          "rounded-xl border p-3 transition-all",
                          sel.enabled
                            ? "border-accent-cyan/40 bg-accent-cyan/5"
                            : "border-accent-cyan/10 bg-bg-light",
                        )}
                      >
                        <label className="flex items-center gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={sel.enabled}
                            onChange={(e) => toggleSubject(subjectName, e.target.checked)}
                            className="w-4 h-4 rounded border-accent-cyan/30 bg-bg-deep text-accent-cyan focus:ring-accent-cyan"
                          />
                          <span className="text-sm font-semibold text-white">{subjectName}</span>
                        </label>
                        {sel.enabled && (
                          <input
                            type="text"
                            placeholder="Syllabus code (e.g. 9709)"
                            value={sel.syllabusCode}
                            onChange={(e) => setSubjectCode(subjectName, e.target.value)}
                            className="mt-3 w-full bg-bg-deep border border-accent-cyan/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-text-slate/50 focus:border-accent-cyan outline-none transition-all"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          
          <button
            type="submit"
            disabled={submitting}
            className={cn(
              'w-full py-4 bg-accent-cyan text-bg-deep font-bold rounded-xl transition-all',
              submitting && 'opacity-60 cursor-not-allowed'  // Makes the button look faded when clicked
            )}
          >
            {/* Changes the button text from "Initialize Profile" to "Initializing..." dynamically */}
            {submitting ? 'Initializing...' : 'Initialize Profile'}
          </button>

          {/* If an error happens, this prints it cleanly below the button */}
          {submitError && (
            <p className="text-accent-red text-sm text-center mt-2">{submitError}</p>
          )}
        </form>
      </div>
    </motion.section>
  );
}

function LoginView({ 
  db, 
  setCurrentUser, 
  setView, 
  setActiveTab 
}: { 
  db: User[], 
  setCurrentUser: (u: User) => void, 
  setView: (v: any) => void,
  setActiveTab: (t: string) => void
}) {
  // ... rest of your component
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const u = db.find(user => user.email === email && user.pass === pass);
    if (u) {
      setCurrentUser({ ...u, subjects: u.subjects ?? [] });
      // For teachers, default to 'students' since 'overview' (Neutral Hub) is removed
      setActiveTab(u.role === 'teacher' ? 'students' : 'overview');
      setView('dashboard');
    } else {
      alert("Authorization Failed: Credential Mismatch.");
    }
  };

  return (
    <motion.section 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="max-w-md mx-auto px-8 py-20"
    >
      <div className="bg-bg-card border border-accent-cyan/20 p-8 rounded-2xl shadow-2xl">
        <h2 className="text-2xl font-bold text-center mb-8">Authorized Entry</h2>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-accent-cyan mb-1.5">Email</label>
            <input 
              type="email" 
              required
              className="w-full bg-bg-light border border-accent-cyan/10 rounded-lg p-3 text-white focus:border-accent-cyan outline-none transition-all"
              value={email}
              onChange={e => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-accent-cyan mb-1.5">Password</label>
            <input 
              type="password" 
              required
              className="w-full bg-bg-light border border-accent-cyan/10 rounded-lg p-3 text-white focus:border-accent-cyan outline-none transition-all"
              value={pass}
              onChange={e => setPass(e.target.value)}
            />
          </div>
          <button 
            type="submit"
            className="w-full py-4 bg-accent-cyan text-bg-deep font-bold uppercase tracking-widest rounded-lg hover:bg-accent-cyan/80 transition-all mt-4"
          >
            Authorize Access
          </button>
        </form>
      </div>
    </motion.section>
  );
}

function DashboardView({ user, db, assignments, classes, dbLoading, activeTab, setActiveTab, onRefresh, onUpdateUser, onLogout }: { 
  user: User, 
  db: User[], 
  assignments: DashboardAssignment[],
  classes: Classroom[],
  dbLoading: boolean,
  activeTab: string,
  setActiveTab: (t: string) => void,
  onRefresh: () => Promise<void>,
  onUpdateUser: (user: User) => void,
  onLogout: () => void
}) {
  const [isClassNodesOpen, setIsClassNodesOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  const sidebarItems = useMemo(() => {
    if (user.role === 'teacher') {
      return [
        {
          id: 'students',
          label: 'My Classes',
          icon: Users,
          subItems: classes.map((c) => ({
            id: c.id,
            label: `${c.name} · ${c.formLevel}`,
          })),
        },
        { id: 'syllabus', label: 'Mastery Matrix', icon: Layers },
        { id: 'assignments', label: 'Assignments/Tests', icon: ClipboardList },
        { id: 'textbook', label: 'Textbook AI', icon: FileText },
        { id: 'ocr', label: 'Handwriting OCR', icon: PenTool },
        { id: 'spark', label: 'Spark AI', icon: Sparkles },
        { id: 'features', label: '100+ Features', icon: LayoutGrid },
      ];
    } else {
      return [
        { id: 'overview', label: 'Subject Combination', icon: LayoutGrid },
        { id: 'syllabus', label: 'Mastery Matrix', icon: Layers },
        { id: 'textbook', label: 'Textbook AI', icon: FileText },
        { id: 'ocr', label: 'Handwriting OCR', icon: PenTool },
        { id: 'spark', label: 'Spark AI', icon: Sparkles },
        { id: 'library', label: 'Study Library', icon: BookOpen },
        { id: 'assignments', label: 'Assignments/Tests', icon: ClipboardList },
        { id: 'quiz', label: 'Neural Quizzes', icon: FlaskConical },
        { id: 'features', label: '100+ Features', icon: LayoutGrid },
      ];
    }
  }, [user.role, classes]);

  return (
    <div className="max-w-7xl mx-auto px-8 pb-20">
      <div className="flex flex-col lg:flex-row gap-8">
        {/* Sidebar */}
        <motion.aside 
          animate={{ width: isCollapsed ? 80 : 280 }}
          className="bg-bg-card border border-accent-cyan/10 rounded-2xl p-4 h-fit sticky top-28 transition-all overflow-hidden"
        >
          <div className="flex justify-end mb-4">
            <button 
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="p-2 rounded-lg bg-white/5 text-text-slate hover:text-accent-cyan transition-colors"
            >
              {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          <div className={cn("text-center mb-8 pb-8 border-b border-accent-cyan/10", isCollapsed && "pb-4")}>
            <div className={cn(
              "bg-bg-bright border-2 border-accent-cyan rounded-full mx-auto flex items-center justify-center text-accent-cyan transition-all shadow-[0_0_15px_rgba(0,240,255,0.2)]",
              isCollapsed ? "w-10 h-10" : "w-16 h-16 mb-4"
            )}>
              {user.role === 'teacher' ? <UserCheck className={isCollapsed ? "w-5 h-5" : "w-8 h-8"} /> : <Users className={isCollapsed ? "w-5 h-5" : "w-8 h-8"} />}
            </div>
            {!isCollapsed && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <h4 className="font-bold text-white truncate px-2">{user.name}</h4>
                <div className="text-[10px] font-bold uppercase tracking-widest text-accent-cyan mt-1">
                  {user.role === 'teacher' ? '⚡ Educator Node' : '🎓 Learner Node'}
                </div>
              </motion.div>
            )}
          </div>

          {!isCollapsed && (
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-text-slate mb-4 ml-2">Core Interface</div>
          )}
          
          <nav className="space-y-1">
            {sidebarItems.map(item => (
              <div key={item.id}>
                <button 
                  onClick={() => {
                    if (item.id === 'students' && user.role === 'teacher') {
                      setIsClassNodesOpen(!isClassNodesOpen);
                    }
                    setActiveTab(item.id);
                  }}
                  title={isCollapsed ? item.label : ""}
                  className={cn(
                    "w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold transition-all",
                    activeTab === item.id ? "bg-accent-cyan/10 text-accent-cyan" : "text-text-slate hover:text-white hover:bg-white/5",
                    isCollapsed && "justify-center px-0"
                  )}
                >
                  <item.icon className="w-4 h-4 shrink-0" />
                  {!isCollapsed && (
                    <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="truncate">
                      {item.label}
                    </motion.span>
                  )}
                  {item.subItems && !isCollapsed && (
                    <motion.div 
                      animate={{ rotate: isClassNodesOpen ? 90 : 0 }}
                      className="ml-auto"
                    >
                      <ChevronRight className="w-3 h-3" />
                    </motion.div>
                  )}
                </button>
                
                {item.subItems && isClassNodesOpen && !isCollapsed && (
                  <motion.div 
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    className="ml-9 mt-1 space-y-1 overflow-hidden"
                  >
                    {item.subItems.map((sub) => (
                      <button 
                        key={sub.id}
                        onClick={() => setActiveTab(`class-${sub.id}`)}
                        className={cn(
                          "w-full text-left px-4 py-2 text-xs font-medium rounded-md transition-all truncate",
                          activeTab === `class-${sub.id}` ? "text-accent-cyan bg-accent-cyan/5" : "text-text-slate hover:text-white"
                        )}
                      >
                        {sub.label}
                      </button>
                    ))}
                  </motion.div>
                )}
              </div>
            ))}
            
            <button 
              onClick={onLogout}
              title={isCollapsed ? "Terminate Session" : ""}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold text-accent-red hover:bg-accent-red/5 transition-all mt-8",
                isCollapsed && "justify-center px-0"
              )}
            >
              <Power className="w-4 h-4 shrink-0" />
              {!isCollapsed && (
                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  Terminate Session
                </motion.span>
              )}
            </button>
          </nav>
        </motion.aside>

        {/* Main Content */}
        <div className="flex-1 bg-bg-card border border-accent-cyan/10 rounded-2xl p-8 min-h-[600px]">
          {dbLoading ? (
            <div className="flex items-center justify-center h-full min-h-[400px] text-accent-cyan font-mono text-xs animate-pulse">
              {">"} SYNCING NEURAL DATABASE...
            </div>
          ) : (
          <AnimatePresence mode="wait">
            {activeTab === 'overview' && (
              <OverviewTab key="overview" user={user} db={db} onUpdateUser={onUpdateUser} />
            )}
            {activeTab === 'students' && (
              <ClassNodesOverviewTab
                key="students"
                setActiveTab={setActiveTab}
                user={user}
                db={db}
                classes={classes}
                onRefresh={onRefresh}
              />
            )}
            {activeTab.startsWith('class-') && (
              <ClassNodeTab
                key={activeTab}
                classKey={activeTab.slice('class-'.length)}
                user={user}
                db={db}
                classes={classes}
              />
            )}
            {activeTab === 'syllabus' && (
              <SyllabusTab key="syllabus" user={user} db={db} onUpdateUser={onUpdateUser} />
            )}
            {activeTab === 'library' && <LibraryTab key="library" user={user} />}
            {activeTab === 'assignments' && <AssignmentsTab key="assignments" user={user} db={db} assignments={assignments} />}
            {activeTab === 'quiz' && <QuizTab key="quiz" />}
            {activeTab === 'textbook' && <TextbookTab key="textbook" />}
            {activeTab === 'ocr' && <OCRTab key="ocr" />}
            {activeTab === 'spark' && <SparkAIChat key="spark" user={user} />}
            {activeTab === 'features' && <FeaturesTab key="features" />}
            {/* Other tabs would be implemented similarly */}
          </AnimatePresence>
          )}
        </div>
      </div>
    </div>
  );
}

// --- Tab Components ---

function OverviewTab({
  user,
  db,
  onUpdateUser,
}: {
  user: User;
  db: User[];
  onUpdateUser: (user: User) => void;
}) {
  const sub = user.subject || 'Mathematics';
  const form = user.form || 'Form 1';
  const progressPerc = computeMasteryPercent(user, sub, form);
  const myStudents = getTeacherStudents(db, user);
  const myStudentsCount = myStudents.length;
  const data = buildLearningVelocity(myStudents);

  if (user.role === 'student') {
    return (
      <StudentSubjectsDashboard user={user} onUpdateUser={onUpdateUser} />
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <h2 className="text-2xl font-bold mb-2">Neural Hub Overview</h2>
      <p className="text-text-slate text-sm">System Status: <span className="text-accent-green font-bold">ACTIVE</span> | Sync Mode: Cloud-Hybrid</p>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8">
        <StatCard label="Course Mastery" val={`${progressPerc}%`} />
        <StatCard label="Sync Nodes" val={user.role === 'teacher' ? myStudentsCount.toString() : 'Linked'} />
        <StatCard label="Form Level" val={form.split(' ')[1]} />
        <StatCard label="Active Nodes" val={String(Object.values(user.progress).filter(Boolean).length)} />
      </div>

      <div className="mt-12 p-6 bg-bg-light rounded-xl border border-accent-cyan/10">
        <div className="flex items-center gap-2 mb-6">
          <BarChart3 className="w-5 h-5 text-accent-cyan" />
          <h3 className="font-bold">Learning Velocity</h3>
        </div>
        <div className="h-[200px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1d2e4a" vertical={false} />
              <XAxis dataKey="name" stroke="#7a8a9e" fontSize={10} tickLine={false} axisLine={false} />
              <YAxis stroke="#7a8a9e" fontSize={10} tickLine={false} axisLine={false} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#081222', border: '1px solid rgba(0,240,255,0.1)', borderRadius: '8px' }}
                itemStyle={{ color: '#00f0ff' }}
              />
              <Line type="monotone" dataKey="val" stroke="#00f0ff" strokeWidth={2} dot={{ fill: '#00f0ff' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </motion.div>
  );
}

const FORM_LEVEL_OPTIONS = ['Form 1', 'Form 2', 'Form 3', 'Form 4', 'Form 5', 'Form 6'];

function StudentSubjectsDashboard({
  user,
  onUpdateUser,
}: {
  user: User;
  onUpdateUser: (user: User) => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState(AVAILABLE_SUBJECTS[0]);
  const [syllabusCode, setSyllabusCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { toggleTopic, togglingTopic } = useTopicProgress(user, onUpdateUser);

  const enrolled = new Set((user.subjects ?? []).map((s) => s.subjectName));
  const availableToAdd = AVAILABLE_SUBJECTS.filter((s) => !enrolled.has(s));
  const subjectEntries = user.subjects ?? [];

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubject) return;
    setSubmitting(true);
    const added = await addStudentSubject(user.id, selectedSubject, syllabusCode);
    setSubmitting(false);
    if (!added) {
      alert('Could not add subject. It may already be on your profile.');
      return;
    }
    onUpdateUser({
      ...user,
      subjects: [...(user.subjects ?? []), added],
      subject: user.subject ?? added.subjectName,
    });
    setSyllabusCode('');
    setModalOpen(false);
    if (availableToAdd.length > 1) {
      setSelectedSubject(availableToAdd.find((s) => s !== selectedSubject) ?? availableToAdd[0]);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-8">
        <div>
          <h2 className="text-2xl font-bold mb-2">Subject Combination</h2>
          <p className="text-text-slate text-sm">
            Your enrolled subjects and syllabus codes for the current academic cycle.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (availableToAdd.length === 0) {
              alert('You are already enrolled in all available subjects.');
              return;
            }
            setSelectedSubject(availableToAdd[0]);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-accent-cyan text-bg-deep text-[11px] font-bold uppercase tracking-widest shadow-[0_0_24px_rgba(0,240,255,0.35)] hover:shadow-[0_0_32px_rgba(0,240,255,0.5)] hover:scale-[1.02] active:scale-[0.98] transition-all shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          Add Subject
        </button>
      </div>

      {subjectEntries.length === 0 ? (
        <div className="text-center py-16 px-6 bg-bg-light border border-dashed border-accent-cyan/20 rounded-2xl">
          <Layers className="w-10 h-10 text-accent-cyan/40 mx-auto mb-4" />
          <p className="text-text-slate text-sm mb-6">
            No subjects linked yet. Add your first subject to start tracking mastery nodes.
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-accent-cyan/30 text-accent-cyan text-[10px] font-bold uppercase tracking-widest hover:bg-accent-cyan/10 transition-all"
          >
            <Plus className="w-4 h-4" />
            Add Subject
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {subjectEntries.map((entry) => {
            const meta = getSubjectMeta(entry.subjectName);
            return (
              <SubjectProgressCard
                key={entry.id}
                user={user}
                subjectName={entry.subjectName}
                syllabusCode={entry.syllabusCode}
                color={meta.color || 'text-accent-cyan'}
                icon={SUBJECT_ICONS[entry.subjectName] ?? Brain}
                description={meta.desc}
                onToggleTopic={toggleTopic}
                togglingTopic={togglingTopic}
              />
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {modalOpen && availableToAdd.length > 0 && (
          <>
            <motion.button
              type="button"
              aria-label="Close dialog"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] bg-bg-deep/80 backdrop-blur-sm"
              onClick={() => !submitting && setModalOpen(false)}
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="add-subject-title"
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              className="fixed left-1/2 top-1/2 z-[101] w-full max-w-md -translate-x-1/2 -translate-y-1/2 mx-4 bg-bg-card border border-accent-cyan/20 rounded-2xl p-8 shadow-[0_0_60px_rgba(0,240,255,0.12)]"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 id="add-subject-title" className="text-lg font-bold text-white">
                  Add Subject
                </h3>
                <button
                  type="button"
                  onClick={() => !submitting && setModalOpen(false)}
                  className="p-2 rounded-lg text-text-slate hover:text-white hover:bg-white/5 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleAddSubject} className="space-y-5">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-accent-cyan mb-1.5">
                    Subject
                  </label>
                  <select
                    value={selectedSubject}
                    onChange={(e) => setSelectedSubject(e.target.value)}
                    className="w-full bg-bg-light border border-accent-cyan/10 rounded-lg p-3 text-white focus:border-accent-cyan outline-none transition-all appearance-none"
                  >
                    {availableToAdd.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-accent-cyan mb-1.5">
                    Syllabus / Exam Code
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 9709, 9702"
                    value={syllabusCode}
                    onChange={(e) => setSyllabusCode(e.target.value)}
                    className="w-full bg-bg-light border border-accent-cyan/10 rounded-lg p-3 text-white placeholder:text-text-slate/50 focus:border-accent-cyan outline-none transition-all"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 bg-accent-cyan text-bg-deep font-bold uppercase tracking-widest rounded-xl hover:bg-accent-cyan/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  {submitting ? 'Saving...' : 'Add to Profile'}
                </button>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function ClassNodesOverviewTab({
  setActiveTab,
  user,
  db,
  classes,
  onRefresh,
}: {
  setActiveTab: (t: string) => void;
  user: User;
  db: User[];
  classes: Classroom[];
  onRefresh: () => Promise<void>;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [className, setClassName] = useState('');
  const [formLevel, setFormLevel] = useState('Form 3');
  const [submitting, setSubmitting] = useState(false);

  const cards = classes.map((c) => computeClassOverview(db, user, c));

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!className.trim()) return;
    setSubmitting(true);
    const created = await createClass(user.id, className, formLevel);
    setSubmitting(false);
    if (!created) {
      alert('Could not create class. Check your Supabase connection and classes table.');
      return;
    }
    setClassName('');
    setFormLevel('Form 3');
    setModalOpen(false);
    await onRefresh();
    alert(`Class created! Share this access code with students: ${created.code}`);
  };

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-8">
        <div>
          <h2 className="text-2xl font-bold mb-2">My Classes</h2>
          <p className="text-text-slate text-sm">
            Manage your classrooms, access codes, and class analytics.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-accent-cyan text-bg-deep text-[11px] font-bold uppercase tracking-widest shadow-[0_0_24px_rgba(0,240,255,0.35)] hover:shadow-[0_0_32px_rgba(0,240,255,0.5)] hover:scale-[1.02] active:scale-[0.98] transition-all shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          Create New Class
        </button>
      </div>

      {cards.length === 0 ? (
        <div className="text-center py-16 px-6 bg-bg-light border border-dashed border-accent-cyan/20 rounded-2xl">
          <Users className="w-10 h-10 text-accent-cyan/40 mx-auto mb-4" />
          <p className="text-text-slate text-sm mb-6">No classes yet. Create your first classroom to get a ZIM access code.</p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-accent-cyan/30 text-accent-cyan text-[10px] font-bold uppercase tracking-widest hover:bg-accent-cyan/10 transition-all"
          >
            <Plus className="w-4 h-4" />
            Create New Class
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {cards.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => setActiveTab(`class-${card.id}`)}
              className="group bg-bg-light border border-accent-cyan/10 p-6 rounded-2xl hover:border-accent-cyan/40 hover:bg-accent-cyan/5 transition-all text-left"
            >
              <div className={`text-xl font-bold mb-1 ${card.color}`}>{card.label}</div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-text-slate mb-4">
                {card.subtitle}
              </div>
              <div className="inline-block px-2.5 py-1 mb-4 rounded-md bg-bg-deep border border-accent-cyan/20 font-mono text-xs text-accent-cyan">
                {card.code}
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-text-slate uppercase tracking-widest">Linked Nodes</span>
                  <span className="text-white font-bold">{card.students}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-text-slate uppercase tracking-widest">Avg Velocity</span>
                  <span className="text-white font-bold">{card.performance}</span>
                </div>
              </div>
              <div className="mt-6 flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-accent-cyan opacity-0 group-hover:opacity-100 transition-opacity">
                Access Node <ChevronRight className="w-3 h-3" />
              </div>
            </button>
          ))}
        </div>
      )}

      <AnimatePresence>
        {modalOpen && (
          <>
            <motion.button
              type="button"
              aria-label="Close dialog"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] bg-bg-deep/80 backdrop-blur-sm"
              onClick={() => !submitting && setModalOpen(false)}
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="create-class-title"
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              className="fixed left-1/2 top-1/2 z-[101] w-full max-w-md -translate-x-1/2 -translate-y-1/2 mx-4 bg-bg-card border border-accent-cyan/20 rounded-2xl p-8 shadow-[0_0_60px_rgba(0,240,255,0.12)]"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 id="create-class-title" className="text-lg font-bold text-white">
                  Create New Class
                </h3>
                <button
                  type="button"
                  onClick={() => !submitting && setModalOpen(false)}
                  className="p-2 rounded-lg text-text-slate hover:text-white hover:bg-white/5 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreate} className="space-y-5">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-accent-cyan mb-1.5">
                    Class Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Mathematics"
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    className="w-full bg-bg-light border border-accent-cyan/10 rounded-lg p-3 text-white placeholder:text-text-slate/50 focus:border-accent-cyan outline-none transition-all"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-accent-cyan mb-1.5">
                    Form Level
                  </label>
                  <select
                    value={formLevel}
                    onChange={(e) => setFormLevel(e.target.value)}
                    className="w-full bg-bg-light border border-accent-cyan/10 rounded-lg p-3 text-white focus:border-accent-cyan outline-none transition-all appearance-none"
                  >
                    {FORM_LEVEL_OPTIONS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="text-[10px] text-text-slate leading-relaxed">
                  A unique <span className="text-accent-cyan font-mono">ZIM-XXXX</span> access code will be generated for students to join this class.
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 bg-accent-cyan text-bg-deep font-bold uppercase tracking-widest rounded-xl hover:bg-accent-cyan/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  {submitting ? 'Creating...' : 'Create Class'}
                </button>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function StudentDiagnosticView({ student, onBack }: { student: StudentWithMarks, onBack: () => void }) {
  const [activeDiagTab, setActiveDiagTab] = useState<'performance' | 'diagnostic' | 'expert'>('performance');

  const performanceData = buildPerformanceTrend(student);
  const readinessScore = Math.min(100, student.avgMark + Math.round((student.potentialMark - student.avgMark) * 0.5));

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }} 
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="space-y-6"
    >
      <div className="flex items-center justify-between mb-6">
        <button 
          onClick={onBack}
          className="flex items-center gap-2 text-accent-cyan hover:text-accent-cyan/80 transition-all text-sm font-bold uppercase tracking-widest"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Class Node
        </button>
        <div className="flex gap-2">
          {['performance', 'diagnostic', 'expert'].map((t) => (
            <button
              key={t}
              onClick={() => setActiveDiagTab(t as any)}
              className={cn(
                "px-4 py-2 text-[10px] font-bold uppercase tracking-widest rounded-lg transition-all border",
                activeDiagTab === t 
                  ? "bg-accent-cyan/10 border-accent-cyan text-accent-cyan" 
                  : "border-accent-cyan/10 text-text-slate hover:text-white"
              )}
            >
              {t === 'performance' ? 'Performance' : t === 'diagnostic' ? 'AI Diagnostic' : 'Expert Advice'}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {activeDiagTab === 'performance' && (
          <motion.div 
            key="perf"
            initial={{ opacity: 0, y: 10 }} 
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="grid grid-cols-1 lg:grid-cols-3 gap-6"
          >
            <div className="lg:col-span-2 bg-bg-light p-6 rounded-xl border border-accent-cyan/10">
              <div className="flex items-center gap-2 mb-6">
                <Activity className="w-5 h-5 text-accent-cyan" />
                <h3 className="font-bold uppercase tracking-widest text-xs">Retention Velocity</h3>
              </div>
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={performanceData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1d2e4a" vertical={false} />
                    <XAxis dataKey="name" stroke="#7a8a9e" fontSize={10} tickLine={false} axisLine={false} />
                    <YAxis stroke="#7a8a9e" fontSize={10} tickLine={false} axisLine={false} domain={[0, 100]} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#081222', border: '1px solid rgba(0,240,255,0.1)', borderRadius: '8px' }}
                      itemStyle={{ color: '#00f0ff' }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="score" 
                      stroke="#00f0ff" 
                      strokeWidth={3} 
                      dot={{ fill: '#bc13fe', r: 6, strokeWidth: 0 }} 
                      activeDot={{ r: 8, strokeWidth: 0 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="bg-bg-light p-8 rounded-xl border border-accent-cyan/20 flex flex-col items-center justify-center text-center">
              <span className="text-[10px] font-bold uppercase tracking-widest text-accent-cyan mb-4">Exam Readiness Score</span>
              <h1 className="text-7xl font-bold text-accent-cyan mb-6">{readinessScore}%</h1>
              <button 
                onClick={() => alert('Full PDF Report Generated')}
                className="w-full py-3 bg-accent-cyan text-bg-deep font-bold uppercase tracking-widest rounded-lg hover:shadow-[0_0_20px_rgba(0,255,242,0.4)] transition-all"
              >
                Export to Headmaster
              </button>
            </div>
          </motion.div>
        )}

        {activeDiagTab === 'diagnostic' && (
          <motion.div 
            key="diag"
            initial={{ opacity: 0, y: 10 }} 
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            <h2 className="text-xl font-bold">Paper 9701/21 Diagnostic</h2>
            <div className="bg-bg-light p-6 rounded-xl border border-accent-cyan/10">
              <h4 className="text-accent-purple font-bold uppercase tracking-widest text-xs mb-4">Critical Concept Failures</h4>
              <div className="space-y-6">
                <div>
                  <p className="font-bold text-white mb-2">Q1(b): Electronic Configuration of Tellurium</p>
                  <p className="text-sm text-text-slate leading-relaxed">
                    {student.name} correctly identified the Group (16), but failed to explain why the atomic radius increases. He confused shielding with nuclear charge dominance.
                  </p>
                </div>
                <div className="h-px bg-accent-cyan/5" />
                <div>
                  <p className="font-bold text-white mb-2">Q2(a): Enthalpy of Formation (ΔHf)</p>
                  <p className="text-sm text-text-slate leading-relaxed">
                    Calculation error in Hess's Cycle. Misinterpreted the direction of the arrow for the combustion of Sulfur.
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {activeDiagTab === 'expert' && (
          <motion.div 
            key="expert"
            initial={{ opacity: 0, y: 10 }} 
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            <h2 className="text-xl font-bold text-accent-cyan">Teacher Strategy Panel</h2>
            <p className="text-text-slate text-sm">Pedagogical interventions suggested by senior examiners.</p>

            <div className="bg-accent-yellow/5 border-l-4 border-accent-yellow p-6 rounded-r-xl">
              <div className="flex items-center gap-2 text-accent-yellow font-bold uppercase tracking-widest text-[10px] mb-4">
                <Brain className="w-4 h-4" />
                Senior Examiner Advice
              </div>
              <p className="font-bold text-white mb-2">The Issue: Sign confusion in Energetics (Q2)</p>
              <p className="text-sm text-text-slate italic leading-relaxed mb-4">
                "{student.name} is treating Hess's Law as a formula rather than a path. Experts suggest moving away from ΔH = ΣProd - ΣReact and instead using the 'Energy Cycle Diagram' approach. If he visualizes the energy level, he won't get the signs reversed."
              </p>
              <button 
                className="px-4 py-2 bg-accent-cyan text-bg-deep font-bold uppercase tracking-widest text-[10px] rounded hover:shadow-[0_0_15px_rgba(0,255,242,0.3)] transition-all"
                onClick={(e) => {
                  const btn = e.currentTarget;
                  btn.innerText = 'SENT TO STUDENT';
                  btn.style.opacity = '0.5';
                }}
              >
                Send Visual Aid to {student.name.split(' ')[0]}
              </button>
            </div>

            <div className="bg-accent-purple/5 border-l-4 border-accent-purple p-6 rounded-r-xl">
              <div className="flex items-center gap-2 text-accent-purple font-bold uppercase tracking-widest text-[10px] mb-4">
                <Target className="w-4 h-4" />
                Subject Specialist Tip
              </div>
              <p className="font-bold text-white mb-2">The Issue: Periodicity Trends (Q1)</p>
              <p className="text-sm text-text-slate italic leading-relaxed mb-4">
                "The student understands the concept but lacks the specific 'Cambridge Keywords'. He must mention 'Effective Nuclear Charge' and 'Shielding Effect' in the same sentence to secure the mark. Use the 'Keyword Scaffolding' worksheet."
              </p>
              <button 
                className="px-4 py-2 bg-accent-cyan text-bg-deep font-bold uppercase tracking-widest text-[10px] rounded hover:shadow-[0_0_15px_rgba(0,255,242,0.3)] transition-all"
                onClick={() => alert('Worksheet Shared')}
              >
                Assign Keyword Drill
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function ClassNodeTab({
  classKey,
  user,
  db,
  classes,
}: {
  classKey: string;
  user: User;
  db: User[];
  classes: Classroom[];
}) {
  const [selectedStudent, setSelectedStudent] = useState<StudentWithMarks | null>(null);
  const classroom = classes.find((c) => c.id === classKey);
  const myStudents = classroom
    ? getStudentsInClass(db, user, classroom)
    : getStudentsByForm(db, user, classKey);
  const studentData = myStudents.map((s) =>
    computeStudentMarks(
      classroom ? { ...s, subject: classroom.name, form: classroom.formLevel } : s,
    ),
  );
  const formLabel = classroom
    ? `${classroom.name} · ${classroom.formLevel}`
    : classKey.charAt(0).toUpperCase() + classKey.slice(1);

  if (selectedStudent) {
    return <StudentDiagnosticView student={selectedStudent} onBack={() => setSelectedStudent(null)} />;
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <h2 className="text-2xl font-bold mb-2">{formLabel} Nodes</h2>
      <p className="text-text-slate text-sm mb-8">Dedicated analytics for your {formLabel} class.</p>

      {/* Student Marks Table */}
      <div className="bg-bg-light rounded-xl border border-accent-cyan/10 overflow-hidden mb-8">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-bg-bright/50 border-b border-accent-cyan/10">
              <th className="p-4 text-[10px] font-bold uppercase tracking-widest text-accent-cyan">Student Name</th>
              <th className="p-4 text-[10px] font-bold uppercase tracking-widest text-accent-cyan">Average Mark</th>
              <th className="p-4 text-[10px] font-bold uppercase tracking-widest text-accent-cyan">Potential Mark</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-accent-cyan/5">
            {studentData.length > 0 ? studentData.map(s => (
              <tr 
                key={s.id} 
                className="hover:bg-white/5 transition-colors cursor-pointer group"
                onClick={() => setSelectedStudent(s)}
              >
                <td className="p-4 font-medium text-white group-hover:text-accent-cyan transition-colors">{s.name}</td>
                <td className="p-4">
                  <span className={cn(
                    "font-bold",
                    s.avgMark >= 75 ? "text-accent-green" : s.avgMark >= 50 ? "text-accent-yellow" : "text-accent-red"
                  )}>
                    {s.avgMark}%
                  </span>
                </td>
                <td className="p-4 text-accent-cyan font-bold">{s.potentialMark}%</td>
              </tr>
            )) : (
              <tr>
                <td colSpan={3} className="p-8 text-center text-text-slate italic">
                  No students found in this node.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Average Mark Bar Graph */}
      <div className="bg-bg-light p-6 rounded-xl border border-accent-cyan/10">
        <h3 className="font-bold mb-6 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-accent-cyan" />
          Average Mark Distribution
        </h3>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={studentData.map(s => ({ name: s.name, mark: s.avgMark }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1d2e4a" vertical={false} />
              <XAxis 
                dataKey="name" 
                stroke="#7a8a9e" 
                fontSize={10} 
                tickLine={false} 
                axisLine={false}
                interval={0}
              />
              <YAxis 
                stroke="#7a8a9e" 
                fontSize={10} 
                tickLine={false} 
                axisLine={false} 
                domain={[0, 100]}
              />
              <Tooltip 
                contentStyle={{ backgroundColor: '#081222', border: '1px solid rgba(0,240,255,0.1)', borderRadius: '8px' }}
                itemStyle={{ color: '#00f0ff' }}
                cursor={{ fill: 'rgba(0, 240, 255, 0.05)' }}
              />
              <Bar dataKey="mark" fill="#00f0ff" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </motion.div>
  );
}

function SyllabusTab({
  user,
  db,
  onUpdateUser,
}: {
  user: User;
  db: User[];
  onUpdateUser: (user: User) => void;
}) {
  const form = user.form || 'Form 1';

  if (user.role === 'student') {
    const { toggleTopic, togglingTopic } = useTopicProgress(user, onUpdateUser);
    const enrolledSubjects = user.subjects ?? [];

    return (
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <h2 className="text-2xl font-bold mb-2">Mastery Matrix</h2>
        <p className="text-text-slate text-sm mb-8">
          Track syllabus topics per subject. Click a topic to mark it complete — progress saves
          automatically.
        </p>

        {enrolledSubjects.length === 0 ? (
          <div className="text-center py-12 text-text-slate text-sm italic border border-dashed border-accent-cyan/20 rounded-2xl">
            Add subjects from your dashboard overview to populate the mastery matrix.
          </div>
        ) : (
          <div className="space-y-6">
            {enrolledSubjects.map((entry) => {
              const meta = getSubjectMeta(entry.subjectName);
              return (
                <SubjectProgressCard
                  key={entry.id}
                  user={user}
                  subjectName={entry.subjectName}
                  syllabusCode={entry.syllabusCode}
                  color={meta.color || 'text-accent-cyan'}
                  icon={SUBJECT_ICONS[entry.subjectName] ?? Brain}
                  onToggleTopic={toggleTopic}
                  togglingTopic={togglingTopic}
                />
              );
            })}
          </div>
        )}
      </motion.div>
    );
  }

  const sub = user.subject || "Mathematics";
  const topics = MASTER_SYLLABUS[sub]?.[form] || ["Topic Data Missing"];

  // For teachers, we calculate class-wide mastery
  const myStudents = db.filter(u => (u.teacherId === user.id || u.teacherId === 1) && u.role === 'student');
  
  const topicStats = topics.map(t => {
    const masteredCount = myStudents.filter((s) =>
      isTopicComplete(s.progress, sub, t),
    ).length;
    const masteryRate = myStudents.length > 0 ? (masteredCount / myStudents.length) * 100 : 0;
    
    // AI Remediation Logic
    let aiAdvice = "";
    if (masteryRate < 40) {
      aiAdvice = "CRITICAL: Fundamental misconceptions detected. Suggest immediate visual re-teaching using the 'Energy Cycle' method.";
    } else if (masteryRate < 70) {
      aiAdvice = "MODERATE: Students understand the core but fail on application. Assign structured exam-style drills.";
    } else {
      aiAdvice = "OPTIMAL: Mastery achieved. Proceed to advanced synoptic links.";
    }

    return { name: t, rate: masteryRate, advice: aiAdvice };
  });

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <h2 className="text-2xl font-bold mb-2">{sub} Mastery Matrix</h2>
      <p className="text-text-slate text-sm mb-8">
        {user.role === 'teacher' 
          ? `Class Analytics: Tracking ${myStudents.length} Students across ${form} Curriculum`
          : `Currently Tracking: ${form} Curriculum`}
      </p>
      
      <div className="space-y-4">
        {user.role === 'teacher' ? (
          topicStats.map(stat => (
            <div key={stat.name} className="bg-bg-light rounded-xl border border-accent-cyan/10 overflow-hidden">
              <div className="p-5 flex items-center justify-between border-b border-accent-cyan/5">
                <div>
                  <h4 className="font-bold text-white">{stat.name}</h4>
                  <div className="flex items-center gap-2 mt-1">
                    <div className="w-32 h-1.5 bg-bg-bright rounded-full overflow-hidden">
                      <div 
                        className={cn(
                          "h-full transition-all duration-1000",
                          stat.rate >= 70 ? "bg-accent-green" : stat.rate >= 40 ? "bg-accent-yellow" : "bg-accent-red"
                        )}
                        style={{ width: `${stat.rate}%` }}
                      />
                    </div>
                    <span className={cn(
                      "text-[10px] font-bold",
                      stat.rate >= 70 ? "text-accent-green" : stat.rate >= 40 ? "text-accent-yellow" : "text-accent-red"
                    )}>
                      {Math.round(stat.rate)}% Mastery
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[9px] font-bold uppercase tracking-widest text-text-slate block mb-1">Status</span>
                  <span className={cn(
                    "px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-widest",
                    stat.rate >= 70 ? "bg-accent-green/10 text-accent-green" : stat.rate >= 40 ? "bg-accent-yellow/10 text-accent-yellow" : "bg-accent-red/10 text-accent-red"
                  )}>
                    {stat.rate >= 70 ? "Mastered" : stat.rate >= 40 ? "Developing" : "Needs Review"}
                  </span>
                </div>
              </div>
              
              {stat.rate < 100 && (
                <div className="p-4 bg-accent-cyan/5 flex items-start gap-3">
                  <Sparkles className="w-4 h-4 text-accent-cyan mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-accent-cyan mb-1">AI Remediation Strategy</p>
                    <p className="text-xs text-text-slate italic leading-relaxed">"{stat.advice}"</p>
                  </div>
                </div>
              )}
            </div>
          ))
        ) : (
          topics.map(t => (
            <div 
              key={t} 
              className={cn(
                "p-5 bg-bg-light rounded-xl border-l-4 flex items-center justify-between transition-all",
                isTopicComplete(user.progress, sub, t) ? "border-accent-green" : "border-accent-cyan"
              )}
            >
              <div>
                <h4 className="font-bold text-white">{t}</h4>
                <span className="text-[9px] font-bold uppercase tracking-widest text-text-slate">Unit Node: {topicUnitId(t, user.id)}</span>
              </div>
              <div className="flex items-center gap-3">
                {isTopicComplete(user.progress, sub, t) && <CheckCircle2 className="w-5 h-5 text-accent-green" />}
                <input 
                  type="checkbox" 
                  className="w-5 h-5 rounded border-accent-cyan/20 bg-bg-deep text-accent-cyan focus:ring-accent-cyan"
                  checked={isTopicComplete(user.progress, sub, t)}
                  readOnly
                />
              </div>
            </div>
          ))
        )}
      </div>
    </motion.div>
  );
}

function LibraryTab({ user }: { user: User }) {
  const [mode, setMode] = useState<'study' | 'practice' | 'notes'>('study');
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [selectedStudyTopic, setSelectedStudyTopic] = useState<string | null>(null);
  const [selectedTeacherNote, setSelectedTeacherNote] = useState<string | null>(null);
  const [teacherNotes, setTeacherNotes] = useState<{ id: string; title: string; date: string; content: string }[]>([]);
  const [studyNotes, setStudyNotes] = useState<string[]>([]);
  const [quizState, setQuizState] = useState<{
    question: string;
    answer: string;
    userAnswer: string;
    feedback: string;
    loading: boolean;
  } | null>(null);

  const spec9701 = [
    { id: 'physical', label: 'Physical Chemistry', topics: ['Atomic Structure', 'Chemical Bonding', 'States of Matter', 'Chemical Energetics', 'Electrochemistry', 'Equilibria', 'Reaction Kinetics'] },
    { id: 'inorganic', label: 'Inorganic Chemistry', topics: ['The Periodic Table', 'Group 2', 'Group 17', 'Nitrogen & Sulfur'] },
    { id: 'organic', label: 'Organic Chemistry', topics: ['Intro to Organic', 'Hydrocarbons', 'Halogen Derivatives', 'Hydroxy Compounds', 'Carbonyl Compounds', 'Carboxylic Acids', 'Nitrogen Compounds', 'Polymerisation', 'Analytical Techniques'] },
  ];

  useEffect(() => {
    const teacherId = user.teacherId ?? user.id;
    fetchTeacherNotes(teacherId).then(setTeacherNotes);
  }, [user.teacherId, user.id]);

  useEffect(() => {
    if (!selectedStudyTopic) {
      setStudyNotes([]);
      return;
    }
    fetchStudyNotes(selectedStudyTopic).then(setStudyNotes);
  }, [selectedStudyTopic]);

  const handleStartQuiz = async (topic: string) => {
    setMode('practice');
    setSelectedTopic(topic);
    setQuizState({ question: '', answer: '', userAnswer: '', feedback: '', loading: true });

    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.0-flash",
        contents: `Generate a challenging A-Level Chemistry (9701 Spec) question about ${topic}. Provide the question and the correct answer separately. Format: Question: [question] Answer: [answer]`,
      });
      const text = response.text || "";
      const qMatch = text.match(/Question:\s*(.*)\s*Answer:/s);
      const aMatch = text.match(/Answer:\s*(.*)/s);
      
      setQuizState({
        question: qMatch ? qMatch[1].trim() : "Failed to generate question.",
        answer: aMatch ? aMatch[1].trim() : "Failed to generate answer.",
        userAnswer: '',
        feedback: '',
        loading: false
      });
    } catch (err) {
      setQuizState(prev => prev ? { ...prev, loading: false, question: "Neural link error." } : null);
    }
  };

  const handleSubmitQuiz = async () => {
    if (!quizState || quizState.loading) return;
    setQuizState(prev => prev ? { ...prev, loading: true } : null);

    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.0-flash",
        contents: `The student answered "${quizState.userAnswer}" to the question "${quizState.question}". The correct answer is "${quizState.answer}". Provide a concise AI comment on any errors made and how to improve. Be encouraging but rigorous.`,
      });
      setQuizState(prev => prev ? { ...prev, feedback: response.text || "Feedback unavailable.", loading: false } : null);
    } catch (err) {
      setQuizState(prev => prev ? { ...prev, feedback: "Error generating feedback.", loading: false } : null);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-bold mb-2">Study Library</h2>
          <p className="text-text-slate text-sm">Access the 9701 Chemistry Specification and adaptive practice nodes.</p>
        </div>
        <div className="flex bg-bg-light p-1 rounded-lg border border-accent-cyan/10">
          <button 
            onClick={() => setMode('study')}
            className={cn("px-4 py-2 text-[10px] font-bold uppercase tracking-widest rounded-md transition-all", mode === 'study' ? "bg-accent-cyan text-bg-deep" : "text-text-slate hover:text-white")}
          >
            Study (9701)
          </button>
          <button 
            onClick={() => setMode('notes')}
            className={cn("px-4 py-2 text-[10px] font-bold uppercase tracking-widest rounded-md transition-all", mode === 'notes' ? "bg-accent-cyan text-bg-deep" : "text-text-slate hover:text-white")}
          >
            Teacher's Notes
          </button>
          <button 
            onClick={() => setMode('practice')}
            className={cn("px-4 py-2 text-[10px] font-bold uppercase tracking-widest rounded-md transition-all", mode === 'practice' ? "bg-accent-cyan text-bg-deep" : "text-text-slate hover:text-white")}
          >
            Practice
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {mode === 'study' ? (
          selectedStudyTopic ? (
            <motion.div key="study-notes" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-bg-light border border-accent-cyan/10 rounded-2xl p-8">
              <div className="flex items-center justify-between mb-8">
                <button 
                  onClick={() => setSelectedStudyTopic(null)}
                  className="flex items-center gap-2 text-text-slate hover:text-accent-cyan transition-colors text-xs font-bold uppercase tracking-widest"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Back to Topics
                </button>
                <span className="text-[10px] font-bold uppercase tracking-widest text-accent-cyan px-3 py-1 bg-accent-cyan/10 rounded-full">9701 Specification</span>
              </div>

              <h3 className="text-3xl font-bold mb-6 text-white">{selectedStudyTopic}</h3>
              
              <div className="space-y-6 mb-10">
                {(studyNotes.length > 0 ? studyNotes : [
                  "Detailed neural nodes for this topic are currently being indexed.",
                  "Please refer to the primary 9701 textbook for foundational concepts.",
                  "Key focus areas: Definitions, standard conditions, and calculation precision."
                ]).map((note, i) => (
                  <div key={i} className="flex gap-4 items-start">
                    <div className="w-1.5 h-1.5 rounded-full bg-accent-cyan mt-2 shrink-0" />
                    <p className="text-text-slate leading-relaxed">{note}</p>
                  </div>
                ))}
              </div>

              <div className="flex gap-4">
                <button 
                  onClick={() => handleStartQuiz(selectedStudyTopic)}
                  className="flex-1 py-4 bg-accent-cyan text-bg-deep font-bold uppercase tracking-widest rounded-xl hover:bg-accent-cyan/80 transition-all flex items-center justify-center gap-2"
                >
                  <Brain className="w-5 h-5" />
                  Practice this Topic
                </button>
                <button className="px-6 py-4 border border-accent-cyan/20 text-accent-cyan font-bold uppercase tracking-widest rounded-xl hover:bg-accent-cyan/5 transition-all">
                  Download PDF
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div key="study-list" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {spec9701.map(section => (
                <div key={section.id} className="bg-bg-light border border-accent-cyan/10 rounded-2xl p-6">
                  <h3 className="text-accent-cyan font-bold uppercase tracking-widest text-xs mb-4">{section.label}</h3>
                  <div className="space-y-2">
                    {section.topics.map(t => (
                      <button 
                        key={t}
                        onClick={() => setSelectedStudyTopic(t)}
                        className="w-full text-left p-3 rounded-lg bg-bg-deep border border-accent-cyan/5 hover:border-accent-cyan/30 text-xs text-text-slate hover:text-white transition-all flex items-center justify-between group"
                      >
                        <span>{t}</span>
                        <ChevronRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </motion.div>
          )
        ) : mode === 'notes' ? (
          <motion.div key="teacher-notes" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-6">
            {selectedTeacherNote ? (
              <div className="bg-bg-light border border-accent-cyan/10 rounded-2xl p-8">
                <button 
                  onClick={() => setSelectedTeacherNote(null)}
                  className="flex items-center gap-2 text-text-slate hover:text-accent-cyan transition-colors text-xs font-bold uppercase tracking-widest mb-6"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Back to Notes
                </button>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-2xl font-bold text-white">{teacherNotes.find(n => n.id === selectedTeacherNote)?.title}</h3>
                  <span className="text-[10px] font-bold text-text-slate">{teacherNotes.find(n => n.id === selectedTeacherNote)?.date}</span>
                </div>
                <div className="p-6 bg-bg-deep rounded-xl border border-accent-cyan/5 text-text-slate leading-relaxed whitespace-pre-wrap">
                  {teacherNotes.find(n => n.id === selectedTeacherNote)?.content}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {teacherNotes.map(note => (
                  <div 
                    key={note.id} 
                    onClick={() => setSelectedTeacherNote(note.id)}
                    className="bg-bg-light border border-accent-cyan/10 p-6 rounded-2xl hover:border-accent-cyan/40 transition-all cursor-pointer group flex items-center justify-between"
                  >
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-accent-cyan/5 rounded-xl text-accent-cyan group-hover:scale-110 transition-transform">
                        <FileText className="w-6 h-6" />
                      </div>
                      <div>
                        <h4 className="font-bold text-white">{note.title}</h4>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-text-slate">Uploaded: {note.date}</p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-text-slate group-hover:text-accent-cyan transition-colors" />
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div key="practice" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -10 }} className="max-w-2xl mx-auto">
            {!selectedTopic ? (
              <div className="text-center py-12">
                <Brain className="w-12 h-12 text-accent-cyan mx-auto mb-4 opacity-20" />
                <p className="text-text-slate italic">Select a topic from the Study tab to begin a practice node.</p>
              </div>
            ) : (
              <div className="bg-bg-light border border-accent-cyan/10 rounded-2xl p-8">
                <div className="flex items-center justify-between mb-6">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-accent-cyan">Practice Node: {selectedTopic}</span>
                  <button onClick={() => setSelectedTopic(null)} className="text-[10px] font-bold uppercase tracking-widest text-text-slate hover:text-white">Reset</button>
                </div>

                {quizState?.loading ? (
                  <div className="py-12 text-center text-accent-cyan animate-pulse font-mono text-xs">
                    {">"} ACCESSING NEURAL CORE...
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="p-6 bg-bg-deep rounded-xl border border-accent-cyan/5 font-medium leading-relaxed">
                      {quizState?.question}
                    </div>

                    {!quizState?.feedback ? (
                      <div className="space-y-4">
                        <textarea 
                          className="w-full bg-bg-deep border border-accent-cyan/10 rounded-xl p-4 text-sm focus:border-accent-cyan outline-none min-h-[120px]"
                          placeholder="Type your answer here..."
                          value={quizState?.userAnswer}
                          onChange={e => setQuizState(prev => prev ? { ...prev, userAnswer: e.target.value } : null)}
                        />
                        <button 
                          onClick={handleSubmitQuiz}
                          className="w-full py-4 bg-accent-cyan text-bg-deep font-bold uppercase tracking-widest rounded-xl hover:bg-accent-cyan/80 transition-all"
                        >
                          Submit for AI Analysis
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-6">
                        <div className="p-6 bg-accent-cyan/5 border-l-4 border-accent-cyan rounded-r-xl">
                          <div className="flex items-center gap-2 text-accent-cyan font-bold uppercase tracking-widest text-[10px] mb-2">
                            <Sparkles className="w-4 h-4" />
                            AI Diagnostic Feedback
                          </div>
                          <p className="text-sm text-text-slate italic leading-relaxed">
                            {quizState.feedback}
                          </p>
                        </div>
                        <div className="p-4 bg-bg-deep rounded-xl border border-white/5">
                          <p className="text-[10px] font-bold uppercase tracking-widest text-text-slate mb-2">Correct Solution</p>
                          <p className="text-xs text-white leading-relaxed">{quizState.answer}</p>
                        </div>
                        <button 
                          onClick={() => handleStartQuiz(selectedTopic)}
                          className="w-full py-4 border border-accent-cyan/20 text-accent-cyan font-bold uppercase tracking-widest rounded-xl hover:bg-accent-cyan/5 transition-all"
                        >
                          Next Question
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function AssignmentsTab({ user, db, assignments }: { user: User, db: User[], assignments: DashboardAssignment[] }) {
  const [selectedAssignment, setSelectedAssignment] = useState<DashboardAssignment | null>(null);

  const teacherId = user.role === 'teacher' ? user.id : user.teacherId ?? 0;
  const scoped = assignments.filter(
    (a) => a.teacherId === teacherId || a.teacherId === 1,
  );

  const upcomingTests = scoped.filter(
    (a) => a.isExam && a.status !== 'Completed',
  );

  const pastAssignments = scoped.filter((a) => !a.isExam || a.status === 'Completed');

  const teacher =
    user.role === 'teacher' ? user : db.find((u) => u.id === user.teacherId);
  const classStudents = teacher ? getTeacherStudents(db, teacher) : [];

  const openAssignment = (assignment: DashboardAssignment) => {
    if (user.role === 'teacher') {
      setSelectedAssignment(enrichAssignmentClassStats(assignment, classStudents));
    } else {
      setSelectedAssignment(assignment);
    }
  };

  if (selectedAssignment && user.role === 'teacher') {
    return (
      <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
        <button 
          onClick={() => setSelectedAssignment(null)}
          className="flex items-center gap-2 text-text-slate hover:text-accent-cyan transition-colors text-xs font-bold uppercase tracking-widest mb-8"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Terminal
        </button>

        <div className="bg-bg-light border border-accent-cyan/10 rounded-2xl p-8 mb-6">
          <div className="flex items-center justify-between mb-8 pb-6 border-b border-white/5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-accent-cyan mb-1">Class Performance Terminal</p>
              <h3 className="text-2xl font-bold text-white uppercase tracking-widest">{selectedAssignment.title}</h3>
              <p className="text-text-slate text-xs mt-1">Bulawayo North Center | {(selectedAssignment.classStats ?? []).length} Students Enrolled</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-bold uppercase tracking-widest text-text-slate mb-1">Class Average</p>
              <h2 className="text-3xl font-bold text-accent-cyan font-mono">{selectedAssignment.avgScore}%</h2>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-8">
            {/* Student Comparison */}
            <div className="bg-bg-deep/50 border border-white/5 rounded-2xl p-6">
              <div className="flex items-center gap-2 mb-6">
                <Users className="w-5 h-5 text-accent-cyan" />
                <h4 className="text-[10px] font-bold uppercase tracking-widest text-white">Student Comparison</h4>
              </div>
              
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/5">
                      <th className="pb-4 font-bold uppercase tracking-widest text-text-slate">Student Name</th>
                      <th className="pb-4 font-bold uppercase tracking-widest text-text-slate">Syllabus Mastery</th>
                      <th className="pb-4 font-bold uppercase tracking-widest text-text-slate">Avg Score</th>
                      <th className="pb-4 font-bold uppercase tracking-widest text-text-slate">Trend</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {(selectedAssignment.classStats ?? []).map((s) => (
                      <tr key={s.name} className="hover:bg-white/5 transition-colors">
                        <td className="py-4 font-bold text-white">{s.name}</td>
                        <td className="py-4 text-text-slate">{s.mastery}%</td>
                        <td className="py-4">
                          <span className={cn(
                            "px-2 py-1 rounded-lg font-bold",
                            s.score >= 75 ? "bg-accent-green/10 text-accent-green" : s.score >= 60 ? "bg-accent-yellow/10 text-accent-yellow" : "bg-accent-red/10 text-accent-red"
                          )}>
                            {s.score}%
                          </span>
                        </td>
                        <td className="py-4">
                          {s.trend === 'up' ? <ChevronRight className="w-4 h-4 text-accent-green -rotate-45" /> : 
                           s.trend === 'down' ? <ChevronRight className="w-4 h-4 text-accent-red rotate-45" /> : 
                           <div className="w-4 h-0.5 bg-accent-yellow rounded-full" />}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-8 h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={selectedAssignment.classStats ?? []}>
                    <XAxis dataKey="name" stroke="#7a8a9e" fontSize={10} tickLine={false} axisLine={false} />
                    <YAxis stroke="#7a8a9e" fontSize={10} tickLine={false} axisLine={false} domain={[0, 100]} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#081222', border: '1px solid rgba(0,240,255,0.1)', borderRadius: '8px' }}
                      itemStyle={{ color: '#00f0ff' }}
                    />
                    <Bar dataKey="score" fill="rgba(0, 240, 255, 0.4)" stroke="#00f0ff" strokeWidth={2} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Learning Gaps & Focus */}
            <div className="space-y-6">
              <div className="bg-bg-deep/50 border border-accent-red/20 rounded-2xl p-6">
                <div className="flex items-center gap-2 mb-6">
                  <AlertTriangle className="w-5 h-5 text-accent-red" />
                  <h4 className="text-[10px] font-bold uppercase tracking-widest text-accent-red">Global Learning Gaps</h4>
                </div>
                
                <div className="space-y-4">
                  {(selectedAssignment.gaps ?? []).map((gap, i) => (
                    <div key={i} className="p-4 bg-accent-red/5 border-l-4 border-accent-red rounded-r-xl">
                      <p className="text-xs font-bold text-white mb-1">Problem: {gap.problem}</p>
                      <p className="text-[11px] text-text-slate mb-3">{gap.detail}</p>
                      <div className="flex items-center gap-2 text-[10px] text-accent-cyan font-bold">
                        <CheckCircle2 className="w-3 h-3" />
                        Solution: {gap.solution}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-bg-deep/50 border border-accent-cyan/10 rounded-2xl p-6">
                <div className="flex items-center gap-2 mb-6">
                  <BookOpen className="w-5 h-5 text-accent-cyan" />
                  <h4 className="text-[10px] font-bold uppercase tracking-widest text-white">Focus Topics</h4>
                </div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-text-slate mb-4">Unmastered Units:</p>
                <div className="flex flex-wrap gap-2 mb-8">
                  {(selectedAssignment.focusTopics ?? []).map((topic) => (
                    <span key={topic} className="px-3 py-1 bg-accent-purple/10 border border-accent-purple/30 rounded-lg text-[10px] font-bold text-accent-purple">
                      {topic}
                    </span>
                  ))}
                </div>
                <button 
                  onClick={() => alert('Revision Materials Sent to Class Group')}
                  className="w-full py-3 bg-accent-cyan text-bg-deep font-bold uppercase tracking-widest text-[10px] rounded-xl hover:bg-accent-cyan/80 transition-all flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  Sync Study Materials
                </button>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  if (selectedAssignment && user.role === 'student') {
    return (
      <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
        <button 
          onClick={() => setSelectedAssignment(null)}
          className="flex items-center gap-2 text-text-slate hover:text-accent-cyan transition-colors text-xs font-bold uppercase tracking-widest mb-8"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Assignments
        </button>

        <div className="bg-bg-light border border-accent-cyan/10 rounded-2xl p-8 mb-6">
          <div className="flex items-center justify-between mb-8 pb-6 border-b border-white/5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-text-slate mb-1">Assignment Node</p>
              <h3 className="text-2xl font-bold text-white">{selectedAssignment.title}</h3>
            </div>
            <div className="flex items-center gap-6">
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase tracking-widest text-text-slate mb-1">Result</p>
                <p className="text-2xl font-bold text-accent-cyan font-mono">{selectedAssignment.grade}</p>
              </div>
              <div className="w-12 h-12 rounded-full border-2 border-accent-cyan flex items-center justify-center font-bold text-accent-cyan">
                {selectedAssignment.grade?.charAt(0) ?? '—'}
              </div>
            </div>
          </div>

          {selectedAssignment.teacherComment && (
            <div className="mb-10">
              <div className="flex items-center gap-2 mb-4">
                <UserCheck className="w-4 h-4 text-accent-green" />
                <h4 className="text-[10px] font-bold uppercase tracking-widest text-accent-green">Teacher's Feedback</h4>
              </div>
              <div className="p-6 bg-accent-green/5 border border-accent-green/10 rounded-xl text-sm text-text-slate leading-relaxed italic">
                "{selectedAssignment.teacherComment}"
              </div>
            </div>
          )}

          {selectedAssignment.misconception && (
            <div>
              <div className="flex items-center gap-2 mb-6">
                <Sparkles className="w-5 h-5 text-accent-purple" />
                <h4 className="text-[10px] font-bold uppercase tracking-widest text-accent-purple">AI Misconception Buster</h4>
              </div>
              
              <div className="bg-accent-purple/5 border border-accent-purple/20 rounded-2xl p-8">
                <div className="flex items-center justify-between mb-6">
                  <p className="text-sm font-bold text-white">
                    <span className="text-accent-purple">Topic:</span> {selectedAssignment.misconception.topic}
                  </p>
                  <div className="w-8 h-8 rounded-full bg-accent-red/20 border border-accent-red flex items-center justify-center text-accent-red font-bold">!</div>
                </div>

                <p className="text-sm text-text-slate mb-8 leading-relaxed">
                  {selectedAssignment.misconception.mistake}
                </p>

                <div className="p-6 bg-bg-deep rounded-xl border-l-4 border-accent-green space-y-4">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-accent-green mb-2 flex items-center gap-2">
                      <Brain className="w-4 h-4" />
                      Why you made this mistake
                    </p>
                    <p className="text-sm text-text-slate leading-relaxed">
                      {selectedAssignment.misconception.reason}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-white/5">
                    <p className="text-sm font-bold text-white mb-2">The Rule:</p>
                    <p className="text-sm text-text-slate leading-relaxed">
                      {selectedAssignment.misconception.rule}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-white/5">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-accent-yellow mb-2 flex items-center gap-2">
                      <Sparkles className="w-4 h-4" />
                      Exam Tip
                    </p>
                    <p className="text-xs text-text-slate italic leading-relaxed">
                      {selectedAssignment.misconception.tip}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-bg-light border border-accent-cyan/10 p-6 rounded-2xl group hover:border-accent-cyan/40 transition-all cursor-pointer">
            <div className="flex items-center gap-3 mb-2">
              <Activity className="w-5 h-5 text-accent-cyan" />
              <h4 className="font-bold text-white">Speed Drill</h4>
            </div>
            <p className="text-xs text-text-slate mb-4">Practice 5 questions on "{selectedAssignment.misconception?.topic || 'this topic'}" focus.</p>
            <button className="w-full py-2 bg-accent-cyan text-bg-deep font-bold uppercase tracking-widest text-[10px] rounded-lg">Start Drill</button>
          </div>
          <div className="bg-bg-light border border-accent-purple/10 p-6 rounded-2xl group hover:border-accent-purple/40 transition-all cursor-pointer">
            <div className="flex items-center gap-3 mb-2">
              <BookOpen className="w-5 h-5 text-accent-purple" />
              <h4 className="font-bold text-white">Recommended Clip</h4>
            </div>
            <p className="text-xs text-text-slate mb-4">Watch a 2-minute neural node on "{selectedAssignment.misconception?.topic || 'this topic'}".</p>
            <button className="w-full py-2 border border-accent-purple/30 text-accent-purple font-bold uppercase tracking-widest text-[10px] rounded-lg group-hover:bg-accent-purple/5 transition-all">Watch Now</button>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <h2 className="text-2xl font-bold mb-2">Assignments & Assessments</h2>
      <p className="text-text-slate text-sm mb-8">Track your upcoming tests and manage your academic deliverables.</p>

      {/* Upcoming Tests */}
      <div className="mb-12">
        <div className="flex items-center gap-2 mb-6">
          <Calendar className="w-5 h-5 text-accent-yellow" />
          <h3 className="font-bold text-white uppercase tracking-widest text-xs">Upcoming Assessments</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {upcomingTests.length === 0 ? (
            <p className="text-text-slate text-sm italic">No upcoming assessments scheduled.</p>
          ) : upcomingTests.map(test => (
            <div key={test.id} className="bg-bg-light border border-accent-yellow/20 p-6 rounded-2xl relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-3 bg-accent-yellow/10 text-accent-yellow text-[10px] font-bold uppercase tracking-widest rounded-bl-xl">
                Upcoming
              </div>
              <h4 className="font-bold text-white mb-4 pr-12">{test.title}</h4>
              <div className="space-y-2 mb-6">
                <div className="flex items-center gap-2 text-xs text-text-slate">
                  <Clock className="w-3 h-3" />
                  <span>{test.scheduledDate ?? test.date}{test.time ? ` at ${test.time}` : ''}</span>
                </div>
                {(test.duration || test.weight) && (
                <div className="flex items-center gap-2 text-xs text-text-slate">
                  <Target className="w-3 h-3" />
                  <span>Duration: {test.duration ?? '—'} | Weight: {test.weight ?? '—'}</span>
                </div>
                )}
              </div>
              <button className="w-full py-2 bg-accent-yellow text-bg-deep font-bold uppercase tracking-widest text-[10px] rounded-lg hover:bg-accent-yellow/80 transition-all">
                {user.role === 'teacher' ? 'Set Test' : 'View Syllabus Nodes'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Past Assignments */}
      <div>
        <div className="flex items-center gap-2 mb-6">
          <ClipboardList className="w-5 h-5 text-accent-cyan" />
          <h3 className="font-bold text-white uppercase tracking-widest text-xs">Assignment Tracker</h3>
        </div>
        <div className="bg-bg-light border border-accent-cyan/10 rounded-2xl overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-bg-deep border-b border-accent-cyan/10">
                <th className="p-4 font-bold uppercase tracking-widest text-text-slate">Assignment Name</th>
                <th className="p-4 font-bold uppercase tracking-widest text-text-slate">Due Date</th>
                <th className="p-4 font-bold uppercase tracking-widest text-text-slate">Status</th>
                <th className="p-4 font-bold uppercase tracking-widest text-text-slate">Result</th>
              </tr>
            </thead>
            <tbody>
              {pastAssignments.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-text-slate italic">No assignments synced yet.</td>
                </tr>
              ) : pastAssignments.map(a => (
                <tr 
                  key={a.id} 
                  className={cn(
                    "border-b border-accent-cyan/5 transition-colors",
                    a.status === 'Completed' ? "hover:bg-white/5 cursor-pointer" : "opacity-60"
                  )}
                  onClick={() => a.status === 'Completed' && openAssignment(a)}
                >
                  <td className="p-4 font-bold text-white">{a.title}</td>
                  <td className="p-4 text-text-slate">{a.dueDate ?? a.date}</td>
                  <td className="p-4">
                    <span className={cn(
                      "px-2 py-1 rounded-full text-[9px] font-bold uppercase tracking-widest",
                      a.status === 'Completed' ? "bg-accent-green/10 text-accent-green" : "bg-accent-red/10 text-accent-red"
                    )}>
                      {a.status}
                    </span>
                  </td>
                  <td className="p-4 font-mono text-accent-cyan">{a.grade || '--'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </motion.div>
  );
}

function QuizTab() {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <h2 className="text-2xl font-bold mb-2">Neural Quizzes</h2>
      <p className="text-text-slate text-sm mb-8">Adaptive difficulty assessments across all ZIMSEC subjects.</p>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {['Mathematics', 'Chemistry', 'Physics', 'Biology'].map(sub => (
          <div key={sub} className="bg-bg-light border border-accent-cyan/10 p-8 rounded-2xl flex flex-col items-center text-center group hover:border-accent-cyan/40 transition-all">
            <FlaskConical className="w-10 h-10 text-accent-cyan mb-4 opacity-50 group-hover:opacity-100 transition-opacity" />
            <h3 className="text-xl font-bold mb-2">{sub}</h3>
            <p className="text-xs text-text-slate mb-6">30 Questions | 45 Minutes | Adaptive Difficulty</p>
            <button className="w-full py-3 bg-accent-cyan text-bg-deep font-bold uppercase tracking-widest rounded-lg hover:shadow-[0_0_15px_rgba(0,255,242,0.3)] transition-all">
              Initiate Quiz
            </button>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

function TextbookTab() {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <h2 className="text-2xl font-bold mb-2">Textbook AI Parser</h2>
      <p className="text-text-slate text-sm mb-8">Upload ZIMSEC textbooks (PDF). The AI will index content and generate revision summaries.</p>
      
      <div className="border-2 border-dashed border-accent-cyan/20 rounded-2xl p-12 bg-bg-light flex flex-col items-center justify-center text-center group hover:border-accent-cyan/40 transition-all cursor-pointer">
        <div className="w-16 h-16 bg-accent-cyan/10 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
          <CloudUpload className="w-8 h-8 text-accent-cyan" />
        </div>
        <h4 className="font-bold mb-1">Drag & Drop Textbook PDF</h4>
        <p className="text-text-slate text-xs">Max size 50MB</p>
        <input type="file" className="hidden" accept="application/pdf" />
      </div>
    </motion.div>
  );
}

function OCRTab() {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <h2 className="text-2xl font-bold mb-2">Handwriting Recognition (OCR)</h2>
      <p className="text-text-slate text-sm mb-8">Upload a photo of your handwritten ZIMSEC notes. Our AI will digitize and correct them.</p>
      
      <div className="relative w-full h-64 bg-bg-deep border-2 border-accent-purple/30 rounded-2xl overflow-hidden flex items-center justify-center group">
        <div className="absolute top-0 left-0 w-full h-1 bg-accent-purple shadow-[0_0_15px_rgba(181,51,255,0.8)] scanline" />
        <div className="text-center opacity-30 group-hover:opacity-50 transition-opacity">
          <PenTool className="w-12 h-12 text-accent-purple mx-auto mb-2" />
          <p className="text-xs font-bold uppercase tracking-widest">Capture or Upload Image</p>
        </div>
      </div>

      <div className="mt-6">
        <input type="file" className="w-full bg-bg-light border border-accent-purple/20 rounded-lg p-3 text-xs" accept="image/*" />
      </div>
    </motion.div>
  );
}

function FeaturesTab() {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <h2 className="text-2xl font-bold mb-2">Neural Capabilities</h2>
      <p className="text-text-slate text-sm mb-8">A comprehensive list of the 100+ subsystems integrated into the Mindspark Monolith.</p>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {FEATURE_MATRIX.map(f => (
          <div key={f.id} className="p-5 bg-bg-light border border-accent-cyan/10 rounded-xl hover:border-accent-cyan/30 transition-all group cursor-pointer">
            <div className="flex items-start gap-4">
              <div className="p-2 bg-accent-cyan/5 rounded-lg text-accent-cyan group-hover:bg-accent-cyan/10 transition-colors">
                <LayoutGrid className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-sm mb-1">{f.name}</h4>
                <p className="text-[10px] text-text-slate leading-relaxed">{f.desc}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

function StatCard({ label, val }: { label: string, val: string }) {
  return (
    <div className="p-5 bg-bg-light rounded-xl border-l-4 border-accent-cyan">
      <div className="text-[9px] font-bold uppercase tracking-widest text-text-slate mb-1">{label}</div>
      <div className="text-2xl font-bold text-white">{val}</div>
    </div>
  );
}