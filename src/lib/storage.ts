export type AchievementFlags = {
  firstComplete: boolean;
  fiveInDay: boolean;
  sevenDayStreak: boolean;
  hundredTotal: boolean;
};

export type Stats = {
  totalCompleted: number;
  dailyCompleted: Record<string, number>;
  streakDays: number;
};

export type GameState = {
  currentXP: number;
  currentLevel: number;
  achievements: AchievementFlags;
  stats: Stats;
};

export type TaskSnapshotEntry = {
  status: 'needsAction' | 'completed';
  completed?: string | null;
};

export type TaskSnapshot = Record<string, TaskSnapshotEntry>;

export type XPRules = {
  baseComplete: number;
  beforeDueBonus: number;
  dailyComboBonus: number;
  comboThreshold: number;
};

export type Settings = {
  autoSyncEnabled: boolean;
  autoSyncIntervalMin: number;
  xpRules: XPRules;
};

export type SyncMetadata = {
  lastSyncedAt?: string;
};

export type EventLogEntry = {
  type: 'TASK_COMPLETED';
  taskId: string;
  taskListId: string;
  timestamp: string;
  xpGained: number;
  meta: {
    beforeDue: boolean;
    dailyCombo: boolean;
  };
};

const DEFAULT_GAME_STATE: GameState = {
  currentXP: 0,
  currentLevel: 1,
  achievements: {
    firstComplete: false,
    fiveInDay: false,
    sevenDayStreak: false,
    hundredTotal: false,
  },
  stats: {
    totalCompleted: 0,
    dailyCompleted: {},
    streakDays: 0,
  },
};

export const DEFAULT_SETTINGS: Settings = {
  autoSyncEnabled: false,
  autoSyncIntervalMin: 15,
  xpRules: {
    baseComplete: 10,
    beforeDueBonus: 5,
    dailyComboBonus: 2,
    comboThreshold: 3,
  },
};

const STORAGE_KEYS = {
  gameState: 'gameState',
  snapshot: 'lastSnapshot',
  settings: 'settings',
  syncMeta: 'syncMetadata',
  eventLog: 'eventLog',
} as const;

async function getValue<T>(key: string, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    chrome.storage.local.get([key], (result) => {
      if (chrome.runtime.lastError) {
        resolve(fallback);
        return;
      }
      resolve((result[key] as T) ?? fallback);
    });
  });
}

async function setValue<T>(key: string, value: T): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set({ [key]: value }, () => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
        return;
      }
      resolve();
    });
  });
}

export async function loadGameState(): Promise<GameState> {
  return getValue<GameState>(STORAGE_KEYS.gameState, DEFAULT_GAME_STATE);
}

export async function saveGameState(gameState: GameState): Promise<void> {
  await setValue(STORAGE_KEYS.gameState, gameState);
}

export async function loadSnapshot(): Promise<TaskSnapshot> {
  return getValue<TaskSnapshot>(STORAGE_KEYS.snapshot, {});
}

export async function saveSnapshot(snapshot: TaskSnapshot): Promise<void> {
  await setValue(STORAGE_KEYS.snapshot, snapshot);
}

export async function loadSettings(): Promise<Settings> {
  const stored = await getValue<Settings>(STORAGE_KEYS.settings, DEFAULT_SETTINGS);
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    xpRules: {
      ...DEFAULT_SETTINGS.xpRules,
      ...(stored?.xpRules ?? {}),
    },
  };
}

export async function saveSettings(settings: Settings): Promise<void> {
  const normalized: Settings = {
    ...settings,
    autoSyncIntervalMin: Math.max(15, Math.floor(settings.autoSyncIntervalMin)),
  };
  await setValue(STORAGE_KEYS.settings, normalized);
}

export async function loadSyncMetadata(): Promise<SyncMetadata> {
  return getValue<SyncMetadata>(STORAGE_KEYS.syncMeta, {});
}

export async function saveSyncMetadata(meta: SyncMetadata): Promise<void> {
  await setValue(STORAGE_KEYS.syncMeta, meta);
}

export async function loadEventLog(): Promise<EventLogEntry[]> {
  return getValue<EventLogEntry[]>(STORAGE_KEYS.eventLog, []);
}

export async function saveEventLog(entries: EventLogEntry[]): Promise<void> {
  await setValue(STORAGE_KEYS.eventLog, entries);
}

export async function ensureInitialized(): Promise<void> {
  const [gameState, settings] = await Promise.all([
    loadGameState(),
    loadSettings(),
  ]);
  await Promise.all([
    saveGameState(gameState),
    saveSettings(settings),
  ]);
}

export { STORAGE_KEYS, DEFAULT_GAME_STATE };
