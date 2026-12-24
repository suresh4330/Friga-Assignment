import { newId } from './database.js';
import { checkFields } from './errors.js';
import { refuseUnlessOwner } from './services.js';
import { toChange } from './shapes.js';

export function listChanges({ db, query }) {
  const serviceId = query.get('service');
  const changes = db.changes
    .filter((change) => !serviceId || change.serviceId === serviceId)
    .sort((a, b) => b.deployedAt.localeCompare(a.deployedAt))
    .map((change) => toChange(db, change.id));
  return { status: 200, data: { changes } };
}

export function createChange({ db, user, body }) {
  const service = db.services.find((item) => item.id === body.serviceId);
  const title = (body.title ?? '').trim();
  const url = (body.url ?? '').trim();

  checkFields({
    serviceId: !service && 'Pick a service.',
    type: !['deploy', 'config', 'migration'].includes(body.type) && 'Pick a type.',
    title: !title && 'Say what changed.',
    deployedAt:
      (!body.deployedAt && 'Add a day and a time like 13:40.') || (new Date(body.deployedAt) > new Date() && 'That’s in the future.'),
    tests: !['passed', 'failed', 'skipped'].includes(body.tests) && 'Pick a test result.',
    linesChanged: !(Number.isInteger(body.linesChanged) && body.linesChanged >= 0) && 'Use a whole number.',
    url: url && !/^https?:\/\/\S+$/.test(url) && 'Start the link with https://',
  });
  refuseUnlessOwner(user, service, 'log its changes');

  const { type, deployedAt, tests, linesChanged } = body;
  const change = { id: newId(), serviceId: service.id, type, title, createdById: user.id, deployedAt, tests, linesChanged, url };
  db.changes.push(change);
  return { status: 201, data: { change: toChange(db, change.id) } };
}
