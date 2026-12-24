import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import app from '../src/app.js';
import Incident from '../src/models/Incident.js';
import { useTestDatabase } from './helpers/database.js';
import { signIn } from './helpers/people.js';

useTestDatabase();

const NOW = new Date('2026-10-14T15:00:00.000Z');
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

const newId = () => new mongoose.Types.ObjectId();
const [first, second, unranked] = [newId(), newId(), newId()]; // ids of changes

let maya;

beforeEach(async () => {
  // Only the date is fake: the database driver needs real timers.
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  maya = await signIn('Maya Okafor');
});

afterEach(() => {
  vi.useRealTimers();
});

// Saves an incident resolved so long ago, after `minutes` minutes. The first suspect caused it.
function addResolved(title, timeAgo, minutes, fields) {
  const resolvedAt = new Date(NOW - timeAgo);
  return Incident.create({
    title,
    service: newId(),
    severity: 1,
    status: 'resolved',
    lead: maya.id,
    startedAt: new Date(resolvedAt - minutes * MINUTE),
    resolvedAt,
    causeChange: first,
    suspectsAtResolve: [
      { change: first, score: 80 },
      { change: second, score: 60 },
    ],
    ...fields,
  });
}

async function readStats() {
  const res = await maya.browser.get('/api/stats');
  expect(res.status).toBe(200);
  return res.body;
}

const titlesIn = (stats) => stats.incidents.map((incident) => incident.title);

test('needs a signed-in user', async () => {
  const res = await request(app).get('/api/stats');

  expect(res.status).toBe(401);
  expect(res.body).toEqual({ error: { code: 'not_signed_in', message: 'Please sign in.' } });
});

test('is all zeros when there are no incidents', async () => {
  expect(await readStats()).toEqual({ resolvedCount: 0, averageMinutesToFix: 0, topSuspectHits: 0, incidents: [] });
});

test('gives the totals and each incident, oldest first', async () => {
  // Saved in a mixed order. By hand: 38 + 90 + 45 + 61 + 20 = 254 minutes, and 254 / 5 = 50.8.
  const notAChange = await addResolved('Map tiles are blank', 2 * DAY, 61, { causeChange: null, causeNote: 'The map provider had an outage.' });
  const top = await addResolved('Search returns nothing', 9 * DAY, 38);
  const lower = await addResolved('Prices are out of date', 7 * DAY, 90, { causeChange: second, severity: 2 });
  const topAgain = await addResolved('Emails arrive late', 1 * DAY, 20, { severity: 3 });
  const missed = await addResolved('Photos do not load', 5 * DAY, 45, { causeChange: unranked, severity: 3 });

  const row = ({ id, title, severity, resolvedAt }) => ({ id, title, severity, resolvedAt: resolvedAt.toISOString() });
  expect(await readStats()).toEqual({
    resolvedCount: 5,
    averageMinutesToFix: 51,
    topSuspectHits: 2,
    incidents: [
      { ...row(top), minutesToFix: 38, causedByChange: true, causeRank: 1 },
      { ...row(lower), minutesToFix: 90, causedByChange: true, causeRank: 2 },
      { ...row(missed), minutesToFix: 45, causedByChange: true, causeRank: null },
      { ...row(notAChange), minutesToFix: 61, causedByChange: false, causeRank: null },
      { ...row(topAgain), minutesToFix: 20, causedByChange: true, causeRank: 1 },
    ],
  });
});

test('counts only whole minutes', async () => {
  await addResolved('Search returns nothing', DAY, 38.9);

  const stats = await readStats();
  expect(stats.incidents[0].minutesToFix).toBe(38);
  expect(stats.averageMinutesToFix).toBe(38);
});

test('covers exactly the last 30 days', async () => {
  await addResolved('just outside', 30 * DAY + 1, 10);
  await addResolved('on the edge', 30 * DAY, 20);
  await addResolved('just inside', 30 * DAY - 1, 40);

  const stats = await readStats();
  expect(titlesIn(stats)).toEqual(['on the edge', 'just inside']);
  expect(stats).toMatchObject({ resolvedCount: 2, averageMinutesToFix: 30, topSuspectHits: 2 });
});

test('an incident that began over 30 days ago counts if it was resolved since', async () => {
  await addResolved('a long one', 29 * DAY, 3 * 24 * 60);

  expect(titlesIn(await readStats())).toEqual(['a long one']);
});

test('leaves out incidents that aren’t resolved', async () => {
  const unresolved = { resolvedAt: null, causeChange: null, suspectsAtResolve: [] };
  await addResolved('open', DAY, 10, { ...unresolved, status: 'open' });
  await addResolved('investigating', DAY, 10, { ...unresolved, status: 'investigating' });
  await addResolved('resolved', DAY, 10);

  expect(await readStats()).toMatchObject({ resolvedCount: 1, averageMinutesToFix: 10, incidents: [{ title: 'resolved' }] });
});
