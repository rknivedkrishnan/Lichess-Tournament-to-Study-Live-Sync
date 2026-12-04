import test from 'node:test';
import assert from 'node:assert/strict';
import { runSyncCycle } from './syncEngine';
import type { ParsedStudy, ParsedTournament, SyncStatus } from './types';

function makePgn(id: string, white: string, black: string, result = '1-0'): string {
  return `[Event "Club Arena"]
[Site "https://lichess.org/${id}"]
[White "${white}"]
[Black "${black}"]
[Result "${result}"]
[Opening "Italian Game"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 ${result}`;
}

const TOURNAMENT: ParsedTournament = {
  type: 'arena',
  id: 'ctSQAgH1',
  normalizedUrl: 'https://lichess.org/tournament/ctSQAgH1',
};

const STUDY: ParsedStudy = {
  id: 'xyz98765',
  normalizedUrl: 'https://lichess.org/study/xyz98765',
};

test('runSyncCycle fetches PGNs, deduplicates, uploads sequentially with 1s delay and proper headers', async () => {
  const calls: Array<{ url: string; method: string; headers: Record<string, string>; body?: string }> = [];
  const delays: number[] = [];
  const syncedIds = new Set<string>(['already1']);

  const payload = [
    makePgn('already1', 'OldWhite', 'OldBlack', '1-0'),
    makePgn('newGame1', 'Magnus', 'Hikaru', '1-0'),
    makePgn('newGame2', 'Fabiano', 'Alireza', '0-1'),
  ].join('\n\n\n');

  const fakeFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const headers = (init?.headers ?? {}) as Record<string, string>;
    calls.push({ url, method, headers, body: init?.body ? String(init.body) : undefined });

    if (method === 'GET') {
      return new Response(payload, { status: 200 });
    }
    return new Response(JSON.stringify({ chapters: [] }), { status: 200 });
  };

  const result = await runSyncCycle({
    tournament: TOURNAMENT,
    study: STUDY,
    token: 'lip_testtoken',
    syncedGameIds: syncedIds,
    uploadDelayMs: 1000,
    fetchFn: fakeFetch,
    delayFn: async (ms) => {
      delays.push(ms);
    },
  });

  assert.equal(result.outcome, 'ok');
  assert.equal(result.totalFetched, 3);
  assert.equal(result.newDetected, 2);
  assert.equal(result.uploadedCount, 2);
  assert.equal(syncedIds.size, 3);

  // 1 GET + 2 POSTs
  assert.equal(calls.length, 3);
  assert.equal(
    calls[0].url,
    'https://lichess.org/api/tournament/ctSQAgH1/games?clocks=true&evals=false&opening=true'
  );
  assert.equal(calls[0].headers.Accept, 'application/x-chess-pgn');

  assert.equal(calls[1].url, 'https://lichess.org/api/study/xyz98765/import-pgn');
  assert.equal(calls[1].headers.Authorization, 'Bearer lip_testtoken');
  assert.equal(calls[1].headers['Content-Type'], 'application/x-www-form-urlencoded');
  const params1 = new URLSearchParams(calls[1].body);
  assert.equal(params1.get('name'), 'Magnus vs Hikaru');
  assert.match(params1.get('pgn') ?? '', /newGame1/);

  // 1-second delay between game 1 and game 2 (not after last game)
  assert.deepEqual(delays, [1000]);
});

test('runSyncCycle pauses 60s on HTTP 429 and retries the rate-limited upload', async () => {
  let postAttempts = 0;
  const statuses: Array<{ status: SyncStatus; rem?: number }> = [];
  const syncedIds = new Set<string>();

  const fakeFetch: typeof fetch = async (_input, init) => {
    if ((init?.method ?? 'GET') === 'GET') {
      return new Response(makePgn('rateLim1', 'PlayerA', 'PlayerB', '1/2-1/2'), { status: 200 });
    }
    postAttempts += 1;
    if (postAttempts === 1) {
      return new Response('Too Many Requests', { status: 429 });
    }
    return new Response('OK', { status: 200 });
  };

  let waitTicks = 0;
  const result = await runSyncCycle({
    tournament: TOURNAMENT,
    study: STUDY,
    token: 'lip_testtoken',
    syncedGameIds: syncedIds,
    rateLimitWaitSeconds: 60,
    fetchFn: fakeFetch,
    delayFn: async () => {
      waitTicks += 1;
    },
    onStatusChange: (status, rem) => {
      statuses.push({ status, rem });
    },
  });

  assert.equal(result.outcome, 'ok');
  assert.equal(postAttempts, 2);
  assert.equal(waitTicks, 60);
  assert.equal(syncedIds.has('rateLim1'), true);
  assert.equal(statuses.some((s) => s.status === 'rate_limited' && s.rem === 60), true);
  assert.equal(statuses.some((s) => s.status === 'rate_limited' && s.rem === 1), true);
});

test('runSyncCycle enforces the 64-chapter limit and pauses with remaining count', async () => {
  const syncedIds = new Set<string>();
  for (let i = 0; i < 63; i++) {
    syncedIds.add(`prev${String(i).padStart(4, '0')}`);
  }

  let postCount = 0;
  let limitCallbackRemaining: number | null = null;

  const payload = [
    makePgn('capGame1', 'W1', 'B1', '1-0'),
    makePgn('capGame2', 'W2', 'B2', '0-1'),
    makePgn('capGame3', 'W3', 'B3', '1-0'),
  ].join('\n\n\n');

  const fakeFetch: typeof fetch = async (_input, init) => {
    if ((init?.method ?? 'GET') === 'GET') {
      return new Response(payload, { status: 200 });
    }
    postCount += 1;
    return new Response('OK', { status: 200 });
  };

  const result = await runSyncCycle({
    tournament: TOURNAMENT,
    study: STUDY,
    token: 'lip_testtoken',
    syncedGameIds: syncedIds,
    fetchFn: fakeFetch,
    delayFn: async () => {},
    onChapterLimitReached: (remaining) => {
      limitCallbackRemaining = remaining;
    },
  });

  assert.equal(result.outcome, 'limit_reached');
  assert.equal(postCount, 1);
  assert.equal(syncedIds.size, 64);
  assert.equal(limitCallbackRemaining, 2);
  assert.equal(result.remainingUnsynced, 2);
});
