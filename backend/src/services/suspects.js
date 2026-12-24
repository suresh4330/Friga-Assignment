// Ranks the recent changes most likely to have caused an incident.
// Score out of 100 = timing (50) + closeness (30) + risk (20).
import { duration } from '../helpers/duration.js';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

// The first row that fits counts. A change older than the last row is not a suspect.
const TIMING_POINTS = [
  { upToHours: 1, points: 50 },
  { upToHours: 6, points: 35 },
  { upToHours: 24, points: 20 },
  { upToHours: 48, points: 5 },
];

// By steps from the broken service: itself, a dependency, a dependency of a dependency.
const CLOSENESS_POINTS = [30, 20, 10];

const TESTS_NOT_PASSED_POINTS = 10;
const CONFIG_OR_MIGRATION_POINTS = 5;
const BIG_CHANGE_POINTS = 5;
const BIG_CHANGE_LINES = 300;

const MAX_POINTS = { timing: 50, closeness: 30, risk: 20 };

export function rankSuspects(incident, services, changes) {
  const servicesById = new Map(services.map((service) => [String(service._id), service]));
  const brokenId = String(incident.service);
  const brokenName = servicesById.get(brokenId).name;
  const stepsById = findSteps(brokenId, servicesById);

  const suspects = [];
  for (const change of changes) {
    const steps = stepsById.get(String(change.service));
    const timing = timingReason(incident.startedAt - change.deployedAt);
    if (steps === undefined || timing === null) continue;

    const reasons = [timing, closenessReason(steps, brokenName), riskReason(change)];
    const score = reasons.reduce((sum, reason) => sum + reason.points, 0);
    suspects.push({ change, score, reasons });
  }
  return suspects.sort(bestFirst);
}

// Gives a Map of service id to steps from the broken service: 0, 1 or 2.
// It goes one step at a time, so the first way to reach a service is the shortest.
function findSteps(brokenId, servicesById) {
  const stepsById = new Map([[brokenId, 0]]);
  let currentIds = [brokenId];

  for (let steps = 1; steps < CLOSENESS_POINTS.length; steps++) {
    const nextIds = [];
    for (const id of currentIds) {
      for (const dependency of servicesById.get(id).dependsOn) {
        const dependencyId = String(dependency);
        // Already visited: a loop, or a second way to the same service.
        if (stepsById.has(dependencyId)) continue;
        stepsById.set(dependencyId, steps);
        nextIds.push(dependencyId);
      }
    }
    currentIds = nextIds;
  }
  return stepsById;
}

// Gives null when the change came after the start or is too old to count.
function timingReason(timeBefore) {
  if (timeBefore < 0) return null;
  const row = TIMING_POINTS.find(({ upToHours }) => timeBefore <= upToHours * HOUR);
  if (!row) return null;
  return reason('timing', `${duration(Math.floor(timeBefore / MINUTE))} before`, row.points);
}

function closenessReason(steps, brokenName) {
  const texts = ['The broken service', `${brokenName} uses it`, 'One step further'];
  return reason('closeness', texts[steps], CLOSENESS_POINTS[steps]);
}

function riskReason({ type, tests, linesChanged }) {
  const texts = [];
  let points = 0;

  if (tests !== 'passed') {
    texts.push(`Tests ${tests}`);
    points += TESTS_NOT_PASSED_POINTS;
  }
  if (type !== 'deploy') {
    const typeAlone = type === 'config' ? 'Config change' : 'Migration';
    // After "Tests failed" the short lowercase word reads better: "Tests failed, config".
    texts.push(texts.length === 0 ? typeAlone : type);
    points += CONFIG_OR_MIGRATION_POINTS;
  }
  if (linesChanged > BIG_CHANGE_LINES) {
    texts.push(`${linesChanged.toLocaleString('en-GB')} lines`);
    points += BIG_CHANGE_POINTS;
  }
  return reason('risk', texts.join(', ') || 'Tests passed', points);
}

function reason(kind, text, points) {
  return { kind, text, points, max: MAX_POINTS[kind] };
}

// Highest score, then newest, then the higher id, so the order never varies.
function bestFirst(a, b) {
  if (a.score !== b.score) return b.score - a.score;
  if (a.change.deployedAt - b.change.deployedAt !== 0) return b.change.deployedAt - a.change.deployedAt;
  return String(a.change._id) < String(b.change._id) ? 1 : -1;
}
