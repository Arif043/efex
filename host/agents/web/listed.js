// What a list of kept chats says beside their names: the days they fall into, when each was last used, and how it
// stands. No drawing here, so it is tried without a page (tests/js/listed.test.mjs).
const day = (date, back = 0) => new Date(date.getFullYear(), date.getMonth(), date.getDate() - back).getTime();
const gone = (date, now) => Math.round((day(now) - day(date)) / 86400000);  // days since, by the calendar

// The chats by the day they were last used, in the order they came: today, yesterday, the days of the week before
// that, everything earlier. A group nothing falls into is left out.
export function days(chats, now = new Date()) {
  const groups = [["Today", 0], ["Yesterday", 1], ["Last 7 days", 6], ["Earlier", Infinity]].map(([name, back]) => ({ name, back, chats: [] }));
  for (const kept of chats) groups.find((group) => gone(new Date(kept.changed), now) <= group.back).chats.push(kept);
  return groups.filter((group) => group.chats.length).map(({ name, chats: held }) => ({ name, chats: held }));
}

// When a chat was last used, as short as its day allows: the time today, "yesterday" with the time, the weekday with
// the time in the week before, else the date. named: false under a heading that says the day already.
export function when(changed, locale, now = new Date(), named = true) {
  const date = new Date(changed), back = gone(date, now);
  const time = new Intl.DateTimeFormat(locale, { timeStyle: "short" }).format(date);
  if (back <= 0 || (back === 1 && !named)) return time;
  if (back > 6) return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date);
  const said = back === 1 ? new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-1, "day") : new Intl.DateTimeFormat(locale, { weekday: "short" }).format(date);
  return `${said.charAt(0).toLocaleUpperCase(locale)}${said.slice(1)}, ${time}`;
}

// How a chat stands, if there is something to say: it waits for the person, its answer is coming (on the server, or
// in this page: live), or its last answer did not get through.
export function stand(kept, live = false) {
  if (kept.state === "waiting") return "waiting";
  return kept.running || live ? "working" : kept.state === "failed" ? "failed" : "";
}
