import { z } from 'zod';
import { duration } from '../helpers/duration.js';
import { refuse } from '../helpers/errors.js';
import { idOf, isId } from '../helpers/ids.js';
import { oneAtATime } from '../helpers/oneAtATime.js';
import { parse } from '../helpers/parse.js';
import { toChange, toIncident, toIncidentSummary } from '../helpers/shapes.js';
import Change from '../models/Change.js';
import Incident from '../models/Incident.js';
import Service from '../models/Service.js';
import User from '../models/User.js';
import { loadRankings } from './rankings.js';

const MINUTE = 60 * 1000;

const TITLE = 'Say what’s broken.';
const SERVICE = 'Pick the broken service.';
const SEVERITY = 'Pick a severity.';
const TIME = 'Add a day and a time like 14:00.';
const FUTURE = 'That’s in the future.';
const NOTE = 'Write something first.';
const STATUS = 'An open incident can only move to investigating.';
const NEW_LEAD = 'Pick who takes over.';
const CAUSE = 'Pick what caused it.';
const CAUSE_TOO_LATE = 'That change went out after the incident started.';
const CAUSE_NOTE = 'Add a short note on what it was.';

const createSchema = z.object({
  title: z.string(TITLE).trim().min(1, TITLE).max(140, TITLE),
  serviceId: idOf(Service, SERVICE),
  severity: z.literal([1, 2, 3], SEVERITY),
  startedAt: z.iso
    .datetime(TIME)
    .transform((time) => new Date(time))
    .refine((time) => time <= new Date(), FUTURE),
});

const noteSchema = z.object({ text: z.string(NOTE).trim().min(1, NOTE).max(1000, NOTE) });

const statusSchema = z.object({ status: z.literal('investigating', STATUS) });

function leadSchema({ lead }) {
  return z.object({
    leadId: idOf(User, NEW_LEAD).refine((id) => !lead._id.equals(id), `${lead.name} already leads this.`),
  });
}

const otherCauseSchema = z.object({
  causeChangeId: z.null(),
  causeNote: z.string(CAUSE_NOTE).trim().min(1, CAUSE_NOTE).max(500, CAUSE_NOTE),
});

// A note sent along with a change is dropped, because Zod only keeps the fields listed here.
function changeCauseSchema({ startedAt }) {
  // Without `await`, Zod would get a Mongoose query, not its result, and accept every change.
  const wentOutInTime = async (id) => (await Change.exists({ _id: id, deployedAt: { $lte: startedAt } })) !== null;
  return z.object({
    // pipe() only goes on to the time when the id is a real one.
    causeChangeId: idOf(Change, CAUSE).pipe(z.string().refine(wentOutInTime, CAUSE_TOO_LATE)),
  });
}

// The linked records that the shapes show. Rank first and load these after,
// because rankSuspects() compares plain ids.
const CHANGE_LINKS = { path: 'service createdBy', select: 'name' };
const SUMMARY_LINKS = [
  { path: 'service lead', select: 'name' },
  { path: 'causeChange', populate: CHANGE_LINKS },
];
const INCIDENT_LINKS = [...SUMMARY_LINKS, { path: 'timeline.by', select: 'name' }];

export async function listIncidents() {
  const incidents = await Incident.find().select('-timeline').sort({ startedAt: -1, _id: -1 });
  const rankings = await oneAtATime(() => loadRankings(incidents));
  await Incident.populate(incidents, SUMMARY_LINKS);
  return incidents.map((incident) => ({
    ...toIncidentSummary(incident),
    topSuspect: toTopSuspect(rankings.get(incident.id)[0]),
  }));
}

export async function getIncident(id) {
  return withLinks(await findIncident(id));
}

export async function listSuspects(id) {
  const incident = await findIncident(id);
  const suspects = (await oneAtATime(() => loadRankings([incident]))).get(incident.id);
  await Change.populate(suspects.map((suspect) => suspect.change), CHANGE_LINKS);
  return suspects.map(({ change, score, reasons }) => ({ change: toChange(change), score, reasons }));
}

export function createIncident(user, body) {
  return oneAtATime(async () => {
    const { serviceId, ...details } = await parse(createSchema, body);
    const opened = entry(user, 'opened', `opened a sev ${details.severity} incident`);
    return withLinks(await Incident.create({ ...details, service: serviceId, lead: user.id, timeline: [opened] }));
  });
}

export async function addNote(user, id, body) {
  const incident = await findIncident(id);
  const { text } = await parse(noteSchema, body);

  // The status is part of the search, so a note can't slip in just after someone resolves it.
  const updated = await Incident.findOneAndUpdate(
    { _id: incident.id, status: { $ne: 'resolved' } },
    { $push: { timeline: entry(user, 'note', text) } },
    { returnDocument: 'after' },
  );
  if (!updated) refuse(409, 'already_resolved', 'This incident is resolved, so notes are closed.');
  return withLinks(updated);
}

export async function startInvestigating(user, id, body) {
  const incident = await findIncident(id);
  refuseUnlessLead(user, incident);
  await parse(statusSchema, body);
  refuseIfResolved(incident);
  if (incident.status !== 'open') refuse(409, 'wrong_status', 'This incident is already being investigated.');

  const investigating = entry(user, 'investigating', 'started investigating');
  const updated = await updateIfUnchanged(incident, { status: 'investigating' }, investigating);
  return updated ? withLinks(updated) : startInvestigating(user, id, body);
}

export async function handOver(user, id, body) {
  const incident = await findIncident(id);
  refuseUnlessLead(user, incident);
  const { leadId } = await parse(leadSchema(incident), body);
  refuseIfResolved(incident);

  const newLead = await User.findById(leadId);
  const handedOver = entry(user, 'lead', `handed the lead to ${newLead.name}`);
  const updated = await updateIfUnchanged(incident, { lead: newLead.id }, handedOver);
  return updated ? withLinks(updated) : handOver(user, id, body);
}

// The ranking is read and saved in one piece of work, so no service edit or new change
// can land in between.
export function resolveIncident(user, id, body) {
  return oneAtATime(() => resolve(user, id, body));
}

// Trying again must call this one. resolveIncident() would wait for the work it is part of.
async function resolve(user, id, body) {
  const incident = await findIncident(id);
  refuseUnlessLead(user, incident);
  const schema = body?.causeChangeId === null ? otherCauseSchema : changeCauseSchema(incident);
  const { causeChangeId, causeNote = '' } = await parse(schema, body);
  refuseIfResolved(incident);
  if (incident.status !== 'investigating') {
    refuse(409, 'wrong_status', 'Start investigating before you resolve this.');
  }

  const suspectsAtResolve = (await loadRankings([incident])).get(incident.id);
  const resolvedAt = new Date();
  const minutes = Math.floor((resolvedAt - incident.startedAt) / MINUTE);
  const updated = await updateIfUnchanged(
    incident,
    { status: 'resolved', resolvedAt, causeChange: causeChangeId, causeNote, suspectsAtResolve },
    { ...entry(user, 'resolved', `resolved it in ${duration(minutes)}`), at: resolvedAt },
  );
  return updated ? withLinks(updated) : resolve(user, id, body);
}

async function findIncident(id) {
  const incident = isId(id) && (await Incident.findById(id).populate('lead', 'name'));
  if (!incident) refuse(404, 'not_found', 'This incident doesn’t exist.');
  return incident;
}

function refuseUnlessLead(user, { lead }) {
  if (lead.id === user.id || user.role === 'admin') return;
  refuse(403, 'not_allowed', `Only ${lead.name} or an admin can change this incident.`);
}

function refuseIfResolved({ status }) {
  if (status === 'resolved') refuse(409, 'already_resolved', 'This incident is already resolved.');
}

function entry(user, kind, text) {
  return { at: new Date(), by: user.id, kind, text };
}

// Gives null when someone else changed the status or the lead since the incident was read.
// The caller then starts again from the top, so every check runs on the new state.
function updateIfUnchanged({ id, status, lead }, fields, timelineEntry) {
  return Incident.findOneAndUpdate(
    { _id: id, status, lead: lead.id },
    { $set: fields, $push: { timeline: timelineEntry } },
    { returnDocument: 'after' },
  );
}

async function withLinks(incident) {
  return toIncident(await incident.populate(INCIDENT_LINKS));
}

function toTopSuspect(suspect) {
  if (!suspect) return null;
  return { changeId: suspect.change.id, title: suspect.change.title, score: suspect.score };
}
