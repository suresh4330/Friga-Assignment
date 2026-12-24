import { duration, minutesBetween } from '../helpers/time.js';
import { newId } from './database.js';
import { checkFields, refuse } from './errors.js';
import { toChange, toIncident, toPerson } from './shapes.js';

export function listIncidents({ db }) {
  const incidents = db.incidents
    .toSorted((a, b) => b.startedAt.localeCompare(a.startedAt))
    .map((stored) => {
      const { timeline, ...incident } = toIncident(db, stored);
      const top = rankingOf(db, stored)[0];
      const topSuspect = top ? { changeId: top.changeId, title: toChange(db, top.changeId).title, score: top.score } : null;
      return { ...incident, topSuspect };
    });
  return { status: 200, data: { incidents } };
}

export function getIncident({ db, id }) {
  return { status: 200, data: { incident: toIncident(db, findIncident(db, id)) } };
}

export function createIncident({ db, user, body }) {
  const title = (body.title ?? '').trim();
  checkFields({
    title: !title && 'Say what’s broken.',
    serviceId: !db.services.some((service) => service.id === body.serviceId) && 'Pick the broken service.',
    severity: ![1, 2, 3].includes(body.severity) && 'Pick a severity.',
    startedAt:
      (!body.startedAt && 'Add a day and a time like 14:00.') || (new Date(body.startedAt) > new Date() && 'That’s in the future.'),
  });

  const incident = {
    id: newId(),
    title,
    serviceId: body.serviceId,
    severity: body.severity,
    status: 'open',
    leadId: user.id,
    startedAt: body.startedAt,
    resolvedAt: null,
    causeChangeId: null,
    causeNote: '',
    timeline: [],
  };
  addEntry(incident, user, 'opened', `opened a sev ${incident.severity} incident`);
  db.incidents.push(incident);
  return { status: 201, data: { incident: toIncident(db, incident) } };
}

export function listSuspects({ db, id }) {
  const suspects = rankingOf(db, findIncident(db, id)).map(({ changeId, score, reasons }) => ({
    change: toChange(db, changeId),
    score,
    reasons,
  }));
  return { status: 200, data: { suspects } };
}

export function addNote({ db, user, id, body }) {
  const incident = findIncident(db, id);
  const text = (body.text ?? '').trim();
  checkFields({ text: !text && 'Write something first.' });
  if (incident.status === 'resolved') refuse(409, 'already_resolved', 'This incident is resolved, so notes are closed.');

  addEntry(incident, user, 'note', text);
  return { status: 201, data: { incident: toIncident(db, incident) } };
}

export function startInvestigating({ db, user, id, body }) {
  const incident = findIncident(db, id);
  refuseUnlessLead(db, user, incident);
  checkFields({ status: body.status !== 'investigating' && 'An open incident can only move to investigating.' });
  refuseIfResolved(incident);
  if (incident.status !== 'open') refuse(409, 'wrong_status', 'This incident is already being investigated.');

  incident.status = 'investigating';
  addEntry(incident, user, 'investigating', 'started investigating');
  return { status: 200, data: { incident: toIncident(db, incident) } };
}

export function handOver({ db, user, id, body }) {
  const incident = findIncident(db, id);
  refuseUnlessLead(db, user, incident);
  const newLead = db.users.find((item) => item.id === body.leadId);
  checkFields({
    leadId: (!newLead && 'Pick who takes over.') || (newLead.id === incident.leadId && `${newLead.name} already leads this.`),
  });
  refuseIfResolved(incident);

  incident.leadId = newLead.id;
  addEntry(incident, user, 'lead', `handed the lead to ${newLead.name}`);
  return { status: 200, data: { incident: toIncident(db, incident) } };
}

export function resolveIncident({ db, user, id, body }) {
  const incident = findIncident(db, id);
  refuseUnlessLead(db, user, incident);

  const notAChange = body.causeChangeId === null;
  const change = db.changes.find((item) => item.id === body.causeChangeId);
  const causeNote = (body.causeNote ?? '').trim();
  checkFields({
    causeChangeId:
      (!notAChange && !change && 'Pick what caused it.') ||
      (change?.deployedAt > incident.startedAt && 'That change went out after the incident started.'),
    causeNote: notAChange && !causeNote && 'Add a short note on what it was.',
  });

  // Whoever comes second finds the incident already resolved.
  refuseIfResolved(incident);
  if (incident.status !== 'investigating') refuse(409, 'wrong_status', 'Start investigating before you resolve this.');

  incident.suspects = rankingOf(db, incident); // later changes must not rewrite this
  incident.status = 'resolved';
  incident.resolvedAt = new Date().toISOString();
  incident.causeChangeId = change?.id ?? null;
  incident.causeNote = notAChange ? causeNote : '';
  addEntry(incident, user, 'resolved', `resolved it in ${duration(minutesBetween(incident.startedAt, incident.resolvedAt))}`);
  return { status: 200, data: { incident: toIncident(db, incident) } };
}

function findIncident(db, id) {
  const incident = db.incidents.find((item) => item.id === id);
  if (!incident) refuse(404, 'not_found', 'This incident doesn’t exist.');
  return incident;
}

function refuseUnlessLead(db, user, incident) {
  if (user.role === 'admin' || user.id === incident.leadId) return;
  refuse(403, 'not_allowed', `Only ${toPerson(db, incident.leadId).name} or an admin can change this incident.`);
}

function refuseIfResolved(incident) {
  if (incident.status === 'resolved') refuse(409, 'already_resolved', 'This incident is already resolved.');
}

function addEntry(incident, user, kind, text) {
  incident.timeline.push({ at: new Date().toISOString(), byId: user.id, kind, text });
}

// Sample incidents come with their ranking. An incident opened while trying the app gets example numbers:
// the newest earlier change to the broken service always scores 80, and the newest one to a service
// it depends on always scores 60. Nothing is worked out here. Scoring is the real server's job.
function rankingOf(db, incident) {
  if (incident.suspects) return incident.suspects;

  const service = db.services.find((item) => item.id === incident.serviceId);
  const newestIn = (serviceIds) =>
    db.changes
      .filter((change) => serviceIds.includes(change.serviceId) && change.deployedAt < incident.startedAt)
      .sort((a, b) => b.deployedAt.localeCompare(a.deployedAt))[0];

  const own = newestIn([service.id]);
  const dependency = newestIn(service.dependsOnIds);
  const ranking = [];
  if (own) ranking.push({ changeId: own.id, score: 80, reasons: exampleReasons(50, 'The broken service', 30, 0) });
  if (dependency) {
    ranking.push({ changeId: dependency.id, score: 60, reasons: exampleReasons(35, `${service.name} uses it`, 20, 5) });
  }
  return ranking;
}

function exampleReasons(timing, closenessText, closeness, risk) {
  return [
    { kind: 'timing', text: 'Example value', points: timing, max: 50 },
    { kind: 'closeness', text: closenessText, points: closeness, max: 30 },
    { kind: 'risk', text: 'Example value', points: risk, max: 20 },
  ];
}
