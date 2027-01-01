import test from 'node:test';
import assert from 'node:assert/strict';
import { renderBar } from './bar.mjs';

const sample = { title: 'Caspian Drive', artist: 'Night Ferry', playing: true };
test('Active bar animates and respects reduced motion', () => {
  const svg = renderBar(sample);
  assert.match(svg, /NOW PLAYING/);
  assert.match(svg, /prefers-reduced-motion/);
  assert.match(svg, /@keyframes/);
});
test('Last played is still, uses the requested cover and retains long titles', () => {
  const track = { ...sample, title: 'Long title '.repeat(20), playing: false };
  const svg = renderBar(track, 'data:image/jpeg;base64,YQ==');
  assert.match(svg, /LAST PLAYED/);
  assert.ok(svg.includes(track.title.trim()));
  assert.match(svg, /data:image\/jpeg;base64,YQ==/);
  assert.doesNotMatch(svg, /animation/);
});
test('Unicode metadata survives and untrusted strings cannot create SVG elements', () => {
  const svg = renderBar({
    ...sample,
    artist: 'ŞƏHƏR & 東京',
    title: '</text><script>alert(1)</script>',
  });
  assert.match(svg, /ŞƏHƏR &amp; 東京/);
  assert.doesNotMatch(svg, /<script|<SCRIPT/);
  assert.doesNotMatch(renderBar(null), /PLAYING|PLAYED/);
});

test('A long mix name still fits before truncation', () => {
  const svg = renderBar({ ...sample, title: 'A'.repeat(35) });
  assert.ok(svg.includes('>' + 'A'.repeat(35) + '</text>'));
  assert.match(svg, /max-width:520px/);
  assert.match(svg, /class="levels"/);
  const lengthy = renderBar({ ...sample, title: '長'.repeat(70), artist: 'W'.repeat(110) });
  assert.match(lengthy, /…<\/text>/);
  for (const [, width] of lengthy.matchAll(/textLength="(\d+)"/g)) assert.ok(Number(width) <= 767);
});
