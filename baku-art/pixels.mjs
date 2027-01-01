// Measurements in the native pixel grid, before 2x scaling. City coordinates
// start below the extra band of sky. Calendar coordinates start at gridTop.
export const W = 580,
  shore = 111,
  moonX = 290,
  extra = 23,
  waterEnd = 158,
  gridTop = waterEnd + 3;
export const H = extra + waterEnd + 74;
export const FPS = 25,
  FRAMES = 15 * FPS;
const TAU = Math.PI * 2;
const { floor, max, min, round } = Math;
const clamp = (a, x = 0, y = 1) => min(y, max(x, a));
const smooth = (q) => ((q = clamp(q)), q * q * (3 - 2 * q));
function random(seed) {
  let x = seed;
  return (a = 0, b = 1) => {
    x = (Math.imul(1664525, x) + 1013904223) >>> 0;
    return a + (x / 4294967296) * (b - a);
  };
}
const mix = (a, b, f) => {
  const ch = (shift) => round(((a >> shift) & 255) * (1 - f) + ((b >> shift) & 255) * f);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};
function ramp(stops, t) {
  for (let i = 1; i < stops.length; i++) {
    const [x, col] = stops[i - 1],
      [x2, col2] = stops[i];
    if (t <= x2) return mix(col, col2, clamp((t - x) / (x2 - x)));
  }
  return stops.at(-1)[1];
}
function noiseSampler() {
  const rand = random(2377);
  const map = Array.from({ length: 256 * 256 }, () => rand());
  const at = (x, y) => map[(x & 255) + ((y & 255) << 8)];
  return function noise(x, y) {
    const i = floor(x),
      j = floor(y),
      f = smooth(x - i),
      g = smooth(y - j);
    return (
      (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) +
      (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g
    );
  };
}
const noise = noiseSampler();
export { TAU, clamp, smooth, random, mix, ramp, noise };
