import test from 'node:test';
import assert from 'node:assert/strict';
import { latestPosts, fetchPosts } from './feed.mjs';

function rss(...items) {
  return `<rss xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel>
    <link>https://medium.com/@mammadmammadli?source=rss</link>
    ${items.join('')}
  </channel></rss>`;
}
function item(id, day, host = 'medium.com') {
  return `<item>
    <title><![CDATA[Code & <components>]]></title>
    <pubDate>2026-10-${day}T10:00:00Z</pubDate>
    <link>https://${host}/iomete/story-${id}?source=rss</link>
    <guid>https://medium.com/p/${id}</guid>
    <content:encoded><![CDATA[<p>${'word '.repeat(230)}</p><img src="https://medium.com/_/stat?event=view">]]></content:encoded>
  </item>`;
}
const oldest = item('aaaaaa', 10);
const first = item('bbbbbb', 20);
const next = item('cccccc', 30, 'elsewhere.example');

test('selects the latest two distinct posts by publication date and strips tracking', () => {
  const posts = latestPosts(rss(first, oldest, next, next));
  assert.deepEqual(
    posts.map((post) => post.url),
    ['https://medium.com/p/cccccc', 'https://medium.com/iomete/story-bbbbbb'],
  );
  assert.equal(posts[0].title, 'Code & <components>');
  assert.equal(posts[0].minutes, 1);
});

test('rejects incomplete or unrelated feeds instead of removing published cards', () => {
  assert.throws(() => latestPosts(rss(first, first)), /two distinct/);
  assert.throws(
    () => latestPosts(rss(first, oldest).replace('mammadmammadli', 'someone')),
    /Unexpected/,
  );
  assert.throws(() => latestPosts(rss(first, oldest).replace('p/bbbbbb', 'p/../bad')), /Incomplete/);
});

test('retries the alternate feed on an outage and reports failure if both fail', async () => {
  let attempts = 0;
  const posts = await fetchPosts(async () =>
    ++attempts === 1 ? new Response('', { status: 503 }) : new Response(rss(first, oldest)),
  );
  assert.equal(attempts, 2);
  assert.equal(posts[0].id, 'bbbbbb');
  await assert.rejects(
    fetchPosts(async () => new Response('<html/>')),
    /Could not refresh/,
  );
});
