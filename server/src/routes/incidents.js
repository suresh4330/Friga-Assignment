import { Router } from 'express';
import {
  addNote,
  createIncident,
  getIncident,
  handOver,
  listIncidents,
  listSuspects,
  resolveIncident,
  startInvestigating,
} from '../services/incidents.js';

const router = Router();

router.get('/', async (req, res) => {
  res.json({ incidents: await listIncidents() });
});

router.post('/', async (req, res) => {
  res.status(201).json({ incident: await createIncident(req.user, req.body) });
});

router.get('/:id', async (req, res) => {
  res.json({ incident: await getIncident(req.params.id) });
});

router.get('/:id/suspects', async (req, res) => {
  res.json({ suspects: await listSuspects(req.params.id) });
});

router.post('/:id/notes', async (req, res) => {
  res.status(201).json({ incident: await addNote(req.user, req.params.id, req.body) });
});

router.patch('/:id/status', async (req, res) => {
  res.json({ incident: await startInvestigating(req.user, req.params.id, req.body) });
});

router.patch('/:id/lead', async (req, res) => {
  res.json({ incident: await handOver(req.user, req.params.id, req.body) });
});

router.post('/:id/resolve', async (req, res) => {
  res.json({ incident: await resolveIncident(req.user, req.params.id, req.body) });
});

export default router;
