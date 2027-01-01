import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { summarize } from './activity.mjs';
import { makeScene } from './scene.mjs';
import { banner, gif, png } from './encode.mjs';
import { validate, loadCalendar } from './calendar.mjs';

const file = (path) => new URL(path, import.meta.url);
const snapshot = validate(JSON.parse(readFileSync(file('snapshot.json'), 'utf8')));
const refresh = process.argv.includes('--refresh');
const data = refresh ? await loadCalendar(snapshot.login, process.env.GITHUB_TOKEN) : snapshot;
if (refresh && !data.total && snapshot.total > 0)
  throw new Error('The returned calendar is empty. Keeping the previous banner.');

if (refresh) data.stats = summarize(data.days);

mkdirSync(file('../assets/'), { recursive: true });
for (const mode of ['weekday', 'weekend']) {
  const scene = banner(data, mode, makeScene(data, mode));
  const path = '../assets/baku-' + mode;
  writeFileSync(file(path + '.png'), png(scene));
  const animation = gif(scene);
  writeFileSync(file(path + '.gif'), animation);
  console.log('Verified', mode, animation.length, 'bytes for', data.total, 'contributions.');
}
