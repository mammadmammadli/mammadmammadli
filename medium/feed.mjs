import { DOMParser } from '@xmldom/xmldom';

const feeds = ['https://medium.com/feed/@mammadmammadli', 'https://mammadmammadli.medium.com/feed'];

function field(node, tag) {
  return node.getElementsByTagName(tag)[0]?.textContent.trim() ?? '';
}

// RSS omits Medium's read time. Allow 250 words per minute and 12 seconds per illustration.
function readingMinutes(html) {
  if (!html) return null;
  const words = html
    .replace(/<[^>]+>/g, ' ')
    .trim()
    .split(/\s+/).length;
  const images = html.match(/<img\b(?![^>]*\/_\/stat\?)/gi)?.length ?? 0;
  return Math.ceil(words / 250 + images / 5);
}

function story(item) {
  const guid = field(item, 'guid');
  const id = /^https:\/\/medium\.com\/p\/([0-9a-f]{6,32})$/.exec(guid)?.[1];
  const title = field(item, 'title').replace(/\s+/g, ' ');
  const published = Date.parse(field(item, 'pubDate'));
  if (!id || !title || !Number.isFinite(published)) throw new Error('Incomplete Medium story');

  // Keep publication URLs, but use the permanent Medium link for custom domains.
  const link = field(item, 'link').split(/[?#]/)[0];
  const url =
    /^https:\/\/(?:[\w-]+\.)?medium\.com\/[\w%./-]+$/.test(link) && link.endsWith(id) ? link : guid;
  return { id, title, url, published, minutes: readingMinutes(field(item, 'content:encoded')) };
}

export function latestPosts(xml) {
  if (/<!DOCTYPE/i.test(xml)) throw new Error('Unexpected document type');
  const doc = new DOMParser({
    onError: (_, message) => {
      throw new Error(message);
    },
  }).parseFromString(xml, 'application/xml');
  const channel = doc.getElementsByTagName('channel')[0];
  if (
    !channel ||
    !/^https:\/\/(?:medium\.com\/@mammadmammadli|mammadmammadli\.medium\.com)\/?(?:\?|$)/.test(
      field(channel, 'link'),
    )
  ) {
    throw new Error('Unexpected Medium feed');
  }

  const posts = Array.from(channel.getElementsByTagName('item'), story).sort(
    (a, b) => b.published - a.published,
  );
  const unique = posts.filter((post, i) => posts.findIndex((other) => other.id === post.id) === i);
  if (unique.length < 2) throw new Error('Expected at least two distinct Medium posts');
  return unique.slice(0, 2);
}

export async function fetchPosts(request = fetch) {
  const errors = [];
  for (const url of feeds) {
    try {
      const response = await request(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; BakuNoir/1.0; +https://github.com/mammadmammadli/mammadmammadli)',
        },
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status} fetching ${url}`);
      return latestPosts(await response.text());
    } catch (error) {
      errors.push(error);
    }
  }
  throw new AggregateError(errors, 'Could not refresh Medium posts');
}
