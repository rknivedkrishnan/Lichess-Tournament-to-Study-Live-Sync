import { AlertTriangle, CircleStop, Loader2, Moon, Sun, CircleDot } from 'lucide-react';
import type { SyncStatus } from '../lib/types';

interface TopBarProps {
  status: SyncStatus;
  rateLimitSecondsRemaining: number;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export function TopBar({
  status,
  rateLimitSecondsRemaining,
  theme,
  onToggleTheme,
}: TopBarProps) {
  const statusConfig = (() => {
    switch (status) {
      case 'polling':
        return {
          label: 'Polling...',
          className:
            'border-[#4E7F19]/40 bg-[#4E7F19]/10 text-[#3E6811] dark:border-[#78B833]/35 dark:bg-[#629924]/15 dark:text-[#A3DE62]',
          icon: <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />,
        };
      case 'rate_limited':
        return {
          label: `Rate Limited - Waiting ${rateLimitSecondsRemaining > 0 ? rateLimitSecondsRemaining : 60}s`,
          className:
            'border-amber-600/40 bg-amber-500/10 text-amber-800 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-300',
          icon: <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
        };
      case 'stopped':
        return {
          label: 'Stopped',
          className:
            'border-[#D5D1C7] bg-[#ECEAE4] text-[#57534C] dark:border-[#3A3731] dark:bg-[#262420] dark:text-[#B5B0A6]',
          icon: <CircleStop className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
        };
      case 'idle':
      default:
        return {
          label: 'Idle',
          className:
            'border-[#D5D1C7] bg-[#F1EFEA] text-[#57534C] dark:border-[#35322C] dark:bg-[#23211D] dark:text-[#A9A49A]',
          icon: <CircleDot className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
        };
    }
  })();

  return (
    <header className="border-b border-[#E2DFD7] bg-[#FFFFFF] dark:border-[#2C2A25] dark:bg-[#1B1A17]">
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6">
        {/* Brand Zone: single line, no subtitle tags */}
        <div className="flex items-center gap-2.5 min-w-0">
          <svg
            viewBox="0 0 24 24"
            className="h-6 w-6 shrink-0 text-[#4E7F19] dark:text-[#86C440]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 20h14" />
            <path d="M6 17h12l-1-3H7l-1 3Z" />
            <path d="M8 14V9l-1-2V4h3v2h4V4h3v3l-1 2v5" />
          </svg>
          <span className="font-display text-base sm:text-lg font-bold tracking-tight text-[#1C1B18] dark:text-[#F0EEE8] whitespace-nowrap truncate">
            Lichess Tournament-to-Study Live Sync
          </span>
        </div>

        {/* Status Badge + Theme Control */}
        <div className="flex items-center gap-3 shrink-0">
          <div
            role="status"
            aria-live="polite"
            data-testid="sync-status-badge"
            className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 transition-colors ${statusConfig.className}`}
          >
            {statusConfig.icon}
            <span>{statusConfig.label}</span>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#E2DFD7] bg-[#F8F7F4] text-[#47443E] hover:bg-[#ECEAE4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4E7F19] dark:border-[#33302B] dark:bg-[#24221E] dark:text-[#D5D1C8] dark:hover:bg-[#2E2C27] transition-colors shrink-0 cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
