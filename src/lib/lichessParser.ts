import type { ParsedStudy, ParsedTournament } from './types';

const LICHESS_HOSTS = new Set(['lichess.org', 'www.lichess.org']);
const TOURNAMENT_PATH_RE = /^\/(tournament|swiss)\/([a-zA-Z0-9]{8})(?:\/|$)/;
const STUDY_PATH_RE = /^\/study\/([a-zA-Z0-9]{8})(?:\/|$)/;

function parseUrlSafe(rawInput: string): URL | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (!LICHESS_HOSTS.has(parsed.hostname.toLowerCase())) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function parseTournamentUrl(rawUrl: string): ParsedTournament | null {
  const url = parseUrlSafe(rawUrl);
  if (!url) return null;

  const match = url.pathname.match(TOURNAMENT_PATH_RE);
  if (!match) return null;

  const [, kind, id] = match;
  const type = kind === 'swiss' ? 'swiss' : 'arena';
  const normalizedUrl =
    type === 'swiss'
      ? `https://lichess.org/swiss/${id}`
      : `https://lichess.org/tournament/${id}`;

  return {
    type,
    id,
    normalizedUrl,
  };
}

export function parseStudyUrl(rawUrl: string): ParsedStudy | null {
  const url = parseUrlSafe(rawUrl);
  if (!url) return null;

  const match = url.pathname.match(STUDY_PATH_RE);
  if (!match) return null;

  const [, id] = match;
  return {
    id,
    normalizedUrl: `https://lichess.org/study/${id}`,
  };
}

export function buildTournamentGamesApiUrl(tournament: ParsedTournament): string {
  const segment = tournament.type === 'swiss' ? 'swiss' : 'tournament';
  return `https://lichess.org/api/${segment}/${tournament.id}/games?clocks=true&evals=false&opening=true`;
}

export function buildStudyImportApiUrl(studyId: string): string {
  return `https://lichess.org/api/study/${studyId}/import-pgn`;
}
