import mongoose from 'mongoose';
import { beforeEach, describe, expect, test } from 'vitest';
import Change from '../src/models/Change.js';
import Service from '../src/models/Service.js';
import { useTestDatabase } from './helpers/database.js';
import { person, signIn } from './helpers/people.js';

useTestDatabase();

const UNKNOWN_ID = new mongoose.Types.ObjectId().toString();
const MINUTE = 60 * 1000;

let maya; // an engineer who owns Room Search
let daniel; // another engineer
let search;

beforeEach(async () => {
  maya = await signIn('Maya Okafor');
  daniel = await signIn('Daniel Reyes');
  search = await addService('Room Search');
});

// Creates a service that Maya owns.
async function addService(name) {
  return (await maya.browser.post('/api/services').send({ name })).body.service;
}

const minutesFromNow = (minutes) => new Date(Date.now() + minutes * MINUTE).toISOString();

// A good body for POST /changes, with some fields replaced.
function details(fields) {
  return {
    serviceId: search.id,
    type: 'deploy',
    title: 'Hide sold-out hotels from results',
    deployedAt: minutesFromNow(-20),
    tests: 'passed',
    linesChanged: 40,
    url: 'https://git.example.com/room-search/changes/1173',
    ...fields,
  };
}

const log = (who, fields) => who.browser.post('/api/changes').send(details(fields));

async function expectProblems(fields, problems) {
  const res = await log(maya, fields);
  expect(res.status).toBe(400);
  expect(res.body).toEqual({
    error: { code: 'invalid_input', message: 'Some details need fixing.', fields: problems },
  });
}

describe('logging a change', () => {
  test('returns the whole change', async () => {
    const body = details();
    const res = await maya.browser.post('/api/changes').send(body);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      change: {
        id: expect.any(String),
        type: 'deploy',
        title: 'Hide sold-out hotels from results',
        service: { id: search.id, name: 'Room Search' },
        createdBy: person(maya),
        deployedAt: body.deployedAt,
        tests: 'passed',
        linesChanged: 40,
        url: 'https://git.example.com/room-search/changes/1173',
      },
    });
  });

  test('accepts config changes and migrations, 0 lines and no link', async () => {
    for (const fields of [
      { type: 'config', tests: 'failed', linesChanged: 0, url: undefined },
      { type: 'migration', tests: 'skipped', linesChanged: 0, url: '' },
    ]) {
      const res = await log(maya, fields);
      expect(res.status).toBe(201);
      expect(res.body.change).toMatchObject({ ...fields, url: '' });
    }
  });

  test('is only for an owner or an admin', async () => {
    const nora = await signIn('Nora Lindqvist', 'admin');

    const refused = await log(daniel);
    expect(refused.status).toBe(403);
    expect(refused.body).toEqual({
      error: { code: 'not_allowed', message: 'Only an owner of Room Search or an admin can log its changes.' },
    });
    expect(await Change.countDocuments()).toBe(0);

    const byAdmin = await log(nora);
    expect(byAdmin.status).toBe(201);
    expect(byAdmin.body.change.createdBy).toEqual(person(nora));
  });

  test('a removed owner is refused at once', async () => {
    await maya.browser.patch(`/api/services/${search.id}`).send({ ownerIds: [daniel.id] });

    expect((await log(maya)).status).toBe(403);
    expect((await log(daniel)).status).toBe(201);
  });

  test('a bad body is refused before a missing permission', async () => {
    const res = await log(daniel, { title: '' });

    expect(res.status).toBe(400);
    expect(res.body.error.fields).toEqual({ title: 'Say what changed.' });
  });

  test('lists every bad field together', async () => {
    const problems = {
      serviceId: 'Pick a service.',
      type: 'Pick a type.',
      title: 'Say what changed.',
      deployedAt: 'Add a day and a time like 13:40.',
      tests: 'Pick a test result.',
      linesChanged: 'Use a whole number.',
      url: 'Start the link with https://',
    };
    await expectProblems(
      { serviceId: '', type: 'release', title: ' ', deployedAt: null, tests: 'maybe', linesChanged: null, url: 'nope' },
      problems,
    );

    const nothing = await maya.browser.post('/api/changes').send({});
    const { url, ...needed } = problems; // the link is optional
    expect(nothing.status).toBe(400);
    expect(nothing.body.error.fields).toEqual(needed);
  });

  test('an unknown service doesn’t hide a bad number or a future time', async () => {
    await expectProblems(
      { serviceId: UNKNOWN_ID, linesChanged: -1, deployedAt: minutesFromNow(5) },
      { serviceId: 'Pick a service.', linesChanged: 'Use a whole number.', deployedAt: 'That’s in the future.' },
    );
  });

  test('refuses a service id that is unknown, nonsense, an object or a list', async () => {
    for (const serviceId of [UNKNOWN_ID, 'nonsense', 'twelve chars', 5, null, { $ne: null }, [search.id]]) {
      await expectProblems({ serviceId }, { serviceId: 'Pick a service.' });
    }
  });

  test('refuses a time that isn’t one, or is in the future', async () => {
    for (const deployedAt of ['13:40', '2026-02-30T10:00:00.000Z', '', 0, {}]) {
      await expectProblems({ deployedAt }, { deployedAt: 'Add a day and a time like 13:40.' });
    }
    await expectProblems({ deployedAt: minutesFromNow(1) }, { deployedAt: 'That’s in the future.' });
  });

  test('refuses a line count that isn’t a whole number, 0 or more', async () => {
    for (const linesChanged of [-1, 1.5, '40', {}]) {
      await expectProblems({ linesChanged }, { linesChanged: 'Use a whole number.' });
    }
  });

  test('refuses a link that isn’t http or https', async () => {
    const badLinks = ['javascript:alert(1)', ' JavaScript:alert(1)//https://', 'ftp://example.com', 'https://', 'example.com'];
    for (const url of [...badLinks, 5, {}]) {
      await expectProblems({ url }, { url: 'Start the link with https://' });
    }
    expect((await log(maya, { url: 'http://example.com/changes/1' })).status).toBe(201);
  });

  test('refuses a title over 140 characters', async () => {
    await expectProblems({ title: 'x'.repeat(141) }, { title: 'Say what changed.' });
    expect((await log(maya, { title: 'x'.repeat(140) })).status).toBe(201);
  });
});

describe('the list', () => {
  const titles = (res) => res.body.changes.map((change) => change.title);

  test('is newest first, and can be filtered by service', async () => {
    const email = await addService('Email');
    await log(maya, { title: 'middle', deployedAt: minutesFromNow(-20) });
    await log(maya, { title: 'newest', deployedAt: minutesFromNow(-10), serviceId: email.id });
    const oldest = await log(maya, { title: 'oldest', deployedAt: minutesFromNow(-30) });

    const all = await daniel.browser.get('/api/changes');
    expect(all.status).toBe(200);
    expect(titles(all)).toEqual(['newest', 'middle', 'oldest']);
    expect(all.body.changes[2]).toEqual(oldest.body.change);

    const filtered = await daniel.browser.get(`/api/changes?service=${search.id}`);
    expect(titles(filtered)).toEqual(['middle', 'oldest']);
  });

  test('is empty for a service id that matches nothing', async () => {
    await log(maya);

    for (const query of [`service=${UNKNOWN_ID}`, 'service=nonsense', `service=${search.id}&service=${search.id}`]) {
      const res = await maya.browser.get(`/api/changes?${query}`);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ changes: [] });
    }
  });
});

test('deleting a service while its change is being logged never leaves a change without a service', async () => {
  for (let i = 0; i < 40; i += 1) {
    const service = await addService(`Service ${i}`);
    const remove = () => maya.browser.delete(`/api/services/${service.id}`).then((res) => res.status);
    const logChange = () => log(maya, { serviceId: service.id }).then((res) => res.status);

    // Take turns at who goes first.
    const statuses =
      i % 2 === 0
        ? await Promise.all([remove(), logChange()])
        : (await Promise.all([logChange(), remove()])).reverse();

    // Either the service went first, so the change is refused, or the other way round.
    expect([[204, 400], [409, 201]]).toContainEqual(statuses);
    const serviceIsThere = (await Service.countDocuments({ _id: service.id })) === 1;
    const changeIsThere = (await Change.countDocuments({ service: service.id })) === 1;
    expect(changeIsThere).toBe(serviceIsThere);
  }
}, 30_000);
