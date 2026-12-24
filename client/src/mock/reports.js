// The activity feed and the dashboard numbers. Both are built from the other records.
import { minutesBetween } from '../helpers/time.js';
import { toPerson } from './shapes.js';

const changeText = {
  deploy: (service) => `deployed ${service}`,
  config: (service) => `changed config on ${service}`,
  migration: (service) => `ran a migration on ${service}`,
};

export function listActivity({ db, query }) {
  const serviceId = query.get('service');
  const wanted = (item) => !serviceId || item.serviceId === serviceId;

  const fromChanges = db.changes.filter(wanted).map((change) => ({
    id: change.id,
    at: change.deployedAt,
    kind: change.type,
    by: toPerson(db, change.createdById),
    text: changeText[change.type](db.services.find((service) => service.id === change.serviceId).name),
    title: change.title,
    incidentId: null,
  }));

  const fromIncidents = db.incidents.filter(wanted).flatMap((incident) =>
    incident.timeline
      .map((entry, index) => ({
        id: `${incident.id}-${index}`,
        at: entry.at,
        kind: entry.kind,
        by: toPerson(db, entry.byId),
        text: entry.text,
        title: incident.title,
        incidentId: incident.id,
      }))
      .filter((entry) => entry.kind !== 'note'),
  );

  const activity = [...fromChanges, ...fromIncidents].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 50);
  return { status: 200, data: { activity } };
}

export function getStats({ db }) {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const incidents = db.incidents
    .filter((incident) => incident.status === 'resolved' && incident.resolvedAt >= thirtyDaysAgo)
    .sort((a, b) => a.resolvedAt.localeCompare(b.resolvedAt))
    .map((incident) => {
      const place = incident.suspects.findIndex((suspect) => suspect.changeId === incident.causeChangeId);
      return {
        id: incident.id,
        title: incident.title,
        severity: incident.severity,
        resolvedAt: incident.resolvedAt,
        minutesToFix: minutesBetween(incident.startedAt, incident.resolvedAt),
        causedByChange: incident.causeChangeId !== null,
        causeRank: place === -1 ? null : place + 1,
      };
    });

  const totalMinutes = incidents.reduce((sum, incident) => sum + incident.minutesToFix, 0);
  return {
    status: 200,
    data: {
      resolvedCount: incidents.length,
      averageMinutesToFix: incidents.length === 0 ? 0 : Math.round(totalMinutes / incidents.length),
      topSuspectHits: incidents.filter((incident) => incident.causeRank === 1).length,
      incidents,
    },
  };
}
