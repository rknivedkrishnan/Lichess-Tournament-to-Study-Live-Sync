import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Monitor } from 'lucide-react';
import { ActivityLog } from './components/ActivityLog';
import { ChapterProgress } from './components/ChapterProgress';
import { ConfigPanel } from './components/ConfigPanel';
import { TopBar } from './components/TopBar';
import { parseStudyUrl, parseTournamentUrl } from './lib/lichessParser';
import {
  clearSyncedGameIds,
  loadApiToken,
  loadSyncedGameIds,
  loadSyncPreferences,
  loadTheme,
  loadTournamentSkippedIds,
  saveApiToken,
  saveSyncedGameIds,
  saveSyncPreferences,
  saveTheme,
  saveTournamentSkippedIds,
} from './lib/storage';
import { runSyncCycle, type LogDraft } from './lib/syncEngine';
import {
  MAX_STUDY_CHAPTERS,
  type ActivityLogEntry,
  type PollingIntervalSeconds,
  type SyncStatus,
} from './lib/types';

function formatTimestamp(date: Date = new Date()): string {
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

let logSeq = 0;
function createLogEntry(draft: LogDraft): ActivityLogEntry {
  logSeq += 1;
  return {
    ...draft,
    id: `${Date.now()}-${logSeq}`,
    timestamp: formatTimestamp(),
  };
}

export default function App() {
  const initialPrefs = useMemo(() => loadSyncPreferences(), []);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => loadTheme());
  const [tournamentUrl, setTournamentUrl] = useState<string>(initialPrefs.tournamentUrl);
  const [studyUrl, setStudyUrl] = useState<string>(initialPrefs.studyUrl);
  const [apiToken, setApiToken] = useState<string>(() => loadApiToken());
  const [pollingInterval, setPollingInterval] = useState<PollingIntervalSeconds>(
    initialPrefs.pollingInterval
  );

  const parsedTournament = useMemo(() => parseTournamentUrl(tournamentUrl), [tournamentUrl]);
  const parsedStudy = useMemo(() => parseStudyUrl(studyUrl), [studyUrl]);

  const [syncedCount, setSyncedCount] = useState<number>(() =>
    parsedStudy ? loadSyncedGameIds(parsedStudy.id).size : 0
  );
  const [sessionSyncedCount, setSessionSyncedCount] = useState<number>(0);
  const [status, setStatus] = useState<SyncStatus>('idle');
  const [isLiveRunning, setIsLiveRunning] = useState<boolean>(false);
  const [isCycleBusy, setIsCycleBusy] = useState<boolean>(false);
  const [rateLimitSecondsRemaining, setRateLimitSecondsRemaining] = useState<number>(0);
  const [nextPollInSeconds, setNextPollInSeconds] = useState<number | null>(null);
  const [lastCheckedTime, setLastCheckedTime] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [limitReachedRemaining, setLimitReachedRemaining] = useState<number>(0);
  const [isLimitReached, setIsLimitReached] = useState<boolean>(false);
  const [logEntries, setLogEntries] = useState<ActivityLogEntry[]>([]);

  // Mutable refs for active async polling & cancellation
  const abortControllerRef = useRef<AbortController | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isLiveRunningRef = useRef<boolean>(false);
  const pollingIntervalRef = useRef<PollingIntervalSeconds>(pollingInterval);

  useEffect(() => {
    pollingIntervalRef.current = pollingInterval;
  }, [pollingInterval]);

  // Apply light/dark theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  // Persist token in localStorage
  useEffect(() => {
    saveApiToken(apiToken);
  }, [apiToken]);

  // Persist form preferences in localStorage
  useEffect(() => {
    saveSyncPreferences({
      tournamentUrl,
      studyUrl,
      pollingInterval,
    });
  }, [tournamentUrl, studyUrl, pollingInterval]);

  // Reload per-study synced count whenever studyId changes
  useEffect(() => {
    if (!parsedStudy) {
      setSyncedCount(0);
      setIsLimitReached(false);
      setLimitReachedRemaining(0);
      return;
    }
    const existingIds = loadSyncedGameIds(parsedStudy.id);
    setSyncedCount(existingIds.size);
    setIsLimitReached(existingIds.size >= MAX_STUDY_CHAPTERS);
    if (existingIds.size < MAX_STUDY_CHAPTERS) {
      setLimitReachedRemaining(0);
    }
  }, [parsedStudy]);

  const appendLog = useCallback((draft: LogDraft) => {
    setLogEntries((prev) => [createLogEntry(draft), ...prev].slice(0, 300));
  }, []);

  const clearTimers = useCallback(() => {
    if (pollTimerRef.current !== null) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (countdownTimerRef.current !== null) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setNextPollInSeconds(null);
  }, []);

  const stopSync = useCallback(
    (logMessage?: string) => {
      isLiveRunningRef.current = false;
      setIsLiveRunning(false);
      clearTimers();

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }

      setIsCycleBusy(false);
      setRateLimitSecondsRemaining(0);
      setStatus('stopped');

      if (logMessage) {
        appendLog({
          kind: 'info',
          message: logMessage,
        });
      }
    },
    [appendLog, clearTimers]
  );

  // Clean up active loops on unmount
  useEffect(() => {
    return () => {
      if (pollTimerRef.current !== null) clearTimeout(pollTimerRef.current);
      if (countdownTimerRef.current !== null) clearInterval(countdownTimerRef.current);
      abortControllerRef.current?.abort();
    };
  }, []);

  const validateInputs = useCallback(
    (overrideStudyUrl?: string): { ok: true } | { ok: false; error: string } => {
      const targetTournament = parseTournamentUrl(tournamentUrl);
      const targetStudy = parseStudyUrl(overrideStudyUrl ?? studyUrl);

      if (!targetTournament) {
        return {
          ok: false,
          error:
            'Enter a valid Lichess Arena (/tournament/{id}) or Swiss (/swiss/{id}) tournament URL.',
        };
      }
      if (!targetStudy) {
        return {
          ok: false,
          error: 'Enter a valid Lichess Study URL (e.g. https://lichess.org/study/xyz98765).',
        };
      }
      if (!apiToken.trim()) {
        return {
          ok: false,
          error:
            'Enter your Lichess Personal API Token with the study:write scope to import games.',
        };
      }
      return { ok: true };
    },
    [apiToken, studyUrl, tournamentUrl]
  );

  const executeCycle = useCallback(
    async (scheduleNextAfter: boolean, overrideStudyUrl?: string) => {
      const targetTournament = parseTournamentUrl(tournamentUrl);
      const targetStudy = parseStudyUrl(overrideStudyUrl ?? studyUrl);
      if (!targetTournament || !targetStudy || !apiToken.trim()) return;

      clearTimers();

      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsCycleBusy(true);

      const studySyncedSet = loadSyncedGameIds(targetStudy.id);
      const tournamentSkippedSet = loadTournamentSkippedIds(targetTournament.id);

      const result = await runSyncCycle({
        tournament: targetTournament,
        study: targetStudy,
        token: apiToken.trim(),
        syncedGameIds: studySyncedSet,
        skippedGameIds: tournamentSkippedSet,
        maxChapters: MAX_STUDY_CHAPTERS,
        signal: controller.signal,
        onLog: appendLog,
        onStatusChange: (nextStatus, remainingSec) => {
          setStatus(nextStatus);
          if (nextStatus === 'rate_limited') {
            setRateLimitSecondsRemaining(remainingSec ?? 60);
          } else {
            setRateLimitSecondsRemaining(0);
          }
        },
        onGameSynced: (_game, totalInStudy) => {
          saveSyncedGameIds(targetStudy.id, studySyncedSet);
          setSyncedCount(totalInStudy);
          setSessionSyncedCount((prev) => prev + 1);
        },
        onChapterLimitReached: (remaining) => {
          saveSyncedGameIds(targetStudy.id, studySyncedSet);
          setSyncedCount(studySyncedSet.size);
          setIsLimitReached(true);
          setLimitReachedRemaining(remaining);
        },
      });

      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }

      setIsCycleBusy(false);
      setRateLimitSecondsRemaining(0);
      setLastCheckedTime(formatTimestamp());

      if (result.outcome === 'aborted') {
        return;
      }

      if (result.outcome === 'limit_reached') {
        isLiveRunningRef.current = false;
        setIsLiveRunning(false);
        setStatus('stopped');
        return;
      }

      if (result.outcome === 'auth_error') {
        isLiveRunningRef.current = false;
        setIsLiveRunning(false);
        setStatus('stopped');
        return;
      }

      if (scheduleNextAfter && isLiveRunningRef.current) {
        setStatus('polling');
        const waitSeconds = pollingIntervalRef.current;
        setNextPollInSeconds(waitSeconds);

        countdownTimerRef.current = setInterval(() => {
          setNextPollInSeconds((prev) => {
            if (prev === null || prev <= 1) return 0;
            return prev - 1;
          });
        }, 1000);

        pollTimerRef.current = setTimeout(() => {
          if (isLiveRunningRef.current) {
            void executeCycle(true);
          }
        }, waitSeconds * 1000);
      } else if (!isLiveRunningRef.current) {
        setStatus('idle');
      }
    },
    [apiToken, appendLog, clearTimers, studyUrl, tournamentUrl]
  );

  const handleStartLiveSync = () => {
    const check = validateInputs();
    if (!check.ok) {
      setValidationError(check.error);
      return;
    }
    setValidationError(null);
    isLiveRunningRef.current = true;
    setIsLiveRunning(true);
    appendLog({
      kind: 'info',
      message: `Live Sync started (polling every ${pollingInterval} seconds).`,
    });
    void executeCycle(true);
  };

  const handleStopSync = () => {
    stopSync('Live Sync stopped by user.');
  };

  const handleSyncNow = () => {
    const check = validateInputs();
    if (!check.ok) {
      setValidationError(check.error);
      return;
    }
    setValidationError(null);
    void executeCycle(isLiveRunningRef.current);
  };

  const handleSwitchStudyAndContinue = (newStudyNormalizedUrl: string) => {
    const previousStudy = parsedStudy;
    const currentTournament = parsedTournament;

    // Carry over previously synced IDs for this tournament so the new study
    // starts at 0 / 64 chapters and only imports remaining unsynced games.
    if (previousStudy && currentTournament) {
      const prevStudyIds = loadSyncedGameIds(previousStudy.id);
      const existingSkipped = loadTournamentSkippedIds(currentTournament.id);
      prevStudyIds.forEach((id) => existingSkipped.add(id));
      saveTournamentSkippedIds(currentTournament.id, existingSkipped);
    }

    const newStudy = parseStudyUrl(newStudyNormalizedUrl);
    setStudyUrl(newStudyNormalizedUrl);
    setIsLimitReached(false);
    setLimitReachedRemaining(0);
    setValidationError(null);

    if (newStudy) {
      const existingInNewStudy = loadSyncedGameIds(newStudy.id);
      setSyncedCount(existingInNewStudy.size);
      appendLog({
        kind: 'info',
        message: `Switched destination to study ${newStudy.id}. Resuming sync for remaining tournament games.`,
      });

      const check = validateInputs(newStudyNormalizedUrl);
      if (check.ok) {
        isLiveRunningRef.current = true;
        setIsLiveRunning(true);
        void executeCycle(true, newStudyNormalizedUrl);
      }
    }
  };

  const handleResetStudyHistory = () => {
    if (!parsedStudy) return;
    clearSyncedGameIds(parsedStudy.id);
    setSyncedCount(0);
    setIsLimitReached(false);
    setLimitReachedRemaining(0);
    appendLog({
      kind: 'info',
      message: `Cleared local synced game history for study ${parsedStudy.id}.`,
    });
  };

  return (
    <div className="min-h-screen bg-[#F5F4F0] text-[#1C1B18] dark:bg-[#161512] dark:text-[#EAE8E1] transition-colors">
      <TopBar
        status={status}
        rateLimitSecondsRemaining={rateLimitSecondsRemaining}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
      />

      <main className="mx-auto max-w-[1360px] px-4 py-5 sm:px-6 sm:py-6">
        {/* Keep Tab Open Banner */}
        <div
          role="note"
          className="mb-5 flex items-start sm:items-center gap-3 rounded-lg border border-[#E2DFD7] bg-[#FFFFFF] px-4 py-3 text-xs sm:text-sm text-[#4A4740] dark:border-[#2E2C27] dark:bg-[#1F1D1A] dark:text-[#BDB8AE]"
        >
          <Monitor
            className="mt-0.5 sm:mt-0 h-4 w-4 shrink-0 text-[#4E7F19] dark:text-[#86C440]"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            <span className="font-semibold text-[#1C1B18] dark:text-[#F0EEE8]">
              Keep this tab open.
            </span>{' '}
            Browser-based polling runs while this tab remains active, automatically detecting newly
            finished games and importing them sequentially into your Lichess study.
          </p>
        </div>

        {/* Main 2-Column Workspace */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Left Column: Config + 64-Chapter Capacity */}
          <div className="space-y-6 lg:col-span-5">
            <ConfigPanel
              tournamentUrl={tournamentUrl}
              onTournamentUrlChange={(val) => {
                setTournamentUrl(val);
                if (validationError) setValidationError(null);
              }}
              parsedTournament={parsedTournament}
              studyUrl={studyUrl}
              onStudyUrlChange={(val) => {
                setStudyUrl(val);
                if (validationError) setValidationError(null);
              }}
              parsedStudy={parsedStudy}
              apiToken={apiToken}
              onApiTokenChange={(val) => {
                setApiToken(val);
                if (validationError) setValidationError(null);
              }}
              pollingInterval={pollingInterval}
              onPollingIntervalChange={setPollingInterval}
              isLiveRunning={isLiveRunning}
              isBusy={isCycleBusy}
              isLimitReached={isLimitReached}
              validationError={validationError}
              onStartLiveSync={handleStartLiveSync}
              onStopSync={handleStopSync}
              onSyncNow={handleSyncNow}
            />

            <ChapterProgress
              parsedStudy={parsedStudy}
              syncedCount={syncedCount}
              remainingUnsyncedCount={limitReachedRemaining}
              isLimitReached={isLimitReached}
              onSwitchStudy={handleSwitchStudyAndContinue}
              onResetStudyHistory={handleResetStudyHistory}
            />
          </div>

          {/* Right Column: Live Activity Log */}
          <div className="lg:col-span-7">
            <ActivityLog
              entries={logEntries}
              nextPollInSeconds={isLiveRunning ? nextPollInSeconds : null}
              lastCheckedTime={lastCheckedTime}
              sessionSyncedCount={sessionSyncedCount}
              onClearLog={() => setLogEntries([])}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
