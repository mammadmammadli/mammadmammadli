const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];

export function validate(data) {
  const rows = data?.rows;
  if (!Number.isSafeInteger(data?.total) || data.total < 0)
    throw new Error('Invalid contribution total');
  if (
    !Array.isArray(rows) ||
    rows.length !== 7 ||
    !rows.every(
      (s) => typeof s === 'string' && /^[0-4.]{52,54}$/.test(s) && s.length === rows[0].length,
    )
  ) {
    throw new Error('Expected a year of calendar weeks');
  }
  if (rows.some((s) => s.slice(1, -1).includes('.')) || rows.join('').replaceAll('.', '').length < 364)
    throw new Error('Incomplete calendar');
  if (rows.some((r) => /[1-4]/.test(r)) !== data.total > 0)
    throw new Error('Inconsistent contribution total');
  return data;
}

const ONE_DAY = 86400000;

// The grid is week-major, while the public page lists all Sundays first.
// Normalize both sources before calculating any rolling windows.
function buildCalendar(login, total, days) {
  if (days.length < 364 || days.length > 378) throw new Error('Missing calendar dates');
  days.sort((a, b) => a.date.localeCompare(b.date));
  const first = Date.parse(days[0].date + 'T00:00:00Z');
  const offset = new Date(first).getUTCDay();
  const weeks = Math.ceil((offset + days.length) / 7);
  const rows = Array.from({ length: 7 }, () => Array(weeks).fill('.'));
  let sum = 0;
  days.forEach(({ date, level, count }, i) => {
    const time = Date.parse(date + 'T00:00:00Z');
    if (time !== first + i * ONE_DAY || new Date(time).toISOString().slice(0, 10) !== date)
      throw new Error('Invalid date or gap in calendar');
    if (!Number.isSafeInteger(count) || count < 0 || !levels[level] || (level === 0) !== (count === 0))
      throw new Error('Invalid daily contribution count or level');
    const cell = offset + i;
    rows[cell % 7][Math.floor(cell / 7)] = String(level);
    sum += count;
  });
  if (sum !== total) throw new Error('Contribution counts disagree with the calendar total');
  return validate({ login, total, rows: rows.map((r) => r.join('')), days });
}

export function fromCalendar(login, calendar) {
  if (!Array.isArray(calendar?.weeks)) throw new Error('GitHub did not return any weeks');
  const days = calendar.weeks.flatMap(({ contributionDays }) =>
    contributionDays.map(({ date, contributionLevel, contributionCount }) => ({
      date,
      level: levels.indexOf(contributionLevel),
      count: contributionCount,
    })),
  );
  return buildCalendar(login, calendar.totalContributions, days);
}

async function loadGraphQL(login, token, request = fetch) {
  if (!token) throw new Error('No token available for the API fallback.');
  const query = `query Calendar($login: String!) {
    user(login: $login) {
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionLevel contributionCount } }
        }
      }
    }
  }`;
  const response = await request('https://api.github.com/graphql', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
      'User-Agent': 'baku-noir',
    },
    body: JSON.stringify({ query, variables: { login } }),
  });
  if (!response.ok) throw new Error('GitHub returned HTTP ' + response.status);
  const result = await response.json();
  if (result.errors?.length || !result.data?.user)
    throw new Error('Could not read the contribution calendar. Check the login and token permissions.');
  return fromCalendar(login, result.data.user.contributionsCollection.contributionCalendar);
}

// Read the public grid shown on the profile, including aggregate private
// counts only when the owner has made those counts public. No cookies or token.
export function fromPublicCalendar(login, html) {
  const heading = html.match(
    /<h2\b[^>]*id="js-contribution-activity-description"[^>]*>([\s\S]*?)<\/h2>/i,
  )?.[1];
  const value = heading?.match(/([0-9,]+)\s+contributions?\b/i)?.[1];
  if (!value) throw new Error('Contribution heading unavailable');
  const counts = new Map();
  for (const [, id, text] of html.matchAll(
    /<tool-tip\b[^>]*\sfor="([^"]+)"[^>]*>\s*(No|[0-9,]+)\s+contributions?\s+on\b/gi,
  )) {
    if (counts.has(id)) throw new Error('Duplicate tooltip');
    counts.set(id, text.toLowerCase() === 'no' ? 0 : Number(text.replaceAll(',', '')));
  }
  const days = [];
  for (const [td] of html.matchAll(/<td\b[^>]*>/gi)) {
    const date = td.match(/data-date="(\d{4}-\d{2}-\d{2})"/)?.[1];
    if (!date) continue;
    const id = td.match(/\sid="([^"]+)"/)?.[1];
    const level = Number(td.match(/data-level="([0-4])"/)?.[1]);
    days.push({ date, level, count: counts.get(id) });
  }
  return buildCalendar(login, Number(value.replaceAll(',', '')), days);
}

export async function loadCalendar(login, token, request = fetch) {
  try {
    const response = await request(
      'https://github.com/users/' + encodeURIComponent(login) + '/contributions',
      {
        signal: AbortSignal.timeout(30000),
        redirect: 'error',
        headers: { Accept: 'text/html', 'Accept-Language': 'en-US', 'User-Agent': 'baku-noir' },
      },
    );
    if (!response.ok) throw new Error('Calendar returned HTTP ' + response.status);
    return fromPublicCalendar(login, await response.text());
  } catch (err) {
    if (!token) throw err;
    console.warn('Public calendar unavailable. Trying the GitHub GraphQL API.');
    return loadGraphQL(login, token, request);
  }
}
