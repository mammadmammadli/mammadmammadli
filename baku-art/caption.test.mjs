import assert from 'node:assert/strict';
import test from 'node:test';
import { makeCaption, metrics, captionHeight } from './caption.mjs';
import data from './snapshot.json' with { type: 'json' };
import { W } from './pixels.mjs';

test('three metrics use actual counts and the UTC calendar day', () => {
  assert.deepEqual(
    metrics({ monthly: 1012, streak: { length: 1 }, peak: { date: '2026-12-14', count: 55 } }),
    [
      ['1,012', ' in 30 days'],
      ['1 day', ' · longest streak'],
      ['55', ' on Dec 14'],
    ],
  );
  assert.deepEqual(metrics({ monthly: 0 }), [['0', ' in 30 days']]);
});

test('keep the total, rotate weekday metrics and leave weekends quiet', () => {
  const day = makeCaption(data, 'weekday'),
    weekend = makeCaption(data, 'weekend');
  assert.equal(day(0).length, W * 2 * captionHeight);
  assert.notDeepEqual(day(0), day(5));
  assert.notDeepEqual(day(5), day(8));
  assert.deepEqual(day(0), day(13));
  assert.deepEqual(weekend(0), weekend(8));
  assert.notDeepEqual(weekend(0), makeCaption({ ...data, total: 0 }, 'weekend')(0));
  for (let y = 0; y < captionHeight; y++) {
    const x = y * W * 2;
    assert.ok(
      weekend(0)
        .subarray(x + 340, x + 820)
        .every((c) => c === 0x060d17),
    );
  }
});
