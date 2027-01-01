import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validate, fromCalendar, loadCalendar } from './calendar.mjs';
import { makeScene, W, FRAMES } from './scene.mjs';

const snapshot = JSON.parse(readFileSync(new URL('snapshot.json', import.meta.url)));
const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
function fixture() {
  return {
    totalContributions: snapshot.total,
    weeks: Array.from({ length: snapshot.rows[0].length }, (_, i) => ({
      contributionDays: snapshot.rows.flatMap((row, weekday) =>
        row[i] === '.' ? [] : [{ weekday, contributionLevel: levels[row[i]] }],
      ),
    })),
  };
}
test('Sunday first, partial last week, all five contribution levels', () => {
  assert.deepEqual(fromCalendar(snapshot.login, fixture()), validate(snapshot));
  assert.equal(snapshot.rows[6].at(-1), '.');
  assert.equal(snapshot.rows[5].at(-1), '0');
});
test('The public profile is fetched without sending a token and is ordered by date', async () => {
  const days = [];
  snapshot.rows.forEach((row, j) =>
    [...row].forEach((v, i) => {
      if (v === '.') return;
      const date = new Date(Date.UTC(2025, 11, 28 + 7 * i + j)).toISOString().slice(0, 10);
      days.push('<td data-level="' + v + '" data-date="' + date + '"></td>');
    }),
  );
  const page =
    '<h2 id="js-contribution-activity-description">' +
    snapshot.total.toLocaleString('en-US') +
    ' contributions</h2>';
  const mock = async (url, options) => {
    assert.equal(url, 'https://github.com/users/' + snapshot.login + '/contributions');
    assert.equal(options.headers.Authorization, undefined);
    return new Response(page + days.join(''));
  };
  assert.deepEqual(await loadCalendar(snapshot.login, null, mock), snapshot);
  days.splice(3, 1);
  await assert.rejects(() => loadCalendar(snapshot.login, null, mock));
});
test('GraphQL response is mapped without reading any project details', async () => {
  const mock = async (url, options) => {
    if (url.startsWith('https://github.com/users/')) return new Response(null, { status: 503 });
    assert.equal(url, 'https://api.github.com/graphql');
    assert.equal(JSON.parse(options.body).variables.login, snapshot.login);
    return Response.json({
      data: { user: { contributionsCollection: { contributionCalendar: fixture() } } },
    });
  };
  assert.deepEqual(await loadCalendar(snapshot.login, 'example', mock), snapshot);
});
test('Failed queries and incomplete calendars stop a refresh', async () => {
  await assert.rejects(() =>
    loadCalendar(snapshot.login, 'example', async () => Response.json({ errors: [{}] })),
  );
  const cal = fixture();
  cal.weeks[17].contributionDays.pop();
  assert.throws(() => fromCalendar(snapshot.login, cal));
  const other = fixture();
  other.weeks[7].contributionDays[1].contributionLevel = 'UNKNOWN';
  assert.throws(() => fromCalendar(snapshot.login, other));
});
test('All screenshot tiles are intact between passes, and frame 250 loops exactly', () => {
  const frame = makeScene(snapshot);
  const start = frame(0).slice();
  const middle = frame(90).slice();
  const days = new Map();
  snapshot.rows.forEach((row, j) =>
    [...row].forEach((v, i) => {
      const color = middle[(135 + j * 10 + 4) * W + 26 + 10 * i + 4];
      if (days.has(v)) assert.equal(color, days.get(v));
      days.set(v, color);
    }),
  );
  assert.equal(new Set(days.values()).size, 6);
  assert.deepEqual(start, frame(FRAMES));
});
test('The tower signal lights up before the calendar wings spread again', () => {
  const draw = makeScene(snapshot);
  // Compare a lit part of the projection with the unlit center of its stencil.
  function contrast(frame) {
    const pixels = draw(frame);
    const blue = (x, y) => pixels[y * W + x] & 255;
    return blue(214, 10) - blue(214, 22);
  }
  const full = contrast(0),
    dim = contrast(82),
    returning = contrast(125);
  assert.ok(full > 150 && returning > 150);
  assert.ok(dim > 20 && dim < full * 0.65);
});
