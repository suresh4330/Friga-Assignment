import mongoose from 'mongoose';
import { describe, expect, test } from 'vitest';
import { duration } from '../src/helpers/duration.js';
import { rankSuspects } from '../src/services/suspects.js';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const startedAt = new Date('2026-10-14T14:00:00.000Z');
const incident = { service: 'search', startedAt };

const services = [
  { _id: 'website', name: 'Website', dependsOn: ['search'] },
  { _id: 'search', name: 'Room Search', dependsOn: ['availability'] },
  { _id: 'availability', name: 'Availability', dependsOn: ['directory'] },
  { _id: 'directory', name: 'Hotel Directory', dependsOn: ['photos'] },
  { _id: 'photos', name: 'Hotel Photos', dependsOn: [] },
];

const before = (milliseconds) => new Date(startedAt - milliseconds);

// A small, tested deploy to the broken service 20 minutes before, unless told otherwise.
function change(fields) {
  return {
    _id: 'c1',
    service: 'search',
    type: 'deploy',
    tests: 'passed',
    linesChanged: 40,
    deployedAt: before(20 * MINUTE),
    ...fields,
  };
}

const rankedIds = (suspects) => suspects.map((suspect) => suspect.change._id);
const closenessOf = (suspect) => suspect.reasons[1];

test('the worked example gives 80, 60 and 50 with their reasons', () => {
  const recent = change({ _id: 'recent' });
  const config = change({ _id: 'config', service: 'availability', type: 'config', linesChanged: 5, deployedAt: before(4 * HOUR) });
  const old = change({ _id: 'old', tests: 'skipped', linesChanged: 500, deployedAt: before(30 * HOUR) });

  const suspects = rankSuspects(incident, services, [old, config, recent]);

  expect(suspects).toEqual([
    {
      change: recent,
      score: 80,
      reasons: [
        { kind: 'timing', text: '20 min before', points: 50, max: 50 },
        { kind: 'closeness', text: 'The broken service', points: 30, max: 30 },
        { kind: 'risk', text: 'Tests passed', points: 0, max: 20 },
      ],
    },
    {
      change: config,
      score: 60,
      reasons: [
        { kind: 'timing', text: '4 h before', points: 35, max: 50 },
        { kind: 'closeness', text: 'Room Search uses it', points: 20, max: 30 },
        { kind: 'risk', text: 'Config change', points: 5, max: 20 },
      ],
    },
    {
      change: old,
      score: 50,
      reasons: [
        { kind: 'timing', text: '30 h before', points: 5, max: 50 },
        { kind: 'closeness', text: 'The broken service', points: 30, max: 30 },
        { kind: 'risk', text: 'Tests skipped, 500 lines', points: 15, max: 20 },
      ],
    },
  ]);
  expect(suspects[0].change).toBe(recent);
});

describe('timing', () => {
  test.each([
    ['at the exact start', 0, 'under 1 min before', 50],
    ['exactly 1 hour', HOUR, '1 h before', 50],
    ['1 hour and 30 seconds', HOUR + MINUTE / 2, '1 h before', 35],
    ['1 hour and a minute', HOUR + MINUTE, '1 h 1 min before', 35],
    ['exactly 6 hours', 6 * HOUR, '6 h before', 35],
    ['6 hours and a minute', 6 * HOUR + MINUTE, '6 h before', 20],
    ['exactly 24 hours', 24 * HOUR, '24 h before', 20],
    ['24 hours and a minute', 24 * HOUR + MINUTE, '24 h before', 5],
    ['exactly 48 hours', 48 * HOUR, '2 days before', 5],
  ])('%s', (name, timeBefore, text, points) => {
    const [suspect] = rankSuspects(incident, services, [change({ deployedAt: before(timeBefore) })]);

    expect(suspect.reasons[0]).toEqual({ kind: 'timing', text, points, max: 50 });
  });

  test.each([
    ['48 hours and a minute before', 48 * HOUR + MINUTE],
    ['a minute after the start', -MINUTE],
  ])('%s is left out', (name, timeBefore) => {
    expect(rankSuspects(incident, services, [change({ deployedAt: before(timeBefore) })])).toEqual([]);
  });
});

describe('closeness', () => {
  test('one step further gives 10, and three steps away is left out', () => {
    const suspects = rankSuspects(incident, services, [
      change({ _id: 'two-steps', service: 'directory' }),
      change({ _id: 'three-steps', service: 'photos' }),
    ]);

    expect(rankedIds(suspects)).toEqual(['two-steps']);
    expect(closenessOf(suspects[0])).toEqual({ kind: 'closeness', text: 'One step further', points: 10, max: 30 });
  });

  test('a service that uses the broken one is left out', () => {
    expect(rankSuspects(incident, services, [change({ service: 'website' })])).toEqual([]);
  });

  test('a loop ends, and the broken service still counts as itself', () => {
    const loop = [
      { _id: 'search', name: 'Room Search', dependsOn: ['availability'] },
      { _id: 'availability', name: 'Availability', dependsOn: ['search'] },
    ];

    const suspects = rankSuspects(incident, loop, [
      change({ _id: 'own' }),
      change({ _id: 'dependency', service: 'availability' }),
    ]);

    expect(rankedIds(suspects)).toEqual(['own', 'dependency']);
    expect(suspects.map((suspect) => closenessOf(suspect).points)).toEqual([30, 20]);
  });

  test.each([
    ['short way listed first', ['directory', 'availability']],
    ['short way listed last', ['availability', 'directory']],
  ])('the shorter of two ways counts: %s', (name, dependsOn) => {
    const twoWays = [
      { _id: 'search', name: 'Room Search', dependsOn },
      { _id: 'availability', name: 'Availability', dependsOn: ['directory'] },
      { _id: 'directory', name: 'Hotel Directory', dependsOn: [] },
    ];

    const suspects = rankSuspects(incident, twoWays, [change({ service: 'directory' })]);

    expect(suspects).toHaveLength(1);
    expect(closenessOf(suspects[0]).points).toBe(20);
  });
});

test.each([
  ['deploy', 'passed', 300, 'Tests passed', 0],
  ['deploy', 'passed', 301, '301 lines', 5],
  ['config', 'passed', 5, 'Config change', 5],
  ['migration', 'passed', 5, 'Migration', 5],
  ['config', 'passed', 500, 'Config change, 500 lines', 10],
  ['deploy', 'failed', 40, 'Tests failed', 10],
  ['deploy', 'skipped', 500, 'Tests skipped, 500 lines', 15],
  ['config', 'skipped', 2, 'Tests skipped, config', 15],
  ['migration', 'failed', 620, 'Tests failed, migration, 620 lines', 20],
  ['deploy', 'passed', 1200, '1,200 lines', 5],
])('risk of a %s with tests %s and %i lines', (type, tests, linesChanged, text, points) => {
  const [suspect] = rankSuspects(incident, services, [change({ type, tests, linesChanged })]);

  expect(suspect.reasons[2]).toEqual({ kind: 'risk', text, points, max: 20 });
});

describe('ties', () => {
  test('on the same score the newer change comes first', () => {
    const older = change({ _id: 'z-older', deployedAt: before(30 * MINUTE) });
    const newer = change({ _id: 'a-newer', deployedAt: before(10 * MINUTE) });

    expect(rankedIds(rankSuspects(incident, services, [older, newer]))).toEqual(['a-newer', 'z-older']);
  });

  test('on the same score and time the higher id comes first, whatever the input order', () => {
    const a = change({ _id: 'a' });
    const b = change({ _id: 'b' });

    expect(rankedIds(rankSuspects(incident, services, [a, b]))).toEqual(['b', 'a']);
    expect(rankedIds(rankSuspects(incident, services, [b, a]))).toEqual(['b', 'a']);
  });
});

test('ids can be ObjectIds, even when each one is a separate object', () => {
  const objectId = (lastDigit) => new mongoose.Types.ObjectId(`00000000000000000000000${lastDigit}`);
  const withObjectIds = [
    { _id: objectId(1), name: 'Room Search', dependsOn: [objectId(2)] },
    { _id: objectId(2), name: 'Availability', dependsOn: [] },
  ];

  const suspects = rankSuspects({ service: objectId(1), startedAt }, withObjectIds, [
    change({ _id: objectId(3), service: objectId(2) }),
    change({ _id: objectId(4), service: objectId(1) }),
  ]);

  expect(suspects.map((suspect) => closenessOf(suspect).text)).toEqual(['The broken service', 'Room Search uses it']);
});

test('no changes gives no suspects', () => {
  expect(rankSuspects(incident, services, [])).toEqual([]);
});

test.each([
  [0, 'under 1 min'],
  [1, '1 min'],
  [59, '59 min'],
  [60, '1 h'],
  [198, '3 h 18 min'],
  [359, '5 h 59 min'],
  [390, '7 h'],
  [1800, '30 h'],
  [7200, '5 days'],
])('duration of %i minutes is "%s"', (minutes, text) => {
  expect(duration(minutes)).toBe(text);
});
