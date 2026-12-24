import { newId } from './database.js';
import { checkFields, refuse } from './errors.js';
import { toService } from './shapes.js';

export function listServices({ db }) {
  const services = db.services.map((service) => toService(db, service)).sort((a, b) => a.name.localeCompare(b.name));
  return { status: 200, data: { services } };
}

export function getService({ db, id }) {
  return { status: 200, data: { service: toService(db, findService(db, id)) } };
}

export function createService({ db, user, body }) {
  const service = {
    id: newId(),
    name: (body.name ?? '').trim(),
    description: (body.description ?? '').trim(),
    ownerIds: [...new Set([user.id, ...(body.ownerIds ?? [])])],
    dependsOnIds: body.dependsOnIds ?? [],
  };
  checkService(db, service);
  db.services.push(service);
  return { status: 201, data: { service: toService(db, service) } };
}

export function updateService({ db, user, id, body }) {
  const service = findService(db, id);
  refuseUnlessOwner(user, service, 'edit it');

  const updated = { ...service, ...body, id };
  updated.name = updated.name.trim();
  updated.description = updated.description.trim();
  checkService(db, updated);
  Object.assign(service, updated);
  return { status: 200, data: { service: toService(db, service) } };
}

export function deleteService({ db, user, id }) {
  const service = findService(db, id);
  refuseUnlessOwner(user, service, 'delete it');

  const changes = db.changes.filter((change) => change.serviceId === id).length;
  const incidents = db.incidents.filter((incident) => incident.serviceId === id).length;
  const usedBy = db.services.filter((item) => item.dependsOnIds.includes(id));

  const reasons = [];
  if (changes > 0) reasons.push(changes === 1 ? '1 change logged' : `${changes} changes logged`);
  if (incidents > 0) reasons.push(incidents === 1 ? '1 incident recorded' : `${incidents} incidents recorded`);
  usedBy.forEach((item) => reasons.push(`${item.name} depends on it`));
  if (reasons.length > 0) refuse(409, 'service_in_use', `${service.name} can’t be deleted yet.`, { reasons });

  db.services = db.services.filter((item) => item.id !== id);
  return { status: 204 };
}

export function refuseUnlessOwner(user, service, action) {
  if (user.role === 'admin' || service.ownerIds.includes(user.id)) return;
  refuse(403, 'not_allowed', `Only an owner of ${service.name} or an admin can ${action}.`);
}

function findService(db, id) {
  const service = db.services.find((item) => item.id === id);
  if (!service) refuse(404, 'not_found', 'This service doesn’t exist.');
  return service;
}

function checkService(db, service) {
  const knownPerson = (id) => db.users.some((user) => user.id === id);
  const knownService = (id) => db.services.some((item) => item.id === id);

  checkFields({
    name: !service.name && 'Give it a name.',
    ownerIds:
      (service.ownerIds.length === 0 && 'Pick at least one owner.') ||
      (!service.ownerIds.every(knownPerson) && 'Pick people from the list.'),
    dependsOnIds:
      (service.dependsOnIds.includes(service.id) && 'A service can’t depend on itself.') ||
      (!service.dependsOnIds.every(knownService) && 'Pick services from the list.'),
  });

  const sameName = (item) => item.id !== service.id && item.name.toLowerCase() === service.name.toLowerCase();
  if (db.services.some(sameName)) {
    const message = `There’s already a service called ${service.name}.`;
    refuse(409, 'name_taken', message, { fields: { name: message } });
  }
}
