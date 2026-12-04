import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractGameIdFromSite,
  extractPgnTag,
  filterUnsyncedGames,
  parsePgnGames,
  splitPgnGames,
} from './pgn';

const SAMPLE_MULTI_PGN = `[Event "Titled Arena"]
[Site "https://lichess.org/aBcD1234"]
[Date "2026.04.01"]
[White "DrNykterstein"]
[Black "Hikaru"]
[Result "1-0"]
[WhiteElo "3200"]
[BlackElo "3190"]
[Opening "Sicilian Defense: Najdorf Variation"]

1. e4 { [%clk 0:01:00] } c5 { [%clk 0:01:00] } 2. Nf3 d6 1-0


[Event "Titled Arena"]
[Site "https://lichess.org/ZyXw9876"]
[Date "2026.04.01"]
[White "Alireza2003"]
[Black "nihalsarin2004"]
[Result "1/2-1/2"]
[Opening "Queen's Gambit Declined"]

1. d4 d5 2. c4 e6 1/2-1/2
`;

test('splitPgnGames splits multi-game PGNs reliably including CRLF', () => {
  const games = splitPgnGames(SAMPLE_MULTI_PGN.replace(/\n/g, '\r\n'));
  assert.equal(games.length, 2);
  assert.match(games[0], /DrNykterstein/);
  assert.match(games[1], /Alireza2003/);
  assert.deepEqual(splitPgnGames('   \n\n  '), []);
});

test('extractPgnTag and extractGameIdFromSite extract metadata accurately', () => {
  assert.equal(extractPgnTag(SAMPLE_MULTI_PGN, 'White'), 'DrNykterstein');
  assert.equal(extractGameIdFromSite('https://lichess.org/aBcD1234'), 'aBcD1234');
  assert.equal(extractGameIdFromSite('https://lichess.org/aBcD1234xxxx'), 'aBcD1234');
  assert.equal(extractGameIdFromSite('https://lichess.org/aBcD1234/black'), 'aBcD1234');
  assert.equal(extractGameIdFromSite('https://example.com/aBcD1234'), null);
});

test('parsePgnGames parses all games and deduplicates duplicate Site IDs within payload', () => {
  const duplicated = `${SAMPLE_MULTI_PGN}\n\n\n${SAMPLE_MULTI_PGN}`;
  const parsed = parsePgnGames(duplicated);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].gameId, 'aBcD1234');
  assert.equal(parsed[0].white, 'DrNykterstein');
  assert.equal(parsed[0].black, 'Hikaru');
  assert.equal(parsed[0].result, '1-0');
  assert.equal(parsed[0].opening, 'Sicilian Defense: Najdorf Variation');
  assert.equal(parsed[1].gameId, 'ZyXw9876');
  assert.equal(parsed[1].result, '1/2-1/2');
});

test('filterUnsyncedGames excludes both syncedGameIds and overflow skippedGameIds', () => {
  const parsed = parsePgnGames(SAMPLE_MULTI_PGN);
  const filtered = filterUnsyncedGames(
    parsed,
    new Set(['aBcD1234']),
    new Set(['ZyXw9876'])
  );
  assert.equal(filtered.length, 0);

  const onlyFirstSynced = filterUnsyncedGames(parsed, new Set(['aBcD1234']));
  assert.equal(onlyFirstSynced.length, 1);
  assert.equal(onlyFirstSynced[0].gameId, 'ZyXw9876');
});
