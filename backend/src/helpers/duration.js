// "20 min", "3 h 18 min", "30 h" or "5 days". Same wording as the client's duration().
export function duration(minutes) {
  if (minutes < 1) return 'under 1 min';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours >= 48) return `${Math.round(minutes / 60 / 24)} days`;
  if (hours >= 6 || minutes % 60 === 0) return `${Math.round(minutes / 60)} h`;
  return `${hours} h ${minutes % 60} min`;
}
