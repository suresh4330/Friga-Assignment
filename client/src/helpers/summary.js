import { changeSummary, statusLabels } from './labels.js';
import { duration, minutesBetween, when } from './time.js';

// The short text that "Copy summary" puts on the clipboard for the team chat.
export function incidentSummary(incident, suspects, now, address) {
  const { causeChange, causeNote } = incident;
  const resolved = incident.status === 'resolved';
  const time = duration(minutesBetween(incident.startedAt, incident.resolvedAt ?? now));
  const describe = (change) => `${change.title} (${changeSummary(change)}, ${when(change.deployedAt)})`;

  const lines = [
    `Sev ${incident.severity}: ${incident.title}`,
    `${incident.service.name}, ${statusLabels[incident.status].toLowerCase()}, ${resolved ? 'took' : 'running'} ${time} (since ${when(incident.startedAt)})`,
    `Lead: ${incident.lead.name}`,
  ];

  if (resolved) {
    lines.push(causeChange ? `Cause: ${describe(causeChange)}` : `Not caused by a change: ${causeNote}`);
  } else if (suspects.length === 0) {
    lines.push('No recent changes to check');
  } else {
    const [first, ...others] = suspects;
    lines.push(`Check first: ${describe(first.change)}, score ${first.score}`);
    if (others.length > 0) {
      lines.push(`Then: ${others.slice(0, 2).map((suspect) => `${suspect.change.title} (${suspect.score})`).join(', ')}`);
    }
  }

  return [...lines, address].join('\n');
}
