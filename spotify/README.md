# Baku Noir music bar

`/bar.svg` shows the current Spotify song. If playback is inactive, paused, local, or a podcast, it shows the most recent available song in the listening history. The bar links to `/listen`, which redirects to the matching Spotify track.

The Worker requests metadata when a visitor loads the image. It shares results for 30 seconds. GitHub can also cache the image, and an open profile needs a reload to pick up another song. The equalizer is decorative and respects reduced motion. No playback audio or listening history goes into Git.

## Deploy

From this folder, use Node 22 or later and Wrangler 4. The owner uses a separate Wrangler profile named `baku-noir`.

```sh
node --test
npx wrangler deploy --profile baku-noir
```

## Connect or renew

Use a [Spotify developer app](https://developer.spotify.com/dashboard) with the Web API and register `http://127.0.0.1:48721/callback` as a redirect URI. Run the command below with the public client ID.

```sh
node connect.mjs YOUR_PUBLIC_CLIENT_ID
```

Open the loopback link printed by the command and approve the two read permissions, `user-read-currently-playing` and `user-read-recently-played`. The local server uses [PKCE](https://developer.spotify.com/personal/documentation/web-api/concepts/authorization-code-pkce-flow). It sends the grant to the Worker secret through Wrangler's standard input and then shuts down. No Spotify client secret is required.

The Durable Object saves a replacement refresh token if Spotify rotates it. The [authorization lifetime](https://developer.spotify.com/personal/documentation/web-api/concepts/refresh-tokens) can be checked in the Spotify dashboard. Repeat the connection step on expiration. To disconnect, revoke the app in [Spotify account settings](https://www.spotify.com/account/apps/) and remove the Worker's `SPOTIFY_GRANT` secret.

## Baku skyline

The same Worker handles `/baku.gif` and `/baku.png` independently of Spotify. It selects the weekend assets from Saturday 00:00 through Monday 00:00 exclusive in `Asia/Baku`. All other requests use the weekday set. If an animation is unavailable, the matching poster is the fallback. A page already open at midnight needs a reload.

[Refresh Baku Noir](../.github/workflows/refresh-baku.yml) renders both sets from the same public calendar daily. Only the Actions bot commits changed images. Switching modes requires no Git operation. To preview the artwork using the offline snapshot, run `npm ci --ignore-scripts`, `npm test` and `npm run render` in `baku-art`. Use `npm run refresh` to render live counts.
