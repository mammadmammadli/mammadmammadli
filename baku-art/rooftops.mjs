import { signs } from './signs.mjs';
import { signLighting } from './neon.mjs';

// Shadow and glass colors for each building in the same order as the signs.
const facades = [
  { shadow: 0x061120, glass: 0x102035, style: 'terraces' },
  { shadow: 0x0e1c2c, glass: 0x23354a, style: 'grid' },
  { shadow: 0x0a1624, glass: 0x1b3045, style: 'pilasters' },
  { shadow: 0x091729, glass: 0x172839, style: 'columns' },
  { shadow: 0x08111f, glass: 0x152537, style: 'crown' },
];

// Different façades catch the neon at different angles. Foreground landmarks
// are drawn later, so the city retains its original occlusion order.
export function placeRoofs(drawing) {
  const { random, rect, px, mix, line } = drawing;
  const lights = signs.map((s, i) => {
    const panes = [];
    const { x, y, half: r } = s;
    const rand = random(651 + i);
    const { shadow, glass, style } = facades[i];
    const side = i % 2 === 0 ? -1 : 1;
    const front = (u) => x + u * side;
    const crown = style === 'crown';
    const pilasters = style === 'pilasters';
    const ledgeY = y + (pilasters ? 4 : crown ? 5 : 3);
    const horizontal = style === 'terraces' || style === 'columns';
    const inner = r - (crown ? 3 : 2);
    const span = crown ? 2 : 1;
    // Machinery below the steel sign frame and a setback at the penthouse.
    rect(x - inner, y, 2 * inner + 1, 108 - y, shadow);
    rect(front(-inner), y + 1, 1, ledgeY - y, 0x42617a);
    rect(x - r, ledgeY, 2 * r + 1, 108 - ledgeY, shadow);
    const begin = Math.min(front(-r), front(r - 6));
    rect(begin, ledgeY + 1, 2 * r - 5, 107 - ledgeY, glass);
    rect(front(-r), ledgeY + 1, 1, 106 - ledgeY, 0x3d5163);
    rect(front(r - 5), ledgeY + 1, 1, 106 - ledgeY, 0x344357);
    rect(front(r), ledgeY + 1, 1, 106 - ledgeY, 0x1b2f44);
    if (horizontal) {
      for (let v = ledgeY + 2; v < 107; v += 4) {
        rect(begin + 1, v, 2 * r - 7, 2, shadow);
        rect(front(r - 4), v, 4, 1, 0x172538);
      }
    } else {
      for (let u = -r + 2; u < r - 5; u += 3) {
        rect(front(u), ledgeY + 1, span, 106 - ledgeY, shadow);
      }
      for (let v = ledgeY + 4; v < 107; v += style === 'grid' ? 5 : 11)
        rect(begin, v, 2 * r - 6, 1, 0x0a1724);
    }
    for (let v = ledgeY + 2; v < 106; v += 4)
      for (let u = -r + 2; u < r; u += 3) {
        const bright = rand();
        const tint = rand() > 0.48 ? 0xd59850 : 0x7398b1;
        const col =
          bright < 0.26 ? mix(shadow, tint, rand(0.36, 0.96)) : mix(shadow, 0x38546a, rand(0.03, 0.52));
        const sz = horizontal ? 2 : span;
        rect(front(u), v, sz, 1, col);
        if (crown && u < r - 5 && rand() > 0.63) px(front(u), v + 1, mix(shadow, col, 0.57));
        if (rand() > 0.5 && bright > 0.26) {
          panes.push({
            x: front(u),
            y: v,
            width: sz,
            col,
            amt: rand(0.22, 0.79) * Math.exp(-(v - ledgeY) / 29),
            cool: !!s.hue2 && u > 0,
          });
        }
      }
    if (pilasters || crown) {
      for (const u of [-r + 1, r - 6]) rect(front(u), ledgeY + 1, 1, 106 - ledgeY, 0x294058);
    }
    rect(x - r - 1, ledgeY, 2 * r + 3, 1, 0x050c15);
    rect(x - r, ledgeY - 1, 2 * r + 1, 1, 0x354c60);
    rect(x - inner - 1, y, 2 * inner + 3, 1, 0x020a14);
    rect(x - inner, y + 1, 2 * inner + 1, 1, 0x2b4259);

    if (pilasters || crown) {
      // The two taller towers have recessed crowns and pilasters.
      const j = crown ? 6 : 12;
      for (const d of [-1, 1]) {
        const base = x + d * r,
          depth = crown ? 4 : 2;
        rect(base - (d === 1 ? depth : 1), ledgeY + j, depth + 2, 108 - ledgeY - j, shadow);
        rect(base - d * depth, ledgeY + j, 1, 108 - ledgeY - j, 0x47607a);
        rect(base - d * depth, ledgeY + j - 4, 1, 4, 0x0c1e2c);
        for (let u = ledgeY + j + 3; u < 106; u += 3)
          px(base - d, u, rand() > 0.74 ? 0xf3bc72 : 0x193346);
        rect(base - d * depth, ledgeY + j, 1, 3, 0xbacbd5);
        rect(base - d * 5, ledgeY + 3, 1, 9, 0x0a1522);
        px(base - d * 5, ledgeY + 2, 0xeeb87a);
      }
      if (crown)
        for (let dy = 6; dy < 64; dy += 4) {
          rect(x - 6, ledgeY + dy, 11, 1, 0x23394c);
          if (dy % 12 === 2) rect(x - 6, ledgeY + dy, 7, 1, 0x486071);
        }
    } else if (style === 'columns') {
      for (let u = -r; u < r; u += 5) {
        rect(x + u, ledgeY + 2, 1, 103 - ledgeY, 0x2e4354);
        px(x + u, ledgeY + 2, 0x92afbc);
      }
    } else if (style === 'terraces') {
      for (let v = ledgeY + 6; v < 102; v += 6) {
        rect(x - 8, v, 16, 1, 0x243c51);
        rect(x + 10, v, 3, 1, 0x628597);
      }
    }
    // Open metal trestle over the roof, with a pair of diagonal braces.
    const leg = crown ? 7 : style === 'columns' ? 8 : 5;
    for (const a of [-1, 1]) {
      const z = x + leg * a;
      line(z, y - 7, z, y - 1, 0x041020);
      line(z, y - 5, z + 4 * a, y - 1, 0x041020);
      px(z + 1, y - 2, 0x496074);
    }
    rect(x - leg - 2, y - 5, leg * 2 + 5, 1, 0x0b1623);
    rect(x - leg - 2, y - 4, leg * 2 + 5, 1, 0x28394c);
    return signLighting(
      { ...s, ledge: ledgeY, glass: panes, current: i === signs.length - 1 },
      drawing,
    );
  });
  return (buf, sec, t) => {
    for (const illuminate of lights) illuminate(buf, sec, t);
  };
}
