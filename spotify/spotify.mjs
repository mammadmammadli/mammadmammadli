export const scopes = ['user-read-currently-playing', 'user-read-recently-played'];
export const tokenUrl = 'https://accounts.spotify.com/api/token';

export class SpotifyError extends Error {
  constructor(response) {
    super('Spotify request failed');
    this.status = response.status;
    this.retryAfter = Math.max(30, Number(response.headers.get('Retry-After')) || 0);
  }
}

export async function tokenRequest(fields, request = fetch) {
  const response = await request(tokenUrl, {
    method: 'POST',
    body: new URLSearchParams(fields),
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new SpotifyError(response);
  const token = await response.json();
  if (!token.access_token || !(token.expires_in > 0)) throw new Error('Missing Spotify authorization');
  return token;
}

// Discard device, timestamps, playback context, audio URLs and all other private fields.
function track(item, playing) {
  if (!item || item.type !== 'track' || item.is_local || !/^[a-zA-Z0-9]{22}$/.test(item.id)) return;
  const artists = item.artists
    ?.map(({ name }) => name)
    .filter(Boolean)
    .join(', ');
  if (!item.name || !artists) return;
  const covers = (item.album?.images || [])
    .filter(({ url }) => /^https:\/\/i\.scdn\.co\/image\/[a-f\d]+$/i.test(url))
    .sort((a, b) => a.width - b.width);
  const cover = covers.find((image) => image.width >= 84) || covers.at(-1);
  return { id: item.id, title: item.name, artist: artists, playing, cover: cover?.url };
}

export async function readTrack(access, request = fetch) {
  async function get(path) {
    const response = await request('https://api.spotify.com/v1/me/player/' + path, {
      headers: { Authorization: 'Bearer ' + access },
      redirect: 'error',
      signal: AbortSignal.timeout(6000),
    });
    if (response.status === 204) return null;
    if (!response.ok) throw new SpotifyError(response);
    return response.json();
  }
  const playback = await get('currently-playing');
  const active = playback?.is_playing === true && track(playback.item, true);
  if (active) return active;

  // A paused or queued item isn't necessarily the last song in listening history.
  const history = await get('recently-played?limit=5');
  for (const entry of history?.items ?? []) {
    const recent = track(entry.track, false);
    if (recent) return recent;
  }
  return null;
}
