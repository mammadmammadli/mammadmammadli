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

export function fromCalendar(login, calendar) {
  if (!Array.isArray(calendar?.weeks)) throw new Error('GitHub did not return any weeks');
  const rows = Array.from({ length: 7 }, () => Array(calendar.weeks.length).fill('.'));
  calendar.weeks.forEach(({ contributionDays }, i) => {
    for (const { weekday, contributionLevel } of contributionDays) {
      const level = levels.indexOf(contributionLevel);
      if (
        level < 0 ||
        !Number.isInteger(weekday) ||
        weekday < 0 ||
        weekday > 6 ||
        rows[weekday][i] !== '.'
      ) {
        throw new Error('Unrecognized or duplicate calendar day');
      }
      rows[weekday][i] = String(level);
    }
  });
  return validate({ login, total: calendar.totalContributions, rows: rows.map((r) => r.join('')) });
}

async function loadGraphQL(login, token, request = fetch) {
  if (!token) throw new Error('No token available for the API fallback.');
  const query = `query Calendar($login: String!) {
    user(login: $login) {
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks { contributionDays { weekday contributionLevel } }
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
  const days = [];
  for (const [td] of html.matchAll(/<td\b[^>]*>/gi)) {
    const date = td.match(/data-date="(\d{4}-\d{2}-\d{2})"/)?.[1];
    if (!date) continue;
    const level = td.match(/data-level="([0-4])"/)?.[1];
    if (level === undefined) throw new Error('Missing activity level');
    days.push([Date.parse(date + 'T00:00:00Z'), level]);
  }
  days.sort((a, b) => a[0] - b[0]);
  if (days.length < 364 || days.length > 378) throw new Error('Missing calendar dates');
  const start = new Date(days[0][0]).getUTCDay();
  const weeks = Math.ceil((start + days.length) / 7);
  const rows = Array.from({ length: 7 }, () => Array(weeks).fill('.'));
  days.forEach(([date, level], i) => {
    if (date !== days[0][0] + 86400000 * i) throw new Error('Invalid date or gap in calendar');
    rows[(start + i) % 7][Math.floor((start + i) / 7)] = level;
  });
  return validate({
    login,
    total: Number(value.replaceAll(',', '')),
    rows: rows.map((r) => r.join('')),
  });
}

export async function loadCalendar(login, token, request = fetch) {
  try {
    const response = await request(
      'https://github.com/users/' + encodeURIComponent(login) + '/contributions',
      {
        signal: AbortSignal.timeout(30000),
        redirect: 'error',
        headers: { Accept: 'text/html', 'User-Agent': 'baku-noir' },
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
