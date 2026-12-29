// Everything the dashboard needs to know about "which period am I looking at".
// "anchor" is any date (YYYY-MM-DD) inside the period being shown.

const pad = (n) => String(n).padStart(2, "0");

export const toISO = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const fromISO = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const todayISO = () => toISO(new Date());

export const PERIODS = [
  { key: "daily", label: "Daily" },
  { key: "weekly", label: "Weekly" },
  { key: "monthly", label: "Monthly" },
  { key: "yearly", label: "Yearly" },
  { key: "custom", label: "Custom" },
];

const addDays = (iso, n) => {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};

// The Monday of the week that contains this date
const mondayOf = (iso) => {
  const d = fromISO(iso);
  const dow = d.getDay(); // 0 = Sunday
  d.setDate(d.getDate() - (dow === 0 ? 6 : dow - 1));
  return toISO(d);
};

const fmt = (iso, options) => fromISO(iso).toLocaleDateString("en-GB", options);
const short = (iso) => fmt(iso, { day: "numeric", month: "short" });
const shortYear = (iso) =>
  fmt(iso, { day: "numeric", month: "short", year: "numeric" });

function rangeLabel(start, end) {
  const s = fromISO(start);
  const e = fromISO(end);
  if (s.getFullYear() !== e.getFullYear())
    return `${shortYear(start)} – ${shortYear(end)}`;
  if (s.getMonth() !== e.getMonth())
    return `${short(start)} – ${shortYear(end)}`;
  return `${s.getDate()} – ${shortYear(end)}`;
}

// -> { startDate, endDate, label, sublabel, isCurrent }
export function getPeriodRange(period, anchor, custom = {}) {
  const today = todayISO();

  if (period === "daily") {
    const full = fmt(anchor, {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    const label =
      anchor === today
        ? "Today"
        : anchor === addDays(today, -1)
          ? "Yesterday"
          : full;
    return {
      startDate: anchor,
      endDate: anchor,
      label,
      sublabel: label === full ? "" : full,
      isCurrent: anchor === today,
    };
  }

  if (period === "weekly") {
    const start = mondayOf(anchor);
    const end = addDays(start, 6);
    const isCurrent = start === mondayOf(today);
    const text = rangeLabel(start, end);
    return {
      startDate: start,
      endDate: end,
      label: isCurrent ? "This week" : text,
      sublabel: isCurrent ? text : "",
      isCurrent,
    };
  }

  if (period === "monthly") {
    const d = fromISO(anchor);
    const start = toISO(new Date(d.getFullYear(), d.getMonth(), 1));
    const end = toISO(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    const text = fmt(start, { month: "long", year: "numeric" });
    const isCurrent = start.slice(0, 7) === today.slice(0, 7);
    return {
      startDate: start,
      endDate: end,
      label: isCurrent ? "This month" : text,
      sublabel: isCurrent ? text : "",
      isCurrent,
    };
  }

  if (period === "yearly") {
    const year = fromISO(anchor).getFullYear();
    const isCurrent = year === fromISO(today).getFullYear();
    return {
      startDate: `${year}-01-01`,
      endDate: `${year}-12-31`,
      label: isCurrent ? "This year" : String(year),
      sublabel: isCurrent ? String(year) : "",
      isCurrent,
    };
  }

  const hasRange = custom.startDate && custom.endDate;
  return {
    startDate: custom.startDate || "",
    endDate: custom.endDate || "",
    label: hasRange
      ? rangeLabel(custom.startDate, custom.endDate)
      : "Pick a date range",
    sublabel: "",
    isCurrent: false,
  };
}

// Move one day, week, month or year back (-1) or forward (+1)
export function shiftAnchor(period, anchor, direction) {
  if (period === "daily") return addDays(anchor, direction);
  if (period === "weekly") return addDays(anchor, 7 * direction);
  const d = fromISO(anchor);
  if (period === "monthly")
    return toISO(new Date(d.getFullYear(), d.getMonth() + direction, 1));
  if (period === "yearly")
    return toISO(new Date(d.getFullYear() + direction, 0, 1));
  return anchor;
}

// There is no point going forward into a period that hasn't started yet
export function canGoNext(period, anchor) {
  if (period === "custom") return false;
  return (
    getPeriodRange(period, shiftAnchor(period, anchor, 1)).startDate <=
    todayISO()
  );
}
