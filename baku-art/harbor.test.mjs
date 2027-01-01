import assert from 'node:assert/strict';
import test from 'node:test';
import { firstLight, makeHarbor } from './harbor.mjs';
import { W, H, extra, waterEnd } from './pixels.mjs';

test('the sunrise and ferry form a 30-second loop above the calendar', () => {
  const town = new Uint32Array((H - extra) * W);
  const upper = new Uint32Array(extra * W);
  firstLight(town, upper);
  const finish = makeHarbor(town, town.slice(), upper, true);
  const start = finish(town, 0, 0).slice();
  const halfway = finish(town, 15, 0).slice();
  const water = (extra + 112) * W;
  const calendar = (extra + waterEnd) * W;
  assert.equal(start.length, W * H);
  assert.notDeepEqual(start.subarray(water, calendar), halfway.subarray(water, calendar));
  assert.deepEqual(start.subarray(calendar), halfway.subarray(calendar));
  assert.deepEqual(start, finish(town, 30, 0));
});
