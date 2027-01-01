import { extra } from './pixels.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import snapshot from './snapshot.json' with { type: 'json' };
import { PNG } from 'pngjs';
import { png, banner } from './encode.mjs';
import { signs } from './signs.mjs';
import { FPS, FRAMES, W, makeScene } from './scene.mjs';

// Inspect the fully covered parts of each tube, excluding empty space and the
// antialiased outline. Passing clouds and searchlights can brighten the sky.
function litSigns(frame, threshold = 130) {
  return signs
    .filter(({ x, y, mask }) => {
      const left = x - Math.floor(mask[0].length / 2);
      const top = y - mask.length - 5;
      let lit = 0,
        total = 0;
      mask.forEach((row, dy) => {
        for (let dx = 0; dx < row.length; dx++) {
          if (row[dx] !== 'F' && row[dx] !== 'V') continue;
          const c = frame[(top + extra + dy) * W + left + dx];
          if (Math.max(c >> 16, (c >> 8) & 255, c & 255) > threshold) lit++;
          total++;
        }
      });
      return lit > total * 0.8;
    })
    .map((sign) => sign.name);
}

const career = ['Mover.az', 'PAŞA Bank', 'Valsea Technology', 'Returnista', 'IOMETE'];

test('emphasis travels in career order while all five logos remain visible', () => {
  assert.deepEqual(
    signs.map((s) => s.name),
    career,
  );
  const draw = makeScene(snapshot);
  assert.deepEqual(litSigns(draw(0)), career);
  for (const [i, sec] of [1.24, 3.07, 4.92, 6.81, 8.7].entries()) {
    const frame = draw(Math.round(sec * FPS));
    assert.deepEqual(litSigns(frame), career);
    assert.deepEqual(litSigns(frame, 220), [career[i]]);
  }
  assert.deepEqual(litSigns(draw(FRAMES)), career);
});
test('the weekend scene loops after 30 seconds and all five signs stay legible', () => {
  const draw = makeScene(snapshot, 'weekend');
  const start = draw(0).slice();
  assert.deepEqual(litSigns(start), career);
  assert.notDeepEqual(start, draw(FRAMES));
  assert.deepEqual(start, draw(2 * FRAMES));
});

test('the reduced-motion poster shows all five signs even during a quiet month', () => {
  const stats = { ...snapshot.stats, recent: Array(30).fill(0), monthly: 0 };
  const data = { ...snapshot, stats };
  const poster = PNG.sync.read(png(banner(data, 'weekday', makeScene(data))));
  const frame = new Uint32Array(W * (poster.height / 2));
  for (let p = 0; p < frame.length; p++) {
    const pixel = (Math.floor(p / W) * poster.width + (p % W)) * 8;
    frame[p] = poster.data.readUInt32BE(pixel) >>> 8;
  }
  assert.deepEqual(litSigns(frame), career);
});
