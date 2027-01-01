import {
  W,
  H,
  extra,
  shore,
  waterEnd,
  moonX,
  TAU,
  clamp,
  smooth,
  random,
  mix,
  ramp,
  noise,
} from './pixels.mjs';
const { sin, cos, floor, abs, min, max, round, pow, PI } = Math;
const sun = { x: 293, y: 59, r: 29 };
export function firstLight(buf, upper) {
  const rand = random(853);
  const stops = [
    [-24, 0x312955],
    [-12, 0x5a457d],
    [1, 0x996494],
    [15, 0xdf7f91],
    [29, 0xff9a81],
    [48, 0xffb773],
    [63, 0xffd891],
    [87, 0xffefbc],
    [111, 0xffae7a],
  ];
  const skyRow = (x, y, c) => {
    if (x < 0 || x >= W || y < -extra || y >= 112) return;
    if (y < 0) upper[(y + extra) * W + x] = c;
    else buf[y * W + x] = c;
  };
  for (let y = -extra; y <= shore; y++) {
    const color = ramp(stops, y);
    for (let x = 0; x < W; x++) {
      let dx = x - sun.x,
        dy = y - sun.y;
      const d = Math.hypot(dx, dy);
      const h = clamp(1 - Math.hypot(dx * 0.32, dy * 0.8) / 100);
      const haze = noise(x / 14, y / 8) * 0.03;
      let c = mix(color, 0xffc477, 0.27 * h * h + haze);
      c = mix(c, 0x262854, 0.39 * pow(abs(dx) / 300, 1.55));
      const a = y + sin(0.024 * x) * 2.7 + 1.6 * sin(x * 0.051 + y * 0.1);
      const n =
        0.37 * noise(x / 85 + 132, a / 11) +
        0.25 * noise(x / 35, a / 7 + 5) +
        0.16 * noise(x / 14, a / 3 + 61) +
        0.12 * noise(x / 8, a / 2) +
        0.1 * noise(x / 3, a);
      const cloud = clamp((n - 0.51) * 8.8) * (1 - smooth((y - 25) / 31)) * (0.42 + 0.48 * (1 - h));
      c = mix(c, mix(0x392953, 0xb95878, clamp((y + 12) / 60)), cloud);
      const rim =
        smooth((n - 0.46) / 0.07) *
        (1 - smooth((n - 0.523) / 0.045)) *
        (1 - smooth((y - 30) / 32)) *
        0.23;
      c = mix(c, 0xffc785, rim);
      c = mix(c, 0xffed99, 0.63 * pow(1 - clamp((d - sun.r) / 89), 2.6));
      if (d < sun.r + 0.5) {
        c = mix(0xfffee3, 0xffdf8b, clamp((dy + 6) / 39) * 0.88);
        if (d > sun.r - 0.9) c = 0xfff8c1;
      }
      if (d > sun.r && rand() < 0.18) c = mix(c, 0xffebc6, 0.047);
      skyRow(x, y, c);
    }
  }
  function tint(x, y, c, a) {
    if (x < 0 || x >= W || y < -extra || y >= 112) return;
    const source = y < 0 ? upper[(y + extra) * W + x] : buf[y * W + x];
    skyRow(x, y, mix(source, c, clamp(a)));
  }
  for (let i = 0; i < 170; i++) {
    let y = floor(rand(-extra, 56)),
      x = floor(rand(-32, W));
    const w = floor(rand(2, 47)),
      gradient = rand(0.11, 0.39);
    const tintC = i % 4 === 0 ? 0xffce95 : y > 18 ? 0xf57b71 : 0x674277;
    if (abs(x - sun.x) < 82 && y < 46) continue;
    for (let j = 0; j < w; j++) tint(x + j, y, tintC, gradient * pow(sin((PI * j) / w), 0.38));
  }
  for (const [x, y, w] of [
    [180, 49, 94],
    [235, 52, 62],
    [249, 53, 39],
    [305, 44, 83],
    [290, 60, 86],
    [127, 19, 71],
    [391, 9, 41],
    [26, 34, 43],
  ]) {
    for (let j = 0; j < w; j++) {
      const k = pow(sin((PI * j) / w), 0.41);
      tint(x + j, y, 0xff9262, 0.69 * k);
      if (j > 10) tint(x + j, y - 1, 0xffba77, 0.36 * k);
    }
  }
  for (let i = 0; i < 176; i++) {
    const x = floor(rand(0, W)),
      y = floor(rand(-extra, 13));
    tint(x, y, 0xffedcb, rand(0.19, 0.9) * (1 - clamp((y + 21) / 39)));
  }
  for (let [x, y] of [
    [192, -3],
    [78, -14],
    [329, -9],
    [464, -16],
    [529, 0],
  ]) {
    for (let i = -1; i < 2; i++) {
      tint(x + i, y, 0xffdebc, 0.58);
      tint(x, y + i, 0xffd7a9, 0.72);
    }
    tint(x, y, 0xfffee5, 1);
  }
}

// Paint the static harbor once. Keep the original skyline for depth tests.
export function makeHarbor(base, skyBuffer, upper, weekend) {
  const rand = random(3900);
  const out = new Uint32Array(W * H);
  const skyLayer = upper;

  const town = new Uint32Array(W * 112);
  function grade(c, x) {
    const r = c >> 16,
      g = (c >> 8) & 255,
      b = c & 255;
    if (!weekend) return mix(c, 0x10182a, 0.065);
    const value = 0.38 * r + 0.42 * g + 0.2 * b;
    const sunlight = clamp(1 - abs(x - sun.x) / 146);
    const haze = clamp((value - 13) / 68);
    let t = ramp(
      [
        [0, 0x090e24],
        [13, 0x1c1d3c],
        [24, 0x28284c],
        [35, 0x413156],
        [56, 0x764466],
        [74, 0xa55872],
        [112, 0xef976b],
        [186, 0xffcf83],
        [254, 0xffecb6],
      ],
      value,
    );
    t = mix(t, 0xffb164, clamp(sunlight * sunlight * 0.52 * haze));
    if (value > 100 || r > 137) t = mix(t, c, 0.38);
    if (r > 155 && r > 1.2 * g) t = mix(t, 0xffb669, 0.24);
    return t;
  }
  if (!weekend) {
    for (let i = 0; i < 130; i++) {
      const x = round(rand(0, W - 1)),
        y = round(rand(0, extra - 1)),
        p = y * W + x;
      skyLayer[p] = mix(skyLayer[p], 0xbedcff, rand(0.08, 0.6));
    }
  }
  for (let k = 0; k < town.length; k++) {
    const c = base[k],
      x = k % W;
    town[k] = c === skyBuffer[k] ? c : grade(c, x);
  }

  const sea = new Uint32Array(W * (waterEnd - 112));
  const stops = weekend
    ? [
        [0, 0xbb6070],
        [4, 0x724469],
        [11, 0x403059],
        [19, 0x22213f],
        [32, 0x0d152c],
        [46, 0x070e18],
      ]
    : [
        [0, 0x2b4b62],
        [5, 0x152c46],
        [15, 0x102036],
        [30, 0x091320],
        [44, 0x070e18],
      ];
  for (let y = 0; y < waterEnd - 112; y++) {
    const water = ramp(stops, y);
    for (let x = 0; x < W; x++) {
      const flick = noise(x / (3 + y * 0.44), y * 1.65);
      const ripple = sin(x * 0.09 + y * 35) + sin(x * 0.22 + y * 0.98);
      let skyX = x + round((flick - 0.5) * (6 + 1.1 * y) + sin(x * 0.06 + y * 0.47) * 0.1 * y);
      const d = abs(skyX - (weekend ? sun.x : moonX));
      let idx = (110 - floor((y + 1) * (2.2 + rand(-0.5, 0.6)))) * W + clamp(skyX, 0, W - 1);
      const ref = town[max(0, idx)];
      const v = 1 - smooth((y - 3) / 39);
      let c = mix(water, ref, v * (0.24 + 0.26 * flick));
      c = mix(c, 0x060e1c, (0.29 + 0.17 * (1 - flick)) * (1 - 0.75 * v));
      const m = clamp(1 - d / (42 + y * 0.67));
      const center = pow(m, 1.55) * v;
      const fl = clamp((flick - 0.13) * 1.44 + 0.09 * ripple);
      c = mix(c, weekend ? 0xff9055 : 0x7eccea, 0.88 * center * fl);
      c = mix(c, weekend ? 0xffdd87 : 0xe2f4ff, 0.87 * center ** 1.52 * fl);
      c = mix(c, 0x060d17, smooth((y - 21) / 24));
      sea[y * W + x] = c;
    }
  }
  const spangles = [];
  function spray(x, y, n, ink2, alpha) {
    const p = floor(x) + floor(y) * W;
    for (let i = 0; i < n && floor(x) + i < W; i++)
      if (sea[p + i]) sea[p + i] = mix(sea[p + i], ink2, alpha);
  }
  for (let i = 0; i < 1250; i++) {
    const y = rand() ** 1.4 * 41,
      x = floor(rand(0, W - 8)),
      len = floor(rand(1, 6 + y * 0.37));
    const mid = weekend ? 0xff986b : 0x5d9cb5;
    const a = 0.43 * rand(0, 1) * (1 - y / 43);
    spray(x, y, len, i % 3 ? 0x0c1529 : mid, a);
  }
  for (const [x, extent, num, color] of [
    [weekend ? 293 : 290, 23, 220, weekend ? 0xffdd89 : 0xd1edff],
    [89, 10, 41, 0xffb056],
    [130, 15, 43, 0xeda172],
    [155, 9, 34, 0xffb65a],
    [451, 8, 50, 0xffbb61],
    [515, 12, 47, 0xffc86a],
    [46, 4, 25, 0xffcc81],
  ]) {
    for (let i = 0; i < num; i++) {
      const day = extent === 23,
        y = round(rand() ** 1.39 * (day ? 39 : 27));
      const off = rand(-1, 1) * (1 + y * 0.031);
      const cx = round(x + off * extent * 0.85),
        w = round(rand(1, 6.2 + y * 0.15));
      const a = (1 - abs(off) * 0.49) * rand(0.35, 1) * (1 - y / (day ? 45 : 31)) ** 1.24;
      const hue = day && abs(off) < 0.4 ? (weekend ? 0xfffed8 : 0xf7ffff) : color;
      if (i % 2 === 0) spray(cx - w / 2, y, w, hue, a);
      else spangles.push({ x: cx, y, w, a, c: hue, phase: rand(0, TAU), speed: floor(rand(2, 7)) });
    }
  }
  const stars = [];
  for (let j = 0; j < 98; j++) {
    const x = floor(rand(0, W)),
      y = floor(rand(0, weekend ? 25 : 42));
    stars.push({ x, y, phase: rand(0, TAU), k: floor(rand(1, 4)) });
  }
  function paint(x, y, c, alpha = 1) {
    const l = round(x),
      v = round(y);
    if (l < 0 || l >= W || v < 0 || v >= H) return;
    const k = v * W + l;
    out[k] = alpha >= 1 ? c : mix(out[k], c, clamp(alpha));
  }
  const boat = drawFerry(paint);
  const birds = drawBirds(paint);
  base.set(sea, 112 * W);
  return function finish(buf, seconds, t) {
    out.set(skyLayer);
    for (let k = 0; k < town.length; k++) {
      let c = buf[k];
      out[k + extra * W] = c === base[k] ? town[k] : c;
    }
    for (const { x, y, phase, k } of stars)
      paint(
        x,
        y,
        weekend ? 0xffdbb2 : 0xd9f7ff,
        (0.58 + 0.42 * sin(phase + TAU * t * k)) ** 3 * (weekend ? 0.46 : 0.76),
      );
    if (weekend) {
      // A thin warm rim on the east-facing edges of the Flame Towers.
      for (let y = 11; y < 91; y++) {
        const row = (y + extra) * W;
        for (let x = 80; x < 179; x++) {
          const k = x + y * W;
          if (base[k] === skyBuffer[k]) continue;
          const tone = town[k];
          if (tone >> 16 > 115 && (base[k] & 255) > 75 && (base[k] & 255) > base[k] >> 16) {
            out[row + x] = mix(out[row + x], 0xffbf73, 0.64);
          }
          if (base[k + 1] === skyBuffer[k + 1]) out[row + x] = mix(out[row + x], 0xffdc98, 0.77);
        }
      }
    }
    out.set(buf.subarray(112 * W), (extra + 112) * W);
    for (let f of spangles) {
      const a = f.phase + TAU * f.speed * t;
      const light = (sin(a) + 1) * 0.5;
      const w = f.w * (0.26 + 0.74 * light);
      const x0 = round(f.x + sin(a) * 2.18 - w / 2);
      for (let j = 0; j < w; j++)
        paint(x0 + j, extra + 112 + f.y, f.c, (0.17 + 0.92 * light) * f.a);
    }
    if (weekend) {
      birds(seconds);
      boat(seconds);
    }
    return out;
  };
}
function drawFerry(plot) {
  const hull = 0x121324,
    light = 0xffe897;
  return function sail(seconds) {
    const passage = (seconds / 30 + 0.35) % 1;
    const x = round(passage * (W + 162) - 55);
    if (x > W + 91 || x < -36) return;
    const rad = seconds * TAU;
    const y = extra + 135 + round(sin(rad * 0.5) * 0.47 + sin((rad * 8) / 30) * 0.37);
    const r = random(572);
    const pxl = (u, v, c, a) => plot(x + u, y + v, c, a);
    const strip = (u, v, n, c, a) => {
      for (let j = 0; j < n; j++) pxl(u + j, v, c, a);
    };
    for (let j = 0; j < 65; j++) {
      const a = r(0, TAU) + (rad * (j % 2 ? 12 : 17)) / 30;
      const u = -round(r(19, 88) + 3 * sin(a)),
        v = round(r(-1, 3) + (-u - 19) * r(0, 0.049));
      strip(
        u,
        v,
        round(r(1, 8)),
        j % 4 === 0 ? 0xffdf96 : 0xffb27c,
        0.74 * clamp((u + 88) / 64) * (0.6 + 0.4 * sin(a)),
      );
    }
    for (let j = 0; j < 72; j++) {
      const a = TAU * r() + (rad * (j % 3 ? 10 : 24)) / 30;
      const u = round(r(-24, 21) + sin(a) * 2),
        v = round(r(1, 10));
      strip(
        u,
        v,
        round(r(1, 8)),
        j % 4 || v < 3 ? hull : 0xffb678,
        (0.6 + 0.4 * cos(a)) * (1 - v / 12),
      );
    }
    // Low hull and pointed bow.
    for (let j = 0; j < 5; j++) strip(-26 + floor(j * 0.83), -5 + j, 53 - floor(j * 2.5), hull);
    strip(-24, -2, 46, 0x9b4445);
    strip(-27, -6, 50, 0x161529);
    strip(19, -7, 9, hull);
    strip(17, -6, 11, 0xffcc89);
    strip(-20, -7, 37, 0x27223a);
    strip(-19, -8, 36, 0xf5975f);
    strip(-18, -9, 34, 0xfcc479);
    strip(-20, -10, 38, 0x1f1b32);
    for (let u = -18; u < 17; u += 3) {
      pxl(u, -9, hull);
      pxl(u, -8, hull);
      if (u > 0 || u < -5) pxl(u + 1, -9, light);
    }
    strip(-14, -11, 27, 0x251c33);
    strip(-11, -12, 24, 0x111629);
    strip(-12, -13, 24, 0xffc577);
    strip(-14, -14, 28, 0x18172c);
    for (let u = -11; u < 13; u += 4) pxl(u, -13, 0x1d1e32);
    for (let u = -7; u < 4; u += 8) {
      strip(u, -15, 4, 0x272339);
      strip(u, -16, 4, 0xc86142);
      strip(u, -17, 4, 0xe07e50);
      strip(u, -18, 4, 0x191728);
    }
    for (let v = -20; v < -13; v++) pxl(9, v, hull);
    strip(7, -18, 5, 0x212038);
    pxl(9, -21, light);
    for (let v = -12; v < -6; v++) pxl(-24, v, 0x312039);
    strip(-26, -12, 2, 0xf26e48);
    pxl(-28, -7, light);
    for (let u = -15; u < 17; u += 4) pxl(u, -4, 0xffd18a);
    pxl(17, -11, 0xfff2a9);
    pxl(28, -7, light);
    strip(11, 0, 13, 0xffc284, 0.88);
    strip(20, -1, 6, 0xffddb6);
    strip(-25, 0, 14, 0xd38369, 0.8);
    strip(23, 1, 6, 0xffb478, 0.6);
    for (let j = 0; j < 13; j++) {
      const age = (j / 13 + (seconds * 8) / 30) % 1;
      const u = round(-5 - age * 26),
        v = round(-19 - 6 * age + sin(age * 9) * age);
      strip(u, v, 2 + round(age * 4), 0x76516a, 0.31 * (1 - age));
    }
  };
}
function drawBirds(plot) {
  return function glide(seconds) {
    const phase = seconds / 30;
    for (const [offset, y, w, k] of [
      [1, 6, 4, 0],
      [16, 14, 3, 1],
      [39, 22, 3, 2],
      [30, -2, 4, 3],
      [51, 7, 2, 4],
      [69, 18, 2, 5],
    ]) {
      const x = round(((0.421 + phase * 2) % 1) * (W + 168)) - 91 + offset;
      const v = extra + y + round(sin(TAU * (phase * 4 + k * 0.03)) * 4);
      const flip = sin(TAU * (phase * 33 + k * 0.29));
      const dy = round(((-1.3 + 0.76 * flip) * w) / 3);
      plot(x, v, 0x322338);
      for (let j = 1; j <= w; j++) {
        const d = round(sin((j / w) * 2.1) * dy);
        plot(x - j, v + d, 0x322338, 0.9);
        plot(x + j, v + d, 0x322338, 0.9);
      }
    }
  };
}
