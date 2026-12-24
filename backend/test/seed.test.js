import request from 'supertest';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { DEMO_PASSWORD, seed } from '../seed/seed.js';
import app from '../src/app.js';
import Change from '../src/models/Change.js';
import Incident from '../src/models/Incident.js';
import Service from '../src/models/Service.js';
import User from '../src/models/User.js';
import { loadRankings } from '../src/services/rankings.js';
import { useTestDatabase } from './helpers/database.js';

useTestDatabase();

const DEMO_DATE = '2026-12-20';
// Months count from 0. These are local times, like the ones in the demo data.
const DEMO_DAY = new Date(2026, 11, 20, 14, 20);
const setClock = (now) => vi.useFakeTimers({ toFake: ['Date'], now }); // the database driver needs real timers

let printed;
const print = (text) => printed.push(text);

beforeEach(() => {
  printed = [];
  setClock(DEMO_DAY);
});

afterEach(() => {
  vi.useRealTimers();
});

const resolvedTitled = (title) => Incident.findOne({ title, status: 'resolved' });

// Everything saved, except what differs on every run: ids become names, and password hashes are left out.
async function readAll() {
  const people = await User.find().sort({ email: 1 });
  const services = await Service.find().sort({ name: 1 }).populate('owners dependsOn', 'name');
  const changes = await Change.find().sort({ title: 1 }).populate('service createdBy', 'name');
  const incidents = await Incident.find()
    .sort({ title: 1 })
    .populate('service lead causeChange timeline.by suspectsAtResolve.change', 'name title');

  const nameOf = (record) => record && (record.name ?? record.title);
  return {
    people: people.map(({ name, email, role }) => ({ name, email, role })),
    services: services.map(({ name, description, owners, dependsOn }) => ({
      name,
      description,
      owners: owners.map(nameOf),
      dependsOn: dependsOn.map(nameOf),
    })),
    changes: changes.map(({ service, createdBy, type, title, deployedAt, tests, linesChanged, url }) => ({
      service: nameOf(service),
      createdBy: nameOf(createdBy),
      type,
      title,
      deployedAt,
      tests,
      linesChanged,
      url,
    })),
    incidents: incidents.map((incident) => ({
      title: incident.title,
      service: nameOf(incident.service),
      severity: incident.severity,
      status: incident.status,
      lead: nameOf(incident.lead),
      startedAt: incident.startedAt,
      resolvedAt: incident.resolvedAt,
      causeChange: nameOf(incident.causeChange),
      causeNote: incident.causeNote,
      timeline: incident.timeline.map(({ at, by, kind, text }) => ({ at, by: nameOf(by), kind, text })),
      suspects: incident.suspectsAtResolve.map(({ change, score }) => ({ change: nameOf(change), score })),
    })),
  };
}

async function savedDates() {
  const changes = await Change.find();
  const incidents = await Incident.find();
  const dates = incidents.flatMap(({ startedAt, resolvedAt, timeline }) => [startedAt, resolvedAt, ...timeline.map((entry) => entry.at)]);
  return [...changes.map((change) => change.deployedAt), ...dates].filter((date) => date !== null);
}

async function signInAs(email) {
  const browser = request.agent(app); // keeps the cookie
  const res = await browser.post('/api/auth/login').send({ email, password: DEMO_PASSWORD });
  expect(res.status).toBe(200);
  return browser;
}

// The README quotes this text. If this test has to change, change the README too.
test('prints the numbers that the README quotes', async () => {
  await seed({ demoDate: DEMO_DATE, print });

  expect(printed).toEqual([
    `
Saved the demo data in "test". Its dates count back from 20 December 2026 at 14:20.

People              7
Services            10
Changes             25
Open incidents      3
Resolved incidents  12

On the dashboard (incidents resolved in the last 30 days)
Average time to fix    1 h 24 min
Top suspect was right  7 of 12 times

Logins to try, all with the password sample-login
nora@example.com  the admin
maya@example.com  leads "Room search returns no hotels"
liam@example.com  doesn’t lead that incident or own Room Search
`,
  ]);

  const browser = await signInAs('nora@example.com');
  const { body } = await browser.get('/api/stats');
  expect(body).toMatchObject({ resolvedCount: 12, averageMinutesToFix: 84, topSuspectHits: 7 });
});

describe('dates', () => {
  test('the same DEMO_DATE gives the same data, whatever day it is run', async () => {
    await seed({ demoDate: DEMO_DATE, print });
    const first = await readAll();

    setClock(new Date(2027, 0, 9, 8, 0));
    await seed({ demoDate: DEMO_DATE, reset: true, print });
    expect(await readAll()).toEqual(first);
  });

  test.each([
    ['just before 14:20', new Date(2026, 11, 20, 14, 19, 59, 999), new Date(2026, 11, 19, 14, 0)],
    ['at 14:20', new Date(2026, 11, 20, 14, 20), new Date(2026, 11, 20, 14, 0)],
    ['just after 14:20', new Date(2026, 11, 20, 14, 20, 0, 1), new Date(2026, 11, 20, 14, 0)],
  ])('without DEMO_DATE, %s, nothing is in the future', async (_, now, mainIncidentStart) => {
    setClock(now);
    await seed({ print });

    const main = await Incident.findOne({ title: 'Room search returns no hotels' });
    expect(main.startedAt).toEqual(mainIncidentStart);
    expect(Math.max(...(await savedDates()))).toBeLessThanOrEqual(now.getTime());
  });

  test.each(['tomorrow', '2026-02-30', '2026-13-01', '2026-2-3', '20-12-2026'])(
    'refuses %s as DEMO_DATE, before it empties anything',
    async (demoDate) => {
      await User.create({ name: 'Asha Rao', email: 'asha@example.com', passwordHash: 'x' });

      const message = `DEMO_DATE must be a date like 2026-12-20, not "${demoDate}".`;
      await expect(seed({ demoDate, reset: true, print })).rejects.toThrow(message);
      expect(await User.countDocuments()).toBe(1);
    },
  );

  test('refuses a DEMO_DATE in the future, also today before 14:20', async () => {
    setClock(new Date(2026, 11, 20, 14, 19));

    for (const demoDate of ['2026-12-21', '2026-12-20']) {
      const message = `DEMO_DATE is in the future: it isn’t 14:20 on ${demoDate} yet.`;
      await expect(seed({ demoDate, print })).rejects.toThrow(message);
    }
    expect(await User.countDocuments()).toBe(0);
  });
});

describe('a database with data in it', () => {
  test.each([
    ['user', () => User.create({ name: 'Asha Rao', email: 'asha@example.com', passwordHash: 'x' })],
    ['service', () => Service.create({ name: 'Loyalty Points' })],
    ['change', () => Change.collection.insertOne({ title: 'An old change' })],
    ['incident', () => Incident.collection.insertOne({ title: 'An old incident' })],
  ])('is refused when it only has a %s, and nothing changes', async (_, addRecord) => {
    await addRecord();
    const before = await countAll();

    await expect(seed({ demoDate: DEMO_DATE, print })).rejects.toThrow('already has data in it, so nothing was changed');
    expect(await countAll()).toEqual(before);
    expect(printed).toEqual([]);
  });

  test('is replaced with --reset, without leaving anything behind', async () => {
    await seed({ demoDate: DEMO_DATE, print });
    const fresh = await readAll();
    await User.create({ name: 'Asha Rao', email: 'asha@example.com', passwordHash: 'x' });
    await Service.create({ name: 'Loyalty Points' });
    await Change.updateMany({}, { title: 'Edited' });
    await Incident.collection.insertOne({ title: 'An old incident' });

    printed = [];
    await seed({ demoDate: DEMO_DATE, reset: true, print });
    expect(await readAll()).toEqual(fresh);
    expect(printed[0]).toMatch(/^Emptying the database "test" on 127\.0\.0\.1:\d+\.$/);
  });

  const countAll = () => Promise.all([User, Service, Change, Incident].map((model) => model.countDocuments()));
});

describe('the demo data', () => {
  beforeEach(() => seed({ demoDate: DEMO_DATE, print }));

  test('has one admin, and only example.com emails', async () => {
    const people = await User.find();

    expect(people.filter(({ role }) => role === 'admin')).toHaveLength(1);
    for (const { email } of people) expect(email).toMatch(/^[a-z]+@example\.com$/);
  });

  test('has logins that work', async () => {
    const emails = printed[0].match(/^\S+@example\.com/gm);

    expect(emails).toHaveLength(3);
    for (const email of emails) await signInAs(email);
  });

  test('ranks the suspects of the main incident 80, 60 and 50', async () => {
    const main = await Incident.findOne({ title: 'Room search returns no hotels' });
    const ranking = (await loadRankings([main])).get(main.id);

    expect(ranking.map(({ change, score }) => [change.title, score])).toEqual([
      ['Hide sold-out hotels from results', 80],
      ['Refresh room counts every 10 minutes', 60],
      ['Move search to the new index', 50],
    ]);
    expect(main.suspectsAtResolve).toHaveLength(0); // only saved when it is resolved
  });

  test('has incidents where the top suspect was wrong, for three different reasons', async () => {
    const secondSuspect = await resolvedTitled('Reminder emails sent twice');
    expect(secondSuspect.suspectsAtResolve[1].change).toEqual(secondSuspect.causeChange);

    const tooOldToRank = await resolvedTitled('Booking button does nothing');
    expect(tooOldToRank.causeChange).not.toBeNull();
    expect(tooOldToRank.suspectsAtResolve.map(({ change }) => String(change))).not.toContain(String(tooOldToRank.causeChange));

    const notAChange = await resolvedTitled('Hotel photos load slowly');
    expect(notAChange.causeChange).toBeNull();
    expect(notAChange.causeNote).toBe('The image host had an outage.');
  });

  test('tells each incident in time order, with the steps in the right order', async () => {
    const stepsByStatus = {
      open: ['opened'],
      investigating: ['opened', 'investigating'],
      resolved: ['opened', 'investigating', 'resolved'],
    };

    for (const { startedAt, resolvedAt, status, timeline } of await Incident.find()) {
      const times = [startedAt, ...timeline.map((entry) => entry.at)].map(Number);
      expect(times).toEqual(times.toSorted((a, b) => a - b));
      expect(timeline.map((entry) => entry.kind).filter((kind) => kind !== 'note')).toEqual(stepsByStatus[status]);
      if (status === 'resolved') expect(timeline.at(-1).at).toEqual(resolvedAt);
    }
  });

  // Sends every record to the real API again, as the person it belongs to, so the API's own rules check it.
  test('is all accepted by the API', async () => {
    const browsers = new Map();
    for (const { id, email } of await User.find()) browsers.set(id, await signInAs(email));
    const as = (userId) => browsers.get(String(userId));
    const services = await Service.find();
    const changes = await Change.find();
    const incidents = await Incident.find();

    for (const { id, name, description, owners, dependsOn } of services) {
      const res = await as(owners[0]).patch(`/api/services/${id}`).send({ name, description, ownerIds: owners, dependsOnIds: dependsOn });
      expect(res.status, name).toBe(200);
    }

    // Incidents go before changes, because a change sent twice would show up twice in their rankings.
    for (const incident of incidents) {
      await sendIncident(incident, as);
    }

    for (const { service, createdBy, type, title, deployedAt, tests, linesChanged, url } of changes) {
      const res = await as(createdBy).post('/api/changes').send({ serviceId: service, type, title, deployedAt, tests, linesChanged, url });
      expect(res.status, title).toBe(201);
    }
  });

  async function sendIncident({ title, service, severity, startedAt, status, causeChange, causeNote, timeline, suspectsAtResolve, lead }, as) {
    const created = await as(lead).post('/api/incidents').send({ title, serviceId: service, severity, startedAt });
    expect(created.status, title).toBe(201);
    const { id, timeline: sentTimeline } = created.body.incident;
    expect(sentTimeline[0].text).toBe(timeline[0].text);

    for (const { by, text } of timeline.filter((entry) => entry.kind === 'note')) {
      expect((await as(by).post(`/api/incidents/${id}/notes`).send({ text })).status, text).toBe(201);
    }
    if (status === 'open') return;

    const investigating = await as(lead).patch(`/api/incidents/${id}/status`).send({ status: 'investigating' });
    expect(investigating.status, title).toBe(200);
    expect(investigating.body.incident.timeline.at(-1).text).toBe('started investigating');
    if (status === 'investigating') return;

    const resolved = await as(lead).post(`/api/incidents/${id}/resolve`).send({ causeChangeId: causeChange, causeNote });
    expect(resolved.status, title).toBe(200);
    // The API works out the same ranking as the one the seed saved.
    expect((await Incident.findById(id)).toObject().suspectsAtResolve).toEqual(suspectsAtResolve.map((suspect) => suspect.toObject()));
  }
});
