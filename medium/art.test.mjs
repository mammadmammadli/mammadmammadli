import test from 'node:test';
import assert from 'node:assert/strict';
import { DOMParser } from '@xmldom/xmldom';
import { cards, header } from './art.mjs';

const post = {
  id: 'be1b9d946f13',
  title: 'A & B <script>',
  published: Date.UTC(2026, 7, 21),
  minutes: 10,
};
const next = { ...post, id: '876543', title: 'New story' };
function image(svg) {
  return new DOMParser()
    .parseFromString(svg, 'image/svg+xml')
    .getElementsByTagName('image')[0]
    .getAttribute('xlink:href');
}

test('custom cover follows its story, new stories have distinct offline artwork', () => {
  const first = cards([post, next]);
  const second = cards([next, post]);
  assert.equal(image(first[0]), image(second[1]));
  assert.equal(new Set([image(first[0]), image(first[1]), image(second[0])]).size, 3);
  assert.match(image(first[0]), /^data:image\/png;base64,/);
  assert.match(first[0], /Aug 21, 2026/);
  assert.match(first[0], /10 min read/);
  assert.match(first[0], /prefers-reduced-motion: no-preference/);
  assert.match(header(), /Latest posts on Medium/);
});

test('cards stay aligned with long titles, keep the full accessible label and escape markup', () => {
  const long = 'Şəhər ' + 'W'.repeat(160);
  for (const small of [false, true]) {
    const [left, right] = cards([post, { ...next, title: long, minutes: null }], small);
    assert.equal(left.split('\n')[0], right.split('\n')[0]);
    assert.match(left, /<title>A &amp; B &lt;script&gt;<\/title>/);
    assert.ok(right.includes(`<title>${long}</title>`));
    assert.match(right, /…<\/text>/);
    assert.doesNotMatch(right, /min read/);
    for (const [, length] of right.matchAll(/textLength="(\d+)"/g))
      assert.ok(Number(length) <= 510);
  }
});

test('the header and balanced story titles match the wider illustrations', () => {
  const [first] = cards([
    { ...post, title: 'From Ant Design to shadcn, One Route at a Time' },
    next,
  ]);
  assert.match(header(), />Latest writing<\/text>/);
  assert.match(first, />From Ant Design to shadcn,<\/text>/);
  assert.match(first, />One Route at a Time<\/text>/);
  assert.match(first, /rx="13"/);
});
