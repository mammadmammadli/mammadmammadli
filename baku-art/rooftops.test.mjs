import test from 'node:test';
import assert from 'node:assert/strict';
import snapshot from './snapshot.json' with { type: 'json' };
import { PNG } from 'pngjs';
import { png } from './encode.mjs';
import { signs } from './signs.mjs';
import { FPS, FRAMES, W, makeScene } from './scene.mjs';

// Inspect the fully covered parts of each tube, excluding empty space and the
// antialiased outline. Passing clouds and searchlights can brighten the sky.
function litSigns(frame) {
  return signs
    .filter(({ x, y, mask }) => {
      const left = x - Math.floor(mask[0].length / 2);
      const top = y - mask.length - 5;
      let lit = 0,
        total = 0;
      mask.forEach((row, dy) => {
        for (let dx = 0; dx < row.length; dx++) {
          if (row[dx] !== 'F' && row[dx] !== 'V') continue;
          const c = frame[(top + dy) * W + left + dx];
          if (Math.max(c >> 16, (c >> 8) & 255, c & 255) > 170) lit++;
          total++;
        }
      });
      return lit > total * 0.8;
    })
    .map((sign) => sign.name);
}

const career = ['Mover.az', 'PAŞA Bank', 'Valsea Technology', 'Returnista', 'IOMETE'];

test('rooftops light up in career order, stay on together and fade before the loop', () => {
  const draw = makeScene(snapshot);
  for (const [count, sec] of [0, 1.5, 3.5, 5.5, 7.5, 9.5].entries()) {
    assert.deepEqual(litSigns(draw(Math.round(sec * FPS))), career.slice(0, count));
  }
  assert.deepEqual(litSigns(draw(13 * FPS)), career);
  assert.deepEqual(litSigns(draw(FRAMES - 1)), []);
  assert.deepEqual(litSigns(draw(FRAMES)), []);
});

test('the reduced-motion poster shows all five signs even during a quiet month', () => {
  const stats = { ...snapshot.stats, recent: Array(30).fill(0), monthly: 0 };
  const poster = PNG.sync.read(png(makeScene({ ...snapshot, stats })));
  const frame = new Uint32Array(W * (poster.height / 2));
  for (let p = 0; p < frame.length; p++) {
    const pixel = (Math.floor(p / W) * poster.width + (p % W)) * 8;
    frame[p] = poster.data.readUInt32BE(pixel) >>> 8;
  }
  assert.deepEqual(litSigns(frame), career);
});
