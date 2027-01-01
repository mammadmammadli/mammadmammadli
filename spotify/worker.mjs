import { skyline } from './skyline.mjs';
import { renderBar } from './bar.mjs';
import { readTrack, tokenRequest } from './spotify.mjs';

const ttl = 30000;
async function coverData(url, request) {
  if (!url) return;
  // Only the validated Spotify CDN image URL goes here, never the bearer token.
  const res = await request(url, { redirect: 'error', signal: AbortSignal.timeout(3500) });
  const mime = res.headers.get('content-type')?.split(';')[0];
  if (!res.ok || !['image/jpeg', 'image/png', 'image/webp'].includes(mime)) return;
  if (Number(res.headers.get('content-length')) > 256000) return;
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (!bytes.length || bytes.length > 256000) return;
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return 'data:' + mime + ';base64,' + btoa(binary);
}

function responseFor(request, card) {
  const url = new URL(request.url);
  const headers = {
    'Cache-Control': 'no-cache, no-store, max-age=0, must-revalidate',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  };
  if (url.pathname === '/listen') {
    const location = card?.id
      ? 'https://open.spotify.com/track/' + card.id
      : 'https://open.spotify.com/';
    return new Response(null, { status: 302, headers: { ...headers, Location: location } });
  }
  return new Response(request.method === 'HEAD' ? null : (card?.svg ?? renderBar(null)), {
    headers: {
      ...headers,
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Content-Security-Policy':
        "default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
    },
  });
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (!['/bar.svg', '/listen', '/baku.gif', '/baku.png'].includes(path))
      return new Response('Not found', { status: 404 });
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 });
    if (path === '/baku.gif' || path === '/baku.png') return skyline(request);
    if (!env.SPOTIFY_GRANT) return responseFor(request, null);
    const radio = env.RADIO.get(env.RADIO.idFromName('profile'));
    return radio.fetch(request);
  },
};

// Only a rotated refresh credential needs persistent storage. The card and the
// short-lived access token live in memory and disappear on eviction or deploy.
export class Radio {
  constructor(ctx, env) {
    this.storage = ctx.storage;
    this.grant = JSON.parse(env.SPOTIFY_GRANT);
    this.request = fetch;
    this.next = 0;
  }
  async authorize() {
    const { clientId, refresh, version } = this.grant;
    const rotated = await this.storage.get('rotation');
    const saved = rotated?.version === version ? rotated.refresh : refresh;
    const token = await tokenRequest(
      { client_id: clientId, grant_type: 'refresh_token', refresh_token: saved },
      this.request,
    );
    if (token.refresh_token && token.refresh_token !== saved) {
      await this.storage.put('rotation', { version, refresh: token.refresh_token });
    } else if (rotated && rotated.version !== version) {
      await this.storage.delete('rotation');
    }
    this.access = token.access_token;
    this.expires = Date.now() + (token.expires_in - 60) * 1000;
  }
  async update() {
    try {
      if (!this.access || Date.now() >= this.expires) await this.authorize();
      let track;
      try {
        track = await readTrack(this.access, this.request);
      } catch (err) {
        if (err.status !== 401) throw err;
        await this.authorize();
        track = await readTrack(this.access, this.request);
      }
      if (!track) this.card = null;
      else if (
        this.card?.id !== track.id ||
        this.card.playing !== track.playing ||
        !this.card.hasCover
      ) {
        const image = await coverData(track.cover, this.request).catch(() => undefined);
        this.card = {
          id: track.id,
          playing: track.playing,
          hasCover: !!image,
          svg: renderBar(track, image),
        };
      }
      this.next = Date.now() + ttl;
    } catch (error) {
      // Never keep advertising a track as playing when Spotify cannot confirm it.
      this.card = null;
      this.next = Date.now() + Math.max(ttl, (error.retryAfter || 0) * 1000);
    }
  }
  async fetch(request) {
    if (Date.now() >= this.next) {
      this.pending ??= this.update().finally(() => {
        this.pending = null;
      });
      await this.pending;
    }
    return responseFor(request, this.card);
  }
}
