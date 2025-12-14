import { CompletionEvent } from './diffDetector';
import { GameState, Settings } from './storage';

export type AppliedEventResult = {
  event: CompletionEvent;
  xpGained: number;
  beforeDue: boolean;
  dailyCombo: boolean;
};

export type ApplyResult = {
  state: GameState;
  totalXPGained: number;
  levelUps: number;
  achievementsUnlocked: (keyof GameState['achievements'])[];
  eventResults: AppliedEventResult[];
};

export function requiredXP(level: number): number {
  return 50 + level * 25;
}

function formatDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function parseDate(value?: string | null): Date {
  if (!value) return new Date();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function computeStreak(dailyCompleted: Record<string, number>): number {
  let streak = 0;
  const cursor = new Date();
  while (true) {
    const key = formatDay(cursor);
    if (dailyCompleted[key] && dailyCompleted[key] > 0) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

export function applyCompletionEvents(
  events: CompletionEvent[],
  gameState: GameState,
  settings: Settings,
): ApplyResult {
  let state = { ...gameState, stats: { ...gameState.stats, dailyCompleted: { ...gameState.stats.dailyCompleted } } };
  const achievementsUnlocked: (keyof GameState['achievements'])[] = [];
  let totalXPGained = 0;
  let levelUps = 0;
  const eventResults: AppliedEventResult[] = [];

  for (const event of events) {
    const completedAt = parseDate(event.completedTime);
    const dayKey = formatDay(completedAt);
    const beforeDue = Boolean(event.due && new Date(event.due).getTime() > completedAt.getTime());
    const dailyCountBefore = state.stats.dailyCompleted[dayKey] ?? 0;
    const willBeCombo = dailyCountBefore + 1 >= settings.xpRules.comboThreshold;

    let xpGained = settings.xpRules.baseComplete;
    if (beforeDue) {
      xpGained += settings.xpRules.beforeDueBonus;
    }
    if (willBeCombo) {
      xpGained += settings.xpRules.dailyComboBonus;
    }

    totalXPGained += xpGained;
    state = {
      ...state,
      currentXP: state.currentXP + xpGained,
      stats: {
        ...state.stats,
        totalCompleted: state.stats.totalCompleted + 1,
        dailyCompleted: {
          ...state.stats.dailyCompleted,
          [dayKey]: dailyCountBefore + 1,
        },
      },
    };

    eventResults.push({ event, xpGained, beforeDue, dailyCombo: willBeCombo });
  }

  // Level up loop
  let xp = state.currentXP;
  let level = state.currentLevel;
  while (xp >= requiredXP(level)) {
    xp -= requiredXP(level);
    level += 1;
    levelUps += 1;
  }
  state = { ...state, currentXP: xp, currentLevel: level };

  // Streaks and achievements
  const streakDays = computeStreak(state.stats.dailyCompleted);
  state = { ...state, stats: { ...state.stats, streakDays } };

  const achievements = { ...state.achievements };
  const achievementChecks: Array<[keyof typeof achievements, boolean]> = [
    ['firstComplete', state.stats.totalCompleted >= 1],
    ['fiveInDay', Object.values(state.stats.dailyCompleted).some((count) => count >= 5)],
    ['sevenDayStreak', streakDays >= 7],
    ['hundredTotal', state.stats.totalCompleted >= 100],
  ];

  for (const [key, met] of achievementChecks) {
    if (met && !achievements[key]) {
      achievements[key] = true;
      achievementsUnlocked.push(key);
    }
  }

  state = { ...state, achievements };

  return { state, totalXPGained, levelUps, achievementsUnlocked, eventResults };
}
