// The dashboard numbers, for incidents resolved in the last 30 days.
import Incident from '../models/Incident.js';

const MINUTE = 60 * 1000;
const THIRTY_DAYS = 30 * 24 * 60 * MINUTE;

export async function getStats() {
  const resolved = await Incident.find({
    status: 'resolved',
    resolvedAt: { $gte: new Date(Date.now() - THIRTY_DAYS) },
  }).sort({ resolvedAt: 1, _id: 1 });

  const incidents = resolved.map(toResolvedIncident);
  const totalMinutes = incidents.reduce((sum, incident) => sum + incident.minutesToFix, 0);

  return {
    resolvedCount: incidents.length,
    averageMinutesToFix: incidents.length === 0 ? 0 : Math.round(totalMinutes / incidents.length),
    topSuspectHits: incidents.filter((incident) => incident.causeRank === 1).length,
    incidents,
  };
}

function toResolvedIncident(incident) {
  const { id, title, severity, startedAt, resolvedAt, causeChange } = incident;
  return {
    id,
    title,
    severity,
    resolvedAt,
    minutesToFix: Math.floor((resolvedAt - startedAt) / MINUTE),
    causedByChange: causeChange !== null,
    causeRank: findCauseRank(incident),
  };
}

// The cause's place in the saved ranking, starting at 1, or null if it isn't there.
function findCauseRank({ causeChange, suspectsAtResolve }) {
  const index = suspectsAtResolve.findIndex((suspect) => suspect.change.equals(causeChange));
  return index === -1 ? null : index + 1;
}
