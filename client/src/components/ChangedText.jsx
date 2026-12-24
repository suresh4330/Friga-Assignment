import { minutesBetween, whenShort } from '../helpers/time.js';

// "Changed 13:40" under a service on the map, in blue when it was recent.
export default function ChangedText({ date }) {
  if (!date) return <small>No changes yet</small>;
  const recent = minutesBetween(date, Date.now()) <= 48 * 60;
  return <small className={recent ? 'changed-recently' : undefined}>Changed {whenShort(date).replace('Yesterday', 'yesterday')}</small>;
}
