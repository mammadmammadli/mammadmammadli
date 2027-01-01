import { mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cards, escape, header } from './art.mjs';
import { fetchPosts } from './feed.mjs';

const start = '<!-- medium:start -->';
const end = '<!-- medium:end -->';
const heading =
  '<a href="https://mammadmammadli.medium.com/"><img src="./assets/medium/header.svg" width="1160" alt="Latest posts on Medium"></a>';

function cardLink({ id, url, title }) {
  const path = `./assets/medium/${id}`;
  return `<a href="${escape(url)}"><picture><source media="(max-width: 900px)" srcset="${path}-mobile.svg"><img src="${path}.svg" width="50%" alt="${escape(title)}"></picture></a>`;
}

export function updateProfile(root, posts) {
  const readme = join(root, 'README.md');
  const current = readFileSync(readme, 'utf8');
  const from = current.indexOf(start);
  const to = current.indexOf(end);
  if (
    from < 0 ||
    to <= from ||
    from !== current.lastIndexOf(start) ||
    to !== current.lastIndexOf(end)
  ) {
    throw new Error('Expected a single marked Medium section in README.md');
  }
  // Adjacent 50% images must have no whitespace between them on GitHub.
  const section = [start, heading, posts.map(cardLink).join(''), ''].join('\n');
  const next = current.slice(0, from) + section + current.slice(to);

  const output = new Map([['header.svg', header()]]);
  for (const mobile of [false, true]) {
    cards(posts, mobile).forEach((svg, i) => {
      output.set(`${posts[i].id}${mobile ? '-mobile' : ''}.svg`, svg);
    });
  }

  const assets = join(root, 'assets', 'medium');
  mkdirSync(assets, { recursive: true });
  for (const [file, svg] of output) writeFileSync(join(assets, file), svg);
  if (current !== next) writeFileSync(readme, next);
  for (const file of readdirSync(assets)) {
    if (/^[0-9a-f]{6,32}(-mobile)?\.svg$/.test(file) && !output.has(file))
      unlinkSync(join(assets, file));
  }
}

if (import.meta.main) {
  const posts = await fetchPosts();
  updateProfile(join(import.meta.dirname, '..'), posts);
  console.log('Latest Medium posts:', posts.map((post) => post.id).join(', '));
}
