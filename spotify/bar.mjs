import { logo, sunset } from './art.mjs';

const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const clean = (text) => text.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();

// SVG images run without page scripts. Estimate proportional advances and
// bound each text run explicitly so long track names never reach the wordmark.
function fit(text, size, limit) {
  let width = 0;
  let value = '';
  for (const ch of text) {
    const advance = /[ .,:!'ilI|]/.test(ch)
      ? 0.26
      : /[frt]/.test(ch)
        ? 0.36
        : /[wmWM@]/.test(ch)
          ? 0.86
          : /[A-Z]/.test(ch)
            ? 0.67
            : ch.codePointAt(0) >= 0x2e80
              ? 1
              : 0.54;
    if (width + advance * size > limit - size) {
      return { value: value.trimEnd() + '…', width: Math.round(width + size) };
    }
    value += ch;
    width += advance * size;
  }
  return { value, width: Math.round(width) };
}
function line({ value, width }, y, size, weight, color) {
  return `<text y="${y}" font-size="${size}" font-weight="${weight}" fill="${color}" textLength="${width}" lengthAdjust="spacingAndGlyphs">${escape(value)}</text>`;
}

const motion = `<style>
  @keyframes level { 0%,100%{transform:scaleY(.54)} 40%{transform:scaleY(1)} 75%{transform:scaleY(.42)} }
  .levels rect {transform-box:fill-box;transform-origin:center;animation:level 1.4s ease-in-out infinite}
  .levels rect:nth-child(2){animation-delay:-.85s}
  .levels rect:last-child{animation-delay:-.3s}
  @media(prefers-reduced-motion:reduce){.levels rect{animation:none}}
</style>`;
const levels = `<g class="levels" fill="#61e995"><rect y="-14" width="3.5" height="14" rx="1.7"/><rect x="6.5" y="-17" width="3.5" height="20" rx="1.7"/><rect x="13" y="-13" width="3.5" height="12" rx="1.7"/></g>`;
const clock = `<g fill="none" stroke="#a6afbf" stroke-width="1.8" stroke-linecap="round"><circle cx="8" cy="-7" r="8"/><path d="M8 -11v4l3 2"/></g>`;

function metadata(title, artist, playing, small) {
  const name = fit(title, small ? 38 : 26, small ? 674 : 767);
  const by = fit(artist, small ? 32 : 21, small ? 418 : 557);
  const y = small ? 113 : 103;
  return `<g class="${small ? 'small' : 'regular'}" transform="translate(${small ? 188 : 162} 0)">
    ${line(name, small ? 62 : 63, small ? 38 : 26, 600, '#f4f6fa')}
    ${line(by, y, small ? 32 : 21, 400, '#a6afbf')}
    <g transform="translate(${by.width + (small ? 42 : 32)} ${y}) scale(${small ? 1.46 : 1})">
      <circle cx="-16" cy="-7" r="1.8" fill="#a6afbf"/>
      ${playing ? levels : clock}
      <text x="26" font-size="20" font-weight="500" fill="${playing ? '#61e995' : '#a6afbf'}">${playing ? 'Now playing' : 'Last played'}</text>
    </g>
  </g>`;
}

export function renderBar(track, image = sunset) {
  if (!track) return '<svg xmlns="http://www.w3.org/2000/svg" width="1160" height="1"/>';
  const { playing } = track;
  const title = clean(track.title),
    artist = clean(track.artist);
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1160" height="142" viewBox="0 0 1160 142" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Arial,sans-serif">
  <title>${playing ? 'NOW PLAYING' : 'LAST PLAYED'} · ${escape(title)} — ${escape(artist)} on Spotify</title>
  <style>
    .small{display:none}
    @media(max-width:520px){
      .regular{display:none}.small{display:inline}
      .cover{transform:translate(52px,16px) scale(1.25)}
      .brand{transform:translate(906px,43px) scale(1.21)}
    }
  </style>
  ${playing ? motion : ''}
  <rect width="1160" height="142" fill="#060d17"/>
  <path d="M52 1h1056M52 141h1056" stroke="#202d3d" stroke-width="2"/>
  <g class="cover" transform="translate(52 27)">
    <clipPath id="album"><rect width="88" height="88" rx="10"/></clipPath>
    <image clip-path="url(#album)" width="88" height="88" preserveAspectRatio="xMidYMid slice" xlink:href="${image}"/>
  </g>
  ${metadata(title, artist, playing, false)}
  ${metadata(title, artist, playing, true)}
  <g class="brand" transform="translate(970 52) scale(.83)"><g transform="translate(-944 -42)">${logo}</g></g>
</svg>`;
}
