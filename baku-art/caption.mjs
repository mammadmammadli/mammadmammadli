import { createCanvas, GlobalFonts, Path2D } from '@napi-rs/canvas';
import { fileURLToPath } from 'node:url';
import { W } from './pixels.mjs';

for (const weight of [400, 600]) {
  const path = import.meta.resolve(`@fontsource/inter/files/inter-latin-${weight}-normal.woff2`);
  if (!GlobalFonts.registerFromPath(fileURLToPath(path), 'Baku' + weight)) {
    throw new Error('Failed to load Inter ' + weight);
  }
}

const width = W * 2;
export const captionHeight = 78;
const sky = '#060d17',
  white = '#f4f6fa',
  muted = '#a6afbf',
  gold = '#ffce77';
const monthDay = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const number = (n) => n.toLocaleString('en-US');
const sunrise =
  'M2 17H22 M5 21H19 M6 17 A6 6 0 0 1 18 17 M12 3V7 M4.5 7.5L6.6 9.6 M19.5 7.5L17.4 9.6 M2 13H3.5 M20.5 13H22';
const moon = 'M20 15.5 A9 9 0 0 1 8.5 4 A9 9 0 1 0 20 15.5 Z M17 3V9 M14 6H20';

export function metrics({ monthly, streak, peak }) {
  const recent = [number(monthly), ' in 30 days'];
  if (!peak || !streak) return [recent];
  return [
    recent,
    [number(streak.length) + (streak.length === 1 ? ' day' : ' days'), ' · longest streak'],
    [number(peak.count), ' on ' + monthDay.format(new Date(peak.date + 'T00:00:00Z'))],
  ];
}

// Rasterize at the final output resolution so type stays crisp next to the 2x pixel art.
// Cache a small number of opacity steps. The GIF and its captions share a single clock.
export function makeCaption(data, mode) {
  const weekend = mode === 'weekend';
  const labels = weekend ? [] : metrics(data.stats);
  const cache = new Map();
  const ctx = createCanvas(width, captionHeight).getContext('2d');
  function label(parts, anchor, align, size) {
    function font(bold) {
      const weight = bold ? 600 : 400;
      ctx.font = `${weight} ${size}px Baku${weight}`;
    }
    const measured = parts.map(([text, , bold]) => {
      font(bold);
      return ctx.measureText(text).width;
    });
    const length = measured.reduce((a, b) => a + b, 0);
    let x = anchor - align * length;
    parts.forEach(([text, color, bold], i) => {
      font(bold);
      ctx.fillStyle = color;
      ctx.fillText(text, x, 45);
      x += measured[i];
    });
  }
  return function caption(sec) {
    const slot = labels.length < 2 || sec < 2.75 || sec >= 10.6 ? 0 : sec < 6.9 ? 1 : 2;
    const fade =
      labels.length < 2
        ? 8
        : Math.round(8 * Math.min(1, ...[2.75, 6.9, 10.6].map((t) => Math.abs(t - sec) / 0.32)));
    const key = slot * 10 + fade;
    if (cache.has(key)) return cache.get(key);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, captionHeight);
    ctx.save();
    ctx.translate(52, 21);
    ctx.scale(1.22, 1.22);
    ctx.strokeStyle = weekend ? '#ffbf8a' : '#a6cefe';
    ctx.lineWidth = 1.7;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.stroke(new Path2D(weekend ? sunrise : moon));
    ctx.restore();
    label([[weekend ? 'Weekend in Baku' : 'Baku, Azerbaijan', white]], 92, 0, 23);
    label(
      [
        [number(data.total), white, true],
        [' contributions', muted],
      ],
      width - 52,
      1,
      23,
    );
    if (labels.length) {
      const [value, detail] = labels[slot];
      ctx.globalAlpha = fade / 8;
      label(
        [
          [value, gold, true],
          [detail, muted],
        ],
        width / 2,
        0.5,
        21,
      );
      ctx.globalAlpha = 1;
    }
    const rgba = ctx.getImageData(0, 0, width, captionHeight).data;
    const rgb = new Uint32Array(width * captionHeight);
    for (let j = 0; j < rgb.length; j++)
      rgb[j] = (rgba[j * 4] << 16) | (rgba[j * 4 + 1] << 8) | rgba[j * 4 + 2];
    cache.set(key, rgb);
    return rgb;
  };
}
