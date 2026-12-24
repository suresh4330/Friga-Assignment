import mongoose from 'mongoose';
import { beforeEach, describe, expect, test } from 'vitest';
import Change from '../src/models/Change.js';
import Incident from '../src/models/Incident.js';
import Service from '../src/models/Service.js';
import { useTestDatabase } from './helpers/database.js';
import { person, signIn } from './helpers/people.js';

useTestDatabase();

const UNKNOWN_ID = new mongoose.Types.ObjectId().toString();
// None of these is the id of a saved record.
const BAD_IDS = [UNKNOWN_ID, 'nonsense', 'twelve chars', '', 5, null, { $ne: null }, ['x']];

let maya; // an engineer who owns the services below
let daniel; // another engineer
let nora; // an admin

beforeEach(async () => {
  maya = await signIn('Maya Okafor');
  daniel = await signIn('Daniel Reyes');
  nora = await signIn('Nora Lindqvist', 'admin');
});

const create = (who, body) => who.browser.post('/api/services').send(body);
const edit = (who, service, body) => who.browser.patch(`/api/services/${service.id}`).send(body);
const remove = (who, service) => who.browser.delete(`/api/services/${service.id}`);
const read = async (service) => (await maya.browser.get(`/api/services/${service.id}`)).body.service;

// Creates a service that Maya owns.
async function addService(name, more) {
  return (await create(maya, { name, ...more })).body.service;
}

function addChanges(service, count) {
  const change = {
    service: service.id,
    type: 'deploy',
    title: 'Hide sold-out hotels',
    createdBy: maya.id,
    deployedAt: new Date(),
    tests: 'passed',
    linesChanged: 40,
  };
  return Change.create(Array(count).fill(change));
}

function addIncidents(service, count) {
  const incident = {
    title: 'Room search returns no hotels',
    service: service.id,
    severity: 1,
    lead: daniel.id,
    startedAt: new Date(),
  };
  return Incident.create(Array(count).fill(incident));
}

const invalid = (fields) => ({
  error: { code: 'invalid_input', message: 'Some details need fixing.', fields },
});
const notAllowed = (message) => ({ error: { code: 'not_allowed', message } });
const nameTaken = (name) => {
  const message = `There’s already a service called ${name}.`;
  return { error: { code: 'name_taken', message, fields: { name: message } } };
};
const inUse = (name, reasons) => ({
  error: { code: 'service_in_use', message: `${name} can’t be deleted yet.`, reasons },
});

describe('creating and reading', () => {
  test('the creator is always an owner, first and only once', async () => {
    const availability = await addService('Availability');
    const res = await create(maya, {
      name: ' Room Search ',
      description: ' Finds free rooms ',
      ownerIds: [daniel.id, maya.id, daniel.id],
      dependsOnIds: [availability.id, availability.id],
    });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      service: {
        id: expect.any(String),
        name: 'Room Search',
        description: 'Finds free rooms',
        owners: [person(maya), person(daniel)],
        dependsOn: [{ id: availability.id, name: 'Availability' }],
      },
    });
    expect(await read(res.body.service)).toEqual(res.body.service);
  });

  test('only the name is needed', async () => {
    const res = await create(daniel, { name: 'Email' });

    expect(res.status).toBe(201);
    expect(res.body.service).toEqual({
      id: expect.any(String),
      name: 'Email',
      description: '',
      owners: [person(daniel)],
      dependsOn: [],
    });
  });

  test('the list is sorted by name whatever the capitals', async () => {
    for (const name of ['Website', 'bookings', 'Availability']) await addService(name);

    const res = await daniel.browser.get('/api/services');
    expect(res.status).toBe(200);
    expect(res.body.services.map((service) => service.name)).toEqual(['Availability', 'bookings', 'Website']);
  });

  test('lists every bad field together, also an unknown id next to a missing name', async () => {
    const res = await create(maya, {
      description: 'x'.repeat(201),
      ownerIds: [UNKNOWN_ID],
      dependsOnIds: [UNKNOWN_ID],
    });

    expect(res.status).toBe(400);
    expect(res.body).toEqual(
      invalid({
        name: 'Give it a name.',
        description: 'Use at most 200 characters.',
        ownerIds: 'Pick people from the list.',
        dependsOnIds: 'Pick services from the list.',
      }),
    );
  });

  test('refuses names that are blank, too long or not text', async () => {
    for (const name of ['   ', 'x'.repeat(61), 5, null, { $ne: null }]) {
      const res = await create(maya, { name });
      expect(res.status).toBe(400);
      expect(res.body).toEqual(invalid({ name: 'Give it a name.' }));
    }
    expect((await create(maya, { name: 'x'.repeat(60) })).status).toBe(201);
  });

  test('refuses bad ids in both lists, also next to a good one', async () => {
    const email = await addService('Email');
    const problems = invalid({
      ownerIds: 'Pick people from the list.',
      dependsOnIds: 'Pick services from the list.',
    });

    for (const id of BAD_IDS) {
      const res = await create(maya, { name: 'Bookings', ownerIds: [maya.id, id], dependsOnIds: [email.id, id] });
      expect(res.status).toBe(400);
      expect(res.body).toEqual(problems);
    }
    for (const notAList of ['nonsense', { $ne: null }, null]) {
      const res = await create(maya, { name: 'Bookings', ownerIds: notAList, dependsOnIds: notAList });
      expect(res.status).toBe(400);
      expect(res.body).toEqual(problems);
    }
  });

  test('an unknown or nonsense id in the address is 404, for every method', async () => {
    const missing = { error: { code: 'not_found', message: 'This service doesn’t exist.' } };

    for (const id of [UNKNOWN_ID, 'nonsense', 'twelve chars', '%7B%22$ne%22:null%7D']) {
      const address = `/api/services/${id}`;
      const replies = [
        await maya.browser.get(address),
        await maya.browser.patch(address).send({ name: '' }),
        await maya.browser.delete(address),
      ];
      for (const res of replies) {
        expect(res.status).toBe(404);
        expect(res.body).toEqual(missing);
      }
    }
  });
});

test('an id the server can’t even read is 404 too', async () => {
  const res = await maya.browser.get('/api/services/%E0%A4%A');

  expect(res.status).toBe(404);
  expect(res.body).toEqual({
    error: { code: 'not_found', message: 'There is nothing at this address.' },
  });
});

describe('names', () => {
  test('that differ only in capitals clash, when creating and when editing', async () => {
    await addService('Room Search');
    const email = await addService('Email');

    const replies = [await create(daniel, { name: 'ROOM search' }), await edit(maya, email, { name: 'ROOM search' })];
    for (const res of replies) {
      expect(res.status).toBe(409);
      expect(res.body).toEqual(nameTaken('ROOM search'));
    }
    expect((await read(email)).name).toBe('Email');
  });

  test('clash when two are created at the same moment', async () => {
    const replies = await Promise.all([
      create(maya, { name: 'Room Search' }),
      create(daniel, { name: 'room search' }),
    ]);

    expect(replies.map((res) => res.status).sort()).toEqual([201, 409]);
    expect(await Service.countDocuments()).toBe(1);
  });

  test('are kept apart by the database itself, not only by the queue', async () => {
    const saves = await Promise.allSettled([
      Service.create({ name: 'Room Search' }),
      Service.create({ name: 'room search' }),
    ]);

    expect(saves.map((save) => save.status).sort()).toEqual(['fulfilled', 'rejected']);
  });

  test('a service can change the capitals in its own name', async () => {
    const email = await addService('email');
    const res = await edit(maya, email, { name: 'Email' });

    expect(res.status).toBe(200);
    expect(res.body.service.name).toBe('Email');
  });
});

describe('editing', () => {
  test('is only for an owner or an admin', async () => {
    const service = await addService('Room Search');

    // The body is bad too, but permission is checked first.
    const refused = await edit(daniel, service, { name: '' });
    expect(refused.status).toBe(403);
    expect(refused.body).toEqual(notAllowed('Only an owner of Room Search or an admin can edit it.'));
    expect(await read(service)).toEqual(service);

    expect((await edit(maya, service, { description: 'By an owner' })).status).toBe(200);
    expect((await edit(nora, service, { description: 'By an admin' })).status).toBe(200);
    expect((await read(service)).description).toBe('By an admin');
  });

  test('a field that is left out stays as it is', async () => {
    const email = await addService('Email');
    const service = await addService('Bookings', {
      description: 'Makes bookings',
      ownerIds: [daniel.id],
      dependsOnIds: [email.id],
    });

    const unchanged = await edit(maya, service, {});
    expect(unchanged.status).toBe(200);
    expect(unchanged.body).toEqual({ service });

    const renamed = await edit(maya, service, { name: 'Room Bookings' });
    expect(renamed.body).toEqual({ service: { ...service, name: 'Room Bookings' } });

    const emptied = await edit(maya, service, { description: '', dependsOnIds: [] });
    expect(emptied.body).toEqual({ service: { ...service, name: 'Room Bookings', description: '', dependsOn: [] } });
  });

  test('an owner can remove themselves, and is then refused at once', async () => {
    const service = await addService('Room Search', { ownerIds: [daniel.id] });

    const res = await edit(maya, service, { ownerIds: [daniel.id] });
    expect(res.status).toBe(200);
    expect(res.body.service.owners).toEqual([person(daniel)]);

    expect((await edit(maya, service, { description: 'Still here' })).status).toBe(403);
    expect((await remove(maya, service)).status).toBe(403);
  });

  test('two owners who remove each other at the same moment: only the first succeeds', async () => {
    const service = await addService('Room Search', { ownerIds: [daniel.id] });

    const replies = await Promise.all([
      edit(maya, service, { ownerIds: [maya.id] }),
      edit(daniel, service, { ownerIds: [daniel.id] }),
    ]);

    expect(replies.map((res) => res.status).sort()).toEqual([200, 403]);
  });

  test('the last owner can’t be removed', async () => {
    const service = await addService('Room Search');
    const res = await edit(maya, service, { ownerIds: [] });

    expect(res.status).toBe(400);
    expect(res.body).toEqual(invalid({ ownerIds: 'Pick at least one owner.' }));
    expect((await read(service)).owners).toEqual([person(maya)]);
  });

  test('a service can’t depend on itself', async () => {
    const service = await addService('Room Search');

    for (const id of [service.id, service.id.toUpperCase()]) {
      const res = await edit(maya, service, { dependsOnIds: [id] });
      expect(res.status).toBe(400);
      expect(res.body).toEqual(invalid({ dependsOnIds: 'A service can’t depend on itself.' }));
    }
  });

  test('two services may depend on each other', async () => {
    const bookings = await addService('Bookings');
    const rates = await addService('Room Rates', { dependsOnIds: [bookings.id] });

    const res = await edit(maya, bookings, { dependsOnIds: [rates.id] });
    expect(res.status).toBe(200);
    expect(res.body.service.dependsOn).toEqual([{ id: rates.id, name: 'Room Rates' }]);
    expect((await read(rates)).dependsOn).toEqual([{ id: bookings.id, name: 'Bookings' }]);
  });

  test('lists every bad field together', async () => {
    const service = await addService('Room Search');
    const res = await edit(maya, service, { name: '', ownerIds: [], dependsOnIds: [service.id] });

    expect(res.status).toBe(400);
    expect(res.body).toEqual(
      invalid({
        name: 'Give it a name.',
        ownerIds: 'Pick at least one owner.',
        dependsOnIds: 'A service can’t depend on itself.',
      }),
    );
  });
});

describe('deleting', () => {
  test('is only for an owner or an admin', async () => {
    const first = await addService('Room Search');
    const second = await addService('Email');

    const refused = await remove(daniel, first);
    expect(refused.status).toBe(403);
    expect(refused.body).toEqual(notAllowed('Only an owner of Room Search or an admin can delete it.'));

    const byOwner = await remove(maya, first);
    expect(byOwner.status).toBe(204);
    expect(byOwner.text).toBe('');
    expect((await remove(nora, second)).status).toBe(204);
    expect(await Service.countDocuments()).toBe(0);
  });

  test('is refused when a change is logged', async () => {
    const service = await addService('Room Search');
    await addChanges(service, 1);

    const res = await remove(maya, service);
    expect(res.status).toBe(409);
    expect(res.body).toEqual(inUse('Room Search', ['1 change logged']));
    expect(await read(service)).toEqual(service);
  });

  test('is refused when an incident is recorded', async () => {
    const service = await addService('Room Search');
    await addIncidents(service, 1);

    const res = await remove(maya, service);
    expect(res.status).toBe(409);
    expect(res.body).toEqual(inUse('Room Search', ['1 incident recorded']));
    expect(await read(service)).toEqual(service);
  });

  test('is refused when another service needs it, until it no longer does', async () => {
    const service = await addService('Room Search');
    const website = await addService('Website', { dependsOnIds: [service.id] });

    const res = await remove(maya, service);
    expect(res.status).toBe(409);
    expect(res.body).toEqual(inUse('Room Search', ['Website depends on it']));

    await edit(maya, website, { dependsOnIds: [] });
    expect((await remove(maya, service)).status).toBe(204);
  });

  test('gives every reason, one line each', async () => {
    const service = await addService('Room Search');
    const other = await addService('Email');
    await addService('Website', { dependsOnIds: [service.id] });
    await addService('Mobile App', { dependsOnIds: [service.id] });
    await addChanges(service, 3);
    await addIncidents(service, 2);
    await addChanges(other, 1); // belongs to another service, so it isn't counted

    const res = await remove(maya, service);
    expect(res.status).toBe(409);
    expect(res.body).toEqual(
      inUse('Room Search', [
        '3 changes logged',
        '2 incidents recorded',
        'Mobile App depends on it',
        'Website depends on it',
      ]),
    );
  });

  test('never leaves a new service depending on one that is gone', async () => {
    for (let i = 0; i < 20; i += 1) {
      const service = await addService(`Service ${i}`);
      // One each millisecond, so that some arrive while the delete is still checking.
      const add = async (delay) => {
        await new Promise((resolve) => setTimeout(resolve, delay));
        return create(maya, { name: `Needs ${i}-${delay}`, dependsOnIds: [service.id] });
      };

      const [removed, ...added] = await Promise.all([remove(maya, service), ...[0, 1, 2, 3, 4, 5].map(add)]);

      // Either the service went before any of them, or it had to stay for all of them.
      const statuses = [removed, ...added].map((res) => res.status);
      expect([
        [204, 400, 400, 400, 400, 400, 400],
        [409, 201, 201, 201, 201, 201, 201],
      ]).toContainEqual(statuses);
    }

    const services = await Service.find();
    const savedIds = services.map((service) => service.id);
    const neededIds = services.flatMap((service) => service.dependsOn.map(String));
    expect(savedIds).toEqual(expect.arrayContaining(neededIds));
  }, 30_000);
});
