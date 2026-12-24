import { z } from 'zod';
import { idOf, isId } from '../helpers/ids.js';
import { oneAtATime } from '../helpers/oneAtATime.js';
import { parse } from '../helpers/parse.js';
import { toChange } from '../helpers/shapes.js';
import Change, { CHANGE_TYPES, TEST_RESULTS } from '../models/Change.js';
import Service from '../models/Service.js';
import { refuseUnlessOwner } from './services.js';

const SERVICE = 'Pick a service.';
const TYPE = 'Pick a type.';
const TITLE = 'Say what changed.';
const TIME = 'Add a day and a time like 13:40.';
const FUTURE = 'That’s in the future.';
const TESTS = 'Pick a test result.';
const LINES = 'Use a whole number.';
const LINK = 'Start the link with https://';

// The client turns the link into something to click, so "javascript:" must never get in.
const isWebLink = (url) => /^https?:\/\/\S+$/i.test(url);

const changeSchema = z.object({
  serviceId: idOf(Service, SERVICE),
  type: z.enum(CHANGE_TYPES, TYPE),
  title: z.string(TITLE).trim().min(1, TITLE).max(140, TITLE),
  deployedAt: z.iso
    .datetime(TIME)
    .transform((time) => new Date(time))
    .refine((time) => time <= new Date(), FUTURE),
  tests: z.enum(TEST_RESULTS, TESTS),
  linesChanged: z.int(LINES).min(0, LINES),
  url: z.string(LINK).trim().refine((url) => url === '' || isWebLink(url), LINK).default(''),
});

// `serviceId` is optional, and comes from the address, so it can be anything.
export async function listChanges(serviceId) {
  if (serviceId && !isId(serviceId)) return [];

  const changes = await Change.find(serviceId ? { service: serviceId } : {})
    .sort({ deployedAt: -1, _id: -1 })
    .populate('service createdBy', 'name');
  return changes.map(toChange);
}

export function createChange(user, body) {
  return oneAtATime(async () => {
    // The service is in the body, so here the body is checked before the permission.
    const { serviceId, ...details } = await parse(changeSchema, body);
    const service = await Service.findById(serviceId);
    refuseUnlessOwner(user, service, 'log its changes');

    const change = await Change.create({ ...details, service: serviceId, createdBy: user.id });
    return toChange(await change.populate('service createdBy', 'name'));
  });
}
