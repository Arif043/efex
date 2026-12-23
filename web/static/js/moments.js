// Moments and spans as people say them, in the reader's language: "Today, 10:15", "3 min".
import { daysBetween } from "./backup-figures.js";
import { language } from "./texts.js";

const moment = new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" });
const clock = new Intl.DateTimeFormat(language, { timeStyle: "short" });
const ago = new Intl.RelativeTimeFormat(language, { numeric: "auto" });
const unit = (name) => new Intl.NumberFormat(language, { style: "unit", unit: name, unitDisplay: "short" });
const UNITS = { second: unit("second"), minute: unit("minute"), hour: unit("hour") };
const capital = (word) => word.charAt(0).toLocaleUpperCase(language) + word.slice(1);

// A moment as one says it: "Today, 10:15", and by its date once it is longer ago than a day.
export function when(made, now = new Date()) {
  const date = new Date(made), past = daysBetween(date, now);
  return past === 0 || past === 1 ? `${capital(ago.format(-past, "day"))}, ${clock.format(date)}` : moment.format(date);
}

// A moment by its date and time, whenever it was.
export const dated = (made) => moment.format(new Date(made));

// A span of seconds as one says it: "45 s", "3 min", "1 h 5 min".
export function lasted(seconds) {
  if (seconds < 60) return UNITS.second.format(seconds);
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return UNITS.minute.format(minutes);
  return [UNITS.hour.format(Math.floor(minutes / 60)), minutes % 60 ? UNITS.minute.format(minutes % 60) : ""].filter(Boolean).join(" ");
}
