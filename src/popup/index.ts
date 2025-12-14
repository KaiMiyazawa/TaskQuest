import styles from './popup.css';
import { requiredXP } from '../lib/gameEngine';
import { TaskWithList } from '../lib/googleTasksClient';
import { GameState, Settings } from '../lib/storage';

type SyncResponsePayload = {
  ok: boolean;
  error?: string;
  eventsProcessed?: number;
  totalXPGained?: number;
  levelUps?: number;
  achievementsUnlocked?: string[];
  tasksSample?: TaskWithList[];
  lastSyncedAt?: string;
  gameState?: GameState;
  settings?: Settings;
  syncMeta?: { lastSyncedAt?: string };
};

const root = document.getElementById('app') as HTMLDivElement;
const style = document.createElement('style');
style.textContent = styles;
document.head.appendChild(style);

type UIState = {
  loading: boolean;
  syncing: boolean;
  error?: string;
  gameState?: GameState;
  settings?: Settings;
  tasks: TaskWithList[];
  lastSyncedAt?: string;
};

let state: UIState = {
  loading: true,
  syncing: false,
  tasks: [],
};

function formatDateTime(value?: string): string {
  if (!value) return 'Not synced yet';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'Not synced yet';
  return d.toLocaleString();
}

function xpInfo(gameState: GameState) {
  const need = requiredXP(gameState.currentLevel);
  const percent = Math.min(100, Math.round((gameState.currentXP / need) * 100));
  return { need, percent };
}

function setState(next: Partial<UIState>) {
  state = { ...state, ...next };
  render();
}

async function sync(trigger: 'manual' | 'popup') {
  setState({ syncing: true, error: trigger === 'manual' ? undefined : state.error });
  try {
    const response = (await chrome.runtime.sendMessage({ type: 'REQUEST_SYNC', trigger })) as SyncResponsePayload;
    if (!response.ok) {
      setState({ error: response.error ?? 'Sync failed', syncing: false, loading: false });
      return;
    }
    setState({
      gameState: response.gameState,
      settings: response.settings,
      tasks: response.tasksSample ?? [],
      lastSyncedAt: response.lastSyncedAt ?? response.syncMeta?.lastSyncedAt,
      syncing: false,
      loading: false,
      error: undefined,
    });
  } catch (error) {
    setState({ error: (error as Error).message, syncing: false, loading: false });
  }
}

function renderTasks(tasks: TaskWithList[]): string {
  if (!tasks.length) {
    return '<div class="status">No tasks for today detected. Add tasks in Google Tasks.</div>';
  }
  return `<ul>${tasks
    .map(
      (task) => `
        <li class="task-item">
          <div class="task-title">${task.title || 'Untitled task'}</div>
          <div class="task-meta">
            ${task.due ? `<span>Due ${new Date(task.due).toLocaleDateString()}</span>` : '<span>No due date</span>'}
            <span>List: ${task.taskListId}</span>
          </div>
        </li>
      `,
    )
    .join('')}</ul>`;
}

function render() {
  if (!root) return;
  if (state.loading) {
    root.innerHTML = '<div class="loader">Loading...</div>';
    return;
  }

  if (!state.gameState || !state.settings) {
    root.innerHTML = '<div class="error">Game state not initialized. Try syncing.</div>';
    return;
  }

  const { percent, need } = xpInfo(state.gameState);
  root.innerHTML = `
    <div class="container">
      <div class="header">
        <div>
          <div class="badge">TaskQuest</div>
          <div class="level">Level ${state.gameState.currentLevel}</div>
        </div>
        <div class="badge">XP ${state.gameState.currentXP} / ${need}</div>
      </div>
      <div class="progress">
        <div class="progress-bar" style="width:${percent}%"></div>
      </div>

      <div class="card tasks">
        <div class="badge" style="margin-bottom:8px">Today's focus</div>
        ${renderTasks(state.tasks)}
      </div>

      <div class="card">
        <div class="actions">
          <button id="sync-btn" ${state.syncing ? 'disabled' : ''}>${state.syncing ? 'Syncing…' : 'Sync now'}</button>
          <button class="secondary" id="settings-btn">Settings</button>
        </div>
        <div class="status">Last sync: ${formatDateTime(state.lastSyncedAt)}</div>
        ${state.error ? `<div class="error">${state.error}</div>` : ''}
      </div>
    </div>
  `;

  const syncBtn = document.getElementById('sync-btn');
  syncBtn?.addEventListener('click', () => sync('manual'));
  const settingsBtn = document.getElementById('settings-btn');
  settingsBtn?.addEventListener('click', () => chrome.runtime.openOptionsPage());
}

sync('popup');
render();
