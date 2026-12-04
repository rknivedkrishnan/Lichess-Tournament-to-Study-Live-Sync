import { buildStudyImportApiUrl, buildTournamentGamesApiUrl } from './lichessParser';
import { filterUnsyncedGames, parsePgnGames } from './pgn';
import {
  MAX_STUDY_CHAPTERS,
  RATE_LIMIT_WAIT_SECONDS,
  UPLOAD_DELAY_MS,
  type ActivityLogEntry,
  type ParsedGame,
  type ParsedStudy,
  type ParsedTournament,
  type SyncStatus,
} from './types';

export type LogDraft = Omit<ActivityLogEntry, 'id' | 'timestamp'>;

export type DelayFn = (ms: number, signal?: AbortSignal) => Promise<void>;

export interface SyncCycleOptions {
  tournament: ParsedTournament;
  study: ParsedStudy;
  token: string;
  syncedGameIds: Set<string>;
  skippedGameIds?: ReadonlySet<string>;
  maxChapters?: number;
  uploadDelayMs?: number;
  rateLimitWaitSeconds?: number;
  signal?: AbortSignal;
  fetchFn?: typeof fetch;
  delayFn?: DelayFn;
  onLog?: (entry: LogDraft) => void;
  onStatusChange?: (status: SyncStatus, rateLimitRemainingSeconds?: number) => void;
  onGameSynced?: (game: ParsedGame, totalSyncedInStudy: number) => void;
  onChapterLimitReached?: (remainingUnsyncedCount: number) => void;
}

export interface SyncCycleResult {
  outcome: 'ok' | 'aborted' | 'limit_reached' | 'auth_error' | 'error';
  totalFetched: number;
  newDetected: number;
  uploadedCount: number;
  remainingUnsynced: number;
  errorMessage?: string;
}

export function abortableDelay(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }
  if (ms <= 0) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, ms);

    const onAbort = () => {
      clearTimeout(timer);
      cleanup();
      reject(new DOMException('Aborted', 'AbortError'));
    };

    const cleanup = () => {
      signal?.removeEventListener('abort', onAbort);
    };

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function isAbortError(err: unknown): boolean {
  return (
    err instanceof Error &&
    (err.name === 'AbortError' || err.message.toLowerCase().includes('aborted'))
  );
}

async function waitForRateLimit(
  waitSeconds: number,
  delayFn: DelayFn,
  signal: AbortSignal | undefined,
  onStatusChange?: (status: SyncStatus, rateLimitRemainingSeconds?: number) => void
): Promise<void> {
  for (let remaining = waitSeconds; remaining > 0; remaining--) {
    onStatusChange?.('rate_limited', remaining);
    await delayFn(1000, signal);
  }
  onStatusChange?.('polling', 0);
}

async function readErrorBody(response: Response): Promise<string> {
  try {
    const text = await response.text();
    return text.slice(0, 240).trim();
  } catch {
    return '';
  }
}

export async function runSyncCycle(options: SyncCycleOptions): Promise<SyncCycleResult> {
  const {
    tournament,
    study,
    token,
    syncedGameIds,
    skippedGameIds,
    maxChapters = MAX_STUDY_CHAPTERS,
    uploadDelayMs = UPLOAD_DELAY_MS,
    rateLimitWaitSeconds = RATE_LIMIT_WAIT_SECONDS,
    signal,
    fetchFn = fetch,
    delayFn = abortableDelay,
    onLog,
    onStatusChange,
    onGameSynced,
    onChapterLimitReached,
  } = options;

  if (syncedGameIds.size >= maxChapters) {
    onLog?.({
      kind: 'limit_reached',
      message: `Study ${study.id} has reached the ${maxChapters}-chapter limit.`,
      detail: 'Paste a new Lichess Study URL to continue syncing remaining games.',
    });
    onChapterLimitReached?.(0);
    return {
      outcome: 'limit_reached',
      totalFetched: 0,
      newDetected: 0,
      uploadedCount: 0,
      remainingUnsynced: 0,
    };
  }

  onStatusChange?.('polling');

  const gamesUrl = buildTournamentGamesApiUrl(tournament);
  let pgnText = '';

  // Step 1: Fetch finished tournament games (with HTTP 429 retry handling)
  while (true) {
    if (signal?.aborted) {
      return {
        outcome: 'aborted',
        totalFetched: 0,
        newDetected: 0,
        uploadedCount: 0,
        remainingUnsynced: 0,
      };
    }

    try {
      const response = await fetchFn(gamesUrl, {
        method: 'GET',
        headers: {
          Accept: 'application/x-chess-pgn',
        },
        signal,
      });

      if (response.status === 429) {
        onLog?.({
          kind: 'rate_limit',
          message: `Lichess API rate limited while fetching games (HTTP 429). Waiting ${rateLimitWaitSeconds}s before retrying.`,
        });
        await waitForRateLimit(rateLimitWaitSeconds, delayFn, signal, onStatusChange);
        continue;
      }

      if (!response.ok) {
        const body = await readErrorBody(response);
        const message =
          response.status === 404
            ? `Tournament ${tournament.id} not found on Lichess (HTTP 404). Verify the tournament URL.`
            : `Failed to fetch tournament games (HTTP ${response.status}).`;
        onLog?.({
          kind: 'error',
          message,
          detail: body || undefined,
        });
        return {
          outcome: 'error',
          totalFetched: 0,
          newDetected: 0,
          uploadedCount: 0,
          remainingUnsynced: 0,
          errorMessage: message,
        };
      }

      pgnText = await response.text();
      break;
    } catch (err) {
      if (signal?.aborted || isAbortError(err)) {
        return {
          outcome: 'aborted',
          totalFetched: 0,
          newDetected: 0,
          uploadedCount: 0,
          remainingUnsynced: 0,
        };
      }
      const message =
        err instanceof Error
          ? `Network error fetching tournament games: ${err.message}`
          : 'Network error fetching tournament games.';
      onLog?.({
        kind: 'error',
        message,
      });
      return {
        outcome: 'error',
        totalFetched: 0,
        newDetected: 0,
        uploadedCount: 0,
        remainingUnsynced: 0,
        errorMessage: message,
      };
    }
  }

  // Step 2: Parse & deduplicate
  const allGames = parsePgnGames(pgnText);
  const newGames = filterUnsyncedGames(allGames, syncedGameIds, skippedGameIds);

  if (newGames.length === 0) {
    onLog?.({
      kind: 'info',
      message:
        allGames.length === 0
          ? `Polled ${tournament.type === 'swiss' ? 'Swiss' : 'Arena'} ${tournament.id} — no finished games yet.`
          : `Polled ${tournament.type === 'swiss' ? 'Swiss' : 'Arena'} ${tournament.id} — ${allGames.length} finished game${allGames.length === 1 ? '' : 's'} checked, all up to date.`,
    });
    return {
      outcome: 'ok',
      totalFetched: allGames.length,
      newDetected: 0,
      uploadedCount: 0,
      remainingUnsynced: 0,
    };
  }

  onLog?.({
    kind: 'info',
    message: `Detected ${newGames.length} newly finished game${newGames.length === 1 ? '' : 's'} to import into study ${study.id}.`,
  });

  // Step 3: Upload sequentially with 1-second spacing & 429 retry + 64-chapter limit safeguard
  const importUrl = buildStudyImportApiUrl(study.id);
  let uploadedCount = 0;

  for (let i = 0; i < newGames.length; i++) {
    if (signal?.aborted) {
      return {
        outcome: 'aborted',
        totalFetched: allGames.length,
        newDetected: newGames.length,
        uploadedCount,
        remainingUnsynced: newGames.length - i,
      };
    }

    if (syncedGameIds.size >= maxChapters) {
      const remaining = newGames.length - i;
      onLog?.({
        kind: 'limit_reached',
        message: `Reached the 64-chapter limit for study ${study.id}. Sync paused automatically.`,
        detail: `${remaining} remaining game${remaining === 1 ? '' : 's'} waiting — paste a new Study URL to continue.`,
      });
      onChapterLimitReached?.(remaining);
      return {
        outcome: 'limit_reached',
        totalFetched: allGames.length,
        newDetected: newGames.length,
        uploadedCount,
        remainingUnsynced: remaining,
      };
    }

    const game = newGames[i];
    const chapterTitle = `${game.white} vs ${game.black}`;

    onLog?.({
      kind: 'detected',
      message: `Importing ${game.white} vs. ${game.black}`,
      game: {
        gameId: game.gameId,
        white: game.white,
        black: game.black,
        result: game.result,
        opening: game.opening,
        siteUrl: game.siteUrl,
      },
    });

    let uploadedCurrentGame = false;

    while (!uploadedCurrentGame) {
      if (signal?.aborted) {
        return {
          outcome: 'aborted',
          totalFetched: allGames.length,
          newDetected: newGames.length,
          uploadedCount,
          remainingUnsynced: newGames.length - i,
        };
      }

      try {
        const formBody = new URLSearchParams({
          pgn: game.pgn,
          name: chapterTitle,
        });

        const response = await fetchFn(importUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token.trim()}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: formBody.toString(),
          signal,
        });

        if (response.status === 429) {
          onLog?.({
            kind: 'rate_limit',
            message: `Rate limited by Lichess (HTTP 429). Waiting ${rateLimitWaitSeconds}s before retrying ${game.white} vs. ${game.black}.`,
          });
          await waitForRateLimit(rateLimitWaitSeconds, delayFn, signal, onStatusChange);
          continue;
        }

        if (response.status === 401 || response.status === 403) {
          const body = await readErrorBody(response);
          const message = `Authorization failed (HTTP ${response.status}). Ensure your Personal API Token is valid and has the study:write scope.`;
          onLog?.({
            kind: 'error',
            message,
            detail: body || undefined,
          });
          return {
            outcome: 'auth_error',
            totalFetched: allGames.length,
            newDetected: newGames.length,
            uploadedCount,
            remainingUnsynced: newGames.length - i,
            errorMessage: message,
          };
        }

        if (!response.ok) {
          const body = await readErrorBody(response);
          const lowerBody = body.toLowerCase();
          if (
            response.status === 400 &&
            (lowerBody.includes('64') || lowerBody.includes('chapter'))
          ) {
            const remaining = newGames.length - i;
            onLog?.({
              kind: 'limit_reached',
              message: `Study ${study.id} is full (64-chapter limit reported by Lichess). Sync paused.`,
              detail: body || 'Paste a new Study URL to continue syncing remaining games.',
            });
            onChapterLimitReached?.(remaining);
            return {
              outcome: 'limit_reached',
              totalFetched: allGames.length,
              newDetected: newGames.length,
              uploadedCount,
              remainingUnsynced: remaining,
            };
          }

          const message =
            response.status === 404
              ? `Study ${study.id} not found or inaccessible (HTTP 404). Check the Study URL and token permissions.`
              : `Failed to import ${game.white} vs. ${game.black} (HTTP ${response.status}).`;
          onLog?.({
            kind: 'error',
            message,
            detail: body || undefined,
          });
          return {
            outcome: 'error',
            totalFetched: allGames.length,
            newDetected: newGames.length,
            uploadedCount,
            remainingUnsynced: newGames.length - i,
            errorMessage: message,
          };
        }

        // Success
        syncedGameIds.add(game.gameId);
        uploadedCount += 1;
        uploadedCurrentGame = true;
        const chapterNumber = syncedGameIds.size;

        onGameSynced?.(game, chapterNumber);
        onLog?.({
          kind: 'synced',
          message: `Added to study (Chapter ${chapterNumber}/${maxChapters})`,
          game: {
            gameId: game.gameId,
            white: game.white,
            black: game.black,
            result: game.result,
            opening: game.opening,
            siteUrl: game.siteUrl,
            chapterNumber,
          },
        });

        // Immediately trigger safeguard if this upload hit the 64-chapter cap
        if (chapterNumber >= maxChapters) {
          const remaining = newGames.length - (i + 1);
          onLog?.({
            kind: 'limit_reached',
            message: `Study ${study.id} reached ${maxChapters}/${maxChapters} chapters. Syncing paused automatically.`,
            detail:
              remaining > 0
                ? `${remaining} remaining game${remaining === 1 ? '' : 's'} left in this tournament — paste a new Study URL to continue.`
                : 'Lichess studies allow a maximum of 64 chapters. Paste a new Study URL to continue syncing future games.',
          });
          onChapterLimitReached?.(remaining);
          return {
            outcome: 'limit_reached',
            totalFetched: allGames.length,
            newDetected: newGames.length,
            uploadedCount,
            remainingUnsynced: remaining,
          };
        }

        // Respect Lichess rate limits: 1-second delay between sequential uploads
        if (i < newGames.length - 1) {
          await delayFn(uploadDelayMs, signal);
        }
      } catch (err) {
        if (signal?.aborted || isAbortError(err)) {
          return {
            outcome: 'aborted',
            totalFetched: allGames.length,
            newDetected: newGames.length,
            uploadedCount,
            remainingUnsynced: newGames.length - i,
          };
        }
        const message =
          err instanceof Error
            ? `Network error uploading ${game.white} vs. ${game.black}: ${err.message}`
            : `Network error uploading ${game.white} vs. ${game.black}.`;
        onLog?.({
          kind: 'error',
          message,
        });
        return {
          outcome: 'error',
          totalFetched: allGames.length,
          newDetected: newGames.length,
          uploadedCount,
          remainingUnsynced: newGames.length - i,
          errorMessage: message,
        };
      }
    }
  }

  return {
    outcome: 'ok',
    totalFetched: allGames.length,
    newDetected: newGames.length,
    uploadedCount,
    remainingUnsynced: 0,
  };
}
