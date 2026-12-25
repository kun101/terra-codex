const fullDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'full', timeZone: 'UTC' });
const dayMs = 86400000;

// Calendar months are anchored to the same local day, clamped to month end.
function addMonths(start, count) {
  const date = new Date(start);
  const month = start.getMonth() + count;
  const lastDay = new Date(start.getFullYear(), month + 1, 0).getDate();
  date.setMonth(month, Math.min(start.getDate(), lastDay));
  return date;
}

// Match the storefront's English relative-time thresholds and rounding.
function elapsed(start, end) {
  const ms = end - start;
  if (Math.round(ms / 1000) < 45) return 'a few seconds';
  const minutes = Math.round(ms / 60000);
  if (minutes <= 1) return 'a minute';
  if (minutes < 45) return minutes + ' minutes';
  const hours = Math.round(ms / 3600000);
  if (hours <= 1) return 'an hour';
  if (hours < 22) return hours + ' hours';
  const days = Math.round(ms / dayMs);
  if (days <= 1) return 'a day';
  if (days < 26) return days + ' days';

  let whole = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth();
  if (addMonths(start, whole) > end) whole--;
  // Convert the remainder using the average month over a 400-year Gregorian cycle.
  const remainder = (end - addMonths(start, whole)) / dayMs;
  const months = whole + remainder * 4800 / 146097;
  if (Math.round(months) <= 1) return 'a month';
  if (Math.round(months) < 11) return Math.round(months) + ' months';
  const years = Math.round(months / 12);
  return years <= 1 ? 'a year' : years + ' years';
}

export function reviewDate(isoDay, now = new Date()) {
  // Review dates represent local midnight. Discount offset changes when
  // counting whole days of use across daylight saving boundaries.
  const date = new Date(isoDay + 'T00:00:00');
  const offset = (now.getTimezoneOffset() - date.getTimezoneOffset()) * 60000;
  return {
    label: fullDate.format(Date.parse(isoDay)),
    relative: date > now ? 'in ' + elapsed(now, date) : elapsed(date, now) + ' ago',
    days: Math.trunc((now - date - offset) / dayMs) || 0,
  };
}
