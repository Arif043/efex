// What the pages say of the tokens the agents used, worked out of what the workspace kept (lib/usage.py). Nothing here draws.

// The last `count` days up to `today` ("2026-12-26"), each with its tokens, also those nothing was used on: a gap is a
// day too. days: as the workspace gives them, only those with answers.
export function daily(days, today, count) {
  const known = new Map(days.map((one) => [one.day, one]));
  const [year, month, date] = today.split("-").map(Number);
  return Array.from({ length: count }, (_, at) => {
    const day = new Date(Date.UTC(year, month - 1, date - (count - 1 - at))).toISOString().slice(0, 10);
    return { day, tokens: known.get(day)?.tokens || 0, usd: known.get(day)?.usd ?? null };
  });
}

// All of these rows together; usd stays null while none of them knows a price.
export function summed(rows) {
  const priced = rows.filter((row) => row.usd !== null && row.usd !== undefined);
  return { tokens: rows.reduce((all, row) => all + row.tokens, 0), cached: rows.reduce((all, row) => all + (row.cached || 0), 0),
    usd: priced.length ? priced.reduce((all, row) => all + row.usd, 0) : null };
}

// The limits to choose from, with the one that is set among them wherever it lies.
export const LIMITS = [0, 1e6, 2e6, 5e6, 1e7, 2e7, 5e7, 1e8];
export const limits = (set) => [...new Set([...LIMITS, set])].sort((a, b) => a - b);
