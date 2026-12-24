import Change from '../models/Change.js';
import Incident from '../models/Incident.js';
import Service from '../models/Service.js';
import { rankSuspects } from './suspects.js';

// The oldest a suspect can be, as in the last row of the timing points in suspects.js.
const OLDEST_SUSPECT = 48 * 60 * 60 * 1000;

// Gives a Map of incident id to its ranking, best match first. A resolved incident keeps the
// ranking saved with it; the others are ranked now, from one read of the services and changes.
// Call it inside oneAtATime(), so the services and the changes are from the same moment.
export async function loadRankings(incidents) {
  await Incident.populate(incidents, 'suspectsAtResolve.change');
  const rankings = new Map(incidents.map((incident) => [incident.id, incident.suspectsAtResolve]));

  const unresolved = incidents.filter((incident) => incident.status !== 'resolved');
  if (unresolved.length === 0) return rankings;

  // Only the 48 hours before each incident, so one old incident doesn't load a year of changes.
  const windows = unresolved.map(({ startedAt }) => ({
    deployedAt: { $gte: new Date(startedAt - OLDEST_SUSPECT), $lte: startedAt },
  }));
  const services = await Service.find();
  const changes = await Change.find({ $or: windows });

  for (const incident of unresolved) {
    rankings.set(incident.id, rankSuspects(incident, services, changes));
  }
  return rankings;
}
