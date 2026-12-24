// Saves the demo data in the database that is connected, and sums up what was saved.
import mongoose from 'mongoose';
import { duration } from '../src/helpers/duration.js';
import Change from '../src/models/Change.js';
import Incident from '../src/models/Incident.js';
import Service from '../src/models/Service.js';
import User from '../src/models/User.js';
import { register } from '../src/services/accounts.js';
import { getStats } from '../src/services/stats.js';
import { rankSuspects } from '../src/services/suspects.js';
import { demoData } from './data.js';

export const DEMO_PASSWORD = 'sample-login';

const MODELS = [User, Service, Change, Incident];

// `print` is called with each message, such as console.log.
export async function seed({ demoDate, reset, print }) {
  const reference = referenceTime(demoDate); // first, so a bad date never empties anything

  if (reset) {
    const { name, host, port } = mongoose.connection;
    print(`Emptying the database "${name}" on ${host}:${port}.`);
    await Promise.all(MODELS.map((model) => model.deleteMany()));
  } else {
    await refuseUnlessEmpty();
  }

  await save(demoData(reference));
  print(await summary(reference));
}

// 14:20 on the demo day. Without one: 14:20 today, or yesterday if it isn't that late yet.
function referenceTime(demoDate) {
  if (!demoDate) {
    const reference = new Date();
    reference.setHours(14, 20, 0, 0);
    if (reference > new Date()) reference.setDate(reference.getDate() - 1);
    return reference;
  }

  const [year, month, day] = demoDate.split('-').map(Number);
  const reference = new Date(year, month - 1, day, 14, 20);
  // JavaScript turns 30 February into 2 March, so check that the day is still the same.
  const isRealDate = /^\d{4}-\d{2}-\d{2}$/.test(demoDate) && reference.getDate() === day && reference.getMonth() === month - 1;
  if (!isRealDate) throw new Error(`DEMO_DATE must be a date like 2026-12-20, not "${demoDate}".`);
  if (reference > new Date()) throw new Error(`DEMO_DATE is in the future: it isn’t 14:20 on ${demoDate} yet.`);
  return reference;
}

async function refuseUnlessEmpty() {
  const counts = await Promise.all(MODELS.map((model) => model.countDocuments()));
  if (counts.every((count) => count === 0)) return;
  throw new Error(
    `The database "${mongoose.connection.name}" already has data in it, so nothing was changed.\n` +
      'To delete that data and start again: npm run seed -- --reset',
  );
}

async function save({ people, services, changes, incidents }) {
  // Services point at each other, so every real id must be known before the first one is saved.
  const newIds = (records) => new Map(records.map(({ id }) => [id, new mongoose.Types.ObjectId()]));
  const serviceIds = newIds(services);
  const changeIds = newIds(changes);
  const userIds = await savePeople(people);

  const savedServices = await Service.insertMany(
    services.map(({ id, name, description, owners, dependsOn }) => ({
      _id: serviceIds.get(id),
      name,
      description,
      owners: owners.map((owner) => userIds.get(owner)),
      dependsOn: dependsOn.map((dependency) => serviceIds.get(dependency)),
    })),
  );

  const savedChanges = await Change.insertMany(
    changes.map(({ id, service, createdBy, ...details }) => ({
      ...details,
      _id: changeIds.get(id),
      service: serviceIds.get(service),
      createdBy: userIds.get(createdBy),
    })),
  );

  await Incident.insertMany(
    incidents.map(({ service, lead, causeChange, timeline, ...details }) => {
      const incident = {
        ...details,
        service: serviceIds.get(service),
        lead: userIds.get(lead),
        causeChange: changeIds.get(causeChange),
        timeline: timeline.map((entry) => ({ ...entry, by: userIds.get(entry.by) })),
      };
      // Only a resolved incident keeps its ranking. The others are ranked each time they are read.
      if (incident.status !== 'resolved') return incident;
      return { ...incident, suspectsAtResolve: rankSuspects(incident, savedServices, savedChanges) };
    }),
  );
}

// Uses the real register(), so passwords are hashed the same way. Gives a Map of short id to real id.
async function savePeople(people) {
  const userIds = new Map();
  for (const { id, name, role } of people) {
    const user = await register({ name, email: `${id}@example.com`, password: DEMO_PASSWORD });
    await User.updateOne({ _id: user.id }, { role }); // register() only makes engineers
    userIds.set(id, user.id);
  }
  return userIds;
}

// Every number is counted from the database. The README quotes this text.
async function summary(reference) {
  const stats = await getStats();
  const { admin, lead, other, mainIncident } = await findLogins();

  return `
Saved the demo data in "${mongoose.connection.name}". Its dates count back from ${reference.toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })}.

People              ${await User.countDocuments()}
Services            ${await Service.countDocuments()}
Changes             ${await Change.countDocuments()}
Open incidents      ${await Incident.countDocuments({ status: { $ne: 'resolved' } })}
Resolved incidents  ${await Incident.countDocuments({ status: 'resolved' })}

On the dashboard (incidents resolved in the last 30 days)
Average time to fix    ${duration(stats.averageMinutesToFix)}
Top suspect was right  ${stats.topSuspectHits} of ${stats.resolvedCount} times

Logins to try, all with the password ${DEMO_PASSWORD}
${admin.email}  the admin
${lead.email}  leads "${mainIncident.title}"
${other.email}  doesn’t lead that incident or own ${mainIncident.service.name}
`;
}

async function findLogins() {
  // The main incident is the only sev 1 that isn't resolved.
  const mainIncident = await Incident.findOne({ severity: 1, status: { $ne: 'resolved' } }).populate('service lead');
  const { lead, service } = mainIncident;
  const admin = await User.findOne({ role: 'admin' });
  const other = await User.findOne({ role: 'engineer', _id: { $nin: [lead._id, ...service.owners] } }).sort({ name: 1 });
  return { admin, lead, other, mainIncident };
}
