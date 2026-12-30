import { fromISO, toISO } from "./periods";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const MODE_LABEL = {
  day: "By day",
  fourWeeks: "By week",
  week: "By week",
  month: "By month",
  year: "By year",
};

const addDays = (iso, n) => {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};

// Both ends included
export const daysBetween = (startISO, endISO) =>
  Math.round((fromISO(endISO) - fromISO(startISO)) / 86400000) + 1;

// How the bars are split for the period on screen
export function pickMode(period, startDate, endDate) {
  if (period === "daily" || period === "weekly") return "day";
  if (period === "monthly") return "fourWeeks";
  if (period === "yearly") return "month";

  // Custom range: the longer it is, the bigger the bars
  const span = daysBetween(startDate, endDate);
  if (span <= 7) return "day";
  if (span <= 31) return "week";
  if (span <= 366) return "month";
  return "year";
}

// -> [{ from, to, label, title }] where from/to are YYYY-MM-DD and both included
export function buildBuckets(mode, startDate, endDate, period) {
  const buckets = [];

  if (mode === "day") {
    for (let iso = startDate; iso <= endDate; iso = addDays(iso, 1)) {
      const d = fromISO(iso);
      buckets.push({
        from: iso,
        to: iso,
        label:
          period === "weekly"
            ? WEEKDAYS[d.getDay()]
            : `${d.getDate()} ${MONTHS[d.getMonth()]}`,
        title: `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`,
      });
    }
    return buckets;
  }

  if (mode === "fourWeeks") {
    const d = fromISO(startDate);
    const y = d.getFullYear();
    const m = d.getMonth();
    const last = new Date(y, m + 1, 0).getDate();
    [
      [1, 7],
      [8, 14],
      [15, 21],
      [22, last],
    ].forEach(([a, b]) => {
      buckets.push({
        from: toISO(new Date(y, m, a)),
        to: toISO(new Date(y, m, b)),
        label: `${a}–${b}`,
        title: `${a} – ${b} ${MONTHS[m]} ${y}`,
      });
    });
    return buckets;
  }

  if (mode === "week") {
    for (let from = startDate; from <= endDate; from = addDays(from, 7)) {
      const to = addDays(from, 6) > endDate ? endDate : addDays(from, 6);
      const f = fromISO(from);
      const t = fromISO(to);
      buckets.push({
        from,
        to,
        label: `${f.getDate()} ${MONTHS[f.getMonth()]}`,
        title:
          f.getMonth() === t.getMonth()
            ? `${f.getDate()} – ${t.getDate()} ${MONTHS[t.getMonth()]} ${t.getFullYear()}`
            : `${f.getDate()} ${MONTHS[f.getMonth()]} – ${t.getDate()} ${MONTHS[t.getMonth()]} ${t.getFullYear()}`,
      });
    }
    return buckets;
  }

  if (mode === "month") {
    const s = fromISO(startDate);
    const e = fromISO(endDate);
    const crossesYears = s.getFullYear() !== e.getFullYear();
    let y = s.getFullYear();
    let m = s.getMonth();
    while (
      y < e.getFullYear() ||
      (y === e.getFullYear() && m <= e.getMonth())
    ) {
      buckets.push({
        from: toISO(new Date(y, m, 1)),
        to: toISO(new Date(y, m + 1, 0)),
        label: crossesYears ? `${MONTHS[m]} ${String(y).slice(2)}` : MONTHS[m],
        title: `${MONTH_NAMES[m]} ${y}`,
      });
      m += 1;
      if (m === 12) {
        m = 0;
        y += 1;
      }
    }
    return buckets;
  }

  // year
  for (
    let y = fromISO(startDate).getFullYear();
    y <= fromISO(endDate).getFullYear();
    y += 1
  ) {
    buckets.push({
      from: `${y}-01-01`,
      to: `${y}-12-31`,
      label: String(y),
      title: String(y),
    });
  }
  return buckets;
}

// Adds each day's totals into the bucket it belongs to
export function fillBuckets(buckets, days) {
  return buckets.map((bucket) => {
    let income = 0;
    let outgoing = 0;
    days.forEach((d) => {
      if (d.date >= bucket.from && d.date <= bucket.to) {
        income += d.income;
        outgoing += d.outgoing;
      }
    });
    return { ...bucket, income, outgoing, net: income - outgoing };
  });
}
