import mongoose from 'mongoose';
import request from 'supertest';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import app from '../src/app.js';
import { oneAtATime } from '../src/helpers/oneAtATime.js';
import Incident from '../src/models/Incident.js';
import Service from '../src/models/Service.js';
import { useTestDatabase } from './helpers/database.js';
import { person, signIn } from './helpers/people.js';

useTestDatabase();

const UNKNOWN_ID = new mongoose.Types.ObjectId().toString();
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const A_TIME = expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);

let maya; // an engineer who owns the services and opens the incidents
let daniel; // another engineer
let nora; // an admin
let availability;
let search; // depends on Availability
let startedAt; // 41 minutes ago

beforeEach(async () => {
  maya = await signIn('Maya Okafor');
  daniel = await signIn('Daniel Reyes');
  nora = await signIn('Nora Lindqvist', 'admin');
  availability = await addService('Availability');
  search = await addService('Room Search', { dependsOnIds: [availability.id] });
  startedAt = new Date(Date.now() - 41 * MINUTE);
});

// Creates a service that Maya owns.
async function addService(name, more) {
  return (await maya.browser.post('/api/services').send({ name, ...more })).body.service;
}

const before = (milliseconds) => new Date(startedAt - milliseconds).toISOString();

// Logs a small, tested deploy to Room Search 20 minutes before the start, unless told otherwise.
async function logChange(fields) {
  const details = {
    serviceId: search.id,
    type: 'deploy',
    title: 'Hide sold-out hotels from results',
    deployedAt: before(20 * MINUTE),
    tests: 'passed',
    linesChanged: 40,
    ...fields,
  };
  const res = await maya.browser.post('/api/changes').send(details);
  expect(res.status).toBe(201);
  return res.body.change;
}

// A good body for POST /incidents, with some fields replaced.
const details = (fields) => ({
  title: 'Room search returns no hotels',
  serviceId: search.id,
  severity: 1,
  startedAt: startedAt.toISOString(),
  ...fields,
});

const open = (who, fields) => who.browser.post('/api/incidents').send(details(fields));
const read = (id) => maya.browser.get(`/api/incidents/${id}`);
const readSuspects = async (id) => (await maya.browser.get(`/api/incidents/${id}/suspects`)).body.suspects;
const addNote = (who, id, text) => who.browser.post(`/api/incidents/${id}/notes`).send({ text });
const setStatus = (who, id, status = 'investigating') =>
  who.browser.patch(`/api/incidents/${id}/status`).send({ status });
const handOver = (who, id, leadId) => who.browser.patch(`/api/incidents/${id}/lead`).send({ leadId });
const resolve = (who, id, body) => who.browser.post(`/api/incidents/${id}/resolve`).send(body);

const NOT_A_CHANGE = { causeChangeId: null, causeNote: 'The map provider had an outage.' };

async function openIncident(fields) {
  return (await open(maya, fields)).body.incident.id;
}

async function investigate(fields) {
  const id = await openIncident(fields);
  expect((await setStatus(maya, id)).status).toBe(200);
  return id;
}

const removeDependency = () => maya.browser.patch(`/api/services/${search.id}`).send({ dependsOnIds: [] });
const kindsOf = (incident) => incident.timeline.map((entry) => entry.kind);
const titlesOf = (suspects) => suspects.map((suspect) => suspect.change.title);

function expectRefusal(res, status, code, message) {
  expect(res.status).toBe(status);
  expect(res.body).toEqual({ error: { code, message } });
}

function expectProblems(res, fields) {
  expect(res.status).toBe(400);
  expect(res.body).toEqual({ error: { code: 'invalid_input', message: 'Some details need fixing.', fields } });
}

const expectNotAllowed = (res, leadName) =>
  expectRefusal(res, 403, 'not_allowed', `Only ${leadName} or an admin can change this incident.`);
const expectAlreadyResolved = (res) =>
  expectRefusal(res, 409, 'already_resolved', 'This incident is already resolved.');

// Runs `during` while the queue is busy, after giving `send` time to do anything it does too early.
async function whileQueueIsBusy(send, during) {
  let release;
  const busy = oneAtATime(() => new Promise((done) => (release = done)));
  const reply = send().then((res) => res); // then() makes Supertest send it now
  await new Promise((done) => setTimeout(done, 100));
  await during();
  release();
  await busy;
  return reply;
}

describe('opening an incident', () => {
  test('makes the opener the lead, whatever the body says', async () => {
    const res = await open(maya, { title: ' Room search returns no hotels ', lead: daniel.id, leadId: daniel.id, status: 'resolved' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      incident: {
        id: expect.any(String),
        title: 'Room search returns no hotels',
        service: { id: search.id, name: 'Room Search' },
        severity: 1,
        status: 'open',
        lead: person(maya),
        startedAt: startedAt.toISOString(),
        resolvedAt: null,
        causeChange: null,
        causeNote: '',
        timeline: [{ at: A_TIME, by: person(maya), kind: 'opened', text: 'opened a sev 1 incident' }],
      },
    });
    expect((await read(res.body.incident.id)).body).toEqual(res.body);
  });

  test('lists every bad field together', async () => {
    const problems = {
      title: 'Say what’s broken.',
      serviceId: 'Pick the broken service.',
      severity: 'Pick a severity.',
      startedAt: 'Add a day and a time like 14:00.',
    };
    expectProblems(await open(maya, { title: ' ', serviceId: UNKNOWN_ID, severity: 4, startedAt: null }), problems);
    expectProblems(await maya.browser.post('/api/incidents').send({}), problems);
    expect(await Incident.countDocuments()).toBe(0);
  });

  test('refuses a start in the future, a severity as text and a title over 140 characters', async () => {
    expectProblems(await open(maya, { startedAt: new Date(Date.now() + MINUTE).toISOString() }), {
      startedAt: 'That’s in the future.',
    });
    expectProblems(await open(maya, { severity: '1' }), { severity: 'Pick a severity.' });
    expectProblems(await open(maya, { title: 'x'.repeat(141) }), { title: 'Say what’s broken.' });
  });

  test('is refused when its service is deleted just before', async () => {
    const res = await whileQueueIsBusy(
      () => open(maya),
      () => Service.deleteOne({ _id: search.id }),
    );

    expectProblems(res, { serviceId: 'Pick the broken service.' });
    expect(await Incident.countDocuments()).toBe(0);
  });
});

test('the full path from open to resolved, with every timeline text', async () => {
  const cause = await logChange();
  const id = await openIncident();
  await addNote(maya, id, ' Direct hotel links still work. ');
  const investigating = await setStatus(maya, id);
  expect(investigating.status).toBe(200);
  expect(investigating.body.incident.status).toBe('investigating');
  await handOver(maya, id, daniel.id);
  const res = await resolve(daniel, id, { causeChangeId: cause.id });

  expect(res.status).toBe(200);
  expect(res.body.incident).toMatchObject({ status: 'resolved', causeChange: cause, causeNote: '', lead: person(daniel) });
  expect(res.body.incident.timeline).toEqual([
    { at: A_TIME, by: person(maya), kind: 'opened', text: 'opened a sev 1 incident' },
    { at: A_TIME, by: person(maya), kind: 'note', text: 'Direct hotel links still work.' },
    { at: A_TIME, by: person(maya), kind: 'investigating', text: 'started investigating' },
    { at: A_TIME, by: person(maya), kind: 'lead', text: 'handed the lead to Daniel Reyes' },
    { at: res.body.incident.resolvedAt, by: person(daniel), kind: 'resolved', text: 'resolved it in 41 min' },
  ]);
  expect((await read(id)).body).toEqual(res.body);
});

describe('who may act', () => {
  test('someone who isn’t the lead can add a note and nothing else', async () => {
    const id = await openIncident();

    const note = await addNote(daniel, id, 'Same here.');
    expect(note.status).toBe(201);
    expect(note.body.incident.timeline[1]).toEqual({ at: A_TIME, by: person(daniel), kind: 'note', text: 'Same here.' });

    expectNotAllowed(await setStatus(daniel, id), 'Maya Okafor');
    expectNotAllowed(await handOver(daniel, id, daniel.id), 'Maya Okafor');
    await setStatus(maya, id);
    expectNotAllowed(await resolve(daniel, id, NOT_A_CHANGE), 'Maya Okafor');
    expectNotAllowed(await resolve(daniel, id, {}), 'Maya Okafor'); // before the body is checked
    expect((await read(id)).body.incident).toMatchObject({ status: 'investigating', lead: person(maya) });
  });

  test('an admin can do all of it', async () => {
    const id = await openIncident();

    expect((await addNote(nora, id, 'Looking.')).status).toBe(201);
    expect((await setStatus(nora, id)).status).toBe(200);
    expect((await handOver(nora, id, daniel.id)).status).toBe(200);
    const res = await resolve(nora, id, NOT_A_CHANGE);
    expect(res.status).toBe(200);
    expect(res.body.incident.timeline.at(-1).by).toEqual(person(nora));
    expect(res.body.incident.lead).toEqual(person(daniel));
  });

  test('every address needs a signed-in user', async () => {
    const id = await openIncident();
    for (const path of ['', `/${id}`, `/${id}/suspects`]) {
      expect((await request(app).get(`/api/incidents${path}`)).status).toBe(401);
    }
    expect((await request(app).post('/api/incidents').send(details())).status).toBe(401);
    expect((await request(app).post(`/api/incidents/${id}/resolve`).send(NOT_A_CHANGE)).status).toBe(401);
  });
});

describe('no skipping and no going back', () => {
  test('an open incident can’t be resolved', async () => {
    const id = await openIncident();

    expectRefusal(await resolve(maya, id, NOT_A_CHANGE), 409, 'wrong_status', 'Start investigating before you resolve this.');
    expect((await read(id)).body.incident.status).toBe('open');
  });

  test('investigating can’t start twice, and is the only status to ask for', async () => {
    const id = await openIncident();
    for (const status of ['resolved', 'open', null, {}]) {
      expectProblems(await setStatus(maya, id, status), { status: 'An open incident can only move to investigating.' });
    }

    await setStatus(maya, id);
    const again = await setStatus(maya, id);
    expectRefusal(again, 409, 'wrong_status', 'This incident is already being investigated.');
    expect(kindsOf((await read(id)).body.incident)).toEqual(['opened', 'investigating']);
  });

  test('nothing works after it is resolved', async () => {
    const id = await investigate();
    const resolved = (await resolve(maya, id, NOT_A_CHANGE)).body;

    expectAlreadyResolved(await setStatus(maya, id));
    expectAlreadyResolved(await handOver(maya, id, daniel.id));
    expectAlreadyResolved(await resolve(maya, id, NOT_A_CHANGE));
    const note = await addNote(maya, id, 'One more thing.');
    expectRefusal(note, 409, 'already_resolved', 'This incident is resolved, so notes are closed.');
    expect((await read(id)).body).toEqual(resolved);
  });
});

test('a note needs 1 to 1000 characters', async () => {
  const id = await openIncident();

  for (const text of ['', '  ', undefined, 5, 'x'.repeat(1001)]) {
    expectProblems(await addNote(maya, id, text), { text: 'Write something first.' });
  }
  expect((await addNote(maya, id, 'x'.repeat(1000))).status).toBe(201);
});

describe('handing over', () => {
  test('shows the new lead, and refuses the old one straight after', async () => {
    const id = await openIncident();

    const res = await handOver(maya, id, daniel.id);
    expect(res.status).toBe(200);
    expect(res.body.incident.lead).toEqual(person(daniel));

    expectNotAllowed(await setStatus(maya, id), 'Daniel Reyes');
    expectNotAllowed(await handOver(maya, id, maya.id), 'Daniel Reyes');
    expect((await setStatus(daniel, id)).status).toBe(200);
  });

  test('is refused for the current lead and for someone unknown', async () => {
    const id = await openIncident();

    for (const leadId of [maya.id, maya.id.toUpperCase()]) {
      expectProblems(await handOver(maya, id, leadId), { leadId: 'Maya Okafor already leads this.' });
    }
    for (const leadId of [UNKNOWN_ID, 'nonsense', '', undefined, null, { $ne: null }]) {
      expectProblems(await handOver(maya, id, leadId), { leadId: 'Pick who takes over.' });
    }
    expect(kindsOf((await read(id)).body.incident)).toEqual(['opened']);
  });
});

describe('the cause', () => {
  test('is needed, and has to be a logged change', async () => {
    const id = await investigate();

    for (const causeChangeId of [undefined, '', UNKNOWN_ID, 'nonsense', 5, { $ne: null }]) {
      const res = await resolve(maya, id, { causeChangeId, causeNote: 'The map provider had an outage.' });
      expectProblems(res, { causeChangeId: 'Pick what caused it.' });
    }
    expect((await read(id)).body.incident.status).toBe('investigating');
  });

  test('needs a note when it wasn’t a change', async () => {
    const id = await investigate();

    for (const causeNote of [undefined, '', '  ', 5, 'x'.repeat(501)]) {
      const res = await resolve(maya, id, { causeChangeId: null, causeNote });
      expectProblems(res, { causeNote: 'Add a short note on what it was.' });
    }
    const res = await resolve(maya, id, { causeChangeId: null, causeNote: ' The map provider had an outage. ' });
    expect(res.status).toBe(200);
    expect(res.body.incident).toMatchObject({ causeChange: null, causeNote: 'The map provider had an outage.' });
  });

  test('can’t be a change that went out after the start, but can be one at that exact time', async () => {
    const late = await logChange({ deployedAt: before(-1) });
    const exact = await logChange({ deployedAt: before(0) });
    const id = await investigate();

    expectProblems(await resolve(maya, id, { causeChangeId: late.id }), {
      causeChangeId: 'That change went out after the incident started.',
    });
    const res = await resolve(maya, id, { causeChangeId: exact.id });
    expect(res.status).toBe(200);
    expect(res.body.incident.causeChange).toEqual(exact);
  });

  test('can be a change older than 48 hours that isn’t in the ranking', async () => {
    const old = await logChange({ deployedAt: before(49 * HOUR) });
    const id = await investigate();

    const res = await resolve(maya, id, { causeChangeId: old.id });
    expect(res.status).toBe(200);
    expect(res.body.incident.causeChange).toEqual(old);
    expect(await readSuspects(id)).toEqual([]);
  });

  test('a note sent along with a change is ignored, even a bad one', async () => {
    const cause = await logChange();
    for (const causeNote of ['Not this.', 'x'.repeat(501), 5]) {
      const id = await investigate();
      const res = await resolve(maya, id, { causeChangeId: cause.id, causeNote });
      expect(res.status).toBe(200);
      expect(res.body.incident).toMatchObject({ causeChange: cause, causeNote: '' });
    }
  });
});

describe('two people at the same moment', () => {
  test('only one of them resolves it', async () => {
    for (let i = 0; i < 25; i += 1) {
      const id = await investigate();
      const note = (who) => `Found by ${who.name}.`;
      const people = i % 2 === 0 ? [maya, nora] : [nora, maya];
      const replies = await Promise.all(
        people.map((who) => resolve(who, id, { causeChangeId: null, causeNote: note(who) })),
      );

      const winner = replies.findIndex((res) => res.status === 200);
      expectAlreadyResolved(replies[1 - winner]);
      const { incident } = (await read(id)).body;
      expect(kindsOf(incident)).toEqual(['opened', 'investigating', 'resolved']);
      expect(incident.timeline[2].by).toEqual(person(people[winner]));
      expect(incident.causeNote).toBe(note(people[winner]));
    }
  }, 30_000);

  test('only one hand-over by the lead counts', async () => {
    for (let i = 0; i < 25; i += 1) {
      const id = await openIncident();
      const people = [daniel, nora];
      const replies = await Promise.all(people.map((who) => handOver(maya, id, who.id)));

      const winner = replies.findIndex((res) => res.status === 200);
      expectNotAllowed(replies[1 - winner], people[winner].name);
      const { incident } = (await read(id)).body;
      expect(incident.lead).toEqual(person(people[winner]));
      expect(kindsOf(incident)).toEqual(['opened', 'lead']);
    }
  }, 30_000);

  test('investigating starts only once', async () => {
    for (let i = 0; i < 25; i += 1) {
      const id = await openIncident();
      const replies = await Promise.all([setStatus(maya, id), setStatus(nora, id)]);

      expect(replies.map((res) => res.status).sort()).toEqual([200, 409]);
      expect(kindsOf((await read(id)).body.incident)).toEqual(['opened', 'investigating']);
    }
  }, 30_000);

  test('a lead who hands over while resolving either resolves it first or is refused', async () => {
    for (let i = 0; i < 25; i += 1) {
      const id = await investigate();
      const [resolved, handedOver] = await Promise.all([resolve(maya, id, NOT_A_CHANGE), handOver(maya, id, daniel.id)]);

      const { incident } = (await read(id)).body;
      if (resolved.status === 200) {
        expectAlreadyResolved(handedOver);
        expect(incident).toMatchObject({ status: 'resolved', lead: person(maya) });
      } else {
        expectNotAllowed(resolved, 'Daniel Reyes');
        expect(handedOver.status).toBe(200);
        expect(incident).toMatchObject({ status: 'investigating', lead: person(daniel) });
      }
    }
  }, 30_000);

  test('if the lead changes halfway through resolving, every check runs again', async () => {
    const id = await investigate();
    // Changes the lead after the checks have passed, just before the incident is saved.
    const changeLeadHalfway = (newLead) =>
      vi.spyOn(Incident, 'findOneAndUpdate').mockImplementationOnce(async (...args) => {
        await Incident.updateOne({ _id: id }, { lead: newLead.id });
        return Incident.findOneAndUpdate(...args);
      });

    changeLeadHalfway(daniel);
    expectNotAllowed(await resolve(maya, id, NOT_A_CHANGE), 'Daniel Reyes');
    expect((await read(id)).body.incident.status).toBe('investigating');

    changeLeadHalfway(maya);
    const byAdmin = await resolve(nora, id, NOT_A_CHANGE); // an admin is still allowed
    expect(byAdmin.status).toBe(200);
    expect(byAdmin.body.incident).toMatchObject({ status: 'resolved', lead: person(maya) });
  });

  test('a note never lands after the incident is resolved', async () => {
    for (let i = 0; i < 25; i += 1) {
      const id = await investigate();
      const resolving = resolve(maya, id, NOT_A_CHANGE).then((res) => res);
      await new Promise((done) => setTimeout(done, i % 12)); // so either one can be first
      const note = await addNote(daniel, id, 'Still broken here.');
      expect((await resolving).status).toBe(200);

      const kinds = kindsOf((await read(id)).body.incident);
      expect(kinds.at(-1)).toBe('resolved');
      expect(note.status).toBe(kinds.includes('note') ? 201 : 409);
    }
  }, 30_000);
});

describe('the ranking', () => {
  test('is the worked example, with the whole change in each row', async () => {
    const recent = await logChange();
    const config = await logChange({ serviceId: availability.id, type: 'config', linesChanged: 5, deployedAt: before(4 * HOUR) });
    const old = await logChange({ tests: 'skipped', linesChanged: 500, deployedAt: before(30 * HOUR) });
    const id = await openIncident();

    const suspects = await readSuspects(id);
    expect(suspects.map(({ change, score }) => [change, score])).toEqual([[recent, 80], [config, 60], [old, 50]]);
    expect(suspects[1].reasons).toEqual([
      { kind: 'timing', text: '4 h before', points: 35, max: 50 },
      { kind: 'closeness', text: 'Room Search uses it', points: 20, max: 30 },
      { kind: 'risk', text: 'Config change', points: 5, max: 20 },
    ]);

    // Resolving saves it as it is.
    await setStatus(maya, id);
    await resolve(maya, id, NOT_A_CHANGE);
    expect(await readSuspects(id)).toEqual(suspects);
  });

  test('follows dependency edits and new changes until the incident is resolved', async () => {
    await logChange({ title: 'own' });
    await logChange({ title: 'dependency', serviceId: availability.id });
    const openId = await openIncident();
    const resolvedId = await investigate();
    await resolve(maya, resolvedId, NOT_A_CHANGE);
    const saved = await readSuspects(resolvedId);
    expect(titlesOf(saved)).toEqual(['own', 'dependency']);
    expect(await readSuspects(openId)).toEqual(saved);

    await removeDependency();
    expect(titlesOf(await readSuspects(openId))).toEqual(['own']);
    await logChange({ title: 'logged later', deployedAt: before(10 * MINUTE) });
    expect(titlesOf(await readSuspects(openId))).toEqual(['logged later', 'own']);

    expect(await readSuspects(resolvedId)).toEqual(saved);
    const { incidents } = (await maya.browser.get('/api/incidents')).body;
    expect(incidents.find((incident) => incident.id === resolvedId).topSuspect.title).toBe('own');
  });

  test('is saved as it was when resolving, not as it was last read', async () => {
    await logChange({ title: 'own' });
    await logChange({ title: 'dependency', serviceId: availability.id });
    const id = await investigate();
    expect(titlesOf(await readSuspects(id))).toEqual(['own', 'dependency']);

    await removeDependency();
    await logChange({ title: 'too late', serviceId: availability.id, deployedAt: before(10 * MINUTE) });
    await resolve(maya, id, NOT_A_CHANGE);

    expect(titlesOf(await readSuspects(id))).toEqual(['own']);
  });

  test('waits its turn when resolving, so it never mixes two moments', async () => {
    await logChange({ title: 'own' });
    await logChange({ title: 'dependency', serviceId: availability.id });
    const id = await investigate();

    // Written straight to the database, because the queue is busy.
    const res = await whileQueueIsBusy(
      () => resolve(maya, id, NOT_A_CHANGE),
      () => Service.updateOne({ _id: search.id }, { dependsOn: [] }),
    );

    expect(res.status).toBe(200);
    expect(titlesOf(await readSuspects(id))).toEqual(['own']);
  });
});

describe('the list', () => {
  test('is newest first, without timelines, and with the right top suspect', async () => {
    const fromList = async () => (await daniel.browser.get('/api/incidents')).body;
    expect(await fromList()).toEqual({ incidents: [] });

    const payments = await addService('Payments');
    const own = await logChange();
    const config = await logChange({ title: 'Refresh room counts', serviceId: availability.id, type: 'config', deployedAt: before(30 * HOUR) });

    const middle = await openIncident({ title: 'middle' });
    const newest = await openIncident({ title: 'newest', serviceId: payments.id, startedAt: before(-5 * MINUTE) });
    const oldest = await investigate({ title: 'oldest', startedAt: before(29 * HOUR) });
    await resolve(maya, oldest, { causeChangeId: config.id });

    const listed = await fromList();
    const summaryOf = async (id) => {
      const { timeline, ...summary } = (await read(id)).body.incident;
      return summary;
    };
    expect(listed).toEqual({
      incidents: [
        { ...(await summaryOf(newest)), topSuspect: null },
        { ...(await summaryOf(middle)), topSuspect: { changeId: own.id, title: own.title, score: 80 } },
        { ...(await summaryOf(oldest)), topSuspect: { changeId: config.id, title: config.title, score: 75 } },
      ],
    });
  });

  test('works when every incident is resolved, with and without suspects', async () => {
    const without = await investigate({ startedAt: before(2 * HOUR) });
    await resolve(maya, without, NOT_A_CHANGE);
    const own = await logChange();
    const withOne = await investigate();
    await resolve(maya, withOne, { causeChangeId: own.id });

    const { incidents } = (await maya.browser.get('/api/incidents')).body;
    expect(incidents.map(({ id, topSuspect }) => [id, topSuspect])).toEqual([
      [withOne, { changeId: own.id, title: own.title, score: 80 }],
      [without, null],
    ]);
  });
});

test('an id that is nonsense or unknown gives 404 at every address', async () => {
  for (const id of [UNKNOWN_ID, 'nonsense', 'twelve-chars']) {
    const replies = await Promise.all([
      read(id),
      maya.browser.get(`/api/incidents/${id}/suspects`),
      addNote(maya, id, ''), // before the body is checked
      setStatus(maya, id),
      handOver(maya, id, daniel.id),
      resolve(maya, id, NOT_A_CHANGE),
    ]);
    for (const res of replies) expectRefusal(res, 404, 'not_found', 'This incident doesn’t exist.');
  }
});
