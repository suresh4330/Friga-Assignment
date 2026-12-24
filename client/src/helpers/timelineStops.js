// Builds the stops of the incident timeline, oldest first: suspects, then what happened since it broke.
import { clock, dayName, duration, minutesBetween, whenLabel } from './time.js';

const MAX_SUSPECTS = 4;

// Each stop is { id, tone, mark, tag, title, time, detail, href }. `tone` decides its colours:
// suspect, first, cause (changes) · started, past, now, ahead, resolved (the incident).
export function timelineStops(incident, suspects, now) {
  return [...suspectStops(incident, suspects), ...incidentStops(incident, now)];
}

function suspectStops(incident, suspects) {
  const cause = incident.causeChange;

  // With many suspects, show the best three (and the cause) and put the rest behind one "+9" stop.
  const limit = suspects.length > MAX_SUSPECTS ? MAX_SUSPECTS - 1 : MAX_SUSPECTS;
  const shown = suspects.filter((suspect, index) => index < limit || suspect.change.id === cause?.id);
  const hidden = suspects.filter((suspect) => !shown.includes(suspect));

  const stops = shown.map((suspect) => {
    const { change } = suspect;
    let tone = 'suspect';
    if (change.id === cause?.id) tone = 'cause';
    else if (incident.status !== 'resolved' && suspect.score === suspects[0].score) tone = 'first';
    return changeStop(incident, change, tone, suspects.indexOf(suspect) + 1);
  });

  // The cause can be a change that was never ranked. It still belongs in the story.
  if (cause && !suspects.some((suspect) => suspect.change.id === cause.id)) {
    stops.push(changeStop(incident, cause, 'cause', null));
  }
  stops.sort((a, b) => a.at.localeCompare(b.at));

  if (hidden.length > 0) {
    stops.unshift({
      id: 'more',
      tone: 'suspect',
      mark: `+${hidden.length}`,
      title: `${hidden.length} more ${hidden.length === 1 ? 'suspect' : 'suspects'}`,
      time: `Score ${hidden[0].score} or less`,
      detail: 'Listed below',
      href: '#other-suspects',
    });
  }
  return stops;
}

function changeStop(incident, change, tone, rank) {
  const tags = { first: 'Check first', cause: 'Caused it' };
  return {
    id: change.id,
    at: change.deployedAt,
    tone,
    mark: rank,
    tag: tags[tone],
    title: change.title,
    time: whenLabel(change.deployedAt),
    detail: `${duration(minutesBetween(change.deployedAt, incident.startedAt))} before`,
    href: rank ? `#suspect-${change.id}` : undefined,
  };
}

function incidentStops(incident, now) {
  const timeOf = (kind) => incident.timeline.find((entry) => entry.kind === kind)?.at;
  const event = (id, tone, title, at, detail) => ({
    id,
    tone,
    title,
    time: at ? clock(at) : '',
    detail: detail ?? (at && dayName(at) !== 'Today' ? dayName(at) : ''),
  });

  const minutes = minutesBetween(incident.startedAt, incident.resolvedAt ?? now);
  const started = event('started', 'started', 'Started', incident.startedAt);
  const opened = event('opened', 'past', 'Opened', timeOf('opened'));
  const nowStop = event('now', 'now', 'Now', now, `${duration(minutes)} so far`);
  const resolvedLater = event('resolved', 'ahead', 'Resolved');

  if (incident.status === 'open') {
    return [started, opened, nowStop, event('investigating', 'ahead', 'Investigating'), resolvedLater];
  }
  const investigating = event('investigating', 'past', 'Investigating', timeOf('investigating'));
  if (incident.status === 'investigating') return [started, opened, investigating, nowStop, resolvedLater];
  return [
    started,
    opened,
    investigating,
    event('resolved', 'resolved', 'Resolved', incident.resolvedAt, `Took ${duration(minutes)}`),
  ];
}
