import {
  GameState,
  EventLogEntry,
  loadEventLog,
  loadGameState,
  saveEventLog,
  saveGameState,
} from '../storage';

export interface GameStateRepository {
  get(): Promise<GameState>;
  save(state: GameState): Promise<void>;
  appendEvent(event: EventLogEntry): Promise<void>;
  listEvents(limit?: number): Promise<EventLogEntry[]>;
}

export class LocalGameStateRepository implements GameStateRepository {
  private maxEvents = 200;

  async get(): Promise<GameState> {
    return loadGameState();
  }

  async save(state: GameState): Promise<void> {
    await saveGameState(state);
  }

  async appendEvent(event: EventLogEntry): Promise<void> {
    const events = await loadEventLog();
    events.push(event);
    const trimmed = events.slice(-this.maxEvents);
    await saveEventLog(trimmed);
  }

  async listEvents(limit = this.maxEvents): Promise<EventLogEntry[]> {
    const events = await loadEventLog();
    return events.slice(-limit);
  }
}
