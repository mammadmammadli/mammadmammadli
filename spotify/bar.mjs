import { mono } from '../baku-art/font.mjs';
import { logo, sunset } from './art.mjs';

const glyphs = {
  ...mono,
  '.': '00000000000606',
  '-': '0000001f000000',
  "'": '04040800000000',
  '&': '0c12140815120d',
  '(': '02040808080402',
  ')': '08040202020408',
  '/': '01020204080810',
  '!': '04040404040004',
  ':': '00060600060600',
  '+': '0004041f040400',
  '?': '0e110102040004',
};
const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
function lettering(value, x, y, size, color, width) {
  const text = value
    .toUpperCase()
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim();
  const letters = Array.from(text);
  // Keep accents, non-Latin scripts and symbols intact using the viewer's system fonts.
  if (letters.some((ch) => !glyphs[ch])) {
    const id = 'clip' + y;
    return `<clipPath id="${id}"><rect x="${x}" y="${y - 6}" width="${width}" height="${size * 7 + 14}"/></clipPath>
    <text x="${x}" y="${y + 7 * size}" fill="${color}" font-family="monospace" font-size="${size * 9}" font-weight="bold" clip-path="url(#${id})">${escape(text)}</text>`;
  }
  // Narrow long names before truncating, while retaining the title's full height.
  const fit = Math.floor((width + 2) / Math.max(letters.length, 1));
  const column = fit < size * 5 + 2 ? 2 : size;
  const gap = Math.max(2, Math.min(4, fit - column * 5));
  const step = column * 5 + gap;
  const max = Math.floor((width + gap) / step);
  if (letters.length > max) letters.splice(max - 3, letters.length, '.', '.', '.');
  let d = '';
  for (const ch of letters) {
    for (let j = 0; j < 7; j++) {
      const row = parseInt(glyphs[ch].slice(2 * j, 2 * j + 2), 16);
      for (let i = 0; i < 5; i++) {
        if (row & (16 >> i)) d += `M${x + column * i} ${y + size * j}h${column}v${size}h-${column}Z`;
      }
    }
    x += step;
  }
  return `<path fill="${color}" d="${d}"/>`;
}

const colors = [
  '#1d7660',
  '#289874',
  '#3fbc84',
  '#4dd093',
  '#64e6a9',
  '#7eedb1',
  '#9af7bc',
  '#c0f3a6',
  '#ffdb77',
  '#ffca65',
  '#ffbc3e',
];
function waveform(start, playing) {
  const count = Math.floor((892 - start) / 8);
  let bars = '';
  for (let i = 0; i < count; i++) {
    const u = i / (count - 1);
    const envelope =
      0.52 +
      0.26 * Math.sin(6 * Math.PI * u) +
      0.17 * Math.cos(14 * Math.PI * u) +
      0.05 * Math.sin(19 * u);
    const amp = 0.68 + 0.17 * Math.cos(1.96 * i) + 0.14 * Math.sin(i * 2.7) + 0.1 * Math.sin(-i * 0.57);
    const h = 2 + 2 * Math.round(Math.sin(Math.PI * u) ** 0.48 * amp * (4 + 14 * envelope));
    const level = Math.max(0, Math.min(10, h <= 16 ? (h - 4) / 2 : 6 + Math.floor((h - 16) / 3)));
    const animation = playing
      ? `style="animation-duration:${880 + ((i * 7) % 9) * 94}ms;animation-delay:-${(103 * i + 91) % 1280}ms"`
      : '';
    bars += `<rect x="${start + 8 * i}" y="${64 - h}" width="4" height="${2 * h}" fill="${colors[level]}" ${animation}/>`;
  }
  return `<g opacity="${playing ? 1 : 0.55}">${bars}</g>`;
}
const equalizer = `<g fill="#64e6a9">${[10, 16, 6, 12]
  .map(
    (h, i) =>
      `<rect x="${158 + i * 6}" y="${37 - h}" width="4" height="${h}" style="transform-origin:0 37px;animation-delay:-${i * 198}ms"/>`,
  )
  .join('')}</g>`;
const clock =
  '<path fill="none" stroke="#ffca65" stroke-width="2" d="M163 22h10v2h2v2h2v8h-2v2h-2v2h-10v-2h-2v-2h-2v-8h2v-2h2zM168 25v6h5"/>';
const motion = `<style>
 @keyframes bounce{0%,100%{transform:scaleY(.92)}25%{transform:scaleY(.52)}55%{transform:scaleY(1.12)}80%{transform:scaleY(.64)}}
 rect[style]{transform-origin:0 64px;animation:bounce 960ms ease-in-out infinite}
 @media(prefers-reduced-motion:reduce){rect[style]{animation:none}}
</style>`;

export function renderBar(track, image = sunset) {
  if (!track) return '<svg xmlns="http://www.w3.org/2000/svg" width="1160" height="1"/>';
  const { playing, title, artist } = track;
  const label = playing ? 'NOW PLAYING' : 'LAST PLAYED';
  const waveStart = Math.min(
    670,
    Math.max(452, 158 + 44 + Math.max(Array.from(title).length * 19, Array.from(artist).length * 14)),
  );
  const room = waveStart - 158 - 36;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1160" height="128" viewBox="0 0 1160 128">
  <title>${label} · ${escape(title)} — ${escape(artist)} on Spotify</title>
  ${playing ? motion : ''}
  <rect width="1160" height="128" fill="#04090f"/>
  <rect x="52" width="1056" height="2" fill="#1b2b3a"/>
  <image x="52" y="22" width="84" height="84" xlink:href="${image}"/>
  ${playing ? equalizer : clock}
  ${lettering(label, 188, 23, 2, playing ? '#64e6a9' : '#ffca65', room)}
  ${lettering(title, 158, 53, 3, '#fff5dc', room)}
  ${lettering(artist, 158, 90, 2, '#9aaeba', room)}
  ${waveform(waveStart, playing)}
  ${logo}
 </svg>`;
}
