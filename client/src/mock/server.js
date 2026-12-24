// This folder stands in for the real server during development.
// It is only loaded by `npm run dev:mock` and the tests, never by the production build.
// It follows docs/api.md: same responses, same errors, same permission rules.
import { getMe, login, logout, register, signedInUser } from './accounts.js';
import { createChange, listChanges } from './changes.js';
import { loadDatabase, saveDatabase } from './database.js';
import { refuse, Refusal } from './errors.js';
import {
  addNote, createIncident, getIncident, handOver, listIncidents, listSuspects, resolveIncident, startInvestigating,
} from './incidents.js';
import { getStats, listActivity } from './reports.js';
import { createService, deleteService, getService, listServices, updateService } from './services.js';
import { listUsers } from './users.js';

const routes = {
  'POST /auth/register': register,
  'POST /auth/login': login,
  'POST /auth/logout': logout,
  'GET /auth/me': getMe,
  'GET /users': listUsers,
  'GET /services': listServices,
  'POST /services': createService,
  'GET /services/:id': getService,
  'PATCH /services/:id': updateService,
  'DELETE /services/:id': deleteService,
  'GET /changes': listChanges,
  'POST /changes': createChange,
  'GET /incidents': listIncidents,
  'POST /incidents': createIncident,
  'GET /incidents/:id': getIncident,
  'GET /incidents/:id/suspects': listSuspects,
  'POST /incidents/:id/notes': addNote,
  'PATCH /incidents/:id/status': startInvestigating,
  'PATCH /incidents/:id/lead': handOver,
  'POST /incidents/:id/resolve': resolveIncident,
  'GET /activity': listActivity,
  'GET /stats': getStats,
};

const publicRoutes = [register, login, logout];
const DELAY = import.meta.env.VITEST ? 0 : 250;

export async function handleRequest(method, path, body) {
  await new Promise((resolve) => setTimeout(resolve, DELAY));

  // Loaded for each request, so two tabs always see each other's changes.
  const db = loadDatabase();
  try {
    const { route, id, query } = findRoute(method, path);
    const user = signedInUser(db);
    if (!user && !publicRoutes.includes(route)) refuse(401, 'not_signed_in', 'Please sign in.');

    // A real body travels as JSON, so do the same here.
    const sentBody = JSON.parse(JSON.stringify(body ?? {}));
    const { status, data } = route({ db, user, id, query, body: sentBody });
    if (method !== 'GET') saveDatabase(db);
    return { status, data: data ?? null };
  } catch (error) {
    if (error instanceof Refusal) return { status: error.status, data: { error: error.body } };
    throw error;
  }
}

// "/incidents/abc/notes" matches the route "/incidents/:id/notes" with the id "abc".
function findRoute(method, path) {
  const url = new URL(path, 'http://mock');
  const [resource, second, action] = url.pathname.split('/').slice(1);

  let pattern = `/${resource}`;
  if (second) pattern += resource === 'auth' ? `/${second}` : '/:id';
  if (action) pattern += `/${action}`;

  const route = routes[`${method} ${pattern}`];
  if (!route) refuse(404, 'not_found', 'There is nothing at this address.');
  return { route, id: second, query: url.searchParams };
}
