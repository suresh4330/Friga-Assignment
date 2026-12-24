import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import app from '../src/app.js';
import Change from '../src/models/Change.js';
import Incident from '../src/models/Incident.js';
import Service from '../src/models/Service.js';
import { useTestDatabase } from './helpers/database.js';
import { person, signIn } from './helpers/people.js';

useTestDatabase();

const NOW = new Date('2026-10-14T15:00:00.000Z');
const minutesAgo = (minutes) => new Date(NOW - minutes * 60 * 1000);

let maya;
let daniel;
let search;
let email;

beforeEach(async () => {
  // Only the date is fake: the database driver needs real timers.
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  maya = await signIn('Maya Okafor');
  daniel = await signIn('Daniel Reyes');
  search = await Service.create({ name: 'Room Search', owners: [maya.id] });
  email = await Service.create({ name: 'Email', owners: [maya.id] });
});

afterEach(() => {
  vi.useRealTimers();
});

const change = (fields) => ({
  service: search.id,
  type: 'deploy',
  title: 'Hide sold-out hotels from results',
  createdBy: daniel.id,
  deployedAt: minutesAgo(80),
  tests: 'passed',
  linesChanged: 40,
  ...fields,
});

const incident = (fields) => ({
  title: 'Room search returns no hotels',
  service: search.id,
  severity: 1,
  lead: maya.id,
  startedAt: minutesAgo(60),
  ...fields,
});

const entry = (kind, minutes, text = kind) => ({ at: minutesAgo(minutes), by: maya.id, kind, text });

async function readActivity(query = '') {
  const res = await maya.browser.get(`/api/activity${query}`);
  expect(res.status).toBe(200);
  return res.body.activity;
}

const idsIn = (activity) => activity.map((item) => item.id);

test('needs a signed-in user', async () => {
  const res = await request(app).get('/api/activity');

  expect(res.status).toBe(401);
  expect(res.body).toEqual({ error: { code: 'not_signed_in', message: 'Please sign in.' } });
});

test('is an empty list when nothing has happened', async () => {
  expect(await readActivity()).toEqual([]);
});

test('shows every kind of change and timeline entry, newest first, without notes', async () => {
  const deploy = await Change.create(change());
  const config = await Change.create(change({ type: 'config', title: 'Refresh room counts', deployedAt: minutesAgo(90) }));
  const migration = await Change.create(
    change({ type: 'migration', title: 'Add a city index', service: email.id, deployedAt: minutesAgo(30) }),
  );
  const broken = await Incident.create(
    incident({
      timeline: [
        entry('opened', 54, 'opened a sev 1 incident'),
        entry('note', 51, 'Direct hotel links still work.'),
        entry('investigating', 48, 'started investigating'),
        entry('lead', 40, 'handed the lead to Daniel Reyes'),
        { ...entry('resolved', 19, 'resolved it in 41 min'), by: daniel.id },
      ],
    }),
  );

  const fromIncident = { title: 'Room search returns no hotels', incidentId: broken.id };
  const fromChange = { by: person(daniel), incidentId: null };
  expect(await readActivity()).toEqual([
    { id: `${broken.id}-4`, at: minutesAgo(19).toISOString(), kind: 'resolved', by: person(daniel), text: 'resolved it in 41 min', ...fromIncident },
    { id: migration.id, at: minutesAgo(30).toISOString(), kind: 'migration', text: 'ran a migration on Email', title: 'Add a city index', ...fromChange },
    { id: `${broken.id}-3`, at: minutesAgo(40).toISOString(), kind: 'lead', by: person(maya), text: 'handed the lead to Daniel Reyes', ...fromIncident },
    { id: `${broken.id}-2`, at: minutesAgo(48).toISOString(), kind: 'investigating', by: person(maya), text: 'started investigating', ...fromIncident },
    { id: `${broken.id}-0`, at: minutesAgo(54).toISOString(), kind: 'opened', by: person(maya), text: 'opened a sev 1 incident', ...fromIncident },
    { id: deploy.id, at: minutesAgo(80).toISOString(), kind: 'deploy', text: 'deployed Room Search', title: 'Hide sold-out hotels from results', ...fromChange },
    { id: config.id, at: minutesAgo(90).toISOString(), kind: 'config', text: 'changed config on Room Search', title: 'Refresh room counts', ...fromChange },
  ]);
});

describe('at most 50 entries', () => {
  test('newer notes take no places', async () => {
    const notes = Array.from({ length: 60 }, (_, i) => entry('note', i));
    const broken = await Incident.create(incident({ timeline: [entry('opened', 100), ...notes] }));

    expect(idsIn(await readActivity())).toEqual([`${broken.id}-0`]);
  });

  test('keeps the newest 50 of changes and timeline entries together', async () => {
    // A change at every even minute and a timeline entry at every odd one, 80 in all.
    const changes = await Change.create(Array.from({ length: 40 }, (_, i) => change({ deployedAt: minutesAgo(i * 2) })));
    const broken = await Incident.create(
      incident({ timeline: Array.from({ length: 40 }, (_, i) => entry('lead', i * 2 + 1)) }),
    );

    const newest = Array.from({ length: 25 }, (_, i) => [changes[i].id, `${broken.id}-${i}`]).flat();
    expect(idsIn(await readActivity())).toEqual(newest);
  });

  test('keeps the right 50 when they are all changes, or all timeline entries', async () => {
    // Saved oldest first, so the newest are not simply the first ones found.
    const changes = await Change.create(Array.from({ length: 55 }, (_, i) => change({ deployedAt: minutesAgo(55 - i) })));
    const broken = await Incident.create(
      incident({ service: email.id, timeline: Array.from({ length: 55 }, (_, i) => entry('lead', 55 - i)) }),
    );

    const newestChanges = changes.slice(5).reverse().map((saved) => saved.id);
    const newestEntries = Array.from({ length: 50 }, (_, i) => `${broken.id}-${54 - i}`);
    expect(idsIn(await readActivity(`?service=${search.id}`))).toEqual(newestChanges);
    expect(idsIn(await readActivity(`?service=${email.id}`))).toEqual(newestEntries);
  });
});

describe('the service filter', () => {
  test('keeps the changes and incidents of one service', async () => {
    await Change.create(change());
    await Incident.create(incident({ timeline: [entry('opened', 10)] }));
    const emailChange = await Change.create(change({ service: email.id }));
    const emailIncident = await Incident.create(incident({ service: email.id, timeline: [entry('opened', 20)] }));

    expect(await readActivity()).toHaveLength(4);
    expect(idsIn(await readActivity(`?service=${email.id}`))).toEqual([`${emailIncident.id}-0`, emailChange.id]);
  });

  test('gives an empty list for an id that matches nothing', async () => {
    await Change.create(change());
    await Incident.create(incident({ timeline: [entry('opened', 10)] }));

    const unknownId = new mongoose.Types.ObjectId().toString();
    const twice = `service=${search.id}&service=${search.id}`;
    for (const query of [`service=${unknownId}`, 'service=nonsense', 'service=twelve%20chars', twice]) {
      expect(await readActivity(`?${query}`)).toEqual([]);
    }
  });
});

test('entries with the same time always come in the same order, whatever order they were saved in', async () => {
  const at = minutesAgo(10);
  const id = (number) => new mongoose.Types.ObjectId(String(number).padStart(24, '0'));
  // 12 entries, because "10" sorts before "9" as text.
  const timeline = Array.from({ length: 12 }, () => entry('lead', 10));
  const incidents = [1, 2].map((number) => incident({ _id: id(number), timeline }));
  const changes = Array.from({ length: 30 }, (_, i) => change({ _id: id(100 + i), deployedAt: at }));

  // Timeline entries first, then changes. The higher id or later entry comes first in each.
  // 54 entries share the time, so the cut at 50 falls between equal ones too.
  const entryIds = [2, 1].flatMap((number) => Array.from({ length: 12 }, (_, i) => `${id(number)}-${11 - i}`));
  const changeIds = changes.map((item) => String(item._id)).reverse();
  const expected = [...entryIds, ...changeIds].slice(0, 50);

  for (const inOrder of [(list) => list, (list) => list.toReversed()]) {
    await Promise.all([Incident.deleteMany(), Change.deleteMany()]);
    await Incident.insertMany(inOrder(incidents));
    await Change.insertMany(inOrder(changes));
    expect(idsIn(await readActivity())).toEqual(expected);
  }
});
