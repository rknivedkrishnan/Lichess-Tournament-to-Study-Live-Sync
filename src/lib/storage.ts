import type { PollingIntervalSeconds } from './types';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SyncPreferences {
  tournamentUrl: string;
  studyUrl: string;
  pollingInterval: PollingIntervalSeconds;
}

const TOKEN_KEY = 'lichess_live_sync_token';
const PREFS_KEY = 'lichess_live_sync_prefs';
const THEME_KEY = 'lichess_live_sync_theme';
const STUDY_GAMES_PREFIX = 'lichess_live_sync_study_games_';
const TOURNAMENT_SKIPPED_PREFIX = 'lichess_live_sync_tournament_skipped_';

function resolveStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadApiToken(storage?: StorageLike): string {
  const store = resolveStorage(storage);
  if (!store) return '';
  try {
    return store.getItem(TOKEN_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveApiToken(token: string, storage?: StorageLike): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    if (token) {
      store.setItem(TOKEN_KEY, token);
    } else {
      store.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function loadSyncedGameIds(studyId: string, storage?: StorageLike): Set<string> {
  const store = resolveStorage(storage);
  if (!store || !studyId) return new Set();
  try {
    const raw = store.getItem(`${STUDY_GAMES_PREFIX}${studyId}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is string => typeof item === 'string'));
  } catch {
    return new Set();
  }
}

export function saveSyncedGameIds(
  studyId: string,
  ids: ReadonlySet<string>,
  storage?: StorageLike
): void {
  const store = resolveStorage(storage);
  if (!store || !studyId) return;
  try {
    store.setItem(`${STUDY_GAMES_PREFIX}${studyId}`, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage errors
  }
}

export function clearSyncedGameIds(studyId: string, storage?: StorageLike): void {
  const store = resolveStorage(storage);
  if (!store || !studyId) return;
  try {
    store.removeItem(`${STUDY_GAMES_PREFIX}${studyId}`);
  } catch {
    // Ignore storage errors
  }
}

export function loadTournamentSkippedIds(tournamentId: string, storage?: StorageLike): Set<string> {
  const store = resolveStorage(storage);
  if (!store || !tournamentId) return new Set();
  try {
    const raw = store.getItem(`${TOURNAMENT_SKIPPED_PREFIX}${tournamentId}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is string => typeof item === 'string'));
  } catch {
    return new Set();
  }
}

export function saveTournamentSkippedIds(
  tournamentId: string,
  ids: ReadonlySet<string>,
  storage?: StorageLike
): void {
  const store = resolveStorage(storage);
  if (!store || !tournamentId) return;
  try {
    store.setItem(`${TOURNAMENT_SKIPPED_PREFIX}${tournamentId}`, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage errors
  }
}

export function clearTournamentSkippedIds(tournamentId: string, storage?: StorageLike): void {
  const store = resolveStorage(storage);
  if (!store || !tournamentId) return;
  try {
    store.removeItem(`${TOURNAMENT_SKIPPED_PREFIX}${tournamentId}`);
  } catch {
    // Ignore storage errors
  }
}

export function loadSyncPreferences(storage?: StorageLike): SyncPreferences {
  const defaults: SyncPreferences = {
    tournamentUrl: '',
    studyUrl: '',
    pollingInterval: 30,
  };
  const store = resolveStorage(storage);
  if (!store) return defaults;
  try {
    const raw = store.getItem(PREFS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const interval = parsed?.pollingInterval;
    return {
      tournamentUrl: typeof parsed?.tournamentUrl === 'string' ? parsed.tournamentUrl : '',
      studyUrl: typeof parsed?.studyUrl === 'string' ? parsed.studyUrl : '',
      pollingInterval: interval === 15 || interval === 30 || interval === 60 ? interval : 30,
    };
  } catch {
    return defaults;
  }
}

export function saveSyncPreferences(prefs: SyncPreferences, storage?: StorageLike): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

export function loadTheme(storage?: StorageLike): 'dark' | 'light' {
  const store = resolveStorage(storage);
  if (!store) return 'dark';
  try {
    const saved = store.getItem(THEME_KEY);
    return saved === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveTheme(theme: 'dark' | 'light', storage?: StorageLike): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}
