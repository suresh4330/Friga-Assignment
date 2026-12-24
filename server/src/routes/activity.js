import { Router } from 'express';
import { listActivity } from '../services/activity.js';

const router = Router();

router.get('/', async (req, res) => {
  res.json({ activity: await listActivity(req.query.service) });
});

export default router;
