import styles from './options.css';
import { Settings, DEFAULT_SETTINGS } from '../lib/storage';

type State = {
  settings?: Settings;
  saving: boolean;
  message?: string;
  error?: string;
};

const root = document.getElementById('options-root') as HTMLDivElement;
const style = document.createElement('style');
style.textContent = styles;
document.head.appendChild(style);

let state: State = { saving: false };

function setState(next: Partial<State>) {
  state = { ...state, ...next };
  render();
}

async function loadSettingsFromBackground() {
  try {
    const response = await chrome.runtime.sendMessage({ type: 'GET_STATE' });
    setState({ settings: (response?.settings as Settings) ?? DEFAULT_SETTINGS });
  } catch (error) {
    setState({ error: (error as Error).message });
  }
}

async function saveSettingsToBackground(settings: Settings) {
  setState({ saving: true, message: undefined, error: undefined });
  try {
    await chrome.runtime.sendMessage({ type: 'SAVE_SETTINGS', settings });
    setState({ saving: false, message: 'Saved successfully' });
  } catch (error) {
    setState({ saving: false, error: (error as Error).message });
  }
}

function handleSubmit(e: Event) {
  e.preventDefault();
  const form = e.target as HTMLFormElement;
  const formData = new FormData(form);
  const nextSettings: Settings = {
    autoSyncEnabled: Boolean(formData.get('autoSyncEnabled')),
    autoSyncIntervalMin: Math.max(15, Number(formData.get('autoSyncIntervalMin')) || 15),
    xpRules: {
      baseComplete: Number(formData.get('baseComplete')) || DEFAULT_SETTINGS.xpRules.baseComplete,
      beforeDueBonus: Number(formData.get('beforeDueBonus')) || DEFAULT_SETTINGS.xpRules.beforeDueBonus,
      dailyComboBonus: Number(formData.get('dailyComboBonus')) || DEFAULT_SETTINGS.xpRules.dailyComboBonus,
      comboThreshold: Number(formData.get('comboThreshold')) || DEFAULT_SETTINGS.xpRules.comboThreshold,
    },
  };
  saveSettingsToBackground(nextSettings);
}

function render() {
  if (!root) return;
  const s = state.settings ?? DEFAULT_SETTINGS;
  root.innerHTML = `
    <div class="container">
      <div class="card">
        <h1>TaskQuest Settings</h1>
        <form id="settings-form">
          <label>
            <span>Auto sync (min 15min interval)</span>
            <input type="checkbox" name="autoSyncEnabled" ${s.autoSyncEnabled ? 'checked' : ''} />
          </label>
          <label>
            <span>Auto sync interval (minutes)</span>
            <input type="number" min="15" name="autoSyncIntervalMin" value="${s.autoSyncIntervalMin}" />
          </label>
          <h2>XP Rules</h2>
          <label>
            <span>Base XP per completion</span>
            <input type="number" name="baseComplete" value="${s.xpRules.baseComplete}" />
          </label>
          <label>
            <span>Before due bonus</span>
            <input type="number" name="beforeDueBonus" value="${s.xpRules.beforeDueBonus}" />
          </label>
          <label>
            <span>Daily combo bonus (3rd+ task)</span>
            <input type="number" name="dailyComboBonus" value="${s.xpRules.dailyComboBonus}" />
          </label>
          <label>
            <span>Combo threshold</span>
            <input type="number" name="comboThreshold" value="${s.xpRules.comboThreshold}" />
          </label>
          <button type="submit" ${state.saving ? 'disabled' : ''}>${state.saving ? 'Saving…' : 'Save'}</button>
        </form>
        <div class="status">Auto sync runs with chrome.alarms; default OFF.</div>
        ${state.message ? `<div class="status">${state.message}</div>` : ''}
        ${state.error ? `<div class="error">${state.error}</div>` : ''}
      </div>
    </div>
  `;

  const form = document.getElementById('settings-form');
  form?.addEventListener('submit', handleSubmit);
}

loadSettingsFromBackground();
render();
