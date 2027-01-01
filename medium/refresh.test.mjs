import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { updateProfile } from './refresh.mjs';

function post(id) {
  return {
    id,
    title: `A "story" & <code> ${id}`,
    url: `https://medium.com/p/${id}`,
    published: 0,
    minutes: 12,
  };
}

test('a new story replaces only the older post and refreshing again makes no changes', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'medium-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const file = join(root, 'README.md');
  const assets = join(root, 'assets', 'medium');
  writeFileSync(file, 'Spotify\n<!-- medium:start -->\n<!-- medium:end -->\nFooter');
  const [a, b, c] = ['aaaaaa', 'bbbbbb', 'cccccc'].map(post);
  updateProfile(root, [b, a]);
  updateProfile(root, [c, b]);
  const snapshot = () =>
    [
      file,
      ...readdirSync(assets)
        .sort()
        .map((name) => join(assets, name)),
    ].map((path) => readFileSync(path, 'utf8'));
  const before = snapshot();
  const [markdown] = before;
  assert.match(markdown, /^Spotify\n<!-- medium:start -->/);
  assert.match(markdown, /<!-- medium:end -->\nFooter$/);
  assert.match(markdown, /&quot;story&quot; &amp; &lt;code&gt;/);
  assert.ok(markdown.includes(c.url) && markdown.indexOf(c.url) < markdown.indexOf(b.url));
  assert.ok(!markdown.includes(a.id));
  assert.match(markdown, /<\/a><a href=/);
  assert.equal(readdirSync(assets).length, 5);
  assert.ok(!readdirSync(assets).some((name) => name.includes(a.id)));
  updateProfile(root, [c, b]);
  assert.deepEqual(snapshot(), before);
  writeFileSync(file, 'Spotify only');
  assert.throws(() => updateProfile(root, [c, b]), /marked Medium section/);
  assert.equal(readFileSync(file, 'utf8'), 'Spotify only');
});
