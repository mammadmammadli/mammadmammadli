import { existsSync, readFileSync } from 'node:fs';
import { mono } from '../baku-art/font.mjs';

export function escape(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function labelPixels() {
  let path = '';
  for (const [i, letter] of [...'LATEST POSTS'].entries()) {
    for (let y = 0; y < 7; y++) {
      const row = parseInt(mono[letter].slice(2 * y, 2 * y + 2), 16);
      for (let x = 0; x < 5; x++) {
        if (row & (16 >> x)) path += `M${i * 7 + x} ${y}h1v1h-1Z`;
      }
    }
  }
  return path;
}

export function header() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1160" height="94" viewBox="0 0 1160 94">
  <title>Latest posts on Medium</title>
  <style>@media (max-width: 580px) { .brand { transform: scale(1.4) } }</style>
  <rect width="1160" height="94" fill="#04090f"/>
  <path fill="#1b2b3a" d="M52 0h1056v2H52z"/>
  <g transform="translate(52 47)" fill="#ffca65">
    <g class="brand">
      <path transform="translate(0 -15) scale(2)" d="M2 1h5v1h1v1h2V2h1V1h5v2h-5v1h-1v8h1v-1h5v2h-5v1H7v-1H2v-2h5v1h1V4H7V3H2zM0 3h2v10H0zm16 0h2v10h-2zM3 5h3v1H3zm0 3h3v1H3zm9-3h3v1h-3zm0 3h3v1h-3z"/>
      <path transform="translate(49 -8.5) scale(2.43)" d="${labelPixels()}"/>
    </g>
  </g>
  <g transform="translate(1108 47)" fill="#fff">
    <g class="brand">
      <g transform="translate(-188 -14) scale(1.16)"><circle cx="12" cy="12" r="11.7"/><ellipse cx="31" cy="12" rx="6" ry="11"/><ellipse cx="40" cy="12" rx="1.9" ry="9.9"/></g>
      <text text-anchor="end" y="13" font-family="Georgia, Times New Roman, serif" font-weight="bold" font-size="39" letter-spacing="-2.5" textLength="132" lengthAdjust="spacingAndGlyphs">Medium</text>
    </g>
  </g>
</svg>
`;
}

function cover(id, index) {
  const custom = new URL(`./covers/${id}.png`, import.meta.url);
  const fallback = new URL(
    index === 0 ? './covers/code.png' : './covers/terminal.png',
    import.meta.url,
  );
  return readFileSync(existsSync(custom) ? custom : fallback).toString('base64');
}

// Approximate bold sans-serif advances without depending on the runner's installed fonts.
function width(text, size) {
  let em = 0;
  for (const c of text) {
    if (/[ ilI.!,:'|]/.test(c)) em += 0.26;
    else if (/[frt]/.test(c)) em += 0.36;
    else if (/[mwMW@]/.test(c)) em += 0.86;
    else if (/[A-Z]/.test(c)) em += 0.68;
    else if (c.codePointAt(0) >= 0x2e80) em += 1;
    else em += 0.55;
  }
  return Math.ceil(em * size);
}

function wrap(title, { size, limit, maxLines }) {
  const lines = [];
  const rest = [...title];
  while (rest.length && lines.length < maxLines) {
    let n = 1;
    while (n < rest.length && width(rest.slice(0, n + 1).join(''), size) <= limit) n++;
    if (n < rest.length) {
      if (lines.length + 1 === maxLines) {
        while (width(rest.slice(0, n).join('') + '…', size) > limit) n--;
        return [...lines, rest.slice(0, n).join('').trimEnd() + '…'];
      }
      const space = rest.lastIndexOf(' ', n);
      if (space > 0) n = space;
    }
    lines.push(rest.splice(0, n).join('').trimEnd());
    if (rest[0] === ' ') rest.shift();
  }
  // Avoid leaving a short word by itself at the bottom of a narrow card.
  const last = lines.length - 1;
  while (last > 1 && width(lines[last], size) < limit / 3) {
    const split = lines[last - 1].lastIndexOf(' ');
    if (split < 1) break;
    const longer = lines[last - 1].slice(split + 1) + ' ' + lines[last];
    if (width(longer, size) > limit) break;
    lines[last] = longer;
    lines[last - 1] = lines[last - 1].slice(0, split);
  }
  return lines;
}

const desktop = {
  artHeight: 178,
  size: 26.5,
  limit: 469,
  maxLines: 3,
  baseline: 222,
  leading: 34,
  gap: 40,
  bottom: 46,
};
const mobile = {
  artHeight: 255,
  size: 44,
  limit: 510,
  maxLines: 5,
  baseline: 321,
  leading: 54,
  gap: 62,
  bottom: 103,
};
const formatDate = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

// Use a common baseline so the two independently linked SVGs always align.
export function cards(posts, small = false) {
  const layout = small ? mobile : desktop;
  const { artHeight, size, baseline, leading, gap, bottom } = layout;
  const headlines = posts.map((post) => wrap(post.title, layout));
  const rows = Math.max(...headlines.map((lines) => lines.length));
  const meta = baseline + (rows - 1) * leading + gap;
  const height = meta + bottom;
  return posts.map(({ title, id, published, minutes }, index) => {
    const lines = headlines[index]
      .map(
        (line, i) =>
          `<text y="${baseline + i * leading}" textLength="${width(line, size)}" lengthAdjust="spacingAndGlyphs">${escape(line)}</text>`,
      )
      .join('\n      ');
    const arrow =
      '<path transform="translate(481 199) scale(2)" fill="#ffca65" d="M4 1h9v9h-2V5H9v2H7v2H5v2H3v2H1v-2h2V9h2V7h2V5h2V3H4z"/>';
    const time = small ? '<text y="45">' : '<path fill="#ffca65" d="M157 -9h5v5h-5z"/><text x="180">';
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="580" height="${height}" viewBox="0 0 580 ${height}">
  <title>${escape(title)}</title>
  <style>
    .star { opacity:0 }
    @media (prefers-reduced-motion: no-preference) {
      .star { animation: glint 4s ease-in-out infinite }
      @keyframes glint { 0%,45%,85%,100% { opacity:0 } 62% { opacity:1 } }
    }
  </style>
  <rect width="580" height="${height}" fill="#04090f"/>
  <g transform="translate(${index === 0 ? 52 : 18} 0)">
    <clipPath id="cover"><rect width="510" height="${artHeight}" rx="5"/></clipPath>
    <image width="510" height="${artHeight}" clip-path="url(#cover)" preserveAspectRatio="xMidYMid slice" style="image-rendering:pixelated" xlink:href="data:image/png;base64,${cover(id, index)}"/>
    <path class="star" fill="#ffe9a6" style="animation-delay:-${index}s" transform="translate(416 ${index ? 112 : 39})" d="M-2 -6h4v4h4v4h-4v4h-4v-4h-4v-4h4z"/>
    <path class="star" fill="#c4ebff" style="animation-delay:-1.9s" d="M90 55h4v4h4v4h-4v4h-4v-4h-4v-4h4z"/>
    <g fill="#f3f5f3" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif" font-size="${size}" font-weight="600" letter-spacing="-.02em">
      ${lines}
    </g>${small ? '' : '\n    ' + arrow}
    <g transform="translate(0 ${meta})" fill="#a4b9c8" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="${small ? 34 : 19}">
      <text>${formatDate.format(published)}</text>${minutes ? `\n      ${time}${minutes} min read</text>` : ''}
    </g>
  </g>
</svg>
`;
  });
}
