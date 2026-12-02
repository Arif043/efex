// A schedule as people choose and read it. What starts an automation by the clock is kept as a cron expression
// of five fields (minute hour day month weekday, Sunday is 0); here the common ones are made from a choice,
// and read back as words. Everything else is shown as it is written.
export const PRESETS = ["hourly", "daily", "weekdays", "weekly", "custom"];
const DAYS = ["su", "mo", "tu", "we", "th", "fr", "sa"];  // as cron counts them
const clock = (hour, minute) => `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

// The expression for a choice: { preset, time: "09:00", day: 0-6, custom: "…" }.
export function cronOf({ preset, time = "09:00", day = 1, custom = "" }) {
  const [hour, minute] = (time || "09:00").split(":").map(Number);
  if (preset === "custom") return custom.trim().replace(/\s+/g, " ");
  if (preset === "hourly") return "0 * * * *";
  return `${minute} ${hour} * * ${{ daily: "*", weekdays: "1-5", weekly: String(day) }[preset]}`;
}

// The days of a weekday field as words; nothing for every day.
function daysOf(field, t) {
  if (field === "*") return "";
  if (field === "1-5" || field === "1,2,3,4,5") return t("Weekdays");
  return field.split(",").map((day) => t(DAYS[Number(day)])).join(", ");
}

// "Daily 08:00", "Weekdays 09:00", "mo, th 07:30", "Hourly", "every 30 min"; any other expression as written.
export function described(cron, t) {
  const [minute, hour, day, month, weekday] = cron.split(" ");
  const plain = (field) => /^\d+$/.test(field);
  if (day !== "*" || month !== "*" || !/^(\*|1-5|[0-6](,[0-6])*)$/.test(weekday)) return cron;
  if (plain(minute) && plain(hour)) return `${daysOf(weekday, t) || t("Daily")} ${clock(hour, minute)}`;
  if (weekday !== "*") return cron;
  if (plain(minute) && hour === "*") return minute === "0" ? t("Hourly") : `${t("Hourly")} :${minute.padStart(2, "0")}`;
  const often = /^\*\/(\d+) \* /.exec(cron) || /^0 \*\/(\d+) /.exec(cron);
  return often ? `${t("every")} ${often[1]} ${cron.startsWith("*/") ? "min" : "h"}` : cron;
}
