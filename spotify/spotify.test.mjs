import test from 'node:test';
import assert from 'node:assert/strict';
import { readTrack, tokenRequest } from './spotify.mjs';

const sample = {
  type: 'track',
  id: 'a'.repeat(22),
  name: 'Caspian Drive',
  artists: [{ name: 'Night Ferry' }],
  album: {
    images: [
      { width: 640, url: 'https://i.scdn.co/image/ffff' },
      { width: 300, url: 'https://i.scdn.co/image/abcd' },
    ],
  },
};
const recent = { ...sample, id: 'b'.repeat(22), name: 'Yesterday' };
function mock(...answers) {
  let first = true;
  return async (url, options) => {
    assert.equal(
      url,
      'https://api.spotify.com/v1/me/player/' +
        (!first ? 'recently-played?limit=5' : 'currently-playing'),
    );
    assert.equal(options.headers.Authorization, 'Bearer test');
    assert.equal(options.redirect, 'error');
    first = false;
    const value = answers.shift();
    return value instanceof Response ? value : Response.json(value);
  };
}
test('Playing a track needs only one request and returns just the display fields', async () => {
  const current = { item: sample, is_playing: true, device: { name: 'private' } };
  assert.deepEqual(await readTrack('test', mock(current)), {
    id: sample.id,
    title: sample.name,
    artist: 'Night Ferry',
    cover: 'https://i.scdn.co/image/abcd',
    playing: true,
  });
});
test('Paused, inactive, ad, episode and local playback show the latest available song', async () => {
  for (const status of [
    new Response(null, { status: 204 }),
    { item: sample, is_playing: false },
    { is_playing: true, item: null },
    { is_playing: true, item: { ...sample, type: 'episode' } },
    { is_playing: true, item: { ...sample, is_local: true } },
  ]) {
    const history = { items: [{ track: null }, { track: recent }, { track: sample }] };
    const selected = await readTrack('test', mock(status, history));
    assert.equal(selected.id, recent.id);
    assert.equal(selected.playing, false);
  }
});
test('An empty account does not show a fake song', async () => {
  assert.equal(await readTrack('test', mock({}, { items: [] })), null);
});
test('Playback errors preserve rate limits and do not expose response bodies', async () => {
  await assert.rejects(
    readTrack('test', mock(new Response('private', { status: 429, headers: { 'Retry-After': '90' } }))),
    (e) => e.retryAfter === 90 && !e.message.includes('private'),
  );
});
test('Refresh tokens are sent only by POST to Spotify', async () => {
  await tokenRequest({ grant_type: 'refresh_token', refresh_token: 'test' }, async (url, options) => {
    assert.equal(url, 'https://accounts.spotify.com/api/token');
    assert.equal(options.method, 'POST');
    assert.equal(options.body.get('refresh_token'), 'test');
    return Response.json({ access_token: 'updated', expires_in: 3600 });
  });
});
