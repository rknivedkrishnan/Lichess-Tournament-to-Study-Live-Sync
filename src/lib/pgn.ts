import type { ParsedGame } from './types';

const SITE_GAME_ID_RE =
  /^https?:\/\/(?:www\.)?lichess\.org\/([a-zA-Z0-9]{8})(?:[a-zA-Z0-9]{4})?(?:[/?#]|$)/i;

/**
 * Splits a multi-game PGN payload returned by Lichess into individual game PGN strings.
 */
export function splitPgnGames(pgnText: string): string[] {
  const normalized = pgnText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return [];

  const lines = normalized.split('\n');
  const games: string[] = [];
  let currentLines: string[] = [];
  let hasEventTag = false;
  let hasMovetext = false;

  for (const line of lines) {
    const trimmed = line.trim();
    const isEventHeader = /^\[Event\s+"/.test(trimmed);

    if (isEventHeader && (hasMovetext || hasEventTag)) {
      const joined = currentLines.join('\n').trim();
      if (joined) games.push(joined);
      currentLines = [line];
      hasEventTag = true;
      hasMovetext = false;
      continue;
    }

    if (isEventHeader) {
      hasEventTag = true;
    } else if (trimmed.length > 0 && !trimmed.startsWith('[')) {
      hasMovetext = true;
    }

    currentLines.push(line);
  }

  const tail = currentLines.join('\n').trim();
  if (tail) {
    games.push(tail);
  }

  return games;
}

export function extractPgnTag(pgn: string, tagName: string): string | undefined {
  const escapedTag = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`^\\[${escapedTag}\\s+"((?:\\\\.|[^"\\\\])*)"\\]`, 'm');
  const match = pgn.match(regex);
  if (!match) return undefined;
  return match[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\').trim();
}

export function extractGameIdFromSite(siteUrl?: string): string | null {
  if (!siteUrl) return null;
  const match = siteUrl.trim().match(SITE_GAME_ID_RE);
  return match ? match[1] : null;
}

export function parsePgnGames(pgnText: string): ParsedGame[] {
  const rawGames = splitPgnGames(pgnText);
  const parsed: ParsedGame[] = [];
  const seenInPayload = new Set<string>();

  for (const pgn of rawGames) {
    const siteTag = extractPgnTag(pgn, 'Site');
    const gameId = extractGameIdFromSite(siteTag);
    if (!gameId || seenInPayload.has(gameId)) continue;

    seenInPayload.add(gameId);

    const white = extractPgnTag(pgn, 'White') || 'Anonymous';
    const black = extractPgnTag(pgn, 'Black') || 'Anonymous';
    const result = extractPgnTag(pgn, 'Result') || '*';
    const whiteElo = extractPgnTag(pgn, 'WhiteElo');
    const blackElo = extractPgnTag(pgn, 'BlackElo');
    const opening = extractPgnTag(pgn, 'Opening');

    parsed.push({
      gameId,
      white,
      black,
      result,
      whiteElo,
      blackElo,
      opening,
      siteUrl: `https://lichess.org/${gameId}`,
      pgn,
    });
  }

  return parsed;
}

export function filterUnsyncedGames(
  games: ParsedGame[],
  syncedGameIds: ReadonlySet<string>,
  skippedGameIds?: ReadonlySet<string>
): ParsedGame[] {
  return games.filter(
    (game) =>
      !syncedGameIds.has(game.gameId) &&
      !(skippedGameIds && skippedGameIds.has(game.gameId))
  );
}
