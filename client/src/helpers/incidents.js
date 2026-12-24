// The worst incident a service has right now, or undefined.
export function currentIncident(incidents, serviceId) {
  return incidents
    .filter((incident) => incident.service.id === serviceId && incident.status !== 'resolved')
    .sort((a, b) => a.severity - b.severity)[0];
}
