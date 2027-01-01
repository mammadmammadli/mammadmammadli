// Consider the last 365 dates, excluding any extra days in the grid's
// first week. Grid positions still count from the first visible Sunday.
export function summarize(days) {
  const offset = new Date(days[0].date + 'T00:00:00Z').getUTCDay();
  const recent = days.slice(-30).map((day) => day.count);
  const monthly = recent.reduce((sum, n) => sum + n, 0);
  let streak = null;
  let peak = null;
  let length = 0;
  for (let i = Math.max(0, days.length - 365); i < days.length; i++) {
    const { date, count } = days[i];
    if (!count) {
      length = 0;
      continue;
    }
    // A tie keeps the earlier date, so the highlights remain stable.
    if (!peak || count > peak.count) peak = { date, count, cell: offset + i };
    length++;
    if (!streak || length > streak.length) {
      const start = i - length + 1;
      streak = { first: days[start].date, last: date, cell: offset + start, length };
    }
  }
  return { recent, monthly, streak, peak };
}
