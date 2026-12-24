import { Router } from 'express';
import { createChange, listChanges } from '../services/changes.js';

const router = Router();

router.get('/', async (req, res) => {
  res.json({ changes: await listChanges(req.query.service) });
});

router.post('/', async (req, res) => {
  res.status(201).json({ change: await createChange(req.user, req.body) });
});

export default router;
