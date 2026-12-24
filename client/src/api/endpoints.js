// One function per endpoint in docs/api.md. Pages use these and never build a path themselves.
import { request } from './request.js';

export const register = (details) => request('POST', '/auth/register', details).then((data) => data.user);
export const login = (email, password) => request('POST', '/auth/login', { email, password }).then((data) => data.user);
export const logout = () => request('POST', '/auth/logout');
export const getMe = () => request('GET', '/auth/me').then((data) => data.user);

export const listUsers = () => request('GET', '/users').then((data) => data.users);

export const listServices = () => request('GET', '/services').then((data) => data.services);
export const getService = (id) => request('GET', `/services/${id}`).then((data) => data.service);
export const createService = (details) => request('POST', '/services', details).then((data) => data.service);
export const updateService = (id, details) => request('PATCH', `/services/${id}`, details).then((data) => data.service);
export const deleteService = (id) => request('DELETE', `/services/${id}`);

export const listChanges = (serviceId) => request('GET', `/changes${forService(serviceId)}`).then((data) => data.changes);
export const createChange = (details) => request('POST', '/changes', details).then((data) => data.change);

export const listIncidents = () => request('GET', '/incidents').then((data) => data.incidents);
export const getIncident = (id) => request('GET', `/incidents/${id}`).then((data) => data.incident);
export const createIncident = (details) => request('POST', '/incidents', details).then((data) => data.incident);
export const listSuspects = (incidentId) => request('GET', `/incidents/${incidentId}/suspects`).then((data) => data.suspects);
export const addNote = (incidentId, text) => request('POST', `/incidents/${incidentId}/notes`, { text }).then((data) => data.incident);
export const startInvestigating = (incidentId) =>
  request('PATCH', `/incidents/${incidentId}/status`, { status: 'investigating' }).then((data) => data.incident);
export const handOver = (incidentId, leadId) => request('PATCH', `/incidents/${incidentId}/lead`, { leadId }).then((data) => data.incident);
export const resolveIncident = (incidentId, cause) => request('POST', `/incidents/${incidentId}/resolve`, cause).then((data) => data.incident);

export const listActivity = (serviceId) => request('GET', `/activity${forService(serviceId)}`).then((data) => data.activity);
export const getStats = () => request('GET', '/stats');

function forService(serviceId) {
  return serviceId ? `?service=${encodeURIComponent(serviceId)}` : '';
}
