import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { summarize } from './activity.mjs';
import { makeScene } from './scene.mjs';
import { gif, png } from './encode.mjs';
import { validate, loadCalendar } from './calendar.mjs';

const file = (path) => new URL(path, import.meta.url);
const snapshot = validate(JSON.parse(readFileSync(file('snapshot.json'), 'utf8')));
const refresh = process.argv.includes('--refresh');
const data = refresh ? await loadCalendar(snapshot.login, process.env.GITHUB_TOKEN) : snapshot;
if (refresh && !data.total && snapshot.total > 0)
  throw new Error('The returned calendar is empty. Keeping the previous banner.');

if (refresh) data.stats = summarize(data.days);
const draw = makeScene(data);
const animation = gif(draw),
  poster = png(draw);
mkdirSync(file('../assets/'), { recursive: true });
writeFileSync(file('../assets/baku-noir.gif'), animation);
writeFileSync(file('../assets/baku-noir.png'), poster);
console.log(
  'Rendered and verified ' +
    data.total.toLocaleString('en-US') +
    ' contributions for ' +
    data.login +
    '.',
);
