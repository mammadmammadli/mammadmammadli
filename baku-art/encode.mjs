import weekday from './weekday.json' with { type: 'json' };
import weekend from './weekend.json' with { type: 'json' };
import { captionHeight, makeCaption } from './caption.mjs';
import { GifWriter, GifReader } from 'omggif';
import { PNG } from 'pngjs';
import { W, H, FRAMES, FPS } from './scene.mjs';

const width = W * 2,
  height = H * 2 + captionHeight;
const components = (c) => [c >> 16, (c >> 8) & 255, c & 255];
function dist(a, b) {
  const r = a[0] - b[0],
    g = a[1] - b[1],
    blue = a[2] - b[2];
  return 3 * r * r + 4 * g * g + 2 * blue * blue;
}

// Keep the approved artwork's palette fixed. Unchanged animation frames can
// then be stored efficiently across daily Git updates. Index 255 is transparent.
function quantize(mode) {
  const palette = (mode === 'weekend' ? weekend : weekday).map((color) => parseInt(color, 16));
  const centers = palette.slice(0, 255).map(components);
  const lookup = new Map();
  function colorIndex(col) {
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

  return { palette, colorIndex };
}

// The ferry completes one crossing in two 15-second skyline cycles.
export function banner(data, mode, draw) {
  const caption = makeCaption(data, mode);
  return {
    mode,
    frame(i) {
      return { scene: draw(i), text: caption((i % FRAMES) / FPS) };
    },
  };
}

function scaleInto(pixels, { scene, text }, map) {
  for (let y = 0; y < H; y++) {
    const k = y * width * 2;
    for (let x = 0; x < W; x++) {
      const col = map(scene[y * W + x]);
      pixels[k + x * 2] = pixels[k + x * 2 + 1] = col;
    }
    pixels.copyWithin(k + width, k, k + width);
  }
  const start = 2 * H * width;
  for (let p = 0; p < text.length; p++) pixels[start + p] = map(text[p]);
}

export function gif({ mode, frame }) {
  const { palette, colorIndex } = quantize(mode);
  const storage = Buffer.alloc(16 * 1024 * 1024);
  const anim = new GifWriter(storage, width, height, { loop: 0, palette });
  const previous = new Uint8Array(width * height).fill(255);
  const diff = new Uint8Array(width * height);
  const pixels = new Uint8Array(width * height);
  const delay = 100 / FPS;
  const count = FRAMES * (mode === 'weekend' ? 2 : 1);
  for (let i = 0; i < count; i++) {
    scaleInto(pixels, frame(i), colorIndex);
    let l = width,
      r = -1,
      t = height,
      b = -1;
    diff.fill(255);
    for (let p = 0; p < pixels.length; p++) {
      if (pixels[p] === previous[p]) continue;
      previous[p] = diff[p] = pixels[p];
      const x = p % width,
        y = Math.floor(p / width);
      if (x < l) l = x;
      if (x > r) r = x;
      if (y < t) t = y;
      if (y > b) b = y;
    }
    if (r < 0) l = r = t = b = 0;
    const w = r - l + 1,
      h = b - t + 1;
    // Repack the changed rectangle in place.
    for (let y = t; y <= b; y++) diff.copyWithin((y - t) * w, y * width + l, y * width + r + 1);
    const opts = { disposal: 1, delay };
    if (i) opts.transparent = 255;
    if (anim.addFrame(l, t, w, h, diff.subarray(0, w * h), opts) > storage.length - 1)
      throw new Error('Animation exceeds buffer');
  }
  const output = storage.subarray(0, anim.end());
  const check = new GifReader(output);
  if (check.numFrames() !== count || check.loopCount() !== 0) throw new Error('Invalid GIF timing');
  const canvas = Buffer.alloc(width * height * 4);
  // Verify every decoded pixel after cropping and transparency, including the wrap.
  for (let t = 0; t <= count; t++) {
    const i = t % count;
    if (check.frameInfo(i).delay !== delay) throw new Error('Unexpected frame delay');
    check.decodeAndBlitFrameRGBA(i, canvas);
    scaleInto(pixels, frame(i), colorIndex);
    for (let p = 0; p < pixels.length; p++) {
      const k = 4 * p;
      const col = (canvas[k] << 16) | (canvas[k + 1] << 8) | canvas[k + 2];
      if (canvas[k + 3] !== 255 || col !== palette[pixels[p]])
        throw new Error('Decode mismatch in frame ' + i);
    }
  }
  return output;
}

export function png({ mode, frame }) {
  const pixels = new Uint32Array(width * height);
  scaleInto(pixels, frame(mode === 'weekend' ? 0 : Math.round(12.28 * FPS)), (c) => c);
  const out = new PNG({ width, height });
  for (let p = 0; p < pixels.length; p++) out.data.writeUInt32BE(pixels[p] * 256 + 255, 4 * p);
  return PNG.sync.write(out, { colorType: 2 });
}
