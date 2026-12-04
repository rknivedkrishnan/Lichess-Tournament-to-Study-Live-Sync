import { useState } from 'react';
import { AlertTriangle, ArrowRight, RotateCcw } from 'lucide-react';
import { parseStudyUrl } from '../lib/lichessParser';
import { MAX_STUDY_CHAPTERS, type ParsedStudy } from '../lib/types';

interface ChapterProgressProps {
  parsedStudy: ParsedStudy | null;
  syncedCount: number;
  remainingUnsyncedCount: number;
  isLimitReached: boolean;
  onSwitchStudy: (newStudyUrl: string) => void;
  onResetStudyHistory: () => void;
}

export function ChapterProgress({
  parsedStudy,
  syncedCount,
  remainingUnsyncedCount,
  isLimitReached,
  onSwitchStudy,
  onResetStudyHistory,
}: ChapterProgressProps) {
  const [nextStudyUrl, setNextStudyUrl] = useState('');
  const [switchError, setSwitchError] = useState<string | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);

  const clampedCount = Math.min(syncedCount, MAX_STUDY_CHAPTERS);
  const percentage = Math.round((clampedCount / MAX_STUDY_CHAPTERS) * 100);
  const slotsLeft = Math.max(0, MAX_STUDY_CHAPTERS - clampedCount);
  const isNearLimit = clampedCount >= 56 && clampedCount < MAX_STUDY_CHAPTERS;
  const isFull = isLimitReached || clampedCount >= MAX_STUDY_CHAPTERS;

  const barColor = isFull
    ? 'bg-red-600 dark:bg-red-500'
    : isNearLimit
      ? 'bg-amber-600 dark:bg-amber-500'
      : 'bg-[#4E7F19] dark:bg-[#78B833]';

  const handleSwitchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseStudyUrl(nextStudyUrl);
    if (!parsed) {
      setSwitchError('Paste a valid Lichess Study URL (e.g. https://lichess.org/study/abc12345).');
      return;
    }
    if (parsedStudy && parsed.id === parsedStudy.id) {
      setSwitchError('Please paste a different Study URL — the current study is already at 64 chapters.');
      return;
    }
    setSwitchError(null);
    setNextStudyUrl('');
    onSwitchStudy(parsed.normalizedUrl);
  };

  return (
    <section
      aria-labelledby="capacity-heading"
      className="rounded-lg border border-[#E2DFD7] bg-[#FFFFFF] p-5 sm:p-6 dark:border-[#2E2C27] dark:bg-[#1F1D1A]"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2
          id="capacity-heading"
          className="font-display text-sm font-bold text-[#1C1B18] dark:text-[#F0EEE8]"
        >
          Study Chapter Capacity
        </h2>
        <span
          data-testid="chapter-count-label"
          className="font-mono text-sm font-semibold tabular-nums text-[#1C1B18] dark:text-[#F0EEE8]"
        >
          {clampedCount} / {MAX_STUDY_CHAPTERS} chapters synced
        </span>
      </div>

      {/* Progress Bar */}
      <div
        role="progressbar"
        aria-label="Study chapters synced"
        aria-valuenow={clampedCount}
        aria-valuemin={0}
        aria-valuemax={MAX_STUDY_CHAPTERS}
        className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#EAE7DF] dark:bg-[#2C2A25]"
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ease-out ${barColor}`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      {/* Quiet metadata row */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E6A62] dark:text-[#989389]">
        <div className="flex items-center gap-2 tabular-nums">
          <span>{parsedStudy ? `Study ${parsedStudy.id}` : 'No study selected'}</span>
          <span aria-hidden="true">·</span>
          <span>
            {isFull
              ? 'Limit reached'
              : `${slotsLeft} slot${slotsLeft === 1 ? '' : 's'} remaining`}
          </span>
        </div>

        {parsedStudy && syncedCount > 0 && !confirmingReset && (
          <button
            type="button"
            onClick={() => setConfirmingReset(true)}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#6E6A62] hover:text-[#1C1B18] dark:text-[#989389] dark:hover:text-[#ECEAE4] transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Reset local count</span>
          </button>
        )}

        {confirmingReset && (
          <div className="flex items-center gap-2">
            <span className="text-red-700 dark:text-red-400">Clear local IDs?</span>
            <button
              type="button"
              onClick={() => {
                setConfirmingReset(false);
                onResetStudyHistory();
              }}
              className="font-semibold text-red-700 hover:underline dark:text-red-400 cursor-pointer"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => setConfirmingReset(false)}
              className="text-[#6E6A62] hover:underline dark:text-[#989389] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      {/* 64-Chapter Hard Limit Alert & Inline Study Continuation */}
      {isFull && (
        <div
          role="alert"
          data-testid="chapter-limit-alert"
          className="mt-4 rounded-md border border-amber-400/70 bg-amber-50 p-4 dark:border-amber-500/40 dark:bg-amber-950/30"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                64-Chapter Lichess Study Limit Reached
              </p>
              <p className="mt-1 text-xs leading-relaxed text-amber-900/90 dark:text-amber-200/80">
                Syncing has been paused because Lichess studies have a hard limit of 64 chapters.
                {remainingUnsyncedCount > 0
                  ? ` ${remainingUnsyncedCount} remaining tournament game${remainingUnsyncedCount === 1 ? '' : 's'} are waiting.`
                  : ''}{' '}
                Paste a new Study URL below to continue syncing remaining games without duplicates.
              </p>

              <form onSubmit={handleSwitchSubmit} className="mt-3 space-y-2">
                <label htmlFor="continuation-study-url" className="sr-only">
                  New Lichess Study URL
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="continuation-study-url"
                    type="url"
                    value={nextStudyUrl}
                    onChange={(e) => {
                      setNextStudyUrl(e.target.value);
                      if (switchError) setSwitchError(null);
                    }}
                    placeholder="https://lichess.org/study/newStudy1"
                    spellCheck={false}
                    className="min-w-0 flex-1 rounded-md border border-amber-400/70 bg-white px-3 py-2 font-mono text-xs text-[#1C1B18] placeholder:text-[#8E897F] focus:border-[#4E7F19] focus:outline-none focus:ring-2 focus:ring-[#4E7F19]/25 dark:border-amber-500/40 dark:bg-[#171613] dark:text-[#ECEAE4]"
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-md bg-[#4E7F19] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#426C14] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Switch &amp; Continue</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                {switchError && (
                  <p className="text-xs text-red-700 dark:text-red-400">{switchError}</p>
                )}
              </form>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
