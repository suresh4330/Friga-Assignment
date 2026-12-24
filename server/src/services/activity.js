// The activity feed: logged changes and incident timeline entries together, newest first.
import mongoose from 'mongoose';
import { isId } from '../helpers/ids.js';
import { toPerson } from '../helpers/shapes.js';
import Change from '../models/Change.js';
import Incident from '../models/Incident.js';

const MAX_ENTRIES = 50;

const CHANGE_TEXT = {
  deploy: 'deployed',
  config: 'changed config on',
  migration: 'ran a migration on',
};

// `serviceId` is optional, and comes from the address, so it can be anything.
export async function listActivity(serviceId) {
  if (serviceId && !isId(serviceId)) return [];
  // aggregate() doesn't turn text into an ObjectId the way find() does.
  const filter = serviceId ? { service: new mongoose.Types.ObjectId(serviceId) } : {};

  // The newest 50 of both together are always among the newest 50 of each.
  const [entries, changes] = await Promise.all([newestTimelineEntries(filter), newestChanges(filter)]);

  // sort() keeps the order of entries with the same time, so the result never varies.
  return [...entries, ...changes].sort((a, b) => b.at - a.at).slice(0, MAX_ENTRIES);
}

async function newestChanges(filter) {
  const changes = await Change.find(filter)
    .sort({ deployedAt: -1, _id: -1 })
    .limit(MAX_ENTRIES)
    .populate('service createdBy', 'name');

  return changes.map((change) => ({
    id: change.id,
    at: change.deployedAt,
    kind: change.type,
    by: toPerson(change.createdBy),
    text: `${CHANGE_TEXT[change.type]} ${change.service.name}`,
    title: change.title,
    incidentId: null,
  }));
}

async function newestTimelineEntries(filter) {
  // $unwind gives one row per timeline entry, with that entry in `timeline`.
  const rows = await Incident.aggregate([
    { $match: filter },
    { $project: { title: 1, timeline: 1 } },
    { $unwind: { path: '$timeline', includeArrayIndex: 'position' } },
    { $match: { 'timeline.kind': { $ne: 'note' } } },
    { $sort: { 'timeline.at': -1, _id: -1, position: -1 } },
    { $limit: MAX_ENTRIES },
  ]);
  await Incident.populate(rows, { path: 'timeline.by', select: 'name' });

  return rows.map(({ _id, title, timeline: entry, position }) => ({
    id: `${_id}-${position}`,
    at: entry.at,
    kind: entry.kind,
    by: toPerson(entry.by),
    text: entry.text,
    title,
    incidentId: String(_id),
  }));
}
