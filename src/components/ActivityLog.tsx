import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Info,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ActivityLogEntry } from '../lib/types';

type LogFilter = 'all' | 'games' | 'alerts';

interface ActivityLogProps {
  entries: ActivityLogEntry[];
  nextPollInSeconds: number | null;
  lastCheckedTime: string | null;
  sessionSyncedCount: number;
  onClearLog: () => void;
}

export function ActivityLog({
  entries,
  nextPollInSeconds,
  lastCheckedTime,
  sessionSyncedCount,
  onClearLog,
}: ActivityLogProps) {
  const [filter, setFilter] = useState<LogFilter>('all');

  const filteredEntries = useMemo(() => {
    if (filter === 'all') return entries;
    if (filter === 'games') {
      return entries.filter((e) => e.kind === 'detected' || e.kind === 'synced');
    }
    return entries.filter(
      (e) => e.kind === 'error' || e.kind === 'rate_limit' || e.kind === 'limit_reached'
    );
  }, [entries, filter]);

  const counts = useMemo(() => {
    let games = 0;
    let alerts = 0;
    for (const e of entries) {
      if (e.kind === 'detected' || e.kind === 'synced') games++;
      if (e.kind === 'error' || e.kind === 'rate_limit' || e.kind === 'limit_reached') alerts++;
    }
    return { all: entries.length, games, alerts };
  }, [entries]);

  return (
    <section
      aria-labelledby="activity-log-heading"
      className="flex flex-col rounded-lg border border-[#E2DFD7] bg-[#FFFFFF] dark:border-[#2E2C27] dark:bg-[#1F1D1A]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE7DF] px-5 py-4 sm:px-6 dark:border-[#2C2A25]">
        <div>
          <h2
            id="activity-log-heading"
            className="font-display text-lg font-bold tracking-tight text-[#1C1B18] dark:text-[#F0EEE8]"
          >
            Live Activity Log
          </h2>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#6E6A62] dark:text-[#989389] tabular-nums">
            <span>{sessionSyncedCount} added this session</span>
            {lastCheckedTime && (
              <>
                <span aria-hidden="true">·</span>
                <span>Last check {lastCheckedTime}</span>
              </>
            )}
            {nextPollInSeconds !== null && nextPollInSeconds > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#476E1A] dark:text-[#9CD45B]">
                  Next poll in {nextPollInSeconds}s
                </span>
              </>
            )}
          </div>
        </div>

        {/* Filter Segmented Control + Clear */}
        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Filter activity log"
            className="inline-flex items-center rounded-md border border-[#E2DFD7] bg-[#F5F4F0] p-0.5 dark:border-[#33302B] dark:bg-[#161512]"
          >
            {(
              [
                { id: 'all', label: 'All', count: counts.all },
                { id: 'games', label: 'Games', count: counts.games },
                { id: 'alerts', label: 'Alerts', count: counts.alerts },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  aria-pressed={active}
                  className={`rounded px-2.5 py-1 text-xs font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#FFFFFF] text-[#1C1B18] shadow-xs dark:bg-[#2A2823] dark:text-[#F0EEE8]'
                      : 'text-[#6E6A62] hover:text-[#1C1B18] dark:text-[#989389] dark:hover:text-[#ECEAE4]'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClearLog}
            disabled={entries.length === 0}
            aria-label="Clear activity log"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#E2DFD7] px-2.5 text-xs font-medium text-[#5A574F] hover:bg-[#F5F4F0] hover:text-[#1C1B18] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#33302B] dark:text-[#A09B91] dark:hover:bg-[#2A2823] dark:hover:text-[#ECEAE4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Scrollable Log Feed */}
      <div
        data-testid="activity-log-list"
        aria-live="polite"
        className="log-scroll h-[460px] lg:h-[600px] overflow-y-auto divide-y divide-[#EFECE5] dark:divide-[#2A2823]"
      >
        {filteredEntries.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-6 py-12 text-center">
            <svg
              viewBox="0 0 48 48"
              className="mb-4 h-12 w-12 text-[#CFCBC1] dark:text-[#3E3B35]"
              fill="none"
              aria-hidden="true"
            >
              <rect x="6" y="6" width="12" height="12" fill="currentColor" opacity="0.45" />
              <rect x="30" y="6" width="12" height="12" fill="currentColor" opacity="0.45" />
              <rect x="18" y="18" width="12" height="12" fill="currentColor" opacity="0.45" />
              <rect x="6" y="30" width="12" height="12" fill="currentColor" opacity="0.45" />
              <rect x="30" y="30" width="12" height="12" fill="currentColor" opacity="0.45" />
              <rect
                x="6"
                y="6"
                width="36"
                height="36"
                rx="3"
                stroke="currentColor"
                strokeWidth="2"
              />
            </svg>
            <p className="font-display text-sm font-semibold text-[#2A2824] dark:text-[#DFDDD6]">
              {entries.length === 0
                ? 'Waiting for tournament sync activity'
                : 'No matching log entries'}
            </p>
            <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#78746C] dark:text-[#8E897F]">
              {entries.length === 0
                ? 'Enter a Lichess Arena or Swiss tournament URL, destination study URL, and personal API token, then start Live Sync or trigger Sync Now.'
                : 'Switch the filter back to All to inspect every recorded polling and upload event.'}
            </p>
          </div>
        ) : (
          filteredEntries.map((entry) => {
            const meta = getEntryVisuals(entry.kind);
            return (
              <div
                key={entry.id}
                className="flex items-start gap-3 px-5 py-3 sm:px-6 hover:bg-[#FAF9F6] dark:hover:bg-[#24221E]/70 transition-colors"
              >
                <span className="mt-0.5 font-mono text-xs tabular-nums text-[#78746C] dark:text-[#858076] shrink-0">
                  {entry.timestamp}
                </span>

                <span className={`mt-0.5 shrink-0 ${meta.iconClass}`} aria-hidden="true">
                  {meta.icon}
                </span>

                <div className="min-w-0 flex-1">
                  {entry.game ? (
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-sm font-semibold text-[#1C1B18] dark:text-[#F0EEE8]">
                        {entry.game.white}{' '}
                        <span className="font-normal text-[#78746C] dark:text-[#8B867C]">vs.</span>{' '}
                        {entry.game.black}
                      </span>
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#3F3D38] dark:text-[#CFCBC1]">
                        {entry.game.result}
                      </span>
                      <span aria-hidden="true" className="text-[#B8B3A8] dark:text-[#4F4C45]">
                        ·
                      </span>
                      <span className={`text-xs font-medium ${meta.textClass}`}>
                        {entry.message}
                      </span>
                      <a
                        href={entry.game.siteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-xs text-[#6E6A62] hover:text-[#1C1B18] dark:text-[#989389] dark:hover:text-[#F0EEE8] hover:underline underline-offset-2"
                      >
                        {entry.game.gameId}
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                  ) : (
                    <p className={`text-sm leading-snug ${meta.textClass}`}>{entry.message}</p>
                  )}

                  {entry.game?.opening && (
                    <p className="mt-0.5 text-xs text-[#78746C] dark:text-[#8B867C] truncate">
                      {entry.game.opening}
                    </p>
                  )}

                  {entry.detail && (
                    <p className="mt-0.5 text-xs leading-relaxed text-[#6E6A62] dark:text-[#989389]">
                      {entry.detail}
                    </p>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}

function getEntryVisuals(kind: ActivityLogEntry['kind']) {
  switch (kind) {
    case 'synced':
      return {
        icon: <CheckCircle2 className="h-4 w-4" />,
        iconClass: 'text-[#4E7F19] dark:text-[#86C440]',
        textClass: 'text-[#3F6A12] dark:text-[#A3DE62]',
      };
    case 'detected':
      return {
        icon: <Upload className="h-4 w-4" />,
        iconClass: 'text-[#5A574F] dark:text-[#A9A49A]',
        textClass: 'text-[#5A574F] dark:text-[#B5B0A6]',
      };
    case 'rate_limit':
      return {
        icon: <Clock className="h-4 w-4" />,
        iconClass: 'text-amber-700 dark:text-amber-400',
        textClass: 'text-amber-900 dark:text-amber-300 font-medium',
      };
    case 'limit_reached':
      return {
        icon: <AlertTriangle className="h-4 w-4" />,
        iconClass: 'text-amber-700 dark:text-amber-400',
        textClass: 'text-amber-900 dark:text-amber-200 font-semibold',
      };
    case 'error':
      return {
        icon: <AlertCircle className="h-4 w-4" />,
        iconClass: 'text-red-700 dark:text-red-400',
        textClass: 'text-red-800 dark:text-red-300 font-medium',
      };
    case 'info':
    default:
      return {
        icon: <Info className="h-4 w-4" />,
        iconClass: 'text-[#78746C] dark:text-[#858076]',
        textClass: 'text-[#47443E] dark:text-[#CBC6BC]',
      };
  }
}
