import { extra, gridTop, waterEnd } from './pixels.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fromPublicCalendar, fromCalendar, loadCalendar } from './calendar.mjs';
import { makeScene, W, FRAMES } from './scene.mjs';

const snapshot = JSON.parse(readFileSync(new URL('snapshot.json', import.meta.url)));
const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
function fixture() {
  const calendar = { totalContributions: 0, weeks: [] };
  const cells = [],
    tips = [];
  const days = [];
  for (let i = 0; i < 370; i++) {
    const date = new Date(Date.UTC(2025, 11, 28 + i)).toISOString().slice(0, 10);
    const count = [0, 1, 4, 12, 1234][i % 5],
      level = i % 5;
    const week = Math.floor(i / 7);
    calendar.weeks[week] ??= { contributionDays: [] };
    calendar.weeks[week].contributionDays.push({
      date,
      contributionCount: count,
      contributionLevel: levels[level],
    });
    calendar.totalContributions += count;
    const text = count === 0 ? 'No' : count.toLocaleString('en-US');
    cells.push('<td data-level="' + level + '" id="d' + i + '" data-date="' + date + '"></td>');
    tips.push(
      '<tool-tip for="d' +
        i +
        '">' +
        text +
        ' contribution' +
        (count === 1 ? '' : 's') +
        ' on ' +
        date +
        '.</tool-tip>',
    );
    days.push({ date, count, level });
  }
  const title =
    '<h2 id="js-contribution-activity-description">' +
    calendar.totalContributions.toLocaleString('en-US') +
    ' contributions</h2>';
  return { calendar, days, page: () => title + cells.join('') + tips.join(''), cells, tips };
}
test('The public calendar and GraphQL agree on daily counts, positions and partial weeks', async () => {
  const { calendar, days, page, cells } = fixture();
  cells.reverse();
  const mock = async (url, options) => {
    assert.equal(url, 'https://github.com/users/' + snapshot.login + '/contributions');
    assert.equal(options.headers.Authorization, undefined);
    return new Response(page());
  };
  const result = await loadCalendar(snapshot.login, null, mock);
  assert.deepEqual(result, fromCalendar(snapshot.login, calendar));
  assert.deepEqual(result.days, days);
  assert.equal(result.rows[6].at(-1), '.');
  assert.equal(result.rows[5].at(-1), '4');
});
test('An unreadable public calendar falls back to dated GraphQL counts', async () => {
  const { calendar, tips, page } = fixture();
  tips.pop();
  const mock = async (url, options) => {
    if (url.startsWith('https://github.com/users/')) return new Response(page());
    const { variables, query } = JSON.parse(options.body);
    assert.equal(url, 'https://api.github.com/graphql');
    assert.equal(variables.login, snapshot.login);
    assert.match(query, /\bdate\b/);
    assert.match(query, /\bcontributionCount\b/);
    return Response.json({
      data: { user: { contributionsCollection: { contributionCalendar: calendar } } },
    });
  };
  assert.deepEqual(
    await loadCalendar(snapshot.login, 'example', mock),
    fromCalendar(snapshot.login, calendar),
  );
});
test('Missing, duplicate or inconsistent daily data stops a refresh', async () => {
  await assert.rejects(() =>
    loadCalendar(snapshot.login, 'example', async () => Response.json({ errors: [{}] })),
  );
  const { calendar, cells, tips, page } = fixture();
  const days = calendar.weeks[1].contributionDays;
  for (const change of [
    { date: days[1].date },
    { contributionCount: -1 },
    { contributionCount: undefined },
    { contributionCount: 22 },
    { contributionLevel: 'UNKNOWN' },
  ]) {
    const original = days[0];
    days[0] = { ...original, ...change };
    assert.throws(() => fromCalendar(snapshot.login, calendar));
    days[0] = original;
  }
  tips.pop();
  await assert.rejects(() => loadCalendar(snapshot.login, null, async () => new Response(page())));
  cells.splice(31, 1);
  assert.throws(() => fromPublicCalendar(snapshot.login, page()));
});
test('All tiles are intact between highlights and the animation loops exactly', () => {
  const frame = makeScene(snapshot);
  const start = frame(0).slice();
  const middle = frame(172).slice();
  const days = new Map();
  snapshot.rows.forEach((row, j) =>
    [...row].forEach((v, i) => {
      const color = middle[(extra + gridTop + j * 10 + 4) * W + 26 + 10 * i + 4];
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
    const blue = (x, y) => pixels[(extra + y) * W + x] & 255;
    return blue(214, 10) - blue(214, 22);
  }
  const full = contrast(0),
    dim = contrast(130),
    returning = contrast(270);
  assert.ok(full > 150 && returning > 150);
  assert.ok(dim > 20 && dim < full * 0.65);
});

test('Gold highlights follow the streak and peak cell positions', () => {
  const draw = makeScene(snapshot);
  const { streak, peak } = snapshot.stats;
  function highlights(frame) {
    const pixels = draw(frame);
    const left = Math.round((W - snapshot.rows[0].length * 10) / 2) + 1;
    const gold = [];
    for (let cell = 0; cell < snapshot.rows[0].length * 7; cell++) {
      const x = left + 10 * Math.floor(cell / 7) + 4;
      const y = extra + gridTop + 10 * (cell % 7) + 4;
      if ((pixels[y * W + x] >> 16) > 220) gold.push(cell);
    }
    return gold;
  }
  const cells = Array.from({ length: streak.length }, (_, i) => streak.cell + i);
  assert.deepEqual(highlights(150), cells);
  assert.deepEqual(highlights(204), [peak.cell]);
});

test('Daily activity brightens the matching windows and water from left to right', () => {
  function render(recent) {
    return makeScene({ ...snapshot, stats: { ...snapshot.stats, recent } })(150).slice();
  }
  const quiet = render(Array(30).fill(0));
  for (const day of [0, 5, 17, 29]) {
    const counts = Array(30).fill(0);
    counts[day] = 100;
    const busy = render(counts);
    let windows = 0;
    let reflections = 0;
    for (let i = 0; i < busy.length; i++) {
      if (busy[i] === quiet[i]) continue;
      assert.equal(Math.floor(((i % W) * 30) / W), day);
      const gain = (busy[i] >> 16) - (quiet[i] >> 16);
      if (i < (extra + 112) * W) windows += gain;
      else if (i < (extra + waterEnd) * W) reflections += gain;
      else assert.fail('Lighting changed the calendar');
    }
    assert.ok(windows > 0 && reflections > 0, 'Missing lights for day ' + day);
  }
});
