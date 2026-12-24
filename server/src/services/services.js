import { z } from 'zod';
import { DUPLICATE_KEY, refuse } from '../helpers/errors.js';
import { idsOf, isId } from '../helpers/ids.js';
import { IGNORE_CAPITALS } from '../helpers/ignoreCapitals.js';
import { oneAtATime } from '../helpers/oneAtATime.js';
import { parse } from '../helpers/parse.js';
import { toService } from '../helpers/shapes.js';
import Change from '../models/Change.js';
import Incident from '../models/Incident.js';
import Service from '../models/Service.js';
import User from '../models/User.js';

const NAME = 'Give it a name.';
const DESCRIPTION = 'Use at most 200 characters.';
const OWNERS = 'Pick people from the list.';
const NO_OWNERS = 'Pick at least one owner.';
const DEPENDS_ON = 'Pick services from the list.';
const DEPENDS_ON_ITSELF = 'A service can’t depend on itself.';

const name = z.string(NAME).trim().min(1, NAME).max(60, NAME);
const description = z.string(DESCRIPTION).trim().max(200, DESCRIPTION);
const ownerIds = idsOf(User, OWNERS);
const dependsOnIds = idsOf(Service, DEPENDS_ON);

const createSchema = z.object({
  name,
  description: description.default(''),
  ownerIds: ownerIds.default([]),
  dependsOnIds: dependsOnIds.default([]),
});

// partial() makes every field optional: one that is left out stays as it is.
function editSchema(serviceId) {
  return z
    .object({
      name,
      description,
      ownerIds: ownerIds.refine((ids) => ids.length > 0, NO_OWNERS),
      dependsOnIds: dependsOnIds.refine((ids) => !ids.includes(serviceId), DEPENDS_ON_ITSELF),
    })
    .partial();
}

export async function listServices() {
  const services = await Service.find()
    .sort({ name: 1 })
    .collation(IGNORE_CAPITALS)
    .populate('owners dependsOn', 'name');
  return services.map(toService);
}

export async function getService(id) {
  const service = await findService(id);
  return toService(await service.populate('owners dependsOn', 'name'));
}

export function createService(user, body) {
  return oneAtATime(async () => {
    const input = await parse(createSchema, body);
    const service = new Service({
      name: input.name,
      description: input.description,
      owners: [...new Set([user.id, ...input.ownerIds])], // the creator is always an owner
      dependsOn: input.dependsOnIds,
    });
    return save(service);
  });
}

export function editService(user, id, body) {
  return oneAtATime(async () => {
    const service = await findService(id);
    refuseUnlessOwner(user, service, 'edit it');

    const input = await parse(editSchema(service.id), body);
    service.name = input.name ?? service.name;
    service.description = input.description ?? service.description;
    service.owners = input.ownerIds ?? service.owners;
    service.dependsOn = input.dependsOnIds ?? service.dependsOn;
    return save(service);
  });
}

export function deleteService(user, id) {
  return oneAtATime(async () => {
    const service = await findService(id);
    refuseUnlessOwner(user, service, 'delete it');

    const reasons = await reasonsToKeep(service);
    if (reasons.length > 0) {
      refuse(409, 'service_in_use', `${service.name} can’t be deleted yet.`, { reasons });
    }
    await service.deleteOne();
  });
}

// Also used for logging a change. `action` ends the sentence, such as "edit it".
export function refuseUnlessOwner(user, service, action) {
  const isOwner = service.owners.some((ownerId) => ownerId.equals(user.id));
  if (isOwner || user.role === 'admin') return;
  refuse(403, 'not_allowed', `Only an owner of ${service.name} or an admin can ${action}.`);
}

async function findService(id) {
  const service = isId(id) && (await Service.findById(id));
  if (!service) refuse(404, 'not_found', 'This service doesn’t exist.');
  return service;
}

async function save(service) {
  try {
    await service.save();
  } catch (err) {
    // The database decides if a name is taken, so there is no check of our own before saving.
    if (err.code !== DUPLICATE_KEY) throw err;
    const message = `There’s already a service called ${service.name}.`;
    refuse(409, 'name_taken', message, { fields: { name: message } });
  }
  return toService(await service.populate('owners dependsOn', 'name'));
}

// One line for each thing that still needs the service.
async function reasonsToKeep(service) {
  const changes = await Change.countDocuments({ service: service.id });
  const incidents = await Incident.countDocuments({ service: service.id });
  const usedBy = await Service.find({ dependsOn: service.id }).sort({ name: 1 }).collation(IGNORE_CAPITALS);

  const reasons = [];
  if (changes > 0) reasons.push(changes === 1 ? '1 change logged' : `${changes} changes logged`);
  if (incidents > 0) reasons.push(incidents === 1 ? '1 incident recorded' : `${incidents} incidents recorded`);
  for (const other of usedBy) reasons.push(`${other.name} depends on it`);
  return reasons;
}
