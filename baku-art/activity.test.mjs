import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from './activity.mjs';

function days(counts) {
  return counts.map((count, i) => ({
    date: new Date(Date.UTC(2025, 11, 31 + i)).toISOString().slice(0, 10),
    count,
  }));
}

test('The trailing total and chart include exactly the latest 30 dates, even when today is quiet', () => {
  const counts = [100, 50, 12, ...Array(27).fill(0), 7, 0];
  const { recent, monthly } = summarize(days(counts));
  assert.deepEqual(recent, counts.slice(2));
  assert.equal(monthly, 19);
});

test('A streak can cross New Year and ties select the first matching cells in a partial week', () => {
  const { peak, streak } = summarize(days([1, 9, 1, 0, 9, 1, 3]));
  assert.deepEqual(peak, { date: '2026-01-01', count: 9, cell: 4 });
  assert.deepEqual(streak, { first: '2025-12-31', last: '2026-01-02', cell: 3, length: 3 });
});

test('Extra grid dates are excluded from records without shifting their cell addresses', () => {
  const { peak, streak } = summarize(days([100, 99, ...Array(365).fill(1)]));
  assert.equal(streak.length, 365);
  assert.equal(streak.cell, 5);
  assert.equal(peak.count, 1);
  assert.equal(peak.cell, 5);
});

test('No active days produce no highlights', () => {
  const { monthly, peak, streak } = summarize(days(Array(365).fill(0)));
  assert.equal(monthly, 0);
  assert.equal(peak, null);
  assert.equal(streak, null);
});
