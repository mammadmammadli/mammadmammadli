import { existsSync, readFileSync } from 'node:fs';

export function escape(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

const family = '-apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif';

export function header() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1160" height="100" viewBox="0 0 1160 100" font-family="${family}">
  <title>Latest posts on Medium</title>
  <style>@media (max-width: 520px) { .heading { font-size:55px } .link { transform:scale(1.55) } }</style>
  <rect width="1160" height="100" fill="#060d17"/>
  <text class="heading" x="52" y="66" font-size="36" font-weight="600" letter-spacing="-.035em" fill="#f4f6fa">Latest writing</text>
  <g transform="translate(1108 54)">
    <g class="link" fill="#a6afbf">
      <text x="-31" y="8" text-anchor="end" font-size="22">Medium</text>
      <path d="M-18 7L-3 -8M-16 -8H-3V5" fill="none" stroke="#a6afbf" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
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
  // Balance neighboring lines while keeping each title within the cover width.
  for (let i = lines.length - 1; i > 0; i--) {
    while (true) {
      const split = lines[i - 1].lastIndexOf(' ');
      if (split < 1) break;
      const first = lines[i - 1].slice(0, split);
      const second = lines[i - 1].slice(split + 1) + ' ' + lines[i];
      if (
        width(second, size) > limit ||
        Math.max(width(first, size), width(second, size)) >= width(lines[i - 1], size)
      )
        break;
      lines[i - 1] = first;
      lines[i] = second;
    }
  }
  return lines;
}

const desktop = {
  artHeight: 178,
  size: 27,
  limit: 510,
  maxLines: 3,
  baseline: 221,
  leading: 34,
  gap: 36,
  bottom: 47,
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
    const time = small ? '<text y="45">' : '<circle cx="149" cy="-6" r="1.8"/><text x="163">';
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="580" height="${height}" viewBox="0 0 580 ${height}">
  <title>${escape(title)}</title>
  <style>
    .star { opacity:0 }
    @media (prefers-reduced-motion: no-preference) {
      .star { animation: glint 4s ease-in-out infinite }
      @keyframes glint { 0%,45%,85%,100% { opacity:0 } 62% { opacity:1 } }
    }
  </style>
  <rect width="580" height="${height}" fill="#060d17"/>
  <g transform="translate(${index === 0 ? 52 : 18} 0)">
    <clipPath id="cover"><rect width="510" height="${artHeight}" rx="13"/></clipPath>
    <image width="510" height="${artHeight}" clip-path="url(#cover)" preserveAspectRatio="xMidYMid slice" style="image-rendering:pixelated" xlink:href="data:image/png;base64,${cover(id, index)}"/>
    <path class="star" fill="#ffe9a6" style="animation-delay:-${index}s" transform="translate(416 ${index ? 112 : 39})" d="M-2 -6h4v4h4v4h-4v4h-4v-4h-4v-4h4z"/>
    <path class="star" fill="#c4ebff" style="animation-delay:-1.9s" d="M90 55h4v4h4v4h-4v4h-4v-4h-4v-4h4z"/>
    <g fill="#f4f6fa" font-family="${family}" font-size="${size}" font-weight="600" letter-spacing="-.02em">
      ${lines}
    </g>
    <g transform="translate(0 ${meta})" fill="#a6afbf" font-family="${family}" font-size="${small ? 36 : 20.5}">
      <text>${formatDate.format(published)}</text>${minutes ? `\n      ${time}${minutes} min read</text>` : ''}
    </g>
  </g>
</svg>
`;
  });
}
