export type TournamentType = 'arena' | 'swiss';

export interface ParsedTournament {
  type: TournamentType;
  id: string;
  normalizedUrl: string;
}

export interface ParsedStudy {
  id: string;
  normalizedUrl: string;
}

export interface ParsedGame {
  gameId: string;
  white: string;
  black: string;
  result: string;
  whiteElo?: string;
  blackElo?: string;
  opening?: string;
  siteUrl: string;
  pgn: string;
}

export type SyncStatus = 'idle' | 'polling' | 'rate_limited' | 'stopped';

export type PollingIntervalSeconds = 15 | 30 | 60;

export type LogEntryKind =
  | 'info'
  | 'detected'
  | 'synced'
  | 'rate_limit'
  | 'limit_reached'
  | 'error';

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  kind: LogEntryKind;
  message: string;
  detail?: string;
  game?: {
    gameId: string;
    white: string;
    black: string;
    result: string;
    opening?: string;
    siteUrl: string;
    chapterNumber?: number;
  };
}

export const MAX_STUDY_CHAPTERS = 64;
export const UPLOAD_DELAY_MS = 1000;
export const RATE_LIMIT_WAIT_SECONDS = 60;
