// Turns dates into the short texts the app shows. All in the reader's own time zone.
const DAY = 24 * 60 * 60 * 1000;

export function clock(date) {
  return new Date(date).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function daysAgo(date) {
  const startOfDay = (value) => new Date(value).setHours(0, 0, 0, 0);
  // Rounded, because a day is 23 or 25 hours long when the clocks change.
  return Math.round((startOfDay(Date.now()) - startOfDay(date)) / DAY);
}

// "14 Oct"
export function shortDate(date) {
  return new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

// "Today", "Yesterday" or "Fri 9 Oct"
export function dayName(date) {
  const days = daysAgo(date);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  const weekday = new Date(date).toLocaleDateString('en-GB', { weekday: 'short' });
  return `${weekday} ${shortDate(date)}`;
}

// "13:40", "yesterday 08:00" or "Fri 9 Oct, 16:20", for inside a sentence
export function when(date) {
  const days = daysAgo(date);
  if (days === 0) return clock(date);
  if (days === 1) return `yesterday ${clock(date)}`;
  return `${dayName(date)}, ${clock(date)}`;
}

// The same with a capital letter, for on its own
export function whenLabel(date) {
  const text = when(date);
  return text[0].toUpperCase() + text.slice(1);
}

// "13:40", "Yesterday" or "9 Oct", for narrow columns
export function whenShort(date) {
  const days = daysAgo(date);
  if (days === 0) return clock(date);
  if (days === 1) return 'Yesterday';
  return shortDate(date);
}

export function minutesBetween(from, to) {
  return Math.floor((new Date(to) - new Date(from)) / 60000);
}

// "20 min", "3 h 18 min", "30 h" or "5 days"
export function duration(minutes) {
  if (minutes < 1) return 'under 1 min';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours >= 48) return `${Math.round(minutes / 60 / 24)} days`;
  if (hours >= 6 || minutes % 60 === 0) return `${Math.round(minutes / 60)} h`;
  return `${hours} h ${minutes % 60} min`;
}

// Turns the value of a <TimeField> into a date. `day` is "today", "yesterday" or "other",
// and "other" goes with a `date` like "2026-10-09". Gives null if the time or the date is missing or wrong.
export function parseTime({ time, day, date }) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match || match[1] > 23 || match[2] > 59) return null;
  const result = day === 'other' ? new Date(`${date}T00:00`) : new Date();
  if (Number.isNaN(result.getTime())) return null;
  if (day === 'yesterday') result.setDate(result.getDate() - 1);
  result.setHours(match[1], match[2], 0, 0);
  return result.toISOString();
}

// Splits a list that is already sorted by date into days: [{ day: 'Today', items: [...] }]
export function groupByDay(items, dateOf) {
  const groups = [];
  for (const item of items) {
    const day = dayName(dateOf(item));
    if (groups.at(-1)?.day !== day) groups.push({ day, items: [] });
    groups.at(-1).items.push(item);
  }
  return groups;
}
