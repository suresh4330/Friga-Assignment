// Turns saved records into the shapes in docs/api.md.
// Linked records must be loaded first, with populate(), because the shapes show their names.
export function toPerson({ id, name }) {
  return { id, name };
}

function toServiceName({ id, name }) {
  return { id, name };
}

export function toService({ id, name, description, owners, dependsOn }) {
  return {
    id,
    name,
    description,
    owners: owners.map(toPerson),
    dependsOn: dependsOn.map(toServiceName),
  };
}

export function toChange({ id, type, title, service, createdBy, deployedAt, tests, linesChanged, url }) {
  return {
    id,
    type,
    title,
    service: toServiceName(service),
    createdBy: toPerson(createdBy),
    deployedAt,
    tests,
    linesChanged,
    url,
  };
}

// An incident as it is in the list, without its timeline.
export function toIncidentSummary(incident) {
  const { id, title, service, severity, status, lead, startedAt, resolvedAt, causeChange, causeNote } = incident;
  return {
    id,
    title,
    service: toServiceName(service),
    severity,
    status,
    lead: toPerson(lead),
    startedAt,
    resolvedAt,
    causeChange: causeChange && toChange(causeChange),
    causeNote,
  };
}

export function toIncident(incident) {
  const timeline = incident.timeline.map(({ at, by, kind, text }) => ({ at, by: toPerson(by), kind, text }));
  return { ...toIncidentSummary(incident), timeline };
}
