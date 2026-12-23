// What the drawings of the design system (charts.js) work out before they draw: the lines of a scale and the days of
// the last weeks. Nothing here draws.

// The lines of a scale from nothing to above the largest value: two to five steps, at round numbers.
export function scale(most) {
  if (!(most > 0)) return [0, 1];
  const rough = most / 4, ten = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((times) => times * ten).find((size) => size >= rough);
  return Array.from({ length: Math.ceil(most / step) + 1 }, (_, at) => at * step);
}

const midnight = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

// The last weeks as columns of seven days from Monday on: { date, count, ahead }. dates: the moments that are
// counted, as dates or as what a date is made of. ahead: a day still to come.
export function calendar(dates, weeks, now = new Date()) {
  const counts = new Map();
  for (const one of dates) {
    const day = midnight(new Date(one)).getTime();
    counts.set(day, (counts.get(day) || 0) + 1);
  }
  const today = midnight(now);
  const first = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7) - 7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, week) => Array.from({ length: 7 }, (__, day) => {
    const date = new Date(first.getFullYear(), first.getMonth(), first.getDate() + week * 7 + day);
    return { date, count: counts.get(date.getTime()) || 0, ahead: date > today };
  }));
}
