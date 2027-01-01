import test from 'node:test';
import assert from 'node:assert/strict';
import { bakuMode, skyline } from './skyline.mjs';
import app from './worker.mjs';

test('switch at Saturday and Monday midnight in Baku, independently of server time', () => {
  for (const [utc, expected] of [
    ['2027-01-01T19:59:59.999Z', 'weekday'],
    ['2027-01-01T20:00:00.000Z', 'weekend'],
    ['2027-01-02T20:00:00.000Z', 'weekend'],
    ['2027-01-03T19:59:59.999Z', 'weekend'],
    ['2027-01-03T20:00:00.000Z', 'weekday'],
    ['2027-06-18T20:00:00.000Z', 'weekend'],
    ['2027-06-20T20:00:00.000Z', 'weekday'],
  ])
    assert.equal(bakuMode(new Date(utc)), expected, utc);
});

test('animation and still use the same clock and only public assets, with no visitor headers', async () => {
  for (const ext of ['gif', 'png']) {
    const request = new Request('https://test/baku.' + ext + '?mode=weekday', {
      headers: { cookie: 'private' },
    });
    const response = await skyline(request, new Date('2027-01-01T21:00Z'), async (url, opts) => {
      assert.equal(
        url,
        'https://raw.githubusercontent.com/mammadmammadli/mammadmammadli/main/assets/baku-weekend.' +
          ext,
      );
      assert.equal(opts.headers, undefined);
      return new Response('pixels', { headers: { 'Content-Type': 'image/' + ext } });
    });
    assert.equal(response.headers.get('x-baku-mode'), 'weekend');
    assert.match(response.headers.get('cache-control'), /no-store/);
    assert.equal(await response.text(), 'pixels');
  }
});

test('an unavailable GIF falls back to the matching poster, never an error page', async () => {
  const request = new Request('https://test/baku.gif');
  const response = await skyline(request, new Date('2027-01-03T21:00Z'), async (url) =>
    url.endsWith('baku-weekday.png')
      ? new Response('poster', { headers: { 'Content-Type': 'image/png' } })
      : new Response('HTML'),
  );
  assert.equal(await response.text(), 'poster');
  assert.equal(response.headers.get('content-type'), 'image/png');
  assert.equal((await app.fetch(new Request(request, { method: 'POST' }), {})).status, 405);
});
