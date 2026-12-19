// Helpers for recurring transactions.
// Every date here is a UTC midnight, the same way transactions store their date.

const DAY_MS = 24 * 60 * 60 * 1000;

const utcDate = (y, m, d) => new Date(Date.UTC(y, m, d));
const daysInMonth = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();

// "2026-09-14" -> Date (UTC midnight). Returns null for anything invalid.
function parseDay(str) {
  if (typeof str !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
  const [y, m, d] = str.split("-").map(Number);
  const date = utcDate(y, m - 1, d);
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    return null;
  }
  return date;
}

const toDayString = (date) => date.toISOString().slice(0, 10);

// The occurrence after `current`. anchorDay is the day of the month the rule
// started on, so a rule that starts on the 31st returns to the 31st after a short month.
function nextOccurrence(current, frequency, anchorDay) {
  const y = current.getUTCFullYear();
  const m = current.getUTCMonth();

  if (frequency === "weekly") return new Date(current.getTime() + 7 * DAY_MS);

  if (frequency === "monthly") {
    const ny = m === 11 ? y + 1 : y;
    const nm = (m + 1) % 12;
    return utcDate(ny, nm, Math.min(anchorDay, daysInMonth(ny, nm)));
  }

  if (frequency === "yearly") {
    return utcDate(y + 1, m, Math.min(anchorDay, daysInMonth(y + 1, m)));
  }

  throw new Error(`Unknown frequency: ${frequency}`);
}

// The phone sends its own "today" so the day doesn't flip at midnight UTC.
// It is only trusted when it is within a day of the server's date.
function resolveToday(clientToday) {
  const now = new Date();
  const serverDay = utcDate(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  const client = parseDay(clientToday);
  if (client && Math.abs(client.getTime() - serverDay.getTime()) <= DAY_MS) {
    return client;
  }
  return serverDay;
}

module.exports = {
  DAY_MS,
  parseDay,
  toDayString,
  nextOccurrence,
  resolveToday,
};
