import { TaskSnapshot, TaskSnapshotEntry } from './storage';
import { TaskWithList } from './googleTasksClient';

export type CompletionEvent = {
  taskId: string;
  taskListId: string;
  title: string;
  completedTime?: string | null;
  due?: string;
};

function makeKey(task: TaskWithList): string {
  return `${task.taskListId}:${task.id}`;
}

export function detectCompletions(
  prevSnapshot: TaskSnapshot,
  tasks: TaskWithList[],
): { events: CompletionEvent[]; snapshot: TaskSnapshot } {
  const snapshot: TaskSnapshot = {};
  const events: CompletionEvent[] = [];

  for (const task of tasks) {
    const key = makeKey(task);
    const entry: TaskSnapshotEntry = {
      status: task.status,
      completed: task.completed ?? null,
    };
    snapshot[key] = entry;

    const prev = prevSnapshot[key];
    const completedNow = task.status === 'completed';
    const prevCompleted = prev?.status === 'completed';
    const prevCompletedTime = prev?.completed ?? null;
    const currentCompletedTime = task.completed ?? null;

    if (!completedNow) {
      continue;
    }

    const statusBecameCompleted = !prevCompleted;
    const completedTimeChanged =
      prevCompleted && prevCompletedTime && currentCompletedTime && prevCompletedTime !== currentCompletedTime;

    if (statusBecameCompleted || completedTimeChanged) {
      events.push({
        taskId: task.id,
        taskListId: task.taskListId,
        title: task.title,
        completedTime: currentCompletedTime,
        due: task.due,
      });
    }
  }

  return { events, snapshot };
}
