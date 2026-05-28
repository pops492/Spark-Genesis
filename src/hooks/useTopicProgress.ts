import { useCallback, useState } from 'react';
import { setTopicProgress } from '../lib/api';
import { isTopicComplete, progressKey } from '../lib/progress';
import { User } from '../types';

export function useTopicProgress(
  user: User,
  onUpdateUser: (user: User) => void,
) {
  const [togglingTopic, setTogglingTopic] = useState<string | null>(null);

  const toggleTopic = useCallback(
    async (subjectName: string, topic: string) => {
      const key = progressKey(subjectName, topic);
      const nextCompleted = !isTopicComplete(user.progress, subjectName, topic);

      const optimistic: Record<string, boolean> = { ...user.progress, [key]: nextCompleted };
      if (!nextCompleted) {
        delete optimistic[key];
        delete optimistic[topic];
      }

      onUpdateUser({ ...user, progress: optimistic });
      setTogglingTopic(key);

      const ok = await setTopicProgress(user.id, subjectName, topic, nextCompleted);
      setTogglingTopic(null);

      if (!ok) {
        onUpdateUser(user);
        alert('Could not save progress. Check your connection and student_progress table.');
      }
    },
    [user, onUpdateUser],
  );

  return { toggleTopic, togglingTopic };
}
