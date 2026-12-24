// Turns stored records, which point at each other by id, into the shapes in docs/api.md.
export function toPerson(db, id) {
  const person = db.users.find((user) => user.id === id);
  return { id: person.id, name: person.name };
}

function toServiceName(db, id) {
  const service = db.services.find((item) => item.id === id);
  return { id: service.id, name: service.name };
}

export function toService(db, service) {
  return {
    id: service.id,
    name: service.name,
    description: service.description,
    owners: service.ownerIds.map((id) => toPerson(db, id)),
    dependsOn: service.dependsOnIds.map((id) => toServiceName(db, id)),
  };
}

export function toChange(db, id) {
  const { serviceId, createdById, ...change } = db.changes.find((item) => item.id === id);
  return { ...change, service: toServiceName(db, serviceId), createdBy: toPerson(db, createdById) };
}

export function toIncident(db, incident) {
  return {
    id: incident.id,
    title: incident.title,
    service: toServiceName(db, incident.serviceId),
    severity: incident.severity,
    status: incident.status,
    lead: toPerson(db, incident.leadId),
    startedAt: incident.startedAt,
    resolvedAt: incident.resolvedAt,
    causeChange: incident.causeChangeId ? toChange(db, incident.causeChangeId) : null,
    causeNote: incident.causeNote,
    timeline: incident.timeline.map(({ byId, ...entry }) => ({ ...entry, by: toPerson(db, byId) })),
  };
}
