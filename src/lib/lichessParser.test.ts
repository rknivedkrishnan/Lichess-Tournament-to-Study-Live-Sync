import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStudyImportApiUrl,
  buildTournamentGamesApiUrl,
  parseStudyUrl,
  parseTournamentUrl,
} from './lichessParser';

test('parseTournamentUrl parses Arena tournament URLs', () => {
  const res = parseTournamentUrl('https://lichess.org/tournament/ctSQAgH1');
  assert.deepEqual(res, {
    type: 'arena',
    id: 'ctSQAgH1',
    normalizedUrl: 'https://lichess.org/tournament/ctSQAgH1',
  });

  const withQuery = parseTournamentUrl('lichess.org/tournament/Ab12Cd34/?foo=bar#standings');
  assert.deepEqual(withQuery, {
    type: 'arena',
    id: 'Ab12Cd34',
    normalizedUrl: 'https://lichess.org/tournament/Ab12Cd34',
  });
});

test('parseTournamentUrl parses Swiss tournament URLs', () => {
  const res = parseTournamentUrl('https://www.lichess.org/swiss/abc12345');
  assert.deepEqual(res, {
    type: 'swiss',
    id: 'abc12345',
    normalizedUrl: 'https://lichess.org/swiss/abc12345',
  });
});

test('parseTournamentUrl rejects invalid URLs and non-8-char IDs', () => {
  assert.equal(parseTournamentUrl(''), null);
  assert.equal(parseTournamentUrl('https://chess.com/tournament/ctSQAgH1'), null);
  assert.equal(parseTournamentUrl('https://lichess.org/tournament/short'), null);
  assert.equal(parseTournamentUrl('https://lichess.org/tournament/toolong123'), null);
  assert.equal(parseTournamentUrl('https://lichess.org/study/xyz98765'), null);
});

test('parseStudyUrl extracts 8-character study ID including chapter URLs', () => {
  const res = parseStudyUrl('https://lichess.org/study/xyz98765');
  assert.deepEqual(res, {
    id: 'xyz98765',
    normalizedUrl: 'https://lichess.org/study/xyz98765',
  });

  const chapterUrl = parseStudyUrl('https://lichess.org/study/xyz98765/Chap1234');
  assert.deepEqual(chapterUrl, {
    id: 'xyz98765',
    normalizedUrl: 'https://lichess.org/study/xyz98765',
  });

  assert.equal(parseStudyUrl('https://lichess.org/study/123'), null);
  assert.equal(parseStudyUrl('https://lichess.org/tournament/ctSQAgH1'), null);
});

test('API URL builders produce exact Lichess endpoints', () => {
  assert.equal(
    buildTournamentGamesApiUrl({
      type: 'arena',
      id: 'ctSQAgH1',
      normalizedUrl: 'https://lichess.org/tournament/ctSQAgH1',
    }),
    'https://lichess.org/api/tournament/ctSQAgH1/games?clocks=true&evals=false&opening=true'
  );

  assert.equal(
    buildTournamentGamesApiUrl({
      type: 'swiss',
      id: 'abc12345',
      normalizedUrl: 'https://lichess.org/swiss/abc12345',
    }),
    'https://lichess.org/api/swiss/abc12345/games?clocks=true&evals=false&opening=true'
  );

  assert.equal(
    buildStudyImportApiUrl('xyz98765'),
    'https://lichess.org/api/study/xyz98765/import-pgn'
  );
});
