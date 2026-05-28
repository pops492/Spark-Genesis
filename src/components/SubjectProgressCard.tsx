import { useMemo, type ComponentType } from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { cn } from '../lib/utils';
import { computeMasteryPercent, getSyllabusTopics, isTopicComplete } from '../lib/progress';
import { getSubjectMeta } from '../lib/subjects';
import { User } from '../types';

type SubjectProgressCardProps = {
  user: User;
  subjectName: string;
  syllabusCode?: string;
  color: string;
  icon: ComponentType<{ className?: string }>;
  description?: string;
  onToggleTopic: (subjectName: string, topic: string) => void;
  togglingTopic?: string | null;
  compact?: boolean;
};

export function SubjectProgressCard({
  user,
  subjectName,
  syllabusCode,
  color,
  icon: Icon,
  description,
  onToggleTopic,
  togglingTopic = null,
  compact = false,
}: SubjectProgressCardProps) {
  const form = user.form ?? 'Form 1';
  const topics = useMemo(() => getSyllabusTopics(subjectName, form), [subjectName, form]);
  const progressPerc = computeMasteryPercent(user, subjectName, form);
  const meta = getSubjectMeta(subjectName);
  const barColor = color.replace('text-', 'bg-');

  return (
    <div
      className={cn(
        'bg-bg-light border border-accent-cyan/10 rounded-2xl transition-all',
        compact ? 'p-5' : 'p-6 hover:border-accent-cyan/30',
      )}
    >
      <div className="flex items-start gap-4 mb-4">
        <div className={cn('p-3 rounded-xl bg-white/5 shrink-0', color)}>
          <Icon className="w-6 h-6" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-bold text-white">{subjectName}</h3>
          {syllabusCode ? (
            <p className="font-mono text-[10px] text-accent-cyan mt-0.5">Code: {syllabusCode}</p>
          ) : null}
          {!compact && (
            <p className="text-xs text-text-slate mt-2 leading-relaxed">
              {description ?? meta.desc}
            </p>
          )}
        </div>
        <div className="text-right shrink-0">
          <p className="text-[9px] font-bold uppercase tracking-widest text-text-slate mb-1">
            Mastery
          </p>
          <p className={cn('text-lg font-bold tabular-nums transition-all duration-500', color)}>
            {progressPerc}%
          </p>
        </div>
      </div>

      <div className="mb-5">
        <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest text-text-slate mb-2">
          <span>Overall progress</span>
          <span className={color}>{progressPerc}%</span>
        </div>
        <div className="h-2 bg-bg-bright rounded-full overflow-hidden">
          <div
            className={cn('h-full rounded-full transition-all duration-700 ease-out', barColor)}
            style={{ width: `${progressPerc}%` }}
          />
        </div>
      </div>

      <div className="space-y-1">
        <p className="text-[10px] font-bold uppercase tracking-widest text-text-slate mb-2">
          Syllabus topics
        </p>
        {topics.length === 0 ? (
          <p className="text-xs text-text-slate italic py-2">No topics for {form}.</p>
        ) : (
          topics.map((topic) => {
            const done = isTopicComplete(user.progress, subjectName, topic);
            const busy = togglingTopic === `${subjectName}::${topic}`;
            return (
              <button
                key={topic}
                type="button"
                disabled={busy}
                onClick={() => onToggleTopic(subjectName, topic)}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all',
                  done
                    ? 'bg-accent-green/5 border border-accent-green/20 hover:border-accent-green/40'
                    : 'bg-bg-deep/50 border border-transparent hover:border-accent-cyan/20 hover:bg-white/5',
                  busy && 'opacity-60 cursor-wait',
                )}
              >
                <span
                  className={cn(
                    'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all duration-300',
                    done
                      ? 'border-accent-green bg-accent-green/20 text-accent-green'
                      : 'border-accent-cyan/30 text-transparent group-hover:border-accent-cyan',
                  )}
                >
                  {done ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <Circle className="w-3.5 h-3.5 text-accent-cyan/40" />
                  )}
                </span>
                <span
                  className={cn(
                    'text-sm flex-1 transition-colors duration-300',
                    done ? 'text-white font-medium' : 'text-text-slate',
                  )}
                >
                  {topic}
                </span>
                {done && (
                  <span className="text-[9px] font-bold uppercase tracking-widest text-accent-green">
                    Done
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
