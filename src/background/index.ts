import { detectCompletions } from '../lib/diffDetector';
import { applyCompletionEvents } from '../lib/gameEngine';
import { getAllTasks, TaskWithList } from '../lib/googleTasksClient';
import {
  DEFAULT_SETTINGS,
  ensureInitialized,
  loadSettings,
  loadSnapshot,
  loadSyncMetadata,
  saveSettings,
  saveSnapshot,
  saveSyncMetadata,
  Settings,
} from '../lib/storage';
import { LocalGameStateRepository } from '../lib/repository';

const repository = new LocalGameStateRepository();
const AUTO_ALARM_NAME = 'taskquest-auto-sync';
const ACHIEVEMENT_LABELS: Record<string, string> = {
  firstComplete: 'First task completed!',
  fiveInDay: '5 tasks in a day!',
  sevenDayStreak: '7-day streak achieved!',
  hundredTotal: '100 tasks completed!',
};

type SyncTrigger = 'manual' | 'popup' | 'auto';

type SyncResponse = {
  ok: boolean;
  error?: string;
  eventsProcessed: number;
  totalXPGained: number;
  levelUps: number;
  achievementsUnlocked: string[];
  tasksSample: TaskWithList[];
  lastSyncedAt?: string;
};

function formatDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function pickTodayTasks(tasks: TaskWithList[]): TaskWithList[] {
  const todayKey = formatDay(new Date());
  const uncompleted = tasks.filter((task) => task.status !== 'completed');
  uncompleted.sort((a, b) => {
    const dueA = a.due ?? '';
    const dueB = b.due ?? '';
    if (dueA === dueB) return a.title.localeCompare(b.title);
    if (!dueA) return 1;
    if (!dueB) return -1;
    return dueA.localeCompare(dueB);
  });
  const prioritized = uncompleted.filter((task) => task.due?.slice(0, 10) === todayKey);
  const others = uncompleted.filter((task) => task.due?.slice(0, 10) !== todayKey);
  return [...prioritized, ...others].slice(0, 5);
}

async function scheduleAutoSync(settings?: Settings): Promise<void> {
  const currentSettings = settings ?? (await loadSettings());
  await chrome.alarms.clear(AUTO_ALARM_NAME);
  if (currentSettings.autoSyncEnabled) {
    chrome.alarms.create(AUTO_ALARM_NAME, {
      periodInMinutes: Math.max(15, currentSettings.autoSyncIntervalMin),
      delayInMinutes: 1,
    });
  }
}

function notify(id: string, title: string, message: string): void {
  chrome.notifications.create(id, {
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/icon128.png'),
    title,
    message,
    silent: false,
  });
}

async function runSync(trigger: SyncTrigger): Promise<SyncResponse> {
  const interactive = trigger !== 'auto';
  const prevSnapshot = await loadSnapshot();
  const settings = await loadSettings();
  let tasks: TaskWithList[] = [];

  try {
    tasks = await getAllTasks(interactive);
    const { events, snapshot } = detectCompletions(prevSnapshot, tasks);

    let totalXPGained = 0;
    let levelUps = 0;
    let achievementsUnlocked: string[] = [];

    if (events.length > 0) {
      const currentState = await repository.get();
      const applyResult = applyCompletionEvents(events, currentState, settings);
      await repository.save(applyResult.state);
      for (const r of applyResult.eventResults) {
        await repository.appendEvent({
          type: 'TASK_COMPLETED',
          taskId: r.event.taskId,
          taskListId: r.event.taskListId,
          timestamp: new Date().toISOString(),
          xpGained: r.xpGained,
          meta: { beforeDue: r.beforeDue, dailyCombo: r.dailyCombo },
        });
      }
      totalXPGained = applyResult.totalXPGained;
      levelUps = applyResult.levelUps;
      achievementsUnlocked = applyResult.achievementsUnlocked as string[];

      if (totalXPGained > 0) {
        notify('taskquest-xp', 'XP earned', `+${totalXPGained} XP from completed tasks`);
      }
      if (levelUps > 0) {
        notify('taskquest-level', 'Level up!', `You reached level ${applyResult.state.currentLevel}`);
      }
      for (const a of achievementsUnlocked) {
        const label = ACHIEVEMENT_LABELS[a] ?? a;
        notify(`taskquest-achievement-${a}`, 'Achievement unlocked', label);
      }
    }

    await saveSnapshot(snapshot);
    const syncedAt = new Date().toISOString();
    await saveSyncMetadata({ lastSyncedAt: syncedAt });

    return {
      ok: true,
      eventsProcessed: events.length,
      totalXPGained,
      levelUps,
      achievementsUnlocked,
      tasksSample: pickTodayTasks(tasks),
      lastSyncedAt: syncedAt,
    };
  } catch (error) {
    console.error('sync failed', error);
    return {
      ok: false,
      error: (error as Error).message,
      eventsProcessed: 0,
      totalXPGained: 0,
      levelUps: 0,
      achievementsUnlocked: [],
      tasksSample: pickTodayTasks(tasks),
    };
  }
}

ensureInitialized()
  .then(() => scheduleAutoSync())
  .catch((err) => console.error('initialization failed', err));

chrome.runtime.onInstalled.addListener(async () => {
  await ensureInitialized();
  await scheduleAutoSync();
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const handle = async () => {
    try {
      switch (message?.type) {
        case 'REQUEST_SYNC': {
          const trigger: SyncTrigger = message.trigger ?? 'manual';
          const response = await runSync(trigger);
          const gameState = await repository.get();
          const settings = await loadSettings();
          const syncMeta = await loadSyncMetadata();
          sendResponse({ ...response, gameState, settings, syncMeta });
          return;
        }
        case 'GET_STATE': {
          const [gameState, settings, syncMeta] = await Promise.all([
            repository.get(),
            loadSettings(),
            loadSyncMetadata(),
          ]);
          sendResponse({ gameState, settings, syncMeta });
          return;
        }
        case 'SAVE_SETTINGS': {
          const newSettings: Settings = {
            ...DEFAULT_SETTINGS,
            ...message.settings,
            xpRules: {
              ...DEFAULT_SETTINGS.xpRules,
              ...(message.settings?.xpRules ?? {}),
            },
          };
          await saveSettings(newSettings);
          await scheduleAutoSync(newSettings);
          sendResponse({ ok: true });
          return;
        }
        default:
          sendResponse({ ok: false, error: 'Unknown message' });
      }
    } catch (error) {
      console.error('message handling failed', error);
      sendResponse({ ok: false, error: (error as Error).message });
    }
  };

  handle();
  return true;
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === AUTO_ALARM_NAME) {
    await runSync('auto');
  }
});
