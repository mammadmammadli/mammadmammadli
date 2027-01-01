const day = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Baku',
  weekday: 'short',
});
const assets = 'https://raw.githubusercontent.com/mammadmammadli/mammadmammadli/main/assets/';

export function bakuMode(now) {
  const weekday = day.format(now);
  return weekday === 'Sat' || weekday === 'Sun' ? 'weekend' : 'weekday';
}

// Select the file on each request. Only the distinct source files can be
// cached across midnight. The public image routes never touch Spotify.
export async function skyline(request, now = new Date(), read = fetch) {
  const path = new URL(request.url).pathname;
  const animation = path === '/baku.gif';
  const mode = bakuMode(now);
  for (const ext of animation ? ['gif', 'png'] : ['png']) {
    const file = assets + 'baku-' + mode + '.' + ext;
    const response = await read(file, {
      method: request.method,
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    }).catch(() => null);
    if (response?.ok && response.headers.get('content-type')?.split(';')[0] === 'image/' + ext) {
      return new Response(response.body, {
        headers: {
          'Content-Type': 'image/' + ext,
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'no-store, max-age=0, must-revalidate',
          'X-Baku-Mode': mode,
        },
      });
    }
    await response?.body?.cancel();
  }
  return new Response(null, { status: 502, headers: { 'Cache-Control': 'no-store' } });
}
