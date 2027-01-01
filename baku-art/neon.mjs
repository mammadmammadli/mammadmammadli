const { abs, cos, sin, floor, max, min, round } = Math;
const TAU = Math.PI * 2;

function neon(c, tint, gain) {
  const add = (shift) => {
    const v = (c >> shift) & 255;
    return v + round((255 - v) * min(1, (gain * ((tint >> shift) & 255)) / 255));
  };
  return (add(16) << 16) | (add(8) << 8) | add(0);
}

// Run the two separable Gaussian passes once when assembling the skyline.
function blur(input, width, height, radius) {
  const reach = Math.ceil(2.6 * radius);
  const weights = [];
  let total = 0;
  for (let i = -reach; i <= reach; i++) {
    const g = Math.exp(-0.5 * (i / radius) ** 2);
    weights.push(g);
    total += g;
  }
  const horizontal = new Float32Array(input.length);
  const out = new Float32Array(input.length);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const k = y * width + x;
      let sum = 0;
      for (let i = max(-reach, -x); i <= min(reach, width - 1 - x); i++)
        sum += input[k + i] * weights[i + reach];
      horizontal[k] = sum / total;
    }
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const k = y * width + x;
      let sum = 0;
      for (let i = max(-reach, -y); i <= min(reach, height - 1 - y); i++)
        sum += horizontal[k + i * width] * weights[i + reach];
      out[k] = sum / total;
    }
  return out;
}

function signPixels(sign, { W, mix }) {
  const { mask, glow } = sign;
  const h = mask.length,
    w = mask[0].length;
  const top = sign.y - h - 5,
    left = sign.x - floor(w / 2);
  const pad = 16,
    sw = w + 2 * pad,
    sh = h + 2 * pad;
  const primary = new Float32Array(sw * sh),
    secondary = primary.slice(),
    edge = primary.slice();
  for (let v = 0; v < h; v++)
    for (let u = 0; u < w; u++) {
      const ch = mask[v][u];
      if (ch === '.') continue;
      const k = parseInt(ch, 32),
        coverage = (k & 15) / 15;
      const l = (v + pad) * sw + u + pad;
      if (k > 15) secondary[l] = coverage;
      else primary[l] = coverage;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const o = l + dy * sw + dx;
          edge[o] = max(edge[o], coverage * (dx * dy ? 0.64 : 1));
        }
    }
  function haloAt(channel) {
    const near = blur(channel, sw, sh, 1.38),
      far = blur(channel, sw, sh, 5.3);
    return (j) => (near[j] * 0.54 + far[j] * 0.63) * glow;
  }
  const first = haloAt(primary),
    second = sign.hue2 ? haloAt(secondary) : () => 0;
  const points = [];
  for (let v = 0; v < sh; v++)
    for (let u = 0; u < sw; u++) {
      const j = v * sw + u;
      const coverage = primary[j] + secondary[j];
      const x = left + u - pad,
        y = top + v - pad;
      const halo = first(j),
        halo2 = second(j);
      if (y < 0 || y > sign.y + 4 || x < 0 || x >= W || (!coverage && halo + halo2 < 0.011)) continue;
      const tube = secondary[j] > 0 ? sign.tube2 : sign.tube;
      // The light rises from the rail, leading slightly on the left.
      const offset = 0.38 * (1 - (v - pad) / h) + (0.095 * (u - pad)) / w;
      points.push({
        idx: x + y * W,
        coverage,
        edge: edge[j],
        halo,
        halo2,
        offset,
        tube,
        bright: mix(tube, 0xf9feff, 0.45),
        shade: mix(0x10202f, tube, 0.085),
      });
    }
  return points;
}

function reflections(sign, { random, mix, shore }) {
  const rand = random(7526 + sign.x);
  return Array.from({ length: 47 }, (_, i) => {
    const depth = rand() ** 1.35;
    const y = shore + 1 + floor(18 * depth);
    const side = rand(-1, 1);
    const x = sign.x + round(side * (6 + 8 * depth) + rand(-2, 2));
    const tint = sign.hue2 ? (i % 3 === 1 ? sign.hue2 : sign.hue) : mix(sign.hue, sign.tube, 0.47);
    return {
      y,
      x,
      tint,
      depth,
      phase: rand(0, TAU),
      len: rand(1, 6),
      cycles: 2 + floor(rand(0, 6)),
      light: rand(0.23, 0.88) * (1 - 0.6 * abs(side)),
    };
  });
}

export function signLighting(sign, drawing) {
  const points = signPixels(sign, drawing);
  const waves = reflections(sign, drawing);
  const { W, mix, smooth, rect } = drawing;
  const { x, y, half, ledge, glass, hue, hue2 } = sign;
  return function illuminate(buf, sec, t) {
    const age = sec - sign.on;
    const fade = 1 - smooth((sec - 13.77 - 0.04 * sign.on) / 0.87);
    const pulse = Math.exp(-(((age - 0.56) / 0.24) ** 2));
    const light = smooth(age / 0.47) * fade;
    const breath = sign.current ? 0.955 + 0.045 * cos(TAU * 5 * t) : 1;
    const strength = light * (1 + 0.32 * pulse) * breath;
    for (const p of points) {
      const { idx, coverage, halo, halo2, edge } = p;
      let c = buf[idx];
      if (edge) c = mix(c, 0x030911, edge * (hue2 ? 0.84 - 0.14 * light : 0.81 - 0.28 * light));
      if (strength > 0) {
        c = neon(c, hue, strength * halo);
        if (halo2) c = neon(c, hue2, strength * halo2);
        // Keep the narrow seams between the red and green vanes visible.
        if (hue2 && !coverage && edge > 0.48) c = mix(c, 0x081721, light * 0.33);
      }
      if (coverage) {
        const lit = smooth((age - p.offset + 0.06) / 0.21) * fade;
        if (hue2) c = mix(c, 0x071529, 0.17 * light);
        const tube = mix(p.tube, p.bright, pulse * 0.96);
        c = mix(c, mix(p.shade, tube, lit * breath), coverage);
      }
      buf[idx] = c;
    }
    const dip = age + 0.13;
    if (dip <= 0 || !fade) return;
    for (let u = -half; u <= half; u++) {
      const c = u > 0 && hue2 ? hue2 : hue;
      const amount = smooth((dip - abs(u) * 0.015) / 0.15) * fade;
      let p = x + u + W * (ledge - 1);
      if (u % 6 !== 0) buf[p] = neon(buf[p], c, amount * (0.66 + 0.3 * pulse));
      if (abs(u) < half - 1) {
        p = x + u + W * (y + 1);
        buf[p] = neon(buf[p], c, amount * (0.4 + 0.38 * pulse));
      }
    }
    for (const pane of glass) {
      // Do not paint through landmarks in front of the tower.
      if (buf[pane.y * W + pane.x] !== pane.col) continue;
      const u = age - (pane.y - ledge) * 0.019;
      const gain =
        pane.amt * fade * (0.78 * smooth(u / 0.43) + 0.64 * Math.exp(-(((u - 0.48) / 0.28) ** 2)));
      if (gain > 0) rect(pane.x, pane.y, pane.width, 1, neon(pane.col, pane.cool ? hue2 : hue, gain));
    }
    // Broken reflections move an integer number of cycles per loop.
    if (strength > 0)
      for (const f of waves) {
        const q = f.phase + TAU * f.cycles * t;
        const sparkle = (1 + cos(q)) * 0.5;
        const gain = f.light * strength * (0.45 + 0.75 * sparkle) * (1 - f.depth ** 1.3);
        const x0 = round(f.x + sin(q) * 1.7 - f.len * 0.45),
          n = round(f.len * (0.46 + 0.66 * sparkle));
        for (let j = 0; j < n; j++) {
          const idx = x0 + j + f.y * W;
          buf[idx] = neon(buf[idx], f.tint, gain);
        }
      }
  };
}
