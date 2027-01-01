// Run locally. No Spotify client secret or public callback service is needed.
import { randomBytes, createHash, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { scopes, tokenRequest } from './spotify.mjs';

const port = 48721;
const host = '127.0.0.1:' + port;
const origin = 'http://' + host;
const redirect = origin + '/callback';

function install(grant) {
  return new Promise((resolve, reject) => {
    const args = [
      '--offline',
      '--yes',
      'wrangler',
      'secret',
      'put',
      'SPOTIFY_GRANT',
      '--profile',
      'baku-noir',
    ];
    const child = spawn('npx', args, {
      cwd: fileURLToPath(new URL('.', import.meta.url)),
      stdio: ['pipe', 'ignore', 'ignore'],
      timeout: 90000,
    });
    child.once('error', reject);
    child.once('exit', (code) =>
      code === 0 ? resolve() : reject(new Error('Worker secret update failed')),
    );
    child.stdin.on('error', reject);
    child.stdin.end(JSON.stringify(grant));
  });
}

export function start(clientId, save = install, request = fetch) {
  if (!/^[a-f\d]{32}$/i.test(clientId ?? ''))
    throw new Error('Use the public Client ID from the Spotify dashboard.');
  const verifier = randomBytes(48).toString('base64url');
  const state = randomBytes(32).toString('base64url');
  const auth = new URL('https://accounts.spotify.com/authorize');
  auth.search = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: redirect,
    scope: scopes.join(' '),
    state,
    code_challenge_method: 'S256',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
  });
  let consumed = false;
  const server = createServer(async (req, res) => {
    const reply = (code, body, extra = {}) => {
      res.writeHead(code, {
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
        ...extra,
      });
      res.end(body);
    };
    if (req.method !== 'GET' || req.headers.host !== host || !req.url.startsWith('/'))
      return reply(400, 'Invalid request');
    const { pathname, searchParams } = new URL(origin + req.url);
    if (consumed) return reply(410, 'This connection request is closed.');
    if (pathname === '/connect') return reply(302, '', { Location: auth.href });
    if (pathname !== '/callback') return reply(404, 'Not found');
    if (searchParams.get('state') !== state) return reply(400, 'Unrecognized connection request');
    consumed = true;
    try {
      const code = searchParams.get('code');
      if (!code || searchParams.has('error')) throw new Error('Authorization cancelled');
      const token = await tokenRequest(
        {
          grant_type: 'authorization_code',
          client_id: clientId,
          code,
          redirect_uri: redirect,
          code_verifier: verifier,
        },
        request,
      );
      const granted = new Set(token.scope?.split(' '));
      if (
        !token.refresh_token ||
        !scopes.every((scope) => granted.has(scope)) ||
        granted.size !== scopes.length
      )
        throw new Error('Missing or unexpected permissions');
      await save({ clientId, refresh: token.refresh_token, version: randomUUID() });
      reply(200, 'Spotify connected to Baku Noir. You can close this tab.');
      console.log('Spotify authorization installed.');
    } catch {
      reply(400, 'Spotify setup did not finish. Restart the connector to try again.');
      console.error('Could not complete Spotify authorization or save the grant.');
      process.exitCode = 1;
    } finally {
      server.close();
    }
  });
  const timeout = setTimeout(() => server.close(), 15 * 60 * 1000);
  server.once('close', () => clearTimeout(timeout));
  return server.listen(port, '127.0.0.1', () =>
    console.log('Open ' + origin + '/connect in your browser.'),
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) start(process.argv[2]);
