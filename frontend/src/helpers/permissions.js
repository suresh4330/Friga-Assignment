// Used only to decide what to show. The server checks the same rules again on every request.
export function canEditService(user, service) {
  return user.role === 'admin' || service.owners.some((owner) => owner.id === user.id);
}

export function canChangeIncident(user, incident) {
  return user.role === 'admin' || incident.lead.id === user.id;
}
