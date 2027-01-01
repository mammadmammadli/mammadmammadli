# Latest posts on Medium

[Refresh Medium posts](../.github/workflows/refresh-medium.yml) checks the public feed hourly. Run it manually from Actions to refresh sooner. The job keeps the last published cards if the feeds are unavailable or contain fewer than two distinct stories.

To test locally with Node 24, run these commands from `medium`.

```sh
npm ci --ignore-scripts
npm test
npm run refresh
```

Each story links directly to Medium. Reading times are estimates from the article text and images. The cards use the pixel art in `covers/` and switch to larger text on small screens. To give a story its own illustration, add a 192 × 72 PNG named for its Medium ID, such as `covers/be1b9d946f13.png`. Keep the subject near the center so it fits both crops.

Edit the source files in this directory. The refresh replaces only the marked Medium section in the profile README and the generated story assets in `assets/medium/`.
