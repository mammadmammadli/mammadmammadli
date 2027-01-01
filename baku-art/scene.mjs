// Baku Noir • Original pixel art of the Caspian waterfront.
// Each point in this coordinate system is a 2 × 2 block in the final file.
export const W = 580,
  H = 234,
  FRAMES = 375,
  FPS = 25;
const TAU = Math.PI * 2;
const { sin, cos, sqrt, floor, abs, min, max, round, pow, PI } = Math;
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
let buf = new Uint32Array(W * H);
function px(x, y, c) {
  x = round(x);
  y = round(y);
  if (x >= 0 && x < W && y >= 0 && y < H) buf[y * W + x] = c;
}
function rect(x, y, w, h, c) {
  x = round(x);
  y = round(y);
  w = round(w);
  h = round(h);
  if (w < 1 || h < 1 || x >= W || x + w <= 0) return;
  let l = max(0, x),
    r = min(W, x + w);
  for (let j = max(0, y); j < min(H, y + h); j++) buf.fill(c, j * W + l, j * W + r);
}
function line(x, y, a, b, c) {
  const n = max(1, Math.ceil(max(abs(x - a), abs(y - b))));
  for (let i = 0; i <= n; i++) px(x + ((a - x) * i) / n, y + ((b - y) * i) / n, c);
}
function oval(x, y, rx, ry, c) {
  for (let i = -ry; i <= ry; i++) {
    const w = round(rx * sqrt(max(0, 1 - (i / ry) ** 2)));
    rect(x - w, y + i, 2 * w + 1, 1, c);
  }
}
function ring(x, y, r, c) {
  for (let i = 0; i < r * 8; i++)
    px(x + r * cos((i * PI) / (r * 4)), y + r * sin((i * PI) / (r * 4)), c);
}
function poly(points, c) {
  let ys = points.map((p) => p[1]);
  for (let j = Math.ceil(min(...ys)); j <= max(...ys); j++) {
    const xx = [];
    points.forEach(([x, y], k) => {
      const [a, b] = points[(k + 1) % points.length];
      if ((y <= j && j < b) || (b <= j && j < y)) xx.push(x + ((a - x) * (j - y)) / (b - y));
    });
    xx.sort((a, b) => a - b);
    for (let k = 0; k < xx.length; k += 2)
      rect(round(xx[k]), j, round(xx[k + 1]) - round(xx[k]) + 1, 1, c);
  }
  path([...points, points[0]], c);
}
function path(points, c) {
  for (let i = 1; i < points.length; i++) line(...points[i - 1], ...points[i], c);
}
function star(x, y, r, c, d = c) {
  line(x - r, y, x + r, y, d);
  line(x, y - r, x, y + r, d);
  if (r > 2) {
    line(x - 1, y - 1, x + 1, y + 1, d);
    line(x + 1, y - 1, x - 1, y + 1, d);
  }
  px(x, y, c);
}

const ink = 0x050a11,
  gold = 0xffb74e,
  lemon = 0xffe2a1,
  shore = 111,
  moonX = 290,
  moonY = 50;
// The chart and skyline run in the same direction, with today at the right.
// A square-root scale keeps ordinary days visible next to the busiest one.
function cityLights(recent) {
  const top = max(1, ...recent);
  const districts = recent.map((count) => ({ energy: sqrt(count / top), pixels: [] }));
  const rand = random(430);
  function light(x, y, w, h, color, glass = false) {
    rect(x, y, w, h, color);
    const water = y > shore;
    const threshold = glass ? rand(0.39, 1.6) : rand(-0.35, 0.9);
    const warm = rand(0.1, 0.47);
    for (let i = max(0, x); i < min(W, x + w); i++) {
      const { energy, pixels } = districts[floor((i * districts.length) / W)];
      const active = smooth((energy - threshold) / 0.22);
      const unlit = glass ? color : mix(0x0e1e2e, color, water ? 0.3 : 0.14);
      const lit = mix(color, 0xffca71, glass ? warm + 0.3 : energy * warm * (water ? 0.48 : 1));
      const ambient = mix(unlit, lit, active * (0.68 + 0.32 * energy));
      const peak = mix(ambient, 0xffefb6, (water ? 0.52 : 0.92) * (0.4 + 0.6 * active));
      for (let j = y; j < y + h; j++) pixels.push({ index: j * W + i, color, ambient, peak });
    }
  }
  function illuminate(sec) {
    const scan = cursor(sec);
    districts.forEach(({ energy, pixels }, i) => {
      const power = energy * (1 - smooth(abs(scan - i) / 2.1));
      for (const { index, color, ambient, peak } of pixels) {
        // Foreground buildings, landmarks and moonlit ripples can cover a light.
        if (buf[index] === color) buf[index] = power ? mix(ambient, peak, power) : ambient;
      }
    });
  }
  return { light, illuminate };
}

function buildings(light, seed, x0, x1, base, hmin, hmax, wmin, wmax, cols, windowColors, p) {
  const rand = random(seed);
  for (let x = x0; x < x1;) {
    const w = floor(rand(wmin, wmax)),
      h = floor(rand(hmin, hmax)),
      y = base - h;
    let c = cols[floor(rand(0, cols.length))];
    rect(x, y, w, h, c);
    if (rand() < 0.4) rect(x + 1, y - 2, max(1, w * 0.45), 2, c);
    if (rand() < 0.17) rect(x + 2, y - 5, 1, 5, c);
    for (let j = y + 2; j < base - 1; j += 3) {
      for (let k = x + 1; k < x + w - 1; k += 3) {
        if (rand() < p)
          light(k, j, rand() < 0.65 ? 1 : 2, 1, windowColors[floor(rand(0, windowColors.length))]);
        else if ((j + k) % 2 === 0) light(k, j, 1, 1, c, true);
      }
    }
    x += w + floor(rand(0, 3));
  }
}
function tvTower(x, bottom) {
  const c = 0x07111f;
  poly(
    [
      [x - 7, bottom],
      [x - 3, bottom - 10],
      [x - 1, bottom - 30],
      [x + 1, bottom - 30],
      [x + 3, bottom - 10],
      [x + 7, bottom],
    ],
    c,
  );
  line(x, bottom - 8, x, bottom - 68, c);
  line(x + 1, bottom - 14, x + 1, bottom - 39, 0x578199);
  for (let i = 0; i < 5; i++) rect(x, bottom - 68 + i * 4, 1, 2, 0x708596);
  rect(x - 3, bottom - 45, 7, 10, c);
  rect(x - 5, bottom - 41, 11, 4, c);
  rect(x - 4, bottom - 41, 9, 1, 0xfbd692);
  rect(x - 2, bottom - 44, 5, 1, 0xb2d0d7);
  rect(x - 3, bottom - 37, 7, 1, 0xc98249);
  for (let d of [-1, 1]) line(x + 3 * d, bottom - 34, x + 4 * d, bottom - 17, c);
}
// Three curving glass facades. The edges follow separate Bezier profiles.
function flame(light, x, y, h, w, flip, theme) {
  const [rim, bright, lit, glass, shade] = theme;
  const rand = random(x);
  const bez = (a, b, c, d, t) =>
    a * (1 - t) ** 3 + 3 * b * t * (1 - t) ** 2 + 3 * c * (1 - t) * t * t + d * t * t * t;
  for (let j = 0; j < h; j++) {
    const t = j / (h - 1);
    const a = bez(0.26, -0.55, -0.58, -0.43, t),
      b = bez(0.26, 0.16, 0.76, 0.4, t);
    const l = round(x + flip * w * a),
      r = round(x + flip * w * b);
    const len = abs(l - r);
    for (let k = 0; k <= len; k++) {
      const f = k / max(len, 1);
      let c = glass;
      if (f < 0.19 || f > 0.81) c = shade;
      if (j % 3 === 2 && f < 0.89) c = lit;
      if ((k + floor(t * 5)) % 5 === 0 && j % 3 !== 2) c = shade;
      if (f > 0.61 && f < 0.8 && j % 3 === 2) c = rand() < 0.2 ? 0xf5c26d : 0x5685a4;
      if (j % 3 === 2 && rand() < 0.1) c = glass;
      if (k === 0 || k === len) c = 0x060d17;
      if (k === 1) c = bright;
      if (k > 2 && k < len - 2 && j % 3 === 2 && rand() < 0.12) c = rand() < 0.2 ? 0xffda96 : 0xb27d48;
      if (k === len - 1) c = rim;
      if (c === 0xf5c26d || c === 0xffda96 || c === 0xb27d48 || c === 0x5685a4)
        light(l + flip * k, y + j, 1, 1, c);
      else if (c === lit && k % 3 === 1) light(l + flip * k, y + j, 1, 1, c, true);
      else px(l + flip * k, y + j, c);
    }
  }
}
function maiden(x, b) {
  const top = b - 36;
  poly(
    [
      [x + 1, b],
      [x + 5, top + 4],
      [x + 13, top + 9],
      [x + 23, b],
    ],
    0x091320,
  );
  for (let i = 0; i < 8; i++)
    line(x + 11 + i, top + 7 + i * 3, x + 11 + i, b - 1, i % 2 ? 0x57412b : 0x936337);
  for (let j = 0; j < 36; j++) {
    let w = 10 + floor(j / 13),
      a = x - w,
      l = j > 4 && j % 3 === 0;
    rect(a, top + j, w * 2, 1, l ? 0x0c1825 : 0x223140);
    rect(a, top + j, 5, 1, l ? 0x8b5e32 : 0xc18749);
    rect(a, top + j, 2, 1, l ? 0xffe2a4 : 0xffca78);
    rect(a + 5, top + j, 4, 1, l ? 0x3f3428 : 0x6a4a29);
    rect(x + 4, top + j, w - 4, 1, l ? 0x09121c : 0x111f2a);
  }
  rect(x - 10, top, 20, 2, 0x101823);
  rect(x - 9, top, 12, 1, 0xffdc95);
  for (let i = 0; i < 4; i++) {
    rect(x - 2, top + 6 + 6 * i, 2, 4, ink);
    px(x - 2, top + 9 + 6 * i, gold);
  }
  line(x + 3, top - 8, x + 3, top, ink);
}
function minaret(x, b, h, c) {
  rect(x - 1, b - h, 3, h, c);
  rect(x - 2, b - h + 3, 5, 2, c);
  rect(x - 2, b - h, 5, 1, gold);
  poly(
    [
      [x - 1, b - h - 1],
      [x, b - h - 8],
      [x + 1, b - h - 1],
    ],
    c,
  );
  px(x, b - h - 8, gold);
}
const wheelX = 515,
  wheelY = 80,
  rad = 24;
function wheelBase() {
  const x = wheelX,
    y = wheelY;
  for (let i of [-1, 1]) {
    line(x - 1, y, x + 10 * i, y + 28, 0x091320);
    line(x, y, x + 10 * i, y + 28, 0xb7884e);
    line(x + 1, y, x + 10 * i, y + 28, 0x112334);
  }
  ring(x, y, rad, 0x233a50);
  ring(x, y, rad - 2, 0x87653c);
  ring(x, y, rad - 1, 0xffd691);
  for (let j = 0; j < 24; j++) {
    const a = (j * TAU) / 24;
    line(x, y, x + (rad - 3) * cos(a), y + (rad - 3) * sin(a), 0x1a2e40);
  }
  oval(x, y, 3, 3, 0x101926);
  oval(x, y, 2, 2, 0xc99855);
  px(x, y, lemon);
}
const mono = {
  0: '0e11131519110e',
  1: '040c040404040e',
  2: '0e11010204081f',
  3: '1e01010e01011e',
  4: '02060a121f0202',
  5: '1f10101e01011e',
  6: '0608101e11110e',
  7: '1f010204080808',
  8: '0e11110e11110e',
  9: '0e11110f01020c',
  A: '0e11111f111111',
  B: '1e11111e11111e',
  C: '0e11101010110e',
  D: '1e11111111111e',
  E: '1f10101e10101f',
  F: '1f10101e101010',
  G: '0f10101311110f',
  H: '1111111f111111',
  I: '0e04040404040e',
  J: '0702020202120c',
  K: '11121418141211',
  L: '1010101010101f',
  M: '111b1515111111',
  N: '11191915131311',
  O: '0e11111111110e',
  P: '1e11111e101010',
  Q: '0e11111115120d',
  R: '1e11111e141211',
  S: '0f10100e01011e',
  T: '1f040404040404',
  U: '1111111111110e',
  V: '111111110a0a04',
  W: '1111111515150a',
  X: '11110a040a1111',
  Y: '11110a04040404',
  Z: '1f01020408101f',
  '→': '0004021f020400',
  '•': '0000000c0c0000',
  ',': '00000000000604',
  ' ': '00000000000000',
};
function label(x, y, txt, c) {
  for (let ch of txt) {
    let s = mono[ch];
    for (let j = 0; j < 7; j++) {
      if (ch === ',' && j === 6) px(x + 1, y + 7, c);
      const v = parseInt(s.slice(j * 2, j * 2 + 2), 16);
      for (let k = 0; k < 5; k++) if ((v >> (4 - k)) & 1) px(x + k, y + j, c);
    }
    x += ch === ',' ? 5 : 7;
  }
}
function captions(total) {
  const hi = 0xfff2cc,
    sub = 0x9aaebb,
    accent = 0xedb451;
  const x = 26,
    y = 214;
  rect(x + 1, y, 1, 8, accent);
  rect(x + 2, y + 4, 3, 1, accent);
  rect(x + 5, y + 3, 1, 1, accent);
  rect(x + 6, y + 2, 1, 1, accent);
  for (const [dx, dy] of [
    [0, -1],
    [0, 6],
    [5, -1],
  ]) {
    rect(x + dx, y + dy, 3, 3, accent);
    px(x + dx + 1, y + dy + 1, ink);
  }
  const amount = total.toLocaleString('en-US');
  label(42, y, amount, hi);
  label(42 + amount.length * 7 + 3, y, 'CONTRIBUTIONS', sub);
  const xr = W - 26 - 7 * 8 + 2;
  let u = xr - 13;
  oval(u, y + 2, 3, 3, 0xedb451);
  poly(
    [
      [u - 3, y + 3],
      [u + 3, y + 3],
      [u, y + 7],
    ],
    0xedb451,
  );
  oval(u, y + 2, 1, 1, ink);
  label(xr, y, 'BAKU, AZ', sub);
}
function tile(x, y, c, edge, shadow) {
  rect(x + 1, y + 1, 6, 8, shadow);
  rect(x, y + 1, 8, 6, c);
  rect(x + 1, y, 6, 8, c);
  rect(x + 1, y, 6, 1, edge);
}

// Soft, layered storm clouds. The moon, fog and city are painted into
// separate buffers so that the moving light stays behind the rooftops.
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
function clouds(x, y) {
  return (
    noise(x / 55, y / 16) * 0.47 +
    noise(x / 18, y / 6) * 0.27 +
    noise(x / 9, y / 3) * 0.15 +
    noise(x / 4, y / 2) * 0.08 +
    noise(x / 1.5, y) * 0.03
  );
}
function sky() {
  const rand = random(234);
  const r = 34;
  for (let y = 0; y <= shore; y++) {
    for (let x = 0; x < W; x++) {
      const d = Math.hypot(x - moonX, y - moonY);
      const lunar = 1 - smooth((d - r) / 125);
      const n = clouds(x + 41, y + 16 + 0.12 * x + sin(x / 32) * 2);
      const fog = smooth((y - 36) / 69);
      let c = mix(0x020811, 0x375577, smooth(y / 104));
      c = mix(c, 0x8bacbf, lunar * 0.75);
      c = mix(c, 0xffe9ba, fog * (0.19 + 0.38 * lunar));
      c = mix(c, 0x030b17, smooth((n - 0.28) / 0.36) * (0.82 - 0.36 * fog));
      c = mix(c, 0x65879b, clamp((0.52 - n) * 1.15));
      c = mix(c, 0xe8f4f8, 0.55 * pow(1 - clamp((d - r) / 64), 3));
      if (d < r + 0.4) {
        // Broad maria, lit rims and crater shadows.
        const m =
          noise(x / 9 - 14, y / 8) * 0.43 +
          noise(x / 3.5, y / 3.5) * 0.32 +
          noise(x, y) * 0.15 +
          0.1 * noise(x / 13, y / 12);
        const stone = clamp((0.65 - m) * 1.37 + Math.max(0, (x - moonX) / r) * 0.12);
        c = mix(0xfffee4, 0x9cb5c3, stone * 0.75);
        if (d > r - 1.1) c = 0xfdfce9;
      }
      // Wind shears across the bottom of the moon.
      const u = clouds(x + 190, y * 1.46 + 0.095 * x + 101);
      const w = smooth((u - 0.49) / 0.23) * smooth((y - 43) / 21);
      c = mix(c, 0x16283e, w * 0.89);
      if (d > r && rand() < 0.03) c = mix(c, 0x8aa7be, 0.06);
      px(x, y, c);
    }
  }
  // Torn ribbons of high cloud catch the rim light.
  for (const [x, y, w, opacity] of [
    [201, 35, 63, 0.48],
    [240, 38, 43, 0.17],
    [302, 54, 74, 0.22],
    [306, 55, 112, 0.48],
    [312, 57, 60, 0.5],
    [190, 67, 116, 0.53],
    [251, 70, 37, 0.39],
    [245, 72, 57, 0.71],
    [323, 29, 97, 0.22],
    [143, 29, 65, 0.29],
    [352, 53, 96, 0.38],
  ]) {
    for (let j = 0; j < w; j++) {
      const yy = y - round(j / 28),
        xx = x + j;
      let i = yy * W + xx;
      const cover = opacity * pow(sin((j * PI) / w), 0.45);
      buf[i] = mix(buf[i], 0x0e2235, cover);
    }
  }
}
function hillside() {
  const rand = random(66);
  for (let i = 0; i < W; i++) {
    const h = round(86 - 10 * cos((i - 75) * 0.016) - 4 * sin(i * 0.049) + rand(-1, 1));
    rect(i, h, 1, shore - h, 0x35495c);
  }
}
// Narrow stepped crowns, roof masts and recessed windows.
function pinnacle(light, x, y, w, b, lit, shadow, side) {
  const rand = random(101 + x);
  const face = side === 1 ? x - w : x + 1;
  rect(x - w, y, 2 * w + 1, b - y, shadow);
  rect(face, y, w, b - y, lit);
  for (let j = 0; j < 3; j++) {
    const z = round(w * (1 - j * 0.31)),
      k = y - 4 * j;
    rect(x - z, k - 2, 2 * z + 1, 5, shadow);
    rect(side === 1 ? x - z : x + 1, k - 2, z, 5, lit);
    rect(x - z, k - 2, 2 * z + 1, 1, 0x557183);
    for (let a = -z + 1; a < z; a += 3) px(x + a, k, rand() > 0.37 ? 0xe4b265 : 0x688698);
  }
  poly(
    [
      [x - 3, y - 11],
      [x, y - 23],
      [x + 3, y - 11],
    ],
    shadow,
  );
  rect(x, y - 30, 1, 20, shadow);
  px(x, y - 30, 0xef6644);
  for (let i = -w + 2; i < w; i += 3) {
    rect(x + i, y + 5, 1, b - y - 5, 0x233349);
    for (let j = y + 6; j < b - 1; j += 5)
      if (rand() < 0.46) light(x + i, j, 1, rand() > 0.8 ? 3 : 1, rand() > 0.25 ? 0xc58945 : 0x7296b0);
  }
}
function coast(light) {
  const rand = random(812);
  hillside();
  buildings(
    light,
    31,
    0,
    580,
    102,
    11,
    31,
    3,
    11,
    [0x293e50, 0x344e64, 0x2c445b],
    [0x7c887e, 0x8e785f, 0x698397],
    0.16,
  );
  buildings(light, 92, 197, 245, 98, 22, 43, 5, 10, [0x233d52, 0x2c4456], [0xce9a52, 0x6f92a2], 0.32);
  buildings(
    light,
    11,
    325,
    433,
    96,
    20,
    42,
    4,
    11,
    [0x1c3349, 0x2a4356, 0x253b4c],
    [0xaf8651, 0x738d9d, 0x8495a0],
    0.38,
  );
  buildings(light, 82, 2, 191, 102, 14, 33, 7, 13, [0x14283b, 0x1c2d40], [0x678294, 0xd4a25f], 0.41);
  buildings(light, 24, 450, W, 105, 20, 40, 6, 13, [0x1d3549, 0x1b2b3e], [0x8c7659, 0x6286a4], 0.3);
  pinnacle(light, 367, 54, 9, 97, 0x233c52, 0x132338, 1);
  pinnacle(light, 224, 70, 6, 99, 0x243b52, 0x182a3a, -1);
  pinnacle(light, 535, 43, 9, 94, 0x274056, 0x101e2d, 1);
  buildings(
    light,
    129,
    0,
    W,
    107,
    8,
    22,
    5,
    11,
    [0x102132, 0x152b3d, 0x0d202f],
    [0xb18650, 0xf7c36e, 0x56809a, 0x7e7c71],
    0.37,
  );
  tvTower(45, 84);
  flame(light, 161, 38, 61, 36, -1, [0x3d617c, 0x9cbcc5, 0x21425e, 0x071729, 0x061221]);
  flame(light, 100, 14, 84, 41, 1, [0xbdd7dd, 0x658aaa, 0x264961, 0x0a1b2d, 0x05101b]);
  flame(light, 132, 28, 70, 35, 1, [0xb4cdd7, 0x5a859d, 0x253e57, 0x0b1928, 0x04101f]);
  wheelBase();
  buildings(
    light,
    23,
    6,
    191,
    109,
    10,
    23,
    7,
    17,
    [0x081420, 0x0a1722, 0x07101a],
    [0xc88a43, 0xfecc76, 0x9c682d, 0x3d5361],
    0.43,
  );
  buildings(
    light,
    599,
    363,
    499,
    107,
    5,
    26,
    7,
    14,
    [0x0b1b2a, 0x091626, 0x112237],
    [0xde9645, 0xf0b05a, 0xa5794a, 0x536e7c],
    0.42,
  );
  // Two towers at the edges form a dark foreground.
  pinnacle(light, 3, 47, 14, 108, 0x081728, 0x040912, -1);
  pinnacle(light, 575, 37, 14, 108, 0x0a1624, 0x040a13, 1);
  buildings(light, 39, -4, 35, 106, 10, 31, 5, 10, [0x050910, 0x030a13], [0x8e642d, 0xeaa352], 0.32);
  buildings(light, 41, 543, 580, 109, 8, 31, 5, 13, [0x060f1a, 0x010713], [0xce8949, 0x875326], 0.3);
  minaret(197, 106, 29, ink);
  oval(213, 97, 10, 10, ink);
  rect(202, 97, 23, 10, ink);
  rect(213, 83, 1, 4, ink);
  px(213, 82, lemon);
  for (let j = 0; j < 5; j++) rect(205 + j * 4, 98, 2, 4, j === 2 ? lemon : 0xa76a32);
  maiden(450, 108);
  // A stepped slice of distant city behind the central waterfront.
  buildings(
    light,
    111,
    230,
    351,
    108,
    4,
    14,
    4,
    13,
    [0x081421, 0x0a1721],
    [0xbb8043, 0xedac54, 0xffdc8c],
    0.56,
  );
  for (let i = 0; i < 10; i++) {
    const x = 240 + i * 10;
    line(x, 107, x + 5, 102, 0x9b6937);
    line(x + 5, 102, x + 10, 107, 0xf0b96c);
    px(x + 5, 102, 0xffe8aa);
  }
  rect(0, 107, W, 5, ink);
  for (let x = 0; x < W; x += 8) {
    const y = rand() > 0.27 ? 105 : 106;
    rect(x, y, 1, 3, ink);
    px(x, y, lemon);
    px(x + 1, y, 0xb6712b);
    px(x - 1, y, 0xb6712b);
    if (rand() < 0.7) px(x, 109, 0x523620);
  }
}
function water(light) {
  const rand = random(557);
  const stops = [
    [112, 0x0f2233],
    [117, 0x0d1c2a],
    [135, 0x060d17],
    [175, 0x060c14],
    [H, 0x04090f],
  ];
  for (let y = shore + 1; y < H; y++) rect(0, y, W, 1, ramp(stops, y));
  for (let i = 0; i < 580; i++) {
    const x = floor(rand(0, W)),
      y = floor(rand(112, 143));
    rect(x, y, rand(1, 11), 1, mix(buf[y * W + x], 0x668eaa, 0.11 + rand() * 0.2));
  }
  for (let i = 0; i < 775; i++) {
    const x = round(rand(0, W - 1)),
      v = pow(rand(), 2),
      y = 112 + floor(v * 18);
    light(x, y, round(rand(1, 5)), 1, mix(0xd59342, buf[y * W + x], 0.35 + 0.65 * v));
  }
  for (const [x, col, width, count] of [
    [99, 0x97b6c0, 16, 52],
    [128, 0xd1934b, 16, 60],
    [153, 0x76a3be, 11, 48],
    [450, 0xed9f4e, 10, 76],
    [515, 0xf8ad4e, 15, 50],
    [290, 0xaccdda, 16, 84],
  ]) {
    for (let i = 0; i < count; i++) {
      const v = rand(),
        u = round(rand(-width, width) * (v + 0.63));
      rect(x + u, 112 + v * 22, rand(1, 7), 1, mix(col, 0x0c1926, 0.15 + v * 0.8));
    }
  }
}

// Half-sprites for a native 7-row grid, mirrored about the body.
const spread = [
  '.#.......####',
  '###...######.',
  '###########..',
  '##########...',
  '#######..#...',
  '##...#.......',
  '#............',
];
const colors = [0x182432, 0x19453e, 0x1d7660, 0x3fbd84, 0x9af8bc];
const night = [0x101c28, 0x1c3041, 0x29455c, 0x385972, 0x4d7891];
const amber = [0xffeb9b, 0xffdb76, 0xffcd50, 0xffbc3d, 0xf3ac31, 0xe59a22, 0xcb7a18];
// The wingtips travel further than the shoulders. The body stays anchored
// as the membranes open, sweep down and climb. One tile is one day.
const poses = [
  spread,
  [
    '.#...........',
    '###....#####.',
    '#############',
    '###########..',
    '#######..#...',
    '##...#...#...',
    '#............',
  ],
  [
    '.#...........',
    '###..........',
    '##########...',
    '#############',
    '#######.###..',
    '##...#...#...',
    '#............',
  ],
  [
    '.#...........',
    '###..........',
    '########.....',
    '###########..',
    '#######..###.',
    '##...##...###',
    '#....#....#..',
  ],
  [
    '.#...........',
    '###..........',
    '######.......',
    '########.....',
    '#########....',
    '##..##.###...',
    '#...#....##..',
  ],
];
function beat(sec) {
  // The raised wings pause, then do one shallow stroke followed by one full stroke.
  const times = [
    [5.7, 0],
    [6.58, 0],
    [6.94, 2.85],
    [7.33, 0],
    [7.54, 0],
    [7.97, 4],
    [8.48, 0],
  ];
  if (sec <= times[0][0] || sec >= times.at(-1)[0]) return 0;
  let i = 1;
  while (sec > times[i][0]) i++;
  const [t0, a] = times[i - 1],
    [t1, b] = times[i];
  const f = smooth((sec - t0) / (t1 - t0));
  return a * (1 - f) + b * f;
}
function silhouette(row, d, phase) {
  const level = min(3, floor(phase)),
    blend = smooth((phase - level - 0.16) / 0.68);
  const a = poses[level][row][d] === '#' ? 1 : 0;
  const b = poses[level + 1][row][d] === '#' ? 1 : 0;
  return a + (b - a) * blend;
}
const gridLeft = (rows) => round((W - 10 * rows[0].length) / 2) + 1;
function grid(t, rows) {
  const n = rows[0].length,
    left = gridLeft(rows);
  const sec = t * 10;
  for (let i = 0; i < n; i++) {
    const x = left + 10 * i,
      d = abs(i - floor(n / 2));
    const dissolve = 1 - smooth((sec - 1.46 - 0.071 * (12 - min(12, d))) / 0.72);
    const rise = smooth((sec - 4.92 - d * 0.083) / 0.53);
    const amount = max(dissolve, rise);
    const dim = max(1 - smooth((sec - 1.85) / 1.3), smooth((sec - 4.76) / 1.45));
    const phase = beat(sec + 0.055 * (1 - d / 12));
    for (let j = 0; j < 7; j++) {
      const v = rows[j][i];
      if (v === '.') continue;
      const y = 135 + 10 * j;
      const shape = silhouette(j, d, phase) * amount;
      const sheen = pow(max(0, cos(TAU * (t - 0.91) - d * 0.15 + j * 0.16)), 14);
      const goldLight = mix(amber[j], 0xfff8c4, sheen * 0.55);
      const glow = shape * (1 - shape) * 4;
      let base = mix(colors[v], night[v], dim);
      base = mix(base, goldLight, shape);
      const edge = mix(base, 0xfffbe7, 0.036 + shape * 0.31 + glow * 0.07);
      tile(x, y, base, edge, mix(0x03080e, 0x884e12, shape));
    }
  }
}

const accent = 0xffc356,
  pale = 0xffebaa,
  white = 0xf1f5ed,
  silver = 0xa6bdcc;
const backdrop = 0x070f16;
const statCenter = 326;
const shortDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const stamp = (date) => shortDate.format(new Date(date + 'T00:00:00Z')).toUpperCase();
const widthOf = (text) => text.length * 7 - 2 * (text.split(',').length - 1);

// The 30 bars sweep left to right across the end and start of the loop.
function cursor(sec) {
  return (sec < 3 ? sec + 3.06 : sec - 11.94) * 6.65;
}

function footer(opacity, draw) {
  if (!opacity) return;
  if (opacity === 1) return draw();
  const start = 208 * W;
  const bottom = buf.slice(start);
  draw();
  for (let k = 0; k < bottom.length; k++) {
    if (buf[start + k] !== bottom[k]) buf[start + k] = mix(bottom[k], buf[start + k], opacity);
  }
}

function words(parts) {
  const width = parts.reduce((sum, [text]) => sum + widthOf(text), 0);
  let x = statCenter - round(width / 2);
  for (const [text, color] of parts) {
    label(x, 214, text, color);
    x += widthOf(text);
  }
}

function recentChart(sec, { recent, monthly }) {
  const text = monthly.toLocaleString('en-US');
  const desc = ' IN THE LAST 30 DAYS';
  const plotWidth = recent.length * 3 + 12;
  const x = statCenter - round((plotWidth + widthOf(text + desc)) / 2);
  const rise = sec < 3 ? 1 : clamp((sec - 10.68) / 1.3);
  const top = max(1, ...recent);
  recent.forEach((count, i) => {
    const height = ((12 * count) / top) * smooth((rise * 1.3 - i / recent.length) * 3.3);
    const h = count && height ? max(1, round(height)) : 0;
    const bar = count === top ? accent : mix(0x4ba07f, 0x90f1ae, count / top);
    const light = clamp(1 - abs(cursor(sec) - i) / 2.25);
    const color = h ? mix(bar, 0xfff8cf, light * 0.88) : 0x385972;
    rect(x + i * 3, 222 - max(h, 1), 2, max(h, 1), color);
  });
  label(x + plotWidth, 214, text, accent);
  label(x + plotWidth + widthOf(text), 214, desc, silver);
}

function highlightStreak(sec, opacity, left, rows, streak) {
  const { length, first, last } = streak;
  const step = min(0.098, 2.2 / length);
  for (let i = 0; i < length; i++) {
    const elapsed = sec - 2.96 - i * step;
    const power = smooth(elapsed / 0.23) * opacity;
    if (!power) break;
    const cell = streak.cell + i;
    const week = floor(cell / 7),
      day = cell % 7;
    const x = left + 10 * week,
      y = 135 + 10 * day;
    const flash = 1 - smooth((elapsed - 0.1) / 0.42);
    const base = buf[(y + 4) * W + x + 4];
    const color = mix(0xe9a039, 0xffdc76, Number(rows[day][week]) / 4);
    tile(
      x,
      y,
      mix(base, mix(color, 0xfff5ce, flash), power),
      mix(base, pale, power),
      mix(backdrop, 0x6c4611, power),
    );
  }
  footer(opacity, () =>
    words([
      ['BEST STREAK ', silver],
      [length + (length === 1 ? ' DAY' : ' DAYS'), accent],
      ['   ' + stamp(first) + (length > 1 ? ' → ' + stamp(last) : ''), white],
    ]),
  );
}

function highlightPeak(sec, opacity, left, { cell, count, date }) {
  const x = left + 10 * floor(cell / 7),
    y = 135 + 10 * (cell % 7);
  const pulse = (1 + cos((TAU * (sec - 7.53)) / 1.42)) / 2;
  const color = mix(accent, 0xfff3b6, pulse);
  const base = buf[(y + 4) * W + x + 4];
  tile(x, y, mix(base, color, opacity), mix(base, 0xffedb2, opacity), mix(backdrop, 0x8a5218, opacity));
  const dist = round(3 + 3 * pulse),
    power = opacity * (0.55 + 0.45 * pulse);
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const u = x + (a === 1 ? 7 : 0) + a * dist;
      const v = y + (b === 1 ? 7 : 0) + b * dist;
      const corner = mix(buf[v * W + u], pale, power);
      line(u, v, u - 3 * a, v, corner);
      line(u, v, u, v - 3 * b, corner);
    }
  footer(opacity, () =>
    words([
      ['PEAK DAY  ', silver],
      [stamp(date), white],
      [' • ' + count.toLocaleString('en-US'), accent],
      [count === 1 ? ' CONTRIBUTION' : ' CONTRIBUTIONS', silver],
    ]),
  );
}

function paintStats(sec, { rows, stats }) {
  const left = gridLeft(rows);
  const up = (start, duration) => smooth((sec - start) / duration);
  const streak = up(2.68, 0.49) * (1 - up(6.32, 0.55));
  const peak = up(6.91, 0.42) * (1 - up(9.95, 0.62));
  const recent = stats.peak ? 1 - up(2.14, 0.49) + up(10.62, 0.66) : 1;
  if (stats.peak && (streak || peak)) {
    const darken = 0.285 * max(streak, peak);
    for (let y = 134; y < 204; y++)
      for (let x = left; x < W - left; x++) {
        const k = y * W + x;
        buf[k] = mix(buf[k], backdrop, darken);
      }
    if (streak) highlightStreak(sec, streak, left, rows, stats.streak);
    if (peak) highlightPeak(sec, peak, left, stats.peak);
  }
  footer(recent, () => recentChart(sec, stats));
}

function searchlight(x, y, angle, spread, power, sky) {
  const aim = Math.tan(angle);
  for (let j = 0; j < y; j++) {
    const depth = (y - j) / y;
    const middle = x + (y - j) * aim;
    const width = 1.2 + spread * depth;
    const intensity = power * (1 - 0.87 * depth ** 1.35);
    for (let i = max(0, floor(middle - width)); i <= min(W - 1, middle + width); i++) {
      const k = j * W + i;
      if (buf[k] !== sky[k]) continue;
      const f = abs(i - middle) / width;
      const v = clamp(1 - f * f) ** 0.58;
      buf[k] = mix(buf[k], 0xcde2ed, v * intensity);
    }
  }
}
// A projector on the rightmost Flame Tower.
// Mirror one wing to build the full silhouette on the projector.
function batStencil() {
  // The cape-like lower edge and ears are only a few pixels wide at profile size.
  // Sample them at four times the scene resolution for a clean contour.
  const wing = [
    [0, -5.9],
    [1.25, -6.1],
    [2.5, -10.85],
    [2.6, -5.3],
    [3.4, -4.55],
    [4.65, -4.15],
    [5.9, -4.2],
    [6.85, -4.95],
    [7, -6.65],
    [6.45, -8.35],
    [5.15, -10.15],
    [7.45, -9.5],
    [10, -8.3],
    [12.3, -6.7],
    [14.5, -4.6],
    [16, -2],
    [16.55, 0.4],
    [15, 2.6],
    [13.5, 4.1],
    [11.7, 7.1],
    [11.35, 5.45],
    [10.9, 4.35],
    [10.2, 3.75],
    [9.2, 3.7],
    [8.45, 4.3],
    [7.6, 5.75],
    [7.1, 7.65],
    [6.5, 6.2],
    [5.85, 5.7],
    [4.9, 5.6],
    [3.75, 6.1],
    [2.75, 7],
    [1.45, 9],
    [0, 12.2],
  ];
  const points = [
    ...wing,
    ...wing
      .slice(1, -1)
      .reverse()
      .map(([x, y]) => [-x, y]),
  ];
  const size = 160,
    mask = new Uint8Array(size * size);
  for (let j = 0; j < size; j++) {
    const y = (j + 0.5) / 4 - 20;
    const crossings = [];
    points.forEach(([x1, y1], i) => {
      const [x2, y2] = points[(i + 1) % points.length];
      if (y1 > y !== y2 > y) crossings.push(x1 + ((x2 - x1) * (y - y1)) / (y2 - y1));
    });
    crossings.sort((a, b) => a - b);
    for (let i = 0; i < crossings.length; i += 2) {
      const start = round(4 * (20 + crossings[i]));
      const end = round(4 * (20 + crossings[i + 1]));
      mask.fill(1, j * size + start, j * size + end);
    }
  }
  return function coverage(x, y) {
    const left = round(4 * (x + 19.5)),
      top = round(4 * (y + 19.5));
    let covered = 0;
    for (let j = top; j < top + 4; j++) {
      for (let i = left; i < left + 4; i++) covered += mask[j * size + i] || 0;
    }
    return covered / 16;
  };
}
const stencil = batStencil();
const lampX = 173,
  lampY = 52;

function signal(t, sky) {
  const a = t * TAU;
  // The light softens behind a passing cloud, then comes up just
  // before the gold wings open in the calendar.
  const strength = 1 - 0.67 * smooth((t - 0.12) / 0.11) * (1 - smooth((t - 0.61) / 0.08));
  const cx = 214 + 2.1 * sin(a),
    cy = 21.8 + 0.78 * sin(a * 2 + 0.15);
  const dx = cx - lampX,
    dy = cy - lampY,
    reach = Math.hypot(dx, dy);
  const radius = 18.7;
  const lens = 0xf4fcff;
  for (let y = 0; y < 67; y++) {
    for (let x = 135; x <= 252; x++) {
      const k = y * W + x;
      if (buf[k] !== sky[k]) continue;
      const u = x - lampX,
        v = y - lampY;
      const z = (u * dx + v * dy) / (reach * reach);
      const lateral = (u * dy - v * dx) / reach;
      const ex = x - cx,
        ey = y - cy;
      const d = Math.hypot(ex, ey * 1.16);
      let color = buf[k];
      const mist =
        d <= radius + 1 || (z >= 0 && z < 1 && abs(lateral) < 28)
          ? clouds(x + 6 * sin(a), y * 1.5 + 24)
          : 0;
      const halo = clamp(1 - (d - radius) / 19);
      const spill = clamp(1 - Math.hypot(x - 157, y - 29) / 28);
      color = mix(
        color,
        0x92c3ef,
        halo * halo * 0.48 * strength + spill * spill * (0.53 + 0.35 * strength),
      );
      if (z >= 0 && z < 1) {
        // The beam widens toward the disk. Fine shafts of
        // scattered light remain visible between the two brighter edges.
        const w = 1.8 + z * (radius * 0.99 - 1.8);
        const f = abs(lateral / w);
        const edge = clamp(1 - abs(f - 0.94) * 14);
        const ray = clamp(1 - abs(f - 0.55) * 13);
        const core = clamp(1 - f ** 4);
        const glow = clamp(1 - f / 1.48) ** 2;
        const light = (0.31 * core + 0.46 * edge + 0.18 * ray + 0.22 * glow) * (0.7 + 0.55 * mist);
        color = mix(color, 0xc1ddfd, clamp(light * strength));
      }
      if (d <= radius + 0.45) {
        const cover = stencil(ex, ey);
        const dark = mix(0x05111f, 0x26405b, clamp(mist * 0.6 + ey * 0.012));
        const light = mix(lens, 0x9fc2df, 0.27 * mist);
        color = mix(
          color,
          mix(light, dark, cover),
          (0.99 - 0.045 * cover) * strength * smooth((radius + 0.45 - d) / 0.95),
        );
      }
      const bloom = clamp(1 - Math.hypot(u, v) / 9);
      buf[k] = mix(color, lens, bloom * bloom * strength * 0.98);
    }
  }
  // Short projecting ledges follow the sloping tower roof.
  poly(
    [
      [152, 40],
      [165, 40],
      [161, 43],
      [157, 44],
      [152, 45],
    ],
    0x040910,
  );
  rect(153, 39, 9, 1, 0x0b1521);
  rect(161, 40, 4, 1, 0x7196ae);
  const x = lampX,
    y = lampY;
  poly(
    [
      [x - 7, y + 4],
      [x + 2, y + 4],
      [x - 1, y + 8],
      [x - 4, y + 8],
    ],
    ink,
  );
  rect(x - 5, y + 3, 5, 1, 0x4e6579);
  rect(x - 5, y + 1, 4, 3, ink);
  line(x - 5, y + 1, x - 2, y - 1, 0x253c4d);
  line(x - 2, y - 1, x, y + 2, 0x92b2c2);
  line(x - 2, y - 2, x + 1, y + 2, mix(0x789cb2, lens, strength));
  watcher(t);
}

function watcher(t) {
  // Facing the beam. Wind moves the hem while the shoulders and boots stay fixed.
  const black = 0x01050a,
    rim = 0x587689;
  const t0 = TAU * t;
  const sway = round(1.5 * sin(3 * t0) + 0.7 * sin(7 * t0));
  const lift = round(sin(4 * t0 + 0.6) + 0.5 * sin(9 * t0));
  poly(
    [
      [156, 24],
      [154, 25],
      [151, 29],
      [148 + sway, 31 + lift],
      [145 + sway, 33 + lift],
      [146 + sway, 34 + lift],
      [146 + sway, 36 + lift],
      [149 + sway, 35 + lift],
      [151, 37],
      [154, 36],
      [157, 37],
      [159, 26],
    ],
    black,
  );
  path(
    [
      [155, 26],
      [152, 31],
      [148 + sway, 33 + lift],
    ],
    0x0e1b2a,
  );
  path(
    [
      [154, 25],
      [152, 27],
      [149, 30 + lift],
      [145 + sway, 33 + lift],
    ],
    0x1a3248,
  );
  // Cowl, shoulder, gauntlet and the forward leg in profile.
  rect(156, 20, 4, 4, black);
  rect(156, 18, 1, 3, black);
  px(155, 20, 0x345068);
  rect(159, 18, 1, 3, black);
  rect(157, 23, 2, 2, black);
  px(160, 22, black);
  poly(
    [
      [156, 24],
      [159, 24],
      [161, 26],
      [160, 30],
      [160, 32],
      [159, 32],
      [160, 38],
      [161, 38],
      [161, 39],
      [158, 39],
      [157, 33],
      [155, 39],
      [153, 39],
      [155, 31],
      [154, 27],
    ],
    black,
  );
  px(159, 21, 0x91b5c7);
  path(
    [
      [160, 24],
      [162, 26],
      [161, 29],
    ],
    rim,
  );
  line(161, 33, 161, 36, 0x456279);
}

function motion(t, sky) {
  const rand = random(2052);
  signal(t, sky);
  searchlight(423, 78, -0.43 - 0.49 * sin(TAU * t + 1.35), 17, 0.42, sky);
  searchlight(463, 72, 0.29 + 0.31 * sin(TAU * t * 2 + 1.7), 12, 0.26, sky);
  // The lamps have different electrical phases.
  for (const [x, y, offset] of [
    [45, 16, 0],
    [111, 14, 0.11],
    [141, 28, 0.19],
    [367, 24, 0.52],
    [535, 13, 0.23],
  ]) {
    const f = pow((cos(TAU * (t * 5 + offset)) + 1) / 2, 5);
    px(x, y, mix(0x702e25, 0xff8366, f));
    if (f > 0.82) {
      px(x + 1, y, 0x8c3f2d);
      px(x - 1, y, 0x8c3f2d);
    }
  }
  for (let i = 0; i < 24; i++) {
    const a = ((i + 3 * t) * TAU) / 24;
    const x = round(wheelX + rad * cos(a)),
      y = round(wheelY + rad * sin(a));
    rect(x - 1, y - 1, 3, 3, 0x131e29);
    rect(x - 1, y, 3, 1, 0xde9944);
    px(x, y, lemon);
  }
  for (let i = 0; i < 122; i++) {
    const x = round(rand(12, W - 12)),
      y = round(rand(81, 104));
    const k = x + y * W;
    const f = cos(((i % 4) + 1) * TAU * t + rand() * TAU);
    if (f > 0.52 && buf[k] < 0x24364c)
      px(x, y, mix(buf[k], i % 2 === 0 ? 0xffcf72 : 0xa5c2d3, (f - 0.52) * 1.9));
  }
  // Wind-driven capillary waves in the reflections.
  for (let i = 0; i < 171; i++) {
    const y = round(rand(112, 130)),
      x = i < 110 ? rand(0, W) : moonX + rand(-1, 1) * (y - 101);
    const phase = TAU * (rand() + t * (2 + (i % 5)));
    const len = round((1 + cos(phase)) * (i < 110 ? 1.3 : 2.8));
    if (len > 0)
      rect(
        x + sin(phase) * 2,
        y,
        len,
        1,
        i < 110
          ? i % 3 === 0
            ? 0xb47d3c
            : 0x324c65
          : y < 119
            ? 0xbac9ca
            : y < 124
              ? 0x7f9eae
              : 0x47657d,
      );
  }
  // Three planes of soft rain. Every drop wraps after a whole number of trips.
  for (let i = 0; i < 198; i++) {
    const layer = i % 3;
    const period = 142;
    const p = (rand() + t * (5 + layer * 4)) % 1;
    const y = round(period * p - 8);
    const x = round((W + rand() * W - p * period * 0.38) % W);
    const len = [2, 3, 6][layer];
    const alpha = [0.115, 0.165, 0.21][layer];
    for (let k = 0; k < len; k++) {
      const a = x - round(k * 0.38),
        b = y + k;
      if (a < 0 || a >= W || b < 0 || b > 130) continue;
      const q = a + b * W;
      const v = alpha * (0.42 + (0.58 * k) / len) * clamp(1 - (b - 109) / 21);
      buf[q] = mix(buf[q], 0x8bacc5, v);
    }
  }
}
export function makeScene(data) {
  buf = new Uint32Array(W * H);
  sky();
  const skyBuffer = buf.slice();
  const { light, illuminate } = cityLights(data.stats.recent);
  coast(light);
  water(light);
  for (let y = 122; y < 144; y++) {
    for (let x = 0; x < W; x++) {
      const k = y * W + x;
      buf[k] = mix(buf[k], 0x060d17, smooth((y - 122) / 12));
    }
  }
  captions(data.total);
  const base = buf.slice();
  return function frame(i) {
    const t = ((i + FRAMES) % FRAMES) / FRAMES;
    const sec = (t * FRAMES) / FPS;
    buf.set(base);
    illuminate(sec);
    motion(t, skyBuffer);
    // Hold the grid clear for the two record highlights, preserving the speed of both strokes.
    const gridTime = sec < 3.26 ? sec : sec < 9.53 ? 3.26 + ((sec - 3.26) * 1.27) / 6.27 : sec - 5;
    grid(gridTime / 10, data.rows);
    paintStats(sec, data);
    return buf;
  };
}
