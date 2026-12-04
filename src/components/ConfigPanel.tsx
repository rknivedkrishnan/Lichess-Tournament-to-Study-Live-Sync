import { useState } from 'react';
import {
  Eye,
  EyeOff,
  ExternalLink,
  Play,
  RefreshCw,
  Square,
  AlertCircle,
} from 'lucide-react';
import type {
  ParsedStudy,
  ParsedTournament,
  PollingIntervalSeconds,
} from '../lib/types';

interface ConfigPanelProps {
  tournamentUrl: string;
  onTournamentUrlChange: (value: string) => void;
  parsedTournament: ParsedTournament | null;
  studyUrl: string;
  onStudyUrlChange: (value: string) => void;
  parsedStudy: ParsedStudy | null;
  apiToken: string;
  onApiTokenChange: (value: string) => void;
  pollingInterval: PollingIntervalSeconds;
  onPollingIntervalChange: (interval: PollingIntervalSeconds) => void;
  isLiveRunning: boolean;
  isBusy: boolean;
  isLimitReached: boolean;
  validationError: string | null;
  onStartLiveSync: () => void;
  onStopSync: () => void;
  onSyncNow: () => void;
}

export function ConfigPanel({
  tournamentUrl,
  onTournamentUrlChange,
  parsedTournament,
  studyUrl,
  onStudyUrlChange,
  parsedStudy,
  apiToken,
  onApiTokenChange,
  pollingInterval,
  onPollingIntervalChange,
  isLiveRunning,
  isBusy,
  isLimitReached,
  validationError,
  onStartLiveSync,
  onStopSync,
  onSyncNow,
}: ConfigPanelProps) {
  const [showToken, setShowToken] = useState(false);

  const tournamentHasValue = tournamentUrl.trim().length > 0;
  const studyHasValue = studyUrl.trim().length > 0;

  return (
    <section
      aria-labelledby="config-heading"
      className="rounded-lg border border-[#E2DFD7] bg-[#FFFFFF] p-5 sm:p-6 dark:border-[#2E2C27] dark:bg-[#1F1D1A]"
    >
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <h1
          id="config-heading"
          className="font-display text-lg font-bold tracking-tight text-[#1C1B18] dark:text-[#F0EEE8]"
        >
          Sync Configuration
        </h1>
        <span className="text-xs text-[#6E6A62] dark:text-[#989389] whitespace-nowrap">
          Arena &amp; Swiss supported
        </span>
      </div>

      <div className="space-y-4">
        {/* Lichess Tournament URL */}
        <div>
          <label
            htmlFor="tournament-url"
            className="mb-1.5 block text-sm font-medium text-[#2A2824] dark:text-[#DFDDD6]"
          >
            Lichess Tournament URL
          </label>
          <input
            id="tournament-url"
            type="url"
            value={tournamentUrl}
            onChange={(e) => onTournamentUrlChange(e.target.value)}
            disabled={isLiveRunning}
            placeholder="https://lichess.org/tournament/ctSQAgH1"
            spellCheck={false}
            autoComplete="off"
            className="w-full rounded-md border border-[#D7D3C9] bg-[#FAF9F6] px-3.5 py-2.5 font-mono text-sm text-[#1C1B18] placeholder:text-[#8E897F] focus:border-[#4E7F19] focus:outline-none focus:ring-2 focus:ring-[#4E7F19]/25 disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#38352F] dark:bg-[#171613] dark:text-[#ECEAE4] dark:placeholder:text-[#6E6A62] dark:focus:border-[#86C440] dark:focus:ring-[#86C440]/25"
          />
          <div className="mt-1.5 min-h-[1.25rem] text-xs">
            {parsedTournament ? (
              <div className="flex items-center gap-2 text-[#476E1A] dark:text-[#9CD45B]">
                <span>
                  Detected {parsedTournament.type === 'swiss' ? 'Swiss' : 'Arena'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{parsedTournament.id}</span>
                <a
                  href={parsedTournament.normalizedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#5A574F] hover:text-[#1C1B18] underline-offset-2 hover:underline dark:text-[#A09B91] dark:hover:text-[#ECEAE4]"
                >
                  Open
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            ) : tournamentHasValue ? (
              <p className="text-red-700 dark:text-red-400">
                Enter a valid Lichess Arena (/tournament/8-char) or Swiss (/swiss/8-char) URL.
              </p>
            ) : (
              <p className="text-[#78746C] dark:text-[#8B867C]">
                Supports Arena (/tournament/id) and Swiss (/swiss/id) links.
              </p>
            )}
          </div>
        </div>

        {/* Lichess Study URL */}
        <div>
          <label
            htmlFor="study-url"
            className="mb-1.5 block text-sm font-medium text-[#2A2824] dark:text-[#DFDDD6]"
          >
            Lichess Study URL
          </label>
          <input
            id="study-url"
            type="url"
            value={studyUrl}
            onChange={(e) => onStudyUrlChange(e.target.value)}
            disabled={isLiveRunning}
            placeholder="https://lichess.org/study/xyz98765"
            spellCheck={false}
            autoComplete="off"
            className="w-full rounded-md border border-[#D7D3C9] bg-[#FAF9F6] px-3.5 py-2.5 font-mono text-sm text-[#1C1B18] placeholder:text-[#8E897F] focus:border-[#4E7F19] focus:outline-none focus:ring-2 focus:ring-[#4E7F19]/25 disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#38352F] dark:bg-[#171613] dark:text-[#ECEAE4] dark:placeholder:text-[#6E6A62] dark:focus:border-[#86C440] dark:focus:ring-[#86C440]/25"
          />
          <div className="mt-1.5 min-h-[1.25rem] text-xs">
            {parsedStudy ? (
              <div className="flex items-center gap-2 text-[#476E1A] dark:text-[#9CD45B]">
                <span>Target Study</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{parsedStudy.id}</span>
                <a
                  href={parsedStudy.normalizedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#5A574F] hover:text-[#1C1B18] underline-offset-2 hover:underline dark:text-[#A09B91] dark:hover:text-[#ECEAE4]"
                >
                  Open
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            ) : studyHasValue ? (
              <p className="text-red-700 dark:text-red-400">
                Enter a valid Lichess Study URL containing an 8-character study ID.
              </p>
            ) : (
              <p className="text-[#78746C] dark:text-[#8B867C]">
                Destination study where finished games will be imported as chapters.
              </p>
            )}
          </div>
        </div>

        {/* Lichess Personal API Token */}
        <div>
          <label
            htmlFor="api-token"
            className="mb-1.5 block text-sm font-medium text-[#2A2824] dark:text-[#DFDDD6]"
          >
            Lichess Personal API Token
          </label>
          <div className="relative">
            <input
              id="api-token"
              type={showToken ? 'text' : 'password'}
              value={apiToken}
              onChange={(e) => onApiTokenChange(e.target.value)}
              placeholder="lip_••••••••••••••••••••"
              spellCheck={false}
              autoComplete="off"
              className="w-full rounded-md border border-[#D7D3C9] bg-[#FAF9F6] py-2.5 pl-3.5 pr-11 font-mono text-sm text-[#1C1B18] placeholder:text-[#8E897F] focus:border-[#4E7F19] focus:outline-none focus:ring-2 focus:ring-[#4E7F19]/25 dark:border-[#38352F] dark:bg-[#171613] dark:text-[#ECEAE4] dark:placeholder:text-[#6E6A62] dark:focus:border-[#86C440] dark:focus:ring-[#86C440]/25"
            />
            <button
              type="button"
              onClick={() => setShowToken((prev) => !prev)}
              aria-label={showToken ? 'Hide API token' : 'Show API token'}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded text-[#6E6A62] hover:bg-[#ECEAE4] hover:text-[#1C1B18] focus-visible:outline-2 focus-visible:outline-[#4E7F19] dark:text-[#989389] dark:hover:bg-[#2A2823] dark:hover:text-[#ECEAE4] transition-colors cursor-pointer"
            >
              {showToken ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#6E6A62] dark:text-[#989389]">
            Requires <code className="font-mono text-[#2A2824] dark:text-[#DFDDD6]">study:write</code>{' '}
            scope from{' '}
            <a
              href="https://lichess.org/account/oauth/token/create?scopes[]=study:write&description=Lichess+Tournament+Live+Sync"
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-[#9A958C] underline-offset-2 hover:text-[#1C1B18] dark:hover:text-[#F0EEE8]"
            >
              lichess.org/account/oauth/token
            </a>
            . Saved locally in your browser.
          </p>
        </div>

        {/* Polling Interval */}
        <div>
          <label
            htmlFor="polling-interval"
            className="mb-1.5 block text-sm font-medium text-[#2A2824] dark:text-[#DFDDD6]"
          >
            Polling Interval
          </label>
          <select
            id="polling-interval"
            value={pollingInterval}
            onChange={(e) =>
              onPollingIntervalChange(Number(e.target.value) as PollingIntervalSeconds)
            }
            className="w-full rounded-md border border-[#D7D3C9] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1C1B18] focus:border-[#4E7F19] focus:outline-none focus:ring-2 focus:ring-[#4E7F19]/25 dark:border-[#38352F] dark:bg-[#171613] dark:text-[#ECEAE4] dark:focus:border-[#86C440] dark:focus:ring-[#86C440]/25"
          >
            <option value={15}>Every 15 seconds</option>
            <option value={30}>Every 30 seconds</option>
            <option value={60}>Every 60 seconds</option>
          </select>
        </div>

        {/* Validation Alert */}
        {validationError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-md border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Controls */}
        <div className="pt-2 flex flex-col gap-2.5">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onStartLiveSync}
              disabled={isLiveRunning || isLimitReached}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-[#4E7F19] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#426C14] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4E7F19] disabled:cursor-not-allowed disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current shrink-0" aria-hidden="true" />
              <span>Start Live Sync</span>
            </button>

            <button
              type="button"
              onClick={onStopSync}
              disabled={!isLiveRunning && !isBusy}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-red-300 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-800 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:border-[#D7D3C9] disabled:bg-[#F5F4F0] disabled:text-[#8E897F] dark:border-red-800/60 dark:bg-red-950/35 dark:text-red-300 dark:hover:bg-red-950/60 dark:disabled:border-[#33302B] dark:disabled:bg-[#191815] dark:disabled:text-[#6E6A62] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Square className="h-3.5 w-3.5 fill-current shrink-0" aria-hidden="true" />
              <span>Stop Sync</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onSyncNow}
            disabled={isBusy || isLimitReached}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-md border border-[#D7D3C9] bg-[#F8F7F4] px-4 py-2 text-sm font-medium text-[#2A2824] hover:bg-[#ECEAE4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4E7F19] disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#38352F] dark:bg-[#262420] dark:text-[#ECEAE4] dark:hover:bg-[#312E29] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw
              className={`h-4 w-4 shrink-0 ${isBusy ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Sync Now</span>
          </button>
        </div>
      </div>
    </section>
  );
}
