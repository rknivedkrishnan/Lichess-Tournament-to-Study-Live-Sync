import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearSyncedGameIds,
  loadApiToken,
  loadSyncedGameIds,
  loadSyncPreferences,
  loadTournamentSkippedIds,
  saveApiToken,
  saveSyncedGameIds,
  saveSyncPreferences,
  saveTournamentSkippedIds,
  type StorageLike,
} from './storage';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('API token persists and clears cleanly', () => {
  const store = createMemoryStorage();
  assert.equal(loadApiToken(store), '');
  saveApiToken('lip_secret123', store);
  assert.equal(loadApiToken(store), 'lip_secret123');
  saveApiToken('', store);
  assert.equal(loadApiToken(store), '');
});

test('syncedGameIds are isolated per studyId', () => {
  const store = createMemoryStorage();
  saveSyncedGameIds('studyAAA', new Set(['game0001', 'game0002']), store);
  saveSyncedGameIds('studyBBB', new Set(['game0003']), store);

  assert.deepEqual(Array.from(loadSyncedGameIds('studyAAA', store)), ['game0001', 'game0002']);
  assert.deepEqual(Array.from(loadSyncedGameIds('studyBBB', store)), ['game0003']);

  clearSyncedGameIds('studyAAA', store);
  assert.equal(loadSyncedGameIds('studyAAA', store).size, 0);
  assert.equal(loadSyncedGameIds('studyBBB', store).size, 1);
});

test('tournament skipped IDs and sync preferences persist accurately', () => {
  const store = createMemoryStorage();
  saveTournamentSkippedIds('tour1234', new Set(['g1111111', 'g2222222']), store);
  assert.deepEqual(Array.from(loadTournamentSkippedIds('tour1234', store)), [
    'g1111111',
    'g2222222',
  ]);

  saveSyncPreferences(
    {
      tournamentUrl: 'https://lichess.org/swiss/abc12345',
      studyUrl: 'https://lichess.org/study/xyz98765',
      pollingInterval: 15,
    },
    store
  );
  assert.deepEqual(loadSyncPreferences(store), {
    tournamentUrl: 'https://lichess.org/swiss/abc12345',
    studyUrl: 'https://lichess.org/study/xyz98765',
    pollingInterval: 15,
  });
});
