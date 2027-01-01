import test from 'node:test';
import assert from 'node:assert/strict';
import app, { Radio } from './worker.mjs';

class FakeStorage extends Map {
  put(key, value) {
    this.set(key, value);
  }
}

const image = new Request('https://profile.example/bar.svg');
const listen = new Request('https://profile.example/listen');
const song = {
  type: 'track',
  id: 'a'.repeat(22),
  name: 'Caspian Drive',
  artists: [{ name: 'Night Ferry' }],
  album: { images: [{ width: 300, url: 'https://i.scdn.co/image/abcd' }] },
};
const env = {
  SPOTIFY_GRANT: JSON.stringify({ clientId: 'demo', version: 'v1', refresh: 'private-grant' }),
};
const token = () =>
  Response.json({
    access_token: 'private-access',
    expires_in: 3600,
    refresh_token: 'private-rotation',
  });

test('Only two public read routes exist and the disconnected strip is empty', async () => {
  assert.equal((await app.fetch(new Request('https://profile.example/token'), {})).status, 404);
  assert.equal((await app.fetch(new Request(image, { method: 'POST' }), {})).status, 405);
  assert.match(await (await app.fetch(image, {})).text(), /height="1"/);
});
test('Concurrent readers share a request and credential rotation survives eviction', async () => {
  const storage = new FakeStorage();
  let hits = 0;
  const api = async (url, options) => {
    hits++;
    if (url.endsWith('/token')) {
      assert.equal(
        options.body.get('refresh_token'),
        hits === 1 ? 'private-grant' : 'private-rotation',
      );
      return token();
    }
    if (url.includes('i.scdn.co')) {
      assert.equal(options.headers, undefined);
      return new Response('mock cover', { headers: { 'Content-Type': 'image/jpeg' } });
    }
    return Response.json({ item: song, is_playing: true });
  };
  for (let i = 0; i < 2; i++) {
    const radio = new Radio({ storage }, env);
    radio.request = api;
    const [view, link] = await Promise.all([radio.fetch(image), radio.fetch(listen)]);
    const svg = await view.text();
    assert.match(svg, /NOW PLAYING/);
    assert.match(svg, /data:image\/jpeg/);
    assert.doesNotMatch(svg, /private-|i\.scdn\.co/);
    assert.equal(link.headers.get('Location'), 'https://open.spotify.com/track/' + song.id);
    assert.equal(hits, (i + 1) * 3);
    assert.equal(storage.size, 1);
  }
});
test('A pause changes the same song to Last Played and rate limiting hides stale data', async () => {
  const radio = new Radio({ storage: new FakeStorage() }, env);
  const replies = [
    token(),
    Response.json({ is_playing: true, item: song }),
    new Response(null, { status: 204 }),
    Response.json({ items: [{ track: song }] }),
    new Response('limit', { status: 429, headers: { 'Retry-After': 120 } }),
  ];
  radio.request = async (url) =>
    url.startsWith('https://i.scdn.co') ? new Response(null, { status: 404 }) : replies.shift();
  for (const pattern of [/NOW PLAYING/, /LAST PLAYED/, /height="1"/]) {
    radio.next = 0;
    assert.match(await (await radio.fetch(image)).text(), pattern);
  }
  assert.ok(radio.next - Date.now() > 119000);
  assert.equal((await radio.fetch(listen)).headers.get('Location'), 'https://open.spotify.com/');
});
