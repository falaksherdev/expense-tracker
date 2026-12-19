const pad = (n) => String(n).padStart(2, "0");

// A Date -> "YYYY-MM-DD" using the phone's own calendar day
export const toISODate = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const todayISO = () => toISODate(new Date());

// Quick ranges shown as chips. "Custom" is handled by DateRangeButton.
export const PRESETS = [
  { key: "all", label: "All time" },
  { key: "today", label: "Today" },
  { key: "last7", label: "Last 7 days" },
  { key: "last30", label: "Last 30 days" },
  { key: "thisMonth", label: "This month" },
  { key: "lastMonth", label: "Last month" },
  { key: "thisYear", label: "This year" },
  { key: "lastYear", label: "Last year" },
];

export function rangeForPreset(key, now = new Date()) {
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();

  switch (key) {
    case "today":
      return { startDate: toISODate(now), endDate: toISODate(now) };
    case "last7":
      return {
        startDate: toISODate(new Date(y, m, d - 6)),
        endDate: toISODate(now),
      };
    case "last30":
      return {
        startDate: toISODate(new Date(y, m, d - 29)),
        endDate: toISODate(now),
      };
    case "thisMonth":
      return {
        startDate: toISODate(new Date(y, m, 1)),
        endDate: toISODate(now),
      };
    case "lastMonth":
      return {
        startDate: toISODate(new Date(y, m - 1, 1)),
        endDate: toISODate(new Date(y, m, 0)),
      };
    case "thisYear":
      return {
        startDate: toISODate(new Date(y, 0, 1)),
        endDate: toISODate(now),
      };
    case "lastYear":
      return {
        startDate: toISODate(new Date(y - 1, 0, 1)),
        endDate: toISODate(new Date(y - 1, 11, 31)),
      };
    default:
      return { startDate: "", endDate: "" };
  }
}

// Transactions are stored as UTC midnight, so format them in UTC.
// Without this, phones west of UTC would show the day before.
export function formatDay(value, options = { day: "2-digit", month: "short" }) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-PK", {
    ...options,
    timeZone: "UTC",
  });
}
