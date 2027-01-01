import paletteHex from './palette.json' with { type: 'json' };
import { GifWriter, GifReader } from 'omggif';
import { PNG } from 'pngjs';
import { W, H, FRAMES, FPS } from './scene.mjs';

const width = W * 2,
  height = H * 2;
const components = (c) => [c >> 16, (c >> 8) & 255, c & 255];
function dist(a, b) {
  const r = a[0] - b[0],
    g = a[1] - b[1],
    blue = a[2] - b[2];
  return 3 * r * r + 4 * g * g + 2 * blue * blue;
}

// Keep the approved artwork's palette fixed. Unchanged animation frames can
// then be stored efficiently across daily Git updates. Index 255 is transparent.
const palette = paletteHex.map((color) => parseInt(color, 16));
const centers = palette.slice(0, 255).map(components);
function colorIndex(col, lookup) {
  if (lookup.has(col)) return lookup.get(col);
  const pixel = components(col);
  let nearest = Infinity,
    index = 0;
  for (let k = 0; k < centers.length; k++) {
    const d = dist(pixel, centers[k]);
    if (d < nearest) {
      nearest = d;
      index = k;
    }
  }
  lookup.set(col, index);
  return index;
}

export function gif(draw) {
  const lookup = new Map();
  const storage = Buffer.alloc(16 * 1024 * 1024);
  const anim = new GifWriter(storage, width, height, { loop: 0, palette });
  const previous = new Uint8Array(W * H).fill(255);
  const diff = new Uint8Array(W * H);
  for (let i = 0; i < FRAMES; i++) {
    const frame = draw(i);
    let l = W,
      r = -1,
      t = H,
      b = -1;
    diff.fill(255);
    for (let p = 0; p < frame.length; p++) {
      const index = colorIndex(frame[p], lookup);
      if (index === undefined) throw new Error('Non-deterministic drawing');
      if (index === previous[p]) continue;
      previous[p] = index;
      diff[p] = index;
      const x = p % W,
        y = Math.floor(p / W);
      if (x < l) l = x;
      if (x > r) r = x;
      if (y < t) t = y;
      if (y > b) b = y;
    }
    if (r < 0) {
      l = r = t = b = 0;
    }
    const w = (r - l + 1) * 2,
      h = (b - t + 1) * 2;
    const pixels = new Uint8Array(w * h);
    for (let y = t; y <= b; y++) {
      let k = (y - t) * 2 * w;
      for (let x = l; x <= r; x++) {
        const v = diff[y * W + x];
        pixels[k] = pixels[k + 1] = pixels[k + w] = pixels[k + w + 1] = v;
        k += 2;
      }
    }
    const opts = { disposal: 1, delay: 100 / FPS };
    if (i !== 0) opts.transparent = 255;
    if (anim.addFrame(l * 2, t * 2, w, h, pixels, opts) > storage.length - 1)
      throw new Error('Animation exceeds buffer');
  }
  const output = storage.subarray(0, anim.end());
  // Re-compose all cropped deltas and check them against the original
  // frames after palette mapping, including the loop boundary.
  const check = new GifReader(output);
  if (check.numFrames() !== FRAMES || check.loopCount() !== 0) throw new Error('Invalid GIF timing');
  const canvas = Buffer.alloc(width * height * 4);
  for (let t = 0; t <= FRAMES; t++) {
    const i = t % FRAMES;
    if (check.frameInfo(i).delay !== 100 / FPS) throw new Error('Unexpected frame delay');
    check.decodeAndBlitFrameRGBA(i, canvas);
    const wanted = draw(i);
    for (let p = 0; p < wanted.length; p++) {
      const k = (Math.floor(p / W) * width + (p % W)) * 8;
      const col = (canvas[k] << 16) | (canvas[k + 1] << 8) | canvas[k + 2];
      if (canvas[k + 3] !== 255 || col !== palette[lookup.get(wanted[p])])
        throw new Error('Decode mismatch in frame ' + i);
    }
  }
  return output;
}

export function png(draw) {
  // The gold bat is fully spread and all five signs are lit at this point.
  const frame = draw(Math.round(12.28 * FPS)),
    out = new PNG({ width, height });
  for (let p = 0; p < frame.length; p++) {
    let k = (Math.floor(p / W) * width + (p % W)) * 8;
    const pixel = [...components(frame[p]), 255];
    out.data.set(pixel, k);
    out.data.set(pixel, k + 4);
    out.data.set(pixel, k + width * 4);
    out.data.set(pixel, k + width * 4 + 4);
  }
  return PNG.sync.write(out, { colorType: 2 });
}
