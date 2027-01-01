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
